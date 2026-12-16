import {
  GAME_META,
  defaultSettingsFor,
  createGameState,
  sanitizeGameForPlayer,
  handleGameAction,
  runBotStep
} from './engine/gameEngine.js';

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

let emitFn = () => {};
let myProfile = null;
let myRoom = null;
let botTimer = null;

function emitRoom() {
  if (!myRoom || !myProfile) return;
  emitFn({
    type: 'room_state',
    room: {
      code: myRoom.code,
      gameId: myRoom.gameId,
      privacy: myRoom.privacy,
      locked: myRoom.locked,
      maxPlayers: myRoom.maxPlayers,
      hostId: myRoom.hostId,
      players: myRoom.players,
      pendingRequests: [],
      chat: myRoom.chat.slice(-60),
      settings: myRoom.settings,
      history: myRoom.history.slice(-15),
      game: sanitizeGameForPlayer(myRoom, myRoom.game, myProfile.userId)
    }
  });
}

function startBotLoop() {
  if (botTimer) return;
  botTimer = setInterval(() => {
    if (myRoom && myRoom.game && runBotStep(myRoom)) {
      emitRoom();
    }
  }, 1300);
}

export function initLocalFallback(profile, onMessage) {
  myProfile = { ...profile };
  emitFn = onMessage;
  startBotLoop();
  emitFn({ type: '_conn', connected: true });
  emitFn({
    type: 'welcome',
    userId: myProfile.userId,
    rooms: myRoom ? [roomSummary(myRoom)] : [],
    online: [{ id: myProfile.userId, name: myProfile.name || 'ผู้เล่น', avatar: myProfile.avatar, border: myProfile.border, roomCode: myRoom?.code || null, allowInvites: true }]
  });
}

function roomSummary(r) {
  return {
    code: r.code,
    gameId: r.gameId,
    privacy: r.privacy,
    locked: r.locked,
    maxPlayers: r.maxPlayers,
    playerCount: r.players.length,
    hostName: myProfile?.name || 'คุณ',
    inGame: Boolean(r.game)
  };
}

export function handleLocalMessage(msg) {
  if (!myProfile) return;

  if (msg.type === 'update_profile') {
    if (msg.name !== undefined) myProfile.name = msg.name;
    if (msg.avatar !== undefined) myProfile.avatar = msg.avatar;
    if (msg.border !== undefined) myProfile.border = msg.border;
    if (myRoom) {
      const me = myRoom.players.find((p) => p.id === myProfile.userId);
      if (me) {
        me.name = myProfile.name;
        me.avatar = myProfile.avatar;
        me.border = myProfile.border;
      }
      emitRoom();
    }
    return;
  }

  if (msg.type === 'create_room') {
    const code = String(1000 + Math.floor(Math.random() * 9000));
    const gameId = GAME_META[msg.gameId] ? msg.gameId : 'headsup';
    const settings = {};
    for (const gid of Object.keys(GAME_META)) settings[gid] = defaultSettingsFor(gid);
    myRoom = {
      code,
      gameId,
      privacy: msg.privacy || 'open',
      password: msg.password || '',
      locked: false,
      maxPlayers: 8,
      hostId: myProfile.userId,
      players: [{
        id: myProfile.userId,
        name: myProfile.name || 'ผู้เล่น',
        avatar: myProfile.avatar,
        border: myProfile.border,
        isBot: false
      }],
      pendingRequests: [],
      chat: [],
      settings,
      history: [],
      game: null
    };
    emitRoom();
    return;
  }

  if (msg.type === 'join_room') {
    emitFn({ type: 'error', message: 'โหมด GitHub Pages รองรับการเล่นกับบอทในเครื่อง — สำหรับเล่นข้ามเครื่องกรุณาเชื่อมต่อเซิร์ฟเวอร์ Node.js' });
    return;
  }

  if (msg.type === 'leave_room') {
    myRoom = null;
    emitFn({ type: 'left_room' });
    return;
  }

  if (!myRoom) return;

  if (msg.type === 'update_room') {
    if (msg.gameId && GAME_META[msg.gameId]) myRoom.gameId = msg.gameId;
    if (msg.maxPlayers) myRoom.maxPlayers = Math.min(15, Math.max(2, Number(msg.maxPlayers)));
    if (msg.locked !== undefined) myRoom.locked = Boolean(msg.locked);
    emitRoom();
  } else if (msg.type === 'update_settings') {
    const gid = msg.gameId || myRoom.gameId;
    myRoom.settings[gid] = { ...(myRoom.settings[gid] || defaultSettingsFor(gid)), ...msg.settings };
    emitRoom();
  } else if (msg.type === 'add_bot') {
    if (myRoom.players.length >= myRoom.maxPlayers) return;
    const used = new Set(myRoom.players.map((p) => p.name));
    const bp = BOT_PROFILES.find((b) => !used.has(b.name)) || { name: `บอท ${myRoom.players.length + 1}`, avatar: '🤖', border: '#5aaef2' };
    myRoom.players.push({ id: 'bot_' + Math.random().toString(36).slice(2, 8), ...bp, isBot: true });
    emitRoom();
  } else if (msg.type === 'remove_player') {
    myRoom.players = myRoom.players.filter((p) => p.id !== msg.targetId);
    emitRoom();
  } else if (msg.type === 'chat') {
    myRoom.chat.push({ id: String(Date.now()), userId: myProfile.userId, name: myProfile.name, text: msg.text, at: Date.now() });
    emitRoom();
  } else if (msg.type === 'clear_chat') {
    myRoom.chat = [];
    emitRoom();
  } else if (msg.type === 'start_game') {
    const meta = GAME_META[myRoom.gameId];
    if (myRoom.players.length < meta.minPlayers) {
      emitFn({ type: 'error', message: `เกม ${meta.name} ต้องมีผู้เล่นอย่างน้อย ${meta.minPlayers} คน (กด + เชิญ เพื่อเพิ่มบอท)` });
      return;
    }
    myRoom.game = createGameState(myRoom);
    emitRoom();
  } else if (msg.type === 'game_action' && myRoom.game) {
    const res = handleGameAction(myRoom, myProfile.userId, msg.action, msg.payload || {});
    if (res.finished) {
      emitFn({
        type: 'match_history_add',
        entry: {
          id: String(Date.now()),
          gameId: myRoom.game.id,
          gameName: GAME_META[myRoom.game.id]?.name || myRoom.game.id,
          winnerText: myRoom.game.winnerText,
          at: Date.now()
        }
      });
    }
    if (res.changed) emitRoom();
  } else if (msg.type === 'back_to_lobby') {
    myRoom.game = null;
    emitRoom();
  }
}
