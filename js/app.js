import {
  AVATARS,
  BORDER_SWATCHES,
  GAMES,
  getGameById,
  renderGameSVG,
  renderBrandIcon,
  renderAvatar,
  escHtml
} from './data.js';
import { connectWS, sendWS, onWSMessage, getConnected, playTone, haptic, showToast } from './ws.js';
import { renderRoomLobby, renderGameSettingsPage, bindRoomEvents } from './room.js';
import { renderGameScreen, bindGameEvents } from './games.js';

const STORAGE_KEY = 'meetyou_profile_v1';
const HISTORY_KEY = 'meetyou_history_v1';

function loadProfile() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return {
    userId: 'u_' + Math.random().toString(36).slice(2, 10),
    name: '',
    avatar: 'default',
    border: 'rainbow',
    seenOnboarding: false,
    sound: true,
    haptic: true,
    allowInvites: true,
    hiddenOnline: false
  };
}

function saveProfile() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.profile));
}

function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
  } catch {
    return [];
  }
}

const state = {
  profile: loadProfile(),
  route: 'home', // onboarding | name | home | all_games | find | settings | room | room_settings
  onbSlide: 0,
  heroIdx: 4, // Start on ทายคำบนหัว or first card
  connected: false,
  publicRooms: [],
  onlineUsers: [],
  room: null,
  draftSettings: null,
  privateNotes: [],
  notifications: [],
  history: loadHistory(),
  drawerOpen: false,
  modal: null, // null | avatar | create_room | rules | history | notifications | share | invite | feedback | password
  modalData: {},
  ui: {
    hideChat: false,
    noteMode: false,
    rulesGameId: 'headsup',
    createGameId: 'headsup',
    createPrivacy: 'open',
    createPassword: '',
    focusRoomCode: false
  }
};

// Check URL ?room=XXXX
let pendingJoinRoom = new URLSearchParams(location.search).get('room');

// Initial route decision
if (pendingJoinRoom) {
  state.profile.seenOnboarding = true;
  state.route = state.profile.name ? 'home' : 'name';
} else if (!state.profile.seenOnboarding) {
  state.route = 'onboarding';
} else if (!state.profile.name) {
  state.route = 'name';
} else {
  state.route = 'home';
}

onWSMessage((msg) => {
  if (msg.type === '_conn') {
    state.connected = msg.connected;
    render();
  } else if (msg.type === 'welcome') {
    state.profile.userId = msg.userId;
    saveProfile();
    state.publicRooms = msg.rooms || [];
    state.onlineUsers = msg.online || [];
    if (pendingJoinRoom && state.profile.name && !state.room) {
      const code = pendingJoinRoom;
      pendingJoinRoom = null;
      sendWS({ type: 'join_room', code, byCodeDirect: true });
    }
    render();
  } else if (msg.type === 'lobby_update') {
    state.publicRooms = msg.rooms || [];
    state.onlineUsers = msg.online || [];
    if (state.route !== 'room' && state.route !== 'room_settings') render();
    else if (state.modal === 'invite') renderModal();
  } else if (msg.type === 'room_state') {
    const wasInRoom = Boolean(state.room);
    state.room = msg.room;
    if (!wasInRoom || (state.route !== 'home' && state.route !== 'find' && state.route !== 'all_games' && state.route !== 'settings' && state.route !== 'room_settings')) {
      state.route = 'room';
    }
    if (state.room.game && state.route === 'room_settings') {
      state.route = 'room';
    }
    playTone(state.profile.sound, 580, 0.06);
    render();
  } else if (msg.type === 'left_room') {
    state.room = null;
    state.privateNotes = [];
    if (state.route === 'room' || state.route === 'room_settings') {
      state.route = 'home';
    }
    render();
  } else if (msg.type === 'error') {
    showToast(msg.message, true);
  } else if (msg.type === 'toast') {
    showToast(msg.message);
  } else if (msg.type === 'need_password') {
    openModal('password', { code: msg.code });
  } else if (msg.type === 'invite_received') {
    state.notifications.unshift({
      id: Date.now(),
      type: 'invite',
      code: msg.code,
      gameId: msg.gameId,
      fromName: msg.fromName,
      at: Date.now()
    });
    showToast(`${msg.fromName} ชวนคุณเข้าห้อง ${msg.code}`);
    playTone(state.profile.sound, 740, 0.12);
    haptic(state.profile.haptic, 30);
    render();
  } else if (msg.type === 'match_history_add') {
    state.history.unshift(msg.entry);
    state.history = state.history.slice(0, 30);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(state.history));
  }
});

// Live countdown timer ticker
setInterval(() => {
  document.querySelectorAll('[data-timer]').forEach((el) => {
    const endsAt = Number(el.dataset.timer);
    if (!endsAt) return;
    const rem = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
    const m = Math.floor(rem / 60);
    const s = rem % 60;
    el.textContent = `⏱ ${m}:${String(s).padStart(2, '0')}`;
  });
}, 500);

function openModal(name, data = {}) {
  state.modal = name;
  state.modalData = data;
  renderModal();
}

function closeModal() {
  state.modal = null;
  state.modalData = {};
  document.getElementById('modal-root').innerHTML = '';
}

function renderTopBar() {
  const unread = state.notifications.length;
  return `
    <header class="topbar">
      <div class="topbar-left">
        <button class="icon-btn" id="btn-menu" aria-label="เมนู">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
        </button>
        <button class="wordmark" id="btn-logo-home">
          <span class="wm-a">meet</span><span class="wm-b">you</span>
        </button>
      </div>
      <div class="topbar-right">
        <button class="icon-btn" id="btn-notif" aria-label="การแจ้งเตือน">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
          ${unread ? `<span class="badge-dot"></span>` : ''}
        </button>
        <span class="status-dot ${state.connected ? '' : 'off'}" title="${state.connected ? 'ออนไลน์' : 'กำลังเชื่อมต่อ...'}"></span>
        <button id="btn-top-avatar" aria-label="โปรไฟล์">
          ${renderAvatar(state.profile.avatar, state.profile.border, 38)}
        </button>
      </div>
    </header>
  `;
}

function renderBottomNav() {
  const active = state.route;
  return `
    ${state.room && state.route !== 'room' && state.route !== 'room_settings' ? `
      <div class="mini-room-bar">
        <span>ห้อง ${state.room.code} · ${escHtml(getGameById(state.room.gameId).name)} · ${state.room.players.length}/${state.room.maxPlayers} คน</span>
        <button id="btn-return-room">กลับห้อง</button>
      </div>
    ` : ''}
    <nav class="bnav">
      <button class="bnav-item ${active === 'home' ? 'active' : ''}" data-nav="home">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1z"/></svg>
        <span>หน้าหลัก</span>
      </button>
      <button class="bnav-item ${active === 'find' ? 'active' : ''}" data-nav="scan">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10"/></svg>
        <span>สแกน</span>
      </button>
      <button class="bnav-item" data-nav="history">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
        <span>ประวัติ</span>
      </button>
      <button class="bnav-item ${active === 'settings' ? 'active' : ''}" data-nav="settings">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
        <span>ตั้งค่า</span>
      </button>
    </nav>
  `;
}

function renderOnboarding() {
  const slides = [
    {
      icon: renderBrandIcon(118),
      title: 'meetyou',
      sub: 'บอร์ดเกมปาร์ตี้ เล่นด้วยมือถือของทุกคนในวง'
    },
    {
      icon: `<div style="width:118px;height:118px;border-radius:50%;background:#5aaef2;display:grid;place-items:center;font-size:52px">📱</div>`,
      title: 'ชวนเพื่อนเข้าห้อง',
      sub: 'สร้างห้อง แชร์เลข 4 หลัก หรือส่งลิงก์ให้เพื่อนกดเข้าวงได้ทันที'
    },
    {
      icon: `<div style="width:118px;height:118px;border-radius:50%;background:#15a370;display:grid;place-items:center;font-size:52px">🎲</div>`,
      title: 'เลือกเกม แล้วเริ่มเลย',
      sub: 'รวม 12 บอร์ดเกมสุดฮิต ไม่ต้องพกการ์ดหรือจดคะแนนให้วุ่นวาย'
    }
  ];
  const cur = slides[state.onbSlide];
  return `
    <div class="shell">
      <div class="onb">
        <div class="onb-bars">
          ${slides.map((_, i) => `<div class="onb-bar ${i <= state.onbSlide ? 'active' : ''}"><span></span></div>`).join('')}
        </div>
        <div class="onb-body" id="onb-tap">
          <div class="onb-icon">${cur.icon}</div>
          <h1 class="onb-title">${cur.title}</h1>
          <p class="onb-sub">${cur.sub}</p>
        </div>
        <div class="onb-foot">
          <button class="onb-skip" id="onb-skip">${state.onbSlide === 2 ? 'เริ่มใช้งาน' : 'ข้าม'}</button>
        </div>
      </div>
    </div>
  `;
}

function renderNameScreen() {
  return `
    <div class="shell">
      <div class="name-screen">
        <div class="name-top">
          <span class="status-dot ${state.connected ? '' : 'off'}"></span>
        </div>
        <div class="name-card">
          <div class="wordmark" style="font-size:32px">
            <span class="wm-a">meet</span><span class="wm-b">you</span>
          </div>
          <div class="name-sub">บอร์ดเกมสุดง่าย บนมือถือ</div>

          <div class="avatar-edit-wrap">
            ${renderAvatar(state.profile.avatar, state.profile.border, 108)}
            <button class="avatar-edit-btn" id="btn-pick-avatar" title="เปลี่ยนรูปโปรไฟล์">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
            </button>
          </div>

          <form id="form-enter-name" style="width:100%;display:flex;flex-direction:column;gap:12px">
            <input class="name-input" id="inp-player-name" value="${escHtml(state.profile.name)}" placeholder="ใส่ชื่อของคุณ เพื่อเข้าเล่น" maxlength="20" required />
            <button class="btn-primary" type="submit">เข้าไปเลย</button>
          </form>

          <p class="name-note">
            ไม่ต้องพกการ์ด หรือจดคะแนนให้วุ่นวาย<br/>
            สร้างห้อง เลือกเกม แล้วไปสนุกกันเล้ยยย
          </p>
        </div>
      </div>
    </div>
  `;
}

function renderRoomCard(r) {
  const meta = getGameById(r.gameId);
  return `
    <div class="room-card">
      <div class="room-card-top">
        <div class="room-card-ico">${renderGameSVG(r.gameId)}</div>
        <div class="room-card-meta">
          <strong>ห้อง ${r.code} ${r.inGame ? `<span class="pill-tag warn">กำลังเล่น</span>` : `<span class="pill-tag ok">รอเริ่มเกม</span>`}</strong>
          <span>${escHtml(meta.name)} · ${r.playerCount}/${r.maxPlayers} คน · กัปตัน ${escHtml(r.hostName)}</span>
        </div>
      </div>
      <button class="room-join-btn ${r.locked ? 'locked' : ''}" data-join-code="${r.code}" ${r.locked ? 'disabled' : ''}>
        ${r.locked ? '🔒 ล็อก' : (r.privacy === 'password' ? '🔑 ใส่รหัสเข้าร่วม' : 'ขอเข้าร่วม')}
      </button>
    </div>
  `;
}

function renderHome() {
  return `
    <div class="hero-wrap">
      <div class="hero-track" id="hero-track">
        ${GAMES.map((g) => `
          <div class="hero-card ${g.bannerClass}">
            <div class="hero-info">
              <span class="hero-tag">${escHtml(g.tag)}</span>
              <h2 class="hero-title">${escHtml(g.name)}</h2>
              <p class="hero-desc">${escHtml(g.desc)}</p>
              <button class="hero-cta" data-quick-create="${g.id}">เล่นเลย</button>
            </div>
            <div class="hero-art">${renderGameSVG(g.id)}</div>
          </div>
        `).join('')}
      </div>
      <div class="hero-dots" id="hero-dots">
        ${GAMES.map((_, i) => `<button class="hero-dot ${i === state.heroIdx ? 'active' : ''}" data-dot="${i}"></button>`).join('')}
      </div>
    </div>

    <div class="quick-grid">
      <button class="quick-card" id="btn-quick-create">
        <div class="quick-ico blue">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M12 11v6M9 14h6"/></svg>
        </div>
        <div class="quick-txt">
          <strong>สร้างห้อง</strong>
          <span>ชวนเพื่อนมาเล่น</span>
        </div>
        <span class="quick-arr">›</span>
      </button>
      <button class="quick-card green-arr" id="btn-quick-find">
        <div class="quick-ico green">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        </div>
        <div class="quick-txt">
          <strong>หาห้องเล่น</strong>
          <span>ดูห้องที่เปิดอยู่</span>
        </div>
        <span class="quick-arr">›</span>
      </button>
    </div>

    <div class="sec-head">
      <h2>เลือกเกม</h2>
      <button class="sec-link" id="btn-all-games">ดูทั้งหมด</button>
    </div>
    <div class="game-strip">
      ${GAMES.map((g) => `
        <button class="game-tile" data-quick-create="${g.id}">
          <span class="game-circle">${renderGameSVG(g.id)}</span>
          <span class="game-tile-name">${escHtml(g.name)}</span>
        </button>
      `).join('')}
    </div>

    <div class="sec-head">
      <h2>ห้องที่เปิดอยู่ตอนนี้ <small>${state.publicRooms.length} ห้อง</small></h2>
      <button class="sec-link" id="btn-all-rooms">ดูทั้งหมด</button>
    </div>
    ${state.publicRooms.length === 0
      ? `<div class="empty-card">ยังไม่มีห้องที่เปิดอยู่ตอนนี้<br/><span class="muted">กด "สร้างห้อง" เพื่อเริ่มวงกับเพื่อนได้เลย!</span></div>`
      : `<div class="rooms-grid">${state.publicRooms.slice(0, 4).map(renderRoomCard).join('')}</div>`}
  `;
}

function renderAllGames() {
  return `
    <div class="sub-head">
      <div class="sub-head-left">
        <button class="back-btn" data-nav="home">‹</button>
        <h2 class="sub-title">เลือกเกม</h2>
      </div>
    </div>
    <div class="game-grid-all">
      ${GAMES.map((g) => `
        <button class="game-tile" data-quick-create="${g.id}">
          <span class="game-circle">${renderGameSVG(g.id)}</span>
          <span class="game-tile-name">${escHtml(g.name)}</span>
        </button>
      `).join('')}
    </div>
  `;
}

function renderFindRoom() {
  return `
    <div class="sub-head">
      <div class="sub-head-left">
        <button class="back-btn" data-nav="home">‹</button>
        <h2 class="sub-title">หาห้องเล่น</h2>
      </div>
      <button class="btn-soft" id="btn-find-create" style="color:var(--ac)">+ สร้างห้อง</button>
    </div>

    <div class="find-bar">
      <div class="online-pill" title="คนออนไลน์ตอนนี้">
        <span class="status-dot"></span>
        <span>${state.onlineUsers.length} คนออนไลน์</span>
      </div>
      <form class="search-box" id="form-search-code">
        <input id="inp-room-code" name="code" placeholder="เลขห้อง 4 หลัก" inputmode="numeric" maxlength="4" />
        <button type="submit">ค้นหา</button>
      </form>
    </div>

    ${state.publicRooms.length === 0
      ? `<div class="empty-card">ยังไม่มีห้องที่เปิดอยู่ตอนนี้ ลองสร้างห้องใหม่ดูสิ!</div>`
      : `<div class="rooms-grid">${state.publicRooms.map(renderRoomCard).join('')}</div>`}
  `;
}

function renderGlobalSettings() {
  const p = state.profile;
  return `
    <div class="sub-head">
      <div class="sub-head-left">
        <button class="back-btn" data-nav="home">‹</button>
        <h2 class="sub-title">ตั้งค่า</h2>
      </div>
    </div>

    <div class="card">
      <div class="row-between">
        <div class="row">
          ${renderAvatar(p.avatar, p.border, 54)}
          <div>
            <strong style="font-size:17px">${escHtml(p.name)}</strong>
            <div class="muted">แตะเพื่อแก้ไขชื่อหรือรูปโปรไฟล์</div>
          </div>
        </div>
        <button class="btn-soft" id="btn-edit-profile">แก้ไข</button>
      </div>
    </div>

    <div class="card">
      <div class="set-label" style="margin-top:0">เสียงและการสั่น</div>
      <div class="set-row">
        <span>เสียงเอฟเฟกต์</span>
        <button class="toggle ${p.sound ? 'on' : ''}" data-ptoggle="sound"></button>
      </div>
      <div class="set-row">
        <span>การสั่นแจ้งเตือน</span>
        <button class="toggle ${p.haptic ? 'on' : ''}" data-ptoggle="haptic"></button>
      </div>
    </div>

    <div class="card">
      <div class="set-label" style="margin-top:0">คำชวนและความเป็นส่วนตัว</div>
      <div class="set-row">
        <span>รับคำชวนเข้าห้อง</span>
        <button class="toggle ${p.allowInvites ? 'on' : ''}" data-ptoggle="allowInvites"></button>
      </div>
      <div class="set-row">
        <span>ซ่อนตัวจากคนออนไลน์</span>
        <button class="toggle ${p.hiddenOnline ? 'on' : ''}" data-ptoggle="hiddenOnline"></button>
      </div>
    </div>

    <div class="card">
      <div class="set-label" style="margin-top:0">ช่วยเหลือและข้อมูลแอป</div>
      <button class="set-row" style="width:100%" id="btn-set-onb"><span>วิธีใช้แอป</span><span class="muted">›</span></button>
      <button class="set-row" style="width:100%" id="btn-set-rules"><span>กติกาเกมทั้ง 12 เกม</span><span class="muted">›</span></button>
      <button class="set-row" style="width:100%" id="btn-set-feedback"><span>แจ้งปัญหา / เสนอแนะ</span><span class="muted">›</span></button>
      <button class="set-row" style="width:100%;color:var(--bad)" id="btn-logout"><strong>ออกจากระบบ (เปลี่ยนชื่อ)</strong><span>›</span></button>
    </div>
  `;
}

function renderDrawer() {
  const root = document.getElementById('drawer-root');
  if (!state.drawerOpen) {
    root.innerHTML = '';
    return;
  }
  root.innerHTML = `
    <div class="drawer-backdrop" id="drawer-bg">
      <aside class="drawer">
        <div class="drawer-head">
          <div class="row">
            ${renderBrandIcon(34)}
            <span class="wordmark" style="font-size:20px"><span class="wm-a">meet</span><span class="wm-b">you</span></span>
          </div>
          <button class="modal-close" id="btn-close-drawer">×</button>
        </div>
        <button class="drawer-item" data-drw="settings">⚙️ ตั้งค่า</button>
        <button class="drawer-item" data-drw="rules">📖 กติกาเกม</button>
        <button class="drawer-item" data-drw="onb">✨ วิธีใช้แอป</button>
        <button class="drawer-item" data-drw="feedback">💬 แจ้งปัญหา / เสนอแนะ</button>
        <button class="drawer-item danger" data-drw="logout">🚪 ออกจากระบบ</button>
        <div class="drawer-foot">เวอร์ชัน v1.0 · meetyou</div>
      </aside>
    </div>
  `;

  root.querySelector('#drawer-bg').addEventListener('click', (e) => {
    if (e.target.id === 'drawer-bg') {
      state.drawerOpen = false;
      renderDrawer();
    }
  });
  root.querySelector('#btn-close-drawer').addEventListener('click', () => {
    state.drawerOpen = false;
    renderDrawer();
  });
  root.querySelectorAll('[data-drw]').forEach((b) => {
    b.addEventListener('click', () => {
      const act = b.dataset.drw;
      state.drawerOpen = false;
      renderDrawer();
      if (act === 'settings') { state.route = 'settings'; render(); }
      else if (act === 'rules') openModal('rules');
      else if (act === 'onb') { state.onbSlide = 0; state.route = 'onboarding'; render(); }
      else if (act === 'feedback') openModal('feedback');
      else if (act === 'logout') {
        if (state.room) sendWS({ type: 'leave_room' });
        state.route = 'name';
        render();
      }
    });
  });
}

function renderModal() {
  const root = document.getElementById('modal-root');
  if (!state.modal) {
    root.innerHTML = '';
    return;
  }

  let title = '';
  let content = '';

  if (state.modal === 'avatar') {
    title = 'เลือกรูปโปรไฟล์';
    content = `
      <div style="text-align:center;margin-bottom:14px">
        ${renderAvatar(state.profile.avatar, state.profile.border, 86)}
      </div>
      <div class="set-label" style="margin-top:0">อิโมจิ</div>
      <div class="emoji-grid">
        ${AVATARS.map((av) => `
          <button class="emoji-btn ${state.profile.avatar === av ? 'active' : ''}" data-pick-av="${av}">
            ${av === 'default' ? '👤' : av}
          </button>
        `).join('')}
      </div>
      <div class="set-label">สีขอบ</div>
      <div class="swatch-grid">
        ${BORDER_SWATCHES.map((sw) => `
          <button class="swatch-btn ${state.profile.border === sw ? 'active' : ''}" data-pick-bd="${sw}" style="background:${sw === 'rainbow' ? 'conic-gradient(#ff5e7e,#ffb347,#ffe066,#4ade80,#38bdf8,#818cf8,#e879f9,#ff5e7e)' : sw}"></button>
        `).join('')}
      </div>
      <div class="row">
        <label class="btn-soft" style="flex:1;cursor:pointer">
          🖼️ อัลบั้ม
          <input type="file" accept="image/*" id="inp-av-file" hidden />
        </label>
        <button class="btn-primary" id="btn-av-done" style="flex:1;height:44px">เสร็จ</button>
      </div>
    `;
  } else if (state.modal === 'create_room') {
    title = 'สร้างห้อง';
    const priv = state.ui.createPrivacy;
    content = `
      <div class="set-label" style="margin-top:0">เลือกเกม</div>
      <div class="game-select-wrap" style="margin-bottom:14px">
        <span style="width:36px;height:36px;display:block">${renderGameSVG(state.ui.createGameId)}</span>
        <select id="sel-create-game">
          ${GAMES.map((g) => `<option value="${g.id}" ${g.id === state.ui.createGameId ? 'selected' : ''}>${escHtml(g.name)}</option>`).join('')}
        </select>
      </div>
      <div class="set-label">ความเป็นส่วนตัวของห้อง</div>
      <div class="seg-track">
        <button class="seg-btn ${priv === 'open' ? 'active' : ''}" data-cpriv="open">เปิด</button>
        <button class="seg-btn ${priv === 'password' ? 'active' : ''}" data-cpriv="password">รหัสผ่าน</button>
        <button class="seg-btn ${priv === 'private' ? 'active' : ''}" data-cpriv="private">ส่วนตัว</button>
      </div>
      <p class="muted mt-8">
        ${priv === 'open' ? 'ทุกคนเห็นห้อง เจ้าของห้องกดรับก่อนเข้า' : priv === 'password' ? 'ทุกคนเห็นห้อง ใส่รหัสถูกเข้าได้เลย' : 'ไม่โชว์ในรายการ ต้องพิมพ์เลขห้องเอง'}
      </p>
      ${priv === 'password' ? `<input class="name-input mt-8" id="inp-create-pw" placeholder="ตั้งรหัสผ่านห้อง..." value="${escHtml(state.ui.createPassword)}" />` : ''}
      <button class="btn-primary mt-16" id="btn-confirm-create">สร้างห้องเลย</button>
    `;
  } else if (state.modal === 'rules') {
    title = 'กติกาเกม';
    const cur = getGameById(state.ui.rulesGameId);
    content = `
      <div class="chip-grid" style="margin-bottom:14px">
        ${GAMES.map((g) => `<button class="choice-chip ${g.id === cur.id ? 'active' : ''}" data-rule-g="${g.id}">${escHtml(g.name)}</button>`).join('')}
      </div>
      <div class="row" style="margin-bottom:12px">
        <span style="width:52px;height:52px;display:block;flex-shrink:0">${renderGameSVG(cur.id)}</span>
        <div>
          <strong style="font-size:17px">${escHtml(cur.name)}</strong>
          <div class="muted">${escHtml(cur.tag)}</div>
        </div>
      </div>
      <ol style="padding-left:20px;margin:0;display:flex;flex-direction:column;gap:8px;font-size:14px;line-height:1.55">
        ${cur.rules.map((r) => `<li>${escHtml(r)}</li>`).join('')}
      </ol>
    `;
  } else if (state.modal === 'history') {
    title = 'ประวัติของฉัน';
    content = state.history.length === 0
      ? `<div style="text-align:center;padding:28px 0;color:var(--mu)">ยังไม่มีประวัติ · เล่นจบเกมแล้วจะขึ้นที่นี่</div>`
      : state.history.map((h) => `
          <div class="score-row" style="flex-direction:column;align-items:stretch;gap:4px">
            <div class="row-between">
              <strong>${escHtml(h.gameName)}</strong>
              <span class="muted">${new Date(h.at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
            <div style="font-size:13px;color:var(--ok);font-weight:600">${escHtml(h.winnerText)}</div>
          </div>
        `).join('');
  } else if (state.modal === 'notifications') {
    title = 'การแจ้งเตือน';
    content = state.notifications.length === 0
      ? `<div style="text-align:center;padding:28px 0;color:var(--mu)">ยังไม่มีการแจ้งเตือน</div>`
      : state.notifications.map((n) => `
          <div class="score-row">
            <div>
              <strong>${escHtml(n.fromName)}</strong> ชวนเข้าห้อง <strong>${n.code}</strong>
              <div class="muted">${escHtml(getGameById(n.gameId).name)}</div>
            </div>
            <button class="chat-pill-btn" style="background:var(--ac);color:#fff" data-accept-inv="${n.code}">เข้าร่วม</button>
          </div>
        `).join('');
  } else if (state.modal === 'share' && state.room) {
    title = 'แชร์ห้อง';
    const link = `${location.origin}${location.pathname}?room=${state.room.code}`;
    content = `
      <div style="text-align:center;padding:12px 0">
        <div class="muted">เลขห้อง</div>
        <div style="font-size:40px;font-weight:700;letter-spacing:4px;color:var(--ac)">${state.room.code}</div>
        <p class="muted" style="word-break:break-all">${escHtml(link)}</p>
        <div class="row mt-16">
          <button class="btn-primary" id="btn-copy-link">📋 คัดลอกลิงก์ห้อง</button>
        </div>
      </div>
    `;
  } else if (state.modal === 'invite' && state.room) {
    title = 'ชวนเพื่อนเข้าห้อง';
    const isHost = state.room.hostId === state.profile.userId;
    const others = state.onlineUsers.filter((u) => u.id !== state.profile.userId && u.roomCode !== state.room.code);
    content = `
      ${isHost ? `
        <div class="card" style="background:var(--acs);margin-bottom:12px;box-shadow:none">
          <div class="row-between">
            <div>
              <strong>เล่นคนเดียว / ทดสอบเกม?</strong>
              <div class="muted">เพิ่มบอทเข้าห้องเพื่อลองเล่นได้ทันที</div>
            </div>
            <button class="btn-start" id="btn-add-bot" style="height:38px;padding:0 16px;font-size:13.5px">+ เพิ่มบอท</button>
          </div>
        </div>
      ` : ''}
      <div class="set-label" style="margin-top:0">คนออนไลน์ตอนนี้ (${others.length})</div>
      ${others.length === 0
        ? `<p class="muted" style="text-align:center;padding:14px 0">ยังไม่มีผู้เล่นอื่นออนไลน์ ลองเปิดอีกแท็บหรือส่งลิงก์ให้เพื่อน!</p>`
        : others.map((u) => `
            <div class="score-row">
              <div class="row">${renderAvatar(u.avatar, u.border, 34)} <strong>${escHtml(u.name)}</strong></div>
              <button class="chat-pill-btn" style="background:var(--ac);color:#fff" data-send-inv="${u.id}">ชวน</button>
            </div>
          `).join('')}
    `;
  } else if (state.modal === 'feedback') {
    title = 'แจ้งปัญหา / เสนอแนะ';
    content = `
      <form id="form-feedback">
        <textarea class="name-input" style="height:110px;padding:12px;text-align:left;resize:none" placeholder="พิมพ์ข้อเสนอแนะหรือปัญหาที่พบ..." required></textarea>
        <div class="row mt-12">
          <button class="btn-primary" type="submit" style="flex:1">ส่ง</button>
          <button class="btn-soft" type="button" id="btn-fb-cancel" style="flex:1;height:50px">ยกเลิก</button>
        </div>
      </form>
    `;
  } else if (state.modal === 'password') {
    title = `ใส่รหัสผ่านห้อง ${state.modalData.code}`;
    content = `
      <form id="form-join-pw">
        <input class="name-input" name="pw" placeholder="กรอกรหัสผ่านห้อง..." required autofocus />
        <button class="btn-primary mt-12" type="submit">เข้าร่วมห้อง</button>
      </form>
    `;
  }

  root.innerHTML = `
    <div class="backdrop" id="modal-bg">
      <div class="modal">
        <div class="modal-head">
          <h3>${title}</h3>
          <button class="modal-close" id="btn-close-modal">×</button>
        </div>
        ${content}
      </div>
    </div>
  `;

  root.querySelector('#modal-bg').addEventListener('click', (e) => {
    if (e.target.id === 'modal-bg') closeModal();
  });
  root.querySelector('#btn-close-modal').addEventListener('click', closeModal);

  // Avatar modal bindings
  root.querySelectorAll('[data-pick-av]').forEach((b) => {
    b.addEventListener('click', () => {
      state.profile.avatar = b.dataset.pickAv;
      saveProfile();
      sendWS({ type: 'update_profile', avatar: state.profile.avatar });
      renderModal();
      render();
    });
  });
  root.querySelectorAll('[data-pick-bd]').forEach((b) => {
    b.addEventListener('click', () => {
      state.profile.border = b.dataset.pickBd;
      saveProfile();
      sendWS({ type: 'update_profile', border: state.profile.border });
      renderModal();
      render();
    });
  });
  root.querySelector('#inp-av-file')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      state.profile.avatar = String(reader.result);
      saveProfile();
      sendWS({ type: 'update_profile', avatar: state.profile.avatar });
      renderModal();
      render();
    };
    reader.readAsDataURL(file);
  });
  root.querySelector('#btn-av-done')?.addEventListener('click', closeModal);

  // Create room modal bindings
  root.querySelector('#sel-create-game')?.addEventListener('change', (e) => {
    state.ui.createGameId = e.target.value;
    renderModal();
  });
  root.querySelectorAll('[data-cpriv]').forEach((b) => {
    b.addEventListener('click', () => {
      state.ui.createPrivacy = b.dataset.cpriv;
      renderModal();
    });
  });
  root.querySelector('#inp-create-pw')?.addEventListener('input', (e) => {
    state.ui.createPassword = e.target.value;
  });
  root.querySelector('#btn-confirm-create')?.addEventListener('click', () => {
    sendWS({
      type: 'create_room',
      gameId: state.ui.createGameId,
      privacy: state.ui.createPrivacy,
      password: state.ui.createPassword
    });
    closeModal();
  });

  // Rules modal bindings
  root.querySelectorAll('[data-rule-g]').forEach((b) => {
    b.addEventListener('click', () => {
      state.ui.rulesGameId = b.dataset.ruleG;
      renderModal();
    });
  });

  // Notifications accept
  root.querySelectorAll('[data-accept-inv]').forEach((b) => {
    b.addEventListener('click', () => {
      sendWS({ type: 'join_room', code: b.dataset.acceptInv, invited: true });
      state.notifications = state.notifications.filter((n) => n.code !== b.dataset.acceptInv);
      closeModal();
    });
  });

  // Share
  root.querySelector('#btn-copy-link')?.addEventListener('click', () => {
    const link = `${location.origin}${location.pathname}?room=${state.room.code}`;
    navigator.clipboard?.writeText(link).catch(() => {});
    showToast('คัดลอกลิงก์ห้องแล้ว!');
    closeModal();
  });

  // Invite & Add bot
  root.querySelector('#btn-add-bot')?.addEventListener('click', () => {
    sendWS({ type: 'add_bot' });
    showToast('เพิ่มบอทเข้าห้องแล้ว');
  });
  root.querySelectorAll('[data-send-inv]').forEach((b) => {
    b.addEventListener('click', () => sendWS({ type: 'invite_user', targetId: b.dataset.sendInv }));
  });

  // Feedback
  root.querySelector('#form-feedback')?.addEventListener('submit', (e) => {
    e.preventDefault();
    showToast('ขอบคุณสำหรับข้อเสนอแนะ!');
    closeModal();
  });
  root.querySelector('#btn-fb-cancel')?.addEventListener('click', closeModal);

  // Join with password
  root.querySelector('#form-join-pw')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const pw = new FormData(e.target).get('pw');
    sendWS({ type: 'join_room', code: state.modalData.code, password: pw });
    closeModal();
  });
}

function render() {
  const app = document.getElementById('app');

  // Preserve active text inputs across background re-renders
  const activeId = document.activeElement?.id;
  const activeName = document.activeElement?.getAttribute?.('name');
  const prevRoomCode = app.querySelector('#inp-room-code')?.value;
  const prevChatText = app.querySelector('#form-room-chat input[name="text"]')?.value;

  if (state.route === 'onboarding') {
    app.innerHTML = renderOnboarding();
    app.querySelector('#onb-tap').addEventListener('click', () => {
      if (state.onbSlide < 2) {
        state.onbSlide += 1;
        render();
      } else {
        finishOnboarding();
      }
    });
    app.querySelector('#onb-skip').addEventListener('click', finishOnboarding);
    return;
  }

  if (state.route === 'name') {
    app.innerHTML = renderNameScreen();
    app.querySelector('#btn-pick-avatar').addEventListener('click', () => openModal('avatar'));
    app.querySelector('#form-enter-name').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = app.querySelector('#inp-player-name').value.trim();
      if (!name) return;
      state.profile.name = name;
      saveProfile();
      sendWS({ type: 'update_profile', name });
      state.route = 'home';
      render();
      if (pendingJoinRoom) {
        const code = pendingJoinRoom;
        pendingJoinRoom = null;
        sendWS({ type: 'join_room', code, byCodeDirect: true });
      }
    });
    return;
  }

  let mainContent = '';
  let showBottomNav = true;
  if (state.route === 'home') {
    mainContent = renderHome();
  } else if (state.route === 'all_games') {
    mainContent = renderAllGames();
  } else if (state.route === 'find') {
    mainContent = renderFindRoom();
  } else if (state.route === 'settings') {
    mainContent = renderGlobalSettings();
  } else if (state.route === 'room' && state.room) {
    showBottomNav = false;
    mainContent = state.room.game
      ? renderGameScreen(state.room, state.profile.userId)
      : renderRoomLobby(state);
  } else if (state.route === 'room_settings' && state.room) {
    showBottomNav = false;
    mainContent = renderGameSettingsPage(state);
  } else {
    state.route = 'home';
    mainContent = renderHome();
  }

  app.innerHTML = `
    <div class="shell wide">
      ${renderTopBar()}
      <main class="page">${mainContent}</main>
      ${showBottomNav ? renderBottomNav() : ''}
    </div>
  `;

  // Topbar bindings
  app.querySelector('#btn-menu')?.addEventListener('click', () => {
    state.drawerOpen = true;
    renderDrawer();
  });
  app.querySelector('#btn-logo-home')?.addEventListener('click', () => {
    state.route = 'home';
    render();
  });
  app.querySelector('#btn-notif')?.addEventListener('click', () => openModal('notifications'));
  app.querySelector('#btn-top-avatar')?.addEventListener('click', () => openModal('avatar'));

  // Bottom nav bindings
  app.querySelectorAll('[data-nav]').forEach((b) => {
    b.addEventListener('click', () => {
      const target = b.dataset.nav;
      if (target === 'history') {
        openModal('history');
      } else if (target === 'scan') {
        state.route = 'find';
        state.ui.focusRoomCode = true;
        render();
      } else {
        state.route = target;
        render();
      }
    });
  });

  app.querySelector('#btn-return-room')?.addEventListener('click', () => {
    state.route = 'room';
    render();
  });

  // Home bindings
  const heroTrack = app.querySelector('#hero-track');
  if (heroTrack) {
    const cards = heroTrack.querySelectorAll('.hero-card');
    if (cards[state.heroIdx]) {
      heroTrack.scrollLeft = cards[state.heroIdx].offsetLeft - 16;
    }
    heroTrack.addEventListener('scroll', () => {
      const w = cards[0]?.offsetWidth || 340;
      const idx = Math.round(heroTrack.scrollLeft / (w + 12));
      if (idx !== state.heroIdx && idx >= 0 && idx < GAMES.length) {
        state.heroIdx = idx;
        app.querySelectorAll('.hero-dot').forEach((d, i) => d.classList.toggle('active', i === idx));
      }
    });
    app.querySelectorAll('[data-dot]').forEach((d) => {
      d.addEventListener('click', () => {
        const idx = Number(d.dataset.dot);
        state.heroIdx = idx;
        cards[idx]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      });
    });
  }

  app.querySelector('#btn-quick-create')?.addEventListener('click', () => openModal('create_room'));
  app.querySelector('#btn-find-create')?.addEventListener('click', () => openModal('create_room'));
  app.querySelector('#btn-quick-find')?.addEventListener('click', () => { state.route = 'find'; render(); });
  app.querySelector('#btn-all-rooms')?.addEventListener('click', () => { state.route = 'find'; render(); });
  app.querySelector('#btn-all-games')?.addEventListener('click', () => { state.route = 'all_games'; render(); });

  app.querySelectorAll('[data-quick-create]').forEach((b) => {
    b.addEventListener('click', () => {
      state.ui.createGameId = b.dataset.quickCreate;
      openModal('create_room');
    });
  });

  app.querySelectorAll('[data-join-code]').forEach((b) => {
    b.addEventListener('click', () => {
      sendWS({ type: 'join_room', code: b.dataset.joinCode });
    });
  });

  // Find room bindings
  const searchForm = app.querySelector('#form-search-code');
  if (searchForm) {
    const inpCode = app.querySelector('#inp-room-code');
    if (inpCode && prevRoomCode !== undefined) inpCode.value = prevRoomCode;
    if (state.ui.focusRoomCode || activeId === 'inp-room-code') {
      state.ui.focusRoomCode = false;
      inpCode?.focus();
    }
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const code = new FormData(searchForm).get('code')?.toString().trim();
      if (code) sendWS({ type: 'join_room', code, byCodeDirect: true });
    });
  }

  // Global settings bindings
  app.querySelector('#btn-edit-profile')?.addEventListener('click', () => openModal('avatar'));
  app.querySelectorAll('[data-ptoggle]').forEach((b) => {
    b.addEventListener('click', () => {
      const k = b.dataset.ptoggle;
      state.profile[k] = !state.profile[k];
      saveProfile();
      sendWS({ type: 'update_profile', [k]: state.profile[k] });
      render();
    });
  });
  app.querySelector('#btn-set-onb')?.addEventListener('click', () => { state.onbSlide = 0; state.route = 'onboarding'; render(); });
  app.querySelector('#btn-set-rules')?.addEventListener('click', () => openModal('rules'));
  app.querySelector('#btn-set-feedback')?.addEventListener('click', () => openModal('feedback'));
  app.querySelector('#btn-logout')?.addEventListener('click', () => {
    if (state.room) sendWS({ type: 'leave_room' });
    state.route = 'name';
    render();
  });

  // Room & Game bindings
  if ((state.route === 'room' || state.route === 'room_settings') && state.room) {
    bindRoomEvents(app, state, render, openModal);
    const chatInp = app.querySelector('#form-room-chat input[name="text"]');
    if (chatInp && prevChatText !== undefined) {
      chatInp.value = prevChatText;
      if (activeName === 'text') chatInp.focus();
    }
    if (state.room.game) {
      bindGameEvents(app, state.room, state.profile.userId);
    }
  }
}

function finishOnboarding() {
  state.profile.seenOnboarding = true;
  saveProfile();
  state.route = state.profile.name ? 'home' : 'name';
  render();
}

connectWS(() => state.profile);
render();
