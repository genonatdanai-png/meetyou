import { MiniMQTT } from './mqttClient.js';
import {
  GAME_META,
  defaultSettingsFor,
  createGameState,
  sanitizeGameForPlayer,
  handleGameAction,
  runBotStep,
  checkPhaseTimeout
} from './engine/gameEngine.js';

const BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt'
];

const PREFIX = 'meetyou/v1';
const LOBBY_TOPIC = `${PREFIX}/lobby`;
const PRESENCE_TOPIC = `${PREFIX}/presence`;

const BOT_PROFILES = [
  { name: 'น้องส้ม', avatar: '🐱', border: '#ff9650' },
  { name: 'พี่หมี', avatar: '🐻', border: '#a87c5a' },
  { name: 'เจ้าหมา', avatar: '🐶', border: '#5aaef2' },
  { name: 'กระต่ายน้อย', avatar: '🐰', border: '#f472b6' },
  { name: 'แพนด้า', avatar: '🐼', border: '#64748b' },
  { name: 'กบน้อย', avatar: '🐸', border: '#4ade80' },
  { name: 'จิ้งจอก', avatar: '🦊', border: 'rainbow' },
  { name: 'เพนกวิน', avatar: '🐧', border: '#38bdf8' }
];

let mqtt = null;
let emitFn = () => {};
let getProfileFn = () => ({});

// Lobby discovery maps
const discoveredRooms = new Map(); // code -> { ...summary, seenAt }
const discoveredUsers = new Map(); // userId -> { ...user, seenAt }

// Active room state (if I am host, hostedRoom holds authoritative state; if guest, guestRoomCode holds code)
let hostedRoom = null;
let guestRoomCode = null;
let guestLastRev = 0;
let joinTimeout = null;
let loopsStarted = false;

function userTopic(uid) {
  return `${PREFIX}/user/${uid}`;
}

function hostTopic(code) {
  return `${PREFIX}/room/${code}/to-host`;
}

function tickTopic(code) {
  return `${PREFIX}/room/${code}/tick`;
}

function myProfile() {
  const p = getProfileFn();
  return {
    id: p.userId,
    name: p.name || 'ผู้เล่น',
    avatar: p.avatar || 'default',
    border: p.border || 'rainbow',
    hiddenOnline: Boolean(p.hiddenOnline),
    allowInvites: p.allowInvites !== false
  };
}

function roomSummary(r) {
  const host = r.players.find((p) => p.id === r.hostId);
  return {
    code: r.code,
    gameId: r.gameId,
    privacy: r.privacy,
    locked: r.locked,
    maxPlayers: r.maxPlayers,
    playerCount: r.players.length,
    hostName: host?.name || '',
    inGame: Boolean(r.game),
    seenAt: Date.now()
  };
}

function getLobbyRooms() {
  const now = Date.now();
  const list = [];
  for (const [code, r] of discoveredRooms.entries()) {
    if (now - r.seenAt > 15000) {
      discoveredRooms.delete(code);
      continue;
    }
    if (r.privacy !== 'private') list.push(r);
  }
  return list;
}

function getOnlineUsers() {
  const now = Date.now();
  const list = [];
  for (const [uid, u] of discoveredUsers.entries()) {
    if (now - u.seenAt > 18000) {
      discoveredUsers.delete(uid);
      continue;
    }
    if (!u.hiddenOnline && u.name) list.push(u);
  }
  return list;
}

function emitLobby() {
  emitFn({
    type: 'lobby_update',
    rooms: getLobbyRooms(),
    online: getOnlineUsers()
  });
}

function buildRoomPayloadFor(room, viewerId) {
  return {
    type: 'room_state',
    rev: room.rev || 1,
    room: {
      code: room.code,
      gameId: room.gameId,
      privacy: room.privacy,
      locked: room.locked,
      maxPlayers: room.maxPlayers,
      hostId: room.hostId,
      players: room.players,
      pendingRequests: viewerId === room.hostId ? room.pendingRequests : [],
      chat: room.chat.slice(-60),
      settings: room.settings,
      history: room.history.slice(-15),
      game: sanitizeGameForPlayer(room, room.game, viewerId)
    }
  };
}

function broadcastHostedRoom() {
  if (!hostedRoom) return;
  hostedRoom.rev = (hostedRoom.rev || 0) + 1;
  const me = myProfile();
  for (const p of hostedRoom.players) {
    if (p.isBot) continue;
    const payload = buildRoomPayloadFor(hostedRoom, p.id);
    if (p.id === me.id) {
      emitFn(payload);
    } else {
      mqtt?.publish(userTopic(p.id), payload);
    }
  }
  mqtt?.publish(tickTopic(hostedRoom.code), { rev: hostedRoom.rev });
  announceHostedRoom();
}

function announceHostedRoom() {
  if (!hostedRoom || hostedRoom.privacy === 'private') return;
  const sum = roomSummary(hostedRoom);
  discoveredRooms.set(hostedRoom.code, sum);
  mqtt?.publish(LOBBY_TOPIC, { type: 'room_announce', room: sum });
  emitLobby();
}

function announcePresence() {
  const me = myProfile();
  if (!me.name || me.hiddenOnline) return;
  const info = {
    id: me.id,
    name: me.name,
    avatar: me.avatar,
    border: me.border,
    roomCode: hostedRoom?.code || guestRoomCode || null,
    allowInvites: me.allowInvites,
    seenAt: Date.now()
  };
  discoveredUsers.set(me.id, info);
  mqtt?.publish(PRESENCE_TOPIC, info);
}

function sendToUser(uid, payload) {
  const me = myProfile();
  if (uid === me.id) emitFn(payload);
  else mqtt?.publish(userTopic(uid), payload);
}

function closeHostedRoom() {
  if (!hostedRoom) return;
  const code = hostedRoom.code;
  const me = myProfile();
  for (const p of hostedRoom.players) {
    if (!p.isBot && p.id !== me.id) {
      sendToUser(p.id, { type: 'left_room' });
      sendToUser(p.id, { type: 'toast', message: 'กัปตันปิดห้องแล้ว' });
    }
  }
  mqtt?.unsubscribe(hostTopic(code));
  mqtt?.publish(LOBBY_TOPIC, { type: 'room_closed', code });
  discoveredRooms.delete(code);
  hostedRoom = null;
  emitLobby();
}

// ==================== HOST MESSAGE HANDLER ====================
function processHostMessage(fromId, fromProfile, msg) {
  if (!hostedRoom) return;
  const room = hostedRoom;
  const isHost = fromId === room.hostId;

  if (msg.type === 'sync_room') {
    if (room.players.some((p) => p.id === fromId)) {
      sendToUser(fromId, buildRoomPayloadFor(room, fromId));
    }
    return;
  }

  if (msg.type === 'join_room') {
    const existing = room.players.find((p) => p.id === fromId);
    if (existing) {
      if (fromProfile) {
        existing.name = fromProfile.name;
        existing.avatar = fromProfile.avatar;
        existing.border = fromProfile.border;
      }
      broadcastHostedRoom();
      return;
    }
    if (room.locked) {
      sendToUser(fromId, { type: 'error', message: 'ห้องนี้ถูกล็อกอยู่' });
      return;
    }
    if (room.players.length >= room.maxPlayers) {
      sendToUser(fromId, { type: 'error', message: 'ห้องเต็มแล้ว' });
      return;
    }
    if (room.privacy === 'password') {
      if (String(msg.password || '').trim() !== room.password) {
        sendToUser(fromId, { type: 'need_password', code: room.code });
        return;
      }
    } else if (room.privacy === 'open' && !msg.byCodeDirect && !msg.invited && !isHost) {
      if (!room.pendingRequests.some((r) => r.id === fromId)) {
        room.pendingRequests.push({
          id: fromId,
          name: fromProfile?.name || 'ผู้เล่น',
          avatar: fromProfile?.avatar || 'default',
          border: fromProfile?.border || 'rainbow'
        });
      }
      sendToUser(fromId, { type: 'toast', message: `ส่งคำขอเข้าห้อง ${room.code} แล้ว รอกัปตันกดรับ` });
      broadcastHostedRoom();
      return;
    }

    room.players.push({
      id: fromId,
      name: fromProfile?.name || 'ผู้เล่น',
      avatar: fromProfile?.avatar || 'default',
      border: fromProfile?.border || 'rainbow',
      isBot: false
    });
    room.chat.push({
      id: String(Date.now()),
      system: true,
      text: `${fromProfile?.name || 'ผู้เล่น'} เข้าห้องแล้ว`,
      at: Date.now()
    });
    broadcastHostedRoom();
    return;
  }

  if (msg.type === 'leave_room') {
    if (isHost) {
      closeHostedRoom();
      emitFn({ type: 'left_room' });
      return;
    }
    const leaver = room.players.find((p) => p.id === fromId);
    room.players = room.players.filter((p) => p.id !== fromId);
    if (leaver) {
      room.chat.push({ id: String(Date.now()), system: true, text: `${leaver.name} ออกจากห้องแล้ว`, at: Date.now() });
    }
    sendToUser(fromId, { type: 'left_room' });
    broadcastHostedRoom();
    return;
  }

  if (msg.type === 'update_profile') {
    const p = room.players.find((x) => x.id === fromId);
    if (p) {
      if (msg.name !== undefined) p.name = msg.name;
      if (msg.avatar !== undefined) p.avatar = msg.avatar;
      if (msg.border !== undefined) p.border = msg.border;
      broadcastHostedRoom();
    }
    return;
  }

  if (msg.type === 'approve_join' && isHost) {
    const idx = room.pendingRequests.findIndex((r) => r.id === msg.targetId);
    if (idx === -1) return;
    const [reqUser] = room.pendingRequests.splice(idx, 1);
    if (room.players.length < room.maxPlayers && !room.players.some((p) => p.id === reqUser.id)) {
      room.players.push({ ...reqUser, isBot: false });
      room.chat.push({ id: String(Date.now()), system: true, text: `${reqUser.name} เข้าห้องแล้ว`, at: Date.now() });
    }
    broadcastHostedRoom();
    return;
  }

  if (msg.type === 'reject_join' && isHost) {
    room.pendingRequests = room.pendingRequests.filter((r) => r.id !== msg.targetId);
    sendToUser(msg.targetId, { type: 'toast', message: `กัปตันห้อง ${room.code} ปฏิเสธคำขอเข้าห้อง` });
    broadcastHostedRoom();
    return;
  }

  if (msg.type === 'update_room' && isHost) {
    if (msg.gameId && GAME_META[msg.gameId]) room.gameId = msg.gameId;
    if (msg.maxPlayers) room.maxPlayers = Math.min(15, Math.max(2, Number(msg.maxPlayers)));
    if (msg.locked !== undefined) room.locked = Boolean(msg.locked);
    broadcastHostedRoom();
    return;
  }

  if (msg.type === 'update_settings' && isHost) {
    const gid = msg.gameId || room.gameId;
    room.settings[gid] = { ...(room.settings[gid] || defaultSettingsFor(gid)), ...msg.settings };
    broadcastHostedRoom();
    return;
  }

  if (msg.type === 'add_bot' && isHost && !room.game) {
    if (room.players.length >= room.maxPlayers) return;
    const used = new Set(room.players.map((p) => p.name));
    const bp = BOT_PROFILES.find((b) => !used.has(b.name)) || { name: `บอท ${room.players.length + 1}`, avatar: '🤖', border: '#5aaef2' };
    room.players.push({ id: 'bot_' + Math.random().toString(36).slice(2, 8), ...bp, isBot: true });
    broadcastHostedRoom();
    return;
  }

  if (msg.type === 'remove_player' && isHost && msg.targetId !== room.hostId) {
    room.players = room.players.filter((p) => p.id !== msg.targetId);
    sendToUser(msg.targetId, { type: 'left_room' });
    sendToUser(msg.targetId, { type: 'toast', message: 'คุณถูกเชิญออกจากห้อง' });
    broadcastHostedRoom();
    return;
  }

  if (msg.type === 'chat') {
    const sender = room.players.find((p) => p.id === fromId);
    const text = String(msg.text || '').trim().slice(0, 200);
    if (!text) return;
    room.chat.push({
      id: String(Date.now()) + Math.random(),
      userId: fromId,
      name: sender?.name || fromProfile?.name || 'ผู้เล่น',
      text,
      at: Date.now()
    });
    broadcastHostedRoom();
    return;
  }

  if (msg.type === 'clear_chat') {
    room.chat = [];
    broadcastHostedRoom();
    return;
  }

  if (msg.type === 'start_game' && isHost) {
    const meta = GAME_META[room.gameId];
    if (room.players.length < meta.minPlayers) {
      sendToUser(fromId, { type: 'error', message: `เกม ${meta.name} ต้องมีผู้เล่นอย่างน้อย ${meta.minPlayers} คน` });
      return;
    }
    room.game = createGameState(room);
    broadcastHostedRoom();
    return;
  }

  if (msg.type === 'game_action' && room.game) {
    const res = handleGameAction(room, fromId, msg.action, msg.payload || {});
    if (res.finished) {
      const entry = {
        id: String(Date.now()),
        gameId: room.game.id,
        gameName: GAME_META[room.game.id]?.name || room.game.id,
        winnerText: room.game.winnerText,
        at: Date.now()
      };
      room.history.unshift(entry);
      for (const p of room.players) {
        if (!p.isBot) sendToUser(p.id, { type: 'match_history_add', entry });
      }
    }
    if (res.changed) broadcastHostedRoom();
    return;
  }

  if (msg.type === 'back_to_lobby' && isHost) {
    room.game = null;
    broadcastHostedRoom();
  }
}

// ==================== PUBLIC API ====================
export function startOnlineRelay(getProfile, onMessage) {
  getProfileFn = getProfile;
  emitFn = onMessage;
  const me = myProfile();
  const cid = `meetyou_${me.id}_${Math.random().toString(36).slice(2, 6)}`;

  mqtt = new MiniMQTT(BROKERS, cid);

  mqtt.onStatus = (connected) => {
    emitFn({ type: '_conn', connected });
    if (connected) {
      mqtt.subscribe(LOBBY_TOPIC);
      mqtt.subscribe(PRESENCE_TOPIC);
      mqtt.subscribe(userTopic(me.id));
      if (hostedRoom) mqtt.subscribe(hostTopic(hostedRoom.code));
      if (guestRoomCode) {
        mqtt.subscribe(tickTopic(guestRoomCode));
        mqtt.publish(hostTopic(guestRoomCode), { from: me.id, profile: myProfile(), msg: { type: 'sync_room' } });
      }
      announcePresence();
      if (hostedRoom) announceHostedRoom();
      emitFn({
        type: 'welcome',
        userId: me.id,
        rooms: getLobbyRooms(),
        online: getOnlineUsers()
      });
    }
  };

  mqtt.onMessage = (topic, raw) => {
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      return;
    }

    if (topic === LOBBY_TOPIC) {
      if (data.type === 'room_announce' && data.room?.code) {
        discoveredRooms.set(data.room.code, { ...data.room, seenAt: Date.now() });
        emitLobby();
      } else if (data.type === 'room_closed' && data.code) {
        discoveredRooms.delete(data.code);
        emitLobby();
      }
      return;
    }

    if (topic === PRESENCE_TOPIC) {
      if (data.id) {
        discoveredUsers.set(data.id, { ...data, seenAt: Date.now() });
        emitLobby();
      }
      return;
    }

    if (topic === userTopic(me.id)) {
      if (data.type === 'room_state') {
        clearTimeout(joinTimeout);
        const code = data.room?.code || guestRoomCode;
        if (code && code !== guestRoomCode) {
          if (guestRoomCode) mqtt?.unsubscribe(tickTopic(guestRoomCode));
          mqtt?.subscribe(tickTopic(code));
        }
        guestRoomCode = code;
        if (data.rev) guestLastRev = data.rev;
      } else if (data.type === 'left_room' || data.type === 'error' || data.type === 'need_password') {
        clearTimeout(joinTimeout);
        if (data.type === 'left_room') {
          if (guestRoomCode) mqtt?.unsubscribe(tickTopic(guestRoomCode));
          guestRoomCode = null;
          guestLastRev = 0;
        }
      }
      emitFn(data);
      return;
    }

    if (guestRoomCode && topic === tickTopic(guestRoomCode)) {
      if (data.rev && data.rev > guestLastRev) {
        mqtt?.publish(hostTopic(guestRoomCode), { from: me.id, profile: myProfile(), msg: { type: 'sync_room' } });
      }
      return;
    }

    if (hostedRoom && topic === hostTopic(hostedRoom.code)) {
      if (data.from && data.msg) {
        processHostMessage(data.from, data.profile, data.msg);
      }
    }
  };

  mqtt.connect();

  if (!loopsStarted) {
    loopsStarted = true;
    // Bot tick & phase timeout for hosted room
    setInterval(() => {
      if (!hostedRoom || !hostedRoom.game) return;
      const c1 = checkPhaseTimeout(hostedRoom);
      const c2 = runBotStep(hostedRoom);
      if (c1 || c2) {
        broadcastHostedRoom();
      }
    }, 1300);

    // Periodic room, tick & presence heartbeat (ensures guests never miss a round transition)
    setInterval(() => {
      if (!mqtt?.connected) return;
      announcePresence();
      if (hostedRoom) {
        announceHostedRoom();
        mqtt.publish(tickTopic(hostedRoom.code), { rev: hostedRoom.rev || 1 });
      } else {
        emitLobby();
      }
    }, 3500);

    // Re-sync immediately when returning from background / lock screen on mobile
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && guestRoomCode && mqtt?.connected) {
        mqtt.publish(hostTopic(guestRoomCode), { from: myProfile().id, profile: myProfile(), msg: { type: 'sync_room' } });
      }
    });

    window.addEventListener('beforeunload', () => {
      if (hostedRoom) closeHostedRoom();
      else if (guestRoomCode) {
        mqtt?.publish(hostTopic(guestRoomCode), { from: myProfile().id, msg: { type: 'leave_room' } });
      }
    });
  }
}

export function sendOnlineRelay(msg) {
  const me = myProfile();

  if (msg.type === 'create_room') {
    if (hostedRoom) closeHostedRoom();
    if (guestRoomCode) {
      mqtt?.publish(hostTopic(guestRoomCode), { from: me.id, msg: { type: 'leave_room' } });
      guestRoomCode = null;
    }
    const code = String(1000 + Math.floor(Math.random() * 9000));
    const gameId = GAME_META[msg.gameId] ? msg.gameId : 'headsup';
    const settings = {};
    for (const gid of Object.keys(GAME_META)) settings[gid] = defaultSettingsFor(gid);

    hostedRoom = {
      code,
      gameId,
      privacy: ['open', 'password', 'private'].includes(msg.privacy) ? msg.privacy : 'open',
      password: String(msg.password || '').trim().slice(0, 20),
      locked: false,
      maxPlayers: 8,
      hostId: me.id,
      players: [{ id: me.id, name: me.name, avatar: me.avatar, border: me.border, isBot: false }],
      pendingRequests: [],
      chat: [],
      settings,
      history: [],
      game: null
    };
    mqtt?.subscribe(hostTopic(code));
    broadcastHostedRoom();
    return;
  }

  if (msg.type === 'sync_room') {
    if (room.players.some((p) => p.id === fromId)) {
      sendToUser(fromId, buildRoomPayloadFor(room, fromId));
    }
    return;
  }

  if (msg.type === 'join_room') {
    const code = String(msg.code || '').trim();
    if (!code) return;
    if (hostedRoom && hostedRoom.code === code) {
      broadcastHostedRoom();
      return;
    }
    if (hostedRoom) closeHostedRoom();
    guestRoomCode = code;
    guestLastRev = 0;
    mqtt?.subscribe(tickTopic(code));
    clearTimeout(joinTimeout);
    joinTimeout = setTimeout(() => {
      emitFn({ type: 'error', message: `ไม่พบห้อง ${code} หรือกัปตันไม่ได้เปิดห้องอยู่` });
      guestRoomCode = null;
    }, 4500);
    mqtt?.publish(hostTopic(code), { from: me.id, profile: me, msg });
    return;
  }

  if (msg.type === 'invite_user') {
    const code = hostedRoom?.code || guestRoomCode;
    if (!code || !msg.targetId) return;
    sendToUser(msg.targetId, {
      type: 'invite_received',
      code,
      gameId: hostedRoom?.gameId || 'headsup',
      fromName: me.name
    });
    emitFn({ type: 'toast', message: 'ส่งคำชวนแล้ว' });
    return;
  }

  if (msg.type === 'update_profile') {
    announcePresence();
    if (hostedRoom) processHostMessage(me.id, me, msg);
    else if (guestRoomCode) mqtt?.publish(hostTopic(guestRoomCode), { from: me.id, profile: me, msg });
    return;
  }

  if (hostedRoom) {
    processHostMessage(me.id, me, msg);
  } else if (guestRoomCode) {
    mqtt?.publish(hostTopic(guestRoomCode), { from: me.id, profile: me, msg });
    if (msg.type === 'leave_room') {
      guestRoomCode = null;
      emitFn({ type: 'left_room' });
    }
  }
}
