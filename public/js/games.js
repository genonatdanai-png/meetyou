import { getGameById, renderAvatar, escHtml, WEREWOLF_ROLE_LIST } from './data.js';
import { sendWS } from './ws.js';

function fmtTime(endsAt) {
  if (!endsAt) return '';
  const rem = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
  const m = Math.floor(rem / 60);
  const s = rem % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function getPlayer(room, id) {
  return room.players.find((p) => p.id === id) || { id, name: 'ผู้เล่น', avatar: 'default', border: 'rainbow' };
}

function renderScoreboard(room, game) {
  const sorted = [...room.players].sort((a, b) => (game.scores[b.id] || 0) - (game.scores[a.id] || 0));
  return sorted.map((p, i) => `
    <div class="score-row">
      <div class="row">
        <strong style="width:20px;color:var(--mu)">${i === 0 ? '🏆' : i + 1}</strong>
        ${renderAvatar(p.avatar, p.border, 34)}
        <strong>${escHtml(p.name)}</strong>
      </div>
      <span class="pill-tag ok">${game.scores[p.id] || 0} คะแนน</span>
    </div>
  `).join('');
}

function renderRoundOrGameEnd(room, game, myId) {
  const isHost = room.hostId === myId;
  const isFinal = game.phase === 'game_end';
  const d = game.data;

  let extraReveal = '';
  if (game.id === 'headsup' || game.id === 'taboo') {
    extraReveal = `<div class="card">
      <div class="set-label" style="margin-top:0">เฉลยคำทั้งหมด</div>
      <div class="word-cards-grid">
        ${room.players.map((p) => `
          <div class="player-word-card">
            ${renderAvatar(p.avatar, p.border, 40)}
            <strong>${escHtml(p.name)}</strong>
            <span class="word-badge">${escHtml(d.words?.[p.id] || '-')}</span>
          </div>
        `).join('')}
      </div>
    </div>`;
  } else if (game.id === 'undercover' && d.allRoles) {
    extraReveal = `<div class="card">
      <div class="set-label" style="margin-top:0">เฉลยบทบาทและคำลับ</div>
      <p class="muted">คำคนธรรมดา: <strong>${escHtml(d.civWord)}</strong> · คำ Undercover: <strong>${escHtml(d.ucWord)}</strong></p>
      <div class="word-cards-grid mt-8">
        ${room.players.map((p) => {
          const r = d.allRoles[p.id];
          const label = r === 'civilian' ? 'คนธรรมดา' : r === 'undercover' ? 'Undercover' : 'Mr. White';
          return `<div class="player-word-card">
            ${renderAvatar(p.avatar, p.border, 38)}
            <strong>${escHtml(p.name)}</strong>
            <span class="pill-tag ${r === 'civilian' ? 'ok' : 'bad'}">${label}</span>
          </div>`;
        }).join('')}
      </div>
    </div>`;
  } else if (game.id === 'insider') {
    const ins = getPlayer(room, d.insiderId);
    extraReveal = `<div class="card" style="text-align:center">
      <div class="muted">คำลับคือ</div>
      <div style="font-size:24px;font-weight:700;margin:4px 0 10px">${escHtml(d.word)}</div>
      <div class="muted">จอมบงการคือ <strong>${escHtml(ins.name)}</strong></div>
    </div>`;
  } else if (game.id === 'cheese' && d.allRoles) {
    const roleLabel = { thief: '🧀 หนูตัวจี๊ด', minion: '😈 ลูกสมุน', beggar: '🤡 หนูยาจก', good: '🐭 หนูดี' };
    extraReveal = `<div class="card">
      <div class="set-label" style="margin-top:0">เฉลยบทบาทและลูกเต๋า</div>
      <div class="word-cards-grid">
        ${room.players.map((p) => `
          <div class="player-word-card">
            ${renderAvatar(p.avatar, p.border, 38)}
            <strong>${escHtml(p.name)}</strong>
            <span class="pill-tag ${d.allRoles[p.id] === 'thief' ? 'bad' : 'ok'}">${roleLabel[d.allRoles[p.id]] || 'หนูดี'}</span>
            <span class="muted">ตื่น: ${(d.allDice?.[p.id] || []).map((h) => `ตี ${h}`).join(', ')}</span>
          </div>
        `).join('')}
      </div>
    </div>`;
  } else if (game.id === 'werewolf' && d.revealedRoles) {
    extraReveal = `<div class="card">
      <div class="set-label" style="margin-top:0">เฉลยบทบาททั้งหมด</div>
      <div class="word-cards-grid">
        ${room.players.map((p) => {
          const rId = d.revealedRoles[p.id];
          const info = WEREWOLF_ROLE_LIST.find((x) => x.id === rId) || { icon: '🧑', name: 'ชาวบ้าน' };
          return `<div class="player-word-card">
            ${renderAvatar(p.avatar, p.border, 38)}
            <strong>${escHtml(p.name)}</strong>
            <span class="pill-tag">${info.icon} ${info.name}</span>
          </div>`;
        }).join('')}
      </div>
    </div>`;
  } else if (game.id === 'wavelength' && d.guesses) {
    extraReveal = `<div class="card">
      <div class="row-between"><strong>${escHtml(d.leftLabel)}</strong><strong>${escHtml(d.rightLabel)}</strong></div>
      <div class="spectrum-bar">
        <div class="spectrum-zone" style="left:${d.target}%;width:24%"></div>
        <div class="spectrum-bullseye" style="left:${d.target}%"></div>
        ${Object.entries(d.guesses).map(([pid, val]) => {
          const p = getPlayer(room, pid);
          return `<div class="spectrum-pin" style="left:${val}%" title="${escHtml(p.name)}: ${val}%">${escHtml(p.name.slice(0, 1))}</div>`;
        }).join('')}
      </div>
      <div class="mt-12">
        ${Object.entries(d.guesses).map(([pid, val]) => {
          const p = getPlayer(room, pid);
          const dist = Math.abs(val - d.target);
          return `<div class="score-row">
            <div class="row">${renderAvatar(p.avatar, p.border, 28)} <strong>${escHtml(p.name)}</strong></div>
            <span class="pill-tag ${dist <= 12 ? 'ok' : ''}">ทาย ${val}% (ห่าง ${dist})</span>
          </div>`;
        }).join('')}
      </div>
    </div>`;
  } else if (game.id === 'mostlikely' && d.counts) {
    const totalV = Math.max(1, room.players.length);
    extraReveal = `<div class="card">
      <div class="set-label" style="margin-top:0">${escHtml(d.question)}</div>
      ${room.players.map((p) => {
        const cnt = d.counts[p.id] || 0;
        const pct = Math.round((cnt / totalV) * 100);
        return `<div class="score-row">
          <div class="row">${renderAvatar(p.avatar, p.border, 28)} <strong>${escHtml(p.name)} ${d.topIds?.includes(p.id) ? '👑' : ''}</strong></div>
          <span class="pill-tag ${d.topIds?.includes(p.id) ? 'warn' : ''}">${cnt} โหวต (${pct}%)</span>
        </div>`;
      }).join('')}
    </div>`;
  } else if (game.id === 'fakeartist') {
    const fake = getPlayer(room, d.fakeId);
    extraReveal = `<div class="card" style="text-align:center">
      <div class="muted">โจทย์: <strong>${escHtml(d.word)}</strong> (หมวด ${escHtml(d.category)}) · ตัวปลอมคือ <strong>${escHtml(fake.name)}</strong></div>
      <canvas id="fake-canvas" class="draw-canvas mt-8" width="600" height="450"></canvas>
    </div>`;
  }

  return `
    <div class="card" style="text-align:center">
      <div style="font-size:38px;margin-bottom:6px">${isFinal ? '🏆' : '✨'}</div>
      <h2 style="margin:0 0 6px">${isFinal ? 'จบเกมแล้ว!' : `จบรอบที่ ${game.round}/${game.totalRounds}`}</h2>
      <p class="muted" style="margin:0 0 14px">${escHtml(d.roundSummary || game.winnerText || '')}</p>
      ${renderScoreboard(room, game)}
      <div class="row mt-16">
        ${isHost ? (
          isFinal
            ? `<button class="btn-primary" data-ga="back_lobby">กลับห้องรอ</button>`
            : `<button class="btn-primary" data-ga="next_round">${game.round < game.totalRounds ? 'เริ่มรอบถัดไป' : 'สรุปผลเกม'}</button>`
        ) : `<p class="muted" style="width:100%;text-align:center">รอกัปตันดำเนินการต่อ...</p>`}
      </div>
    </div>
    ${extraReveal}
  `;
}

export function renderGameScreen(room, myId) {
  const game = room.game;
  const meta = getGameById(game.id);
  const isHost = room.hostId === myId;
  const d = game.data;

  const bannerColor = {
    headsup: 'gold',
    taboo: 'coral',
    undercover: 'purple',
    insider: 'teal',
    werewolf: 'dark',
    cheese: 'orange',
    spyfall: 'dark',
    wavelength: 'blue',
    mostlikely: 'coral',
    wordbomb: 'coral',
    truthdare: 'purple',
    fakeartist: 'gold'
  }[game.id] || 'blue';

  const timerStr = fmtTime(game.phaseEndsAt);

  let body = '';
  if (game.phase === 'round_end' || game.phase === 'game_end') {
    body = renderRoundOrGameEnd(room, game, myId);
  } else if (game.id === 'headsup') {
    body = renderHeadsUp(room, game, myId, isHost);
  } else if (game.id === 'taboo') {
    body = renderTaboo(room, game, myId, isHost);
  } else if (game.id === 'undercover') {
    body = renderUndercover(room, game, myId, isHost);
  } else if (game.id === 'insider') {
    body = renderInsider(room, game, myId, isHost);
  } else if (game.id === 'werewolf') {
    body = renderWerewolf(room, game, myId, isHost);
  } else if (game.id === 'cheese') {
    body = renderCheese(room, game, myId, isHost);
  } else if (game.id === 'spyfall') {
    body = renderSpyfall(room, game, myId, isHost);
  } else if (game.id === 'wavelength') {
    body = renderWavelength(room, game, myId);
  } else if (game.id === 'mostlikely') {
    body = renderMostLikely(room, game, myId);
  } else if (game.id === 'wordbomb') {
    body = renderWordBomb(room, game, myId);
  } else if (game.id === 'truthdare') {
    body = renderTruthDare(room, game, myId);
  } else if (game.id === 'fakeartist') {
    body = renderFakeArtist(room, game, myId);
  }

  return `
    <div class="sub-head">
      <div class="sub-head-left">
        <button class="back-btn" id="btn-min-room" title="ออกไปดูข้างนอก">‹</button>
        <div>
          <div class="sub-title">${escHtml(meta.name)} · รอบ ${game.round}/${game.totalRounds}</div>
          <div class="muted">ห้อง ${room.code}</div>
        </div>
      </div>
      ${isHost ? `<button class="btn-danger" data-ga="back_lobby">จบเกม</button>` : `<button class="btn-danger" id="btn-leave-room">ออกห้อง</button>`}
    </div>

    <div class="game-banner ${bannerColor}">
      <div>
        <div style="font-size:12px;opacity:.88">${escHtml(meta.name)}</div>
        <strong style="font-size:17px">${phaseLabel(game)}</strong>
      </div>
      ${timerStr ? `<div class="timer-pill" data-timer="${game.phaseEndsAt}">⏱ ${timerStr}</div>` : ''}
    </div>

    ${body}

    ${game.log?.length ? `
      <div class="card">
        <div class="set-label" style="margin-top:0">บันทึกเกม</div>
        <div class="log-box">
          ${game.log.slice(-8).reverse().map((l) => `<div>${escHtml(l)}</div>`).join('')}
        </div>
      </div>
    ` : ''}
  `;
}

function phaseLabel(game) {
  const map = {
    write_words: 'ตั้งคำให้เพื่อน',
    play: 'กำลังเล่น',
    guess_self: 'ทายคำของตัวเอง',
    hint: 'พิมพ์คำใบ้ทีละคน',
    discuss: 'คุยหาตัวสายลับ',
    vote: 'โหวตคัดออก',
    mrwhite_guess: 'โอกาสสุดท้ายของ Mr. White',
    question: 'ถาม-ตอบหาคำลับ',
    role_reveal: 'ดูบทบาทลับของคุณ',
    night: 'กลางคืน — หลับตา',
    day_talk: 'กลางวัน — คุยหาหมาป่า',
    nomination: 'เสนอชื่อผู้ต้องสงสัย',
    defense: 'ช่วงแก้ต่าง',
    burn_vote: 'โหวตเผา / ไม่เผา',
    roll: 'ทอยลูกเต๋าใต้ถ้วย',
    night_wake: 'กลางคืน — ตื่นตามเวลา',
    day_discuss: 'กลางวัน — อ้างเวลาตื่น',
    clue: 'ผู้ส่งคลื่นกำลังใบ้คำ',
    guess: 'เลื่อนเข็มจูนคลื่น!',
    choose: 'เลือกความจริง หรือ คำท้า',
    perform: 'ทำภารกิจและโหวตตัดสิน',
    draw: 'ผลัดกันวาดคนละ 1 เส้น',
    fake_guess: 'ตัวปลอมเดาโจทย์',
    round_end: 'สรุปผลรอบนี้',
    game_end: 'สรุปผลเกม'
  };
  return map[game.phase] || game.phase;
}

// ==================== 1. HEADS UP ====================
function renderHeadsUp(room, game, myId, isHost) {
  const d = game.data;
  if (game.phase === 'write_words') {
    const target = getPlayer(room, d.myTargetId);
    const submitted = d.submittedIds.includes(myId);
    return `<div class="card" style="text-align:center">
      <p class="muted">ตั้งคำบนหัวให้เพื่อนคนนี้:</p>
      <div style="margin:10px 0">${renderAvatar(target.avatar, target.border, 64)}</div>
      <h3 style="margin:0 0 12px">${escHtml(target.name)}</h3>
      ${submitted
        ? `<span class="pill-tag ok">ส่งคำแล้ว (${d.submittedIds.length}/${room.players.length})</span>`
        : `<form id="form-write-word" class="row">
            <input class="chat-input" name="word" placeholder="พิมพ์คำให้ ${escHtml(target.name)}..." required />
            <button class="btn-start" type="submit">ส่ง</button>
          </form>`}
    </div>`;
  }

  const isMyTurn = d.turnPlayerId === myId && !d.guessed[myId];
  const turnPlayer = getPlayer(room, d.turnPlayerId);

  return `
    <div class="card">
      <div class="row-between" style="margin-bottom:10px">
        <span class="pill-tag">หมวด: ${escHtml(d.category)}</span>
        <span class="muted">เทิร์นของ <strong>${escHtml(turnPlayer.name)}</strong></span>
      </div>
      <div class="word-cards-grid">
        ${room.players.map((p) => {
          const isMe = p.id === myId;
          const done = Boolean(d.guessed[p.id]);
          const w = d.words[p.id];
          return `<div class="player-word-card ${p.id === d.turnPlayerId ? 'turn' : ''} ${done ? 'done' : ''}">
            ${renderAvatar(p.avatar, p.border, 44)}
            <strong>${escHtml(p.name)} ${isMe ? '(คุณ)' : ''}</strong>
            <div class="word-badge ${w === null ? 'secret' : ''}">${w === null ? '???' : escHtml(w)}</div>
            ${done
              ? `<span class="pill-tag ok">ทายถูกแล้ว!</span>`
              : (!isMe && isHost ? `<button class="chat-pill-btn" data-ga="mark_correct" data-target="${p.id}">✓ ทายถูก</button>` : '')}
          </div>`;
        }).join('')}
      </div>

      ${!d.guessed[myId] ? `
        <form id="form-hu-guess" class="row mt-12">
          <input class="chat-input" name="guess" placeholder="พิมพ์ทายคำบนหัวของคุณ..." required />
          <button class="btn-start" type="submit">ทาย!</button>
        </form>
        <div class="row mt-8" style="justify-content:space-between">
          ${isMyTurn ? `<button class="btn-soft" data-ga="next_turn">ถามเสร็จแล้ว · ข้ามเทิร์น</button>` : `<span class="muted">ถามเพื่อน 1 คำถามเมื่อถึงเทิร์นคุณ</span>`}
          ${isHost ? `<button class="btn-soft" data-ga="finish_round">จบรอบนี้</button>` : ''}
        </div>
      ` : `<div style="text-align:center" class="mt-8"><span class="pill-tag ok">คุณทายถูกแล้ว! รอเพื่อนๆ ทายให้ครบ</span></div>`}
    </div>
  `;
}

// ==================== 2. TABOO (คำต้องห้าม) ====================
function renderTaboo(room, game, myId, isHost) {
  const d = game.data;
  if (game.phase === 'write_words') {
    const target = getPlayer(room, d.myTargetId);
    const submitted = d.submittedIds.includes(myId);
    return `<div class="card" style="text-align:center">
      <p class="muted">คิดคำต้องห้ามให้เพื่อนคนนี้:</p>
      <div style="margin:10px 0">${renderAvatar(target.avatar, target.border, 64)}</div>
      <h3 style="margin:0 0 12px">${escHtml(target.name)}</h3>
      ${submitted
        ? `<span class="pill-tag ok">ส่งคำแล้ว (${d.submittedIds.length}/${room.players.length})</span>`
        : `<form id="form-write-word" class="row">
            <input class="chat-input" name="word" placeholder="เช่น ใช่, ไม่รู้, จริงเหรอ..." required />
            <button class="btn-start" type="submit">ส่ง</button>
          </form>`}
    </div>`;
  }

  if (game.phase === 'guess_self') {
    const mine = d.selfGuesses?.[myId];
    const guessedCount = d.selfGuessedCount ?? Object.values(d.selfGuesses || {}).filter(Boolean).length;
    return `<div class="card" style="text-align:center">
      <h3 style="margin:0 0 6px">ทายคำต้องห้ามของตัวเอง!</h3>
      <p class="muted">ถ้าทายถูก รับเพิ่มทันที +1 คะแนน · ส่งแล้ว ${guessedCount}/${room.players.length} คน</p>
      ${mine
        ? `<div class="pill-tag ${mine.correct ? 'ok' : 'bad'}">คุณทาย "${escHtml(mine.guess)}" — ${mine.correct ? 'ถูกต้อง! +1' : 'ยังไม่ถูก'}</div>`
        : `<form id="form-taboo-self" class="row mt-12">
            <input class="chat-input" name="guess" placeholder="พิมพ์คำต้องห้ามของคุณ..." required />
            <button class="btn-start" type="submit">ส่งคำตอบ</button>
          </form>`}
      ${isHost ? `<div class="mt-16"><button class="btn-soft" data-ga="finish_guess">ข้ามไปสรุปผลรอบ</button></div>` : ''}
    </div>`;
  }

  return `
    <div class="card">
      <p class="muted" style="margin-top:0">หลอกให้เพื่อนพูดคำต้องห้ามของเขา หากใครเผลอพูดให้กด <strong>"ตุย!"</strong></p>
      <div class="word-cards-grid">
        ${room.players.map((p) => {
          const isMe = p.id === myId;
          const elim = d.eliminated?.[p.id];
          const w = d.words[p.id];
          return `<div class="player-word-card ${elim ? 'dead' : ''}">
            ${renderAvatar(p.avatar, p.border, 44)}
            <strong>${escHtml(p.name)} ${isMe ? '(คุณ)' : ''}</strong>
            <div class="word-badge ${w === null ? 'secret' : ''}">${w === null ? '???' : escHtml(w)}</div>
            ${elim
              ? `<span class="pill-tag bad">💀 ตุยแล้ว</span>`
              : (!isMe ? `<button class="btn-danger" style="padding:6px 12px;font-size:12px" data-ga="eliminate" data-target="${p.id}">💥 ตุย! (ฉันหลอกได้)</button>` : `<span class="muted">ห้ามพูดคำของคุณ</span>`)}
          </div>`;
        }).join('')}
      </div>
      ${isHost ? `<button class="btn-primary mt-12" data-ga="end_play_timer">หมดเวลา · เข้าช่วงทายคำตัวเอง</button>` : ''}
    </div>
  `;
}

// ==================== 3. UNDERCOVER ====================
function renderUndercover(room, game, myId, isHost) {
  const d = game.data;
  const isAlive = d.alive.includes(myId);
  const myWordText = d.myRole === 'mrwhite' ? 'คุณคือ Mr. White (ไม่มีคำ)' : d.myWord;

  let phaseHtml = '';
  if (game.phase === 'hint') {
    const turnP = getPlayer(room, d.turnPlayerId);
    const isMyTurn = d.turnPlayerId === myId;
    phaseHtml = `<div class="card">
      <div class="row-between" style="margin-bottom:10px">
        <strong>เทิร์นใบ้คำ: ${escHtml(turnP.name)}</strong>
        <span class="pill-tag">รอบใบ้ที่ ${d.subRound}</span>
      </div>
      ${isMyTurn
        ? `<form id="form-uc-hint" class="row">
            <input class="chat-input" name="text" placeholder="พิมพ์คำใบ้ 1 คำ..." required />
            <button class="btn-start" type="submit">ส่งคำใบ้</button>
          </form>`
        : `<p class="muted">รอ ${escHtml(turnP.name)} พิมพ์คำใบ้...</p>`}
    </div>`;
  } else if (game.phase === 'discuss') {
    phaseHtml = `<div class="card" style="text-align:center">
      <h3 style="margin:0 0 6px">คุยหาตัวสายลับ!</h3>
      <p class="muted">ดูคำใบ้ของทุกคนด้านล่าง แล้วคุยกันในวงว่าใครน่าสงสัยที่สุด</p>
      ${isHost ? `<button class="btn-primary mt-12" data-ga="start_vote">เปิดโหวตคัดออก</button>` : `<span class="muted">รอกัปตันเปิดโหวต...</span>`}
    </div>`;
  } else if (game.phase === 'vote') {
    const candidates = d.runoff || d.alive;
    phaseHtml = `<div class="card">
      <div class="row-between" style="margin-bottom:10px">
        <strong>โหวตคัดคนน่าสงสัยออก</strong>
        <span class="pill-tag">${d.votedIds.length}/${d.alive.length} โหวตแล้ว</span>
      </div>
      <div class="vote-list">
        ${candidates.map((pid) => {
          const p = getPlayer(room, pid);
          const selected = d.myVote === pid;
          return `<button class="vote-btn ${selected ? 'selected' : ''}" data-ga="cast_vote" data-target="${pid}" ${!isAlive || pid === myId ? 'disabled' : ''}>
            <span class="row">${renderAvatar(p.avatar, p.border, 34)} ${escHtml(p.name)}</span>
            <span>${selected ? '✓ เลือกแล้ว' : (pid === myId ? 'คุณ' : 'โหวต')}</span>
          </button>`;
        }).join('')}
      </div>
    </div>`;
  } else if (game.phase === 'mrwhite_guess') {
    const mw = getPlayer(room, d.mrWhitePendingId);
    phaseHtml = `<div class="card" style="text-align:center">
      <h3>Mr. White ถูกจับได้!</h3>
      ${d.mrWhitePendingId === myId
        ? `<p class="muted">เดาคำของคนธรรมดาให้ถูกเพื่อพลิกกลับมาชนะ (+2)!</p>
           <form id="form-mw-guess" class="row">
             <input class="chat-input" name="guess" placeholder="พิมพ์คำของคนธรรมดา..." required />
             <button class="btn-start" type="submit">เดาคำ!</button>
           </form>`
        : `<p class="muted">รอ ${escHtml(mw.name)} เดาคำของคนธรรมดา...</p>`}
    </div>`;
  }

  return `
    <div class="secret-card">
      <div style="font-size:12px;opacity:.75">คำลับของคุณ (อย่าให้เพื่อนเห็น!)</div>
      <div class="secret-word-big">${escHtml(myWordText)}</div>
      ${!isAlive ? `<span class="pill-tag bad">คุณถูกคัดออกแล้ว</span>` : ''}
    </div>
    ${phaseHtml}
    <div class="card">
      <div class="set-label" style="margin-top:0">คำใบ้ทั้งหมด (${d.hints.length})</div>
      ${d.hints.length === 0 ? `<p class="muted">ยังไม่มีคำใบ้</p>` : d.hints.map((h) => {
        const p = getPlayer(room, h.playerId);
        return `<div class="score-row">
          <div class="row">${renderAvatar(p.avatar, p.border, 28)} <strong>${escHtml(p.name)}</strong></div>
          <span class="word-badge">${escHtml(h.text)}</span>
        </div>`;
      }).join('')}
    </div>
  `;
}

// ==================== 4. INSIDER (จอมบงการ) ====================
function renderInsider(room, game, myId, isHost) {
  const d = game.data;
  const mod = getPlayer(room, d.modId);
  const roleNames = { moderator: '🎙️ ผู้ดำเนินเกม', insider: '👁️ จอมบงการ', common: '🧑 ชาวบ้าน' };

  let phaseHtml = '';
  if (game.phase === 'question') {
    if (d.myRole === 'moderator') {
      phaseHtml = `<div class="card">
        <div class="set-label" style="margin-top:0">บันทึกคำตอบ (ผู้ดำเนินเกม)</div>
        <div class="row">
          <input class="chat-input" id="ins-q-text" placeholder="พิมพ์คำถามสั้นๆ (ไม่บังคับ)..." />
        </div>
        <div class="row mt-8">
          <button class="btn-soft" style="flex:1;background:var(--oks);color:var(--ok)" data-ga="mod_ans" data-ans="yes">✓ ใช่</button>
          <button class="btn-soft" style="flex:1;background:var(--bads);color:var(--bad)" data-ga="mod_ans" data-ans="no">✕ ไม่ใช่</button>
          <button class="btn-soft" style="flex:1" data-ga="mod_ans" data-ans="unsure">? ไม่แน่ใจ</button>
        </div>
        <div class="row mt-12">
          <button class="btn-primary" data-ga="word_guessed">🎉 มีคนทายถูกแล้ว!</button>
          <button class="btn-danger" data-ga="word_timeout">หมดเวลา</button>
        </div>
      </div>`;
    } else {
      phaseHtml = `<div class="card" style="text-align:center">
        <p class="muted">ถามคำถามกับผู้ดำเนินเกม (<strong>${escHtml(mod.name)}</strong>) เพื่อทายคำลับให้ทันเวลา!</p>
      </div>`;
    }
  } else if (game.phase === 'discuss') {
    phaseHtml = `<div class="card" style="text-align:center">
      <h3 style="margin:0 0 6px">ทายคำ "${escHtml(d.word)}" สำเร็จ!</h3>
      <p class="muted">ใครกันแน่ที่เป็น "จอมบงการ" ที่แอบรู้คำนี้ตั้งแต่แรก?</p>
      ${(d.myRole === 'moderator' || isHost) ? `<button class="btn-primary mt-12" data-ga="start_vote">เริ่มโหวตหาจอมบงการ</button>` : ''}
    </div>`;
  } else if (game.phase === 'vote') {
    const voters = room.players.filter((p) => p.id !== d.modId);
    phaseHtml = `<div class="card">
      <div class="row-between" style="margin-bottom:10px">
        <strong>โหวตหา "จอมบงการ"</strong>
        <span class="pill-tag">${d.votedIds.length}/${voters.length} โหวตแล้ว</span>
      </div>
      ${d.myRole === 'moderator'
        ? `<p class="muted">ผู้ดำเนินเกมไม่ร่วมโหวต รอทุกคนโหวตให้ครบ...</p>`
        : `<div class="vote-list">
            ${voters.map((p) => {
              const selected = d.myVote === p.id;
              return `<button class="vote-btn ${selected ? 'selected' : ''}" data-ga="cast_vote" data-target="${p.id}" ${p.id === myId ? 'disabled' : ''}>
                <span class="row">${renderAvatar(p.avatar, p.border, 34)} ${escHtml(p.name)}</span>
                <span>${selected ? '✓ เลือกแล้ว' : (p.id === myId ? 'คุณ' : 'โหวต')}</span>
              </button>`;
            }).join('')}
          </div>`}
    </div>`;
  }

  return `
    <div class="secret-card">
      <div style="font-size:13px;opacity:.85">บทบาทของคุณ: <strong>${roleNames[d.myRole]}</strong></div>
      ${d.word
        ? `<div class="secret-word-big">${escHtml(d.word)}</div><div style="font-size:12px;opacity:.75">คำลับรอบนี้</div>`
        : `<div class="secret-word-big">???</div><div style="font-size:12px;opacity:.75">ถามคำถามเพื่อหาคำลับ</div>`}
    </div>
    ${phaseHtml}
    ${d.qaLog?.length ? `<div class="card">
      <div class="set-label" style="margin-top:0">บันทึกถาม-ตอบ (${d.qaLog.length})</div>
      ${d.qaLog.slice(-10).reverse().map((q) => {
        const badge = q.answer === 'yes' ? `<span class="pill-tag ok">ใช่</span>`
          : q.answer === 'no' ? `<span class="pill-tag bad">ไม่ใช่</span>`
          : `<span class="pill-tag">ไม่แน่ใจ</span>`;
        return `<div class="score-row"><span>${escHtml(q.text)}</span>${badge}</div>`;
      }).join('')}
    </div>` : ''}
  `;
}

// ==================== 5. WEREWOLF (ล่าหมาป่า) ====================
function renderWerewolf(room, game, myId, isHost) {
  const d = game.data;
  const alive = d.alive[myId];
  const roleInfo = d.myRoleInfo || { icon: '🧑', name: 'ชาวบ้าน', desc: '' };

  let phaseHtml = '';
  if (game.phase === 'role_reveal') {
    phaseHtml = `<div class="card" style="text-align:center">
      <p class="muted">จดจำบทบาทของคุณให้ดี แล้วกดพร้อมเพื่อเข้าสู่คืนแรก</p>
      <button class="btn-primary mt-8" data-ga="ready_role">พร้อมเข้าสู่กลางคืน 🌙</button>
    </div>`;
  } else if (game.phase === 'night') {
    const canAct = alive && ['wolf', 'wolf_cub', 'seer', 'bodyguard', 'witch'].includes(d.myRole);
    const alivePlayers = room.players.filter((p) => d.alive[p.id]);
    phaseHtml = `<div class="card">
      <h3 style="margin:0 0 6px">🌙 คืนที่ ${d.dayNum}</h3>
      ${canAct ? (d.myRole === 'witch' ? `
        <p class="muted">พลังของ <strong>แม่มด</strong> (ใช้ได้แค่อย่างละ 1 ครั้งต่อเกม):</p>
        <div class="row mt-8" style="margin-bottom:12px">
          <button class="btn-soft" style="flex:1;background:var(--oks);color:var(--ok)" data-ga="witch_heal" ${d.witchHealUsed ? 'disabled' : ''}>🧪 ${d.witchHealUsed ? 'ใช้ยาชุบแล้ว' : 'ใช้ยาชุบชีวิตคืนนี้'}</button>
        </div>
        ${!d.witchPoisonUsed ? `
          <div class="muted" style="margin-bottom:6px">หรือเลือกเป้าหมายเพื่อใช้ยาพิษ:</div>
          <div class="vote-list">
            ${alivePlayers.filter((p) => p.id !== myId).map((p) => `
              <button class="vote-btn" data-ga="witch_poison" data-target="${p.id}">
                <span class="row">${renderAvatar(p.avatar, p.border, 32)} ${escHtml(p.name)}</span>
                <span>☠️ วางยาพิษ</span>
              </button>
            `).join('')}
          </div>
        ` : `<div class="pill-tag">ใช้ยาพิษไปแล้ว</div>`}
      ` : `
        <p class="muted">เลือกเป้าหมายสำหรับบทบาท <strong>${roleInfo.name}</strong>:</p>
        <div class="vote-list">
          ${alivePlayers.map((p) => {
            const chosen = d.wolfVote === p.id || d.guardTarget === p.id || d.seerResult?.targetId === p.id;
            return `<button class="vote-btn ${chosen ? 'selected' : ''}" data-ga="night_action" data-target="${p.id}">
              <span class="row">${renderAvatar(p.avatar, p.border, 32)} ${escHtml(p.name)}</span>
              <span>${chosen ? '✓ เลือกแล้ว' : 'เลือก'}</span>
            </button>`;
          }).join('')}
        </div>
        ${d.seerResult ? `<div class="pill-tag ${d.seerResult.isWolf ? 'bad' : 'ok'} mt-12">ผลการส่อง: ${escHtml(getPlayer(room, d.seerResult.targetId).name)} เป็น ${d.seerResult.isWolf ? '🐺 ฝ่ายหมาป่า!' : '🏡 ฝ่ายชาวบ้าน'}</div>` : ''}
      `) : `<p class="muted">${alive ? 'หลับตาให้สนิท รอกลางคืนผ่านไป...' : 'คุณเสียชีวิตแล้ว'}</p>`}
      ${isHost ? `<button class="btn-primary mt-16" data-ga="resolve_night">🌅 เข้าสู่ตอนเช้า</button>` : ''}
    </div>`;
  } else if (game.phase === 'day_talk') {
    phaseHtml = `<div class="card" style="text-align:center">
      <h3 style="margin:0 0 6px">☀️ เช้าวันที่ ${d.dayNum}</h3>
      <p class="muted">${d.morningDeaths.length === 0 ? 'เมื่อคืนสงบสุข ไม่มีใครเสียชีวิต' : `ผู้เสียชีวิต: ${d.morningDeaths.map((id) => escHtml(getPlayer(room, id).name)).join(', ')}`}</p>
      ${isHost ? `<button class="btn-primary mt-12" data-ga="start_nomination">เปิดโหวตเสนอชื่อผู้ต้องสงสัย</button>` : ''}
    </div>`;
  } else if (game.phase === 'nomination') {
    const alivePlayers = room.players.filter((p) => d.alive[p.id]);
    phaseHtml = `<div class="card">
      <div class="row-between" style="margin-bottom:10px">
        <strong>เสนอชื่อคนขึ้นแท่น</strong>
        <span class="pill-tag">${d.nomineeVotedIds.length}/${alivePlayers.length} โหวตแล้ว</span>
      </div>
      <div class="vote-list">
        ${alivePlayers.map((p) => {
          const sel = d.myNomineeVote === p.id;
          return `<button class="vote-btn ${sel ? 'selected' : ''}" data-ga="nominate" data-target="${p.id}" ${!alive ? 'disabled' : ''}>
            <span class="row">${renderAvatar(p.avatar, p.border, 32)} ${escHtml(p.name)}</span>
            <span>${sel ? '✓ เลือกแล้ว' : 'เสนอชื่อ'}</span>
          </button>`;
        }).join('')}
      </div>
    </div>`;
  } else if (game.phase === 'defense') {
    const acc = getPlayer(room, d.accusedId);
    phaseHtml = `<div class="card" style="text-align:center">
      <div class="muted">ผู้ถูกเสนอชื่อ</div>
      <div style="margin:10px 0">${renderAvatar(acc.avatar, acc.border, 64)}</div>
      <h3 style="margin:0 0 6px">${escHtml(acc.name)}</h3>
      <p class="muted">ให้เวลา ${escHtml(acc.name)} แก้ต่างก่อนลงมติเผา!</p>
      ${isHost ? `<button class="btn-primary mt-12" data-ga="start_burn_vote">เปิดโหวต เผา / ไม่เผา</button>` : ''}
    </div>`;
  } else if (game.phase === 'burn_vote') {
    const acc = getPlayer(room, d.accusedId);
    phaseHtml = `<div class="card" style="text-align:center">
      <h3 style="margin:0 0 6px">ลงมติชะตาของ ${escHtml(acc.name)}</h3>
      <p class="muted">ถ้าคะแนนเสมอจะรอดชีวิต</p>
      <div class="row mt-12">
        <button class="btn-danger" style="flex:1;height:48px;font-size:16px" data-ga="burn_vote" data-choice="burn" ${!alive ? 'disabled' : ''}>🔥 เผา ${d.myBurnVote === 'burn' ? '✓' : ''}</button>
        <button class="btn-soft" style="flex:1;height:48px;font-size:16px" data-ga="burn_vote" data-choice="spare" ${!alive ? 'disabled' : ''}>🕊️ ไม่เผา ${d.myBurnVote === 'spare' ? '✓' : ''}</button>
      </div>
    </div>`;
  }

  return `
    <div class="secret-card">
      <div style="font-size:32px">${roleInfo.icon}</div>
      <div class="secret-word-big" style="font-size:22px">${escHtml(roleInfo.name)}</div>
      <div style="font-size:12.5px;opacity:.82">${escHtml(roleInfo.desc)}</div>
      ${!alive ? `<div class="mt-8"><span class="pill-tag bad">💀 คุณเสียชีวิตแล้ว (ห้ามพูดในวง)</span></div>` : ''}
    </div>
    ${phaseHtml}
    <div class="card">
      <div class="set-label" style="margin-top:0">ผู้เล่นในหมู่บ้าน</div>
      <div class="seats-grid" style="padding-bottom:0">
        ${room.players.map((p) => `
          <div class="seat" style="opacity:${d.alive[p.id] ? 1 : 0.4}">
            ${renderAvatar(p.avatar, p.border, 46)}
            <span class="seat-name">${escHtml(p.name)}</span>
            <span class="muted" style="font-size:11px">${d.alive[p.id] ? 'มีชีวิต' : '💀 ตาย'}</span>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

// ==================== 6. CHEESE (ชีสหนูอยู่ไหน) ====================
function renderCheese(room, game, myId, isHost) {
  const d = game.data;
  const roleMap = {
    thief: { title: '🧀 หนูตัวจี๊ด (ขโมยชีส)', desc: 'เนียนเอาตัวรอดอย่าให้โดนโหวตมากสุดคนเดียว!' },
    minion: { title: '😈 ลูกสมุน', desc: 'ช่วยปกป้องหนูตัวจี๊ดให้รอดจากการถูกโหวต' },
    beggar: { title: '🤡 หนูยาจก', desc: 'ทำตัวน่าสงสัยให้ทุกคนโหวตคุณมากสุดเพื่อชนะเดี่ยว!' },
    good: { title: '🐭 หนูดี', desc: 'จับผิดและโหวตหา "หนูตัวจี๊ด" ให้เจอ!' }
  };
  const myRoleInfo = roleMap[d.myRole] || roleMap.good;

  let phaseHtml = '';
  if (game.phase === 'roll') {
    phaseHtml = `<div class="card" style="text-align:center">
      <h3 style="margin:0 0 6px">ทอยลูกเต๋าใต้ถ้วย (${d.diceCount} ลูก)</h3>
      <p class="muted">ทอยแล้ว ${d.rolledIds.length}/${room.players.length} คน</p>
      ${d.myDice
        ? `<div class="word-badge" style="font-size:20px;display:inline-block">🎲 ตื่นเวลา: ${d.myDice.map((h) => `ตี ${h}`).join(' และ ')}</div>`
        : `<button class="btn-primary mt-8" data-ga="roll_dice">🎲 เขย่าถ้วยทอยเต๋า!</button>`}
    </div>`;
  } else if (game.phase === 'night_wake') {
    const canPeek = d.nightInfo.some((x) => x.soloGoodCanPeek) && !d.myPeek;
    phaseHtml = `<div class="card">
      <h3 style="margin:0 0 8px">🌙 ช่วงกลางคืน — สิ่งที่คุณเห็น</h3>
      ${d.nightInfo.map((info) => {
        const names = info.awakeIds.map((id) => escHtml(getPlayer(room, id).name)).join(', ');
        return `<div class="score-row">
          <div>
            <strong>เวลา ตี ${info.hour}</strong>
            <div class="muted">คนที่ตื่นพร้อมคุณ: ${names}</div>
          </div>
          ${info.sawThief ? `<span class="pill-tag bad">เห็นชีสหาย!</span>` : `<span class="pill-tag ok">ชีสยังอยู่</span>`}
        </div>`;
      }).join('')}
      ${canPeek ? `
        <div class="set-label">คุณตื่นคนเดียว! แอบดูเต๋าเพื่อนได้ 1 คน:</div>
        <div class="chip-grid">
          ${room.players.filter((p) => p.id !== myId).map((p) =>
            `<button class="choice-chip" data-ga="peek_dice" data-target="${p.id}">🔍 ดูของ ${escHtml(p.name)}</button>`
          ).join('')}
        </div>
      ` : ''}
      ${d.myPeek ? `<div class="pill-tag warn mt-8">🔍 แอบดู ${escHtml(getPlayer(room, d.myPeek.targetId).name)}: ตื่น ${d.myPeek.dice.map((h) => `ตี ${h}`).join(', ')}</div>` : ''}
      ${isHost ? `<button class="btn-primary mt-16" data-ga="start_day">☀️ เข้าสู่ตอนกลางวัน</button>` : ''}
    </div>`;
  } else if (game.phase === 'day_discuss') {
    phaseHtml = `<div class="card">
      <h3 style="margin:0 0 6px">☀️ อ้างเวลาตื่นของคุณ (โกหกได้!)</h3>
      <div class="chip-grid mt-8">
        ${[1, 2, 3, 4, 5, 6].map((hr) =>
          `<button class="choice-chip ${d.claims[myId] === hr ? 'active' : ''}" data-ga="claim_hour" data-hour="${hr}">ตี ${hr}</button>`
        ).join('')}
      </div>
      <div class="set-label">เวลาที่ทุกคนอ้าง</div>
      ${room.players.map((p) => `
        <div class="score-row">
          <div class="row">${renderAvatar(p.avatar, p.border, 28)} <strong>${escHtml(p.name)}</strong></div>
          <span class="pill-tag">${d.claims[p.id] ? `อ้างว่า ตี ${d.claims[p.id]}` : 'ยังไม่ระบุ'}</span>
        </div>
      `).join('')}
      ${isHost ? `<button class="btn-primary mt-12" data-ga="start_vote">เริ่มโหวตจับหนูตัวจี๊ด</button>` : ''}
    </div>`;
  } else if (game.phase === 'vote') {
    phaseHtml = `<div class="card">
      <div class="row-between" style="margin-bottom:10px">
        <strong>โหวตใครคือหนูตัวจี๊ด?</strong>
        <span class="pill-tag">${d.votedIds.length}/${room.players.length} โหวตแล้ว</span>
      </div>
      <div class="vote-list">
        ${room.players.map((p) => {
          const sel = d.myVote === p.id;
          return `<button class="vote-btn ${sel ? 'selected' : ''}" data-ga="cast_vote" data-target="${p.id}" ${p.id === myId ? 'disabled' : ''}>
            <span class="row">${renderAvatar(p.avatar, p.border, 34)} ${escHtml(p.name)}</span>
            <span>${sel ? '✓ เลือกแล้ว' : (p.id === myId ? 'คุณ' : 'โหวต')}</span>
          </button>`;
        }).join('')}
      </div>
    </div>`;
  }

  return `
    <div class="secret-card">
      <div class="secret-word-big" style="font-size:20px">${myRoleInfo.title}</div>
      <div style="font-size:12.5px;opacity:.82">${myRoleInfo.desc}</div>
      ${d.myDice ? `<div class="mt-8"><span class="pill-tag warn">🎲 เต๋าของคุณ: ${d.myDice.map((h) => `ตี ${h}`).join(', ')}</span></div>` : ''}
    </div>
    ${phaseHtml}
  `;
}

export function bindGameEvents(container, room, myId) {
  container.querySelectorAll('[data-ga]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.ga;
      if (action === 'back_lobby') {
        sendWS({ type: 'back_to_lobby' });
      } else if (action === 'witch_heal') {
        sendWS({ type: 'game_action', action: 'night_action', payload: { heal: true } });
      } else if (action === 'witch_poison') {
        sendWS({ type: 'game_action', action: 'night_action', payload: { poisonId: btn.dataset.target } });
      } else if (action === 'mod_ans') {
        const text = document.getElementById('ins-q-text')?.value || '';
        sendWS({ type: 'game_action', action: 'mod_answer', payload: { answer: btn.dataset.ans, text } });
      } else if (action === 'spy_guess') {
        sendWS({ type: 'game_action', action: 'spy_guess', payload: { location: btn.dataset.loc } });
      } else {
        sendWS({
          type: 'game_action',
          action,
          payload: {
            targetId: btn.dataset.target,
            choice: btn.dataset.choice,
            hour: btn.dataset.hour ? Number(btn.dataset.hour) : undefined
          }
        });
      }
    });
  });

  const writeForm = container.querySelector('#form-write-word');
  if (writeForm) {
    writeForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const word = new FormData(writeForm).get('word');
      sendWS({ type: 'game_action', action: 'submit_word', payload: { word } });
    });
  }

  const huGuess = container.querySelector('#form-hu-guess');
  if (huGuess) {
    huGuess.addEventListener('submit', (e) => {
      e.preventDefault();
      const guess = new FormData(huGuess).get('guess');
      sendWS({ type: 'game_action', action: 'guess_word', payload: { guess } });
    });
  }

  const tabooSelf = container.querySelector('#form-taboo-self');
  if (tabooSelf) {
    tabooSelf.addEventListener('submit', (e) => {
      e.preventDefault();
      const guess = new FormData(tabooSelf).get('guess');
      sendWS({ type: 'game_action', action: 'guess_self', payload: { guess } });
    });
  }

  const ucHint = container.querySelector('#form-uc-hint');
  if (ucHint) {
    ucHint.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = new FormData(ucHint).get('text');
      sendWS({ type: 'game_action', action: 'submit_hint', payload: { text } });
    });
  }

  const mwGuess = container.querySelector('#form-mw-guess');
  if (mwGuess) {
    mwGuess.addEventListener('submit', (e) => {
      e.preventDefault();
      const guess = new FormData(mwGuess).get('guess');
      sendWS({ type: 'game_action', action: 'mrwhite_guess', payload: { guess } });
    });
  }

  // Wavelength forms
  const wlClue = container.querySelector('#form-wl-clue');
  if (wlClue) {
    wlClue.addEventListener('submit', (e) => {
      e.preventDefault();
      const clue = new FormData(wlClue).get('clue');
      sendWS({ type: 'game_action', action: 'submit_clue', payload: { clue } });
    });
  }
  const wlRange = container.querySelector('#wl-range');
  const wlVal = container.querySelector('#wl-val');
  if (wlRange && wlVal) {
    wlRange.addEventListener('input', () => { wlVal.textContent = `${wlRange.value}%`; });
  }
  const wlGuessForm = container.querySelector('#form-wl-guess');
  if (wlGuessForm) {
    wlGuessForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = Number(container.querySelector('#wl-range')?.value ?? 50);
      sendWS({ type: 'game_action', action: 'submit_guess', payload: { value: val } });
    });
  }

  // Word Bomb form
  const wbForm = container.querySelector('#form-wb-pass');
  if (wbForm) {
    wbForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = new FormData(wbForm).get('text');
      sendWS({ type: 'game_action', action: 'pass_bomb', payload: { text } });
    });
  }

  // Fake Artist guess form & interactive Canvas
  const faGuess = container.querySelector('#form-fa-guess');
  if (faGuess) {
    faGuess.addEventListener('submit', (e) => {
      e.preventDefault();
      const guess = new FormData(faGuess).get('guess');
      sendWS({ type: 'game_action', action: 'fake_guess', payload: { guess } });
    });
  }

  const canvas = container.querySelector('#fake-canvas');
  if (canvas && room?.game?.id === 'fakeartist') {
    const ctx = canvas.getContext('2d');
    const d = room.game.data;
    const drawAll = (draftPts) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 6;
      for (const st of d.strokes || []) {
        if (!st.points || st.points.length < 2) continue;
        ctx.strokeStyle = st.color || '#1b2333';
        ctx.beginPath();
        st.points.forEach((pt, idx) => {
          const x = pt[0] * canvas.width;
          const y = pt[1] * canvas.height;
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      }
      if (draftPts && draftPts.length >= 2) {
        ctx.strokeStyle = d.colors?.[myId] || '#1b2333';
        ctx.beginPath();
        draftPts.forEach((pt, idx) => {
          const x = pt[0] * canvas.width;
          const y = pt[1] * canvas.height;
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      }
    };
    drawAll();

    const canDraw = room.game.phase === 'draw' && d.turnPlayerId === myId;
    if (canDraw) {
      let drawing = false;
      let pts = [];
      const getPt = (e) => {
        const rect = canvas.getBoundingClientRect();
        return [
          Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
          Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
        ];
      };
      canvas.addEventListener('pointerdown', (e) => {
        drawing = true;
        canvas.setPointerCapture(e.pointerId);
        pts = [getPt(e)];
      });
      canvas.addEventListener('pointermove', (e) => {
        if (!drawing) return;
        const p = getPt(e);
        const last = pts[pts.length - 1];
        if (!last || Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.015) {
          pts.push(p);
          drawAll(pts);
        }
      });
      const finishStroke = () => {
        if (!drawing) return;
        drawing = false;
        if (pts.length >= 2) {
          sendWS({ type: 'game_action', action: 'submit_stroke', payload: { points: pts } });
        }
        pts = [];
      };
      canvas.addEventListener('pointerup', finishStroke);
      canvas.addEventListener('pointercancel', finishStroke);
    }
  }
}

// ==================== 7. SPYFALL (สายลับหลงถิ่น) ====================
function renderSpyfall(room, game, myId, isHost) {
  const d = game.data;
  let phaseHtml = '';
  if (game.phase === 'play') {
    phaseHtml = `<div class="card">
      <p class="muted" style="margin-top:0">ผลัดกันถามคำถามในวงเพื่อหาว่าใครคือ "สายลับ" ที่ไม่รู้สถานที่!</p>
      ${d.isSpy ? `
        <div class="set-label">เดาสถานที่เลย (ถ้ามั่นใจ!):</div>
        <div class="chip-grid">
          ${d.allLocations.map((loc) => `<button class="choice-chip" data-ga="spy_guess" data-loc="${escHtml(loc)}">${escHtml(loc)}</button>`).join('')}
        </div>
      ` : `
        <div class="set-label">สถานที่ที่เป็นไปได้ทั้งหมด:</div>
        <div class="chip-grid">
          ${d.allLocations.map((loc) => `<span class="choice-chip ${loc === d.location ? 'active' : ''}">${escHtml(loc)}</span>`).join('')}
        </div>
      `}
      ${isHost ? `<button class="btn-primary mt-16" data-ga="start_vote">เปิดโหวตจับสายลับ</button>` : ''}
    </div>`;
  } else if (game.phase === 'vote') {
    phaseHtml = `<div class="card">
      <div class="row-between" style="margin-bottom:10px">
        <strong>โหวตใครคือสายลับ?</strong>
        <span class="pill-tag">${d.votedIds.length}/${room.players.length} โหวตแล้ว</span>
      </div>
      <div class="vote-list">
        ${room.players.map((p) => {
          const sel = d.myVote === p.id;
          return `<button class="vote-btn ${sel ? 'selected' : ''}" data-ga="cast_vote" data-target="${p.id}" ${p.id === myId ? 'disabled' : ''}>
            <span class="row">${renderAvatar(p.avatar, p.border, 34)} ${escHtml(p.name)}</span>
            <span>${sel ? '✓ เลือกแล้ว' : (p.id === myId ? 'คุณ' : 'โหวต')}</span>
          </button>`;
        }).join('')}
      </div>
    </div>`;
  }

  return `
    <div class="secret-card">
      <div style="font-size:12px;opacity:.78">${d.isSpy ? 'บทบาทลับของคุณ' : 'สถานที่และบทบาทของคุณ'}</div>
      <div class="secret-word-big">${d.isSpy ? '🕵️ คุณคือสายลับ!' : escHtml(d.location)}</div>
      <div style="font-size:13px;opacity:.85">${d.isSpy ? 'แกล้งเนียนแล้วเดาสถานที่ให้ถูก!' : `บทบาท: ${escHtml(d.myRole)}`}</div>
    </div>
    ${phaseHtml}
  `;
}

// ==================== 8. WAVELENGTH (คลื่นความถี่) ====================
function renderWavelength(room, game, myId) {
  const d = game.data;
  const psychic = getPlayer(room, d.psychicId);
  const isPsychic = d.psychicId === myId;

  return `
    <div class="card">
      <div class="row-between" style="margin-bottom:8px">
        <span class="pill-tag">ผู้ส่งคลื่น: ${escHtml(psychic.name)}</span>
        <span class="muted">${game.phase === 'clue' ? 'รอคำใบ้' : `ทายแล้ว ${d.guessedIds.length}/${room.players.length - 1} คน`}</span>
      </div>
      <div class="row-between" style="font-weight:700;font-size:15px">
        <span>⬅️ ${escHtml(d.leftLabel)}</span>
        <span>${escHtml(d.rightLabel)} ➡️</span>
      </div>
      <div class="spectrum-bar">
        ${d.target !== null ? `
          <div class="spectrum-zone" style="left:${d.target}%;width:24%"></div>
          <div class="spectrum-bullseye" style="left:${d.target}%"></div>
        ` : ''}
      </div>

      ${game.phase === 'clue' ? (isPsychic ? `
        <p class="muted" style="text-align:center">จุดเป้าลับของคุณอยู่ที่ <strong>${d.target}%</strong> — พิมพ์คำใบ้ 1 คำให้เพื่อนจูนคลื่น!</p>
        <form id="form-wl-clue" class="row mt-8">
          <input class="chat-input" name="clue" placeholder="พิมพ์คำใบ้..." required />
          <button class="btn-start" type="submit">ส่งคำใบ้</button>
        </form>
      ` : `<p class="muted" style="text-align:center">รอ <strong>${escHtml(psychic.name)}</strong> ส่งคำใบ้คลื่นความถี่...</p>`) : `
        <div class="secret-card mt-12" style="padding:14px">
          <div style="font-size:12px;opacity:.75">คำใบ้จาก ${escHtml(psychic.name)}</div>
          <div class="secret-word-big" style="font-size:24px">"${escHtml(d.clue)}"</div>
        </div>
        ${isPsychic
          ? `<p class="muted" style="text-align:center">รอเพื่อนๆ เลื่อนเข็มจูนคลื่นให้ครบ...</p>`
          : (d.myGuess !== null
            ? `<div style="text-align:center"><span class="pill-tag ok">คุณล็อกเข็มที่ ${d.myGuess}% แล้ว รอเพื่อนคนอื่น...</span></div>`
            : `<form id="form-wl-guess">
                <div class="row-between"><span class="muted">เลื่อนเข็มของคุณ:</span><strong id="wl-val" style="color:var(--ac);font-size:18px">50%</strong></div>
                <input id="wl-range" type="range" min="0" max="100" value="50" style="width:100%;margin:12px 0;accent-color:var(--ac)" />
                <button class="btn-primary" type="submit">ล็อกตำแหน่งนี้!</button>
              </form>`)}
      `}
    </div>
  `;
}

// ==================== 9. MOST LIKELY TO (ใครกันแน่?) ====================
function renderMostLikely(room, game, myId) {
  const d = game.data;
  return `
    <div class="secret-card">
      <div style="font-size:12px;opacity:.78">คำถามรอบนี้</div>
      <div class="secret-word-big" style="font-size:20px;line-height:1.4">${escHtml(d.question)}</div>
    </div>
    <div class="card">
      <div class="row-between" style="margin-bottom:10px">
        <strong>เลือกคนที่ใช่ที่สุด!</strong>
        <span class="pill-tag">${d.votedIds.length}/${room.players.length} โหวตแล้ว</span>
      </div>
      <div class="vote-list">
        ${room.players.map((p) => {
          const sel = d.myVote === p.id;
          return `<button class="vote-btn ${sel ? 'selected' : ''}" data-ga="cast_vote" data-target="${p.id}">
            <span class="row">${renderAvatar(p.avatar, p.border, 34)} ${escHtml(p.name)} ${p.id === myId ? '(คุณ)' : ''}</span>
            <span>${sel ? '✓ โหวตแล้ว' : 'เลือก'}</span>
          </button>`;
        }).join('')}
      </div>
    </div>
  `;
}

// ==================== 10. WORD BOMB (ระเบิดส่งต่อ) ====================
function renderWordBomb(room, game, myId) {
  const d = game.data;
  const holder = getPlayer(room, d.holderId);
  const isMyBomb = d.holderId === myId;

  return `
    <div class="card" style="text-align:center">
      <span class="pill-tag bad">โจทย์: ${escHtml(d.prompt)}</span>
      <div style="margin:14px 0"><span class="bomb-pulse">💣</span></div>
      <div class="row" style="justify-content:center;margin-bottom:10px">
        ${renderAvatar(holder.avatar, holder.border, 42)}
        <strong>${isMyBomb ? 'ระเบิดอยู่ที่มือคุณ! รีบตอบ!' : `ระเบิดอยู่ที่ ${escHtml(holder.name)}`}</strong>
      </div>
      ${isMyBomb ? `
        <form id="form-wb-pass" class="row mt-12">
          <input class="chat-input" name="text" placeholder="พิมพ์คำตอบห้ามซ้ำ..." required autofocus />
          <button class="btn-danger" type="submit" style="height:42px;padding:0 18px">ส่งต่อ! 💣</button>
        </form>
      ` : `<p class="muted">ลุ้นว่า ${escHtml(holder.name)} จะส่งทันก่อนระเบิดไหม!</p>`}
    </div>
    ${d.usedAnswers?.length ? `
      <div class="card">
        <div class="set-label" style="margin-top:0">คำที่ตอบไปแล้ว (${d.usedAnswers.length})</div>
        <div class="chip-grid">
          ${d.usedAnswers.map((a) => `<span class="choice-chip">${escHtml(a.text)}</span>`).join('')}
        </div>
      </div>
    ` : ''}
  `;
}

// ==================== 11. TRUTH OR DARE (ความจริงหรือคำท้า) ====================
function renderTruthDare(room, game, myId) {
  const d = game.data;
  const target = getPlayer(room, d.targetId);
  const isTarget = d.targetId === myId;
  const lvLabel = d.level === 'chill' ? 'ชิลล์ 🌿' : d.level === 'spicy' ? 'เผ็ดร้อน 🔥' : 'ปาร์ตี้ 🎉';

  if (game.phase === 'choose') {
    return `<div class="card" style="text-align:center">
      <span class="pill-tag">ระดับ: ${lvLabel}</span>
      <div style="margin:14px 0">${renderAvatar(target.avatar, target.border, 68)}</div>
      <h2 style="margin:0 0 8px">${isTarget ? 'ตาคุณแล้ว!' : `ผู้โชคดี: ${escHtml(target.name)}`}</h2>
      ${isTarget ? `
        <p class="muted">เลือกเลย จะเอาความจริง หรือ คำท้า?</p>
        <div class="row mt-12">
          <button class="btn-primary" style="flex:1" data-ga="pick_td" data-choice="truth">💬 ความจริง</button>
          <button class="btn-danger" style="flex:1;height:50px;font-size:16px" data-ga="pick_td" data-choice="dare">🔥 คำท้า</button>
        </div>
      ` : `<p class="muted">รอ ${escHtml(target.name)} เลือกระหว่าง ความจริง หรือ คำท้า...</p>`}
    </div>`;
  }

  return `
    <div class="secret-card">
      <div style="font-size:13px;opacity:.85">${d.choice === 'dare' ? '🔥 คำท้า' : '💬 ความจริง'} สำหรับ ${escHtml(target.name)}</div>
      <div class="secret-word-big" style="font-size:20px;line-height:1.45">${escHtml(d.prompt)}</div>
    </div>
    <div class="card" style="text-align:center">
      ${isTarget
        ? `<p class="muted">ทำภารกิจ/ตอบคำถามต่อหน้าเพื่อนในวง แล้วรอเพื่อนโหวตตัดสิน (${d.votedIds.length}/${room.players.length - 1} คน)</p>`
        : `<p class="muted" style="margin-top:0">เพื่อนโหวตตัดสิน ${escHtml(target.name)} (${d.votedIds.length}/${room.players.length - 1} คน)</p>
           <div class="row mt-8">
             <button class="btn-soft" style="flex:1;height:48px;background:var(--oks);color:var(--ok)" data-ga="judge_td" data-choice="pass">✅ ผ่าน ${d.myVote === 'pass' ? '✓' : ''}</button>
             <button class="btn-soft" style="flex:1;height:48px;background:var(--bads);color:var(--bad)" data-ga="judge_td" data-choice="fail">❌ ไม่ผ่าน ${d.myVote === 'fail' ? '✓' : ''}</button>
           </div>`}
    </div>
  `;
}

// ==================== 12. FAKE ARTIST (จิตรกรตัวปลอม) ====================
function renderFakeArtist(room, game, myId) {
  const d = game.data;
  const turnP = getPlayer(room, d.turnPlayerId);
  const isMyTurn = game.phase === 'draw' && d.turnPlayerId === myId;

  let controls = '';
  if (game.phase === 'draw') {
    controls = `<div class="row-between mt-8">
      <span class="pill-tag">รอบวาดที่ ${d.drawCycle}/2</span>
      <span style="font-size:13.5px;font-weight:700;color:${isMyTurn ? 'var(--ac)' : 'var(--mu)'}">${isMyTurn ? '✏️ ตาคุณ! ลาก 1 เส้นบนกระดาน' : `รอ ${escHtml(turnP.name)} วาด...`}</span>
    </div>`;
  } else if (game.phase === 'vote') {
    controls = `<div class="mt-12">
      <div class="row-between" style="margin-bottom:8px">
        <strong>โหวตใครคือจิตรกรตัวปลอม?</strong>
        <span class="pill-tag">${d.votedIds.length}/${room.players.length} โหวตแล้ว</span>
      </div>
      <div class="vote-list">
        ${room.players.map((p) => {
          const sel = d.myVote === p.id;
          return `<button class="vote-btn ${sel ? 'selected' : ''}" data-ga="cast_vote" data-target="${p.id}" ${p.id === myId ? 'disabled' : ''}>
            <span class="row"><span style="width:12px;height:12px;border-radius:50%;background:${d.colors[p.id] || '#333'};display:inline-block"></span> ${renderAvatar(p.avatar, p.border, 30)} ${escHtml(p.name)}</span>
            <span>${sel ? '✓ เลือกแล้ว' : (p.id === myId ? 'คุณ' : 'โหวต')}</span>
          </button>`;
        }).join('')}
      </div>
    </div>`;
  } else if (game.phase === 'fake_guess') {
    controls = `<div class="mt-12" style="text-align:center">
      ${d.isFake
        ? `<p class="muted">คุณถูกจับได้! แต่ถ้าเดาโจทย์ถูกจะพลิกชนะทันที (+2):</p>
           <form id="form-fa-guess" class="row">
             <input class="chat-input" name="guess" placeholder="พิมพ์คำโจทย์ที่เพื่อนวาด..." required />
             <button class="btn-start" type="submit">เดาโจทย์!</button>
           </form>`
        : `<p class="muted">รอจิตรกรตัวปลอมเดาคำโจทย์...</p>`}
    </div>`;
  }

  return `
    <div class="secret-card" style="padding:14px">
      <div style="font-size:12px;opacity:.78">หมวด: ${escHtml(d.category)}</div>
      <div class="secret-word-big" style="font-size:22px">${d.isFake ? '🎭 คุณคือจิตรกรตัวปลอม!' : `🎨 โจทย์: ${escHtml(d.word)}`}</div>
      <div style="font-size:12px;opacity:.82">สีพู่กันของคุณ: <span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${d.colors[myId] || '#fff'};vertical-align:middle;border:1px solid #fff"></span></div>
    </div>
    <div class="card">
      <canvas id="fake-canvas" class="draw-canvas" width="600" height="450"></canvas>
      ${controls}
    </div>
  `;
}
