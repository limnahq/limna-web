// Water, weather, particles and light. Everything is drawn at art resolution.
//
//   const fx = createFx({ reduced })
//   per frame:  fx.jet(...) for every nozzle that is on   (any order)
//               fx.update(dt, world, view)                (dt = real seconds, view = {x, y, w, h} in world px)
//               terrain -> fx.drawGround(g, view, world) -> sprites -> fx.drawAir(g, view, world)
//               fx.drawScreen(g, view.w, view.h, world, lights)
//
// JETS   fx.jet(id, { kind, x, y, z, dir, sweep, power, wind, active })     x, y in tiles, z = nozzle height in px
//   'kanon' (default)  dir = middle of the sector, 0..3 as everywhere (fractions allowed), sweep = sector in
//                      radians (default half a circle, 0 = fixed). range = tiles (default 3.6).
//   'ramp'             x, y = middle of the boom, dir = the way it travels, width = tiles (default 5).
//   'dropp'            x, y, w, h = the field rect in tiles.
//   Stop calling it (or active: false) and the water already in the air finishes its flight.
//   fx.drawJet(g, id, view) between the sprites is optional: use it when a house stands in front of the water.
//   fx.jetAngle(id) -> tile-space angle of the nozzle right now, or null: turn the gun sprite with it.
//   fx.wetAt(x, y, r = 0.6) -> true when a jet is landing near that tile: cars that drive through get 'stank'.
//
// BURSTS fx.emit(kind, x, y, z, opts)   kinds and options: see EMIT below.
//   opts.to = { x, y } in view px (art px inside the canvas), opts.onHit(i) when a coin or crop arrives.
//
// LIGHTS drawScreen(..., [{ x, y, r, c, kind, dir, z, i }])   x, y in view px, r = radius in px
//   kind 'fonster' (soft round), 'lampa' (halo + pool on the ground z px below), 'stralkastare' (cone toward dir), 'eld'.
//   Lights only show when it is dark, so it is fine to pass them always.
import { Px, makeCanvas, noise2, vnoise, bayer } from './px.js';
import { PAL, mix, pack } from './palette.js';
import { scatter } from './nature.js';
import { MAP_W, MAP_H, groundAt, POND, RIVER } from '../data/map.js';

const { sin, cos, floor, round, min, max, abs, PI, sqrt } = Math;
const hypot = (a, b) => sqrt(a * a + b * b);                                   // Math.hypot is many times slower
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const mod = (a, n) => ((a % n) + n) % n;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const NONE = Object.freeze({});

// One table of random numbers: water looks random but costs no state and no Math.random per drop.
const HN = 2048;
const H = new Float32Array(HN);
for (let i = 0; i < HN; i++) H[i] = noise2(i, 17, 5);
const hh = (i) => H[i & (HN - 1)];

// ---- light of the day ----------------------------------------------------------
// [hour, multiply colour, added colour, night, sun].  sun = strength of direct light (cloud shadows, rainbow).
const SUMMER = [
  [0, 0x5468b0, 0x060a20, 1, 0],
  [2, 0x576cb2, 0x070b22, 1, 0],
  [3, 0x7078b8, 0x120c22, 0.8, 0],
  [4, 0xdcbcd4, 0x2a1436, 0.32, 0.05],
  [5, 0xfcdcc6, 0x20101a, 0.04, 0.35],
  [7, 0xfff0d2, 0x120c02, 0, 0.8],
  [9.5, 0xfffbf0, 0x040300, 0, 1],
  [12, 0xffffff, 0x000000, 0, 1],
  [15.5, 0xfff9e8, 0x060300, 0, 1],
  [18, 0xffe6b0, 0x140b00, 0, 0.8],
  [19.5, 0xffd8a4, 0x1a0a10, 0.03, 0.55],
  [20.5, 0xfcc6a8, 0x220a30, 0.2, 0.2],
  [21.3, 0xbe9cc4, 0x1c0a30, 0.55, 0.02],
  [22, 0x7c82c0, 0x0a0c26, 0.82, 0],
  [23, 0x5e72b8, 0x070b22, 0.96, 0],
  [24, 0x5468b0, 0x060a20, 1, 0],
];
const WINTER = [
  [0, 0x5468ae, 0x080c22, 1, 0],
  [6.5, 0x5c70b4, 0x0a0e24, 0.95, 0],
  [8, 0xc4b0d4, 0x1c1020, 0.3, 0.1],
  [9.5, 0xf0dfe2, 0x0c0808, 0, 0.4],
  [12, 0xeef3ff, 0x04060c, 0, 0.55],
  [14.2, 0xf6e2d8, 0x100808, 0, 0.45],
  [15.5, 0xd8a8c0, 0x1e0e1a, 0.25, 0.15],
  [16.6, 0x8088c4, 0x0c0e26, 0.75, 0],
  [18, 0x5a6eb4, 0x080c22, 0.96, 0],
  [24, 0x5468ae, 0x080c22, 1, 0],
];
const L = { mr: 255, mg: 255, mb: 255, ar: 0, ag: 0, ab: 0, night: 0, sun: 1, dull: 0 };
/** Fills L for an hour and a sky. */
function light(hour, world) {
  const w = (world && world.weather) || NONE;
  const keys = world && world.season === 'vinter' ? WINTER : SUMMER;
  const h = mod(hour, 24);
  let i = 0;
  while (keys[i + 1][0] < h) i++;
  const p = keys[i], q = keys[i + 1];
  let t = (h - p[0]) / (q[0] - p[0]);
  t = t * t * (3 - 2 * t) * 0.5 + t * 0.5;
  const ch = (n, s) => lerp((p[n] >> s) & 255, (q[n] >> s) & 255, t);
  L.mr = ch(1, 16); L.mg = ch(1, 8); L.mb = ch(1, 0);
  L.ar = ch(2, 16); L.ag = ch(2, 8); L.ab = ch(2, 0);
  L.night = lerp(p[3], q[3], t); L.sun = lerp(p[4], q[4], t);
  const storm = w.storm ? 1 : 0;
  const dull = L.dull = clamp((max(0, (w.cloud || 0) - 0.35) / 0.65) * 0.6 + (w.rain || 0) * 0.4 + storm * 0.25);
  const winter = keys === WINTER;
  const lum = (L.mr * 0.35 + L.mg * 0.45 + L.mb * 0.2) * (1 - (winter ? 0.05 : 0.13) * dull * (1 - L.night) - 0.12 * storm), k = dull * (winter ? 0.35 : 0.75);
  const nb = L.night;
  L.mr = lerp(L.mr, lum * (0.88 - 0.1 * nb), k); L.mg = lerp(L.mg, lum * (0.97 + 0.05 * nb), k); L.mb = lerp(L.mb, min(255, lum * (1.1 + 0.42 * nb)), k);
  const a = 1 - dull * 0.8;
  L.ar *= a; L.ag *= a; L.ab *= a;
  L.sun *= 1 - clamp((w.rain || 0) * 2 + storm) * 0.95;
  L.night = clamp(L.night + storm * 0.3 * (1 - L.night));
  const hot = clamp(((w.temp || 0) - 26) / 6) * L.sun;                      // heat bleaches the colours a little
  L.ar += 16 * hot; L.ag += 10 * hot;
  return L;
}
const hex = (r, g, b) => '#' + ((1 << 24) | (round(clamp(r, 0, 255)) << 16) | (round(clamp(g, 0, 255)) << 8) | round(clamp(b, 0, 255))).toString(16).slice(1);
/** { mul, add, night 0..1, sun 0..1 }. Light the lamps when night > 0.3 or so. */
export function grade(hour, world) {
  light(hour, world);
  return { mul: hex(L.mr, L.mg, L.mb), add: hex(L.ar, L.ag, L.ab), night: L.night, sun: L.sun };
}

// ---- small art -------------------------------------------------------------------
const art = (rows, legend, outline = PAL.ink) => {
  const w = max(...rows.map((r) => r.length)), p = new Px(w + 2, rows.length + 2);
  p.text(1, 1, rows, legend);
  if (outline) p.outline(outline);
  return p.toCanvas();
};
const lib = new Map();
/** Build once, on first use. */
function made(key, build) {
  let v = lib.get(key);
  if (v === undefined) lib.set(key, v = build());
  return v;
}

const heartLegend = { a: PAL.red[3], b: PAL.pink[4], c: PAL.red[2] };
const hearts = () => made('hjarta', () => [
  art(['a.a', 'aaa', '.c.'], heartLegend),
  art(['.a.a.', 'abaaa', 'aaaac', '.aac.', '..c..'], heartLegend),
  art(['.aa.aa.', 'abbaaaa', 'abaaaac', 'aaaaaac', '.aaaac.', '..aac..', '...c...'], heartLegend),
]);
const notes = (c) => made('not' + c, () => {
  const l = { a: PAL[c][3], b: PAL[c][4] };
  return [
    art(['..bb.', '..a.a', '..a.a', '..a..', '.aa..', 'baa..', 'aa...'], l),
    art(['..bbbbb', '..aaaaa', '..a...a', '..a...a', '.aa..aa', 'baa.baa', 'aa..aa.'], l),
  ];
});
const zeds = () => made('zzz', () => {
  const l = { a: PAL.white[5], b: PAL.blue[4] };
  return [art(['aaa', '.a.', 'bbb'], l), art(['aaaa', '..a.', '.a..', 'bbbb'], l), art(['aaaaa', '...a.', '..a..', '.a...', 'bbbbb'], l)];
});
const bang = (c) => made('utrop' + c, () => art(['aab', 'aab', 'aab', 'aab', '.a.', '.a.', '...', 'aab', 'aab'], { a: PAL[c][3], b: PAL[c][min(4, PAL[c].length - 1)] }));
const stars = (c) => made('stjarna' + c, () => {
  const r = PAL[c], n = r.length, l = { a: r[n - 2], b: r[n - 1], w: PAL.white[5] };
  const f = [
    art(['w'], l, null),
    art(['.b.', 'bwb', '.b.'], l, null),
    art(['..a..', '..b..', 'abwba', '..b..', '..a..'], l, null),
    art(['....a....', '....b....', '....b....', '...bwb...', 'abbwwwbba', '...bwb...', '....b....', '....b....', '....a....'], l, null),
    art(['...a...', '.......', '...b...', 'a.bwb.a', '...b...', '.......', '...a...'], l, null),
  ];
  return [f[0], f[1], f[2], f[3], f[3], f[4], f[1], f[0]];
});
const coins = () => made('mynt', () => {
  const l = { a: PAL.yellow[2], b: PAL.yellow[4], c: PAL.yellow[1], d: PAL.yellow[3] };
  return [
    art(['..bbb..', '.bdddc.', 'bdbddac', 'bdbddac', 'bdddaac', '.daaac.', '..ccc..'], l),
    art(['.bb..', 'bdddc', 'bbdac', 'bbdac', 'bddac', 'daaac', '.cc..'], l),
    art(['bc', 'bc', 'bc', 'bc', 'bc', 'bc', 'bc'], l),
    art(['..bb.', 'bdddc', 'bddbc', 'bddbc', 'bdddc', 'baaac', '..cc.'], l),
  ];
});
const leaves = (c) => made('blad' + c, () => {
  const r = PAL[c], l = { a: r[r.length - 2], b: r[r.length - 3], c: r[r.length - 1] };
  return [art(['..ca', '.cab', 'cab.', 'b...'], l, null), art(['.cca.', 'baaab'], l, null), art(['ac..', 'bac.', '.bac', '...b'], l, null), art(['ca', 'cb', 'ab', '.b'], l, null)];
});
const bubbles = () => made('bubblor', () => {
  const l = { a: PAL.water[5], b: PAL.water[4], w: PAL.white[5] };
  return [art(['a'], l, null), art(['wb', 'bb'], l, null), art(['.a.', 'w.b', '.b.'], l, null), art(['.aa.', 'aw.b', 'a..b', '.bb.'], l, null), art(['a..a', '....', '....', 'b..b'], l, null)];
});
const crowns = () => made('krona', () => {
  const l = { a: PAL.blue[4], w: PAL.white[5], b: PAL.water[5] };
  return [art(['.w.', 'awa'], l, null), art(['w...w', '.b.b.', '.awa.'], l, null), art(['w.....b', '.......', '.a...a.'], l, null)];
});

const drops = () => made('droppar', () => {
  const l = { a: PAL.water[5], b: PAL.blue[4], c: PAL.blue[3], w: PAL.white[5], d: PAL.blue[2] };
  return [art(['b'], l, null), art(['a', 'c'], l, null), art(['.b.', 'wbc', 'bcd', '.d.'], l, null)];
});

// lumpy puffs: PUFF_R sizes x 4 levels of dissolving
const PUFFS = { damm: PAL.path.slice(1, 5), jord: PAL.soilDry.slice(1, 5), rok: PAL.white.slice(1, 5), avgas: PAL.stone.slice(1, 5), sno: PAL.white.slice(2, 6) };
const PUFF_R = [1.5, 2.2, 3, 4, 5, 6.2, 7.5];
const puffs = (c) => made('puff' + c, () => {
  const col = PUFFS[c], out = [];
  for (let s = 0; s < PUFF_R.length; s++) for (let lvl = 0; lvl < 4; lvl++) {
    const r = PUFF_R[s], n = Math.ceil(r * 2 + 4), p = new Px(n, n), m = n / 2;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = x + 0.5 - m, dy = (y + 0.5 - m) * 1.12;
      let d = hypot(dx, dy) / (r * 0.86);
      for (let k = 0; k < 4; k++) {
        const a = k * 1.7 + s * 2.1;
        d = min(d, hypot(dx - cos(a) * r * 0.55, dy - sin(a) * r * 0.45) / (r * 0.58));
      }
      if (d > 1 || (lvl && vnoise(x + s * 9, y, 2.3, 30 + s) * 0.8 + noise2(x, y, 31) * 0.2 < lvl * 0.15 + d * lvl * 0.13)) continue;   // falls apart in lumps, not in a grid
      const s2 = (dx * 0.7 + dy) / r;
      p.set(x, y, s2 < -0.45 ? col[3] : s2 < 0.28 ? col[2] : s2 < 0.75 ? col[1] : col[r < 3 ? 1 : 0]);
    }
    out.push(p.toCanvas());
  }
  return out;
});

/** Fine spray hanging in the air: two flat tones, no dither, so it stays soft on top of busy crops. */
const MISTS = 8;
const mist = (k) => made('dis' + k, () => {
  const r = 3 + k * 1.3, w = Math.ceil(r * 2.6) + 2, h = Math.ceil(r * 1.7) + 2, p = new Px(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = hypot((x + 0.5 - w / 2) / (r * 1.3), (y + 0.5 - h / 2) / (r * 0.85)) + (vnoise(x, y, 4, k) - 0.5) * 0.45;
    if (d < 1) p.set(x, y, d < 0.55 ? '#fffaf0ff' : '#c6efe088');
  }
  return p.toCanvas();
});

/** Pixel ellipse on the ground, twice as wide as it is high. cb(x, y, angle) for every pixel. */
function ellipsePixels(r, cb) {
  const ry = r / 2;
  for (let x = -round(r); x <= round(r); x++) {
    const y = round(sqrt(max(0, 1 - (x / (r + 0.01)) ** 2)) * ry);
    cb(x, y); cb(x, -y);
  }
  for (let y = -round(ry); y <= round(ry); y++) {
    const x = round(sqrt(max(0, 1 - (y / (ry + 0.01)) ** 2)) * r);
    cb(x, y); cb(-x, y);
  }
}
const ringFrames = () => made('ringar', () => [1.5, 3, 4.5, 6, 7.5].map((r, i) => {
  const p = new Px(20, 12);
  ellipsePixels(r, (x, y) => { if (i < 3 || noise2(x, y, i) < 1.05 - i * 0.17) p.set(10 + x, 6 + y, y < 0 ? PAL.blue[4] : PAL.water[5]); });
  if (i === 0) p.set(10, 6, PAL.white[5]);
  return p.toCanvas();
}));
const PING_R = 46;
/** Buoy ping: a thin ring with instrument notches, dissolving as it widens. */
const pingRing = (r) => made('ping' + r, () => {
  const p = new Px(r * 2 + 12, r + 10), cx = r + 6, cy = (r >> 1) + 5, far = r / PING_R;
  ellipsePixels(r, (x, y) => {
    if (bayer(x + 64, y + 64) < (far - 0.45) * 1.25) return;
    p.set(cx + x, cy + y, far < 0.5 ? PAL.limna[5] : PAL.limna[4]);
  });
  if (r > 7) for (let k = 0; k < 12; k++) {
    const a = (k / 12) * PI * 2 + PI / 12, big = k % 3 === 1 ? 3 : 2;
    for (let n = 1; n <= big; n++) p.set(cx + round(cos(a) * (r + n)), cy + round(sin(a) * (r + n) * 0.5), PAL.limna[5]);
  }
  return p.toCanvas();
});

const rainbow = () => made('regnbage', () => {
  const R = 27, p = new Px(R * 2 + 2, R + 2);
  const c = [PAL.red[3], PAL.orange[3], PAL.yellow[3], PAL.green[4], PAL.blue[3], PAL.purple[3]];
  for (let y = 0; y <= R; y++) for (let x = 0; x < R * 2 + 1; x++) {
    const dx = x - R, dy = R - y, b = floor(R - hypot(dx, dy));
    if (b < 0 || b > 5) continue;
    const up = Math.atan2(dy, abs(dx)) / (PI / 2);                             // 0 at the feet, 1 on top
    if (up * 2.4 < bayer(x, y)) continue;
    p.set(x, y, c[b]);
  }
  return p.toCanvas();
});

const CLOUDS = 4;
/** Shadow of a cloud: a few overlapping lobes, solid inside, dithered rim. */
const cloudShadow = (k) => made('moln' + k, () => {
  const w = 230 + k * 26, h = 96 + (k % 2) * 22, p = new Px(w, h), lobes = [];
  for (let i = 0; i < 7; i++) lobes.push([w * (0.2 + 0.6 * hh(k * 31 + i)), h * (0.34 + 0.32 * hh(k * 57 + i + 9)), w * (0.12 + 0.12 * hh(k * 11 + i)), h * (0.2 + 0.16 * hh(k * 7 + i + 3))]);
  const c = pack('#1c1a40'), q = 4, gw = (w / q | 0) + 2, gh = (h / q | 0) + 2, field = new Float32Array(gw * gh);   // the soft shape on a coarse grid
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    let f = 0;
    for (const [lx, ly, rx, ry] of lobes) { const d = 1.4 - hypot((x * q - lx) / rx, (y * q - ly) / ry); if (d > 0) f += d * d; }
    field[y * gw + x] = f * 1.5 + (vnoise(x * q, y * q, 13, k) - 0.5) * 0.35;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y / q | 0) * gw + (x / q | 0), u = (x % q) / q, v = (y % q) / q;
    const f = (field[i] * (1 - u) + field[i + 1] * u) * (1 - v) + (field[i + gw] * (1 - u) + field[i + gw + 1] * u) * v;
    if (f > 0.42 + (bayer(x, y) - 0.5) * 0.34) p.d[y * p.w + x] = c;
  }
  return p.toCanvas();
});
/** Fog bank: flat steps with dithered seams, like the glows. */
const FW = 290, FH = 76;
const fogBank = (k) => made('dimma' + k, () => {
  const p = new Px(FW, FH);
  for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
    const n = vnoise(x, y * 2.2, 40, k) * 0.6 + vnoise(x, y * 2.2, 15, k + 9) * 0.4;
    const f = (1.08 - hypot((x / FW - 0.5) * 2.05, (y / FH - 0.5) * 2.05) * (0.72 + n * 0.75)) * (0.35 + n * 0.95);
    const a = stepped((f - 0.1) * 1.1, x, y);
    if (a) p.set(x, y, (f > 0.62 ? PAL.white[5] : PAL.white[4]) + a);
  }
  return p.toCanvas();
});
const puddle = (k) => made('pol' + k, () => {
  const rx = [5, 7, 9, 12][k], ry = rx * 0.42, p = new Px(rx * 2 + 4, Math.ceil(ry * 2) + 4), cx = rx + 2, cy = ry + 2;
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const d = hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry) + (vnoise(x, y, 5, k) - 0.5) * 0.5;
    if (d > 1) continue;
    const t = (x + 0.5 - cx) / rx + (y + 0.5 - cy) / ry;
    p.set(x, y, d > 0.82 && t < 0 ? PAL.path[0] : t < -0.45 ? PAL.water[2] : t < 0.4 ? PAL.water[3] : PAL.blue[4]);
  }
  p.set(cx - 2, cy, PAL.white[4]); p.set(cx - 1, cy, PAL.white[4]);
  return p.toCanvas();
});
const RAINLEN = [6, 10, 15];
const rainStreak = (layer, slant) => made(`regn${layer},${slant}`, () => {
  const n = RAINLEN[layer], w = Math.ceil(abs(slant) * n / 8) + 1, p = new Px(w, n);
  for (let y = 0; y < n; y++) {
    const x = slant >= 0 ? floor(y * slant / 8) : w - 1 - floor(y * -slant / 8);
    p.set(x, y, (y > n * 0.5 ? PAL.water[5] : PAL.blue[4]) + ['80', 'b8', 'f0'][layer]);
  }
  return p.toCanvas();
});

// ---- glows: four steps with a dithered seam -----------------------------------------
const STEP_HEX = ['00', '29', '61', 'ad', 'ff'];
function stepped(f, x, y) {                                                    // f 0..1 -> alpha byte in hex, or null
  const v = clamp(f) * 4, i = floor(v), k = v - i;
  const s = min(4, k > 0.62 + bayer(x, y) * 0.38 ? i + 1 : i);
  return s ? STEP_HEX[s] : null;
}
const glow = (shape, r, c) => made(`sken${shape},${r},${c}`, () => {
  const sq = shape === 'pol' ? 0.5 : shape === 'fonster' ? 0.8 : 1;
  const h = Math.ceil(r * sq), p = new Px(r * 2 + 1, h * 2 + 1);
  for (let y = 0; y <= h * 2; y++) for (let x = 0; x <= r * 2; x++) {
    const a = stepped((1 - hypot((x - r) / r, (y - h) / (r * sq))) * 1.25, x, y);
    if (a) p.set(x, y, c + a);
  }
  return p.toCanvas();
});
/** Headlights: a cone lying on the ground toward dir. Drawn from its own centre. */
const cone = (dir, r, c) => made(`kon${dir},${r},${c}`, () => {
  const w = r * 2 + 1, h = r + 1, p = new Px(w, h), a = dir * PI / 2, R = r / 22, ca = cos(a), sa = sin(a);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sx = x - r, sy = y - r / 2, tx = sx / 32 + sy / 16, ty = sy / 16 - sx / 32;
    const u = tx * ca + ty * sa, v = abs(-tx * sa + ty * ca), wide = 0.2 + u * 0.42;
    if (u < 0 || v > wide) continue;
    const al = stepped(min(1, (1 - u / R) * 1.3) * (1 - (v / wide) ** 2 * 0.75), x, y);
    if (al) p.set(x, y, c + al);
  }
  return p.toCanvas();
});
const GLOW = '#ffb45c';
/** Lamplight as it looks on a thing: closer to white than the lamp itself. */
const pale = (c) => made('ljus' + c, () => mix(c.slice(0, 7), '#ffffff', 0.38));
const KIND = { window: 'fonster', lamp: 'lampa', headlight: 'stralkastare', cone: 'stralkastare', fire: 'eld' };

// Rough width and height of what can hide a glow-worm. A table, because measuring would build every tree at once.
const TALL = { bok: [96, 99], gran: [54, 78], tall: [74, 93], lind: [84, 93], bjork: [70, 89], ek: [122, 93], pil: [80, 81], appletrad: [68, 53], syren: [68, 46], hagtorn: [68, 46], buske: [68, 46], vass: [38, 41], kaveldun: [38, 41], hostack: [40, 38], 'halmbal-rund': [46, 32], vedtrave: [48, 31] };
// Places in the world that never change: puddles on gravel, glow-worms in the grass, fog over low ground.
const places = () => made('platser', () => {
  const pud = [], worm = [], fog = [];
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    const n = noise2(x, y, 77), k = groundAt(x, y);
    if ((k === 'grus' || k === 'gard') && n < (k === 'gard' ? 0.2 : 0.3)) {
      const ox = noise2(x, y, 78) * 0.5 + 0.25, oy = noise2(x, y, 79) * 0.5 + 0.25;
      pud.push(round((x + ox - y - oy) * 16), round((x + ox + y + oy) * 8), floor(noise2(x, y, 80) * 4), n * 3);
    }
    if (k === 'gras' && vnoise(x, y, 5, 40) > 0.6 && noise2(x, y, 41) < 0.4) {  // clumps, not an even sprinkle
      const m = 1 + floor(noise2(x, y, 42) * 2.4);
      for (let i = 0; i < m; i++) { const u = x + noise2(x, y, 43 + i), v = y + noise2(x, y, 53 + i); worm.push(round((u - v) * 16), round((u + v) * 8) - 2, noise2(x, y, 63 + i)); }
    }
  }
  const bank = (x, y) => fog.push((x - y) * 16, (x + y) * 8, fog.length / 2 % 3);
  for (let i = 0; i + 1 < RIVER.pts.length; i++) { const [ax, ay] = RIVER.pts[i], [bx, by] = RIVER.pts[i + 1]; bank(ax, ay + 1); bank((ax + bx) / 2, (ay + by) / 2 + 1); }
  bank(POND.cx - 3, POND.cy); bank(POND.cx + 2, POND.cy + 2); bank(POND.cx + 4, POND.cy - 2); bank(POND.cx, POND.cy + 4);
  for (let i = 0; i < 46; i++) bank(hh(i * 3 + 1) * MAP_W, 14 + hh(i * 3 + 2) * (MAP_H - 12));
  // a glow-worm behind a tree or a house would look like a firefly in the crown, so those are left out
  const tall = [];
  for (const t of scatter()) { const s = TALL[t.kind]; if (s) tall.push((t.x - t.y) * 16, (t.x + t.y) * 8, s[0] * 0.44, s[1]); }
  const hidden = (x, y) => {
    for (let i = 0; i < tall.length; i += 4) if (y < tall[i + 1] && y > tall[i + 1] - tall[i + 3] && abs(x - tall[i]) < tall[i + 2]) return true;
    const tx = floor(x / 32 + y / 16), ty = floor(y / 16 - x / 32);
    for (let k = 1; k < 5; k++) if (groundAt(tx + k, ty + k) === 'hus' || groundAt(tx + k - 1, ty + k) === 'hus' || groundAt(tx + k, ty + k - 1) === 'hus') return true;
    return false;
  };
  const free = [];
  for (let i = 0; i < worm.length; i += 3) if (!hidden(worm[i], worm[i + 1])) free.push(worm[i], worm[i + 1], worm[i + 2]);
  return { pud, worm: free, fog, low: (RIVER.pts.length - 1) * 2 + 4 };
});

// ---- particles -------------------------------------------------------------------------
const CAP = 600;
const PIX = 1, PUFF = 2, GLYPH = 3, STAR = 4, LEAF = 5, COIN = 6, ICON = 7, CONF = 8, BUB = 9, MIST = 10;
const LIT = new Uint8Array(16);                                                // drawn after the light grade, readable at night
for (const k of [GLYPH, STAR, COIN, ICON, CONF]) LIT[k] = 1;
const WATER = [PAL.white[5], PAL.water[5], PAL.blue[4], PAL.blue[4], PAL.blue[3]];
const CROP = {
  korn: [PAL.straw[2], PAL.straw[3], PAL.straw[4], PAL.straw[1]], raps: [PAL.yellow[3], PAL.yellow[2], PAL.leaf[4]],
  morot: [PAL.orange[2], PAL.orange[3], PAL.leaf[4], PAL.leaf[3]], potatis: [PAL.straw[2], PAL.soilDry[2], PAL.soilDry[1], PAL.leaf[3]],
  sallad: [PAL.grass[4], PAL.grass[5], PAL.leaf[4], PAL.leaf[3]], beta: [PAL.leaf[3], PAL.leaf[4], PAL.pink[4], PAL.cream[2]],
};
const PARTY = [PAL.red[3], PAL.yellow[3], PAL.limna[4], PAL.blue[3], PAL.pink[3], PAL.white[5], PAL.orange[3], PAL.grass[4]];
const NOTEC = ['yellow', 'pink', 'blue', 'purple'];

const STEP = 0.01, HIST = 144, F = 7;                                          // jet history: one parcel of water per 10 ms

export function createFx({ reduced = false, cloudsOver = true } = {}) {
  const few = reduced ? 0.45 : 1;
  let T = 0, W = NONE, wind = 0, rain = 0, wet = 0, snow = false, frame = 0;
  let view = { x: 0, y: 0, w: 320, h: 200 };

  const K = new Uint8Array(CAP), X = new Float32Array(CAP), Y = new Float32Array(CAP), Z = new Float32Array(CAP);
  const VX = new Float32Array(CAP), VY = new Float32Array(CAP), VZ = new Float32Array(CAP), AGE = new Float32Array(CAP), LIFE = new Float32Array(CAP);
  const G = new Float32Array(CAP), A = new Float32Array(CAP), B = new Float32Array(CAP), TX = new Float32Array(CAP), TY = new Float32Array(CAP);
  const S = new Array(CAP).fill(null), C = new Array(CAP).fill(null), CB = new Array(CAP).fill(null);
  let cur = 0, alive = 0, seed = 1;
  const rnd = () => hh(seed = (seed * 5 + 1 + (seed >> 9)) & 0xffff);

  function spawn(kind, x, y, z, vx, vy, vz, life) {
    let i = cur;
    for (let n = 0; n < CAP && K[i]; n++) i = (i + 1) % CAP;                   // full pool: the slot at the cursor is reused
    cur = (i + 1) % CAP;
    K[i] = kind; X[i] = x; Y[i] = y; Z[i] = z; VX[i] = vx; VY[i] = vy; VZ[i] = vz; AGE[i] = 0; LIFE[i] = life;
    G[i] = 0; A[i] = 0; B[i] = 0; TX[i] = NaN; TY[i] = NaN; S[i] = null; C[i] = null; CB[i] = null;
    return i;
  }

  // rings on ground and water
  const RN = 160, RX = new Float32Array(RN), RY = new Float32Array(RN), RT = new Float32Array(RN).fill(-9), RS = new Uint8Array(RN);
  let rcur = 0;
  function ring(x, y, small = 0) { RX[rcur] = x; RY[rcur] = y; RT[rcur] = T; RS[rcur] = small; rcur = (rcur + 1) % RN; }
  const CNX = new Float32Array(64), CNY = new Float32Array(64), CNT = new Float32Array(64).fill(-9);
  let ccur = 0;
  function crown(x, y) { CNX[ccur] = x; CNY[ccur] = y; CNT[ccur] = T; ccur = (ccur + 1) & 63; }
  const PGX = new Float32Array(6), PGY = new Float32Array(6), PGT = new Float32Array(6).fill(-9);
  let pcur = 0;

  function puff(set, x, y, z, vx, vy, vz, life, from, to) {
    const i = spawn(PUFF, x, y, z, vx, vy, vz, life);
    S[i] = puffs(set); A[i] = from; B[i] = to;
    return i;
  }
  function bits(cols, n, x, y, z, spread, up, g, life, size, bounce) {
    n = max(1, round(n * few));
    for (let k = 0; k < n; k++) {
      const a = rnd() * PI * 2, v = spread * (0.35 + rnd() * 0.65);
      const i = spawn(PIX, x, y, z, cos(a) * v, sin(a) * v * 0.5, up * (0.5 + rnd() * 0.6), life * (0.7 + rnd() * 0.5));
      G[i] = g; A[i] = size > 1 && rnd() < 0.45 ? 2 : 1; B[i] = bounce; C[i] = cols[floor(rnd() * cols.length)];
    }
  }

  // ---- one-shot bursts --------------------------------------------------------------------
  const EMIT = {
    /** Dust behind wheels. vx, vy = px/s of the vehicle, soil: true on fields. */
    damm(x, y, z, o) {
      const n = max(1, round((o.n || 2) * few));
      for (let k = 0; k < n; k++) puff(o.soil ? 'jord' : 'damm', x + rnd() * 6 - 3, y + rnd() * 3 - 1.5, z + 2, (o.vx || 0) * 0.15 + rnd() * 10 - 5, (o.vy || 0) * 0.15 + rnd() * 4 - 2, 7 + rnd() * 9, 0.6 + rnd() * 0.5, 0.4 + rnd(), 3 + rnd() * 2);
    },
    /** Smoke. dark: true = exhaust, small: true = small and short. */
    rok(x, y, z, o) {
      const n = max(1, round((o.n || 1) * few)), s = o.small ? 0.55 : 1;
      for (let k = 0; k < n; k++) puff(o.dark ? 'avgas' : 'rok', x + rnd() * 2 - 1, y, z, rnd() * 4 - 2, 0, 15 + rnd() * 7, (1.7 + rnd() * 0.9) * s, 0, (4 + rnd() * 2) * s);
    },
    /** Something hits water, or a boot in a puddle. */
    plask(x, y, z, o) {
      bits(WATER, o.n || 18, x, y, z, 34, 105, 320, 0.8, 2, 0);
      const i = spawn(MIST, x, y, z + 3, 0, 0, 8, 0.6); A[i] = 1; B[i] = 4;
      ring(x, y); crown(x, y - z);
      for (let k = 0; k < 3; k++) ring(x + rnd() * 14 - 7, y + rnd() * 6 - 3, 1);
    },
    /** The jet hits a car: a fan over the roof and a curtain down the side. dir = +1/-1 the way the water goes. */
    stank(x, y, z, o) {
      const n = round((o.n || 48) * few), d = o.dir || (wind < 0 ? -1 : 1);
      for (let k = 0; k < n; k++) {
        const t = rnd(), i = spawn(PIX, x + rnd() * 14 - 7, y + rnd() * 5 - 2, z + rnd() * 4, d * (t * 96 - 22), t * 20 - 7, 40 + (1 - abs(t - 0.4)) * 95 * (0.45 + rnd() * 0.6), 1);
        G[i] = 320; A[i] = rnd() < 0.6 ? 2 : 1; C[i] = WATER[floor(rnd() * 5)]; B[i] = -1;
      }
      for (let k = 0; k < 3; k++) { const i = spawn(MIST, x + rnd() * 16 - 8, y, z + 3, d * 14, 0, 8, 0.8); A[i] = 1; B[i] = 6; }
    },
    /** Harvest. crop = crop id (colours), icon = 16x16 canvas that pops up, count = icons, to/onHit as for mynt. */
    skord(x, y, z, o) {
      bits(o.colors || CROP[o.crop] || CROP.korn, o.n || 20, x, y, z + 3, 40, 105, 290, 1, 2, 0.3);
      if (o.dust !== false) for (let k = 0; k < 2; k++) puff('jord', x + rnd() * 12 - 6, y, z + 1, rnd() * 20 - 10, 0, 9, 0.5, 0.5, 3);
      for (let k = 0; o.icon && k < (o.count || 1); k++) {
        const a = rnd() * PI * 2, i = spawn(ICON, x, y, z + 4, cos(a) * 20, sin(a) * 9 + 3, 135 + rnd() * 30, 1.35 + k * 0.07);
        G[i] = 430; S[i] = o.icon; A[i] = 0.85 + k * 0.07; home(i, o);
      }
    },
    /** Coins: jump out, hang for a moment, fly to opts.to. */
    mynt(x, y, z, o) {
      const n = min(24, o.n || 8);
      for (let k = 0; k < n; k++) {
        const a = rnd() * PI * 2, v = 14 + rnd() * 26;
        const i = spawn(COIN, x, y, z + 6, cos(a) * v, sin(a) * v * 0.5, 95 + rnd() * 60, 1.0 + k * 0.055);
        G[i] = 330; A[i] = 0.5 + k * 0.045; B[i] = rnd() * 4; S[i] = coins(); home(i, o);
      }
    },
    hjarta(x, y, z, o) {
      for (let k = 0; k < (o.n || 1); k++) { const i = spawn(GLYPH, x + (k ? rnd() * 14 - 7 : 0), y, z + 4, 0, 0, 17 + rnd() * 5, 1.3 + rnd() * 0.3); S[i] = hearts(); A[i] = rnd() * 6; B[i] = 1; AGE[i] = -k * 0.12; }
    },
    not(x, y, z, o) {
      for (let k = 0; k < (o.n || 1); k++) { const i = spawn(GLYPH, x + rnd() * 10 - 5, y, z + 4, wind * 1.2 + rnd() * 8 - 4, 0, 15 + rnd() * 6, 1.6 + rnd() * 0.4); S[i] = notes(NOTEC[floor(rnd() * 4)]); A[i] = rnd() * 6; B[i] = 2; AGE[i] = -k * 0.2; }
    },
    /** Sparkles. n many over spread px, c = ramp name. */
    stjarna(x, y, z, o) {
      const n = o.n || 1, s = o.spread ?? (n > 1 ? 16 : 0);
      for (let k = 0; k < n; k++) {
        const i = spawn(STAR, x + (rnd() - 0.5) * 2 * s, y + (rnd() - 0.5) * s, z + rnd() * s * 0.7, 0, 0, 4, 0.55 + rnd() * 0.25);
        S[i] = stars(o.c || 'yellow'); AGE[i] = -k * 0.06;
      }
    },
    /** Leaves in the wind. c = ramp name ('leaf', 'grass', 'straw', 'orange'). */
    blad(x, y, z, o) {
      const n = max(1, round((o.n || 3) * few));
      for (let k = 0; k < n; k++) { const i = spawn(LEAF, x + rnd() * 12 - 6, y + rnd() * 6 - 3, z + rnd() * 8, wind * 6 * (0.7 + rnd() * 0.6), rnd() * 8 - 4, rnd() * 14, 2.2 + rnd() * 1.6); S[i] = leaves(o.c || 'leaf'); A[i] = rnd() * 9; }
    },
    sno(x, y, z, o) {
      bits([PAL.white[5], PAL.white[4], PAL.blue[4]], o.n || 9, x, y, z, 20, 50, 220, 0.8, 2, 0);
      puff('sno', x, y, z + 2, 0, 0, 8, 0.6, 0.5, 3);
    },
    bubblor(x, y, z, o) {
      const n = max(1, round((o.n || 5) * few));
      for (let k = 0; k < n; k++) { const i = spawn(BUB, x + rnd() * 16 - 8, y + rnd() * 8 - 4, z, 0, 0, 5 + rnd() * 4, 0.8 + rnd() * 0.7); AGE[i] = -rnd() * 0.8; A[i] = rnd() * 6; }
    },
    zzz(x, y, z) {
      for (let k = 0; k < 3; k++) { const i = spawn(GLYPH, x + k * 6, y, z + 4 + k * 8, 5, 0, 7, 1.8); S[i] = zeds(); B[i] = 3 + k; A[i] = k; AGE[i] = -k * 0.35; }
    },
    konfetti(x, y, z, o) {
      const n = round((o.n || 60) * few), s = o.spread || 90;
      for (let k = 0; k < n; k++) {
        const a = rnd() * PI * 2, v = s * sqrt(rnd());
        const i = spawn(CONF, x, y, z, cos(a) * v, sin(a) * v * 0.5, 130 + rnd() * 90, 2.2 + rnd() * 1.2);
        G[i] = 210; A[i] = rnd() * 9; C[i] = PARTY[k % PARTY.length];
      }
    },
    /** The buoy's ping on the water. */
    'damm-ring'(x, y) { PGX[pcur] = x; PGY[pcur] = y; PGT[pcur] = T; pcur = (pcur + 1) % 6; },
    /** Soil thrown when sowing or driving in a field. wet: true = dark. dx, dy = px/s the way it is thrown. */
    jord(x, y, z, o) {
      const n = max(1, round((o.n || 12) * few)), c = o.wet ? PAL.soilWet : PAL.soilDry;
      for (let k = 0; k < n; k++) {
        const a = rnd() * PI * 2, v = 8 + rnd() * 16;
        const i = spawn(PIX, x + rnd() * 6 - 3, y + rnd() * 3 - 1.5, z, cos(a) * v + (o.dx || 0), sin(a) * v * 0.5 + (o.dy || 0), 55 + rnd() * 55, 0.8);
        G[i] = 320; A[i] = rnd() < 0.55 ? 2 : 1; B[i] = 0.2; C[i] = c[1 + floor(rnd() * 3)];
      }
    },
    /** Exclamation mark. c = ramp name (default yellow, 'red' for alarms). */
    utrop(x, y, z, o) { const i = spawn(GLYPH, x, y, z + 6, 0, 0, 0, 1.2); S[i] = bang(o.c || 'yellow'); B[i] = 9; },
    /** Lightning now, in step with the thunder. Nothing when reduced. */
    blixt() { strike(); },
  };
  function home(i, o) { if (o.to) { TX[i] = o.to.x; TY[i] = o.to.y; } if (o.onHit) CB[i] = o.onHit; }
  function emit(kind, x, y, z = 0, opts = NONE) {
    const f = EMIT[kind];
    if (f) f((x - y) * 16, (x + y) * 8, z || 0, opts || NONE);
  }

  // ---- water jets ------------------------------------------------------------------------
  const jets = new Map();
  const RANGE = 3.8, FLIGHT = 0.74, ARC = 31, BEAT = 5, PERIOD = 7.2, PUSH = 1.9;
  function jet(id, o) {
    let j = jets.get(id);
    if (!j) {
      if (o.active === false) return;
      const s = (jets.size * 0.37) % 1;
      jets.set(id, j = { id, kind: '', on: false, x: 0, y: 0, z: 14, dir: 0, sweep: PI * 0.94, range: RANGE, width: 5, w: 6, h: 6, power: 1, wind: null, pw: 0, clock: s * PERIOD, acc: 0, n: 0, head: 0, land: 0,
        hist: new Float32Array(HIST * F), ang: 0, drawn: -1, mist: 0, bow: 0, bx: 0, by: 0, lx: 0, ly: 0 });
    }
    j.kind = o.kind || 'kanon'; j.on = o.active !== false;
    j.x = o.x; j.y = o.y; j.z = o.z ?? (j.kind === 'ramp' ? 11 : 14); j.dir = o.dir || 0;
    j.sweep = typeof o.sweep === 'number' ? o.sweep : PI * 0.94;
    j.range = o.range || RANGE; j.width = o.width || 5; j.w = o.w || 6; j.h = o.h || 6;
    j.power = o.power ?? 1; j.wind = o.wind ?? null;
  }
  const flight = (p) => FLIGHT * (0.55 + 0.45 * p);
  /** Where a parcel is at share u of its flight: result in PX, PY (screen) and PH (height). */
  let PX = 0, PY = 0, PH = 0;
  function parcel(j, q, u, wnd) {
    const h = j.hist, p = h[q + 4], d = j.range * (0.3 + 0.7 * p) * h[q + 6] * (1 - Math.exp(-0.75 * u)) / 0.5276;   // air slows it down
    PH = j.z * (1 - u) + 4 * ARC * p * u * (1 - u);
    PX = h[q] + h[q + 2] * d + wnd * PUSH * u * u;
    PY = h[q + 1] + h[q + 3] * d;
  }
  function stepJet(j, dt) {
    const wnd = j.wind ?? wind;
    j.pw += ((j.on ? j.power : 0) - j.pw) * min(1, dt * (j.on ? 3.5 : 7));
    if (!j.on && j.pw < 0.03) j.pw = 0;
    if (j.kind !== 'kanon') { j.clock += dt; if (!j.on && j.pw === 0) jets.delete(j.id); sprinkle(j, dt, wnd); return; }
    j.acc += min(dt, 0.1);
    while (j.acc >= STEP) {
      j.acc -= STEP;
      j.clock += STEP;
      // the gun ticks round: every beat of the hammer turns it one notch
      const beat = j.clock * BEAT, fb = beat % 1, bb = floor(beat) + smooth(0.1, 0.75, fb);
      const s = (bb / BEAT / PERIOD) % 1, tri = s < 0.5 ? s * 4 - 1 : 3 - s * 4;
      const a = j.ang = j.dir * PI / 2 + (sin(tri * PI / 2) * 0.35 + tri * 0.65) * j.sweep / 2;
      const q = j.head * F, h = j.hist, c = cos(a), sn = sin(a);
      h[q] = (j.x - j.y) * 16; h[q + 1] = (j.x + j.y) * 8; h[q + 2] = (c - sn) * 16; h[q + 3] = (c + sn) * 8;
      h[q + 4] = j.pw; h[q + 5] = 0.5 + 0.5 * cos((fb - 0.3) * PI * 2); h[q + 6] = 0.93 + 0.1 * h[q + 5] + 0.05 * hh(j.n * 7);
      j.head = (j.head + 1) % HIST; j.n++;
      while (j.land < j.n - 1) {                                               // parcels that reach the ground
        const age = (j.n - 1 - j.land) * STEP, k = mod(j.head - (j.n - j.land), HIST) * F, p = h[k + 4];
        if (age < flight(p) && age < (HIST - 4) * STEP) break;
        if (p > 0.08) touch(j, k, j.land, wnd);
        j.land++;
      }
    }
    if (!j.on && j.pw === 0 && j.land >= j.n - 1) jets.delete(j.id);
    const lit = L.sun * clamp(1.4 - (W.cloud || 0) * 1.6) * (rain > 0.05 ? 0 : 1) * j.pw;
    j.bow += (lit - j.bow) * min(1, dt * 1.2);
    j.bx += (j.lx - j.bx) * min(1, dt * 1.1); j.by += (j.ly - j.by) * min(1, dt * 1.1);
  }
  function touch(j, q, n, wnd) {
    const r1 = hh(n * 3), r2 = hh(n * 5 + 1);
    parcel(j, q, 1, wnd);
    const x = PX + (r1 - 0.5) * 22, y = PY + (r2 - 0.5) * 11;
    if (!j.lx && !j.ly) { j.bx = PX; j.by = PY; }
    j.lx = PX; j.ly = PY;
    if (n % 3 === 0) ring(x, y, r1 > 0.7 ? 0 : 1);
    if (n % 2) crown(x, y);
    if (n % (reduced ? 12 : 4) === 0) {                                        // and bounces off leaves and soil
      const i = spawn(PIX, x, y, 1, j.hist[q + 2] * (0.6 + r1) + (r2 - 0.5) * 30, j.hist[q + 3] * 0.8, 40 + r2 * 45, 0.5);
      G[i] = 300; A[i] = 1; C[i] = WATER[n % 3];
    }
    if (n % (reduced ? 36 : 11) === 0) {
      const i = spawn(MIST, x, y, 3 + r2 * 7, j.hist[q + 2] * 0.5, 0, 6, 1.1 + r1 * 0.6);
      A[i] = 1; B[i] = 7;
    }
  }

  function sprinkle(j, dt, wnd) {
    j.mist += dt * j.pw;
    if (j.kind === 'ramp') {
      const px = -sin(j.dir * PI / 2), py = cos(j.dir * PI / 2);               // along the boom
      while (j.mist > 0.022) {
        j.mist -= 0.022;
        const t = (rnd() - 0.5) * j.width, b = (rnd() - 0.5) * 0.9, x = j.x + px * t + py * b, y = j.y + py * t - px * b;
        ring((x - y) * 16 + wnd * 0.5, (x + y) * 8, 1);
        if (rnd() < 0.45) crown((x - y) * 16 + wnd * 0.5, (x + y) * 8 - 1);
        if (rnd() < 0.05) { const i = spawn(MIST, (x - y) * 16, (x + y) * 8, 3, 0, 0, 5, 1.2); A[i] = 1; B[i] = 5; }
      }
    } else while (j.mist > 0.05) {
      j.mist -= 0.05;
      const x = j.x + rnd() * j.w, y = j.y + floor(rnd() * j.h * 2) / 2 + 0.25;
      ring((x - y) * 16, (x + y) * 8, 2);
    }
  }

  // scratch for one jet: positions are worked out once, then drawn in colour passes
  const QN = HIST * 5, QX = new Int16Array(QN), QY = new Int16Array(QN), QC = new Uint8Array(QN), QW = new Uint8Array(QN), QH = new Uint8Array(QN);
  const GLX = new Int16Array(300), GLY = new Int16Array(300);                  // glints, drawn again on top of the night
  let gl = 0, glFrame = -1, m = 0;
  const put = (x, y, w, h, c) => { QX[m] = round(x - w / 2); QY[m] = round(y - h / 2); QW[m] = w; QH[m] = h; QC[m++] = c; };
  function drawCannon(g, j, ox, oy) {
    const wnd = j.wind ?? wind, h = j.hist, f = j.acc / STEP, N = min(j.n, HIST - 2);
    m = 0;
    for (let k = 0; k < N; k++) {
      const q = mod(j.head - 1 - k, HIST) * F, p = h[q + 4], n = j.n - 1 - k;
      if (p < 0.05) continue;
      const Tf = flight(p), u = (k + f) * STEP / Tf, pulse = h[q + 5], r1 = hh(n * 3 + 11), r2 = hh(n * 7 + 5), r3 = hh(n * 13 + 2), r4 = hh(n * 17 + 8);
      if (u < 1) {
        parcel(j, q, u, wnd);
        const x = PX + ox, y = PY - PH + oy;
        const spread = u < 0.3 ? 0 : (u - 0.3) ** 1.2 * 21 * (1.2 - pulse * 0.55);
        const broken = smooth(0.42, 0.95, u + (0.5 - pulse) * 0.26);           // the lumps hold together longest
        if (r3 >= broken * 0.62) {
          const c = pulse > 0.58 || r4 > 0.82 ? 3 : 2;                         // white lumps travel down a paler stream
          if (u < 0.09) put(x, y, 2, 2, c);
          else if (u < 0.2) put(x, y, 3, 3, c);
          else if (u < 0.62) put(x + (r1 - 0.5) * spread, y + (r2 - 0.5) * spread * 0.7, broken < 0.3 ? (pulse > 0.55 ? 5 : 4) : r1 > 0.35 ? 4 : 3, broken < 0.3 && pulse > 0.55 ? 4 : 3, c);
          else put(x + (r1 - 0.5) * spread, y + (r2 - 0.5) * spread * 0.8, r1 > 0.35 ? 2 : r1 > 0.12 ? 1 : 3, 2 + (r2 * 2.6 | 0), c);
        }
        if (u > 0.22) {                                                        // loose drops round the core
          put(x + (r2 - 0.5) * (spread * 2.1 + 5), y + (r4 - 0.42) * (spread * 1.5 + 5), 1, u > 0.65 ? 2 : 1, r2 > 0.55 ? 3 : 1);
          if (u > 0.5 && r4 > 0.4) put(x + (r3 - 0.5) * (spread * 2.6 + 4), y + (r1 - 0.35) * (spread * 1.8 + 4), 1, 2, 1);
        }
      }
      if (r3 < 0.8) {                                                          // the veil: drops that let go early and fall
        const ud = 0.2 + 0.62 * r1;
        if (u > ud) {
          const b = (u - ud) * Tf;
          parcel(j, q, ud, wnd);
          const z = PH + 30 * (0.5 - ud) * b - 200 * b * b;
          if (z > 0) {
            const go = j.range * p * 0.75 * b;
            put(PX + h[q + 2] * go + (wnd * 2.8 + (r2 - 0.5) * 30) * b + ox, PY + h[q + 3] * go - z + (r4 - 0.5) * 14 * b + oy, 1, b > 0.2 ? 3 : b > 0.1 ? 2 : 1, 0);
          }
        }
      }
    }
    const M = m;
    g.globalAlpha = 0.6; g.fillStyle = PAL.blue[4];
    for (let i = 0; i < M; i++) if (QC[i] === 0) g.fillRect(QX[i], QY[i], 1, QH[i]);
    g.globalAlpha = 1; g.fillStyle = PAL.blue[3];                              // shaded underside
    for (let i = 0; i < M; i++) if (QC[i] > 1 && QW[i] > 1) g.fillRect(QX[i], QY[i] + 1, QW[i], QH[i]);
    g.fillStyle = PAL.water[5];
    for (let i = 0; i < M; i++) if (QC[i]) g.fillRect(QX[i], QY[i], QW[i], QH[i]);
    g.fillStyle = PAL.white[5];
    for (let i = 0; i < M; i++) if (QC[i] === 3) {
      g.fillRect(QX[i], QY[i], max(1, QW[i] - 1), max(1, QH[i] - 1));
      if (gl < 300 && (i & 1)) { GLX[gl] = QX[i]; GLY[gl++] = QY[i]; }
    }
  }
  function jetShadow(g, j, ox, oy) {
    const wnd = j.wind ?? wind, h = j.hist, N = min(j.n, HIST - 2);
    for (let k = 4; k < N; k += 2) {
      const q = mod(j.head - 1 - k, HIST) * F, p = h[q + 4], u = k * STEP / flight(p);
      if (p < 0.1 || u >= 0.95) continue;
      parcel(j, q, u, wnd);
      if (u > 0.5 && hh((j.n - k) * 3) > 0.6) continue;
      g.fillRect(round(PX + ox) - 1, round(PY + oy), u < 0.6 ? 3 : 2, 1);
    }
  }
  /** A curtain: flickering sheets of fine spray under the boom, drops in front, a row of splashes at the foot. */
  function drawBoom(g, j, ox, oy) {
    const wnd = j.wind ?? wind, a = j.dir * PI / 2, px = -sin(a), py = cos(a), hw = j.width / 2, pw = j.pw;
    const ax = (j.x - px * hw - j.y + py * hw) * 16 + ox, ay = (j.x - px * hw + j.y - py * hw) * 8 + oy;
    const lx = (px - py) * j.width * 16, ly = (px + py) * j.width * 8, w = abs(lx), beat = floor(T * 16);
    for (let layer = 0; layer < 2; layer++) {
      const back = layer ? 0.32 : -0.22, bx = (cos(a) - sin(a)) * back * 16 + wnd * 0.6, by = (cos(a) + sin(a)) * back * 8;
      g.fillStyle = layer ? PAL.water[5] : PAL.blue[4];
      for (let i = 0; i < w; i++) {
        const n = hh(i * 7 + beat * 13 + layer * 5) * 0.55 + hh(i * 3 + (beat >> 2) * 7) * 0.45, fan = abs(((i / 6.7) % 1) - 0.5) * 2;   // denser under each nozzle
        const al = (n - 0.28 + (1 - fan) * 0.12) * pw;
        if (al < 0.12) continue;
        const t = i / w, h = j.z - 1, top = floor(h * 0.18 * fan);
        g.globalAlpha = min(0.78, al * 1.15);
        g.fillRect(round(ax + lx * t + bx * 0.35), round(ay + ly * t - h + top + by * 0.35), 1, floor(h * 0.5));
        g.globalAlpha = min(0.62, al * 0.95);
        g.fillRect(round(ax + lx * t + bx), round(ay + ly * t - h * 0.5 + by), 1, floor(h * 0.5) + 1);
      }
    }
    const n = round(j.width / 0.21), per = reduced ? 3 : 6;
    for (let i = 0; i <= n; i++) {
      const t = (i / n - 0.5) * j.width, nx = j.x + px * t, ny = j.y + py * t, sx = (nx - ny) * 16 + ox, sy = (nx + ny) * 8 + oy;
      for (let k = 0; k < per; k++) {
        const s = i * 37 + k * 11, c = j.clock * 2.9 + hh(s), ph = c % 1, cy = floor(c);
        if (hh(s + cy * 5) > pw) continue;
        const along = (hh(s + cy * 3) - 0.5) * 0.7, back = (hh(s + cy * 7 + 1) - 0.5) * 1.3, e = 1 - (1 - ph) * (1 - ph);
        const tx = px * along + py * back, ty = py * along - px * back;
        const x = round(sx + (tx - ty) * 16 * e + wnd * 0.8 * ph * ph), y = round(sy + (tx + ty) * 8 * e - j.z * (1 - ph * ph * 0.9 - ph * 0.1)), q = k % 3;
        g.globalAlpha = q === 2 ? 0.7 : 1; g.fillStyle = q === 0 ? PAL.white[5] : q === 1 ? PAL.water[5] : PAL.blue[3];
        g.fillRect(x, y, 1, ph > 0.3 ? 2 : 1);
        if (q === 0 && gl < 300) { GLX[gl] = x; GLY[gl++] = y; }
      }
      if (i % 2 === 0) { g.globalAlpha = pw; g.fillStyle = PAL.white[5]; g.fillRect(round(sx), round(sy - j.z), 1, 2); }
    }
    g.globalAlpha = 1;
  }
  /** Drip: along every row a drop swells, lets go and lands. Few and clear beats many and tiny. */
  function drawDrip(g, j, ox, oy) {
    const rows = round(j.h * 2), per = round(j.w * (reduced ? 0.25 : 0.5)), d = drops();
    for (let r = 0; r < rows; r++) for (let k = 0; k < per; k++) {
      const s = r * 53 + k * 19, c = j.clock * 0.95 + hh(s), ph = c % 1, cy = floor(c);
      if (ph > 0.62 || hh(s + cy * 3) > j.pw) continue;
      const x = j.x + ((k + hh(s + cy * 9)) / per) * j.w, y = j.y + r / 2 + 0.25;
      const sx = round((x - y) * 16 + ox), sy = round((x + y) * 8 + oy);
      if (ph > 0.52) { g.drawImage(crowns()[ph > 0.57 ? 1 : 0], sx - 2, sy - 3); continue; }
      const fall = ph < 0.26 ? 0 : (ph - 0.26) * (ph - 0.26) * 125, m = d[ph < 0.07 ? 0 : ph < 0.15 ? 1 : 2];
      g.drawImage(m, sx - (m.width >> 1), round(sy - 9 + fall) - (m.height >> 1));
      if (gl < 300) { GLX[gl] = sx; GLY[gl++] = round(sy - 9 + fall); }
    }
  }

  // ---- weather state ---------------------------------------------------------------------
  let gust = 2, flash = 0, flashAt = 3, boltT = -9, bolt = new Int16Array(0), boltN = 0, cloudX = 0, fogX = 0;
  const WS = 5, wsX = new Float32Array(WS), wsY = new Float32Array(WS), wsT = new Float32Array(WS).fill(9), wsK = new Uint8Array(WS);
  // a wind streak: a long lazy wave that ends in one curl
  const PATHN = 150, paths = [0, 1, 2].map((k) => {
    const p = new Int16Array(PATHN * 2);
    let x = 0, y = 0;
    for (let i = 0; i < PATHN; i++) {
      p[i * 2] = round(x); p[i * 2 + 1] = round(y);
      const curl = i > 84 + k * 8 && i < 84 + k * 8 + 40, a = curl ? -((i - 84 - k * 8) / 40) * PI * 2 : sin(i * 0.05 + k * 2) * 0.28;
      x += cos(a); y += sin(a);
    }
    return p;
  });
  function strike() {
    if (reduced) return;
    flash = 1; boltT = T;
    if (!bolt.length) bolt = new Int16Array(240);
    let x = view.w * (0.15 + rnd() * 0.7), y = -4, d = rnd() * 2 - 1;
    const end = view.h * (0.3 + rnd() * 0.3);
    boltN = 0;
    while (y < end && boltN < 118) {
      bolt[boltN * 2] = round(x); bolt[boltN * 2 + 1] = round(y); boltN++;
      if (rnd() < 0.28) d = rnd() * 3 - 1.5;
      x += d * 1.4; y += 2;
    }
  }

  function update(dt, world, v) {
    dt = clamp(dt || 0, 0, 0.1);
    if (v) view = v;
    T += dt; frame++;
    const w = W = (world && world.weather) || NONE;
    wind = (w.wind || 0) * (w.windDir || 1); rain = w.rain || 0; snow = !!world && world.season === 'vinter';
    light(world ? world.hour : 12, world);
    wet = clamp(wet + (rain > 0.05 && !snow ? rain * dt * 0.35 : -dt * 0.045));
    cloudX += (5 + abs(wind) * 2.4) * (wind < 0 ? -1 : 1) * dt; fogX += (1.5 + wind * 0.8) * dt;

    for (const j of jets.values()) { stepJet(j, dt); j.on = false; }
    alive = 0;
    for (let i = 0; i < CAP; i++) if (K[i]) { stepParticle(i, dt); alive++; }

    const air = abs(wind);
    if (air > 4.5) {                                                           // gusts: a streak, and leaves now and then
      gust -= dt * (air - 3) * 0.28 * few;
      if (gust < 0) {
        gust = 0.6 + rnd() * 1.2;
        const s = wind < 0 ? -1 : 1;
        for (let k = 0; k < WS; k++) if (wsT[k] > 1.6) { wsT[k] = 0; wsX[k] = view.x + view.w * (0.5 - s * 0.45 + (rnd() - 0.3) * 0.6 * s); wsY[k] = view.y + view.h * (0.1 + rnd() * 0.75); wsK[k] = floor(rnd() * 3); break; }
        if (!snow && rnd() < 0.65) {
          const c = (world.dryness || 0) > 0.5 && rnd() < 0.6 ? 'straw' : rnd() < 0.5 ? 'leaf' : 'grass';
          for (let k = 0; k < 2 + air * 0.3; k++) { const i = spawn(LEAF, view.x + (s > 0 ? -10 : view.w + 10) + rnd() * 60 * s, view.y + rnd() * view.h, 12 + rnd() * 20, wind * 9, 6, 0, 3 + rnd() * 2.5); S[i] = leaves(c); A[i] = rnd() * 9; }
        }
      }
    }
    for (let k = 0; k < WS; k++) wsT[k] += dt;
    if (w.storm && !reduced && (flashAt -= dt) < 0) { flashAt = 3.5 + rnd() * 6; strike(); }
    flash = max(0, flash - dt * 2.6);
  }

  function stepParticle(i, dt) {
    const a = AGE[i] += dt;
    if (a < 0) return;                                                         // born later (staggered bursts)
    if (a >= LIFE[i]) {
      const cb = CB[i], k = K[i];
      if ((k === COIN || k === ICON) && TX[i] === TX[i]) { const s = spawn(STAR, X[i], Y[i], Z[i], 0, 0, 0, 0.3); S[s] = stars('yellow'); }
      K[i] = 0; S[i] = null; CB[i] = null;
      if (cb) cb(i);
      return;
    }
    switch (K[i]) {
      case PIX: case CONF:
        VZ[i] -= G[i] * dt;
        if (K[i] === CONF) { const d = 1 - min(1, dt * 2.4); VX[i] = VX[i] * d + wind * 3 * (1 - d); VY[i] *= d; if (VZ[i] < -32) VZ[i] = -32; }
        X[i] += VX[i] * dt; Y[i] += VY[i] * dt; Z[i] += VZ[i] * dt;
        if (Z[i] <= 0 && VZ[i] < 0) {
          Z[i] = 0;
          if (K[i] === CONF) { VX[i] = VY[i] = VZ[i] = G[i] = 0; } else if (B[i] > 0) { VZ[i] = VZ[i] < -30 ? -VZ[i] * B[i] : 0; if (!VZ[i]) G[i] = 0; VX[i] *= 0.45; VY[i] *= 0.45; } else { if (B[i] < 0 && (i & 1)) ring(X[i], Y[i], 1); K[i] = 0; }
        }
        break;
      case PUFF: case MIST: {
        const d = min(1, dt * (K[i] === MIST ? 1.6 : 1.1));
        VX[i] += (wind * 4.5 - VX[i]) * d; VY[i] -= VY[i] * d; VZ[i] -= VZ[i] * d * 0.5;
        X[i] += VX[i] * dt; Y[i] += VY[i] * dt; Z[i] += VZ[i] * dt;
        break;
      }
      case LEAF: {
        const s = T * 3 + A[i];
        VX[i] += (wind * 8 + sin(s) * 14 - VX[i]) * min(1, dt * 1.5);
        X[i] += VX[i] * dt; Y[i] += (VY[i] + sin(s * 0.7) * 5) * dt;
        Z[i] += (VZ[i] - 9 + cos(s) * 13) * dt; VZ[i] *= 1 - min(1, dt);
        if (Z[i] < 0) { Z[i] = 0; VX[i] *= 0.9; }
        break;
      }
      case COIN: case ICON:
        if (a > A[i] && TX[i] === TX[i]) {
          if (G[i]) { G[i] = 0; VX[i] = X[i]; VY[i] = Y[i]; VZ[i] = Z[i]; }     // the velocity slots now hold the start point
          const t = (a - A[i]) / (LIFE[i] - A[i]), e = t * t * (1.6 * t - 0.6 + (1 - t) * 0.4);
          X[i] = lerp(VX[i], view.x + TX[i], e); Y[i] = lerp(VY[i], view.y + TY[i], e); Z[i] = VZ[i] * (1 - e) + sin(t * PI) * 10;
          if (!reduced && t > 0.35 && (frame + i) % 5 === 0) { const s = spawn(STAR, X[i] + rnd() * 4 - 2, Y[i] + rnd() * 4 - 2, Z[i], 0, 0, 0, 0.22); S[s] = stars('yellow'); }
        } else {
          VZ[i] -= G[i] * dt; X[i] += VX[i] * dt; Y[i] += VY[i] * dt; Z[i] += VZ[i] * dt;
          if (Z[i] <= 0 && VZ[i] < 0) { Z[i] = 0; VZ[i] = VZ[i] < -50 ? -VZ[i] * 0.45 : 0; VX[i] *= 0.5; VY[i] *= 0.5; }
        }
        break;
      case GLYPH: X[i] += VX[i] * dt; Z[i] += VZ[i] * dt; VZ[i] *= 1 - min(1, dt * 0.7); break;
      default: X[i] += VX[i] * dt; Z[i] += VZ[i] * dt;
    }
  }

  function drawParticle(g, i, ox, oy) {
    const a = AGE[i];
    if (a < 0) return;
    const x = round(X[i] + ox), y = round(Y[i] - Z[i] + oy), t = a / LIFE[i];
    if (x < -20 || y < -20 || x > view.w + 20 || y > view.h + 20) return;
    switch (K[i]) {
      case PIX: g.fillStyle = C[i]; g.fillRect(x, y, A[i], A[i] > 1 && t < 0.7 ? 2 : 1); break;
      case PUFF: {
        const s = min(PUFF_R.length - 1, round(lerp(A[i], B[i], sqrt(t)))), l = t < 0.35 ? 0 : t < 0.58 ? 1 : t < 0.8 ? 2 : 3, m = S[i][s * 4 + l];
        g.globalAlpha = 0.9 - t * 0.5; g.drawImage(m, x - (m.width >> 1), y - (m.height >> 1)); g.globalAlpha = 1;
        break;
      }
      case MIST: {
        const m = mist(min(MISTS - 1, round(lerp(A[i], B[i], sqrt(t)))));
        g.globalAlpha = 0.24 * min(1, t * 6) * (1 - t); g.drawImage(m, x - (m.width >> 1), y - (m.height >> 1)); g.globalAlpha = 1;
        break;
      }
      case LEAF: { const m = S[i][floor(T * 7 + A[i]) & 3]; if (t < 0.9 || frame & 2) g.drawImage(m, x, y); break; }
      case BUB: { const m = bubbles()[t > 0.88 ? 4 : t < 0.15 ? 0 : t < 0.35 ? 1 : t < 0.65 ? 2 : 3]; g.drawImage(m, x - (m.width >> 1) + round(sin(T * 4 + A[i])), y - (m.height >> 1)); break; }
      case STAR: { const m = S[i][min(7, floor(t * 8))]; g.drawImage(m, x - (m.width >> 1), y - (m.height >> 1)); break; }
      case CONF: {
        const f = sin(T * 11 + A[i]);
        if (t > 0.85 && frame & 2) break;
        g.fillStyle = C[i]; if (f > 0.35) g.fillRect(x, y, 3, 2); else if (f > -0.35) g.fillRect(x, y, 3, 1); else g.fillRect(x, y, 2, 2);
        break;
      }
      case COIN: { const m = S[i][floor(a * 13 + B[i]) & 3]; if (TX[i] === TX[i] || t < 0.85 || frame & 2) g.drawImage(m, x - (m.width >> 1), y - m.height + 2); break; }
      case ICON: if (TX[i] === TX[i] || t < 0.8 || frame & 2) g.drawImage(S[i], x - (S[i].width >> 1), y - S[i].height + 2); break;
      case GLYPH: {
        if (t > 0.86 && frame & 2) break;
        const b = B[i];
        let m, dx = 0, dy = 0;
        if (b === 9) { m = S[i]; dy = a < 0.32 ? -abs(round(sin(a * 9.8) * 7)) + (a < 0.06 ? 5 : 0) : 0; } else {
          if (b === 1) m = S[i][a < 0.07 ? 0 : a < 0.14 || t > 0.8 ? 1 : 2]; else if (b === 2) m = S[i][floor(A[i]) & 1]; else m = S[i][b - 3];
          dx = round(sin(a * 3.4 + A[i]) * (b === 2 ? 3.4 : 2.2));
        }
        g.drawImage(m, x - (m.width >> 1) + dx, y - m.height + dy);
      }
    }
  }

  // The scene may hand over a context that is translated to world px, or an untranslated one. Draw in canvas px either way.
  let OX = 0, OY = 0;
  function begin(g, v) {
    if (v) view = v;
    const m = g.getTransform();
    g.save();
    OX = m.e || m.f ? round(m.e) : -round(view.x); OY = m.e || m.f ? round(m.f) : -round(view.y);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
  }

  // ---- under the sprites ------------------------------------------------------------------
  function drawGround(g, v, world) {
    begin(g, v);
    const vw = view.w, vh = view.h;
    if (wet > 0.04) {
      const { pud } = places();
      for (let i = 0; i < pud.length; i += 4) {
        const x = pud[i] + OX, y = pud[i + 1] + OY, late = pud[i + 3] * 0.55;
        if (x < -14 || y < -10 || x > vw + 14 || y > vh + 10 || wet < late) continue;
        const grow = (wet - late) * 3, k = min(pud[i + 2], floor(grow * 4)), m = puddle(k);
        g.globalAlpha = min(0.85, grow * 2);
        g.drawImage(m, x - (m.width >> 1), y - (m.height >> 1));
      }
      g.globalAlpha = 1;
    }
    if (!cloudsOver) drawClouds(g, vw, vh);
    if (jets.size) {
      g.globalAlpha = 0.2; g.fillStyle = PAL.ink;
      for (const j of jets.values()) if (j.kind === 'kanon') jetShadow(g, j, OX, OY);
      g.globalAlpha = 1;
    }
    const rf = ringFrames();
    for (let i = 0; i < RN; i++) {
      const sm = RS[i], a = max(0, T - RT[i]) / (sm === 2 ? 0.5 : sm ? 0.32 : 0.5);
      if (a >= 1) continue;
      const m = rf[min(4, floor(a * (sm === 2 ? 2 : sm ? 3 : 5)))];
      g.globalAlpha = 0.9 - a * 0.55; g.drawImage(m, round(RX[i] + OX) - 10, round(RY[i] + OY) - 6);
    }
    g.globalAlpha = 1;
    if (rain > 0.03 && !snow) {                                                // rings where rain hits the ground
      const n = min(150, vw * vh / 700 * rain) * few | 0, dw = vw + 24, dh = vh + 16;
      for (let i = 0; i < n; i++) {
        const c = T * 2.6 + hh(i * 3), ph = c % 1, cy = floor(c);
        if (ph > 0.6) continue;
        const x = floor(mod(hh(i * 5 + cy * 17) * dw + OX, dw)) - 12, y = floor(mod(hh(i * 11 + cy * 29) * dh + OY, dh)) - 8;
        g.globalAlpha = 0.6 - ph * 0.6; g.drawImage(rf[ph < 0.2 ? 0 : ph < 0.42 ? 1 : 2], x - 10, y - 6);
      }
      g.globalAlpha = 1;
    }
    for (let i = 0; i < 6; i++) drawPing(g, i, 1);
    g.restore();
  }
  function drawPing(g, i, alpha) {
    const t = T - PGT[i];
    if (t > 2.4) return;
    for (let k = 0; k < 3; k++) {
      const r = floor((t - k * 0.3) * 30);
      if (r < 2 || r >= PING_R) continue;
      const m = pingRing(r), f = r / PING_R;
      g.globalAlpha = alpha * (f < 0.4 ? 1 : f < 0.7 ? 0.75 : 0.45);
      g.drawImage(m, round(PGX[i] + OX) - r - 6, round(PGY[i] + OY) - (r >> 1) - 5);
    }
    g.globalAlpha = 1;
  }
  const CW = 1240, CH = 760;                                                   // clouds wrap in a patch larger than any view
  function drawClouds(g, vw, vh) {
    const cl = W.cloud ?? 0.25, a = L.sun * (cl < 0.7 ? 0.2 : lerp(0.2, 0.05, (cl - 0.7) / 0.3));
    if (a < 0.02 || snow) return;
    const n = 3 + round(cl * 5);
    g.globalAlpha = a;
    for (let i = 0; i < n; i++) {
      const m = cloudShadow(i % CLOUDS), x = floor(mod(hh(i * 91 + 7) * 300 + i * CW / n + cloudX + OX, CW)) - 330, y = floor(mod(((i * 0.618) % 1) * CH + cloudX * 0.12 + OY, CH)) - 130;
      if (x < vw && y < vh && x + m.width > 0 && y + m.height > 0) g.drawImage(m, x, y);
    }
    g.globalAlpha = 1;
  }

  // ---- above the sprites ------------------------------------------------------------------
  const water = (g, j) => (j.kind === 'ramp' ? drawBoom : j.kind === 'dropp' ? drawDrip : drawCannon)(g, j, OX, OY);
  /** Optional: draw one jet now, among the sprites, so that a house in front can cover it. drawAir then leaves it out. */
  function drawJet(g, id, v) {
    const j = jets.get(id);
    if (!j || j.drawn === frame) return;
    if (glFrame !== frame) { gl = 0; glFrame = frame; }
    begin(g, v); water(g, j); g.restore();
    j.drawn = frame;
  }
  function drawAir(g, v, world) {
    begin(g, v);
    const vw = view.w, vh = view.h, hour = world ? world.hour : 12;
    if (glFrame !== frame) { gl = 0; glFrame = frame; }
    if (cloudsOver) drawClouds(g, vw, vh);
    drawFog(g, vw, vh, hour);
    for (const j of jets.values()) if (j.bow > 0.04 && j.kind === 'kanon') {
      const m = rainbow(), f = j.bow * 0.75 * smooth(90, 30, hypot(j.lx - j.bx, (j.ly - j.by) * 2));
      if (f > 0.02) { g.globalAlpha = f; g.drawImage(m, round(j.bx + OX) - 27, round(j.by + OY) - 31); }
    }
    g.globalAlpha = 1;
    for (const j of jets.values()) if (j.drawn !== frame) water(g, j);
    const cf = crowns();
    for (let i = 0; i < 64; i++) {
      const a = max(0, T - CNT[i]) / 0.24;           // the clock is a double, the table is not
      if (a < 1) { const m = cf[floor(a * 3)]; g.drawImage(m, round(CNX[i] + OX) - (m.width >> 1), round(CNY[i] + OY) - m.height + 1); }
    }
    g.fillStyle = PAL.white[5];                                                // what was just watered glitters for a moment
    for (let i = 0; i < RN; i++) {
      const a = T - RT[i];
      if (a > 0.25 && a < 1.7 && !(i & 1) && (floor(a * 9) + i * 3) % 5 === 0) g.fillRect(round(RX[i] + OX), round(RY[i] + OY) - 2 - (i % 5), 1, 1);
    }
    for (let i = 0; i < CAP; i++) if (K[i] && !LIT[K[i]]) drawParticle(g, i, OX, OY);
    drawPollen(g, vw, vh, hour);
    drawWind(g);
    if (rain > 0.03) (snow ? drawSnow : drawRain)(g, vw, vh);
    g.restore();
  }
  function drawFog(g, vw, vh, hour) {
    const f = W.fog || 0, dawn = max(smooth(2.6, 4.2, hour) * smooth(7.4, 5.4, hour), smooth(21.5, 23, hour) * 0.35) * (snow || rain > 0.1 || abs(wind) > 6 ? 0 : 1);
    if (f < 0.03 && dawn < 0.03) return;
    const p = places().fog, low = places().low * 3;
    for (let i = 0; i < p.length; i += 3) {
      const a = i < low ? max(f, dawn * 0.5) : f * 0.85;                       // water always gets a thin morning veil
      if (a < 0.03) continue;
      const m = fogBank(p[i + 2]), x = round(p[i] + OX + sin(T * 0.12 + i) * 16 + mod(fogX + i * 7, 90) - 45) - FW / 2, y = round(p[i + 1] + OY + sin(T * 0.09 + i * 2) * 3) - FH / 2 - 6;
      if (x > vw || y > vh || x < -FW || y < -FH) continue;
      g.globalAlpha = a * 0.78; g.drawImage(m, x, y);
    }
    g.globalAlpha = 1;
  }
  function drawPollen(g, vw, vh, hour) {
    const a = smooth(16.6, 18.2, hour) * smooth(21, 20, hour) * (1 - L.dull) * (snow || rain > 0.03 ? 0 : 1);
    if (a < 0.05) return;
    const n = round(vw * vh / 2400 * few), dw = vw + 10, dh = vh + 10;
    for (let i = 0; i < n; i++) {
      const b = sin(T * (0.7 + hh(i) * 0.9) + i * 2.4);
      if (b < -0.1) continue;
      const x = floor(mod(hh(i * 7) * dw + T * (4 + wind * 3 + hh(i * 3) * 4) + sin(T * 0.6 + i) * 6 + OX, dw)) - 5, y = floor(mod(hh(i * 13) * dh - T * (1 + hh(i * 5) * 3) + sin(T * 0.8 + i * 3) * 5 + OY, dh)) - 5;
      g.globalAlpha = a * (b > 0.55 ? 0.95 : 0.5); g.fillStyle = b > 0.75 ? PAL.yellow[4] : PAL.straw[4];
      g.fillRect(x, y, 1, 1);
    }
    g.globalAlpha = 1;
  }
  function drawWind(g) {
    const s = wind < 0 ? -1 : 1;
    g.fillStyle = PAL.white[5];
    for (let k = 0; k < WS; k++) {
      const t = wsT[k] / 1.6;
      if (t >= 1) continue;
      const p = paths[wsK[k]], head = floor(t * (PATHN + 46)), x = round(wsX[k] + OX), y = round(wsY[k] + OY);
      for (let i = max(0, head - 46); i < min(PATHN, head); i++) {
        const q = (head - i) / 46;
        g.globalAlpha = q < 0.35 ? 0.8 : q < 0.7 ? 0.5 : 0.25;
        g.fillRect(x + p[i * 2] * s, y + p[i * 2 + 1], 1, 1);
      }
    }
    g.globalAlpha = 1;
  }
  function drawRain(g, vw, vh) {
    const n = min(460, vw * vh / 270 * rain ** 0.75) * few | 0, sl = clamp(round(wind * 0.55), -5, 5), dw = vw + 40, dh = vh + 24;
    for (let i = 0; i < n; i++) {
      const l = i % 5 === 0 ? 2 : i % 5 < 3 ? 1 : 0, f = T * (230 + l * 95) + hh(i * 3) * dh, y0 = f + OY, cy = floor(y0 / dh), y = y0 - cy * dh;
      const m = rainStreak(l, sl), x = mod(hh(i * 7 + cy * 31) * dw + y * sl / 8 + OX, dw) - 20;
      g.drawImage(m, floor(x), floor(y) - 16);
    }
    const cf = crowns(), k = n * 0.28 | 0;
    g.globalAlpha = 0.75;
    for (let i = 0; i < k; i++) {
      const c = T * 3.1 + hh(i * 9), ph = c % 1, cy = floor(c);
      if (ph > 0.45) continue;
      const m = cf[floor(ph / 0.15)];
      g.drawImage(m, floor(mod(hh(i * 5 + cy * 13) * dw + OX, dw)) - 20, floor(mod(hh(i * 3 + cy * 37) * dh + OY, dh)) - 12);
    }
    g.globalAlpha = 1;
  }
  function drawSnow(g, vw, vh) {
    const n = min(420, vw * vh / 260 * sqrt(rain)) * few | 0, dw = vw + 20, dh = vh + 12;
    g.fillStyle = PAL.white[5];
    for (let i = 0; i < n; i++) {
      const l = i % 4, f = T * (13 + l * 7) + hh(i * 3) * dh + OY, cy = floor(f / dh), y = floor(f - cy * dh) - 6;
      const x = floor(mod(hh(i * 7 + cy * 31) * dw + T * wind * 5 + sin(T * (0.8 + hh(i)) + i) * 7 + OX, dw)) - 10;
      g.globalAlpha = l === 0 ? 0.6 : 0.95;
      if (l > 1) {                                                              // big flakes carry their own shade, or they drown in the snow on the ground
        g.fillStyle = PAL.blue[4]; g.fillRect(x + 1, y + 1, l - 1, l - 1); g.fillStyle = PAL.white[5];
        g.fillRect(x, y, l - 1, l - 1);
      } else g.fillRect(x, y, 1, 1);
    }
    g.globalAlpha = 1;
  }

  // ---- light --------------------------------------------------------------------------------
  let lm = null, lg = null, tmp = null, tg = null, rays = null;
  /** Low sun: a few broad beams from the upper left, stepped and dithered. One sheet, cropped to the view, so zooming costs nothing. */
  function sunRays(w, h) {
    if (rays && rays.width >= w && rays.height >= h) return rays;
    const W2 = max(w, 720), H2 = max(h, 440), p = new Px(W2, H2), c = ['#ffdc780e', '#ffe0821c', '#ffe6942c', '#ffecac3c'].map(pack);
    const beam = new Float32Array(H2 + 1200);
    for (let i = 0; i < beam.length; i++) beam[i] = clamp((vnoise(i, 0, 46, 3) * 0.7 + vnoise(i, 0, 17, 4) * 0.3) * 2.2 - 0.55);
    for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
      const far = clamp(1.15 - (x / W2 * 0.6 + y / H2 * 0.75)), v = beam[clamp(y - (x * 0.62 | 0) + 900, 0, beam.length - 1)] * far * 4 + far * 0.8, i = v | 0;
      const k = v - i > bayer(x, y) ? i + 1 : i;
      if (k > 0) p.d[y * W2 + x] = c[min(3, k - 1)];
    }
    return rays = p.toCanvas();
  }
  function drawLights(g, lights, strength, map) {
    for (let i = 0; i < lights.length; i++) {
      const l = lights[i], kind = KIND[l.kind] || l.kind || 'lampa', c = map ? pale(l.c || GLOW) : l.c || GLOW, r = max(4, round((l.r || 24) / 2) * 2);
      if (l.x < -r * 2 || l.y < -r * 2 || l.x > view.w + r * 2 || l.y > view.h + r * 2) continue;
      const wob = kind === 'eld' ? 0.16 : kind === 'stralkastare' ? 0 : 0.05;
      const fl = 1 - wob * (hh(floor(T * 9 + i * 7.3) * 3 + i * 41) * 0.7 + 0.3 * (0.5 + 0.5 * sin(T * 3 + i)));
      g.globalAlpha = clamp(strength * fl * (l.i ?? 1));
      const x = round(l.x), y = round(l.y);
      let m;
      if (kind === 'stralkastare') { m = cone(l.dir || 0, r, c); g.drawImage(m, x - r, y - r / 2); m = glow('rund', 6, c); g.drawImage(m, x - 6, y - 6 - (l.z || 0)); } else if (kind === 'fonster') { m = glow('fonster', r, c); g.drawImage(m, x - r, y - (m.height >> 1)); } else {
        m = glow('pol', r, c); g.drawImage(m, x - r, y + (l.z ?? 0) - (m.height >> 1));
        const s = max(4, round(r * 0.22) * 2); m = glow('rund', s, c); if (!map) g.globalAlpha = min(1, g.globalAlpha * (r < 20 ? 1.1 : 1.8)); g.drawImage(m, x - s, y - s);
      }
    }
    g.globalAlpha = 1;
  }
  function drawScreen(g, w, h, world, lights = []) {
    light(world ? world.hour : 12, world);
    w = Math.ceil(w); h = Math.ceil(h);
    const n = L.night, hour = world ? world.hour : 12;
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    OX = -round(view.x); OY = -round(view.y);

    const heat = reduced ? 0 : smooth(27, 31, W.temp || 0) * smooth(10, 12.5, hour) * smooth(18.5, 16, hour) * (1 - L.dull);
    if (heat > 0.1) {                                                          // shimmer: thin rows slip one pixel, rising slowly
      if (!tmp) { tmp = makeCanvas(w, h); tg = tmp.getContext('2d'); }
      if (tmp.width !== w || tmp.height !== h) { tmp.width = w; tmp.height = h; }
      tg.globalCompositeOperation = 'copy'; tg.drawImage(g.canvas, 0, 0);
      const k = round(h / 26 * heat);
      for (let i = 0; i < k; i++) {
        const y = floor(mod(hh(i * 3) * h - T * (7 + hh(i) * 6), h)), d = sin(T * 5 + i * 1.9) > 0 ? 1 : -1, x = floor(hh(i * 7) * w * 0.5), ww = floor(w * (0.3 + hh(i * 5) * 0.4));
        g.drawImage(tmp, x, y, ww, 2, x + d, y, ww, 2);
      }
    }

    if (L.dull > 0.05 && !snow) { g.globalAlpha = L.dull * 0.2 * (1 - n * 0.7); g.fillStyle = '#8b9db4'; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }   // greyer, not darker
    const mul = hex(L.mr, L.mg, L.mb), dark = n > 0.05 && (lights.length > 0 || jets.size > 0);
    g.globalCompositeOperation = 'multiply';
    if (dark) {                                                                // lamps lift the dark in a light map, so lit things get their own colours back
      if (!lm) { lm = makeCanvas(w, h); lg = lm.getContext('2d'); }
      if (lm.width !== w || lm.height !== h) { lm.width = w; lm.height = h; }
      lg.globalCompositeOperation = 'source-over'; lg.fillStyle = mul; lg.fillRect(0, 0, w, h);
      for (const j of jets.values()) if (j.kind === 'kanon' && j.lx) {         // spray holds the moonlight
        const m = glow('pol', 52, '#a9cdf2');
        lg.globalAlpha = 0.42 * j.pw * n; lg.drawImage(m, round((j.bx + j.lx) / 2 + OX) - 52, round((j.by + j.ly) / 2 + OY) - (m.height >> 1) - 4);
      }
      drawLights(lg, lights, 0.92, true);
      g.drawImage(lm, 0, 0);
    } else if (mul !== '#ffffff') { g.fillStyle = mul; g.fillRect(0, 0, w, h); }

    g.globalCompositeOperation = 'screen';
    if (L.ar + L.ag + L.ab > 2) { g.fillStyle = hex(L.ar, L.ag, L.ab); g.fillRect(0, 0, w, h); }
    if (!snow) {
      const low = max(smooth(16.8, 18.6, hour) * smooth(20.9, 19.8, hour), smooth(4.4, 5.2, hour) * smooth(8, 6.2, hour) * 0.8) * (1 - L.dull) * (1 - min(1, rain * 3));
      if (low > 0.03) { g.globalAlpha = low; g.drawImage(sunRays(w, h), 0, 0, w, h, 0, 0, w, h); g.globalAlpha = 1; }
    }
    g.globalCompositeOperation = 'lighter';
    if (dark) drawLights(g, lights, 0.26 * n);
    g.globalCompositeOperation = 'source-over';

    if (n > 0.25 && gl) {                                                      // water catches what light there is
      g.fillStyle = PAL.water[5]; g.globalAlpha = 0.6 * n;
      for (let i = 0; i < gl; i++) g.fillRect(GLX[i], GLY[i], 1, 1);
      g.globalAlpha = 1;
    }
    if (n > 0.4) for (let i = 0; i < 6; i++) drawPing(g, i, 0.45 * n);
    if (!snow) drawWorms(g, w, h, world, n);
    for (let i = 0; i < CAP; i++) if (LIT[K[i]]) drawParticle(g, i, OX, OY);

    if (flash > 0.02) {
      const t = T - boltT;
      if (t < 0.2 && (t < 0.07 || t > 0.11)) {
        g.fillStyle = PAL.blue[4]; for (let i = 0; i < boltN; i++) g.fillRect(bolt[i * 2] - 1, bolt[i * 2 + 1], 4, 2);
        g.fillStyle = '#ffffff'; for (let i = 0; i < boltN; i++) g.fillRect(bolt[i * 2], bolt[i * 2 + 1], 2, 2);
      }
      g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.55 * flash * (t > 0.07 && t < 0.11 ? 0.3 : 1);
      g.fillStyle = '#c4ccf4'; g.fillRect(0, 0, w, h);
    }
    g.restore();
  }
  /** Lysmaskar: they sit still in the grass and breathe, most of them around midsummer. */
  function drawWorms(g, w, h, world, n) {
    const month = world && world.week != null ? world.week : 1, a = smooth(0.6, 0.92, n) * ([0.25, 1, 0.8, 0.3][month] ?? 0.5) * (rain > 0.1 ? 0 : 1);
    if (a < 0.05) return;
    const p = places().worm, halo = glow('rund', 5, '#8fd65a');
    for (let i = 0; i < p.length; i += 3) {
      if (p[i + 2] > a) continue;
      const x = p[i] + OX, y = p[i + 1] + OY;
      if (x < -6 || y < -6 || x > w + 6 || y > h + 6) continue;
      const b = 0.55 + 0.45 * sin(T * (0.8 + p[i + 2] * 0.7) + i);
      if (b < 0.2) continue;
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = b * 0.3; g.drawImage(halo, x - 5, y - 5);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = min(1, b * 1.3); g.fillStyle = PAL.grass[5]; g.fillRect(x, y, 1, 1);
    }
    g.globalAlpha = 1;
  }

  return {
    update, emit, jet, drawJet, drawGround, drawAir, drawScreen,
    jetAngle(id) { const j = jets.get(id); return j && j.kind === 'kanon' ? j.ang : null; },
    wetAt(x, y, r = 0.6) {
      const sx = (x - y) * 16, sy = (x + y) * 8;
      for (const j of jets.values()) if (j.kind === 'kanon' && j.pw > 0.3 && hypot(j.lx - sx, (j.ly - sy) * 2) < (r + 0.35) * 22) return true;
      return false;
    },
    clear() { K.fill(0); S.fill(null); CB.fill(null); jets.clear(); RT.fill(-9); CNT.fill(-9); PGT.fill(-9); },
    get stats() { return { alive, jets: jets.size }; },
  };
}

/** For studio.html?m=fx */
export const catalog = () => {
  const s = (name, img) => ({ name, sprite: { img, ox: img.width >> 1, oy: img.height >> 1 } });
  return [
    ...hearts().map((m, i) => s('hjarta' + i, m)), ...notes('yellow').map((m, i) => s('not' + i, m)), ...zeds().map((m, i) => s('zzz' + i, m)), s('utrop', bang('yellow')), s('utrop-rod', bang('red')),
    ...stars('yellow').map((m, i) => s('stjarna' + i, m)), ...coins().map((m, i) => s('mynt' + i, m)), ...leaves('leaf').map((m, i) => s('blad' + i, m)), ...bubbles().map((m, i) => s('bubbla' + i, m)),
    ...crowns().map((m, i) => s('krona' + i, m)), ...ringFrames().map((m, i) => s('ring' + i, m)), ...['damm', 'rok', 'avgas'].flatMap((c) => puffs(c).filter((_, i) => i % 4 < 3).map((m, i) => s(c + i, m))),
    s('regnbage', rainbow()), s('ping', pingRing(30)), ...[0, 1, 2, 3].map((k) => s('pol' + k, puddle(k))), s('moln', cloudShadow(0)), s('dimma', fogBank(0)),
  ];
};
