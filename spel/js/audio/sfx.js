// Effects. TAPES are painted once and cached; ACTS are small performances that
// combine tapes and instruments, and play in the key the music is in just now,
// so that a tap on the plan or a harvest sweep always fits the tune.
import { Tape, ring, hz } from './dsp.js';

// ---- building blocks --------------------------------------------------------

/** A drop landing in still water: a pure tone that bends upwards as the bubble closes. */
const drop = (t, at, f, g, d = 0.11) => t.tone({ t: at, d, f: [[0, f * 0.78], [0.3, f * 0.86], [1, f * 1.55]], g, a: 0.003, k: 4.6 });
const knock = (t, at, f, g, d = 0.09) => t.tone({ t: at, d, f: [f * 1.06, f], g, a: 0.0025, k: 6.5, h: [[1, 1], [2.32, 0.3, 1.8], [3.9, 0.12, 2.6]] }).noise({ t: at, d: 0.008, f: f * 3, g: g * 0.25, k: 3 });
const crackle = (t, from, to, n, f0, f1, g) => { for (let i = 0; i < n; i++) t.noise({ t: from + (to - from) * t.r(), d: 0.006 + t.r() * 0.03, f: f0 + (f1 - f0) * t.r(), q: 1.4, g: g * (0.3 + 0.7 * t.r()), a: 0.002, k: 4 }); return t; };
const clink = (t, at, f, g, T = 0.2) => ring(t, { t: at, f, g, a: 0.001, parts: [[1, 1, T], [1.52, 0.45, T * 0.7], [2.33, 0.35, T * 0.5], [3.17, 0.15, T * 0.3]] });
const fire = (t, at, g) => t.tone({ t: at, d: 0.11, f: [98, 62], g, a: 0.005, k: 5, h: [1, 0.5, 0.25] }).noise({ t: at, d: 0.05, f: 420, q: 0.8, g: g * 0.5, a: 0.004, k: 4 });

const horn = (notes, h, times) => {
  const t = new Tape(times[times.length - 1][0] + times[times.length - 1][1] + 0.05, 41);
  for (const [at, d] of times) for (const f of notes) t.tone({ t: at, d, f: [[0, f * 0.985], [0.15, f], [1, f * 0.995]], a: 0.012, r: 0.035, h, g: 0.4 });
  return t.filter('lp', 2600).filter('hp', 180).peak(0.7).ends(0.002, 0.01);
};

const spray = (t, at, g, seed = 0) => {
  t.noise({ t: at, d: 0.006, f: 5200, q: 1, g: 0.55 * g, a: 0.0008, k: 4 });
  ring(t, { t: at, f: 2150 + seed * 130, g: 0.22 * g, a: 0.0006, parts: [[1, 1, 0.05], [1.74, 0.5, 0.03]] });
  return t.noise({ t: at + 0.004, d: 0.085, f: [4300, 2600], q: 0.7, g: 0.42 * g, a: 0.012, k: 4.5 });
};

export const TAPES = {
  klick: () => knock(new Tape(0.08, 1), 0, 980, 1, 0.05).peak(0.6).ends(0.0005),
  tra: () => knock(new Tape(0.12, 2), 0, 620, 1).peak(0.7).ends(0.0005),
  svep: () => new Tape(0.26, 3).noise({ d: 0.24, f: [900, 3400], q: 0.9, a: 0.1, k: 3 }).peak(0.5).ends(),
  papper: () => {
    const t = new Tape(0.75, 4);
    crackle(t, 0, 0.3, 16, 1800, 5200, 0.8); crackle(t, 0.36, 0.64, 13, 2200, 6000, 0.7);
    return t.noise({ d: 0.32, f: [2200, 3800], q: 0.7, g: 0.28, a: 0.12, k: 3 }).noise({ t: 0.34, d: 0.34, f: [4200, 2400], q: 0.7, g: 0.26, a: 0.1, k: 3 }).filter('lp', 6500).peak(0.6).ends();
  },
  droppe: () => drop(new Tape(0.16, 5), 0, 880, 1).peak(0.6).ends(0.0005),
  sug: () => new Tape(0.2, 6).tone({ d: 0.15, f: [[0, 640], [0.5, 430], [1, 300]], a: 0.006, k: 4 }).noise({ d: 0.12, f: [900, 400], type: 'lp', g: 0.12, a: 0.02, k: 4 }).peak(0.55).ends(),

  'traktor-start': () => {
    const t = new Tape(2.7, 7);
    t.noise({ d: 0.78, f: 620, q: 1.6, g: 0.5, a: 0.03, r: 0.08, am: 0.75, amHz: 8.5 }).tone({ d: 0.78, f: [118, 132], g: 0.4, a: 0.03, r: 0.08, h: [1, 0.6, 0.4, 0.2], am: 0.7, amHz: 8.5 });
    let at0 = 0.84, gap = 0.17;
    while (at0 < 2.45) { fire(t, at0, 0.95 * Math.min(1, (2.6 - at0) * 1.4) * (0.8 + t.r() * 0.3)); at0 += gap * (0.93 + t.r() * 0.14); gap = Math.max(0.082, gap * 0.9); }
    return t.filter('hp', 45).peak(0.75).ends(0.002, 0.1);
  },
  'tuta-epa': () => horn([hz(62), hz(65.9)], [1, 0.8, 0.65, 0.5, 0.35, 0.25, 0.18, 0.1], [[0, 0.17], [0.25, 0.42]]),
  'tuta-bil': () => horn([hz(68), hz(72)], [1, 0.55, 0.5, 0.3, 0.2, 0.12], [[0, 0.1], [0.16, 0.13]]),
  torkare: () => {
    const t = new Tape(1.05, 8);
    for (const [at0, a, b] of [[0, 700, 1300], [0.52, 1250, 650]]) {
      t.noise({ t: at0, d: 0.4, f: [a, b], q: 0.8, g: 0.45, a: 0.1, r: 0.15 });
      t.tone({ t: at0 + 0.17, d: 0.2, f: at0 ? [1650, 1240] : [1180, 1720], g: 0.17, a: 0.05, r: 0.09, h: [1, 0.35, 0.12], am: 0.5, amHz: 46 });
      t.noise({ t: at0 + 0.4, d: 0.03, f: 500, g: 0.4, k: 4 });
    }
    return t.peak(0.6).ends();
  },
  'kanon-start': () => {
    const t = new Tape(2.5, 9);
    t.noise({ d: 1.5, f: [[0, 170], [0.7, 620], [1, 1500]], q: 1.5, g: 0.75, a: 1.25, r: 0.12 }).tone({ d: 1.5, f: [[0, 58], [1, 124]], g: 0.3, a: 1, r: 0.2, h: [1, 0.5, 0.25] });
    t.noise({ t: 1.42, d: 0.95, f: [[0, 2300], [0.3, 3300], [1, 2600]], q: 0.6, g: 0.75, a: 0.05, k: 3 });
    [1.62, 1.79, 1.96, 2.13].forEach((x, i) => spray(t, x, 0.95 - i * 0.12, i));
    return t.peak(0.7).ends(0.002, 0.1);
  },
  'kanon-tick-1': () => spray(new Tape(0.12, 21), 0, 1, 0).peak(0.6).ends(0.0003),
  'kanon-tick-2': () => spray(new Tape(0.12, 22), 0, 1, 1).peak(0.6).ends(0.0003),
  'kanon-tick-3': () => spray(new Tape(0.12, 23), 0, 1, -1).peak(0.6).ends(0.0003),
  plask: () => {
    const t = new Tape(0.6, 10);
    t.noise({ d: 0.34, f: [[0, 700], [0.2, 2300], [1, 1500]], q: 0.7, g: 0.8, a: 0.008, k: 4.5 }).tone({ d: 0.14, f: [260, 130], g: 0.5, a: 0.004, k: 5 });
    for (let i = 0; i < 7; i++) drop(t, 0.09 + t.r() * 0.33, 520 + t.r() * 900, 0.3 * (0.4 + t.r()), 0.05 + t.r() * 0.05);
    return t.peak(0.65).ends();
  },
  skar: () => crackle(new Tape(0.2, 11).noise({ d: 0.15, f: [2300, 4800], q: 0.8, a: 0.04, k: 4, g: 0.7 }), 0.01, 0.1, 5, 1500, 4200, 0.5).peak(0.5).ends(),
  mynt: () => { const t = new Tape(0.6, 12); clink(t, 0, 2637, 0.8); clink(t, 0.07, 3136, 0.9); clink(t, 0.15, 2793, 0.55, 0.3); return knock(t, 0.0, 420, 0.25).filter('lp', 9000).peak(0.5).ends(0.0005, 0.05); },
  kaffe: () => {
    const t = new Tape(2, 13), T = 1.15;
    t.noise({ t: 0.03, d: T, f: [[0, 430], [1, 1080]], q: 2.6, g: 0.55, a: 0.09, r: 0.12, am: 0.4, amHz: 11 }).noise({ t: 0.03, d: T, f: 3200, q: 0.8, g: 0.07, a: 0.1, r: 0.12 });
    for (let i = 0; i < 30; i++) { const u = t.r(); drop(t, 0.05 + u * T, 380 + u * 560 + t.r() * 260, 0.2 * (0.4 + t.r()), 0.03 + t.r() * 0.04); }
    drop(t, T + 0.16, 820, 0.3, 0.07);
    clink(t, 1.46, 2050, 0.42, 0.16); clink(t, 1.56, 2720, 0.28, 0.2); knock(t, 1.46, 700, 0.25, 0.05);
    return t.peak(0.6).ends(0.002, 0.05);
  },
  ping: () => ring(new Tape(1.7, 14), { f: hz(76), a: 0.014, parts: [[1, 1, 1.5], [2, 0.09, 0.7], [3.01, 0.03, 0.3]] }).echo(0.31, 0.3, 0.3).peak(0.6).ends(0.001, 0.2),
  lacka: () => {
    const t = new Tape(1.6, 15);
    t.noise({ d: 1.45, f: [[0, 260], [0.4, 420], [1, 230]], q: 2.2, g: 0.45, a: 0.12, r: 0.35, am: 0.8, amHz: 6.2 });
    let x = 0.04; while (x < 1.35) { drop(t, x, 210 + t.r() * 330, 0.55 * (0.5 + 0.5 * t.r()), 0.06 + t.r() * 0.07); x += 0.05 + t.r() * 0.11; }
    return t.peak(0.65).ends(0.002, 0.08);
  },
  fel: () => { const t = new Tape(0.3, 16); knock(t, 0, 262, 0.9, 0.12); knock(t, 0.12, 220, 1, 0.14); return t.peak(0.65).ends(0.0005); },
  kista: () => knock(new Tape(0.22, 17).tone({ d: 0.16, f: [150, 95], a: 0.004, k: 6, h: [1, 0.4] }), 0.0, 410, 0.35).peak(0.7).ends(0.0005),
  glitter: () => {
    const t = new Tape(1.1, 18);
    for (let i = 0; i < 14; i++) ring(t, { t: i * 0.045 + t.r() * 0.03, f: hz([93, 96, 98, 100, 103, 105][Math.floor(t.r() * 6)]), g: 0.3 * (1 - i / 18), a: 0.002, parts: [[1, 1, 0.35], [2.76, 0.12, 0.1]] });
    return t.filter('lp', 9000).peak(0.45).ends(0.001, 0.1);
  },
  vintervind: () => new Tape(3.4, 19).noise({ d: 3.3, f: [[0, 520], [0.35, 1250], [0.65, 800], [1, 480]], q: 3.2, a: 1.1, r: 1.5 }).noise({ d: 3.3, f: 5200, q: 0.8, g: 0.08, a: 1.4, r: 1.5 }).peak(0.45).ends(),
  bjallra: () => { const t = new Tape(0.35, 20); for (const [r1, g] of [[1, 1], [1.13, 0.7], [1.31, 0.5], [1.5, 0.4]]) ring(t, { f: 3300 * r1, g, a: 0.002, parts: [[1, 1, 0.22]] }); return t.peak(0.45).ends(); },

  fro: () => crackle(new Tape(0.42, 30).noise({ d: 0.36, f: [4800, 3000], q: 0.7, g: 0.25, a: 0.08, k: 3 }), 0.02, 0.32, 34, 2600, 7000, 0.6).peak(0.45).ends(),

  // the animals
  grodan: () => {
    const t = new Tape(0.62, 24);
    for (const [at0, d, f] of [[0, 0.2, 172], [0.27, 0.27, 150]]) t.voice({ t: at0, d, f: [[0, f], [0.3, f * 1.16], [1, f * 0.9]], g: 1, a: 0.02, k: 1.5, r: 0.06, rough: 0.75, roughHz: 34, open: 0.35, form: [[[[0, 520], [0.4, 860], [1, 600]], 4, 1], [1750, 5, 0.5]] });
    return t.filter('hp', 160).peak(0.65).ends();
  },
  'and-kvack': () => {
    const t = new Tape(0.75, 25);
    [[0, 0.17, 1], [0.21, 0.15, 0.8], [0.41, 0.13, 0.55], [0.58, 0.11, 0.35]].forEach(([at0, d, g]) => t.voice({ t: at0, d, f: [[0, 250], [0.2, 300], [1, 215]], g, a: 0.012, r: 0.05, open: 0.28, breath: 0.12, rough: 0.25, roughHz: 60, form: [[[[0, 700], [0.25, 1250], [1, 850]], 5, 1], [2250, 6, 0.6], [3100, 6, 0.25]] }));
    return t.filter('hp', 300).peak(0.6).ends();
  },
  katt: () => new Tape(0.85, 26).voice({ d: 0.78, f: [[0, 440], [0.22, 640], [0.55, 600], [1, 370]], a: 0.07, r: 0.25, breath: 0.03, open: 0.55, form: [[[[0, 420], [0.35, 1050], [0.7, 850], [1, 480]], 4, 1], [[[0, 2300], [0.35, 1750], [1, 950]], 6, 0.55], [3400, 6, 0.12]] }).filter('lp', 4200).peak(0.55).ends(0.002, 0.05),
  honan: () => {
    const t = new Tape(1, 27), cluck = (at0, d, f, g) => t.voice({ t: at0, d, f, g, a: 0.012, r: 0.035, open: 0.4, breath: 0.1, form: [[[[0, 800], [0.4, 1250], [1, 900]], 4, 1], [2500, 6, 0.35]] });
    cluck(0, 0.075, [330, 270], 0.7); cluck(0.17, 0.07, [340, 280], 0.6); cluck(0.33, 0.075, [330, 260], 0.7); cluck(0.52, 0.3, [[0, 380], [0.3, 590], [1, 430]], 1);
    return t.filter('hp', 250).peak(0.6).ends();
  },
  ko: () => new Tape(2.2, 28).voice({ d: 2.1, f: [[0, 112], [0.18, 152], [0.7, 146], [1, 98]], a: 0.22, r: 0.6, breath: 0.04, open: 0.45, rough: 0.12, roughHz: 24, form: [[[[0, 250], [0.3, 560], [0.75, 500], [1, 300]], 3, 1], [[[0, 750], [0.3, 1020], [1, 700]], 5, 0.5], [2300, 4, 0.08]] }).filter('lp', 1700).peak(0.65).ends(0.002, 0.08),
  aska: () => {
    const t = new Tape(5.6, 29);
    t.noise({ d: 5.4, f: [[0, 260], [0.2, 170], [1, 75]], type: 'lp', q: 0.7, g: 0.9, a: 0.25, r: 3 });
    for (let i = 0; i < 9; i++) { const x = t.r() ** 1.5 * 3.2; t.noise({ t: 0.05 + x, d: 0.7 + t.r() * 1.3, f: [420 - x * 70, 90], type: 'lp', q: 0.8, g: 1.5 * (1 - x / 5) * (0.5 + t.r() * 0.6), a: 0.05 + t.r() * 0.1, k: 3.6 }); }
    return t.filter('hp', 42).peak(0.75).ends(0.01, 0.4);
  },
};

// ---- talk ---------------------------------------------------------------------
// Little murmured syllables. f = pitch, size = mouth (1 = grown man), soft = low-pass.
const VOICES = {
  garda: { f: 226, size: 1.14, breath: 0.07, soft: 2600 },
  bengtake: { f: 108, size: 0.94, breath: 0.05, soft: 1900 },
  monika: { f: 206, size: 1.12, breath: 0.03, soft: 3000 },
  yvonne: { f: 178, size: 1.08, breath: 0.12, soft: 2600 },
  studenter: { f: 196, size: 1.08, breath: 0.05, soft: 3000, choir: true },   // four people talking in each other's mouths
  valdemar: { f: 148, size: 1.0, breath: 0.05, soft: 2800 },
  epa: { f: 92, size: 0.92, breath: 0.08, soft: 1700 },
  berattare: { f: 124, size: 0.98, breath: 0.1, soft: 1500 },
};
const VOWELS = { a: [680, 1180], e: [440, 1850], i: [310, 2150], o: [400, 760], u: [340, 900], 'ö': [470, 1420], 'å': [430, 820], 'ä': [620, 1650], y: [310, 1950] };
const voiceOf = (who) => {
  if (VOICES[who]) return VOICES[who];
  let h = 7; for (const c of String(who || 'berattare')) h = (h * 31 + c.charCodeAt(0)) % 997;
  return { f: 110 + (h % 130), size: 0.95 + (h % 20) / 100, breath: 0.06, soft: 2400 };
};
const syllable = (v, vow) => () => {
  const [a, b] = VOWELS[vow];
  return new Tape(0.12, 60).voice({ d: 0.105, f: [[0, v.f * 0.97], [0.3, v.f * 1.05], [1, v.f * 0.96]], a: 0.016, r: 0.05, breath: v.breath, open: 0.5, form: [[[[0, a * v.size * 0.7], [0.35, a * v.size], [1, a * v.size * 0.9]], 4, 1], [b * v.size, 5, 0.6]] })
    .filter('lp', v.soft).filter('hp', 90).peak(0.6).ends(0.002, 0.012);
};

// ---- performances ---------------------------------------------------------------

const MAJ = [0, 2, 4, 7, 9], MIN = [0, 3, 5, 7, 10];
/** Pentatonic step above the tonic, placed in a comfortable octave. */
export function tone(E, step, base = 72) {
  const k = E.key || { root: 67, minor: false }, s = k.minor ? MIN : MAJ, o = Math.floor(step / 5);
  return base - 6 + ((((k.root - base + 6) % 12) + 12) % 12) + 12 * o + s[step - 5 * o];
}

let lastTalk = 0, talk = [];
const jit = (x) => 1 + (Math.random() - 0.5) * x;

export const ACTS = {
  klick: (E, t, o) => E.shot('klick', { t, vel: 0.3 * o.vel, rate: jit(0.06) }),
  tra: (E, t, o) => E.shot('tra', { t, vel: 0.36 * o.vel }),
  oppna: (E, t, o) => { E.shot('svep', { t, vel: 0.26 * o.vel }); E.note('harpa', tone(E, 0, 66), t + 0.03, 0.5, 0.36 * o.vel, E.near); E.note('harpa', tone(E, 3, 66), t + 0.1, 0.7, 0.4 * o.vel, E.near); },
  stang: (E, t, o) => { E.shot('svep', { t, vel: 0.2 * o.vel, rate: 0.8 }); E.note('harpa', tone(E, 3, 66), t, 0.3, 0.32 * o.vel, E.near); E.note('harpa', tone(E, 0, 66), t + 0.07, 0.5, 0.36 * o.vel, E.near); },
  papper: (E, t, o) => E.shot('papper', { t, vel: 0.5 * o.vel, rate: jit(0.1), room: 0.05 }),

  // one, two or three drops, climbing: the ear learns the amounts before the eye does
  'ruta-10': (E, t, o) => drops(E, t, o, [0]),
  'ruta-20': (E, t, o) => drops(E, t, o, [0, 2]),
  'ruta-30': (E, t, o) => drops(E, t, o, [0, 2, 3]),
  'ruta-0': (E, t, o) => { E.shot('sug', { t, vel: 0.32 * o.vel, rate: jit(0.04) }); E.shot('tra', { t: t + 0.05, vel: 0.12 * o.vel, rate: 0.8 }); },

  'traktor-start': (E, t, o) => E.shot('traktor-start', { t, vel: 0.5 * o.vel, pan: o.pan, room: 0.06 }),
  tuta: (E, t, o) => E.shot(o.variant === 'epa' || o.variant === 2 ? 'tuta-epa' : o.variant ? 'tuta-bil' : Math.random() < 0.5 ? 'tuta-epa' : 'tuta-bil', { t, vel: 0.24 * o.vel, pan: o.pan, rate: jit(0.05), room: 0.25 }),
  torkare: (E, t, o) => E.shot('torkare', { t, vel: 0.32 * o.vel, pan: o.pan, rate: jit(0.06) }),
  'kanon-start': (E, t, o) => E.shot('kanon-start', { t, vel: 0.36 * o.vel, pan: o.pan, room: 0.12 }),
  'kanon-tick': (E, t, o) => E.shot('kanon-tick-' + (1 + Math.floor(Math.random() * 3)), { t, vel: 0.4 * o.vel, pan: o.pan, room: 0.08 }),
  plask: (E, t, o) => E.shot('plask', { t, vel: 0.4 * o.vel, pan: o.pan, rate: jit(0.12), room: 0.1 }),

  // the harvest sweep: every tile is the next step of the ladder, past the top it plays on up there
  skord: (E, t, o) => {
    const s = Math.max(0, Math.floor(o.step || 0)), i = s < 13 ? s : [10, 12, 11, 13][s % 4];
    E.shot('skar', { t, vel: 0.34 * o.vel, rate: jit(0.25), pan: o.pan });
    E.note('kalimba', tone(E, i, 66), t + 0.01, 0.5, 0.42 * o.vel, E.near);
  },
  'skord-klar': (E, t, o) => {
    E.dip(t); E.shot('stamp', { t, vel: 0.5 * o.vel }); E.shot('tamburin', { t, vel: 0.2 * o.vel, room: 0.2 });
    [0, 2, 3, 5].forEach((s, i) => E.note('harpa', tone(E, s, 60), t + i * 0.035, 1.6, 0.6 * o.vel, E.near));
    [3, 5, 7].forEach((s, i) => E.note('kalimba', tone(E, s, 72), t + 0.12 + i * 0.1, i === 2 ? 1.4 : 0.5, 0.62 * o.vel, E.near));
  },
  topp: (E, t, o) => { E.dip(t, 0.6, 0.8); [0, 2, 3, 5, 7, 8].forEach((s, i) => E.note('speldosa', tone(E, s, 84), t + i * 0.055, 0.9, (0.28 + i * 0.04) * o.vel, E.near)); E.shot('glitter', { t: t + 0.24, vel: 0.3 * o.vel, room: 0.35 }); },
  mynt: (E, t, o) => E.shot('mynt', { t, vel: 0.36 * o.vel, rate: jit(0.08), room: 0.06 }),
  kaffe: (E, t, o) => E.shot('kaffe', { t, vel: 0.5 * o.vel, room: 0.05 }),
  larm: (E, t, o) => { for (const [x, s, v] of [[0, 3, 1], [0.24, 0, 0.9], [1.15, 3, 0.5], [1.39, 0, 0.45]]) E.shot('ping', { t: t + x, vel: 0.28 * v * o.vel, rate: hz(tone(E, s, 72)) / hz(76), room: 0.2 }); },
  'boj-ping': (E, t, o) => E.shot('ping', { t, vel: 0.3 * o.vel, rate: hz(tone(E, 2, 74)) / hz(76), pan: o.pan, room: 0.3 }),
  lacka: (E, t, o) => E.shot('lacka', { t, vel: 0.55 * o.vel, pan: o.pan }),

  'bestallning-ny': (E, t, o) => {
    E.shot('tra', { t, vel: 0.3 * o.vel, rate: 0.82 }); E.shot('tra', { t: t + 0.13, vel: 0.36 * o.vel, rate: 0.86 });
    E.shot('papper', { t: t + 0.3, vel: 0.22 * o.vel, rate: 1.3 });
    E.note('kalimba', tone(E, 3, 72), t + 0.34, 0.3, 0.55 * o.vel, E.near); E.note('kalimba', tone(E, 5, 72), t + 0.48, 1.1, 0.6 * o.vel, E.near);
  },
  'bestallning-klar': (E, t, o) => {
    E.dip(t); [[0, 3], [0.11, 4], [0.22, 5], [0.42, 7]].forEach(([x, s]) => E.note('kalimba', tone(E, s, 72), t + x, x > 0.4 ? 1.5 : 0.4, 0.66 * o.vel, E.near));
    [0, 2, 3].forEach((s, i) => E.note('harpa', tone(E, s, 60), t + 0.42 + i * 0.03, 1.6, 0.55 * o.vel, E.near)); E.shot('mynt', { t: t + 0.62, vel: 0.24 * o.vel });
  },
  // a shrug, not a funeral
  'bestallning-miss': (E, t, o) => { [[0, 2], [0.2, 1], [0.44, 3 - 5]].forEach(([x, s]) => E.note('piano', tone(E, s, 66), t + x, x > 0.4 ? 1 : 0.24, 0.6 * o.vel, E.near)); E.shot('tra', { t: t + 0.44, vel: 0.2 * o.vel, rate: 0.6 }); },

  'stjarna-1': (E, t, o) => star(E, t, o, [0, 3, 5], 0),
  'stjarna-2': (E, t, o) => star(E, t, o, [2, 5, 7], 0.12),
  'stjarna-3': (E, t, o) => star(E, t, o, [3, 7, 10], 0.34),

  vinter: (E, t, o) => {
    E.shot('vintervind', { t, vel: 0.4 * o.vel, room: 0.2 });
    [7, 5, 3, 5, 2, 0].forEach((s, i) => E.note('speldosa', tone(E, s, 80), t + 0.5 + i * 0.24, 1.6, (0.55 - i * 0.03) * o.vel, E.near));
    [0.5, 0.98, 1.46, 1.94].forEach((x, i) => E.shot('bjallra', { t: t + x, vel: 0.14 * o.vel * (1 - i * 0.15), room: 0.3 }));
  },
  kop: (E, t, o) => { E.shot('kista', { t, vel: 0.42 * o.vel }); E.shot('mynt', { t: t + 0.1, vel: 0.3 * o.vel }); [0, 3, 5].forEach((s, i) => E.note('kalimba', tone(E, s, 72), t + 0.12 + i * 0.07, 0.7, 0.5 * o.vel, E.near)); },
  angra: (E, t, o) => { E.shot('svep', { t, vel: 0.24 * o.vel, rate: 0.7 }); [3, 1].forEach((s, i) => E.note('kalimba', tone(E, s, 66), t + i * 0.09, 0.4, 0.42 * o.vel, E.near)); },

  grodan: (E, t, o) => E.shot('grodan', { t, vel: 0.42 * o.vel, pan: o.pan, rate: jit(0.12), room: 0.15 }),
  'and-kvack': (E, t, o) => E.shot('and-kvack', { t, vel: 0.36 * o.vel, pan: o.pan, rate: jit(0.12), room: 0.15 }),
  katt: (E, t, o) => E.shot('katt', { t, vel: 0.3 * o.vel, pan: o.pan, rate: jit(0.14), room: 0.08 }),
  honan: (E, t, o) => E.shot('honan', { t, vel: 0.26 * o.vel, pan: o.pan, rate: jit(0.14), room: 0.08 }),
  ko: (E, t, o) => E.shot('ko', { t, vel: 0.42 * o.vel, pan: o.pan, rate: jit(0.12), room: 0.3 }),
  aska: (E, t, o) => { E.dip(t, 0.7, 2.5); E.shot('aska', { t, vel: 0.75 * o.vel, pan: o.pan || (Math.random() - 0.5) * 0.8, rate: jit(0.15), room: 0.25 }); },
  fel: (E, t, o) => E.shot('fel', { t, vel: 0.5 * o.vel }),

  // the names the dialogs and the planner use
  knapp: (E, t, o) => ACTS.klick(E, t, o),
  nej: (E, t, o) => ACTS.fel(E, t, o),
  prat: (E, t, o) => ACTS.sag(E, t, o),
  droppe: (E, t, o) => drops(E, t, o, [Math.min(9, o.step ?? 2)]),
  flytta: (E, t, o) => { E.shot('svep', { t, vel: 0.14 * o.vel, rate: 1.2 }); E.shot('tra', { t: t + 0.07, vel: 0.3 * o.vel, rate: 0.9 }); },
  // seven small drops: somebody else filled in the week
  foresla: (E, t, o) => { E.shot('papper', { t, vel: 0.2 * o.vel, rate: 1.2 }); drops(E, t, { ...o, vel: o.vel * 0.6 }, [0, 1, 2, 3, 4, 5, 7], 0.055); },
  // off we go: a strum, and the old tractor clears its throat
  kor: (E, t, o) => { [0, 2, 3, 5].forEach((s, i) => E.note('harpa', tone(E, s, 60), t + i * 0.05, 1.2, 0.55 * o.vel, E.near)); E.shot('traktor-start', { t: t + 0.2, vel: 0.3 * o.vel, room: 0.1 }); },
  sa: (E, t, o) => { E.shot('fro', { t, vel: 0.5 * o.vel, rate: jit(0.15) }); E.shot('kista', { t: t + 0.3, vel: 0.24 * o.vel, rate: 1.2 }); },
  skorda: (E, t, o) => { for (let i = 0; i < 4; i++) E.shot('skar', { t: t + i * 0.07, vel: 0.3 * o.vel, rate: 0.9 + i * 0.1 }); },
  stampel: (E, t, o) => { E.shot('kista', { t, vel: 0.62 * o.vel }); E.shot('papper', { t: t + 0.05, vel: 0.26 * o.vel, rate: 1.4 }); },
  sack: (E, t, o) => { E.shot('kista', { t, vel: 0.44 * o.vel, rate: jit(0.12) * 0.75 }); E.shot('fro', { t: t + 0.02, vel: 0.24 * o.vel, rate: 0.8 }); },
  handelse: (E, t, o) => { E.shot('tra', { t, vel: 0.34 * o.vel, rate: 0.74 }); E.shot('tra', { t: t + 0.15, vel: 0.4 * o.vel, rate: 0.78 }); E.note('harpa', tone(E, 3, 66), t + 0.36, 0.9, 0.5 * o.vel, E.near); },
  fest: (E, t, o) => { ACTS['skord-klar'](E, t, o); [0, 0.33, 0.5, 0.67].forEach((x, i) => E.shot('tamburin', { t: t + 0.2 + x, vel: (i ? 0.16 : 0.22) * o.vel, room: 0.2 })); E.shot('glitter', { t: t + 0.5, vel: 0.24 * o.vel, room: 0.35 }); },

  /** opts.who, and either nothing (one syllable per call) or opts.text (a murmured line that follows the words). */
  sag: (E, t, o) => {
    const v = voiceOf(o.who), who = o.who || 'berattare';
    const one = (at, ch, bend) => {
      const vow = VOWELS[ch] ? ch : 'aeouöåä'[Math.floor(Math.random() * 7)], key = `sag:${who}:${vow}`;
      if (!E.recipes.has(key)) E.recipes.set(key, syllable(v, vow));
      return E.shot(key, { t: at, vel: 0.34 * o.vel * (0.8 + Math.random() * 0.3), rate: bend * jit(0.07) * (v.choir ? [0.84, 1, 1.12, 1.26][Math.floor(Math.random() * 4)] : 1), pan: o.pan, room: 0.03 });
    };
    if (!o.text) {
      if (t - lastTalk < 0.06 && t >= lastTalk) return;
      lastTalk = t;
      return one(t, String(o.char || '').toLowerCase(), 1);
    }
    for (const s of talk) { try { s.src.stop(t); } catch { /* it has already ended */ } }
    talk = [];
    // one syllable per vowel, a breath at every comma, the voice sinks at the full stop and rises at a question
    const s = String(o.text).toLowerCase(), q = /\?\s*$/.test(s);
    let x = t, n = 0;
    const total = (s.match(/[aeiouyåäö]+/g) || []).length;
    for (const m of s.matchAll(/([aeiouyåäö])[aeiouyåäö]*|[.,:?!]/g)) {
      if (!m[1]) { x += 0.13; continue; }
      const u = n / Math.max(1, total);
      const vox = one(x, m[1], (1.05 - 0.13 * u) * (q && u > 0.8 ? 1.22 : 1) * (n % 3 === 0 ? 1.04 : 1));
      if (vox) talk.push(vox);
      x += 0.088 + Math.random() * 0.035; n++;
      if (n >= 26) break;                                 // long speeches trail off, reading goes on in peace
    }
  },
  tyst: () => { for (const s of talk) { try { s.src.stop(); } catch { /* it has already ended */ } } talk = []; },
};

function drops(E, t, o, steps, gap = 0.075) {
  steps.forEach((s, i) => {
    const m = tone(E, s, 78), x = t + i * gap, v = (0.6 + Math.min(i, 3) * 0.04) * o.vel;
    E.shot('droppe', { t: x, vel: 0.46 * v, rate: hz(m) / 880 * jit(0.02), pan: o.pan, room: 0.12 });
    E.note('kalimba', m + 12, x + 0.012, 0.28, 0.2 * v, E.near);      // an octave up, or the two would cancel each other
  });
}
function star(E, t, o, chord, glitter) {
  E.dip(t, 0.5, 1.4);
  E.shot('droppe', { t, vel: 0.4 * o.vel, rate: hz(tone(E, chord[0], 72)) / 880, room: 0.2 });
  chord.forEach((s, i) => { E.note('speldosa', tone(E, s, 78), t + 0.06 + i * 0.06, 1.8, 0.5 * o.vel, E.near); E.note('harpa', tone(E, s, 66), t + 0.06 + i * 0.06, 1.4, 0.42 * o.vel, E.near); });
  if (glitter) E.shot('glitter', { t: t + 0.22, vel: glitter * o.vel, room: 0.35 });
}
