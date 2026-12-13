'use strict';
// ポッコと苔の古都 — 1 画面の迷宮パズルアクション（オリジナル）
(() => {
const T = 16, COLS = 15, ROWS = 13, W = COLS * T, H = ROWS * T;
const G = 0.25, MAXF = 4, SPEED = 1.2, JUMP = 3.0, CLIMB = 1.0;
const DIGS_PER_SHOVEL = 3;

const I18N = {
  ja: {
    title: 'ポッコと苔の古都',
    stages: ['第1の間　苔の回廊', '第2の間　つたの縦穴'],
    fruit: '木の実', dig: 'スコップ', seed: '種',
    btnDig: '掘る', btnPlant: '植える', btnJump: 'ジャンプ', btnRetry: 'やり直し', btnLang: 'EN',
    noShovel: 'スコップがない！',
    gateOpen: '大木の門が開いた！',
    gotSeed: '種！「植える」で上へつたが伸びる',
    gotShovel: n => 'スコップ！ 土を ' + n + ' 回掘れる',
    retryMsg: 'やり直し',
    titleHtml: (stName, hasProg) =>
      '<h1>ポッコと苔の古都</h1><p>森にのまれた石の都。<br>見習い植物学者のリス「ポッコ」が<br>光る木の実を集めに来た。</p>' +
      '<p>木の実を全部集めると、大木の門が開く。<br>スコップで土のブロックを掘れる（回数に限りあり）。<br>石ガメの番人にさわるとアウト。</p>' +
      '<p class="tap">タップしてはじめる</p><p>' + stName + '</p>' +
      (hasProg ? '<p><button class="ovbtn" data-act="first">第1の間からにする</button></p>' : ''),
    clearHtml: (stName, sec, hasNext) =>
      '<h1>クリア！</h1><p>' + stName + '</p><p>タイム ' + sec + ' 秒</p>' +
      (hasNext ? '<p class="tap">タップで つぎの間へ</p>'
        : '<p>ぜんぶの間をクリア！<br>つぎの間は、まだ作っているところ。</p><p class="tap">タップでもう一度</p>'),
    overHtml: () =>
      '<h1>ゲームオーバー</h1><p>石ガメの番人は、まっすぐ歩くだけ。<br>ジャンプで飛び越えられる。</p><p class="tap">タップでもう一度</p>',
  },
  en: {
    title: 'Pokko & the Moss Ruins',
    stages: ['Stage 1: Moss Corridor', 'Stage 2: Vine Shaft'],
    fruit: 'Fruits', dig: 'Shovel', seed: 'Seed',
    btnDig: 'Dig', btnPlant: 'Plant', btnJump: 'Jump', btnRetry: 'Retry', btnLang: 'JP',
    noShovel: 'No shovel left!',
    gateOpen: 'The Great Tree Gate opened!',
    gotSeed: 'Seed! Press Plant to grow a vine up',
    gotShovel: n => 'Shovel! Dig earth ' + n + ' times',
    retryMsg: 'Retry',
    titleHtml: (stName, hasProg) =>
      '<h1>Pokko &amp; the Moss Ruins</h1><p>An ancient stone city swallowed by moss.<br>Help Pokko the botanist squirrel<br>gather every glowing fruit.</p>' +
      '<p>Collect all fruits to open the Great Gate.<br>Use shovels to dig earth (limited uses).<br>Avoid the stone turtle guardians!</p>' +
      '<p class="tap">Tap or Press Z / Enter to Start</p><p>' + stName + '</p>' +
      (hasProg ? '<p><button class="ovbtn" data-act="first">Start from Stage 1</button></p>' : ''),
    clearHtml: (stName, sec, hasNext) =>
      '<h1>Stage Clear!</h1><p>' + stName + '</p><p>Time: ' + sec + 's</p>' +
      (hasNext ? '<p class="tap">Tap or Press Z for Next Stage</p>'
        : '<p>All stages cleared!<br>More stages are in the works.</p><p class="tap">Tap to Play Again</p>'),
    overHtml: () =>
      '<h1>Game Over</h1><p>Stone turtles only walk straight.<br>Time your jump to leap over them!</p><p class="tap">Tap or Press Z to Retry</p>',
  }
};
const qLang = new URLSearchParams(location.search).get('lang');
let lang = (qLang === 'en' || qLang === 'ja') ? qLang
  : (localStorage.getItem('pokkoLang') || (location.hostname.includes('itch') || !(navigator.language || '').toLowerCase().startsWith('ja') ? 'en' : 'ja'));
const L = () => I18N[lang];
const stageName = i => L().stages[i] || STAGES[i].name;

// 記号: # 石（掘れない） % 土（掘れる） H つたのはしご * 光る木の実 S スコップ
//       P ポッコ（はじめの位置） T 石ガメの番人 E 出口（大木の根の門）
const STAGES = [
  { name: '第1の間　苔の回廊', map: [
    '###############',
    '#.............#',
    '#E...T.....*..#',
    '###%###H##%%###',
    '#......H......#',
    '#*.....H.....*#',
    '#######H###H###',
    '#......H...H..#',
    '#..S...H.T.H%*#',
    '##%%###H#%#####',
    '#......H..%...#',
    '#P.....H*.%.*.#',
    '###############',
  ]},
  // V 種（植えると上へつたが伸び、はしごになる）
  { name: '第2の間　つたの縦穴', map: [
    '###############',
    '#.............#',
    '#*....T....*..#',
    '####.#####%####',
    '#.............#',
    '#..V.......*..#',
    '###%####H######',
    '#.......H.....#',
    '#E%.*...H..T..#',
    '####%#######H##',
    '#...........H.#',
    '#P...S....*.H*#',
    '###############',
  ]},
];

// ---------- 画面 ----------
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
cv.width = W; cv.height = H;
ctx.imageSmoothingEnabled = false;
const stageEl = document.getElementById('stage');
function fit() {
  const r = stageEl.getBoundingClientRect();
  let s = Math.min(r.width / W, r.height / H);
  if (s >= 2) s = Math.floor(s * 2) / 2;
  cv.style.width = Math.floor(W * s) + 'px';
  cv.style.height = Math.floor(H * s) + 'px';
}
addEventListener('resize', fit);

// ---------- ドット絵（すべてこのコードで描く） ----------
function sprite(rows, pal) {
  const h = rows.length, w = rows[0].length;
  const r = document.createElement('canvas'); r.width = w; r.height = h;
  const g = r.getContext('2d');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = pal[rows[y][x]]; if (c) { g.fillStyle = c; g.fillRect(x, y, 1, 1); }
  }
  const l = document.createElement('canvas'); l.width = w; l.height = h;
  const lg = l.getContext('2d'); lg.translate(w, 0); lg.scale(-1, 1); lg.drawImage(r, 0, 0);
  return { r, l };
}
const PAL_SQ = { o: '#3b2314', b: '#c8743a', l: '#f2cc96', k: '#101010', g: '#5f9a3c', w: '#ffffff' };
const SQ_TOP = [
  '................',
  '.oooo.....o.o...',
  'obbbbo...obobo..',
  'obbbbbo.obbbbbo.',
  'obblbbo.obbbkwo.',
  'obbllbo.obbbkbbo',
  '.obllbo..oblllo.',
  '.obbbbooobbbbo..',
  '..obbbobgbblbo..',
  '..obbobbgglbbo..',
  '...oobbbllgbbo..',
  '....obbbllbbo...',
  '....obbbbbbbo...',
];
const SQ_A = sprite([...SQ_TOP, '....obo..obo....', '....oo...oo.....', '................'], PAL_SQ);
const SQ_B = sprite([...SQ_TOP, '...obo....obo...', '...oo......oo...', '................'], PAL_SQ);
const PAL_TU = { d: '#26302a', s: '#8a8f86', m: '#4f8a3a', e: '#ffb02e' };
const TU_TOP = [
  '................', '................', '................', '................', '................',
  '....dddddd......',
  '...dsmsmmsd.....',
  '..dsmmsmssmd.ddd',
  '.dssmsmmsmssdssd',
  '.dsmssmssmsmdsed',
  'dddddddddddddssd',
];
const TU_A = sprite([...TU_TOP, '.dssd....dssd...', '.dssd....dssd...', '.dddd....dddd...', '................', '................'], PAL_TU);
const TU_B = sprite([...TU_TOP, '..dssd..dssd....', '..dssd..dssd....', '..dddd..dddd....', '................', '................'], PAL_TU);
const FRUIT = sprite([
  '.....gg...',
  '....gg....',
  '..ooyyoo..',
  '.oyywyyyo.',
  '.oywyyyyo.',
  '.oyyyyyyo.',
  '.oyyyyyyo.',
  '..oyyyyo..',
  '...oooo...',
], { o: '#8a5a10', y: '#ffd447', w: '#fffbe0', g: '#5f9a3c' });
const SHOVEL = sprite([
  '............',
  '..........hh',
  '.........hh.',
  '........hh..',
  '.......hh...',
  '......hh....',
  '..oo.hh.....',
  '.osssh......',
  'osssso......',
  'ossso.......',
  '.oso........',
  '..o.........',
], { h: '#a0703a', s: '#c8ccd0', o: '#3a3f44' });
const SEED = sprite([
  '....gg....',
  '...g..g...',
  '....gg....',
  '.....g....',
  '...oooo...',
  '..obbbbo..',
  '.obbcbbbo.',
  '.obbbbcbo.',
  '..obbbbo..',
  '...oooo...',
], { o: '#3b2314', b: '#9a6a3a', c: '#c89a5a', g: '#7ad04a' });

let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function tex(draw) {
  const c = document.createElement('canvas'); c.width = T; c.height = T;
  const g = c.getContext('2d'); draw(g); return c;
}
function px(g, c, x, y, w = 1, h = 1) { g.fillStyle = c; g.fillRect(x, y, w, h); }
function stoneTex(moss) {
  return tex(g => {
    px(g, '#4a5a48', 0, 0, 16, 16);
    for (let i = 0; i < 18; i++) px(g, rnd() < .5 ? '#56684f' : '#405040', (rnd() * 16) | 0, (rnd() * 16) | 0);
    px(g, '#2c382c', 0, 7, 16, 1); px(g, '#2c382c', 0, 15, 16, 1);
    px(g, '#2c382c', 7, 0, 1, 7); px(g, '#2c382c', 15, 0, 1, 7);
    px(g, '#2c382c', 3, 8, 1, 7); px(g, '#2c382c', 11, 8, 1, 7);
    px(g, '#66785f', 0, 0, 7, 1); px(g, '#66785f', 8, 0, 7, 1); px(g, '#66785f', 4, 8, 7, 1);
    if (moss) {
      for (let x = 0; x < 16; x++) {
        const d = 1 + ((rnd() * 3) | 0);
        px(g, '#5f9a3c', x, 0, 1, d); if (rnd() < .4) px(g, '#86c25a', x, 0);
      }
    }
  });
}
const TX = {
  stone: [stoneTex(false), stoneTex(false)],
  stoneMoss: [stoneTex(true), stoneTex(true)],
  earth: [0, 1].map(() => tex(g => {
    px(g, '#6b4426', 0, 0, 16, 16);
    for (let i = 0; i < 22; i++) px(g, rnd() < .5 ? '#8a5a32' : '#4e301a', (rnd() * 16) | 0, (rnd() * 16) | 0);
    px(g, '#a07a4a', 2, 5, 3, 1); px(g, '#a07a4a', 9, 11, 4, 1); px(g, '#a07a4a', 12, 3, 1, 2);
    px(g, '#7d5232', 0, 0, 16, 1);
  })),
  ladder: tex(g => {
    for (const x of [3, 12]) { px(g, '#2a5f27', x, 0, 1, 16); px(g, '#3f8f3a', x - 1, 0, 1, 16); }
    for (const y of [3, 11]) { px(g, '#8a6a3a', 3, y, 10, 2); px(g, '#5e4626', 3, y + 1, 10, 1); }
    px(g, '#6fbf4a', 1, 6, 2, 2); px(g, '#6fbf4a', 13, 1, 2, 2); px(g, '#6fbf4a', 13, 13, 2, 2);
  }),
  gate: tex(g => {
    px(g, '#2b1d12', 0, 0, 16, 16);
    px(g, '#4a5a48', 0, 0, 2, 16); px(g, '#4a5a48', 14, 0, 2, 16); px(g, '#4a5a48', 0, 0, 16, 2);
    for (let i = 0; i < 16; i++) { px(g, '#7a5a32', 2 + ((i * 7) % 12), i); px(g, '#7a5a32', 13 - ((i * 5) % 12), i); }
    px(g, '#9a7848', 2, 6, 12, 1); px(g, '#9a7848', 2, 11, 12, 1);
  }),
};
// 背景（遠くの崩れた柱とつた）
const BG = document.createElement('canvas'); BG.width = W; BG.height = H;
(() => {
  const g = BG.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#1c3022'); gr.addColorStop(1, '#0f1a12');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 8) for (let x = (y / 8) % 2 ? 0 : 8; x < W; x += 16) { g.fillStyle = 'rgba(255,255,255,.025)'; g.fillRect(x, y, 15, 7); }
  for (let i = 0; i < 9; i++) {
    const x = (rnd() * W) | 0; let y = 0; const len = 20 + rnd() * 60;
    for (; y < len; y++) { g.fillStyle = 'rgba(80,140,60,.25)'; g.fillRect(x + Math.round(Math.sin(y / 6) * 1.5), y, 1, 1); }
  }
})();

// ---------- 音（その場で作る短い効果音） ----------
let ac = null, silentEl = null;
// iPhone: 消音スイッチが入っていても鳴るように「再生（playback）」扱いにする
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
function silentWav() {
  const n = 800, b = new Uint8Array(44 + n), v = new DataView(b.buffer);
  const s = (o, t) => { for (let i = 0; i < t.length; i++) b[o + i] = t.charCodeAt(i); };
  s(0, 'RIFF'); v.setUint32(4, 36 + n, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true);
  v.setUint16(32, 1, true); v.setUint16(34, 8, true); s(36, 'data'); v.setUint32(40, n, true); b.fill(128, 44);
  let bin = ''; b.forEach(x => bin += String.fromCharCode(x));
  return 'data:audio/wav;base64,' + btoa(bin);
}
function audio() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; } }
  if (ac && ac.state !== 'running') ac.resume().catch(() => {});
  // 音のない短い音を流しっぱなしにすると、iPhone の消音スイッチでも Web の音が鳴る
  if (!silentEl) {
    try {
      silentEl = new Audio(silentWav()); silentEl.loop = true; silentEl.setAttribute('playsinline', '');
      const pr = silentEl.play(); if (pr) pr.catch(() => { silentEl = null; });
    } catch (e) { silentEl = null; }
  }
}
// iPhone は「指を離した時」のタップでないと音を許可しないので、そこでも起こす
['touchend', 'click', 'keydown'].forEach(ev => document.addEventListener(ev, audio, true));
function tone(f, dur, type = 'square', vol = 0.06, slide = 0, delay = 0) {
  if (!ac) return;
  const t0 = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t0 + dur);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0 + dur + 0.03);
}
const sfx = {
  jump() { tone(300, .13, 'square', .05, 260); },
  fruit() { tone(988, .07, 'square', .05); tone(1480, .14, 'square', .05, 0, .06); },
  shovel() { [523, 659, 784].forEach((f, i) => tone(f, .09, 'triangle', .08, 0, i * .07)); },
  seed() { [587, 880, 1175].forEach((f, i) => tone(f, .08, 'triangle', .07, 0, i * .06)); },
  plant() { tone(220, .15, 'triangle', .08, 220); },
  grow() { tone(440 + Math.random() * 200, .06, 'triangle', .04, 120); },
  dig() { tone(140, .12, 'sawtooth', .07, -70); tone(90, .1, 'square', .04, -30, .05); },
  no() { tone(110, .09, 'square', .04); },
  die() { tone(520, .7, 'triangle', .09, -440); },
  open() { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, .12, 'triangle', .08, 0, i * .08)); },
  clear() { [659, 784, 988, 784, 1175, 1319].forEach((f, i) => tone(f, .16, 'square', .05, 0, i * .12)); },
};

// ---------- BGM（オリジナル曲「苔の回廊」。A のマイナー・ペンタトニック、132 BPM、8 小節で一巡） ----------
const MEL = [
  69, 0, 72, 74, 76, 0, 74, 72,   74, 0, 0, 72, 69, 0, 67, 0,
  69, 0, 72, 74, 76, 79, 81, 0,   79, 76, 74, 0, 76, 0, 0, 0,
  81, 0, 79, 76, 74, 0, 76, 79,   76, 0, 74, 72, 69, 0, 0, 0,
  72, 74, 76, 0, 74, 72, 69, 67,  69, 0, 0, 0, 0, 0, 0, 0,
];
const BASS_ROOT = [45, 43, 41, 40, 45, 41, 43, 45];
const BASS_PAT = [0, null, 12, null, 0, null, 7, null];
const STEP_SEC = 60 / 132 / 2;
let bgmOn = localStorage.getItem('pokkoBgm') !== 'off';
let bgmGain = null, bgmTimer = null, bgmStep = 0, bgmNext = 0, noiseBuf = null;
const mf = m => 440 * Math.pow(2, (m - 69) / 12);
function bnote(m, t, dur, type, vol) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = mf(m);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g); g.connect(bgmGain); o.start(t); o.stop(t + dur + 0.02);
}
function hat(t, vol) {
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.05), ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = 6000;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.04);
  s.connect(f); f.connect(g); g.connect(bgmGain); s.start(t);
}
function bgmTick() {
  if (bgmNext < ac.currentTime) bgmNext = ac.currentTime + 0.05;
  while (bgmNext < ac.currentTime + 0.25) {
    const i = bgmStep % MEL.length, bar = i >> 3, b = i & 7, t = bgmNext;
    const m = MEL[i];
    if (m) {
      let rest = 0; while (rest < 3 && MEL[(i + 1 + rest) % MEL.length] === 0) rest++;
      bnote(m, t, STEP_SEC * (1 + rest) * 0.9, 'square', 0.035);
    }
    const bp = BASS_PAT[b];
    if (bp !== null) bnote(BASS_ROOT[bar] + bp, t, STEP_SEC * 0.9, 'triangle', 0.09);
    hat(t, b % 2 ? 0.025 : 0.012);
    bgmNext += STEP_SEC; bgmStep++;
  }
}
function bgmStart() {
  if (!ac || !bgmOn || bgmTimer) return;
  bgmGain = ac.createGain(); bgmGain.gain.value = 1; bgmGain.connect(ac.destination);
  bgmStep = 0; bgmNext = ac.currentTime + 0.1;
  bgmTick(); bgmTimer = setInterval(bgmTick, 50);
}
function bgmStop() {
  if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
  if (bgmGain && ac) {
    const t = ac.currentTime; bgmGain.gain.setValueAtTime(1, t); bgmGain.gain.linearRampToValueAtTime(0.0001, t + 0.15);
    bgmGain = null;
  }
}
const btnBgm = document.getElementById('btnBgm');
function showBgmBtn() { btnBgm.textContent = bgmOn ? '♪ ON' : '♪ OFF'; btnBgm.classList.toggle('off', !bgmOn); }
btnBgm.addEventListener('click', () => {
  audio(); bgmOn = !bgmOn; localStorage.setItem('pokkoBgm', bgmOn ? 'on' : 'off'); showBgmBtn();
  if (bgmOn && state === 'play') bgmStart(); else bgmStop();
});
document.addEventListener('visibilitychange', () => {
  if (!ac) return;
  if (document.hidden) { ac.suspend(); if (silentEl) silentEl.pause(); }
  else { ac.resume(); if (silentEl) silentEl.play().catch(() => {}); }
});

// ---------- 入力（画面のボタンとキーボード） ----------
const KEYS = ['left', 'right', 'up', 'down', 'jump', 'dig'];
const touchK = {}, kbK = {}, held = {}, pressed = {};
const pad = document.getElementById('pad');
const useBtn = pad.querySelector('[data-k=dig]');
const jumpBtn = pad.querySelector('[data-k=jump]');
const ptr = new Map();
function keyAt(x, y) {
  const el = document.elementFromPoint(x, y);
  const b = el && el.closest && el.closest('[data-k]');
  return b ? b.dataset.k.split(' ') : [];
}
function refreshTouch() {
  const on = new Set(); for (const ks of ptr.values()) ks.forEach(k => on.add(k));
  for (const k of KEYS) touchK[k] = on.has(k);
  pad.querySelectorAll('button[data-k]').forEach(b => b.classList.toggle('on', on.has(b.dataset.k)));
  syncHeld();
}
function syncHeld() {
  for (const k of KEYS) { const v = !!(touchK[k] || kbK[k]); if (v && !held[k]) pressed[k] = true; held[k] = v; }
}
pad.addEventListener('pointerdown', e => { e.preventDefault(); audio(); ptr.set(e.pointerId, keyAt(e.clientX, e.clientY)); refreshTouch(); });
pad.addEventListener('pointermove', e => { if (!ptr.has(e.pointerId)) return; e.preventDefault(); ptr.set(e.pointerId, keyAt(e.clientX, e.clientY)); refreshTouch(); });
const ptrEnd = e => { ptr.delete(e.pointerId); refreshTouch(); };
pad.addEventListener('pointerup', ptrEnd); pad.addEventListener('pointercancel', ptrEnd); pad.addEventListener('pointerleave', ptrEnd);
pad.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
pad.addEventListener('contextmenu', e => e.preventDefault());
const KB = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', z: 'jump', Z: 'jump', ' ': 'jump', x: 'dig', X: 'dig' };
addEventListener('keydown', e => {
  audio();
  if (KB[e.key]) { kbK[KB[e.key]] = true; syncHeld(); e.preventDefault(); }
  if ((e.key === 'Enter' || e.key === ' ') && state !== 'play' && state !== 'dead') tapOverlay();
  if (e.key === 'r' || e.key === 'R') retry();
});
addEventListener('keyup', e => { if (KB[e.key]) { kbK[KB[e.key]] = false; syncHeld(); } });
addEventListener('blur', () => { for (const k of KEYS) kbK[k] = false; ptr.clear(); refreshTouch(); });

// ---------- ステージの中身 ----------
let stageNo = Math.min(STAGES.length - 1, +(localStorage.getItem('pokkoStage') || 0) || 0);
let grid, fruits, shovels, seedItems, vines, turtles, player, exitPos, digs, seeds, lives = 3;
let state = 'title', timer = 0, frameNo = 0, particles = [], toast = '', toastT = 0, startTime = 0, clearTime = 0;
const tile = (c, r) => (c < 0 || c >= COLS || r < 0 || r >= ROWS) ? '#' : grid[r][c];
const isSolid = t => t === '#' || t === '%';
const isLadder = t => t === 'H';
const standable = t => isSolid(t) || isLadder(t);

function loadStage(i) {
  const m = STAGES[i].map;
  grid = m.map(r => r.split(''));
  fruits = []; shovels = []; seedItems = []; vines = []; turtles = []; digs = 0; seeds = 0;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const ch = grid[r][c];
    if ('P*STEV'.includes(ch)) grid[r][c] = '.';
    if (ch === 'V') seedItems.push({ c, r, got: false });
    if (ch === 'P') player = { x: c * T + 3, y: r * T + 2, w: 10, h: 14, vx: 0, vy: 0, face: 1, climb: false, onGround: true, anim: 0, digT: 0 };
    if (ch === '*') fruits.push({ c, r, got: false });
    if (ch === 'S') shovels.push({ c, r, got: false });
    if (ch === 'T') turtles.push({ x: c * T + 2, y: r * T + 6, w: 12, h: 10, vx: 0, vy: 0, dir: -1, onGround: true, anim: 0 });
    if (ch === 'E') exitPos = { c, r };
  }
  particles = []; startTime = frameNo;
  updateHud();
}
const gotCount = () => fruits.filter(f => f.got).length;
const exitOpen = () => gotCount() === fruits.length;

// ---------- 当たり判定 ----------
function moveX(o, dx) {
  o.blocked = false;
  if (!dx) return;
  let nx = o.x + dx;
  const top = Math.floor(o.y / T), bot = Math.floor((o.y + o.h - 1) / T);
  const c = Math.floor((dx > 0 ? nx + o.w - 0.001 : nx) / T);
  for (let r = top; r <= bot; r++) if (isSolid(tile(c, r))) { nx = dx > 0 ? c * T - o.w : (c + 1) * T; o.blocked = true; break; }
  o.x = nx;
}
function moveY(o, dy) {
  let ny = o.y + dy;
  const l = Math.floor(o.x / T), rr = Math.floor((o.x + o.w - 0.001) / T);
  o.onGround = false;
  if (dy >= 0) {
    const k = Math.ceil((o.y + o.h) / T - 1e-6), Y = k * T;
    if (ny + o.h > Y - 1e-6 && o.y + o.h <= Y + 1e-6) {
      for (let c = l; c <= rr; c++) if (standable(tile(c, k))) { ny = Y - o.h; o.vy = 0; o.onGround = true; break; }
    }
  } else {
    const k = Math.floor(o.y / T + 1e-6), Y = k * T;
    if (ny < Y) for (let c = l; c <= rr; c++) if (isSolid(tile(c, k - 1))) { ny = Y; o.vy = 0; break; }
  }
  o.y = ny;
}
const overlap = (a, b, s = 0) => a.x + s < b.x + b.w - s && a.x + a.w - s > b.x + s && a.y + s < b.y + b.h - s && a.y + a.h - s > b.y + s;
const tileBox = (c, r, s) => ({ x: c * T + s, y: r * T + s, w: T - 2 * s, h: T - 2 * s });

// ---------- ポッコ ----------
function startClimb(c) { const p = player; p.climb = true; p.x = c * T + 3; p.vx = 0; p.vy = 0; }
function updatePlayer() {
  const p = player;
  if (p.digT > 0) { p.digT--; return; }
  const cc = Math.floor((p.x + p.w / 2) / T);
  if (!p.climb) {
    if (held.up && isLadder(tile(cc, Math.floor((p.y + p.h - 1) / T)))) startClimb(cc);
    else if (held.down && p.onGround && isLadder(tile(cc, Math.floor((p.y + p.h) / T)))) startClimb(cc);
  }
  if (p.climb) {
    const dir = (held.right ? 1 : 0) - (held.left ? 1 : 0);
    const off = (p.y + p.h) % T;
    if (dir && (off <= 4 || off >= T - 4)) {
      const ny = Math.round((p.y + p.h) / T) * T - p.h;
      if (!isSolid(tile(cc + dir, Math.floor((ny + p.h - 1) / T)))) { p.y = ny; p.climb = false; p.face = dir; }
    }
  }
  if (p.climb) {
    if (held.up) {
      let ny = p.y - CLIMB;
      if (!isLadder(tile(cc, Math.floor((ny + p.h - 1) / T)))) { ny = Math.floor((p.y + p.h - 1) / T) * T - p.h; p.climb = false; p.onGround = true; }
      else if (isSolid(tile(cc, Math.floor(ny / T)))) ny = p.y;
      p.y = ny; p.anim++;
    } else if (held.down) {
      let ny = p.y + CLIMB;
      const t = tile(cc, Math.floor((ny + p.h - 1) / T));
      if (isSolid(t)) { ny = Math.floor((ny + p.h - 1) / T) * T - p.h; p.climb = false; p.onGround = true; }
      else if (!isLadder(t)) p.climb = false;
      p.y = ny; p.anim++;
    }
    return;
  }
  const dir = (held.right ? 1 : 0) - (held.left ? 1 : 0);
  if (dir) { p.face = dir; p.anim++; } else p.anim = 0;
  if (pressed.jump && p.onGround) { p.vy = -JUMP; sfx.jump(); }
  p.vy = Math.min(p.vy + G, MAXF);
  moveX(p, dir * SPEED);
  moveY(p, p.vy);
  if (pressed.dig) tryDig();
}
function digTarget() {
  const p = player;
  const cc = Math.floor((p.x + p.w / 2) / T), fr = Math.floor((p.y + p.h - 1) / T);
  if (held.down) return tile(cc, fr + 1) === '%' ? [cc, fr + 1] : null;
  const fc = cc + p.face;
  if (tile(fc, fr) === '%') return [fc, fr];
  if (!isSolid(tile(fc, fr)) && tile(fc, fr + 1) === '%') return [fc, fr + 1];
  return null;
}
function plant() {
  const p = player;
  const cc = Math.floor((p.x + p.w / 2) / T), fr = Math.floor((p.y + p.h - 1) / T);
  if (tile(cc, fr) !== '.') return false;
  seeds--; p.x = cc * T + 3; p.digT = 10;
  vines.push({ c: cc, r: fr, t: 1 });
  sfx.plant(); updateHud();
  return true;
}
function tryDig() {
  const p = player;
  if (!p.onGround) return;
  const cc = Math.floor((p.x + p.w / 2) / T);
  const tg = digTarget();
  if (!tg && !held.down && seeds > 0 && plant()) return;
  if (!tg) { sfx.no(); return; }
  const [tc, tr] = tg;
  if (digs <= 0) { sfx.no(); say(L().noShovel); return; }
  digs--; grid[tr][tc] = '.'; sfx.dig(); p.digT = 10;
  if (held.down) p.x = cc * T + 3;
  for (let i = 0; i < 14; i++) particles.push({ x: tc * T + 8, y: tr * T + 8, vx: (Math.random() - .5) * 2.4, vy: -Math.random() * 2.2, life: 30 + Math.random() * 20, col: Math.random() < .5 ? '#8a5a32' : '#4e301a' });
  updateHud();
}

// ---------- 石ガメの番人 ----------
function updateTurtle(t) {
  t.vy = Math.min(t.vy + G, MAXF);
  moveY(t, t.vy);
  if (!t.onGround) return;
  moveX(t, t.dir * 0.5);
  t.anim++;
  const fx = t.dir > 0 ? t.x + t.w + 1 : t.x - 1;
  const ahead = tile(Math.floor(fx / T), Math.floor((t.y + t.h + 1) / T));
  if (t.blocked || !standable(ahead)) t.dir = -t.dir;
}

// ---------- 進行 ----------
function say(s) { toast = s; toastT = 90; }
function step() {
  frameNo++;
  if (toastT > 0) toastT--;
  for (const q of particles) { q.x += q.vx; q.y += q.vy; q.vy += 0.12; q.life--; }
  particles = particles.filter(q => q.life > 0);
  if (state === 'play') {
    updatePlayer();
    turtles.forEach(updateTurtle);
    const p = player;
    for (const f of fruits) if (!f.got && overlap(p, tileBox(f.c, f.r, 3))) {
      f.got = true; sfx.fruit();
      for (let i = 0; i < 10; i++) particles.push({ x: f.c * T + 8, y: f.r * T + 8, vx: (Math.random() - .5) * 2, vy: -Math.random() * 2, life: 25, col: '#ffd447' });
      if (exitOpen()) { setTimeout(sfx.open, 250); say(L().gateOpen); }
      updateHud();
    }
    for (const s of seedItems) if (!s.got && overlap(p, tileBox(s.c, s.r, 3))) {
      s.got = true; seeds++; sfx.seed(); say(L().gotSeed); updateHud();
    }
    for (const v of vines) {
      if (v.done || --v.t > 0) continue;
      if (tile(v.c, v.r) === '.') {
        grid[v.r][v.c] = 'H'; sfx.grow();
        for (let i = 0; i < 5; i++) particles.push({ x: v.c * T + 8, y: v.r * T + 8, vx: (Math.random() - .5) * 1.6, vy: -Math.random() * 1.2, life: 20, col: '#7ad04a' });
        v.r--; v.t = 6;
      } else v.done = true;
    }
    const lbl = (!digTarget() && !held.down && seeds > 0) ? L().btnPlant : L().btnDig;
    if (useBtn.textContent !== lbl) useBtn.textContent = lbl;
    for (const s of shovels) if (!s.got && overlap(p, tileBox(s.c, s.r, 3))) {
      s.got = true; digs += DIGS_PER_SHOVEL; sfx.shovel(); say(L().gotShovel(DIGS_PER_SHOVEL)); updateHud();
    }
    for (const t of turtles) if (overlap(p, t, 2)) { state = 'dead'; timer = 80; sfx.die(); break; }
    if (state === 'play' && exitOpen() && overlap(p, tileBox(exitPos.c, exitPos.r, 4))) {
      state = 'clear'; clearTime = frameNo - startTime; bgmStop(); sfx.clear(); showOverlay();
    }
  } else if (state === 'dead') {
    if (--timer <= 0) {
      lives--;
      if (lives > 0) { loadStage(stageNo); state = 'play'; }
      else { state = 'over'; bgmStop(); showOverlay(); }
      updateHud();
    }
  }
  for (const k of KEYS) pressed[k] = false;
}

// ---------- 描く ----------
function draw() {
  ctx.drawImage(BG, 0, 0);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const t = grid[r][c], v = (c * 7 + r * 3) % 2;
    if (t === '#') ctx.drawImage(isSolid(tile(c, r - 1)) ? TX.stone[v] : TX.stoneMoss[v], c * T, r * T);
    else if (t === '%') ctx.drawImage(TX.earth[v], c * T, r * T);
    else if (t === 'H') ctx.drawImage(TX.ladder, c * T, r * T);
  }
  // 出口
  const ex = exitPos.c * T, ey = exitPos.r * T;
  if (exitOpen()) {
    const a = 0.5 + 0.3 * Math.sin(frameNo / 10);
    ctx.fillStyle = '#0a0f0a'; ctx.fillRect(ex + 2, ey + 2, 12, 14);
    ctx.fillStyle = `rgba(150,255,120,${a})`; ctx.fillRect(ex + 4, ey + 4, 8, 12);
    ctx.fillStyle = '#4a5a48'; ctx.fillRect(ex, ey, 2, 16); ctx.fillRect(ex + 14, ey, 2, 16); ctx.fillRect(ex, ey, 16, 2);
  } else ctx.drawImage(TX.gate, ex, ey);
  // 木の実とスコップ
  for (const f of fruits) if (!f.got) {
    const bob = Math.round(Math.sin((frameNo + f.c * 9) / 14) * 1.5);
    const gl = 0.18 + 0.1 * Math.sin((frameNo + f.c * 9) / 9);
    ctx.fillStyle = `rgba(255,220,90,${gl})`;
    ctx.beginPath(); ctx.arc(f.c * T + 8, f.r * T + 9 + bob, 7, 0, 7); ctx.fill();
    ctx.drawImage(FRUIT.r, f.c * T + 3, f.r * T + 5 + bob);
  }
  for (const s of shovels) if (!s.got) ctx.drawImage(SHOVEL.r, s.c * T + 2, s.r * T + 4);
  for (const s of seedItems) if (!s.got) ctx.drawImage(SEED.r, s.c * T + 3, s.r * T + 6 + Math.round(Math.sin((frameNo + s.c * 5) / 12)));
  // 石ガメ
  for (const t of turtles) {
    const sp = (t.anim >> 4) % 2 ? TU_B : TU_A;
    ctx.drawImage(t.dir > 0 ? sp.r : sp.l, Math.round(t.x - 2), Math.round(t.y + t.h - 14));
  }
  // ポッコ
  const p = player;
  if (state !== 'dead' || (timer >> 2) % 2) {
    let sp = SQ_A, face = p.face;
    if (p.climb) face = (p.anim >> 3) % 2 ? 1 : -1;
    else if (p.anim && p.onGround) sp = (p.anim >> 3) % 2 ? SQ_B : SQ_A;
    const dy = state === 'dead' ? -(80 - timer) * 0.2 : 0;
    ctx.drawImage(face > 0 ? sp.r : sp.l, Math.round(p.x - 3), Math.round(p.y + p.h - 15 + dy));
    if (p.digT > 0) { ctx.drawImage(face > 0 ? SHOVEL.r : SHOVEL.l, Math.round(p.x + (face > 0 ? 8 : -10)), Math.round(p.y + 2)); }
  }
  for (const q of particles) { ctx.fillStyle = q.col; ctx.fillRect(Math.round(q.x), Math.round(q.y), 2, 2); }
  if (toastT > 0) {
    ctx.font = 'bold 10px system-ui,sans-serif'; ctx.textAlign = 'center';
    const w = ctx.measureText(toast).width + 12;
    ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(W / 2 - w / 2, 2, w, 14);
    ctx.fillStyle = '#ffe9a0'; ctx.fillText(toast, W / 2, 12);
  }
}

// ---------- 画面の文字 ----------
const ov = document.getElementById('overlay');
function showOverlay() {
  ov.classList.add('show');
  if (state === 'title') ov.innerHTML = L().titleHtml(stageName(stageNo), stageNo > 0);
  else if (state === 'clear') ov.innerHTML = L().clearHtml(stageName(stageNo), (clearTime / 60).toFixed(1), stageNo + 1 < STAGES.length);
  else if (state === 'over') ov.innerHTML = L().overHtml();
}
function hideOverlay() { ov.classList.remove('show'); ov.innerHTML = ''; }
function tapOverlay(act) {
  audio();
  if (state === 'title' && act === 'first') { stageNo = 0; localStorage.setItem('pokkoStage', 0); loadStage(0); showOverlay(); return; }
  if (state === 'clear' && stageNo + 1 < STAGES.length) { stageNo++; localStorage.setItem('pokkoStage', stageNo); }
  if (state === 'title' || state === 'clear' || state === 'over') {
    lives = 3; loadStage(stageNo); state = 'play'; hideOverlay(); bgmStart();
    say(stageName(stageNo));
  }
}
ov.addEventListener('pointerdown', e => {
  e.preventDefault();
  const b = e.target.closest && e.target.closest('[data-act]');
  tapOverlay(b ? b.dataset.act : undefined);
});
function retry() {
  if (state !== 'play') return;
  loadStage(stageNo); say(L().retryMsg);
}
document.getElementById('btnRetry').addEventListener('click', () => { audio(); retry(); });
function applyLang() {
  const t = L();
  document.documentElement.lang = lang;
  document.title = t.title;
  document.getElementById('lblFruit').textContent = t.fruit;
  document.getElementById('lblDig').textContent = t.dig;
  document.getElementById('lblSeed').textContent = t.seed;
  document.getElementById('btnRetry').textContent = t.btnRetry;
  document.getElementById('btnLang').textContent = t.btnLang;
  jumpBtn.textContent = t.btnJump;
  useBtn.textContent = (!digTarget() && !held.down && seeds > 0) ? t.btnPlant : t.btnDig;
  if (ov.classList.contains('show')) showOverlay();
}
document.getElementById('btnLang').addEventListener('click', () => {
  audio();
  lang = lang === 'ja' ? 'en' : 'ja';
  localStorage.setItem('pokkoLang', lang);
  applyLang();
});
function updateHud() {
  document.getElementById('hFruit').textContent = gotCount() + '/' + fruits.length;
  document.getElementById('hDig').textContent = digs;
  document.getElementById('hSeed').textContent = seeds;
  document.getElementById('hSeedBox').style.display = (seeds > 0 || seedItems.length) ? '' : 'none';
  document.getElementById('hLife').textContent = '♥'.repeat(Math.max(0, lives));
}

// ---------- はじめ ----------
loadStage(0);
applyLang();
showOverlay();
showBgmBtn();
fit(); setTimeout(fit, 100);
let last = performance.now(), acc = 0;
function frame(now) {
  acc += Math.min(100, now - last); last = now;
  while (acc >= 1000 / 60) { step(); acc -= 1000 / 60; }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
// テスト用（ブラウザの検証から触る）
window.__game = { run(n) { for (let i = 0; i < n; i++) step(); draw(); }, get state() { return state; }, get player() { return player; }, get digs() { return digs; }, get seeds() { return seeds; }, get stage() { return stageNo; },
  goStage(n) { stageNo = n; lives = 3; loadStage(n); state = 'play'; hideOverlay(); }, get bgm() { return { on: bgmOn, playing: !!bgmTimer, step: bgmStep }; }, fruits: () => fruits, turtles: () => turtles, held, pressed, syncHeld, kbK, tile: (c, r) => tile(c, r) };
})();
