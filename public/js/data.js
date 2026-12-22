export const AVATARS = [
  'default', '🐶', '🐱', '🐰', '🦊', '🐻', '🐼', '🐨',
  '🐯', '🦁', '🐸', '🐵', '🐧', '🐥', '🦄', '🐙',
  '🐳', '🦋', '🐞', '🐢', '🦖', '🐷', '🦦', '🦔',
  '🐹', '🐤', '🐮', '🐔', '🦉', '🐝', '🦀', '🐬',
  '🦒', '🐘', '🦜', '🐌', '🦩', '🐿️', '🌵', '🌻'
];

export const BORDER_SWATCHES = [
  'rainbow', '#ff5e7e', '#ff8c42', '#ffd147', '#d8ef4c', '#5ce66d', '#4ce2a7', '#56d8f0', '#5aaef2',
  '#5e72ff', '#9c5eff', '#d85eff', '#f25cb3', '#f0635a', '#fba04c', '#f2d04e', '#9de060', '#5fd688',
  '#5cccb7', '#61aef0', '#8b77ef', '#bd7be6', '#eb6ca3', '#b8a586', '#839eb0'
];

export const HEADSUP_CATS = [
  'สุ่มหมวด', 'สร้างคำเอง', 'กีฬา', 'ของที่มีในบ้าน', 'จังหวัด', 'ผลไม้', 'สถานที่', 'สัตว์', 'อวัยวะในร่างกาย'
];

export const WEREWOLF_ROLE_LIST = [
  { id: 'wolf', name: 'หมาป่า', team: 'wolf', icon: '🐺', desc: 'ตื่นกลางคืนเพื่อเลือกล่าชาวบ้าน 1 คน' },
  { id: 'wolf_cub', name: 'ลูกหมาป่า', team: 'wolf', icon: '🐾', desc: 'หากถูกกำจัด คืนถัดไปหมาป่าล่าได้ 2 คน' },
  { id: 'sorceress', name: 'นางปีศาจ', team: 'wolf', icon: '🔮', desc: 'ฝ่ายหมาป่า ส่องหาเทพพยากรณ์ในตอนกลางคืน' },
  { id: 'minion', name: 'สมุนรับใช้', team: 'wolf', icon: '🗡️', desc: 'รู้ว่าใครคือหมาป่า ช่วยเบี่ยงเบนความสนใจ' },
  { id: 'seer', name: 'เทพพยากรณ์', team: 'villager', icon: '👁️', desc: 'ส่องดู 1 คนว่าเป็นหมาป่าหรือไม่' },
  { id: 'bodyguard', name: 'บอดี้การ์ด', team: 'villager', icon: '🛡️', desc: 'ปกป้อง 1 คนจากการถูกหมาป่าล่า' },
  { id: 'witch', name: 'แม่มด', team: 'villager', icon: '🧪', desc: 'มียาชุบชีวิต 1 ขวด และยาพิษ 1 ขวด' },
  { id: 'hunter', name: 'นายพราน', team: 'villager', icon: '🏹', desc: 'หากเสียชีวิต ยิงลากอีก 1 คนตายตามได้' },
  { id: 'cupid', name: 'กามเทพ', team: 'villager', icon: '💘', desc: 'คืนแรกผูกชะตา 2 คนเป็นคู่รัก' },
  { id: 'aura_seer', name: 'แม่หมอ', team: 'villager', icon: '✨', desc: 'ตรวจว่าเป้าหมายมีบทบาทพิเศษหรือไม่' },
  { id: 'spellcaster', name: 'จอมเวทย์', team: 'villager', icon: '🪄', desc: 'เสกใบ้ผู้เล่น 1 คนไม่ให้พูดวันถัดไป' },
  { id: 'prince', name: 'เจ้าชาย', team: 'villager', icon: '👑', desc: 'หากถูกโหวตเผาจะเปิดเผยตัวและรอด 1 ครั้ง' },
  { id: 'tough_guy', name: 'หนุ่มถึก', team: 'villager', icon: '💪', desc: 'ถูกหมาป่ากัดจะไปเสียชีวิตในคืนถัดไป' },
  { id: 'diseased', name: 'ผู้ป่วยติดเชื้อ', team: 'villager', icon: '🤒', desc: 'หากถูกกิน คืนถัดไปหมาป่าจะล่าไม่ได้' },
  { id: 'lycan', name: 'ลูกครึ่งหมาป่า', team: 'villager', icon: '🌙', desc: 'อยู่ฝ่ายชาวบ้าน แต่เทพพยากรณ์ส่องเห็นเป็นหมาป่า' },
  { id: 'mason', name: 'ภราดรแห่งเมสัน ×2', team: 'villager', icon: '🧱', desc: 'มี 2 คน รู้จักกันตั้งแต่คืนแรก' },
  { id: 'insomniac', name: 'คนนอนดึก', team: 'villager', icon: '🦉', desc: 'รู้ว่าคนข้างๆ ตื่นทำกิจกรรมกลางคืนหรือไม่' },
  { id: 'doppelganger', name: 'ภูติจำแลง', team: 'villager', icon: '🎭', desc: 'เลือก 1 คน หากคนนั้นตายจะสวมบทบาทแทน' },
  { id: 'tanner', name: 'ยาจก', team: 'solo', icon: '🤡', desc: 'ฝ่ายเดี่ยว ชนะทันทีหากโดนโหวตเผาตอนกลางวัน' }
];

export const GAMES = [
  {
    id: 'cheese',
    name: 'ชีสหนูอยู่ไหน',
    tag: 'เกมบลัฟ · 4–8 คน',
    desc: 'ทอยเต๋าแอบตื่นกลางคืน จับหนูตัวจี๊ดขโมยชีสให้ได้!',
    bannerClass: 'hbc',
    minPlayers: 4,
    maxPlayers: 8,
    rules: [
      'ทุกคนทอยลูกเต๋าใต้ถ้วย (ตี 1 – 6 โมง) เพื่อกำหนดเวลาตื่นนอนของตัวเอง (ถ้าเล่น 4 คน จะได้ลูกเต๋าคนละ 2 ลูก)',
      'ตอนกลางคืน ทุกคนตื่นตามเวลาที่ทอยได้ คนที่ตื่นพร้อม "หนูตัวจี๊ด" จะเห็นว่าใครขโมยชีสไป',
      'เมื่อเล่น 5 คนขึ้นไปจะมี "ลูกสมุน" คอยช่วยหนูตัวจี๊ด และหากหนูดีคนไหนตื่นคนเดียว สามารถแอบดูลูกเต๋าของเพื่อน 1 คนได้',
      'ตอนกลางวัน คุยบลัฟและอ้างเวลาตื่นของตัวเอง (โกหกได้!) จากนั้นโหวตพร้อมกัน หนูดีชนะถ้าโหวตหนูตัวจี๊ดได้มากสุดคนเดียว',
      'เมื่อเล่น 6 คนขึ้นไปจะมี "หนูยาจก" ที่จะชนะเดี่ยวทันทีหากโดนโหวตมากที่สุด'
    ]
  },
  {
    id: 'undercover',
    name: 'Undercover',
    tag: 'เกมสืบคำ · 4–12 คน',
    desc: 'ใบ้คำทีละคน จับสายลับที่ถือคำคล้ายกันให้ได้',
    bannerClass: 'hbu',
    minPlayers: 4,
    maxPlayers: 12,
    rules: [
      'ทุกคนจะได้รับคำลับ 1 คำ โดย "คนธรรมดา" ได้คำเดียวกัน, "Undercover" ได้คำที่คล้ายกัน และ "Mr. white" จะไม่ได้คำเลย',
      'ผลัดกันพิมพ์คำใบ้คนละ 1 คำตามลำดับ จากนั้นคุยกันในวงแล้วโหวตคัดคนน่าสงสัยออก',
      'หากคะแนนโหวตเสมอ ผู้ที่คะแนนเท่ากันต้องขึ้นแท่นใบ้เพิ่มแล้วโหวตใหม่ (ถ้าเสมอซ้ำอีกครั้ง Undercover ชนะทันที)',
      'หาก Mr. white ถูกโหวตออก จะมีสิทธิ์เดาคำของคนธรรมดา 1 ครั้ง ถ้าถูกจะพลิกกลับมาชนะทันที (+2 คะแนน)',
      'การให้คะแนน: คนธรรมดาชนะ +1 · Undercover ชนะ +1 · Mr. white ชนะ +2'
    ]
  },
  {
    id: 'werewolf',
    name: 'ล่าหมาป่า',
    tag: 'เกมบทบาท · 4 คนขึ้นไป',
    desc: 'กลางคืนหมาป่าออกล่า กลางวันชาวบ้านโหวตเผา',
    bannerClass: 'hbw',
    minPlayers: 4,
    maxPlayers: 15,
    rules: [
      'ทุกคนรับบทบาทลับบนมือถือของตัวเอง แตะดูความสามารถบทบาทได้ตลอดระหว่างเล่น',
      'กลางคืน: หมาป่าเลือกล่า 1 คน บทบาทพิเศษอย่างเทพพยากรณ์ บอดี้การ์ด แม่มด ใช้พลังผ่านหน้าจอมือถือ',
      'ตอนเช้า: ประกาศผู้เสียชีวิต (ผู้เสียชีวิตจะพูดในวงไม่ได้ แต่คุยกันในแชทคนตายได้)',
      'กลางวัน: คุยหาหมาป่า เสนอชื่อผู้ต้องสงสัย ให้โอกาสแก้ต่าง แล้วโหวต "เผา" หรือ "ไม่เผา" (เสมอ = รอด)',
      'ชาวบ้านชนะเมื่อกำจัดหมาป่าหมด หมาป่าชนะเมื่อจำนวนหมาป่าเท่ากับหรือมากกว่าชาวบ้าน ยาจกชนะเดี่ยวเมื่อถูกโหวตเผา'
    ]
  },
  {
    id: 'insider',
    name: 'จอมบงการ',
    tag: 'เกมทายคำ · 4 คนขึ้นไป',
    desc: 'ช่วยกันถามหาคำลับ แล้วจับ "จอมบงการ" ที่แฝงตัวอยู่',
    bannerClass: 'hbn',
    minPlayers: 4,
    maxPlayers: 12,
    rules: [
      'สุ่ม 1 คนเป็น "ผู้ดำเนินเกม" (รู้คำลับและคอยตอบ ใช่ / ไม่ใช่ / ไม่แน่ใจ) และ 1 คนเป็น "จอมบงการ" ที่แอบรู้คำลับเหมือนกัน',
      'ผู้เล่นทุกคนถามคำถามเพื่อทายคำลับให้ทันเวลา โดยจอมบงการต้องเนียนช่วยใบ้โดยไม่ให้ใครจับได้',
      'ถ้าทายคำได้ทันเวลา ทุกคนคุยกันแล้วโหวตว่าใครคือจอมบงการ (ผู้ดำเนินเกมไม่โหวต)',
      'คะแนน: เสียงข้างมากจับได้ ชาวบ้าน +2 · เสียงข้างน้อย/เสมอ คนจับได้ +1 จอมบงการ +1 · ไม่มีใครจับได้ จอมบงการ +2 · ทายคำไม่ทัน ทุกคน 0'
    ]
  },
  {
    id: 'headsup',
    name: 'ทายคำบนหัว',
    tag: 'เกมปาร์ตี้ · 2–10 คน',
    desc: 'หาให้เจอ คำบนหัวของคุณคืออะไร?',
    bannerClass: 'hbg',
    minPlayers: 2,
    maxPlayers: 10,
    rules: [
      'ทุกคนจะมีคำติดอยู่บนหน้าผาก โดยเพื่อนทุกคนจะเห็นคำของคุณ แต่คุณจะไม่เห็นคำของตัวเอง',
      'ผลัดกันถามคำถามคนละ 1 คำถามต่อเทิร์น หรือพิมพ์ทายคำบนหัวของตัวเองได้เลย',
      'ยิ่งทายถูกเร็วเท่าไหร่ ยิ่งได้คะแนนมากเท่านั้น (คนทายถูกคนแรกได้คะแนนสูงสุด)',
      'เลือกเล่นได้ทั้งแบบสุ่มหมวดหมู่ (สัตว์ ผลไม้ กีฬา จังหวัด ฯลฯ) หรือสร้างคำให้เพื่อนเอง!'
    ]
  },
  {
    id: 'taboo',
    name: 'คำต้องห้าม',
    tag: 'เกมปาร์ตี้ · 2–10 คน',
    desc: 'หลอกให้เพื่อนเผลอพูดคำต้องห้ามของตัวเองให้ได้!',
    bannerClass: 'hbt',
    minPlayers: 2,
    maxPlayers: 10,
    rules: [
      'ทุกคนจะได้ "คำต้องห้าม" ที่เพื่อนทุกคนเห็นยกเว้นตัวเอง ชวนคุยกันตามปกติแล้วพยายามหลอกให้เพื่อนพูดคำของเขา',
      'ใครเผลอพูดคำต้องห้ามของตัวเองจะ "ตุย" ทันที! เพื่อนที่หลอกสำเร็จจะได้รับ +1 คะแนน',
      'หากรอดจนหมดเวลา (และมีผู้รอดชีวิตมากกว่า 1 คน) ผู้รอดชีวิตทุกคนรับ +1 คะแนน',
      'ช่วงท้ายรอบ ทุกคนมีโอกาสทายคำต้องห้ามของตัวเอง หากทายถูกรับเพิ่มอีก +1 คะแนน!'
    ]
  },
  {
    id: 'spyfall',
    name: 'สายลับหลงถิ่น',
    tag: 'เกมสืบสวน · 3–12 คน',
    desc: 'ทุกคนรู้สถานที่เดียวกัน ยกเว้นสายลับ 1 คนที่ต้องเนียน!',
    bannerClass: 'hb-spy',
    minPlayers: 3,
    maxPlayers: 12,
    rules: [
      'ทุกคนจะเห็น "สถานที่" เดียวกันพร้อมบทบาทประจำสถานที่ ยกเว้น 1 คนที่เป็น "สายลับ" ซึ่งจะไม่รู้ว่าอยู่ที่ไหน',
      'ผลัดกันถามคำถามจับพิรุธกันในวง โดยห้ามเฉลยสถานที่ตรงเกินไปจนสายลับรู้ตัว',
      'สายลับสามารถกด "เดาสถานที่" ได้ตลอดเวลา หากเดาถูกจะชนะทันที (+2 คะแนน)',
      'เมื่อพร้อม กัปตันกดเปิดโหวตจับสายลับ หากโหวตถูกตัว ชาวบ้านทุกคนรับ +2 คะแนน!'
    ]
  },
  {
    id: 'wavelength',
    name: 'คลื่นความถี่',
    tag: 'เกมจูนใจ · 2–12 คน',
    desc: 'ใบ้ 1 คำ แล้วจูนคลื่นเลื่อนเข็มให้ตรงจุดเป้าลับ!',
    bannerClass: 'hb-wave',
    minPlayers: 2,
    maxPlayers: 12,
    rules: [
      'สุ่ม 1 คนเป็น "ผู้ส่งคลื่น" ที่จะเห็นสเกลคำตรงข้าม (เช่น เย็นจัด ↔ ร้อนจัด) พร้อมตำแหน่งจุดเป้าลับ (0–100%)',
      'ผู้ส่งคลื่นพิมพ์คำใบ้ 1 คำที่สื่อถึงตำแหน่งจุดเป้านั้นให้เพื่อนๆ เข้าใจ',
      'เพื่อนทุกคนเลื่อนเข็มบนแถบสเกลเพื่อทายตำแหน่ง ยิ่งใกล้เป้ามากยิ่งได้คะแนนสูง (สูงสุด +4 คะแนน!)'
    ]
  },
  {
    id: 'mostlikely',
    name: 'ใครกันแน่?',
    tag: 'เกมปาร์ตี้ · 3–15 คน',
    desc: 'คำถามสุดกวน แอบโหวตชื่อเพื่อนพร้อมกันแล้วดูผล!',
    bannerClass: 'hb-ml',
    minPlayers: 3,
    maxPlayers: 15,
    rules: [
      'แต่ละรอบระบบจะสุ่มคำถามสุดกวนขึ้นมา เช่น "ใครมีโอกาสหายตัวไปตอนเช็คบิลมากที่สุด?"',
      'ทุกคนแอบกดโหวตเลือกชื่อเพื่อนในวงที่ตรงกับคำถามมากที่สุดพร้อมกัน',
      'เปิดผลโหวตพร้อมกัน! คนที่โหวตตรงกับเสียงส่วนใหญ่ของวงจะได้รับ +1 คะแนน'
    ]
  },
  {
    id: 'wordbomb',
    name: 'ระเบิดส่งต่อ',
    tag: 'เกมไวพริบ · 2–12 คน',
    desc: 'ตอบคำตามโจทย์แล้วรีบโยนระเบิดก่อนมันจะตูมคามือ!',
    bannerClass: 'hb-bomb',
    minPlayers: 2,
    maxPlayers: 12,
    rules: [
      'ระบบสุ่มหมวดหมู่หรือตัวอักษรขึ้นต้น พร้อมตั้งเวลาลับให้ระเบิด (20–42 วินาที ไม่มีใครรู้ว่าจะระเบิดตอนไหน!)',
      'คนที่ถือระเบิดอยู่ต้องรีบพิมพ์คำตอบที่ตรงโจทย์และไม่ซ้ำกับที่เพื่อนตอบไปแล้ว เพื่อโยนระเบิดให้คนถัดไป',
      'หากระเบิดตูมคามือใคร คนที่รอดทุกคนในรอบนั้นรับคนละ +1 คะแนน!'
    ]
  },
  {
    id: 'truthdare',
    name: 'ความจริงหรือคำท้า',
    tag: 'เกมปาร์ตี้ · 2–15 คน',
    desc: 'เลือกความจริงหรือคำท้า ให้เพื่อนในวงโหวตตัดสิน!',
    bannerClass: 'hb-td',
    minPlayers: 2,
    maxPlayers: 15,
    rules: [
      'ผลัดกันเป็นผู้โชคดีประจำรอบ เลือกระหว่าง "ความจริง 💬" หรือ "คำท้า 🔥" ตามระดับความแซ่บที่ตั้งไว้',
      'ตอบคำถามหรือทำภารกิจตามโจทย์ที่สุ่มได้ต่อหน้าเพื่อนในวง',
      'เพื่อนๆ ในวงกดโหวต "ผ่าน" หรือ "ไม่ผ่าน" หากเสียงส่วนใหญ่ให้ผ่านรับ +1 คะแนน!'
    ]
  },
  {
    id: 'fakeartist',
    name: 'จิตรกรตัวปลอม',
    tag: 'เกมวาดรูป · 4–10 คน',
    desc: 'ผลัดกันวาดคนละ 1 เส้น จับตัวปลอมที่ไม่รู้โจทย์!',
    bannerClass: 'hb-fake',
    minPlayers: 4,
    maxPlayers: 10,
    rules: [
      'ทุกคนเห็นหมวดหมู่และคำโจทย์ที่จะวาดร่วมกัน ยกเว้น "จิตรกรตัวปลอม" 1 คนที่เห็นแค่หมวดหมู่!',
      'ผลัดกันลากเส้นคนละ 1 เส้นบนกระดานเดียวกัน (คนละ 2 รอบ รวม 2 เส้น)',
      'วาดครบแล้วโหวตจับตัวปลอม! หากจับได้ ตัวปลอมยังมีโอกาสเดาคำโจทย์ 1 ครั้งเพื่อพลิกชนะ (+2 คะแนน)'
    ]
  }
];

export function getGameById(id) {
  return GAMES.find((g) => g.id === id) || GAMES[4];
}

export function renderGameSVG(id) {
  switch (id) {
    case 'cheese':
      return `<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="50" cy="50" r="50" fill="#FFF3C4"/>
        <path d="M22 68L78 68L78 44L22 54Z" fill="#FFC42E"/>
        <path d="M22 54L78 44L56 34L22 54Z" fill="#FFE073"/>
        <circle cx="38" cy="59" r="5" fill="#E39D0B"/>
        <circle cx="62" cy="57" r="6" fill="#E39D0B"/>
        <circle cx="52" cy="65" r="3.5" fill="#E39D0B"/>
        <circle cx="40" cy="36" r="8" fill="#8C95A8"/>
        <circle cx="60" cy="36" r="8" fill="#8C95A8"/>
        <circle cx="40" cy="36" r="4.5" fill="#F9B4C4"/>
        <circle cx="60" cy="36" r="4.5" fill="#F9B4C4"/>
        <ellipse cx="50" cy="43" rx="14" ry="11" fill="#9AA3B5"/>
        <circle cx="45" cy="41" r="2.3" fill="#1B2333"/>
        <circle cx="55" cy="41" r="2.3" fill="#1B2333"/>
        <ellipse cx="50" cy="46" rx="3" ry="2" fill="#FF7B9C"/>
      </svg>`;
    case 'undercover':
      return `<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="50" cy="50" r="50" fill="#E8E3FA"/>
        <circle cx="50" cy="24" r="9" fill="#FFD34D"/>
        <text x="50" y="29" text-anchor="middle" font-size="13" font-weight="800" fill="#1B2333">?</text>
        <circle cx="32" cy="44" r="12" fill="#2A2F45"/>
        <rect x="23" y="40" width="18" height="6" rx="3" fill="#141827"/>
        <circle cx="28" cy="43" r="1.8" fill="#FFD34D"/>
        <circle cx="36" cy="43" r="1.8" fill="#FFD34D"/>
        <circle cx="68" cy="44" r="12" fill="#FFFFFF" stroke="#D5DCEF" stroke-width="2"/>
        <circle cx="64" cy="43" r="2" fill="#1B2333"/>
        <circle cx="72" cy="43" r="2" fill="#1B2333"/>
        <circle cx="50" cy="64" r="14" fill="#FFD1A8"/>
        <path d="M36 60C36 51 64 51 64 60C62 55 38 55 36 60Z" fill="#4A3525"/>
        <circle cx="45" cy="63" r="2.2" fill="#1B2333"/>
        <circle cx="55" cy="63" r="2.2" fill="#1B2333"/>
        <path d="M46 70Q50 67 54 70" stroke="#1B2333" stroke-width="2" stroke-linecap="round"/>
        <path d="M34 86C36 77 64 77 66 86" fill="#5AAEF2"/>
      </svg>`;
    case 'werewolf':
      return `<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="50" cy="50" r="50" fill="#232D58"/>
        <circle cx="68" cy="29" r="14" fill="#FFF2B2"/>
        <circle cx="73" cy="25" r="3" fill="#F2DC80"/>
        <circle cx="64" cy="33" r="2" fill="#F2DC80"/>
        <circle cx="28" cy="26" r="1.8" fill="#FFFFFF" opacity="0.8"/>
        <circle cx="38" cy="19" r="1.3" fill="#FFFFFF" opacity="0.7"/>
        <circle cx="22" cy="44" r="1.5" fill="#FFFFFF" opacity="0.6"/>
        <path d="M26 88L38 56L46 42L44 30L53 38L64 31L60 44L72 48L62 56L58 64L66 88Z" fill="#0F152B"/>
        <circle cx="53" cy="44" r="2.2" fill="#FFD34D"/>
      </svg>`;
    case 'insider':
      return `<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="50" cy="50" r="50" fill="#D4ECE4"/>
        <ellipse cx="66" cy="25" rx="14" ry="9" fill="#FF6B81"/>
        <circle cx="66" cy="25" r="5.5" fill="#FFFFFF"/>
        <circle cx="66" cy="25" r="3" fill="#1B2333"/>
        <path d="M26 86C28 65 72 65 74 86Z" fill="#218373"/>
        <path d="M31 64C31 44 41 36 50 36C59 36 69 44 69 64C69 72 31 72 31 64Z" fill="#1B6B5E"/>
        <ellipse cx="50" cy="57" rx="12" ry="11" fill="#2B3648"/>
        <circle cx="45" cy="56" r="4" fill="#FFFFFF" stroke="#5AAEF2" stroke-width="1.8"/>
        <circle cx="55" cy="56" r="4" fill="#FFFFFF" stroke="#5AAEF2" stroke-width="1.8"/>
        <circle cx="45" cy="56" r="1.7" fill="#1B2333"/>
        <circle cx="55" cy="56" r="1.7" fill="#1B2333"/>
      </svg>`;
    case 'headsup':
      return `<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="50" cy="50" r="50" fill="#FDE9A6"/>
        <circle cx="24" cy="26" r="10" fill="#FFFFFF"/>
        <text x="24" y="31" text-anchor="middle" font-size="14" font-weight="800" fill="#E5484D">?</text>
        <path d="M27 89C30 74 70 74 73 89Z" fill="#F06A5B"/>
        <circle cx="50" cy="58" r="18" fill="#FFD1AE"/>
        <path d="M32 54C32 40 68 40 68 54C62 46 38 46 32 54Z" fill="#22293A"/>
        <rect x="37" y="29" width="26" height="19" rx="5" fill="#FFFFFF" stroke="#E5E9F2" stroke-width="1.5"/>
        <circle cx="50" cy="39" r="6" fill="#FFB347"/>
        <path d="M45 35L47 31L49 34Z" fill="#FFB347"/>
        <path d="M55 35L53 31L51 34Z" fill="#FFB347"/>
        <circle cx="48" cy="38.5" r="1.1" fill="#1B2333"/>
        <circle cx="52" cy="38.5" r="1.1" fill="#1B2333"/>
        <circle cx="43" cy="58" r="2.6" fill="#1B2333"/>
        <circle cx="57" cy="58" r="2.6" fill="#1B2333"/>
        <ellipse cx="50" cy="67" rx="3.5" ry="4.5" fill="#1B2333"/>
        <path d="M71 48C74 52 74 56 71 57C68 56 68 52 71 48Z" fill="#5AAEF2"/>
      </svg>`;
    case 'taboo':
      return `<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="50" cy="50" r="50" fill="#FDECE2"/>
        <rect x="20" y="28" width="54" height="36" rx="12" fill="#FFFFFF" stroke="#F4D7CA" stroke-width="2"/>
        <path d="M32 64L26 74L42 64Z" fill="#FFFFFF"/>
        <rect x="29" y="38" width="32" height="5" rx="2.5" fill="#D94C63"/>
        <rect x="29" y="48" width="22" height="5" rx="2.5" fill="#F098A4"/>
        <circle cx="67" cy="62" r="16" fill="#E5484D"/>
        <circle cx="67" cy="62" r="10.5" fill="#FFFFFF"/>
        <rect x="57" y="59.5" width="20" height="5" rx="2.5" transform="rotate(-45 67 62)" fill="#E5484D"/>
      </svg>`;
    case 'spyfall':
      return `<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="50" cy="50" r="50" fill="#DCE9FA"/>
        <ellipse cx="50" cy="40" rx="28" ry="6" fill="#1E293B"/>
        <path d="M32 39L37 22H63L68 39H32Z" fill="#2B3A55"/>
        <rect x="35" y="34" width="30" height="4" fill="#F59E0B"/>
        <circle cx="50" cy="58" r="16" fill="#FFD1AE"/>
        <rect x="36" y="51" width="12" height="8" rx="3" fill="#0F172A"/>
        <rect x="52" y="51" width="12" height="8" rx="3" fill="#0F172A"/>
        <rect x="47" y="54" width="6" height="2.5" fill="#0F172A"/>
        <path d="M27 88C31 73 69 73 73 88Z" fill="#334155"/>
        <circle cx="72" cy="70" r="11" fill="#FFFFFF" stroke="#3B82F6" stroke-width="3.5"/>
        <line x1="80" y1="78" x2="88" y2="86" stroke="#3B82F6" stroke-width="4.5" stroke-linecap="round"/>
      </svg>`;
    case 'wavelength':
      return `<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="50" cy="50" r="50" fill="#E3F2FD"/>
        <path d="M18 66A32 32 0 0 1 82 66Z" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
        <path d="M40 35A32 32 0 0 1 60 35L50 66Z" fill="#60A5FA"/>
        <path d="M46 34A32 32 0 0 1 54 34L50 66Z" fill="#F43F5E"/>
        <line x1="50" y1="66" x2="64" y2="36" stroke="#1E293B" stroke-width="4" stroke-linecap="round"/>
        <circle cx="50" cy="66" r="7" fill="#1E293B"/>
        <circle cx="50" cy="66" r="3" fill="#FFD34D"/>
      </svg>`;
    case 'mostlikely':
      return `<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="50" cy="50" r="50" fill="#FCE7F3"/>
        <path d="M26 42L35 25L50 36L65 25L74 42H26Z" fill="#FBBF24"/>
        <circle cx="35" cy="24" r="3.5" fill="#F59E0B"/>
        <circle cx="50" cy="21" r="4" fill="#EC4899"/>
        <circle cx="65" cy="24" r="3.5" fill="#F59E0B"/>
        <circle cx="50" cy="62" r="18" fill="#FFFFFF" stroke="#F472B6" stroke-width="3"/>
        <text x="50" y="69" text-anchor="middle" font-size="22" font-weight="800" fill="#EC4899">?</text>
      </svg>`;
    case 'wordbomb':
      return `<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="50" cy="50" r="50" fill="#FEE2E2"/>
        <path d="M58 34C62 24 70 22 76 26" stroke="#92400E" stroke-width="4" stroke-linecap="round"/>
        <circle cx="77" cy="26" r="7" fill="#FBBF24"/>
        <circle cx="77" cy="26" r="3.5" fill="#EF4444"/>
        <rect x="44" y="30" width="14" height="9" rx="3" fill="#475569"/>
        <circle cx="48" cy="60" r="24" fill="#1E293B"/>
        <ellipse cx="40" cy="51" rx="5" ry="8" transform="rotate(-25 40 51)" fill="#475569"/>
        <text x="48" y="67" text-anchor="middle" font-size="16" font-weight="800" fill="#FBBF24">!</text>
      </svg>`;
    case 'truthdare':
      return `<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="50" cy="50" r="50" fill="#F3E8FF"/>
        <rect x="18" y="28" width="38" height="30" rx="10" fill="#3B82F6"/>
        <text x="37" y="48" text-anchor="middle" font-size="16" font-weight="800" fill="#FFFFFF">?</text>
        <path d="M62 34C72 44 78 52 78 62C78 72 70 79 60 79C50 79 44 72 44 63C44 55 51 50 53 45C56 49 58 49 62 34Z" fill="#F97316"/>
        <path d="M61 52C66 57 69 61 69 66C69 71 65 74 60 74C55 74 52 71 52 66C52 61 56 58 61 52Z" fill="#FDE047"/>
      </svg>`;
    case 'fakeartist':
      return `<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="50" cy="50" r="50" fill="#FEF3C7"/>
        <rect x="22" y="26" width="56" height="44" rx="10" fill="#FFFFFF" stroke="#D97706" stroke-width="3"/>
        <path d="M30 56Q42 36 52 50T70 42" stroke="#EC4899" stroke-width="4" stroke-linecap="round" fill="none"/>
        <path d="M34 60Q50 64 66 56" stroke="#3B82F6" stroke-width="3.5" stroke-linecap="round" fill="none"/>
        <path d="M62 66L78 50L84 56L68 72L60 74L62 66Z" fill="#F59E0B" stroke="#1E293B" stroke-width="2"/>
      </svg>`;
    default:
      return '';
  }
}

export function renderBrandIcon(size = 40) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="32" r="30" fill="#FFB800"/>
    <path d="M21 44V31C21 24 26 19 32 19C38 19 43 24 43 31V44H37V32C37 28.5 34.8 26 32 26C29.2 26 27 28.5 27 32V35H37V40H27V44H21Z" fill="#FFFFFF"/>
  </svg>`;
}

export function renderAvatar(avatar, border = 'rainbow', size = 42) {
  const bg = !border || border === 'rainbow'
    ? 'conic-gradient(from 0deg, #ff5e7e, #ffb347, #ffe066, #4ade80, #38bdf8, #818cf8, #e879f9, #ff5e7e)'
    : border;
  let inner;
  if (!avatar || avatar === 'default') {
    inner = `<svg width="${Math.round(size * 0.62)}" height="${Math.round(size * 0.62)}" viewBox="0 0 24 24" fill="#c3cad9"><circle cx="12" cy="8.5" r="4"/><path d="M4.5 20c.8-4 3.8-6 7.5-6s6.7 2 7.5 6"/></svg>`;
  } else if (avatar.startsWith('data:image')) {
    inner = `<img src="${avatar}" alt="avatar" />`;
  } else {
    inner = avatar;
  }
  return `<span class="av" style="--sz:${size}px;background:${bg}"><span class="av-in">${inner}</span></span>`;
}

export function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
