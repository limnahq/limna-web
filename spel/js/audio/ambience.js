// The farm around the tune: wind, rain, river, engines and sprinklers as quiet
// loops, birds and bells as single calls. scene() describes what is going on,
// step() makes it sound.
//
// A day in the game lasts three seconds, so calls are tied to the moment the
// light changes (one blackbird phrase per dawn) with real-time pauses between
// them. When the clock stands still at five in the morning the birds just go on.
import { SR, Tape, ring, rng, hz } from './dsp.js';
import { RIVER, POND, YARD, FIELDS, NEIGHBOUR_FIELD } from '../data/map.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ramp = (x, a, b) => clamp((x - a) / (b - a));      // also downhill, when b < a

// ---- loops -------------------------------------------------------------------

export const LOOPS = {
  // slow gusts through birch leaves; the gusts fit the loop exactly
  vind: () => {
    const L = 9, t = new Tape(L + 0.6, 71).noise({ d: L + 0.6, f: 330, q: 0.6, g: 1.5, a: 0.001, r: 0.001 }), u = new Tape(L + 0.6, 72).noise({ d: L + 0.6, f: 3000, q: 0.5, g: 0.42, a: 0.001, r: 0.001 });
    t.loop(0.6); u.loop(0.6);
    const n = t.d.length, W = Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const x = i / n, gust = 0.55 + 0.25 * Math.sin(W * x * 2 + 1) + 0.2 * Math.sin(W * x * 3 + 4);
      t.d[i] = t.d[i] * (0.5 + gust * 0.6) + u.d[i] * gust * gust * (0.8 + 0.2 * Math.sin(W * x * 41));
    }
    t.wrap = true;
    return t.peak(0.6);
  },
  // drops on broad leaves over a soft hiss
  regn: () => {
    const L = 7, base = new Tape(L + 0.5, 73).noise({ d: L + 0.5, f: 2300, q: 0.45, g: 0.2, a: 0.001, r: 0.001 }).loop(0.5), t = new Tape(L, 74, true);
    t.d.set(base.d.subarray(0, t.d.length));
    for (let i = 0; i < 520; i++) t.noise({ t: t.r() * L, d: 0.008 + t.r() * 0.014, f: 1700 + t.r() * 3800, q: 2, g: 0.5 * t.r() ** 2 + 0.06, a: 0.001, k: 4 });
    for (let i = 0; i < 120; i++) t.tone({ t: t.r() * L, d: 0.03 + t.r() * 0.03, f: [650 + t.r() * 700, 560], g: 0.16 * t.r(), a: 0.002, k: 5 });
    return t.peak(0.6);
  },
  // the river: hundreds of small bubbles over stones
  porl: () => {
    const L = 7, base = new Tape(L + 0.5, 75).noise({ d: L + 0.5, f: 850, q: 0.6, g: 0.16, a: 0.001, r: 0.001 }).loop(0.5), t = new Tape(L, 76, true);
    t.d.set(base.d.subarray(0, t.d.length));
    for (let i = 0; i < 260; i++) { const f = 320 + 1300 * t.r() ** 1.7; t.tone({ t: t.r() * L, d: 0.035 + t.r() * 0.07, f: [f * 0.85, f * (1.15 + t.r() * 0.4)], g: 0.05 + 0.3 * t.r() ** 2, a: 0.006, k: 4 }); }
    return t.filter('lp', 3600).peak(0.6);
  },
  // the jet itself, far enough away to be a hush
  spruta: () => { const t = new Tape(5.5, 77).noise({ d: 5.5, f: 3300, q: 0.5, a: 0.001, r: 0.001, am: 0.25, amHz: 2 }).filter('lp', 5200).loop(0.5); t.wrap = true; return t.peak(0.6); },
  // an old two-cylinder that has never been in a hurry
  motor: () => {
    const L = 2.4, t = new Tape(L, 78, true), n = 26;
    for (let i = 0; i < n; i++) {
      const x = (i / n) * L + (i % 2 ? 0.009 : 0), g = (i % 2 ? 0.82 : 1) * (0.9 + 0.2 * t.r());
      t.tone({ t: x, d: 0.1, f: [104, 66], g, a: 0.006, k: 4.5, h: [1, 0.55, 0.3, 0.12] }).noise({ t: x, d: 0.05, f: 480, q: 0.9, g: 0.4 * g, a: 0.005, k: 4 });
    }
    return t.filter('hp', 50).filter('lp', 1500).peak(0.6);
  },
  // vårtbitare: two of them, one near and steady, one further off that stops to listen
  syrsor: () => {
    const L = 6, t = new Tape(L, 79, true), W = Math.PI * 2;
    const a = new Tape(L + 0.3, 80).noise({ d: L + 0.3, f: 7400, q: 5, a: 0.001, r: 0.001 }).loop(0.3), b = new Tape(L + 0.3, 81).noise({ d: L + 0.3, f: 5600, q: 7, a: 0.001, r: 0.001 }).loop(0.3);
    const n = t.d.length;
    for (let i = 0; i < n; i++) {
      const s = i / SR, x = i / n, p = (s * 11) % 1, pair = (p < 0.3 ? Math.sin(Math.PI * p / 0.3) : 0) + (p > 0.4 && p < 0.72 ? 0.8 * Math.sin(Math.PI * (p - 0.4) / 0.32) : 0);
      const swell = 0.7 + 0.3 * Math.sin(W * x * 2), q = (s * 4.5) % 1, on = clamp(Math.sin(W * x * 2 + 2) * 6), tsi = q < 0.35 ? Math.sin(Math.PI * q / 0.35) ** 2 : 0;
      t.d[i] = a.d[i] * pair * swell * 0.8 + b.d[i] * tsi * on;
    }
    return t.peak(0.5);
  },
};

// ---- calls -------------------------------------------------------------------

const whistle = (t, at0, d, f, g, h = [1, 0.06, 0.015]) => t.tone({ t: at0, d, f, g, a: Math.min(0.03, d * 0.3), r: Math.min(0.05, d * 0.4), h });
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];

// Blackbird: a few slow flute notes that belong together, and a scratchy little afterthought.
// The notes come from a pentatonic scale so that a phrase never argues with the tune.
const koltrast = (seed) => () => {
  const t = new Tape(2.7, 900 + seed), r = t.r;
  let x = 0.02, k = 2 + Math.floor(r() * 4);
  const n = 4 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const f = hz(93 + PENTA[k]), d = 0.11 + r() * 0.22, bend = r();
    whistle(t, x, d, bend < 0.4 ? [[0, f * 0.93], [0.35, f], [1, f]] : bend < 0.7 ? [[0, f], [0.6, f], [1, f * 0.9]] : [[0, f], [0.5, f * 1.06], [1, f]], 0.8 + r() * 0.2);
    x += d + 0.03 + r() * 0.08;
    k = clamp(k + [-3, -2, -1, 1, 2, 3][Math.floor(r() * 6)], 0, 7);
  }
  for (let i = 0, m = 5 + Math.floor(r() * 5); i < m && x < 2.5; i++) { const f = 3600 + r() * 2200; whistle(t, x, 0.03 + r() * 0.03, [f, f * (0.75 + r() * 0.5)], 0.22); x += 0.045 + r() * 0.03; }
  return t.echo(0.19, 0.25, 0.16).peak(0.5).ends(0.002, 0.05);
};
// Skylark: high, tireless, a long way up.
const larka = (seed) => () => {
  const t = new Tape(5.2, 920 + seed), r = t.r;
  let x = 0.05;
  while (x < 4.8) {
    const f = 3000 + r() * 1900, up = r() < 0.5 ? 1.22 : 0.8, d = 0.035 + r() * 0.04, m = 3 + Math.floor(r() * 7);
    for (let i = 0; i < m && x < 4.95; i++) { whistle(t, x, d, [f, f * up], (0.5 + 0.5 * r()) * Math.sin(Math.PI * clamp(x / 5)) ** 0.5, [1, 0.03]); x += d + 0.018; }
  }
  return t.peak(0.35).ends(0.01, 0.2);
};
// Great tit: a small pump that needs oil.
const talgoxe = (seed) => () => {
  const t = new Tape(1.6, 940 + seed), a = 4300 - seed * 260, b = 3300 - seed * 120;
  for (let i = 0; i < 4 + seed; i++) { whistle(t, 0.02 + i * 0.27, 0.09, [a * 1.02, a], 0.6); whistle(t, 0.02 + i * 0.27 + 0.115, 0.12, [b, b * 0.98], 0.8); }
  return t.peak(0.35).ends(0.002, 0.05);
};

const range = (n, f) => Object.fromEntries(Array.from({ length: n }, (_, i) => f(i)));
export const CALLS = {
  ...range(6, (i) => [`koltrast-${i}`, koltrast(i)]),
  ...range(2, (i) => [`larka-${i}`, larka(i)]),
  ...range(2, (i) => [`talgoxe-${i}`, talgoxe(i)]),
  // cuckoo over the river: a falling third
  gok: () => { const t = new Tape(2.6, 960); for (const x of [0, 1.25]) { whistle(t, x + 0.02, 0.2, [hz(76) * 1.01, hz(76)], 0.8, [1, 0.12]); whistle(t, x + 0.42, 0.34, [hz(72) * 1.01, hz(72)], 1, [1, 0.12]); } return t.peak(0.4).ends(0.002, 0.05); },
  // tawny owl, two fields away
  uggla: () => { const t = new Tape(3, 961), v = 0.012; t.tone({ t: 0.02, d: 0.62, f: [[0, 560], [0.3, 640], [1, 590]], g: 0.8, a: 0.12, r: 0.2, h: [1, 0.1] }); t.tone({ t: 1.35, d: 1.45, f: [[0, 590], [0.15, 640], [1, 560]], g: 1, a: 0.1, r: 0.5, h: [1, 0.1], vib: v * 2, vibHz: 11, am: 0.45, amHz: 11 }); return t.peak(0.4).ends(0.004, 0.1); },
  // the white church on the hill
  klocka: () => ring(new Tape(5, 962), { f: 262, a: 0.004, parts: [[0.5, 0.5, 6], [1, 0.7, 4.2], [1.19, 0.6, 3.4], [1.5, 0.25, 2.4], [2, 0.9, 2.6], [2.52, 0.3, 1.4], [3.01, 0.25, 1], [4.1, 0.15, 0.6]] }).filter('lp', 1900).peak(0.5).ends(0.002, 0.6),
};

// ---- the scene -----------------------------------------------------------------

const riverPts = RIVER.pts, spots = Object.fromEntries([...FIELDS, NEIGHBOUR_FIELD].map((f) => [f.id, { x: f.rect.x + f.rect.w / 2, y: f.rect.y + f.rect.h / 2 }]));
const yard = { x: YARD.x + YARD.w / 2, y: YARD.y + YARD.h / 2 }, church = { x: 6, y: 1.5 };

export class Ambience {
  constructor(E) {
    this.E = E; this.r = rng(5); this.layers = new Map(); this.s = null; this.due = {}; this.was = {}; this.bell = null; this.lastTick = 0; this.jet = { level: 1, pan: 0.15 };
  }

  /** What the conductor wants to know. Without a scene it is simply day. */
  look() { return this.s ? { night: this.s.night, dry: this.s.dry } : { night: 0, dry: 0 }; }

  /** How loud something at (x, y) is, and from where. */
  hear(p, reach = 1) {
    const v = this.view, d = Math.hypot(p.x - v.x, p.y - v.y) / (v.r * reach);
    return { level: (1 / (1 + d * d * 2.2)) * v.near, pan: clamp(((p.x - p.y) - (v.x - v.y)) / (v.r * 2.2), -0.8, 0.8) };
  }

  scene(world, view) {
    let v = view || {};
    const w = world || {};
    if (!world && !view) { this.s = null; this.mix(); return; }
    if (v.z && v.w) {                       // the scene's own camera: world pixels, device pixels per art pixel
      const across = v.w / v.z / 32;        // tiles on screen
      v = { x: v.x / 32 + v.y / 16, y: v.y / 16 - v.x / 32, r: Math.max(7, across * 0.75), zoom: 1 + 3 * ramp(across, 40, 10) };
    }
    const zoom = v.zoom ?? 2;
    this.view = { x: v.x ?? 27, y: v.y ?? 26, r: v.r ?? clamp(44 / zoom, 9, 40), near: 0.6 + 0.4 * ramp(zoom, 1, 4) };
    const we = w.weather || {}, h = v.hour ?? w.hour ?? 12, winter = w.season === 'vinter';
    const night = typeof v.night === 'boolean' ? +v.night : clamp(1 - ramp(h, 4.2, 5.6) + ramp(h, 20.6, 22));
    const near = (list, reach) => { let level = 0, pan = 0; for (const p of list) { const q = this.hear(p, reach); level += q.level; pan += q.pan * q.level; } return { n: list.length, level: Math.min(1.3, level), pan: level ? pan / level : 0 }; };
    const jets = (w.machines || []).filter((m) => m.spraying).map((m) => ({ x: m.x, y: m.y }));
    if (w.neighbour?.spraying) jets.push(spots.granne);
    const tr = (w.tractors || []).filter((t) => t.moving);
    const jet = near(jets, 1.4), tractor = near(tr, 1);
    if (v.jets !== undefined && !jets.length) { jet.n = v.jets; jet.level = Math.min(1.2, v.jets * 0.7); }
    if (v.tractors !== undefined && !tr.length) { tractor.n = v.tractors; tractor.level = Math.min(1, v.tractors * 0.6); }
    let river = { level: 0, pan: 0 };
    for (let i = 0; i + 1 < riverPts.length; i++) for (const k of [0, 0.5]) { const p = this.hear({ x: riverPts[i][0] * (1 - k) + riverPts[i + 1][0] * k, y: riverPts[i][1] * (1 - k) + riverPts[i + 1][1] * k }, 0.8); if (p.level > river.level) river = p; }
    const pond = this.hear({ x: POND.cx, y: POND.cy }), home = this.hear(yard);
    const drips = (w.fields || []).filter((f) => f.water && f.drip).length;
    this.s = {
      h, night, winter, dry: w.dryness || 0, rain: v.rain ?? we.rain ?? 0, wind: v.wind ?? we.wind ?? 2, storm: !!we.storm, temp: we.temp ?? 18,
      jet, tractor, river: { ...river, flow: w.river ?? 1 }, pond: { ...pond, water: w.pond?.level ?? 1 }, home, church: this.hear(church, 2), drips,
      dawn: ramp(h, 3.2, 4) * (1 - ramp(h, 6.8, 7.8)), dusk: ramp(h, 18.6, 19.4) * (1 - ramp(h, 21.4, 22)), noon: ramp(h, 8, 9.5) * (1 - ramp(h, 15.5, 17)), day: ramp(h, 5.4, 6.5) * (1 - ramp(h, 19, 20.5)),
      hens: (w.owned || []).includes('hons'), spring: !winter && (w.week ?? 1) < 2, sunday: w.night === 6, weekId: `${w.year}-${w.week}`,
    };
    this.jet = { level: jet.level, pan: jet.pan };
    this.mix();
  }

  /** Level per loop, 0 = the loop is taken down after a while. */
  mix() {
    const s = this.s, want = {};
    if (s) {
      const dryLeaves = 1 + 0.25 * s.dry;
      want.vind = [(0.05 + 0.4 * ramp(s.wind, 1, 11)) * (s.winter ? 0.7 : dryLeaves), 0, 0.9 + 0.25 * ramp(s.wind, 2, 12)];
      want.regn = [0.32 * s.rain ** 0.6 * (s.winter ? 0 : 1), 0, 1];
      want.porl = [0.26 * s.river.level * (s.winter ? 0.3 : 0.25 + 0.75 * s.river.flow), s.river.pan, 1.08 - 0.12 * s.river.flow];
      want.spruta = [0.1 * s.jet.level, s.jet.pan, 1];
      want.motor = [0.32 * s.tractor.level, s.tractor.pan, 1.08];
      want.syrsor = [s.winter ? 0 : 0.11 * s.night * (1 - ramp(s.rain, 0, 0.3)) * ramp(s.temp, 7, 13), 0.35, 1];
    }
    const { E } = this, t = E.now;
    for (const [k, [level, pan, rate]] of Object.entries(want)) {
      let L = this.layers.get(k);
      if (!L) { if (level < 0.006) continue; L = E.loop(k); L.src.playbackRate.value = rate; this.layers.set(k, L); }
      if (Math.abs((L.to ?? 0) - level) > 0.004) { L.g.gain.setTargetAtTime(level, t, k === 'motor' ? 0.25 : 0.45); L.to = level; }
      if (L.pan.pan && Math.abs((L.at ?? 0) - pan) > 0.03) { L.pan.pan.setTargetAtTime(pan, t, 0.2); L.at = pan; }
      if (Math.abs((L.rate ?? rate) - rate) > 0.02) L.src.playbackRate.setTargetAtTime(rate, t, 0.4);
      L.rate = rate;
    }
    for (const [k, L] of this.layers) {
      if (want[k] && want[k][0] >= 0.006) { L.quiet = 0; continue; }
      if (!want[k] && L.to) { L.g.gain.setTargetAtTime(0, t, 0.4); L.to = 0; }
      L.quiet ||= t;
    }
  }
  /** Loops nobody has heard for a while are taken down. */
  sweep(now) { for (const [k, L] of this.layers) if (L.quiet && now - L.quiet > 6) { L.stop(now); this.layers.delete(k); } }

  /** One tick of the impact sprinkler. The conductor calls this in tempo. */
  tick(t, w = 1, back = false, turn = 0) {
    const j = this.s ? this.jet : { level: 0.75, pan: 0.15 };
    this.lastTick = t;
    if (j.level < 0.03) return;
    const a = Math.sin(turn * Math.PI * 2);      // the arm swings from side to side, and away from us and back
    this.E.shot('kanon-tick-' + (back ? 3 : w > 0.8 ? 1 : 2), { t: Math.max(this.E.now, t), vel: 0.3 * w * Math.min(1, j.level * 1.2) * (0.86 + 0.14 * Math.cos(turn * Math.PI * 2)), pan: clamp(j.pan + a * 0.22, -1, 1), rate: back ? 1.14 : 1, out: this.E.nature, room: 0.06 });
  }

  /** Called ~10 times a second. spu = length of an eighth in the piece that ticks for us, 0 when nobody does. */
  step(now, until, ticking) {
    const s = this.s;
    this.sweep(now);
    if (!s) return;
    // the sprinkler keeps time by itself when the band rests
    if (!ticking && s.jet.n > 0) {
      const gap = 0.35;
      if (this.lastTick < now - 1) { this.lastTick = now + 0.05; this.count = 0; }
      while (this.lastTick + gap < until) {
        const c = this.count = ((this.count || 0) + 1) % 32;
        if (c === 0) for (let k = 0; k < 4; k++) this.tick(this.lastTick + (k ? gap / 4 : gap), 0.4, true);   // the rush back
        else this.tick(this.lastTick + gap, c % 2 ? 0.7 : 0.95, false, c / 32);
      }
    }
    const say = (id, on, [a, b], first, play) => {
      const rise = on > 0.25 && !(this.was[id] > 0.25); this.was[id] = on;
      if (on <= 0.25) return;
      const due = this.due[id];
      if (due === undefined || (rise && now > (this.last?.[id] ?? -99) + 4)) this.due[id] = this.r() < first ? now + this.r() * 0.35 : now + a * this.r() + 1;
      if (now < this.due[id]) return;
      this.due[id] = now + a + (b - a) * this.r();
      (this.last ||= {})[id] = now;
      play(on);
    };
    const { E } = this, dryAir = 1 - ramp(s.rain, 0.05, 0.4), life = s.winter ? 0 : dryAir, side = () => (this.r() - 0.5) * 1.4;
    const key = () => { const d = (((E.key?.root ?? 67) - 93) % 12 + 18) % 12 - 6; return 2 ** (d / 12); };        // sing in the key of the tune
    const call = (name, n, vel, o = {}) => E.shot(n ? `${name}-${Math.floor(this.r() * n)}` : name, { vel, pan: side(), out: E.nature, room: 0.3, ...o });

    say('koltrast', Math.max(s.dawn, s.dusk) * life, [6, 13], 0.75, (v) => call('koltrast', 6, 0.2 * v, { rate: key() }));
    say('larka', s.noon * life * (1 - ramp(s.wind, 7, 11)), [11, 24], 0.4, (v) => call('larka', 2, 0.13 * v, { rate: 0.94 + this.r() * 0.12 }));
    say('talgoxe', Math.max(s.day, s.dawn * 0.8) * dryAir, s.winter ? [14, 30] : [9, 22], 0.3, () => call('talgoxe', 2, 0.1, { rate: 0.94 + this.r() * 0.12 }));
    say('gok', s.spring ? Math.max(s.dawn, s.day * 0.6) * life : 0, [22, 55], 0.12, () => call('gok', 0, 0.09, { rate: key() > 1.2 ? key() / 2 : key(), room: 0.6, pan: -0.5 }));
    say('uggla', s.night * dryAir * (s.night > 0.9 ? 1 : 0), [22, 50], 0.12, () => call('uggla', 0, 0.075, { room: 0.7, rate: 0.96 + this.r() * 0.08 }));
    say('grodan', life * s.night * s.pond.water * ramp(s.pond.level, 0.25, 0.7), [4, 11], 0.4, () => call('grodan', 0, 0.12 * s.pond.level, { pan: s.pond.pan, rate: 0.9 + this.r() * 0.3 }));
    say('ko', s.day * dryAir, [24, 60], 0.1, () => call('ko', 0, 0.075, { room: 0.6, pan: 0.6 }));
    say('honan', s.hens && !s.winter ? Math.max(s.day, s.dawn) * ramp(s.home.level, 0.2, 0.6) * dryAir : 0, [5, 14], 0.35, () => call('honan', 0, 0.12 * s.home.level, { pan: s.home.pan, rate: 0.9 + this.r() * 0.25, room: 0.1 }));
    say('aska', s.storm ? 1 : 0, [8, 16], 0, () => call('aska', 0, 0.3, { rate: 0.8 + this.r() * 0.25 }));
    // Sunday service: once a week, five strokes, whoever goes
    if (s.sunday && s.h > 6.5 && s.h < 13 && this.bell !== s.weekId) {
      this.bell = s.weekId;
      for (let i = 0; i < 5; i++) E.shot('klocka', { t: now + 0.1 + i * 1.45, vel: (0.1 + 0.08 * s.church.level) * (i === 4 ? 0.7 : 1), pan: s.church.pan, rate: i % 2 ? 0.891 : 1, out: E.nature, room: 0.5 });
    }
  }

  stop(t) { for (const L of this.layers.values()) L.stop(t); this.layers.clear(); }
}
