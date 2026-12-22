import {
  GAMES,
  HEADSUP_CATS,
  WEREWOLF_ROLE_LIST,
  getGameById,
  renderGameSVG,
  renderAvatar,
  escHtml
} from './data.js';
import { sendWS, showToast } from './ws.js';

export function formatRoomSummary(room) {
  const s = room.settings[room.gameId] || {};
  if (room.gameId === 'headsup') {
    return `หมวด <strong>${escHtml(s.category || 'สัตว์')}</strong> · <strong>${s.rounds || 3}</strong> รอบ · <strong>${Math.round((s.timeSec || 600) / 60)} นาที</strong>`;
  }
  if (room.gameId === 'taboo') {
    return `โหมด <strong>${s.mode === 'custom' ? 'คิดคำให้กัน' : 'สุ่มคำให้'}</strong> · <strong>${s.rounds || 3}</strong> รอบ · <strong>${Math.round((s.timeSec || 600) / 60)} นาที</strong>`;
  }
  if (room.gameId === 'undercover') {
    return `<strong>${s.rounds || 3}</strong> รอบ · Undercover <strong>${s.undercoverCount || 1}</strong> · Mr white <strong>${s.mrWhiteCount || 0}</strong>`;
  }
  if (room.gameId === 'werewolf') {
    return `<strong>${s.rounds || 1}</strong> รอบ · ${s.flow === 'host' ? 'กัปตันคุมเกม' : 'อัตโนมัติ'} · หมาป่า <strong>${s.wolves || 1}</strong>`;
  }
  if (room.gameId === 'insider') {
    return `<strong>${s.rounds || 3}</strong> รอบ · ถาม <strong>${Math.round((s.questionSec || 300) / 60)} นาที</strong> · คุย <strong>${Math.round((s.discussSec || 180) / 60)} นาที</strong>`;
  }
  if (room.gameId === 'cheese') {
    return `<strong>${s.rounds || 3}</strong> รอบ · คุยบลัฟ <strong>${Math.round((s.discussSec || 180) / 60)} นาที</strong>`;
  }
  if (room.gameId === 'spyfall') {
    return `<strong>${s.rounds || 3}</strong> รอบ · สืบสวน <strong>${Math.round((s.discussSec || 300) / 60)} นาที</strong>`;
  }
  if (room.gameId === 'truthdare') {
    const lv = s.level === 'chill' ? 'ชิลล์' : s.level === 'spicy' ? 'เผ็ดร้อน' : 'ปาร์ตี้';
    return `<strong>${s.rounds || 5}</strong> รอบ · ระดับ <strong>${lv}</strong>`;
  }
  if (['wavelength', 'mostlikely', 'wordbomb', 'fakeartist'].includes(room.gameId)) {
    return `<strong>${s.rounds || 3}</strong> รอบ`;
  }
  return '';
}

export function renderRoomLobby(state) {
  const room = state.room;
  const myId = state.profile.userId;
  const isHost = room.hostId === myId;
  const meta = getGameById(room.gameId);
  const needMore = Math.max(0, meta.minPlayers - room.players.length);

  return `
    <div class="sub-head">
      <div class="sub-head-left">
        <button class="back-btn" id="btn-min-room" title="ออกไปดูข้างนอก">‹</button>
        <h2 class="sub-title">รอเริ่มเกม</h2>
      </div>
      <button class="btn-danger" id="btn-leave-room">ออกห้อง</button>
    </div>

    ${room.pendingRequests?.length ? `
      <div class="card" style="background:#fff9eb;border:1px solid #f7df9d">
        <div class="set-label" style="margin-top:0">คำขอเข้าห้อง (${room.pendingRequests.length})</div>
        ${room.pendingRequests.map((req) => `
          <div class="row-between mt-8">
            <div class="row">${renderAvatar(req.avatar, req.border, 36)} <strong>${escHtml(req.name)}</strong></div>
            <div class="row">
              <button class="chat-pill-btn" style="background:var(--ok);color:#fff" data-approve="${req.id}">รับเข้าห้อง</button>
              <button class="chat-pill-btn" data-reject="${req.id}">ปฏิเสธ</button>
            </div>
          </div>
        `).join('')}
      </div>
    ` : ''}

    <div class="card">
      <div class="room-bar">
        <div class="room-bar-left">
          <button class="chip-btn" id="btn-copy-code" title="คลิกเพื่อคัดลอกเลขห้อง">
            ${room.privacy === 'private' ? '🙈' : room.privacy === 'password' ? '🔑' : ''} ห้อง <strong>${room.code}</strong>
          </button>
          <select class="chip-btn" id="sel-max-players" ${!isHost ? 'disabled' : ''}>
            ${Array.from({ length: 14 }, (_, i) => i + 2).map((n) =>
              `<option value="${n}" ${n === room.maxPlayers ? 'selected' : ''}>${room.players.length}/${n} คน</option>`
            ).join('')}
          </select>
        </div>
        <div class="room-bar-right">
          <button class="chip-btn ico-only" id="btn-share-room" title="แชร์ห้อง">⤴</button>
          <button class="chip-btn ico-only ${room.locked ? 'active' : ''}" id="btn-lock-room" title="ล็อกห้อง" ${!isHost ? 'disabled' : ''}>${room.locked ? '🔒' : '🔓'}</button>
        </div>
      </div>

      <div class="seats-grid">
        ${room.players.map((p) => `
          <div class="seat">
            ${p.id === room.hostId ? `<span class="seat-crown" title="กัปตัน">👑</span>` : ''}
            ${isHost && p.id !== myId ? `<button class="seat-kick" data-kick="${p.id}" title="นำออกจากห้อง">×</button>` : ''}
            ${renderAvatar(p.avatar, p.border, 56)}
            <span class="seat-name ${p.id === myId ? 'me' : ''}">${escHtml(p.name)}</span>
          </div>
        `).join('')}
        ${room.players.length < room.maxPlayers ? `
          <button class="seat" id="btn-open-invite">
            <span class="seat-invite-circle">+</span>
            <span class="seat-name">เชิญ</span>
          </button>
        ` : ''}
      </div>

      <div class="game-picker-row">
        <div class="game-select-wrap">
          <span style="width:36px;height:36px;display:block;flex-shrink:0">${renderGameSVG(room.gameId)}</span>
          <select id="sel-room-game" ${!isHost ? 'disabled' : ''}>
            ${GAMES.map((g) => `<option value="${g.id}" ${g.id === room.gameId ? 'selected' : ''}>${escHtml(g.name)}</option>`).join('')}
          </select>
        </div>
        <button class="chip-btn ico-only" id="btn-open-game-settings" title="ตั้งค่าเกม" style="background:#fff;box-shadow:var(--sh1)">⚙️</button>
        <button class="chip-btn" id="btn-room-history" style="background:#fff;box-shadow:var(--sh1)">ประวัติ</button>
      </div>

      <div class="room-start-row">
        <div class="room-summary">
          <div>${formatRoomSummary(room)}</div>
          <div>${needMore > 0 ? `รอเพื่อนมาอย่างน้อย ${needMore} คน` : `พร้อมเริ่มเล่นแล้ว (${room.players.length} คน)`}</div>
        </div>
        <button class="btn-start" id="btn-start-game" ${(!isHost || needMore > 0) ? 'disabled' : ''}>เริ่มเกม</button>
      </div>
    </div>

    ${renderRoomChat(state)}
  `;
}

function renderRoomChat(state) {
  const room = state.room;
  const myId = state.profile.userId;
  const noteMode = state.ui.noteMode;
  const hideChat = state.ui.hideChat;

  return `
    <div class="chat-card">
      <div class="chat-head">
        <button class="chat-pill-btn" id="btn-clear-chat">🗑️ ล้างแชท</button>
        <button class="chat-pill-btn" id="btn-toggle-chat">${hideChat ? 'แสดงแชท ▾' : 'ซ่อนแชท ▴'}</button>
      </div>

      ${noteMode ? `
        <div class="notes-box">
          <div class="notes-head">
            <span>🔒 โน้ตส่วนตัว · เห็นแค่คุณ</span>
            <button style="color:#b97500;font-weight:700;font-size:12px" id="btn-clear-notes">ล้างโน้ต</button>
          </div>
          ${state.privateNotes.length === 0
            ? `<div class="muted">ยังไม่มีโน้ตส่วนตัว</div>`
            : state.privateNotes.map((n) => `<div style="font-size:13px;padding:3px 0">• ${escHtml(n)}</div>`).join('')}
        </div>
      ` : ''}

      ${!hideChat ? `
        <div class="chat-list" id="chat-scroll">
          ${room.chat.length === 0
            ? `<div class="chat-empty">ยังไม่มีข้อความ</div>`
            : room.chat.map((m) => {
                if (m.system) return `<div class="chat-msg sys">${escHtml(m.text)}</div>`;
                const isMe = m.userId === myId;
                return `<div class="chat-msg ${isMe ? 'me' : ''}">
                  <div class="chat-msg-author">${escHtml(m.name)}</div>
                  <div>${escHtml(m.text)}</div>
                </div>`;
              }).join('')}
        </div>
      ` : ''}

      <form class="chat-input-row" id="form-room-chat">
        <button type="button" class="chat-lock-btn ${noteMode ? 'active' : ''}" id="btn-toggle-note" title="โน้ตส่วนตัว">🔒</button>
        <input class="chat-input" name="text" placeholder="${noteMode ? 'จดส่วนตัว (ไม่มีใครเห็น)...' : 'พิมพ์ข้อความ...'}" autocomplete="off" />
        <button type="submit" class="chat-send-btn">➤</button>
      </form>
    </div>
  `;
}

// ==================== GAME SETTINGS PAGE ====================
export function renderGameSettingsPage(state) {
  const room = state.room;
  const gid = room.gameId;
  const meta = getGameById(gid);
  const s = state.draftSettings || { ...(room.settings[gid] || {}) };
  const isHost = room.hostId === state.profile.userId;

  let fields = '';

  const roundsRow = `
    <div class="set-label">จำนวนรอบ</div>
    <div class="seg-track">
      ${[1, 2, 3, 4, 5].map((r) => `<button type="button" class="seg-btn ${s.rounds === r ? 'active' : ''}" data-ds="rounds" data-val="${r}">${r} รอบ</button>`).join('')}
    </div>
  `;

  if (gid === 'headsup') {
    fields = `
      <div class="set-label">หมวดหมู่คำ</div>
      <div class="chip-grid">
        ${HEADSUP_CATS.map((c) => `<button type="button" class="choice-chip ${s.category === c ? 'active' : ''}" data-ds="category" data-val="${escHtml(c)}">${escHtml(c)}</button>`).join('')}
      </div>
      ${roundsRow}
      <div class="set-label">เวลาต่อรอบ</div>
      <div class="seg-track">
        ${[180, 300, 600, 900, 1200].map((sec) => `<button type="button" class="seg-btn ${s.timeSec === sec ? 'active' : ''}" data-ds="timeSec" data-val="${sec}">${sec / 60} นาที</button>`).join('')}
      </div>
    `;
  } else if (gid === 'taboo') {
    fields = `
      <div class="set-label">โหมดคำต้องห้าม</div>
      <div class="seg-track">
        <button type="button" class="seg-btn ${s.mode !== 'custom' ? 'active' : ''}" data-ds="mode" data-val="random">สุ่มคำให้</button>
        <button type="button" class="seg-btn ${s.mode === 'custom' ? 'active' : ''}" data-ds="mode" data-val="custom">คิดคำให้กัน</button>
      </div>
      ${roundsRow}
      <div class="set-label">เวลาต่อรอบ</div>
      <div class="seg-track">
        ${[180, 300, 600, 900, 1200].map((sec) => `<button type="button" class="seg-btn ${s.timeSec === sec ? 'active' : ''}" data-ds="timeSec" data-val="${sec}">${sec / 60} นาที</button>`).join('')}
      </div>
    `;
  } else if (gid === 'undercover') {
    const n = Math.max(4, room.players.length);
    const civ = Math.max(1, n - (s.undercoverCount || 1) - (s.mrWhiteCount || 0));
    fields = `
      ${roundsRow}
      <div class="set-label">บทบาท</div>
      <div style="background:#f2f6fc;border-radius:12px;padding:10px 14px;font-size:13.5px;margin-bottom:8px">
        ${n} คน: <strong>คนธรรมดา ${civ} · Undercover ${s.undercoverCount || 1}${s.mrWhiteCount ? ` · Mr white ${s.mrWhiteCount}` : ''}</strong>
      </div>
      <div class="set-row">
        <strong style="color:var(--ac)">Undercover</strong>
        <div class="stepper">
          <button type="button" data-step="undercoverCount" data-delta="-1">−</button>
          <span>${s.undercoverCount || 1}</span>
          <button type="button" data-step="undercoverCount" data-delta="1">+</button>
        </div>
      </div>
      <div class="set-row">
        <strong>Mr white</strong>
        <div class="stepper">
          <button type="button" data-step="mrWhiteCount" data-delta="-1">−</button>
          <span>${s.mrWhiteCount || 0}</span>
          <button type="button" data-step="mrWhiteCount" data-delta="1">+</button>
        </div>
      </div>
      <div class="set-label">เวลาพิมพ์คำใบ้</div>
      <div class="seg-track">
        ${[30, 45, 60].map((sec) => `<button type="button" class="seg-btn ${s.hintSec === sec ? 'active' : ''}" data-ds="hintSec" data-val="${sec}">${sec} วิ</button>`).join('')}
      </div>
      <div class="set-label">เวลาคุยหาตัว</div>
      <div class="seg-track">
        ${[60, 120, 180, 300].map((sec) => `<button type="button" class="seg-btn ${s.discussSec === sec ? 'active' : ''}" data-ds="discussSec" data-val="${sec}">${sec / 60} นาที</button>`).join('')}
      </div>
    `;
  } else if (gid === 'insider') {
    fields = `
      ${roundsRow}
      <div class="set-label">เวลาถาม-ตอบ</div>
      <div class="seg-track">
        ${[180, 300, 420].map((sec) => `<button type="button" class="seg-btn ${s.questionSec === sec ? 'active' : ''}" data-ds="questionSec" data-val="${sec}">${sec / 60} นาที</button>`).join('')}
      </div>
      <div class="set-label">เวลาคุยหาจอมบงการ</div>
      <div class="seg-track">
        ${[60, 120, 180, 300].map((sec) => `<button type="button" class="seg-btn ${s.discussSec === sec ? 'active' : ''}" data-ds="discussSec" data-val="${sec}">${sec / 60} นาที</button>`).join('')}
      </div>
    `;
  } else if (gid === 'cheese') {
    fields = `
      ${roundsRow}
      <div class="set-label">เวลาคุยบลัฟตอนกลางวัน</div>
      <div class="seg-track">
        ${[60, 120, 180, 300].map((sec) => `<button type="button" class="seg-btn ${s.discussSec === sec ? 'active' : ''}" data-ds="discussSec" data-val="${sec}">${sec / 60} นาที</button>`).join('')}
      </div>
    `;
  } else if (gid === 'spyfall') {
    fields = `
      ${roundsRow}
      <div class="set-label">เวลาสืบสวน</div>
      <div class="seg-track">
        ${[180, 300, 420, 600].map((sec) => `<button type="button" class="seg-btn ${s.discussSec === sec ? 'active' : ''}" data-ds="discussSec" data-val="${sec}">${sec / 60} นาที</button>`).join('')}
      </div>
    `;
  } else if (gid === 'truthdare') {
    fields = `
      <div class="set-label">จำนวนรอบ</div>
      <div class="seg-track">
        ${[3, 5, 7, 10].map((r) => `<button type="button" class="seg-btn ${s.rounds === r ? 'active' : ''}" data-ds="rounds" data-val="${r}">${r} รอบ</button>`).join('')}
      </div>
      <div class="set-label">ระดับความแซ่บ</div>
      <div class="seg-track">
        <button type="button" class="seg-btn ${s.level === 'chill' ? 'active' : ''}" data-ds="level" data-val="chill">ชิลล์ 🌿</button>
        <button type="button" class="seg-btn ${(!s.level || s.level === 'party') ? 'active' : ''}" data-ds="level" data-val="party">ปาร์ตี้ 🎉</button>
        <button type="button" class="seg-btn ${s.level === 'spicy' ? 'active' : ''}" data-ds="level" data-val="spicy">เผ็ดร้อน 🔥</button>
      </div>
    `;
  } else if (gid === 'mostlikely') {
    fields = `
      <div class="set-label">จำนวนรอบ</div>
      <div class="seg-track">
        ${[3, 5, 7, 10].map((r) => `<button type="button" class="seg-btn ${s.rounds === r ? 'active' : ''}" data-ds="rounds" data-val="${r}">${r} รอบ</button>`).join('')}
      </div>
    `;
  } else if (['wavelength', 'wordbomb', 'fakeartist'].includes(gid)) {
    fields = roundsRow;
  } else if (gid === 'werewolf') {
    const customList = s.customRoles || [];
    fields = `
      ${roundsRow}
      <div class="set-label">การคุมเกม</div>
      <div class="seg-track">
        <button type="button" class="seg-btn ${s.flow !== 'host' ? 'active' : ''}" data-ds="flow" data-val="auto">อัตโนมัติ</button>
        <button type="button" class="seg-btn ${s.flow === 'host' ? 'active' : ''}" data-ds="flow" data-val="host">กัปตันคุมเกม</button>
      </div>
      <div class="set-row">
        <strong>จำนวนหมาป่า 🐺</strong>
        <div class="stepper">
          <button type="button" data-step="wolves" data-delta="-1">−</button>
          <span>${s.wolves || 1}</span>
          <button type="button" data-step="wolves" data-delta="1">+</button>
        </div>
      </div>
      <div class="set-label">ชุดบทบาท</div>
      <div class="seg-track">
        <button type="button" class="seg-btn ${s.roleMode !== 'custom' ? 'active' : ''}" data-ds="roleMode" data-val="basic">พื้นฐาน</button>
        <button type="button" class="seg-btn ${s.roleMode === 'custom' ? 'active' : ''}" data-ds="roleMode" data-val="custom">เลือกเอง</button>
      </div>
      ${s.roleMode === 'custom' ? `
        <div class="chip-grid mt-12">
          ${WEREWOLF_ROLE_LIST.filter((r) => r.id !== 'wolf').map((r) => `
            <button type="button" class="choice-chip ${customList.includes(r.id) ? 'active' : ''}" data-ww-role="${r.id}">${r.icon} ${r.name}</button>
          `).join('')}
        </div>
      ` : ''}
      <div class="set-row mt-8">
        <span>ตายแล้วเปิดเผยบท</span>
        <button type="button" class="toggle ${s.revealOnDeath ? 'on' : ''}" data-dtoggle="revealOnDeath"></button>
      </div>
      <div class="set-row">
        <span>คนตายดูกลางคืนได้</span>
        <button type="button" class="toggle ${s.deadSeeNight ? 'on' : ''}" data-dtoggle="deadSeeNight"></button>
      </div>
      <div class="set-row">
        <span>หอคอยงาช้าง (คืนแรกไม่ตาย)</span>
        <button type="button" class="toggle ${s.ivoryTower ? 'on' : ''}" data-dtoggle="ivoryTower"></button>
      </div>
    `;
  }

  return `
    <div class="sub-head">
      <div class="sub-head-left">
        <h2 class="sub-title">ห้อง ${room.code}</h2>
      </div>
      <button class="btn-danger" id="btn-leave-room">ออกห้อง</button>
    </div>
    <div class="card">
      <h2 style="margin:0 0 8px;font-size:20px">ตั้งค่า ${escHtml(meta.name)}</h2>
      ${fields}
    </div>
    <div class="row mt-12">
      ${isHost ? `<button class="btn-primary" id="btn-save-settings" style="flex:1">บันทึก</button>` : ''}
      <button class="btn-soft" id="btn-cancel-settings" style="flex:1;height:50px">กลับ</button>
    </div>
  `;
}

export function bindRoomEvents(container, state, rerender, openModal) {
  container.querySelector('#btn-min-room')?.addEventListener('click', () => {
    state.route = 'home';
    rerender();
  });

  container.querySelector('#btn-leave-room')?.addEventListener('click', () => {
    sendWS({ type: 'leave_room' });
  });

  container.querySelector('#btn-copy-code')?.addEventListener('click', () => {
    navigator.clipboard?.writeText(state.room.code).catch(() => {});
    showToast(`คัดลอกเลขห้อง ${state.room.code} แล้ว`);
  });

  container.querySelector('#sel-max-players')?.addEventListener('change', (e) => {
    sendWS({ type: 'update_room', maxPlayers: Number(e.target.value) });
  });

  container.querySelector('#sel-room-game')?.addEventListener('change', (e) => {
    sendWS({ type: 'update_room', gameId: e.target.value });
  });

  container.querySelector('#btn-lock-room')?.addEventListener('click', () => {
    sendWS({ type: 'update_room', locked: !state.room.locked });
  });

  container.querySelector('#btn-share-room')?.addEventListener('click', () => openModal('share'));
  container.querySelector('#btn-open-invite')?.addEventListener('click', () => openModal('invite'));
  container.querySelector('#btn-room-history')?.addEventListener('click', () => openModal('history'));

  container.querySelector('#btn-open-game-settings')?.addEventListener('click', () => {
    state.draftSettings = structuredClone(state.room.settings[state.room.gameId] || {});
    state.route = 'room_settings';
    rerender();
  });

  container.querySelector('#btn-start-game')?.addEventListener('click', () => {
    sendWS({ type: 'start_game' });
  });

  container.querySelectorAll('[data-kick]').forEach((b) => {
    b.addEventListener('click', () => sendWS({ type: 'remove_player', targetId: b.dataset.kick }));
  });
  container.querySelectorAll('[data-approve]').forEach((b) => {
    b.addEventListener('click', () => sendWS({ type: 'approve_join', targetId: b.dataset.approve }));
  });
  container.querySelectorAll('[data-reject]').forEach((b) => {
    b.addEventListener('click', () => sendWS({ type: 'reject_join', targetId: b.dataset.reject }));
  });

  // Chat & Private Notes
  container.querySelector('#btn-clear-chat')?.addEventListener('click', () => sendWS({ type: 'clear_chat' }));
  container.querySelector('#btn-toggle-chat')?.addEventListener('click', () => {
    state.ui.hideChat = !state.ui.hideChat;
    rerender();
  });
  container.querySelector('#btn-toggle-note')?.addEventListener('click', () => {
    state.ui.noteMode = !state.ui.noteMode;
    rerender();
  });
  container.querySelector('#btn-clear-notes')?.addEventListener('click', () => {
    state.privateNotes = [];
    rerender();
  });

  const chatForm = container.querySelector('#form-room-chat');
  if (chatForm) {
    chatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = chatForm.querySelector('input[name="text"]');
      const val = input.value.trim();
      if (!val) return;
      if (state.ui.noteMode) {
        state.privateNotes.push(val);
        input.value = '';
        rerender();
      } else {
        sendWS({ type: 'chat', text: val });
        input.value = '';
      }
    });
  }

  // Game settings controls
  container.querySelectorAll('[data-ds]').forEach((b) => {
    b.addEventListener('click', () => {
      const k = b.dataset.ds;
      const raw = b.dataset.val;
      const num = Number(raw);
      state.draftSettings[k] = Number.isNaN(num) ? raw : num;
      rerender();
    });
  });

  container.querySelectorAll('[data-step]').forEach((b) => {
    b.addEventListener('click', () => {
      const k = b.dataset.step;
      const delta = Number(b.dataset.delta);
      const cur = Number(state.draftSettings[k] || 0);
      const min = k === 'mrWhiteCount' ? 0 : 1;
      state.draftSettings[k] = Math.max(min, Math.min(5, cur + delta));
      rerender();
    });
  });

  container.querySelectorAll('[data-dtoggle]').forEach((b) => {
    b.addEventListener('click', () => {
      const k = b.dataset.dtoggle;
      state.draftSettings[k] = !state.draftSettings[k];
      rerender();
    });
  });

  container.querySelectorAll('[data-ww-role]').forEach((b) => {
    b.addEventListener('click', () => {
      const rid = b.dataset.wwRole;
      const list = new Set(state.draftSettings.customRoles || []);
      if (list.has(rid)) list.delete(rid);
      else list.add(rid);
      state.draftSettings.customRoles = [...list];
      rerender();
    });
  });

  container.querySelector('#btn-save-settings')?.addEventListener('click', () => {
    sendWS({ type: 'update_settings', gameId: state.room.gameId, settings: state.draftSettings });
    state.route = 'room';
    showToast('บันทึกการตั้งค่าเกมแล้ว');
    rerender();
  });

  container.querySelector('#btn-cancel-settings')?.addEventListener('click', () => {
    state.route = 'room';
    rerender();
  });
}
