import {
  HEADS_UP_CATEGORIES,
  FORBIDDEN_WORDS,
  UNDERCOVER_PAIRS,
  INSIDER_WORDS,
  WEREWOLF_ROLES,
  SPYFALL_LOCATIONS,
  WAVELENGTH_SPECTRUMS,
  MOST_LIKELY_QUESTIONS,
  WORD_BOMB_PROMPTS,
  TRUTH_OR_DARE,
  FAKE_ARTIST_PROMPTS,
  pickRandom,
  shuffle
} from './words.js';

export const GAME_META = {
  cheese: { id: 'cheese', name: 'ชีสหนูอยู่ไหน', minPlayers: 4, maxPlayers: 8 },
  undercover: { id: 'undercover', name: 'Undercover', minPlayers: 4, maxPlayers: 12 },
  werewolf: { id: 'werewolf', name: 'ล่าหมาป่า', minPlayers: 4, maxPlayers: 15 },
  insider: { id: 'insider', name: 'จอมบงการ', minPlayers: 4, maxPlayers: 12 },
  headsup: { id: 'headsup', name: 'ทายคำบนหัว', minPlayers: 2, maxPlayers: 10 },
  taboo: { id: 'taboo', name: 'คำต้องห้าม', minPlayers: 2, maxPlayers: 10 },
  spyfall: { id: 'spyfall', name: 'สายลับหลงถิ่น', minPlayers: 3, maxPlayers: 12 },
  wavelength: { id: 'wavelength', name: 'คลื่นความถี่', minPlayers: 2, maxPlayers: 12 },
  mostlikely: { id: 'mostlikely', name: 'ใครกันแน่?', minPlayers: 3, maxPlayers: 15 },
  wordbomb: { id: 'wordbomb', name: 'ระเบิดส่งต่อ', minPlayers: 2, maxPlayers: 12 },
  truthdare: { id: 'truthdare', name: 'ความจริงหรือคำท้า', minPlayers: 2, maxPlayers: 15 },
  fakeartist: { id: 'fakeartist', name: 'จิตรกรตัวปลอม', minPlayers: 4, maxPlayers: 10 }
};

export function defaultSettingsFor(gameId) {
  switch (gameId) {
    case 'headsup':
      return { category: 'สัตว์', rounds: 3, timeSec: 600 };
    case 'taboo':
      return { mode: 'random', rounds: 3, timeSec: 600 };
    case 'undercover':
      return { rounds: 3, undercoverCount: 1, mrWhiteCount: 0, hintSec: 45, discussSec: 120 };
    case 'werewolf':
      return {
        rounds: 1,
        flow: 'auto',
        roleMode: 'basic',
        wolves: 1,
        customRoles: ['seer', 'bodyguard', 'witch', 'hunter'],
        revealOnDeath: true,
        deadSeeNight: true,
        ivoryTower: false,
        daySec: 180,
        voteSec: 60,
        defenseSec: 60,
        wolfSec: 60,
        otherSec: 50,
        hunterSec: 20
      };
    case 'insider':
      return { rounds: 3, questionSec: 300, discussSec: 180 };
    case 'cheese':
      return { rounds: 3, discussSec: 180 };
    case 'spyfall':
      return { rounds: 3, discussSec: 300 };
    case 'wavelength':
      return { rounds: 3 };
    case 'mostlikely':
      return { rounds: 5 };
    case 'wordbomb':
      return { rounds: 3 };
    case 'truthdare':
      return { rounds: 5, level: 'party' };
    case 'fakeartist':
      return { rounds: 3 };
    default:
      return { rounds: 3 };
  }
}

export function createGameState(room) {
  const gameId = room.gameId;
  const settings = room.settings[gameId] || defaultSettingsFor(gameId);
  const scores = {};
  for (const p of room.players) scores[p.id] = 0;

  const game = {
    id: gameId,
    round: 1,
    totalRounds: settings.rounds || 3,
    phase: 'init',
    phaseEndsAt: null,
    scores,
    settings,
    data: {},
    winnerText: '',
    log: []
  };

  initRound(room, game);
  return game;
}

export function initRound(room, game) {
  const players = room.players;
  const s = game.settings;
  game.log = [];

  if (game.id === 'headsup') {
    const catKeys = Object.keys(HEADS_UP_CATEGORIES);
    const chosenCat = s.category === 'สุ่มหมวด' ? pickRandom(catKeys) : (HEADS_UP_CATEGORIES[s.category] ? s.category : 'สัตว์');
    const customMode = s.category === 'สร้างคำเอง';

    if (customMode) {
      game.phase = 'write_words';
      game.phaseEndsAt = Date.now() + 90_000;
      const targets = {};
      for (let i = 0; i < players.length; i++) {
        targets[players[i].id] = players[(i + 1) % players.length].id;
      }
      game.data = {
        category: 'สร้างคำเอง',
        targets,
        submitted: {},
        words: {},
        guessed: {},
        guessOrder: [],
        turnIdx: 0
      };
    } else {
      const pool = shuffle(HEADS_UP_CATEGORIES[chosenCat]);
      const words = {};
      players.forEach((p, idx) => {
        words[p.id] = pool[idx % pool.length];
      });
      game.phase = 'play';
      game.phaseEndsAt = Date.now() + (s.timeSec || 600) * 1000;
      game.data = {
        category: chosenCat,
        words,
        guessed: {},
        guessOrder: [],
        turnIdx: 0,
        lastGuessResult: null
      };
    }
  } else if (game.id === 'taboo') {
    if (s.mode === 'custom') {
      game.phase = 'write_words';
      game.phaseEndsAt = Date.now() + 90_000;
      const targets = {};
      for (let i = 0; i < players.length; i++) {
        targets[players[i].id] = players[(i + 1) % players.length].id;
      }
      game.data = {
        targets,
        submitted: {},
        words: {},
        eliminated: {}, // playerId -> { by: baiterId, at }
        selfGuesses: {}
      };
    } else {
      const pool = shuffle(FORBIDDEN_WORDS);
      const words = {};
      players.forEach((p, idx) => {
        words[p.id] = pool[idx % pool.length];
      });
      game.phase = 'play';
      game.phaseEndsAt = Date.now() + (s.timeSec || 600) * 1000;
      game.data = {
        words,
        eliminated: {},
        selfGuesses: {}
      };
    }
  } else if (game.id === 'undercover') {
    const pair = pickRandom(UNDERCOVER_PAIRS);
    const flip = Math.random() < 0.5;
    const civWord = flip ? pair[0] : pair[1];
    const ucWord = flip ? pair[1] : pair[0];

    const n = players.length;
    const maxSpecial = Math.max(1, Math.floor((n - 1) / 2));
    const ucCount = Math.min(Math.max(1, s.undercoverCount || 1), maxSpecial);
    const mwCount = Math.min(s.mrWhiteCount || 0, Math.max(0, maxSpecial - ucCount));

    const order = shuffle(players.map((p) => p.id));
    const roles = {};
    const words = {};
    order.forEach((pid, idx) => {
      if (idx < ucCount) {
        roles[pid] = 'undercover';
        words[pid] = ucWord;
      } else if (idx < ucCount + mwCount) {
        roles[pid] = 'mrwhite';
        words[pid] = null;
      } else {
        roles[pid] = 'civilian';
        words[pid] = civWord;
      }
    });

    const alive = players.map((p) => p.id);
    game.phase = 'hint';
    game.phaseEndsAt = Date.now() + (s.hintSec || 45) * 1000;
    game.data = {
      civWord,
      ucWord,
      roles,
      words,
      alive,
      eliminated: [],
      turnOrder: shuffle(alive),
      turnIdx: 0,
      hints: [], // { playerId, text, subRound }
      subRound: 1,
      votes: {},
      runoff: null, // array of tied playerIds
      tieCount: 0,
      mrWhitePendingId: null,
      roundSummary: null
    };
  } else if (game.id === 'insider') {
    const word = pickRandom(INSIDER_WORDS);
    const ids = shuffle(players.map((p) => p.id));
    const modId = ids[0];
    const insiderId = ids[1];
    const roles = {};
    ids.forEach((pid) => {
      roles[pid] = pid === modId ? 'moderator' : pid === insiderId ? 'insider' : 'common';
    });

    game.phase = 'question';
    game.phaseEndsAt = Date.now() + (s.questionSec || 300) * 1000;
    game.data = {
      word,
      modId,
      insiderId,
      roles,
      qaLog: [], // { text, answer: 'yes'|'no'|'unsure', at }
      guessedBy: null,
      votes: {},
      roundSummary: null
    };
  } else if (game.id === 'werewolf') {
    const n = players.length;
    const wolfCount = Math.min(Math.max(1, s.wolves || (n >= 7 ? 2 : 1)), Math.floor((n - 1) / 2));
    const roleList = [];
    for (let i = 0; i < wolfCount; i++) roleList.push('wolf');

    if (s.roleMode === 'custom' && Array.isArray(s.customRoles) && s.customRoles.length > 0) {
      for (const r of s.customRoles) {
        if (roleList.length < n && WEREWOLF_ROLES[r]) {
          roleList.push(r);
          if (r === 'mason' && roleList.length < n) roleList.push('mason');
        }
      }
    } else {
      const defaults = ['seer', 'bodyguard', 'witch', 'hunter'];
      for (const r of defaults) {
        if (roleList.length < n) roleList.push(r);
      }
    }
    while (roleList.length < n) roleList.push('villager');

    const shuffledRoles = shuffle(roleList);
    const roles = {};
    const alive = {};
    players.forEach((p, idx) => {
      roles[p.id] = shuffledRoles[idx];
      alive[p.id] = true;
    });

    game.phase = 'role_reveal';
    game.phaseEndsAt = Date.now() + 15_000;
    game.data = {
      dayNum: 1,
      roles,
      alive,
      ready: {},
      nightActions: {
        wolfVotes: {},
        seerTarget: null,
        seerResult: null,
        guardTarget: null,
        lastGuardTarget: null,
        witchHeal: false,
        witchPoison: null,
        witchHealUsed: false,
        witchPoisonUsed: false
      },
      morningDeaths: [],
      nomineeVotes: {},
      accusedId: null,
      burnVotes: {}, // playerId -> 'burn' | 'spare'
      deadChat: [],
      roundSummary: null
    };
  } else if (game.id === 'cheese') {
    const n = players.length;
    const ids = shuffle(players.map((p) => p.id));
    const roles = {};
    roles[ids[0]] = 'thief'; // หนูตัวจี๊ด
    let idx = 1;
    if (n >= 5) {
      roles[ids[idx++]] = 'minion'; // ลูกสมุน
    }
    if (n >= 6) {
      roles[ids[idx++]] = 'beggar'; // หนูยาจก
    }
    while (idx < n) {
      roles[ids[idx++]] = 'good'; // หนูดี
    }

    const diceCount = n === 4 ? 2 : 1;
    game.phase = 'roll';
    game.phaseEndsAt = Date.now() + 45_000;
    game.data = {
      roles,
      diceCount,
      dice: {}, // playerId -> [1..6]
      peeked: {}, // playerId -> { targetId, dice }
      claims: {}, // playerId -> hour
      votes: {},
      roundSummary: null
    };
  } else if (game.id === 'spyfall') {
    const loc = pickRandom(SPYFALL_LOCATIONS);
    const spyId = pickRandom(players).id;
    const roles = {};
    const shuffledRoles = shuffle(loc.roles);
    let rIdx = 0;
    for (const p of players) {
      roles[p.id] = p.id === spyId ? 'spy' : shuffledRoles[rIdx++ % shuffledRoles.length];
    }
    game.phase = 'play';
    game.phaseEndsAt = Date.now() + (s.discussSec || 300) * 1000;
    game.data = {
      location: loc.name,
      allLocations: SPYFALL_LOCATIONS.map((x) => x.name),
      spyId,
      roles,
      votes: {},
      roundSummary: null
    };
  } else if (game.id === 'wavelength') {
    const spec = pickRandom(WAVELENGTH_SPECTRUMS);
    const psychicId = players[(game.round - 1) % players.length].id;
    const target = 8 + Math.floor(Math.random() * 85); // 8..92
    game.phase = 'clue';
    game.phaseEndsAt = null;
    game.data = {
      leftLabel: spec[0],
      rightLabel: spec[1],
      psychicId,
      target,
      clue: '',
      guesses: {}, // playerId -> 0..100
      roundSummary: null
    };
  } else if (game.id === 'mostlikely') {
    const q = pickRandom(MOST_LIKELY_QUESTIONS);
    game.phase = 'vote';
    game.phaseEndsAt = null;
    game.data = {
      question: q,
      votes: {}, // voterId -> targetId
      counts: null,
      topIds: [],
      roundSummary: null
    };
  } else if (game.id === 'wordbomb') {
    const prompt = pickRandom(WORD_BOMB_PROMPTS);
    const bombDurationMs = (20 + Math.floor(Math.random() * 22)) * 1000;
    game.phase = 'play';
    game.phaseEndsAt = Date.now() + bombDurationMs;
    game.data = {
      prompt,
      holderIdx: (game.round - 1) % players.length,
      usedAnswers: [], // { playerId, text }
      explodedOnId: null,
      roundSummary: null
    };
  } else if (game.id === 'truthdare') {
    const level = TRUTH_OR_DARE[s.level] ? s.level : 'party';
    const targetId = players[(game.round - 1) % players.length].id;
    game.phase = 'choose';
    game.phaseEndsAt = null;
    game.data = {
      level,
      targetId,
      choice: null, // 'truth' | 'dare'
      prompt: '',
      votes: {}, // voterId -> 'pass' | 'fail'
      roundSummary: null
    };
  } else if (game.id === 'fakeartist') {
    const item = pickRandom(FAKE_ARTIST_PROMPTS);
    const fakeId = pickRandom(players).id;
    const palette = ['#e5484d', '#2f86d6', '#15a370', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#1b2333'];
    const colors = {};
    players.forEach((p, i) => { colors[p.id] = palette[i % palette.length]; });
    const turnOrder = shuffle(players.map((p) => p.id));
    game.phase = 'draw';
    game.phaseEndsAt = null;
    game.data = {
      word: item.word,
      category: item.category,
      fakeId,
      colors,
      turnOrder,
      turnIdx: 0,
      drawCycle: 1, // 2 cycles total
      strokes: [], // { playerId, color, points: [[x,y], ...] }
      votes: {},
      roundSummary: null
    };
  }
}

export function sanitizeGameForPlayer(room, game, viewerId) {
  if (!game) return null;
  const base = {
    id: game.id,
    round: game.round,
    totalRounds: game.totalRounds,
    phase: game.phase,
    phaseEndsAt: game.phaseEndsAt,
    scores: game.scores,
    settings: game.settings,
    winnerText: game.winnerText,
    log: game.log.slice(-30)
  };

  const d = game.data;

  if (game.id === 'headsup') {
    const visibleWords = {};
    for (const [pid, w] of Object.entries(d.words || {})) {
      // Players cannot see their OWN word unless guessed or round_end/game_end
      if (pid === viewerId && !d.guessed[pid] && game.phase === 'play') {
        visibleWords[pid] = null;
      } else {
        visibleWords[pid] = w;
      }
    }
    base.data = {
      category: d.category,
      myTargetId: d.targets ? d.targets[viewerId] : null,
      submittedIds: Object.keys(d.submitted || {}),
      words: visibleWords,
      guessed: d.guessed,
      guessOrder: d.guessOrder,
      turnPlayerId: room.players[d.turnIdx % room.players.length]?.id,
      lastGuessResult: d.lastGuessResult
    };
  } else if (game.id === 'taboo') {
    const visibleWords = {};
    for (const [pid, w] of Object.entries(d.words || {})) {
      const revealAll = game.phase === 'round_end' || game.phase === 'game_end';
      if (pid === viewerId && !revealAll) {
        visibleWords[pid] = null;
      } else {
        visibleWords[pid] = w;
      }
    }
    base.data = {
      myTargetId: d.targets ? d.targets[viewerId] : null,
      submittedIds: Object.keys(d.submitted || {}),
      words: visibleWords,
      eliminated: d.eliminated,
      selfGuessedCount: Object.keys(d.selfGuesses || {}).length,
      selfGuesses: game.phase === 'round_end' || game.phase === 'game_end'
        ? d.selfGuesses
        : { [viewerId]: d.selfGuesses[viewerId] }
    };
  } else if (game.id === 'undercover') {
    const revealAll = game.phase === 'round_end' || game.phase === 'game_end';
    base.data = {
      myRole: d.roles[viewerId],
      myWord: d.words[viewerId],
      allRoles: revealAll ? d.roles : null,
      civWord: revealAll ? d.civWord : null,
      ucWord: revealAll ? d.ucWord : null,
      alive: d.alive,
      eliminated: d.eliminated,
      turnPlayerId: d.turnOrder[d.turnIdx] || null,
      hints: d.hints,
      subRound: d.subRound,
      votedIds: Object.keys(d.votes || {}),
      votes: game.phase === 'round_end' || game.phase === 'game_end' ? d.votes : null,
      myVote: d.votes[viewerId] || null,
      runoff: d.runoff,
      mrWhitePendingId: d.mrWhitePendingId,
      roundSummary: d.roundSummary
    };
  } else if (game.id === 'insider') {
    const myRole = d.roles[viewerId];
    const revealAll = game.phase === 'round_end' || game.phase === 'game_end';
    base.data = {
      myRole,
      modId: d.modId,
      word: (myRole === 'moderator' || myRole === 'insider' || game.phase !== 'question') ? d.word : null,
      insiderId: revealAll ? d.insiderId : (myRole === 'insider' ? d.insiderId : null),
      qaLog: d.qaLog,
      guessedBy: d.guessedBy,
      votedIds: Object.keys(d.votes || {}),
      votes: revealAll ? d.votes : null,
      myVote: d.votes[viewerId] || null,
      roundSummary: d.roundSummary
    };
  } else if (game.id === 'werewolf') {
    const myRole = d.roles[viewerId];
    const myAlive = d.alive[viewerId];
    const revealAll = game.phase === 'round_end' || game.phase === 'game_end';
    const isWolf = ['wolf', 'wolf_cub'].includes(myRole);
    const wolfIds = Object.entries(d.roles).filter(([, r]) => ['wolf', 'wolf_cub'].includes(r)).map(([pid]) => pid);
    const masonIds = Object.entries(d.roles).filter(([, r]) => r === 'mason').map(([pid]) => pid);

    const revealedRoles = {};
    for (const [pid, r] of Object.entries(d.roles)) {
      if (revealAll || pid === viewerId) {
        revealedRoles[pid] = r;
      } else if (!d.alive[pid] && game.settings.revealOnDeath) {
        revealedRoles[pid] = r;
      } else if (isWolf && wolfIds.includes(pid)) {
        revealedRoles[pid] = r;
      } else if (myRole === 'minion' && wolfIds.includes(pid)) {
        revealedRoles[pid] = r;
      } else if (myRole === 'mason' && masonIds.includes(pid)) {
        revealedRoles[pid] = r;
      }
    }

    const canSeeNight = revealAll || (!myAlive && game.settings.deadSeeNight);
    base.data = {
      dayNum: d.dayNum,
      myRole,
      myRoleInfo: WEREWOLF_ROLES[myRole],
      alive: d.alive,
      revealedRoles,
      readyIds: Object.keys(d.ready || {}),
      morningDeaths: d.morningDeaths,
      nomineeVotedIds: Object.keys(d.nomineeVotes || {}),
      myNomineeVote: d.nomineeVotes[viewerId] || null,
      accusedId: d.accusedId,
      burnVotedIds: Object.keys(d.burnVotes || {}),
      myBurnVote: d.burnVotes[viewerId] || null,
      wolfVote: isWolf ? d.nightActions.wolfVotes[viewerId] : null,
      seerResult: (myRole === 'seer' || canSeeNight) ? d.nightActions.seerResult : null,
      guardTarget: (myRole === 'bodyguard' || canSeeNight) ? d.nightActions.guardTarget : null,
      witchHealUsed: d.nightActions.witchHealUsed,
      witchPoisonUsed: d.nightActions.witchPoisonUsed,
      deadChat: (!myAlive || revealAll) ? d.deadChat : [],
      roundSummary: d.roundSummary
    };
  } else if (game.id === 'cheese') {
    const myRole = d.roles[viewerId];
    const revealAll = game.phase === 'round_end' || game.phase === 'game_end';
    const myDice = d.dice[viewerId] || null;
    const nightInfo = [];
    if (game.phase !== 'roll' && myDice) {
      for (const hr of myDice) {
        const awakeAtHr = Object.entries(d.dice)
          .filter(([, arr]) => arr.includes(hr))
          .map(([pid]) => pid);
        const thiefAwake = awakeAtHr.some((pid) => d.roles[pid] === 'thief');
        nightInfo.push({
          hour: hr,
          awakeIds: awakeAtHr,
          sawThief: thiefAwake,
          soloGoodCanPeek: myRole === 'good' && awakeAtHr.length === 1 && room.players.length >= 5
        });
      }
    }
    const thiefId = Object.entries(d.roles).find(([, r]) => r === 'thief')?.[0];
    base.data = {
      myRole,
      diceCount: d.diceCount,
      myDice,
      rolledIds: Object.keys(d.dice),
      nightInfo,
      myPeek: d.peeked[viewerId] || null,
      claims: d.claims,
      votedIds: Object.keys(d.votes || {}),
      myVote: d.votes[viewerId] || null,
      votes: revealAll ? d.votes : null,
      allRoles: revealAll ? d.roles : (myRole === 'minion' ? { [thiefId]: 'thief' } : null),
      allDice: revealAll ? d.dice : null,
      roundSummary: d.roundSummary
    };
  } else if (game.id === 'spyfall') {
    const revealAll = game.phase === 'round_end' || game.phase === 'game_end';
    const isSpy = d.spyId === viewerId;
    base.data = {
      isSpy,
      myRole: d.roles[viewerId],
      location: (!isSpy || revealAll) ? d.location : null,
      allLocations: d.allLocations,
      spyId: revealAll ? d.spyId : (isSpy ? d.spyId : null),
      votedIds: Object.keys(d.votes || {}),
      myVote: d.votes[viewerId] || null,
      roundSummary: d.roundSummary
    };
  } else if (game.id === 'wavelength') {
    const revealAll = game.phase === 'round_end' || game.phase === 'game_end';
    const isPsychic = d.psychicId === viewerId;
    base.data = {
      leftLabel: d.leftLabel,
      rightLabel: d.rightLabel,
      psychicId: d.psychicId,
      target: (isPsychic || revealAll) ? d.target : null,
      clue: d.clue,
      guessedIds: Object.keys(d.guesses || {}),
      myGuess: d.guesses[viewerId] ?? null,
      guesses: revealAll ? d.guesses : null,
      roundSummary: d.roundSummary
    };
  } else if (game.id === 'mostlikely') {
    const revealAll = game.phase === 'round_end' || game.phase === 'game_end';
    base.data = {
      question: d.question,
      votedIds: Object.keys(d.votes || {}),
      myVote: d.votes[viewerId] || null,
      counts: revealAll ? d.counts : null,
      topIds: revealAll ? d.topIds : [],
      roundSummary: d.roundSummary
    };
  } else if (game.id === 'wordbomb') {
    // Hide exact phaseEndsAt during play so bomb timer is secret!
    if (game.phase === 'play') base.phaseEndsAt = null;
    base.data = {
      prompt: d.prompt,
      holderId: room.players[d.holderIdx % room.players.length]?.id,
      usedAnswers: d.usedAnswers.slice(-15),
      explodedOnId: d.explodedOnId,
      roundSummary: d.roundSummary
    };
  } else if (game.id === 'truthdare') {
    const revealAll = game.phase === 'round_end' || game.phase === 'game_end';
    base.data = {
      level: d.level,
      targetId: d.targetId,
      choice: d.choice,
      prompt: d.prompt,
      votedIds: Object.keys(d.votes || {}),
      myVote: d.votes[viewerId] || null,
      votes: revealAll ? d.votes : null,
      roundSummary: d.roundSummary
    };
  } else if (game.id === 'fakeartist') {
    const revealAll = game.phase === 'round_end' || game.phase === 'game_end';
    const isFake = d.fakeId === viewerId;
    base.data = {
      category: d.category,
      isFake,
      word: (!isFake || revealAll) ? d.word : null,
      fakeId: revealAll ? d.fakeId : (isFake ? d.fakeId : null),
      colors: d.colors,
      turnPlayerId: d.turnOrder[d.turnIdx] || null,
      drawCycle: d.drawCycle,
      strokes: d.strokes,
      votedIds: Object.keys(d.votes || {}),
      myVote: d.votes[viewerId] || null,
      roundSummary: d.roundSummary
    };
  }

  return base;
}

export function handleGameAction(room, playerId, action, payload = {}) {
  const game = room.game;
  if (!game) return { changed: false };
  const d = game.data;

  // Common: next round / finish
  if (action === 'next_round' && playerId === room.hostId) {
    if (game.round < game.totalRounds) {
      game.round += 1;
      initRound(room, game);
      return { changed: true };
    } else {
      game.phase = 'game_end';
      const sorted = [...room.players].sort((a, b) => (game.scores[b.id] || 0) - (game.scores[a.id] || 0));
      game.winnerText = sorted[0] ? `ผู้ชนะ: ${sorted[0].name} (${game.scores[sorted[0].id] || 0} คะแนน)` : 'จบเกม';
      return { changed: true, finished: true };
    }
  }

  if (action === 'end_game' && playerId === room.hostId) {
    game.phase = 'game_end';
    const sorted = [...room.players].sort((a, b) => (game.scores[b.id] || 0) - (game.scores[a.id] || 0));
    game.winnerText = sorted[0] ? `ผู้ชนะ: ${sorted[0].name} (${game.scores[sorted[0].id] || 0} คะแนน)` : 'จบเกม';
    return { changed: true, finished: true };
  }

  // ==================== 1. HEADS UP ====================
  if (game.id === 'headsup') {
    if (action === 'submit_word' && game.phase === 'write_words') {
      const word = String(payload.word || '').trim().slice(0, 32);
      if (!word) return { changed: false };
      const targetId = d.targets[playerId];
      d.submitted[playerId] = true;
      d.words[targetId] = word;
      if (room.players.every((p) => Boolean(d.submitted[p.id]))) {
        game.phase = 'play';
        game.phaseEndsAt = Date.now() + (game.settings.timeSec || 600) * 1000;
      }
      return { changed: true };
    }
    if (action === 'guess_word' && game.phase === 'play' && !d.guessed[playerId]) {
      const guess = String(payload.guess || '').trim();
      const actual = d.words[playerId] || '';
      const player = room.players.find((p) => p.id === playerId);
      if (guess && guess.toLowerCase() === actual.toLowerCase()) {
        d.guessed[playerId] = true;
        d.guessOrder.push(playerId);
        const pts = Math.max(1, room.players.length - d.guessOrder.length + 1);
        game.scores[playerId] = (game.scores[playerId] || 0) + pts;
        d.lastGuessResult = { playerId, name: player?.name, ok: true, word: actual, pts };
        game.log.push(`🎉 ${player?.name} ทายถูก "${actual}" (+${pts} คะแนน)`);
        if (d.guessOrder.length >= room.players.length) {
          game.phase = 'round_end';
        } else {
          advanceHeadsUpTurn(room, game);
        }
      } else {
        d.lastGuessResult = { playerId, name: player?.name, ok: false, guess };
        game.log.push(`❌ ${player?.name} ทาย "${guess}" — ยังไม่ใช่!`);
        advanceHeadsUpTurn(room, game);
      }
      return { changed: true };
    }
    if (action === 'mark_correct' && game.phase === 'play') {
      const targetId = payload.targetId || playerId;
      if (!d.guessed[targetId]) {
        d.guessed[targetId] = true;
        d.guessOrder.push(targetId);
        const pts = Math.max(1, room.players.length - d.guessOrder.length + 1);
        game.scores[targetId] = (game.scores[targetId] || 0) + pts;
        const p = room.players.find((x) => x.id === targetId);
        game.log.push(`🎉 ${p?.name} ทายคำ "${d.words[targetId]}" ถูก! (+${pts} คะแนน)`);
        if (d.guessOrder.length >= room.players.length) {
          game.phase = 'round_end';
        } else {
          advanceHeadsUpTurn(room, game);
        }
      }
      return { changed: true };
    }
    if (action === 'next_turn' && game.phase === 'play') {
      advanceHeadsUpTurn(room, game);
      return { changed: true };
    }
    if (action === 'finish_round' && playerId === room.hostId && game.phase === 'play') {
      game.phase = 'round_end';
      return { changed: true };
    }
  }

  // ==================== 2. TABOO (คำต้องห้าม) ====================
  if (game.id === 'taboo') {
    if (action === 'submit_word' && game.phase === 'write_words') {
      const word = String(payload.word || '').trim().slice(0, 32);
      if (!word) return { changed: false };
      const targetId = d.targets[playerId];
      d.submitted[playerId] = true;
      d.words[targetId] = word;
      if (room.players.every((p) => Boolean(d.submitted[p.id]))) {
        game.phase = 'play';
        game.phaseEndsAt = Date.now() + (game.settings.timeSec || 600) * 1000;
      }
      return { changed: true };
    }
    if (action === 'eliminate' && game.phase === 'play') {
      const targetId = payload.targetId;
      const baiterId = payload.baiterId || playerId;
      if (!targetId || d.eliminated[targetId]) return { changed: false };
      d.eliminated[targetId] = { by: baiterId, at: Date.now() };
      const target = room.players.find((p) => p.id === targetId);
      const baiter = room.players.find((p) => p.id === baiterId);
      if (baiterId && baiterId !== targetId) {
        game.scores[baiterId] = (game.scores[baiterId] || 0) + 1;
        game.log.push(`💥 ${target?.name} พูดคำต้องห้าม! ${baiter?.name} หลอกสำเร็จ (+1)`);
      } else {
        game.log.push(`💥 ${target?.name} เผลอพูดคำต้องห้าม (ตุย!)`);
      }
      const aliveCount = room.players.filter((p) => !d.eliminated[p.id]).length;
      if (aliveCount <= 1) {
        game.phase = 'guess_self';
        game.phaseEndsAt = Date.now() + 45_000;
      }
      return { changed: true };
    }
    if (action === 'end_play_timer' && playerId === room.hostId && game.phase === 'play') {
      const alivePlayers = room.players.filter((p) => !d.eliminated[p.id]);
      if (alivePlayers.length > 1) {
        for (const p of alivePlayers) {
          game.scores[p.id] = (game.scores[p.id] || 0) + 1;
        }
        game.log.push(`⏱️ หมดเวลา! ผู้รอดชีวิต ${alivePlayers.length} คนได้รับคนละ +1 คะแนน`);
      }
      game.phase = 'guess_self';
      game.phaseEndsAt = Date.now() + 45_000;
      return { changed: true };
    }
    if (action === 'guess_self' && game.phase === 'guess_self') {
      const guess = String(payload.guess || '').trim();
      if (!d.selfGuesses[playerId]) {
        const correct = guess.toLowerCase() === (d.words[playerId] || '').toLowerCase();
        d.selfGuesses[playerId] = { guess, correct };
        if (correct) {
          game.scores[playerId] = (game.scores[playerId] || 0) + 1;
          const p = room.players.find((x) => x.id === playerId);
          game.log.push(`🎯 ${p?.name} ทายคำต้องห้ามของตัวเองถูก "${d.words[playerId]}" (+1)`);
        }
        if (room.players.every((p) => Boolean(d.selfGuesses[p.id]))) {
          game.phase = 'round_end';
        }
      }
      return { changed: true };
    }
    if (action === 'finish_guess' && playerId === room.hostId && game.phase === 'guess_self') {
      game.phase = 'round_end';
      return { changed: true };
    }
  }

  // ==================== 3. UNDERCOVER ====================
  if (game.id === 'undercover') {
    if (action === 'submit_hint' && game.phase === 'hint') {
      const currentPid = d.turnOrder[d.turnIdx];
      if (playerId !== currentPid) return { changed: false };
      const text = String(payload.text || '').trim().slice(0, 40);
      if (!text) return { changed: false };
      d.hints.push({ playerId, text, subRound: d.subRound });
      d.turnIdx += 1;
      if (d.turnIdx >= d.turnOrder.length) {
        game.phase = 'discuss';
        game.phaseEndsAt = Date.now() + (game.settings.discussSec || 120) * 1000;
      } else {
        game.phaseEndsAt = Date.now() + (game.settings.hintSec || 45) * 1000;
      }
      return { changed: true };
    }
    if (action === 'start_vote' && game.phase === 'discuss' && playerId === room.hostId) {
      game.phase = 'vote';
      game.phaseEndsAt = null;
      d.votes = {};
      return { changed: true };
    }
    if (action === 'cast_vote' && game.phase === 'vote') {
      if (!d.alive.includes(playerId)) return { changed: false };
      const targetId = payload.targetId;
      if (!d.alive.includes(targetId) || targetId === playerId) return { changed: false };
      if (d.runoff && !d.runoff.includes(targetId)) return { changed: false };
      d.votes[playerId] = targetId;

      if (Object.keys(d.votes).length >= d.alive.length) {
        resolveUndercoverVote(room, game);
      }
      return { changed: true };
    }
    if (action === 'mrwhite_guess' && game.phase === 'mrwhite_guess' && playerId === d.mrWhitePendingId) {
      const guess = String(payload.guess || '').trim();
      const ok = guess.toLowerCase() === (d.civWord || '').toLowerCase();
      if (ok) {
        game.scores[playerId] = (game.scores[playerId] || 0) + 2;
        d.roundSummary = `Mr. White ทายคำ "${d.civWord}" ถูก! Mr. White ชนะ (+2 คะแนน)`;
        game.phase = 'round_end';
      } else {
        game.log.push(`❌ Mr. White ทาย "${guess}" ผิด!`);
        d.mrWhitePendingId = null;
        checkUndercoverWinOrContinue(room, game);
      }
      return { changed: true };
    }
  }

  // ==================== 4. INSIDER (จอมบงการ) ====================
  if (game.id === 'insider') {
    if (action === 'mod_answer' && game.phase === 'question' && playerId === d.modId) {
      const text = String(payload.text || '').trim().slice(0, 80) || 'คำถามในวง';
      const answer = ['yes', 'no', 'unsure'].includes(payload.answer) ? payload.answer : 'yes';
      d.qaLog.push({ text, answer, at: Date.now() });
      return { changed: true };
    }
    if (action === 'word_guessed' && game.phase === 'question' && playerId === d.modId) {
      d.guessedBy = payload.guesserId || null;
      game.phase = 'discuss';
      game.phaseEndsAt = Date.now() + (game.settings.discussSec || 180) * 1000;
      const p = room.players.find((x) => x.id === d.guessedBy);
      game.log.push(`✅ ทายคำ "${d.word}" สำเร็จ! ${p ? `(โดย ${p.name})` : ''} เริ่มคุยหาจอมบงการ`);
      return { changed: true };
    }
    if (action === 'word_timeout' && game.phase === 'question' && playerId === d.modId) {
      d.roundSummary = `หมดเวลา! ไม่มีใครทายคำ "${d.word}" ได้ — ทุกคนได้ 0 คะแนน`;
      game.phase = 'round_end';
      return { changed: true };
    }
    if (action === 'start_vote' && game.phase === 'discuss' && (playerId === d.modId || playerId === room.hostId)) {
      game.phase = 'vote';
      game.phaseEndsAt = null;
      d.votes = {};
      return { changed: true };
    }
    if (action === 'cast_vote' && game.phase === 'vote') {
      if (playerId === d.modId) return { changed: false };
      const targetId = payload.targetId;
      if (!targetId || targetId === d.modId || targetId === playerId) return { changed: false };
      d.votes[playerId] = targetId;
      const votersCount = room.players.length - 1;
      if (Object.keys(d.votes).length >= votersCount) {
        resolveInsiderVote(room, game);
      }
      return { changed: true };
    }
  }

  // ==================== 5. WEREWOLF (ล่าหมาป่า) ====================
  if (game.id === 'werewolf') {
    if (action === 'ready_role' && game.phase === 'role_reveal') {
      d.ready[playerId] = true;
      if (Object.keys(d.ready).length >= room.players.length || playerId === room.hostId) {
        game.phase = 'night';
        game.phaseEndsAt = Date.now() + (game.settings.wolfSec || 60) * 1000;
      }
      return { changed: true };
    }
    if (action === 'night_action' && game.phase === 'night' && d.alive[playerId]) {
      const role = d.roles[playerId];
      const targetId = payload.targetId;
      if (['wolf', 'wolf_cub'].includes(role) && targetId && d.alive[targetId]) {
        d.nightActions.wolfVotes[playerId] = targetId;
      } else if (role === 'seer' && targetId && d.alive[targetId]) {
        d.nightActions.seerTarget = targetId;
        const tr = d.roles[targetId];
        const isWolfLike = ['wolf', 'wolf_cub', 'lycan'].includes(tr);
        d.nightActions.seerResult = { targetId, isWolf: isWolfLike };
      } else if (role === 'bodyguard' && targetId && d.alive[targetId]) {
        if (targetId === d.nightActions.lastGuardTarget) return { changed: false };
        d.nightActions.guardTarget = targetId;
      } else if (role === 'witch') {
        if (payload.heal && !d.nightActions.witchHealUsed) {
          d.nightActions.witchHeal = true;
          d.nightActions.witchHealUsed = true;
        }
        if (payload.poisonId && !d.nightActions.witchPoisonUsed && d.alive[payload.poisonId]) {
          d.nightActions.witchPoison = payload.poisonId;
          d.nightActions.witchPoisonUsed = true;
        }
      }
      return { changed: true };
    }
    if (action === 'resolve_night' && game.phase === 'night' && playerId === room.hostId) {
      resolveWerewolfNight(room, game);
      return { changed: true };
    }
    if (action === 'start_nomination' && game.phase === 'day_talk' && playerId === room.hostId) {
      game.phase = 'nomination';
      game.phaseEndsAt = Date.now() + (game.settings.voteSec || 60) * 1000;
      d.nomineeVotes = {};
      return { changed: true };
    }
    if (action === 'nominate' && game.phase === 'nomination' && d.alive[playerId]) {
      const targetId = payload.targetId;
      if (targetId && d.alive[targetId]) {
        d.nomineeVotes[playerId] = targetId;
        const aliveIds = Object.keys(d.alive).filter((id) => d.alive[id]);
        if (Object.keys(d.nomineeVotes).length >= aliveIds.length) {
          resolveWerewolfNomination(room, game);
        }
      }
      return { changed: true };
    }
    if (action === 'start_burn_vote' && game.phase === 'defense' && playerId === room.hostId) {
      game.phase = 'burn_vote';
      game.phaseEndsAt = Date.now() + (game.settings.voteSec || 60) * 1000;
      d.burnVotes = {};
      return { changed: true };
    }
    if (action === 'burn_vote' && game.phase === 'burn_vote' && d.alive[playerId]) {
      d.burnVotes[playerId] = payload.choice === 'burn' ? 'burn' : 'spare';
      const aliveIds = Object.keys(d.alive).filter((id) => d.alive[id]);
      if (Object.keys(d.burnVotes).length >= aliveIds.length) {
        resolveWerewolfBurn(room, game);
      }
      return { changed: true };
    }
    if (action === 'dead_chat' && !d.alive[playerId]) {
      const text = String(payload.text || '').trim().slice(0, 140);
      if (text) {
        const p = room.players.find((x) => x.id === playerId);
        d.deadChat.push({ name: p?.name || 'วิญญาณ', text, at: Date.now() });
        return { changed: true };
      }
    }
  }

  // ==================== 6. CHEESE (ชีสหนูอยู่ไหน) ====================
  if (game.id === 'cheese') {
    if (action === 'roll_dice' && game.phase === 'roll') {
      if (!d.dice[playerId]) {
        const rolled = [];
        for (let i = 0; i < d.diceCount; i++) {
          rolled.push(1 + Math.floor(Math.random() * 6));
        }
        d.dice[playerId] = [...new Set(rolled)].sort((a, b) => a - b);
        if (Object.keys(d.dice).length >= room.players.length) {
          game.phase = 'night_wake';
          game.phaseEndsAt = Date.now() + 25_000;
        }
        return { changed: true };
      }
    }
    if (action === 'peek_dice' && game.phase === 'night_wake') {
      const targetId = payload.targetId;
      if (targetId && targetId !== playerId && d.dice[targetId] && !d.peeked[playerId]) {
        d.peeked[playerId] = { targetId, dice: d.dice[targetId] };
        return { changed: true };
      }
    }
    if (action === 'start_day' && game.phase === 'night_wake' && playerId === room.hostId) {
      game.phase = 'day_discuss';
      game.phaseEndsAt = Date.now() + (game.settings.discussSec || 180) * 1000;
      return { changed: true };
    }
    if (action === 'claim_hour' && game.phase === 'day_discuss') {
      const hr = Number(payload.hour);
      if (hr >= 1 && hr <= 6) {
        d.claims[playerId] = hr;
        return { changed: true };
      }
    }
    if (action === 'start_vote' && game.phase === 'day_discuss' && playerId === room.hostId) {
      game.phase = 'vote';
      game.phaseEndsAt = null;
      d.votes = {};
      return { changed: true };
    }
    if (action === 'cast_vote' && game.phase === 'vote') {
      const targetId = payload.targetId;
      if (targetId && targetId !== playerId) {
        d.votes[playerId] = targetId;
        if (Object.keys(d.votes).length >= room.players.length) {
          resolveCheeseVote(room, game);
        }
        return { changed: true };
      }
    }
  }

  // ==================== 7. SPYFALL (สายลับหลงถิ่น) ====================
  if (game.id === 'spyfall') {
    if (action === 'spy_guess' && (game.phase === 'play' || game.phase === 'vote') && playerId === d.spyId) {
      const guess = String(payload.location || '').trim();
      const spy = room.players.find((p) => p.id === d.spyId);
      if (guess === d.location) {
        game.scores[d.spyId] = (game.scores[d.spyId] || 0) + 2;
        d.roundSummary = `🕵️ สายลับ (${spy?.name}) เดาสถานที่ "${d.location}" ถูก! สายลับชนะ (+2 คะแนน)`;
      } else {
        for (const p of room.players) {
          if (p.id !== d.spyId) game.scores[p.id] = (game.scores[p.id] || 0) + 1;
        }
        d.roundSummary = `❌ สายลับ (${spy?.name}) เดา "${guess}" ผิด! สถานที่จริงคือ "${d.location}" ชาวบ้านชนะ (+1 คะแนน)`;
      }
      game.phase = 'round_end';
      game.phaseEndsAt = null;
      return { changed: true };
    }
    if (action === 'start_vote' && game.phase === 'play' && playerId === room.hostId) {
      game.phase = 'vote';
      game.phaseEndsAt = null;
      d.votes = {};
      return { changed: true };
    }
    if (action === 'cast_vote' && game.phase === 'vote') {
      const targetId = payload.targetId;
      if (targetId && targetId !== playerId) {
        d.votes[playerId] = targetId;
        if (room.players.every((p) => Boolean(d.votes[p.id]))) {
          const counts = {};
          for (const t of Object.values(d.votes)) counts[t] = (counts[t] || 0) + 1;
          const maxV = Math.max(0, ...Object.values(counts));
          const top = Object.keys(counts).filter((id) => counts[id] === maxV);
          const spy = room.players.find((p) => p.id === d.spyId);
          if (top.length === 1 && top[0] === d.spyId) {
            for (const p of room.players) {
              if (p.id !== d.spyId) game.scores[p.id] = (game.scores[p.id] || 0) + 2;
            }
            d.roundSummary = `🎯 จับสายลับ (${spy?.name}) สำเร็จ! สถานที่คือ "${d.location}" ชาวบ้านทุกคน +2 คะแนน`;
          } else {
            game.scores[d.spyId] = (game.scores[d.spyId] || 0) + 2;
            d.roundSummary = `🕵️ จับผิดตัว! สายลับคือ ${spy?.name} (สถานที่ "${d.location}") สายลับชนะ +2 คะแนน`;
          }
          game.phase = 'round_end';
        }
        return { changed: true };
      }
    }
  }

  // ==================== 8. WAVELENGTH (คลื่นความถี่) ====================
  if (game.id === 'wavelength') {
    if (action === 'submit_clue' && game.phase === 'clue' && playerId === d.psychicId) {
      const clue = String(payload.clue || '').trim().slice(0, 50);
      if (!clue) return { changed: false };
      d.clue = clue;
      game.phase = 'guess';
      return { changed: true };
    }
    if (action === 'submit_guess' && game.phase === 'guess' && playerId !== d.psychicId) {
      const val = Math.max(0, Math.min(100, Math.round(Number(payload.value))));
      if (Number.isNaN(val)) return { changed: false };
      d.guesses[playerId] = val;
      const guessers = room.players.filter((p) => p.id !== d.psychicId);
      if (guessers.every((p) => d.guesses[p.id] !== undefined)) {
        let totalDist = 0;
        for (const p of guessers) {
          const dist = Math.abs(d.guesses[p.id] - d.target);
          totalDist += dist;
          const pts = dist <= 5 ? 4 : dist <= 12 ? 3 : dist <= 20 ? 2 : dist <= 30 ? 1 : 0;
          game.scores[p.id] = (game.scores[p.id] || 0) + pts;
        }
        const avgDist = guessers.length ? totalDist / guessers.length : 100;
        if (avgDist <= 18) game.scores[d.psychicId] = (game.scores[d.psychicId] || 0) + 2;
        else if (avgDist <= 28) game.scores[d.psychicId] = (game.scores[d.psychicId] || 0) + 1;
        d.roundSummary = `เป้าลับอยู่ที่ ${d.target}% (คำใบ้: "${d.clue}")`;
        game.phase = 'round_end';
      }
      return { changed: true };
    }
  }

  // ==================== 9. MOST LIKELY TO (ใครกันแน่?) ====================
  if (game.id === 'mostlikely') {
    if (action === 'cast_vote' && game.phase === 'vote') {
      const targetId = payload.targetId;
      if (targetId && room.players.some((p) => p.id === targetId)) {
        d.votes[playerId] = targetId;
        if (room.players.every((p) => Boolean(d.votes[p.id]))) {
          const counts = {};
          for (const t of Object.values(d.votes)) counts[t] = (counts[t] || 0) + 1;
          const maxV = Math.max(0, ...Object.values(counts));
          const topIds = Object.keys(counts).filter((id) => counts[id] === maxV);
          d.counts = counts;
          d.topIds = topIds;
          for (const [vid, tid] of Object.entries(d.votes)) {
            if (topIds.includes(tid)) game.scores[vid] = (game.scores[vid] || 0) + 1;
          }
          const names = topIds.map((id) => room.players.find((p) => p.id === id)?.name).join(', ');
          d.roundSummary = `👑 เสียงส่วนใหญ่โหวตให้ ${names} (${maxV} โหวต) — คนโหวตตรงใจหมู่ +1 คะแนน!`;
          game.phase = 'round_end';
        }
        return { changed: true };
      }
    }
  }

  // ==================== 10. WORD BOMB (ระเบิดส่งต่อ) ====================
  if (game.id === 'wordbomb') {
    if (action === 'pass_bomb' && game.phase === 'play') {
      const holder = room.players[d.holderIdx % room.players.length];
      if (!holder || holder.id !== playerId) return { changed: false };
      const text = String(payload.text || '').trim().slice(0, 40);
      if (!text) return { changed: false };
      if (d.usedAnswers.some((a) => a.text.toLowerCase() === text.toLowerCase())) {
        return { changed: false };
      }
      d.usedAnswers.push({ playerId, text });
      game.log.push(`💣 ${holder.name}: "${text}" -> ส่งต่อ!`);
      d.holderIdx = (d.holderIdx + 1) % room.players.length;
      return { changed: true };
    }
  }

  // ==================== 11. TRUTH OR DARE (ความจริงหรือคำท้า) ====================
  if (game.id === 'truthdare') {
    if (action === 'pick_td' && game.phase === 'choose' && playerId === d.targetId) {
      const choice = payload.choice === 'dare' ? 'dare' : 'truth';
      const pool = TRUTH_OR_DARE[d.level]?.[choice] || TRUTH_OR_DARE.party[choice];
      d.choice = choice;
      d.prompt = pickRandom(pool);
      d.votes = {};
      game.phase = 'perform';
      return { changed: true };
    }
    if (action === 'judge_td' && game.phase === 'perform' && playerId !== d.targetId) {
      d.votes[playerId] = payload.choice === 'pass' ? 'pass' : 'fail';
      const judges = room.players.filter((p) => p.id !== d.targetId);
      if (judges.every((p) => Boolean(d.votes[p.id]))) {
        const passCnt = Object.values(d.votes).filter((v) => v === 'pass').length;
        const failCnt = Object.values(d.votes).filter((v) => v === 'fail').length;
        const target = room.players.find((p) => p.id === d.targetId);
        if (passCnt >= failCnt) {
          game.scores[d.targetId] = (game.scores[d.targetId] || 0) + 1;
          d.roundSummary = `✅ ${target?.name} ทำภารกิจสำเร็จ! (${passCnt}:${failCnt}) รับ +1 คะแนน`;
        } else {
          d.roundSummary = `❌ ${target?.name} ไม่ผ่านมติวง (${passCnt}:${failCnt}) — โดนลงโทษ!`;
        }
        game.phase = 'round_end';
      }
      return { changed: true };
    }
  }

  // ==================== 12. FAKE ARTIST (จิตรกรตัวปลอม) ====================
  if (game.id === 'fakeartist') {
    if (action === 'submit_stroke' && game.phase === 'draw') {
      const currId = d.turnOrder[d.turnIdx];
      if (playerId !== currId) return { changed: false };
      const rawPts = Array.isArray(payload.points) ? payload.points : [];
      const points = rawPts.slice(0, 80).map((pt) => [
        Math.max(0, Math.min(1, Number(pt[0]) || 0)),
        Math.max(0, Math.min(1, Number(pt[1]) || 0))
      ]);
      if (points.length < 2) return { changed: false };
      d.strokes.push({ playerId, color: d.colors[playerId] || '#1b2333', points });
      d.turnIdx += 1;
      if (d.turnIdx >= d.turnOrder.length) {
        if (d.drawCycle < 2) {
          d.drawCycle += 1;
          d.turnIdx = 0;
        } else {
          game.phase = 'vote';
          d.votes = {};
        }
      }
      return { changed: true };
    }
    if (action === 'cast_vote' && game.phase === 'vote') {
      const targetId = payload.targetId;
      if (targetId && targetId !== playerId) {
        d.votes[playerId] = targetId;
        if (room.players.every((p) => Boolean(d.votes[p.id]))) {
          const counts = {};
          for (const t of Object.values(d.votes)) counts[t] = (counts[t] || 0) + 1;
          const maxV = Math.max(0, ...Object.values(counts));
          const top = Object.keys(counts).filter((id) => counts[id] === maxV);
          const fake = room.players.find((p) => p.id === d.fakeId);
          if (top.length === 1 && top[0] === d.fakeId) {
            game.phase = 'fake_guess';
            game.log.push(`🎨 จับตัวจิตรกรตัวปลอม (${fake?.name}) ได้! แต่ยังมีโอกาสเดาคำโจทย์`);
          } else {
            game.scores[d.fakeId] = (game.scores[d.fakeId] || 0) + 2;
            d.roundSummary = `🎭 จับผิดตัว! จิตรกรตัวปลอมคือ ${fake?.name} (โจทย์: "${d.word}") ตัวปลอมชนะ +2 คะแนน`;
            game.phase = 'round_end';
          }
        }
        return { changed: true };
      }
    }
    if (action === 'fake_guess' && game.phase === 'fake_guess' && playerId === d.fakeId) {
      const guess = String(payload.guess || '').trim();
      const fake = room.players.find((p) => p.id === d.fakeId);
      if (guess.toLowerCase() === d.word.toLowerCase()) {
        game.scores[d.fakeId] = (game.scores[d.fakeId] || 0) + 2;
        d.roundSummary = `🤯 ${fake?.name} เดาโจทย์ "${d.word}" ถูก! จิตรกรตัวปลอมพลิกชนะ +2 คะแนน`;
      } else {
        for (const p of room.players) {
          if (p.id !== d.fakeId) game.scores[p.id] = (game.scores[p.id] || 0) + 1;
        }
        d.roundSummary = `🎨 ${fake?.name} เดา "${guess}" ผิด! โจทย์จริงคือ "${d.word}" จิตรกรตัวจริงชนะ (+1 คะแนน)`;
      }
      game.phase = 'round_end';
      return { changed: true };
    }
  }

  return { changed: false };
}

function advanceHeadsUpTurn(room, game) {
  const d = game.data;
  for (let i = 1; i <= room.players.length; i++) {
    const nextIdx = (d.turnIdx + i) % room.players.length;
    if (!d.guessed[room.players[nextIdx].id]) {
      d.turnIdx = nextIdx;
      return;
    }
  }
}

function resolveUndercoverVote(room, game) {
  const d = game.data;
  const counts = {};
  for (const target of Object.values(d.votes)) {
    counts[target] = (counts[target] || 0) + 1;
  }
  const maxVotes = Math.max(0, ...Object.values(counts));
  const top = Object.keys(counts).filter((id) => counts[id] === maxVotes);

  if (top.length > 1) {
    d.tieCount += 1;
    if (d.tieCount >= 2) {
      // 2nd tie -> Undercover wins
      for (const [pid, r] of Object.entries(d.roles)) {
        if (r === 'undercover') game.scores[pid] = (game.scores[pid] || 0) + 1;
      }
      d.roundSummary = 'โหวตเสมอ 2 ครั้งติด! ฝ่าย Undercover ชนะรอบนี้ (+1 คะแนน)';
      game.phase = 'round_end';
      return;
    }
    d.runoff = top;
    d.turnOrder = [...top];
    d.turnIdx = 0;
    d.subRound += 1;
    d.votes = {};
    game.phase = 'hint';
    game.phaseEndsAt = Date.now() + (game.settings.hintSec || 45) * 1000;
    game.log.push('⚖️ คะแนนโหวตเสมอ! ผู้ที่คะแนนเท่ากันขึ้นแท่นใบ้เพิ่มแล้วโหวตใหม่');
    return;
  }

  const outId = top[0];
  d.alive = d.alive.filter((id) => id !== outId);
  d.eliminated.push(outId);
  d.runoff = null;
  d.tieCount = 0;
  const outPlayer = room.players.find((p) => p.id === outId);
  const outRole = d.roles[outId];
  game.log.push(`🗳️ ${outPlayer?.name} ถูกโหวตออก (${outRole === 'civilian' ? 'คนธรรมดา' : outRole === 'undercover' ? 'Undercover' : 'Mr. White'})`);

  if (outRole === 'mrwhite') {
    d.mrWhitePendingId = outId;
    game.phase = 'mrwhite_guess';
    game.phaseEndsAt = Date.now() + 30_000;
    return;
  }

  checkUndercoverWinOrContinue(room, game);
}

function checkUndercoverWinOrContinue(room, game) {
  const d = game.data;
  const aliveCivs = d.alive.filter((id) => d.roles[id] === 'civilian');
  const aliveSpies = d.alive.filter((id) => d.roles[id] !== 'civilian');

  if (aliveSpies.length === 0) {
    for (const [pid, r] of Object.entries(d.roles)) {
      if (r === 'civilian') game.scores[pid] = (game.scores[pid] || 0) + 1;
    }
    d.roundSummary = `ฝ่ายคนธรรมดาชนะ! คำคือ "${d.civWord}" (Undercover: "${d.ucWord}")`;
    game.phase = 'round_end';
  } else if (aliveSpies.length >= aliveCivs.length) {
    for (const [pid, r] of Object.entries(d.roles)) {
      if (r === 'undercover') game.scores[pid] = (game.scores[pid] || 0) + 1;
      if (r === 'mrwhite' && d.alive.includes(pid)) game.scores[pid] = (game.scores[pid] || 0) + 2;
    }
    d.roundSummary = `ฝ่ายสายลับชนะ! คำคนธรรมดาคือ "${d.civWord}" (Undercover: "${d.ucWord}")`;
    game.phase = 'round_end';
  } else {
    d.subRound += 1;
    d.turnOrder = shuffle(d.alive);
    d.turnIdx = 0;
    d.votes = {};
    game.phase = 'hint';
    game.phaseEndsAt = Date.now() + (game.settings.hintSec || 45) * 1000;
  }
}

function resolveInsiderVote(room, game) {
  const d = game.data;
  const counts = {};
  for (const target of Object.values(d.votes)) {
    counts[target] = (counts[target] || 0) + 1;
  }
  const insiderVotes = counts[d.insiderId] || 0;
  const maxVotes = Math.max(0, ...Object.values(counts));
  const topIds = Object.keys(counts).filter((id) => counts[id] === maxVotes);
  const insiderPlayer = room.players.find((p) => p.id === d.insiderId);

  if (topIds.length === 1 && topIds[0] === d.insiderId) {
    // Majority caught Insider -> Commons +2
    for (const p of room.players) {
      if (d.roles[p.id] === 'common') game.scores[p.id] = (game.scores[p.id] || 0) + 2;
    }
    d.roundSummary = `จับจอมบงการ (${insiderPlayer?.name}) ได้ด้วยเสียงข้างมาก! ชาวบ้านทุกคน +2 คะแนน`;
  } else if (insiderVotes > 0) {
    // Minority or tie -> catchers +1, Insider +1
    for (const [voterId, targetId] of Object.entries(d.votes)) {
      if (targetId === d.insiderId) game.scores[voterId] = (game.scores[voterId] || 0) + 1;
    }
    game.scores[d.insiderId] = (game.scores[d.insiderId] || 0) + 1;
    d.roundSummary = `เสียงข้างน้อย/เสมอ! คนที่จับ ${insiderPlayer?.name} ได้ +1 และจอมบงการ +1 คะแนน`;
  } else {
    // Nobody caught Insider -> Insider +2
    game.scores[d.insiderId] = (game.scores[d.insiderId] || 0) + 2;
    d.roundSummary = `ไม่มีใครจับจอมบงการ (${insiderPlayer?.name}) ได้! จอมบงการ +2 คะแนน`;
  }
  game.phase = 'round_end';
}

function resolveWerewolfNight(room, game) {
  const d = game.data;
  const na = d.nightActions;
  const deaths = [];

  // Wolf target
  const wCounts = {};
  for (const t of Object.values(na.wolfVotes)) {
    wCounts[t] = (wCounts[t] || 0) + 1;
  }
  const wolfTarget = Object.keys(wCounts).sort((a, b) => wCounts[b] - wCounts[a])[0] || null;

  const isIvoryNight1 = d.dayNum === 1 && game.settings.ivoryTower;
  if (wolfTarget && wolfTarget !== na.guardTarget && !na.witchHeal && !isIvoryNight1) {
    deaths.push(wolfTarget);
  }
  if (na.witchPoison && !deaths.includes(na.witchPoison)) {
    deaths.push(na.witchPoison);
  }

  for (const pid of deaths) {
    d.alive[pid] = false;
  }
  d.morningDeaths = deaths;
  na.lastGuardTarget = na.guardTarget;
  na.wolfVotes = {};
  na.guardTarget = null;
  na.witchHeal = false;
  na.witchPoison = null;

  if (deaths.length === 0) {
    game.log.push(`🌅 เช้าวันที่ ${d.dayNum}: เมื่อคืนสงบสุข ไม่มีใครเสียชีวิต`);
  } else {
    const names = deaths.map((id) => room.players.find((p) => p.id === id)?.name).join(', ');
    game.log.push(`🌅 เช้าวันที่ ${d.dayNum}: พบผู้เสียชีวิต ${names}`);
  }

  if (checkWerewolfWin(room, game)) return;

  game.phase = 'day_talk';
  game.phaseEndsAt = Date.now() + (game.settings.daySec || 180) * 1000;
}

function resolveWerewolfNomination(room, game) {
  const d = game.data;
  const counts = {};
  for (const t of Object.values(d.nomineeVotes)) {
    counts[t] = (counts[t] || 0) + 1;
  }
  const accusedId = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
  d.accusedId = accusedId;
  const p = room.players.find((x) => x.id === accusedId);
  game.log.push(`⚖️ ${p?.name} ถูกเสนอชื่อขึ้นแท่นแก้ต่าง!`);
  game.phase = 'defense';
  game.phaseEndsAt = Date.now() + (game.settings.defenseSec || 60) * 1000;
}

function resolveWerewolfBurn(room, game) {
  const d = game.data;
  let burn = 0;
  let spare = 0;
  for (const c of Object.values(d.burnVotes)) {
    if (c === 'burn') burn++;
    else spare++;
  }
  const accused = room.players.find((x) => x.id === d.accusedId);

  if (burn > spare && d.accusedId) {
    if (d.roles[d.accusedId] === 'tanner') {
      game.scores[d.accusedId] = (game.scores[d.accusedId] || 0) + 2;
      d.roundSummary = `🤡 ยาจก (${accused?.name}) ถูกโหวตเผา! ยาจกชนะเดี่ยวทันที!`;
      game.phase = 'round_end';
      return;
    }
    d.alive[d.accusedId] = false;
    game.log.push(`🔥 มติ ${burn}:${spare} — ${accused?.name} ถูกเผา!`);
    if (checkWerewolfWin(room, game)) return;
  } else {
    game.log.push(`🕊️ มติ ${burn}:${spare} — ${accused?.name} รอดจากการถูกเผา`);
  }

  d.dayNum += 1;
  d.accusedId = null;
  game.phase = 'night';
  game.phaseEndsAt = Date.now() + (game.settings.wolfSec || 60) * 1000;
}

function checkWerewolfWin(room, game) {
  const d = game.data;
  const aliveIds = Object.keys(d.alive).filter((id) => d.alive[id]);
  const wolvesAlive = aliveIds.filter((id) => ['wolf', 'wolf_cub'].includes(d.roles[id]));
  const othersAlive = aliveIds.filter((id) => !['wolf', 'wolf_cub'].includes(d.roles[id]));

  if (wolvesAlive.length === 0) {
    for (const [pid, r] of Object.entries(d.roles)) {
      if (WEREWOLF_ROLES[r]?.team === 'villager') game.scores[pid] = (game.scores[pid] || 0) + 1;
    }
    d.roundSummary = '🏡 ฝ่ายชาวบ้านชนะ! กำจัดหมาป่าได้ทั้งหมด';
    game.phase = 'round_end';
    return true;
  }
  if (wolvesAlive.length >= othersAlive.length) {
    for (const [pid, r] of Object.entries(d.roles)) {
      if (WEREWOLF_ROLES[r]?.team === 'wolf') game.scores[pid] = (game.scores[pid] || 0) + 1;
    }
    d.roundSummary = '🐺 ฝ่ายหมาป่าชนะ! ยึดหมู่บ้านได้สำเร็จ';
    game.phase = 'round_end';
    return true;
  }
  return false;
}

function resolveCheeseVote(room, game) {
  const d = game.data;
  const counts = {};
  for (const t of Object.values(d.votes)) {
    counts[t] = (counts[t] || 0) + 1;
  }
  const maxVotes = Math.max(0, ...Object.values(counts));
  const topIds = Object.keys(counts).filter((id) => counts[id] === maxVotes);
  const thiefId = Object.entries(d.roles).find(([, r]) => r === 'thief')?.[0];
  const beggarId = Object.entries(d.roles).find(([, r]) => r === 'beggar')?.[0];
  const thiefName = room.players.find((p) => p.id === thiefId)?.name;

  if (topIds.length === 1 && beggarId && topIds[0] === beggarId) {
    game.scores[beggarId] = (game.scores[beggarId] || 0) + 2;
    const bn = room.players.find((p) => p.id === beggarId)?.name;
    d.roundSummary = `🐭 หนูยาจก (${bn}) โดนโหวตมากที่สุด! หนูยาจกชนะเดี่ยว (+2)`;
  } else if (topIds.length === 1 && topIds[0] === thiefId) {
    for (const [pid, r] of Object.entries(d.roles)) {
      if (r === 'good') game.scores[pid] = (game.scores[pid] || 0) + 1;
    }
    d.roundSummary = `🧀 จับหนูตัวจี๊ด (${thiefName}) ได้! ฝ่ายหนูดีชนะ (+1 คะแนน)`;
  } else {
    for (const [pid, r] of Object.entries(d.roles)) {
      if (r === 'thief' || r === 'minion') game.scores[pid] = (game.scores[pid] || 0) + 1;
    }
    d.roundSummary = `😈 ${topIds.length > 1 ? 'โหวตเสมอ!' : 'จับผิดตัว!'} หนูตัวจี๊ด (${thiefName}) หนีรอด ฝ่ายขโมยชีสชนะ (+1 คะแนน)`;
  }
  game.phase = 'round_end';
}

// ==================== PHASE TIMEOUT CHECK ====================
export function checkPhaseTimeout(room) {
  const game = room.game;
  if (!game || !game.phaseEndsAt) return false;
  if (Date.now() < game.phaseEndsAt) return false;

  if (game.id === 'taboo' && game.phase === 'guess_self') {
    game.phase = 'round_end';
    game.phaseEndsAt = null;
    return true;
  }
  if (game.id === 'wordbomb' && game.phase === 'play') {
    const holder = room.players[game.data.holderIdx % room.players.length];
    game.data.explodedOnId = holder?.id || null;
    for (const p of room.players) {
      if (p.id !== holder?.id) game.scores[p.id] = (game.scores[p.id] || 0) + 1;
    }
    game.data.roundSummary = `💥 ตูมมม!! ระเบิดคามือ ${holder?.name || 'ผู้เล่น'} — คนที่รอดได้คนละ +1 คะแนน!`;
    game.phase = 'round_end';
    game.phaseEndsAt = null;
    return true;
  }
  return false;
}

// ==================== SMART BOT AUTOMATION ====================
export function runBotStep(room) {
  const game = room.game;
  if (!game) return false;
  const bots = room.players.filter((p) => p.isBot);
  if (bots.length === 0) return false;
  const d = game.data;
  let changed = false;

  if (game.id === 'headsup') {
    if (game.phase === 'write_words') {
      const pool = Object.values(HEADS_UP_CATEGORIES).flat();
      for (const b of bots) {
        if (!d.submitted[b.id]) {
          handleGameAction(room, b.id, 'submit_word', { word: pickRandom(pool) });
          changed = true;
        }
      }
    } else if (game.phase === 'play') {
      const currId = d.turnOrder ? d.turnOrder[d.turnIdx] : room.players[d.turnIdx % room.players.length]?.id;
      const bot = bots.find((b) => b.id === currId);
      if (bot) {
        if (Math.random() < 0.28 && d.words[bot.id]) {
          handleGameAction(room, bot.id, 'guess_word', { guess: d.words[bot.id] });
        } else {
          handleGameAction(room, bot.id, 'next_turn', {});
        }
        changed = true;
      }
    }
  } else if (game.id === 'taboo' && game.phase === 'write_words') {
    for (const b of bots) {
      if (!d.submitted[b.id]) {
        handleGameAction(room, b.id, 'submit_word', { word: pickRandom(FORBIDDEN_WORDS) });
        changed = true;
      }
    }
  } else if (game.id === 'taboo' && game.phase === 'guess_self') {
    for (const b of bots) {
      if (!d.selfGuesses[b.id]) {
        const guess = Math.random() < 0.3 ? d.words[b.id] : pickRandom(FORBIDDEN_WORDS);
        handleGameAction(room, b.id, 'guess_self', { guess });
        changed = true;
      }
    }
  } else if (game.id === 'undercover') {
    if (game.phase === 'hint') {
      const currId = d.turnOrder[d.turnIdx];
      const bot = bots.find((b) => b.id === currId);
      if (bot) {
        const genericHints = ['ใช้บ่อย', 'สีสวย', 'มีกลิ่น', 'หาซื้อง่าย', 'อยู่ใกล้ตัว', 'ชอบมาก', 'เย็นๆ', 'อร่อย', 'นุ่มๆ', 'เห็นทุกวัน'];
        handleGameAction(room, bot.id, 'submit_hint', { text: pickRandom(genericHints) });
        changed = true;
      }
    } else if (game.phase === 'vote') {
      for (const b of bots) {
        if (d.alive.includes(b.id) && !d.votes[b.id]) {
          const candidates = (d.runoff || d.alive).filter((id) => id !== b.id);
          if (candidates.length > 0) {
            handleGameAction(room, b.id, 'cast_vote', { targetId: pickRandom(candidates) });
            changed = true;
          }
        }
      }
    } else if (game.phase === 'mrwhite_guess') {
      const bot = bots.find((b) => b.id === d.mrWhitePendingId);
      if (bot) {
        handleGameAction(room, bot.id, 'mrwhite_guess', { guess: 'ไม่รู้สิ' });
        changed = true;
      }
    }
  } else if (game.id === 'insider' && game.phase === 'vote') {
    for (const b of bots) {
      if (b.id !== d.modId && !d.votes[b.id]) {
        const candidates = room.players.map((p) => p.id).filter((id) => id !== d.modId && id !== b.id);
        if (candidates.length > 0) {
          handleGameAction(room, b.id, 'cast_vote', { targetId: pickRandom(candidates) });
          changed = true;
        }
      }
    }
  } else if (game.id === 'werewolf') {
    if (game.phase === 'role_reveal') {
      for (const b of bots) {
        if (!d.ready[b.id]) {
          handleGameAction(room, b.id, 'ready_role', {});
          changed = true;
          if (game.phase !== 'role_reveal') break;
        }
      }
    } else if (game.phase === 'night') {
      const aliveIds = Object.keys(d.alive).filter((id) => d.alive[id]);
      for (const b of bots) {
        if (!d.alive[b.id]) continue;
        const r = d.roles[b.id];
        if (['wolf', 'wolf_cub'].includes(r) && !d.nightActions.wolfVotes[b.id]) {
          const targets = aliveIds.filter((id) => !['wolf', 'wolf_cub'].includes(d.roles[id]));
          if (targets.length) {
            handleGameAction(room, b.id, 'night_action', { targetId: pickRandom(targets) });
            changed = true;
          }
        } else if (r === 'bodyguard' && !d.nightActions.guardTarget) {
          handleGameAction(room, b.id, 'night_action', { targetId: pickRandom(aliveIds) });
          changed = true;
        }
      }
    } else if (game.phase === 'nomination') {
      const aliveIds = Object.keys(d.alive).filter((id) => d.alive[id]);
      for (const b of bots) {
        if (d.alive[b.id] && !d.nomineeVotes[b.id]) {
          const targets = aliveIds.filter((id) => id !== b.id);
          if (targets.length) {
            handleGameAction(room, b.id, 'nominate', { targetId: pickRandom(targets) });
            changed = true;
          }
        }
      }
    } else if (game.phase === 'burn_vote') {
      for (const b of bots) {
        if (d.alive[b.id] && !d.burnVotes[b.id]) {
          handleGameAction(room, b.id, 'burn_vote', { choice: Math.random() < 0.6 ? 'burn' : 'spare' });
          changed = true;
        }
      }
    }
  } else if (game.id === 'cheese') {
    if (game.phase === 'roll') {
      for (const b of bots) {
        if (!d.dice[b.id]) {
          handleGameAction(room, b.id, 'roll_dice', {});
          changed = true;
        }
      }
    } else if (game.phase === 'day_discuss') {
      for (const b of bots) {
        if (!d.claims[b.id] && d.dice[b.id]) {
          const claim = d.roles[b.id] === 'thief' ? (1 + Math.floor(Math.random() * 6)) : d.dice[b.id][0];
          handleGameAction(room, b.id, 'claim_hour', { hour: claim });
          changed = true;
        }
      }
    } else if (game.phase === 'vote') {
      for (const b of bots) {
        if (!d.votes[b.id]) {
          const targets = room.players.map((p) => p.id).filter((id) => id !== b.id);
          if (targets.length) {
            handleGameAction(room, b.id, 'cast_vote', { targetId: pickRandom(targets) });
            changed = true;
          }
        }
      }
    }
  } else if (game.id === 'spyfall' && game.phase === 'vote') {
    for (const b of bots) {
      if (!d.votes[b.id]) {
        const targets = room.players.map((p) => p.id).filter((id) => id !== b.id);
        if (targets.length) {
          handleGameAction(room, b.id, 'cast_vote', { targetId: pickRandom(targets) });
          changed = true;
        }
      }
    }
  } else if (game.id === 'wavelength') {
    if (game.phase === 'clue') {
      const bot = bots.find((b) => b.id === d.psychicId);
      if (bot) {
        const sample = d.target < 35 ? d.leftLabel : d.target > 65 ? d.rightLabel : 'กลางๆ กำลังดี';
        handleGameAction(room, bot.id, 'submit_clue', { clue: sample });
        changed = true;
      }
    } else if (game.phase === 'guess') {
      for (const b of bots) {
        if (b.id !== d.psychicId && d.guesses[b.id] === undefined) {
          const approx = Math.max(0, Math.min(100, d.target + Math.round((Math.random() - 0.5) * 34)));
          handleGameAction(room, b.id, 'submit_guess', { value: approx });
          changed = true;
        }
      }
    }
  } else if (game.id === 'mostlikely' && game.phase === 'vote') {
    for (const b of bots) {
      if (!d.votes[b.id]) {
        handleGameAction(room, b.id, 'cast_vote', { targetId: pickRandom(room.players).id });
        changed = true;
      }
    }
  } else if (game.id === 'wordbomb' && game.phase === 'play') {
    const holder = room.players[d.holderIdx % room.players.length];
    const bot = bots.find((b) => b.id === holder?.id);
    if (bot) {
      const sample = pickRandom(['มะม่วง', 'ช้าง', 'น้ำแข็ง', 'กรุงเทพ', 'ฟุตบอล', 'พิซซ่า', 'กาแฟ', 'ร่ม', 'พัดลม', 'ดอกกุหลาบ', 'แมว', 'ทุเรียน', 'กีตาร์']) + (d.usedAnswers.length + 1);
      handleGameAction(room, bot.id, 'pass_bomb', { text: sample });
      changed = true;
    }
  } else if (game.id === 'truthdare') {
    if (game.phase === 'choose') {
      const bot = bots.find((b) => b.id === d.targetId);
      if (bot) {
        handleGameAction(room, bot.id, 'pick_td', { choice: Math.random() < 0.5 ? 'truth' : 'dare' });
        changed = true;
      }
    } else if (game.phase === 'perform') {
      for (const b of bots) {
        if (b.id !== d.targetId && !d.votes[b.id]) {
          handleGameAction(room, b.id, 'judge_td', { choice: Math.random() < 0.75 ? 'pass' : 'fail' });
          changed = true;
        }
      }
    }
  } else if (game.id === 'fakeartist') {
    if (game.phase === 'draw') {
      const currId = d.turnOrder[d.turnIdx];
      const bot = bots.find((b) => b.id === currId);
      if (bot) {
        const x0 = 0.2 + Math.random() * 0.6;
        const y0 = 0.2 + Math.random() * 0.6;
        const pts = [];
        for (let i = 0; i < 6; i++) {
          pts.push([
            Math.max(0.08, Math.min(0.92, x0 + (i - 2.5) * 0.05 + (Math.random() - 0.5) * 0.06)),
            Math.max(0.08, Math.min(0.92, y0 + Math.sin(i) * 0.07))
          ]);
        }
        handleGameAction(room, bot.id, 'submit_stroke', { points: pts });
        changed = true;
      }
    } else if (game.phase === 'vote') {
      for (const b of bots) {
        if (!d.votes[b.id]) {
          const targets = room.players.map((p) => p.id).filter((id) => id !== b.id);
          if (targets.length) {
            handleGameAction(room, b.id, 'cast_vote', { targetId: pickRandom(targets) });
            changed = true;
          }
        }
      }
    } else if (game.phase === 'fake_guess') {
      const bot = bots.find((b) => b.id === d.fakeId);
      if (bot) {
        handleGameAction(room, bot.id, 'fake_guess', { guess: 'ไม่แน่ใจ' });
        changed = true;
      }
    }
  }

  return changed;
}
