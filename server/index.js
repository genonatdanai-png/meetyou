import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { SimpleWSServer } from './wsServer.js';
import {
  GAME_META,
  defaultSettingsFor,
  createGameState,
  sanitizeGameForPlayer,
  handleGameAction,
  runBotStep,
  checkPhaseTimeout
} from './gameEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const PORT = Number(process.env.PORT) || 3000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

const BOT_PROFILES = [
  { name: 'น้องส้ม', avatar: '🐱', border: '#ff9650' },
  { name: 'พี่หมี', avatar: '🐻', border: '#a87c5a' },
  { name: 'เจ้าหมา', avatar: '🐶', border: '#5aaef2' },
  { name: 'กระต่ายน้อย', avatar: '🐰', border: '#f472b6' },
  { name: 'แพนด้า', avatar: '🐼', border: '#64748b' },
  { name: 'กบน้อย', avatar: '🐸', border: '#4ade80' },
  { name: 'จิ้งจอก', avatar: '🦊', border: 'rainbow' },
  { name: 'เพนกวิน', avatar: '🐧', border: '#38bdf8' },
  { name: 'ยูนิคอร์น', avatar: '🦄', border: '#c084fc' },
  { name: 'หมูอ้วน', avatar: '🐷', border: '#fb7185' }
];

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];
  let filePath = path.join(PUBLIC_DIR, urlPath === '/' ? 'index.html' : urlPath);
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(PUBLIC_DIR, 'index.html');
  }
  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

const wss = new SimpleWSServer(server);

// State
const users = new Map(); // userId -> { id, ws, name, avatar, border, hiddenOnline, allowInvites, roomCode }
const rooms = new Map(); // code -> room

function genRoomCode() {
  for (let i = 0; i < 100; i++) {
    const code = String(1000 + Math.floor(Math.random() * 9000));
    if (!rooms.has(code)) return code;
  }
  return String(Date.now()).slice(-4);
}

function getPublicRoomList() {
  const list = [];
  for (const r of rooms.values()) {
    if (r.privacy === 'private') continue;
    const host = r.players.find((p) => p.id === r.hostId);
    list.push({
      code: r.code,
      gameId: r.gameId,
      privacy: r.privacy,
      locked: r.locked,
      maxPlayers: r.maxPlayers,
      playerCount: r.players.length,
      playersPreview: r.players.slice(0, 4).map((p) => ({
        name: p.name,
        avatar: p.avatar,
        border: p.border
      })),
      hostName: host?.name || '',
      inGame: Boolean(r.game)
    });
  }
  return list;
}

function getOnlineUsersList() {
  const list = [];
  for (const u of users.values()) {
    if (!u.name || u.hiddenOnline) continue;
    list.push({
      id: u.id,
      name: u.name,
      avatar: u.avatar,
      border: u.border,
      roomCode: u.roomCode,
      allowInvites: u.allowInvites
    });
  }
  return list;
}

function broadcastLobby() {
  const payload = JSON.stringify({
    type: 'lobby_update',
    rooms: getPublicRoomList(),
    online: getOnlineUsersList()
  });
  for (const u of users.values()) {
    u.ws.send(payload);
  }
}

function broadcastRoom(room) {
  for (const p of room.players) {
    if (p.isBot) continue;
    const u = users.get(p.id);
    if (!u) continue;
    u.ws.send({
      type: 'room_state',
      room: {
        code: room.code,
        gameId: room.gameId,
        privacy: room.privacy,
        locked: room.locked,
        maxPlayers: room.maxPlayers,
        hostId: room.hostId,
        players: room.players,
        pendingRequests: p.id === room.hostId ? room.pendingRequests : [],
        chat: room.chat.slice(-60),
        settings: room.settings,
        history: room.history.slice(-15),
        game: sanitizeGameForPlayer(room, room.game, p.id)
      }
    });
  }
  broadcastLobby();
}

function removeUserFromRoom(user) {
  if (!user.roomCode) return;
  const room = rooms.get(user.roomCode);
  user.roomCode = null;
  if (!room) return;

  room.players = room.players.filter((p) => p.id !== user.id);
  const humanPlayers = room.players.filter((p) => !p.isBot);
  if (humanPlayers.length === 0) {
    rooms.delete(room.code);
    broadcastLobby();
    return;
  }
  if (room.hostId === user.id) {
    room.hostId = humanPlayers[0].id;
    room.chat.push({
      id: crypto.randomUUID(),
      system: true,
      text: `${humanPlayers[0].name} เป็นกัปตันห้องคนใหม่`,
      at: Date.now()
    });
  }
  broadcastRoom(room);
}

// Bot automation & phase timeout loop
setInterval(() => {
  for (const room of rooms.values()) {
    if (!room.game) continue;
    const c1 = checkPhaseTimeout(room);
    const c2 = runBotStep(room);
    if (c1 || c2) {
      broadcastRoom(room);
    }
  }
}, 1300);

// Keepalive ping for cloud reverse proxies
setInterval(() => {
  for (const client of wss.clients) {
    if (client.readyState === 1) client.ping();
  }
}, 25000);

wss.on('connection', (ws) => {
  let userId = null;

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }

    if (msg.type === 'hello') {
      userId = msg.userId || crypto.randomUUID();
      const existing = users.get(userId);
      const user = {
        id: userId,
        ws,
        name: String(msg.name || existing?.name || '').trim().slice(0, 20),
        avatar: msg.avatar || existing?.avatar || 'default',
        border: msg.border || existing?.border || 'rainbow',
        hiddenOnline: Boolean(msg.hiddenOnline),
        allowInvites: msg.allowInvites !== false,
        roomCode: existing?.roomCode || null
      };
      users.set(userId, user);

      // Update profile in current room if reconnected
      if (user.roomCode && rooms.has(user.roomCode)) {
        const room = rooms.get(user.roomCode);
        const rp = room.players.find((p) => p.id === userId);
        if (rp) {
          rp.name = user.name;
          rp.avatar = user.avatar;
          rp.border = user.border;
        }
        broadcastRoom(room);
      }

      ws.send({
        type: 'welcome',
        userId,
        rooms: getPublicRoomList(),
        online: getOnlineUsersList()
      });
      broadcastLobby();
      return;
    }

    const user = userId ? users.get(userId) : null;
    if (!user) return;

    if (msg.type === 'update_profile') {
      if (msg.name !== undefined) user.name = String(msg.name).trim().slice(0, 20);
      if (msg.avatar !== undefined) user.avatar = msg.avatar;
      if (msg.border !== undefined) user.border = msg.border;
      if (msg.hiddenOnline !== undefined) user.hiddenOnline = Boolean(msg.hiddenOnline);
      if (msg.allowInvites !== undefined) user.allowInvites = Boolean(msg.allowInvites);

      if (user.roomCode && rooms.has(user.roomCode)) {
        const room = rooms.get(user.roomCode);
        const rp = room.players.find((p) => p.id === user.id);
        if (rp) {
          rp.name = user.name;
          rp.avatar = user.avatar;
          rp.border = user.border;
          broadcastRoom(room);
        }
      } else {
        broadcastLobby();
      }
      return;
    }

    if (msg.type === 'create_room') {
      removeUserFromRoom(user);
      const code = genRoomCode();
      const gameId = GAME_META[msg.gameId] ? msg.gameId : 'headsup';
      const settings = {};
      for (const gid of Object.keys(GAME_META)) {
        settings[gid] = defaultSettingsFor(gid);
      }
      const room = {
        code,
        gameId,
        privacy: ['open', 'password', 'private'].includes(msg.privacy) ? msg.privacy : 'open',
        password: String(msg.password || '').trim().slice(0, 20),
        locked: false,
        maxPlayers: Math.min(15, Math.max(2, Number(msg.maxPlayers) || 8)),
        hostId: user.id,
        players: [{
          id: user.id,
          name: user.name || 'ผู้เล่น',
          avatar: user.avatar,
          border: user.border,
          isBot: false
        }],
        pendingRequests: [],
        chat: [],
        settings,
        history: [],
        game: null
      };
      rooms.set(code, room);
      user.roomCode = code;
      broadcastRoom(room);
      return;
    }

    if (msg.type === 'join_room') {
      const code = String(msg.code || '').trim();
      const room = rooms.get(code);
      if (!room) {
        ws.send({ type: 'error', message: `ไม่พบห้อง ${code}` });
        return;
      }
      if (room.players.some((p) => p.id === user.id)) {
        user.roomCode = code;
        broadcastRoom(room);
        return;
      }
      if (room.locked) {
        ws.send({ type: 'error', message: 'ห้องนี้ถูกล็อกอยู่' });
        return;
      }
      if (room.players.length >= room.maxPlayers) {
        ws.send({ type: 'error', message: 'ห้องเต็มแล้ว' });
        return;
      }
      if (room.privacy === 'password') {
        if (String(msg.password || '').trim() !== room.password) {
          ws.send({ type: 'need_password', code });
          return;
        }
      } else if (room.privacy === 'open' && !msg.byCodeDirect && room.hostId !== user.id) {
        // Host approval flow for open rooms unless invited
        if (!msg.invited) {
          if (!room.pendingRequests.some((r) => r.id === user.id)) {
            room.pendingRequests.push({
              id: user.id,
              name: user.name,
              avatar: user.avatar,
              border: user.border
            });
          }
          ws.send({ type: 'toast', message: `ส่งคำขอเข้าห้อง ${code} แล้ว รอกัปตันกดรับ` });
          broadcastRoom(room);
          return;
        }
      }

      removeUserFromRoom(user);
      room.players.push({
        id: user.id,
        name: user.name || 'ผู้เล่น',
        avatar: user.avatar,
        border: user.border,
        isBot: false
      });
      user.roomCode = code;
      room.chat.push({
        id: crypto.randomUUID(),
        system: true,
        text: `${user.name} เข้าห้องแล้ว`,
        at: Date.now()
      });
      broadcastRoom(room);
      return;
    }

    if (msg.type === 'approve_join') {
      const room = user.roomCode ? rooms.get(user.roomCode) : null;
      if (!room || room.hostId !== user.id) return;
      const reqIdx = room.pendingRequests.findIndex((r) => r.id === msg.targetId);
      if (reqIdx === -1) return;
      const [reqUser] = room.pendingRequests.splice(reqIdx, 1);
      const target = users.get(reqUser.id);
      if (target && room.players.length < room.maxPlayers) {
        removeUserFromRoom(target);
        room.players.push({
          id: target.id,
          name: target.name,
          avatar: target.avatar,
          border: target.border,
          isBot: false
        });
        target.roomCode = room.code;
        room.chat.push({
          id: crypto.randomUUID(),
          system: true,
          text: `${target.name} เข้าห้องแล้ว`,
          at: Date.now()
        });
      }
      broadcastRoom(room);
      return;
    }

    if (msg.type === 'reject_join') {
      const room = user.roomCode ? rooms.get(user.roomCode) : null;
      if (!room || room.hostId !== user.id) return;
      room.pendingRequests = room.pendingRequests.filter((r) => r.id !== msg.targetId);
      const target = users.get(msg.targetId);
      if (target) target.ws.send({ type: 'toast', message: `กัปตันห้อง ${room.code} ปฏิเสธคำขอเข้าห้อง` });
      broadcastRoom(room);
      return;
    }

    if (msg.type === 'leave_room') {
      removeUserFromRoom(user);
      ws.send({ type: 'left_room' });
      return;
    }

    if (msg.type === 'update_room') {
      const room = user.roomCode ? rooms.get(user.roomCode) : null;
      if (!room || room.hostId !== user.id) return;
      if (msg.gameId && GAME_META[msg.gameId]) room.gameId = msg.gameId;
      if (msg.maxPlayers) room.maxPlayers = Math.min(15, Math.max(2, Number(msg.maxPlayers)));
      if (msg.locked !== undefined) room.locked = Boolean(msg.locked);
      broadcastRoom(room);
      return;
    }

    if (msg.type === 'update_settings') {
      const room = user.roomCode ? rooms.get(user.roomCode) : null;
      if (!room || room.hostId !== user.id) return;
      const gid = msg.gameId || room.gameId;
      if (GAME_META[gid] && msg.settings) {
        room.settings[gid] = { ...(room.settings[gid] || defaultSettingsFor(gid)), ...msg.settings };
        broadcastRoom(room);
      }
      return;
    }

    if (msg.type === 'add_bot') {
      const room = user.roomCode ? rooms.get(user.roomCode) : null;
      if (!room || room.hostId !== user.id || room.game) return;
      if (room.players.length >= room.maxPlayers) return;
      const usedNames = new Set(room.players.map((p) => p.name));
      const profile = BOT_PROFILES.find((b) => !usedNames.has(b.name)) || {
        name: `บอท ${room.players.length + 1}`,
        avatar: '🤖',
        border: '#5aaef2'
      };
      room.players.push({
        id: 'bot_' + crypto.randomUUID().slice(0, 8),
        name: profile.name,
        avatar: profile.avatar,
        border: profile.border,
        isBot: true
      });
      broadcastRoom(room);
      return;
    }

    if (msg.type === 'remove_player') {
      const room = user.roomCode ? rooms.get(user.roomCode) : null;
      if (!room || room.hostId !== user.id || msg.targetId === user.id) return;
      room.players = room.players.filter((p) => p.id !== msg.targetId);
      const target = users.get(msg.targetId);
      if (target && target.roomCode === room.code) {
        target.roomCode = null;
        target.ws.send({ type: 'left_room' });
        target.ws.send({ type: 'toast', message: 'คุณถูกเชิญออกจากห้อง' });
      }
      broadcastRoom(room);
      return;
    }

    if (msg.type === 'invite_user') {
      const room = user.roomCode ? rooms.get(user.roomCode) : null;
      const target = users.get(msg.targetId);
      if (!room || !target || !target.allowInvites) return;
      target.ws.send({
        type: 'invite_received',
        code: room.code,
        gameId: room.gameId,
        fromName: user.name
      });
      ws.send({ type: 'toast', message: `ส่งคำชวนให้ ${target.name} แล้ว` });
      return;
    }

    if (msg.type === 'chat') {
      const room = user.roomCode ? rooms.get(user.roomCode) : null;
      if (!room) return;
      const text = String(msg.text || '').trim().slice(0, 200);
      if (!text) return;
      room.chat.push({
        id: crypto.randomUUID(),
        userId: user.id,
        name: user.name,
        avatar: user.avatar,
        text,
        at: Date.now()
      });
      broadcastRoom(room);
      return;
    }

    if (msg.type === 'clear_chat') {
      const room = user.roomCode ? rooms.get(user.roomCode) : null;
      if (!room) return;
      room.chat = [];
      broadcastRoom(room);
      return;
    }

    if (msg.type === 'start_game') {
      const room = user.roomCode ? rooms.get(user.roomCode) : null;
      if (!room || room.hostId !== user.id) return;
      const meta = GAME_META[room.gameId];
      if (room.players.length < meta.minPlayers) {
        ws.send({ type: 'error', message: `เกม ${meta.name} ต้องมีผู้เล่นอย่างน้อย ${meta.minPlayers} คน` });
        return;
      }
      room.game = createGameState(room);
      broadcastRoom(room);
      return;
    }

    if (msg.type === 'game_action') {
      const room = user.roomCode ? rooms.get(user.roomCode) : null;
      if (!room || !room.game) return;
      const res = handleGameAction(room, user.id, msg.action, msg.payload || {});
      if (res.finished) {
        const entry = {
          id: crypto.randomUUID(),
          gameId: room.game.id,
          gameName: GAME_META[room.game.id]?.name || room.game.id,
          winnerText: room.game.winnerText,
          scores: room.players.map((p) => ({ name: p.name, avatar: p.avatar, score: room.game.scores[p.id] || 0 }))
            .sort((a, b) => b.score - a.score),
          at: Date.now()
        };
        room.history.unshift(entry);
        for (const p of room.players) {
          if (!p.isBot) {
            users.get(p.id)?.ws.send({ type: 'match_history_add', entry });
          }
        }
      }
      if (res.changed) {
        broadcastRoom(room);
      }
      return;
    }

    if (msg.type === 'back_to_lobby') {
      const room = user.roomCode ? rooms.get(user.roomCode) : null;
      if (!room || room.hostId !== user.id) return;
      room.game = null;
      broadcastRoom(room);
      return;
    }
  });

  ws.on('close', () => {
    if (userId && users.has(userId)) {
      const u = users.get(userId);
      if (u.ws === ws) {
        removeUserFromRoom(u);
        users.delete(userId);
        broadcastLobby();
      }
    }
  });
});

server.listen(PORT, () => {
  console.log(`meetyou server running at http://localhost:${PORT}`);
});
