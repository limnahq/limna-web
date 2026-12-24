// The ground of the whole valley: meadow, roads, yard, river, pond and soil.
//
// createTerrain({ reduced, trees }) -> {
//   bounds                         world px rect that has art. Clamp the camera to it.
//   draw(g, view, world, tSec)     ground, roads, yard, river, pond
//   drawFields(g, view, world, tSec)   soil per field (call right after draw)
//   setTrees([{ x, y, r }])        tile coords: darker grass under crowns, r in tiles
//   forestAt(x, y)                 true where the backdrop forest stands
//   haze(world)                    colour for clearing the canvas outside bounds
//   warm(ms)                       build more chunks ahead of time, returns progress 0..1
//   ready(view)                    true when nothing in view is still a plain placeholder
//   pending                        chunks that still wait to be (re)drawn
// }
//
// How it stays fast: the world is cut into 128 px chunks. A chunk is painted once
// as palette indices, twice over (lush and drought) plus a threshold per pixel.
// When world.dryness passes a step we only pick between the two and upload, a few
// chunks per frame. Winter is a separate paint of the same geometry. Water is the
// only thing that moves: small index buffers refreshed about nine times a second.

import {
  ROAD_LINES, YARD, FIELDS, NEIGHBOUR_FIELD, RIVER, POND, pondBed, BUILDINGS,
} from '../data/map.js';
import { iso, makeCanvas, bayer, Px, box, rng } from './px.js';
import { PAL, mix, pack } from './palette.js';

// ---- colours as indices --------------------------------------------------------
const LUT = new Uint32Array(256);
const seen = new Map();
/** Hex colour -> palette index. 0 is transparent. */
function C(hex) {
  let i = seen.get(hex);
  if (i === undefined) { i = seen.size + 1; seen.set(hex, i); LUT[i] = pack(hex); }
  return i;
}
/** A ramp with the in-between tones filled in: out[2 * i] is ramp[i]. */
const halves = (r) => {
  const o = [];
  r.forEach((c, i) => { o.push(C(c)); if (i + 1 < r.length) o.push(C(mix(c, r[i + 1], 0.5))); });
  return o;
};
/** The same, but only the tones a quarter step darker: single blades in a lawn. */
const quarters = (r) => r.flatMap((c, i) => (i + 1 < r.length ? [i ? mix(c, r[i - 1], 0.22) : c, mix(c, r[i + 1], 0.3)] : [mix(c, r[i - 1], 0.22)])).map(C);
const { white, blue } = PAL;
const G = halves(PAL.grass), D = halves(PAL.dry), P = halves(PAL.path), M = halves(PAL.mud), S = halves(PAL.stone);
const A = halves(PAL.asphalt), W = halves(PAL.water), ALG = halves(PAL.algae), SD = halves(PAL.soilDry), ST = halves(PAL.straw);
const L = halves(PAL.leaf), PI = halves(PAL.pine), Y = PAL.yellow.map(C);
const LD = halves(PAL.leaf.map((c, i) => mix(c, PAL.dry[i], 0.38)));    // thirsty leaves
const Gq = quarters(PAL.grass), Dq = quarters(PAL.dry);
// Snow leans blue in the shade, warm in the light.
const SN = [mix(white[0], blue[3], 0.35), mix(white[1], blue[4], 0.4), mix(white[2], blue[4], 0.45), mix(white[4], blue[4], 0.5), mix(white[5], blue[4], 0.3), mix(white[5], blue[4], 0.13), white[5]].map(C);
const ICE = [mix(blue[3], PAL.water[3], 0.5), mix(blue[4], PAL.water[3], 0.35), mix(blue[4], PAL.water[4], 0.4), mix(blue[4], white[4], 0.35), mix(blue[4], white[4], 0.6)].map(C);
const HAZE = {
  sommar: [mix(PAL.grass[4], PAL.water[5], 0.35), mix(PAL.grass[5], PAL.water[5], 0.5), mix(PAL.water[5], white[5], 0.35)].map(C),
  torka: [PAL.dry[4], mix(PAL.dry[4], PAL.dry[5], 0.5), PAL.dry[5]].map(C), vinter: [SN[3], SN[4], SN[5]],
};
const SNOWY = mix(white[5], blue[4], 0.13), HAZE_HEX = [mix(PAL.water[5], white[5], 0.35), PAL.dry[5], SNOWY];
const SAND = C(mix(PAL.mud[3], PAL.path[3], 0.4)), GRAVELBED = C(mix(PAL.mud[3], PAL.stone[3], 0.45)), GRAVELDRY = C(mix(PAL.mud[3], PAL.path[3], 0.45));
const RAPSGREEN = C(mix(PAL.grass[4], PAL.yellow[2], 0.55)), RAPSLIGHT = C(mix(PAL.yellow[3], PAL.yellow[4], 0.55)), PAINT = C(white[4]), PAINTLOW = C(white[3]);
const COBBLE = [1, 2, 3, 4].map((i) => C(mix(PAL.stone[i], PAL.path[2], 0.4)));
const STALK = [mix(PAL.straw[0], white[1], 0.3), mix(PAL.straw[1], white[2], 0.35), mix(PAL.straw[2], white[3], 0.4)].map(C);        // dead stems in the snow
const EARTH = [mix(PAL.mud[1], PAL.soilDry[0], 0.5), mix(PAL.mud[2], PAL.soilDry[1], 0.4), mix(PAL.mud[2], PAL.soilDry[2], 0.5)].map(C);  // field rim, between wet and dry

// ---- noise -----------------------------------------------------------------------
const H = (x, y, s) => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2147483629);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Smooth value noise 0..1, one feature per unit. */
function vn(x, y, s) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  let u = x - x0, v = y - y0;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = H(x0, y0, s), b = H(x0 + 1, y0, s), c = H(x0, y0 + 1, s), d = H(x0 + 1, y0 + 1, s);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}
// Grass edges are cut by blades: every column reaches a few pixels up. Sampling
// the ground at (x, y + blade) turns any smooth outline into a fringe.
const BLADE = [0, 1, 3, 2, 0, 1, 0, 2, 4, 2, 1, 0, 0, 2, 1, 3, 1, 0, 1, 2, 5, 3, 1, 0, 2, 0, 1, 3, 2, 1, 0, 0, 1, 4, 2, 0, 1, 2, 0, 3, 1, 0, 0, 2, 3, 1, 0, 1, 2, 4, 1, 0, 2, 1, 0, 1, 3, 1, 0, 0, 2, 1, 2, 1];
const blade = (x, y) => BLADE[(x + 23 * (y >> 4)) & 63];

// ---- geometry ---------------------------------------------------------------------
const CH = 128;
export const BOUNDS = { x: -1088, y: -288, w: 18 * CH, h: 11 * CH };

/** Round the corners of a polyline with quarter arcs, radius in tiles. */
function rounded(pts, r) {
  const o = [pts[0]];
  for (let i = 1; i + 1 < pts.length; i++) {
    const p = pts[i], a = pts[i - 1], b = pts[i + 1];
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const k = Math.min(r, la * 0.5, lb * 0.5);
    const s = [p[0] + (a[0] - p[0]) * k / la, p[1] + (a[1] - p[1]) * k / la], e = [p[0] + (b[0] - p[0]) * k / lb, p[1] + (b[1] - p[1]) * k / lb];
    for (let t = 0; t <= 4; t++) {
      const u = t / 4, q = 1 - u;
      o.push([q * q * s[0] + 2 * q * u * p[0] + u * u * e[0], q * q * s[1] + 2 * q * u * p[1] + u * u * e[1]]);
    }
  }
  o.push(pts[pts.length - 1]);
  return o;
}
/** Catmull-Rom through the points, for the river. */
function smooth(pts, n) {
  const o = [], at = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i + 1 < pts.length; i++) for (let k = 0; k < n; k++) {
    const t = k / n, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    const f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
    o.push([f(0), f(1)]);
  }
  o.push(pts[pts.length - 1]);
  return o;
}
let lineId = 0;
function segments(pts, extra) {
  const id = ++lineId, o = [];
  let s = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = pts[i], vx = pts[i + 1][0] - ax, vy = pts[i + 1][1] - ay, l = Math.hypot(vx, vy);
    if (l < 1e-6) continue;
    o.push({ ax, ay, vx, vy, l, s, id, ...extra });
    s += l;
  }
  return o;
}
const mid = (pts) => pts.map(([x, y]) => [x + 0.5, y + 0.5]);
/** Where the road data steps one tile sideways, drive a long lazy S instead of a kink. */
function ease(pts) {
  const o = pts.map((p) => [...p]);
  for (let i = 1; i + 2 < pts.length; i++) {
    if (Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) > 1.01) continue;
    const dir = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    const u = dir(pts[i - 1], pts[i]), v = dir(pts[i + 1], pts[i + 2]);
    o[i] = [pts[i][0] - u[0] * 1.3, pts[i][1] - u[1] * 1.3]; o[i + 1] = [pts[i + 1][0] + v[0] * 1.3, pts[i + 1][1] + v[1] * 1.3];
  }
  return o;
}
// Roads stop one tile short of each other in the data. Pull the ends together so they meet.
const EXTEND = { '26,42': [26, 43], '26,34': [26, 33], '8,42': [8, 43], '45,42': [45, 43], '49,24': [49.4, 23.6] };
const GRAVEL = ROAD_LINES.filter((l) => l.kind === 'grus')
  .flatMap((l) => segments(rounded(ease(mid(l.pts.map((p, i) => (i === 0 || i === l.pts.length - 1 ? EXTEND[p.join()] : 0) || p))), 1.3)));
const ROAD_HW = 0.56;
/** Landsvägen: centre line and half width in tiles. Lanes fit at y +- .36. */
export const ASPHALT = { y: 43.5, hw: 0.8 };
const RIVER_SEGS = segments(smooth([[-66, 15], [-50, 12], [-36, 11.5], [-24, 9], [-14, 10], ...RIVER.pts, [72, 8], [84, 7], [100, 9]], 5));
/** Trodden paths that only the ground knows about, in tiles. */
export const PATHS = [
  [[7.5, 17], [7.35, 12], [7.1, 8.3], [7, 4], [6.6, 3.2], [6.2, 2.7]],                // to the church, over the footbridge
  [[24.6, 18.5], [24.9, 16.6], [24.4, 14.9]],                                        // to the jetty
  [[21.6, 18.5], [21.7, 16.6], [21.3, 15]],                                                      // to the pump house
  [[45.8, 17.2], [48.8, 16.8], [50.6, 14.6], [51.4, 12.8]],                        // to the mill
  [[13.4, 44.2], [13.5, 46.9]],                                                    // to the cottage
];
const PATH_SEGS = PATHS.flatMap((p) => segments(smooth(p, 4), { hw: 0.25 }));
// Where the tractor turns into a field, and the bare patch under the hose reel.
for (const f of FIELDS) {
  const { x, y, w, h } = f.rect, gx = f.gate.x + 0.5, gy = f.gate.y + 0.5;
  const tx = Math.max(x + 0.2, Math.min(x + w - 0.2, gx)), ty = Math.max(y + 0.2, Math.min(y + h - 0.2, gy));
  PATH_SEGS.push(...segments([[gx, gy], [tx, ty]], { hw: 0.42, gate: true }));
}
const PADS = [
  ...FIELDS.map((f) => ({ x: f.reel.x + 0.5, y: f.reel.y + 0.5, r: 0.62 })), { x: 47.5, y: 27.5, r: 0.6 },
  { x: 30.7, y: 44.8, r: 0.95 }, { x: 27.6, y: 41.1, r: 0.75 }, { x: 51.5, y: 11.6, r: 1.75 }, { x: 13.4, y: 46.9, r: 0.8 },
];
const YARDS = [{ ...YARD, r: 1.3, home: true }, { x: 48.6, y: 22.5, w: 5.2, h: 2.1, r: 0.9 }, { x: 3.2, y: -0.2, w: 5, h: 3, r: 1.4 }];
// Tyre marks in the yard: the turns the tractor always takes.
const TYRES = [[[26.5, 34], [26.4, 33], [25.4, 32.2], [23, 32]], [[26.5, 33.4], [27.2, 32.3], [28.6, 31.4], [29.6, 30.6]], [[22, 30.6], [24.5, 30.8], [28, 31.2], [31.4, 32.8]]]
  .flatMap((p) => segments(smooth(p, 5)));
const TYRE_IDS = [...new Set(TYRES.map((g) => g.id))];
const RECTS = [...FIELDS, NEIGHBOUR_FIELD].map((f) => f.rect);

// Land beyond the farm: other people's fields, in big tile-aligned parcels.
const CX = [-66, -52, -41, -30, -20, -10, -2, 13, 28, 43, 58, 68, 79, 91, 104, 120];
const CY = [-66, -52, -40, -28, -18, -9, -3, 15, 31, 47, 57, 68, 80, 93, 108];
const KINDS = ['vete', 'raps', 'vall', 'beta', 'ang', 'vete', 'vall', 'raps', 'plojd'];
function parcel(tx, ty) {
  let i = 0, j = 0;
  while (CX[i + 1] <= tx) i++;
  while (CY[j + 1] <= ty) j++;
  if (i >= 6 && i <= 9 && j >= 6 && j <= 8) return null;                  // that is our valley
  const h = H(i, j, 77), far = j < 4 || i < 3 || i > 12 || j > 12;
  const wood = j === 5 ? 0.55 : j < 5 ? 0.62 : far ? 0.5 : 0.12;
  return { x0: CX[i], y0: CY[j], x1: CX[i + 1], y1: CY[j + 1], id: i * 32 + j, rows: H(i, j, 5) < 0.5,
    kind: h < wood ? 'skog' : KINDS[Math.floor(H(i, j, 91) * KINDS.length)] };
}

// Features near each tile, so a pixel only measures what is close to it.
const tileKey = (tx, ty) => ((tx + 96) << 8) + ty + 96;
/** tile -> the segments that pass within r of its centre */
function index(segs, r) {
  const o = [];
  for (const s of segs) {
    const x0 = Math.floor(Math.min(s.ax, s.ax + s.vx) - r), x1 = Math.ceil(Math.max(s.ax, s.ax + s.vx) + r), y0 = Math.floor(Math.min(s.ay, s.ay + s.vy) - r), y1 = Math.ceil(Math.max(s.ay, s.ay + s.vy) + r);
    for (let ty = Math.max(-90, y0); ty <= Math.min(150, y1); ty++) for (let tx = Math.max(-90, x0); tx <= Math.min(150, x1); tx++) {
      const x = tx + 0.5 - s.ax, y = ty + 0.5 - s.ay, t = Math.max(0, Math.min(1, (x * s.vx + y * s.vy) / (s.l * s.l)));
      if (Math.hypot(x - s.vx * t, y - s.vy * t) < r) (o[tileKey(tx, ty)] ||= []).push(s);
    }
  }
  return o;
}
const RIVER_AT = index(RIVER_SEGS, 4.3), ROAD_AT = index(GRAVEL, 2.1), PATH_AT = index(PATH_SEGS, 1.5), TYRE_AT = index(TYRES, 1.3);
const feats = [];
function feat(tx, ty) {
  const k = tileKey(tx, ty);
  let f = feats[k];
  if (f !== undefined) return f;
  const x = tx + 0.5, y = ty + 0.5, some = (o) => (o.length ? o : null);
  const inBox = (r, m) => x > r.x - m && y > r.y - m && x < r.x + r.w + m && y < r.y + r.h + m;
  f = {
    river: RIVER_AT[k] || null, road: ROAD_AT[k] || null, path: PATH_AT[k] || null, tyre: TYRE_AT[k] || null,
    asphalt: Math.abs(y - ASPHALT.y) < 3.2, pond: Math.hypot((x - POND.cx) / POND.rx, (y - POND.cy) / POND.ry) < 1.75,
    yard: some(YARDS.filter((r) => inBox(r, 1.3))), rect: RECTS.find((r) => inBox(r, 1.4)) || null,
    pad: some(PADS.filter((p) => Math.hypot(p.x - x, p.y - y) < p.r + 1.3)), house: some(BUILDINGS.filter((b) => inBox(b, 1.4))), parcel: parcel(tx, ty),
  };
  if (!Object.values(f).some(Boolean)) f = null;
  return (feats[k] = f);
}
const boxDist = (x, y, r, round) => {
  const hx = r.w / 2, hy = r.h / 2, dx = Math.abs(x - r.x - hx) - hx + round, dy = Math.abs(y - r.y - hy) - hy + round;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - round;
};

// Ground classes. classify() answers in K (class), R[U], R[V] (class specific), R[Q] (how moist, 0..1) and PARC.
// The numbers sit in a typed array because plain module variables would allocate on every write.
const GR = 0, RO = 1, AS = 2, YA = 3, HE = 4, FI = 5, RI = 6, SH = 7, PO = 8, PA = 9, PC = 10, FO = 11;
const U = 0, V = 1, Q = 2, R = new Float64Array(3);
let K = 0, PARC = null;
const say = (k, u, v) => { K = k; R[U] = u; R[V] = v; return true; };
/** Closest point on a list of segments, left in N: distance, length along the line, side. Skips line `not`, returns the line's id. */
const N = new Float64Array(3);
function nearest(list, x, y, not) {
  let bd = 1e9, id = 0;
  for (let i = 0; i < list.length; i++) {
    const g = list[i];
    if (g.id === not) continue;
    const px = x - g.ax, py = y - g.ay, t = Math.max(0, Math.min(1, (px * g.vx + py * g.vy) / (g.l * g.l)));
    const ex = px - g.vx * t, ey = py - g.vy * t, d = ex * ex + ey * ey;
    if (d < bd) { bd = d; id = g.id; N[1] = g.s + g.l * t; N[2] = g.vx * py - g.vy * px; }
  }
  N[0] = Math.sqrt(bd);
  return id;
}
// Each kind of ground has its own small function. Besides being readable, that keeps the
// browser from recompiling one giant function every time a new kind of ground turns up.
function inRiver(f, x, y, wob) {
  nearest(f.river, x, y, -1);
  const d = N[0], s = N[1], hw = RIVER.width - 0.04 + 0.16 * Math.sin(s * 0.9) + 0.1 * Math.sin(s * 2.3 + 1) + wob * 0.3;
  if (d < hw) { R[Q] = 1; return say(RI, s, (N[2] < 0 ? -d : d) / hw); }
  R[Q] = Math.max(0, 1 - (d - hw) / 1.9);
  return false;
}
function inPond(x, y, wob) {
  const b = pondBed(x, y);
  if (b > -0.075 + wob * 0.07) { R[Q] = 1; return say(b > 0 ? PO : SH, b, 9); }
  R[Q] = Math.max(R[Q], 1 + (b + 0.08) / 0.3);
  return false;
}
function onAsphalt(x, y, wob) {
  const lat = y - ASPHALT.y, d = Math.abs(lat);
  if (d < ASPHALT.hw + wob * 0.07) return say(AS, x, lat);
  return d < ASPHALT.hw + 0.24 + wob * 0.34 && say(RO, x, 2);
}
function onRoad(f, x, y, wob) {
  const id = nearest(f.road, x, y, -1), d = N[0], s = N[1], side = N[2];
  if (d >= ROAD_HW + wob * 0.16) return false;
  // Where another road is close too it is a crossing, without ruts or grass strip.
  const cross = (f.asphalt && Math.abs(y - ASPHALT.y) < 1.5) || (nearest(f.road, x, y, id) && N[0] < 0.95);
  return say(RO, s + id * 7, cross ? 3 : (side < 0 ? -d : d) / ROAD_HW);
}
function inYardShape(f, x, y, wob) {
  for (const r of f.yard) {
    const d = boxDist(x, y, r, r.r);
    if (d >= wob * 0.7) continue;
    PARC = r;
    let tyre = 9;                                                                // distance to the closest wheel track
    if (f.tyre) for (const id of TYRE_IDS) { const only = f.tyre.filter((g) => g.id === id); if (only.length) { nearest(only, x, y, -1); tyre = Math.min(tyre, Math.abs(N[0] - 0.25)); } }
    return say(YA, d, tyre);
  }
  return false;
}
function onPath(f, x, y, wob) {
  if (f.path) for (const g of f.path) {
    const px = x - g.ax, py = y - g.ay, t = Math.max(0, Math.min(1, (px * g.vx + py * g.vy) / (g.l * g.l))), ex = px - g.vx * t, ey = py - g.vy * t, d = Math.sqrt(ex * ex + ey * ey);
    if (d < g.hw + wob * 0.18) return say(PA, d / g.hw, g.gate ? 1 : 0);
  }
  if (f.pad) for (const p of f.pad) { const dx = x - p.x, dy = y - p.y; if (Math.sqrt(dx * dx + dy * dy) < p.r + wob * 0.6) return say(PA, 0.6, 0); }
  return false;
}
function inParcel(p, x, y, wob) {
  const e = Math.min(x - p.x0, p.x1 - x, y - p.y0, p.y1 - y) + wob * 0.5;
  if (p.kind === 'skog') {
    const d = e < 3 ? e + Math.min(0, vn(x / 2.4, y / 2.4, 78) - 0.66) * 3.8 : e;       // the edge of a wood wanders, inwards only
    if (d > 0.1) { PARC = p; say(FO, d, 9); }
  } else if (p.kind !== 'ang' && e > 0.62) { PARC = p; say(PC, e, 9); }
}
/** What is at tile point (x, y). wob is a slow noise -.5 .. .5 that makes edges wander. */
function classify(x, y, wob) {
  K = GR; R[U] = 0; R[V] = 9; R[Q] = 0; PARC = null;
  const f = feat(Math.floor(x), Math.floor(y));
  if (!f) return;
  if (f.river && inRiver(f, x, y, wob)) return;
  if (f.pond && inPond(x, y, wob)) return;
  if (f.asphalt && onAsphalt(x, y, wob)) return;
  if (f.road && onRoad(f, x, y, wob)) return;
  if (f.yard && inYardShape(f, x, y, wob)) return;
  if (f.rect) {
    const d = boxDist(x, y, f.rect, 0.3);
    if (d < 0.02) { say(FI, d, 9); return; }
    if (d < 0.4 + wob * 0.55) say(HE, d, 9);
  }
  if ((f.path || f.pad) && onPath(f, x, y, wob)) return;
  if (K === HE) return;
  if (f.house) for (const b of f.house) if (boxDist(x, y, b, 0.2) < 0.3 + wob * 0.4) { say(PA, 0.5, 0); return; }
  if (f.parcel && R[Q] < 0.02) inParcel(f.parcel, x, y, wob);
}
export function forestAt(x, y) { classify(x, y, 0); return K === FO; }

// Winter: a hare that goes from the wood to the pond, and someone who keeps an eye on the fields.
const TRACKS = [[[2, 20], [4, 27], [3, 33], [5, 39]], [[40, 1], [37, 7], [33.5, 9], [34.5, 13.5], [36, 16]], [[21, 36], [23, 38], [22, 41]], [[29, 35], [31, 38], [30, 41]], [[47, 17.8], [50, 17.6], [53, 15.5]], [[12, 17.6], [20, 7.5], [17, 1]]].flatMap((p) => segments(smooth(p, 4)));

// ---- stamps -------------------------------------------------------------------------
// Little hand-set pixel clusters. Every stamp has three faces: summer, drought, winter.
const INK = C(PAL.ink);
const T = (a, b = a, c = 0) => [a, b, c];
const LEG = {
  d: T(G[4], D[4]), m: T(G[5], D[5]), n: T(G[6], D[6]), l: T(G[7], D[7]), L: T(G[8], D[8]), H: T(G[9], D[9]), k: T(G[3], D[3]), K: T(G[2], D[2]),
  t: T(L[3], D[1]), T: T(L[4], D[3]), u: T(L[7], D[7]), U: T(L[8], D[7]),                             // cooler leaves: clover, dock
  w: T(C(white[5]), C(white[4])), W: T(C(white[4]), D[9]), v: T(C(white[3]), D[8]),
  y: T(Y[3], Y[2]), Y: T(Y[4], Y[3]), o: T(Y[2], D[4]),
  r: T(C(PAL.red[3]), D[5]), R: T(C(PAL.red[2]), D[4]), q: T(C(PAL.red[4]), D[6]),
  b: T(C(blue[3])), B: T(C(blue[2]), D[4]), e: T(C(blue[4]), D[7]),
  p: T(C(PAL.purple[3]), C(PAL.purple[2])), 1: T(C(PAL.purple[2]), D[4]), 2: T(C(PAL.purple[4]), D[7]), i: T(C(PAL.pink[2]), D[5]), I: T(C(PAL.pink[3]), D[6]), j: T(C(PAL.pink[4]), D[8]),
  a: T(P[3], P[3], SN[2]), A: T(P[5], P[5], SN[3]), c: T(P[7], P[8], SN[5]), z: T(P[2], P[2], SN[1]),   // gravel
  s: T(S[4], S[4], S[4]), S: T(S[6], S[6], S[6]), x: T(S[2], S[2], S[2]), X: T(S[8], S[8], SN[6]), g: T(S[5], S[5], S[5]), h: T(S[7], S[7], SN[5]),
  f: T(ST[6], ST[6], ST[4]), F: T(ST[7], ST[7], ST[5]), E: T(ST[4], ST[4], ST[3]), O: T(ST[2], ST[2], ST[2]),
  Z: T(0, 0, SN[2]), '#': T(INK, INK, INK),
};
function stamp(rows, { leg = LEG, winter = false } = {}) {
  const h = rows.length, w = Math.max(...rows.map((r) => r.length));
  const s = { w, h, ox: w >> 1, oy: h - 1, d: [0, 1, 2].map(() => new Uint8Array(w * h)) };
  rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const t = leg[r[i]]; if (t) for (let k = 0; k < 3; k++) s.d[k][j * w + i] = t[k]; } });
  // Most greenery is buried by snow. Those that poke through say so.
  if (winter) for (let i = 0; i < w * h; i++) if (s.d[0][i]) s.d[2][i] = s.d[2][i] || STALK[(i * 7) % 3];
  return s;
}
const art = (...l) => l.map((x) => stamp(x)), hardy = (...l) => l.map((x) => stamp(x, { winter: true }));
const ART = {
  // short grass, from single ticks to full tufts
  tick: art(['m.m', '.m.'], ['.m', 'm.'], ['l.', 'ml'], ['m..m', '.mm.'], ['l.l', 'm.m']),
  tuft: art(['..l....', 'l.l..l.', 'ml.mlm.', '.mdmd..'], ['.l...', 'l.l.l', 'mlmlm', '.dmd.'], ['....l..', '.l.l..l', 'm.lml.m', '.mdmdm.'], ['l..l..', '.l.ml.', '.mdm..'], ['..L...', 'l.l.L.', 'mlmll.', '.dmdm.']),
  tall: hardy(['..L.....', 'L.l..L..', 'l.l.L..l', 'ml.ml.l.', '.mdmdlm.', '.dmdmd..', '..kdk...'], ['...L..', '.L.l.L', '.l.l.l', 'mlmlm.', '.dmdm.', '.kdkd.'], ['.L....L', '.l.L.l.', 'ml.l.m.', '.mlmlm.', '.dkdmd.', '..dkd..']),
  clover: art(['.u.u..', 'uUuUu.', '.tu.tu'], ['..u...u', '.uUu.uU', '..t.u.t', '...uUu.'], ['u.u', 'Uuu', '.t.'], ['.w.u..', 'uUuUw.', '.tu.u.']),
  // flowers
  daisy: art(['ww.', 'wyw', '.ww', '.d.'], ['ww..', 'vw.w', '.d.v'], ['.ww.', '.wyw', 'w.wv', 'v.d.'], ['ww', 'dv'], ['w.', 'v.', '.w']),
  butter: art(['Yy..', 'oyYy', '.doy', '...d'], ['Yy', 'yo', '.d'], ['.Y..', 'yoYy', '.d.o'], ['y.Y', 'd.o']),
  poppy: art(['qr.', 'rRr', '.R.', '.d.'], ['.r..', 'rRr.', '.d.r', '.d.d'], ['r', 'd'], ['qr.', 'rRr', '.d.', '.d.']),
  corn: art(['b.b', '.B.', '.d.'], ['eb', '.d'], ['b..', '.b.', 'd..', '.d.'], ['b', 'd']),
  parsley: art(['..ww.w.', '.wWwwww', 'wwdwwd.', '.dd.d..', '..dd...', '..d....'], ['.ww..', 'wWww.', '.ddww', '..dd.', '..d..'], ['ww.', '.dw', '.d.']),
  lupin: art(['.2.', '.p.', 'pp.', 'p1.', 'pp.', 'u1u', '.tu', 'u.t'], ['.j.', '.I.', 'iI.', 'Ii.', 'iI.', 'tuu', '.t.', 'u.u'], ['.2...', '.p.j.', 'pp.I.', 'p1.Ii', 'ppuiI', '.tuut', 'u.tu.']),
  thistle: hardy(['..2....', '.ppp...', '..1..2.', 'u.t.ppp', '.ut..1.', '..tut..', 'u.t.t.u', '.utttu.', '..kt...'], ['.pp..', '.p1..', '..t.u', 'u.tu.', '.ut..', '..tu.', 'u.t..', '.kt..']),
  dock: hardy(['..R..', '.rR..', '.Rr.R', '..R.r', 'u.RR.', '.uR..', '..tu.', 'u.t..'], ['.R.', 'rR.', '.R.', '.Ru', 'ut.', '.t.']),
  seed: hardy(['.f...F.', 'fE..FE.', '.E.f.E.', '.m.E.l.', 'l.mLml.', '.mlmd..', '..kd...'], ['..F.f', '.fE.E', '..E.m', 'l.lm.', '.mdm.', '..k..']),
  fern: art(['l.....l', '.u.l.u.', 'u.ulu.u', '.tututu', '..ktk..']),
  // loose things on roads and in the yard
  pebble: art(['cA', 'za'], ['c'], ['z'], ['Ac', 'az'], ['.cA', 'aaz'], ['a']),
  stones: art(['.hS.', 'hSSs', '.sxx'], ['hS', 'sx'], ['XhS.', 'hSSg', '.gsx'], ['hS.', 'Ssg', '.x.'], ['S', 'x'], ['hSg', 'xsx']),
  rock: art(['..XhhS...', '.XhhSSg..', 'XhhSSSgs.', 'hhSSSggsx', 'hSSSggssx', '.gggssxx.', '..xxxxx..'], ['..Xhh..', '.XhhSSg', 'hhSSSgs', 'hSSggsx', '.gssxx.'], ['.XhS.', 'XhSSg', 'hSggs', '.sxx.']),
  straw: art(['f..F', '.Ff.', 'E..f'], ['Ff.', '..E'], ['.f', 'F.'], ['fF.f.', '.EfFE', 'f..E.']),
  chaff: art(['F.', '.f'], ['f'], ['E.F']),
  dead: hardy(['E..E', '.E.O', '.OO.'], ['.E.', 'E.O', '.O.']),
  paw: art(['Z.', '.Z'], ['ZZ']),
  leafy: art(['tT.', '.t'], ['T.t'], ['.k', 'k.']),
};
const reedLeg = { ...LEG, q: T(L[3], L[3], STALK[0]), r: T(L[4], L[4], STALK[1]), p: T(L[6], L[6], STALK[2]), P: T(L[8], L[7], ST[4]), o: T(C(PAL.wood[2]), C(PAL.wood[2]), C(PAL.wood[2])) };
ART.reed = [
  ['....P...', '.P..p..P', '.p.op..p', 'Pp.op.p.', '.p.or.p.', '.rprp.r.', '..rprrq.', '..qrqr..', '..qrq...'],
  ['..P..', 'P.p.P', 'p.p.p', '.prp.', '.rprp', '.qrq.', '.qrq.'],
  ['...P.', 'P.op.', 'p.o.P', '.pr.p', '.rpr.', '.qrq.'],
].map((r) => stamp(r, { leg: reedLeg }));
ART.bale = [stamp([
  '...EFFFF...', '..EFfffFF..', '.EFfEEfFfE.', '.FfEffEffEE', '.FfEfOEfEEO', '.FfEEEffEEO', '.EFffffEEO.', '..EEEEEOO..',
], { leg: { ...LEG, E: T(ST[4], ST[4], ST[3]), F: T(ST[7], ST[7], SN[5]), f: T(ST[6], ST[6], ST[5]), O: T(ST[2], ST[2], ST[1]) } })];

const FLOWERS = new Set(['daisy', 'butter', 'poppy', 'corn', 'parsley', 'lupin', 'clover'].flatMap((k) => ART[k]));

function outlineStamp(s, ...c) {
  const { w, h } = s, src = s.d[0].slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (src[y * w + x]) continue;
    if ((y && src[(y - 1) * w + x]) || (x && src[y * w + x - 1]) || (x + 1 < w && src[y * w + x + 1] && y > h / 2)) for (let k = 0; k < 3; k++) s.d[k][y * w + x] = c[k];
  }
}
/** Backdrop trees, painted once from overlapping leaf puffs. Nobody walks behind them, so they live in the ground. */
function crown(seed, rx, ry) {
  const r = rng(seed), w = rx * 2 + 4, h = ry * 2 + 7, s = { w, h, ox: rx + 2, oy: h - 3, d: [0, 1, 2].map(() => new Uint8Array(w * h)) };
  const puffs = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI * 2 + r() * 0.5, k = i === 8 ? 0 : 0.52 + r() * 0.12;
    puffs.push({ x: rx + 2 + Math.cos(a) * rx * k, y: ry + 2 + Math.sin(a) * ry * k, r: rx * (0.4 + r() * 0.12) });
  }
  puffs.sort((a, b) => a.y - b.y);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let t = -99;
    for (const p of puffs) {
      const dx = (x + 0.5 - p.x) / p.r, dy = (y + 0.5 - p.y) / (p.r * 0.86), d = dx * dx + dy * dy;
      if (d < 1) t = 4.4 - dx * 1.5 - dy * 2.5 - d * 0.6 - ((x - rx) / rx) * 0.8 - ((y - ry) / ry) * 1.9;
    }
    if (t === -99) continue;
    const c = Math.max(1, Math.min(9, Math.round(t + (H(x >> 1, y, seed) > 0.72 ? 1 : 0) - (H((x + 1) >> 1, y, seed + 1) > 0.8 ? 1 : 0))));
    s.d[0][y * w + x] = L[c]; s.d[1][y * w + x] = LD[c];
    s.d[2][y * w + x] = c >= 7 ? SN[6] : c >= 6 ? SN[5] : c >= 5 ? SN[4] : c >= 4 ? SN[2] : c >= 3 ? PI[3] : PI[1];
  }
  outlineStamp(s, L[0], L[0], PI[0]);
  return s;
}
function spruce(seed, w2, h) {
  const r = rng(seed), w = w2 * 2 + 3, s = { w, h: h + 3, ox: w2 + 1, oy: h, d: [0, 1, 2].map(() => new Uint8Array(w * (h + 3))) };
  const tiers = 4;
  for (let y = 1; y < h; y++) {
    const f = y / h, tier = (f * tiers) % 1, half = (0.18 + 0.82 * f) * w2 * (0.62 + 0.38 * tier) + r() * 0.8;
    for (let x = 0; x < w; x++) {
      const dx = (x - w2 - 1) / Math.max(1, half);
      if (Math.abs(dx) > 1) continue;
      const t = Math.max(1, Math.min(8, Math.round(4.6 - tier * 2.6 - dx * 1.7 + (H(x, y >> 1, seed) > 0.6 ? 1 : 0) - f * 0.6)));
      s.d[0][y * w + x] = s.d[1][y * w + x] = PI[t];
      s.d[2][y * w + x] = t >= 5 ? SN[6] : t >= 4 ? SN[4] : PI[t - 1];
    }
  }
  outlineStamp(s, PI[0], PI[0], PI[0]);
  return s;
}
let crowns = null, bushes = null, spruces = null;
function buildTrees() {
  if (crowns) return;
  crowns = [[11, 14, 12], [12, 16, 13], [13, 12, 11], [14, 15, 14], [15, 13, 10]].map((a) => crown(...a));
  bushes = [[21, 8, 6], [22, 10, 7], [23, 7, 6], [24, 9, 8]].map((a) => crown(...a));
  spruces = [[31, 8, 27], [32, 9, 31], [33, 7, 23]].map((a) => spruce(...a));
}

// ---- painting a chunk -----------------------------------------------------------------
const PAD = 2, UP = 8, DOWN = 8;                                        // extra pixels around a chunk that neighbours look at
const RW = CH + 2 * PAD, RH = CH + UP + DOWN;
const raw = new Uint8Array(RW * RH), cls = new Uint8Array(RW * RH), u1 = new Float32Array(RW * RH), v1 = new Float32Array(RW * RH), wet = new Float32Array(RW * RH);
const nBig = new Float32Array(RW * RH), nMid = new Float32Array(RW * RH), par = new Array(RW * RH).fill(null);
const DARKER = new Uint8Array(256);                                       // one step into the shade, for grass under trees
for (const r of [G, D, SN]) for (let i = 1; i < r.length; i++) DARKER[r[i]] = r[i - 1];
for (const [q, r] of [[Gq, G], [Dq, D]]) for (let i = 1; i < r.length; i++) DARKER[q[i]] = r[i - 1];
const isGreen = (k) => k === GR || k === FO || k === HE;

/** Bilinear blow-up of a coarse noise grid: smooth, cheap and seamless across chunks. */
function fillNoise(out, x0, y0, step, fn) {
  const gw = Math.ceil(RW / step) + 2, gh = Math.ceil(RH / step) + 2, g = new Float32Array(gw * gh);
  const ax = Math.floor(x0 / step), ay = Math.floor(y0 / step);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) g[j * gw + i] = fn((ax + i) * step, (ay + j) * step);
  const ox = x0 - ax * step;
  for (let y = 0; y < RH; y++) {
    const fy = (y0 + y) / step - ay, iy = Math.floor(fy), ty = fy - iy;
    let p = iy * gw, i = ox, l = g[p] + (g[p + gw] - g[p]) * ty, r = g[p + 1] + (g[p + gw + 1] - g[p + 1]) * ty, d = (r - l) / step, v = l + d * ox;
    for (let x = 0, o = y * RW; x < RW; x++) {
      out[o++] = v; v += d;
      if (++i === step) { i = 0; p++; l = r; r = g[p + 1] + (g[p + gw + 1] - g[p + 1]) * ty; d = (r - l) / step; v = l; }
    }
  }
}
const bigN = (x, y) => vn(x / 92, y / 46, 1) * 0.62 + vn(x / 38, y / 19, 2) * 0.38;
const midN = (x, y) => vn(x / 24, y / 12, 3) * 0.7 + vn(x / 13, y / 8, 4) * 0.3;

let img = null;                                                              // shared upload buffer
function upload(canvas, w, h, fill) {
  if (!img || img.width !== w || img.height !== h) img = new ImageData(w, h);
  fill(new Uint32Array(img.data.buffer));
  canvas.getContext('2d').putImageData(img, 0, 0);
}
const THRESH = [0, 42, 84, 126, 168, 210, 250];                              // drought step -> which pixels have turned

/** Put a stamp into index buffers. (x, y) is its foot in buffer coordinates. */
function put(buf, s, x, y, winter, wilt = false) {
  const { a, b, m, w, h } = buf, x0 = x - s.ox, y0 = y - s.oy;
  if (x0 >= w || y0 >= h || x0 + s.w <= 0 || y0 + s.h <= 0) return;
  const mv = m[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))];
  const da = s.d[winter ? 2 : 0], db = s.d[winter ? 2 : 1];
  for (let j = Math.max(0, -y0); j < s.h && y0 + j < h; j++) for (let i = Math.max(0, -x0); i < s.w && x0 + i < w; i++) {
    const v = da[j * s.w + i];
    if (!v) continue;
    const p = (y0 + j) * w + x0 + i;
    a[p] = v; m[p] = mv;
    if (!wilt) b[p] = db[j * s.w + i];                                    // wilted away: leave the dry grass as it was
    if (buf.over) buf.over[p] = 1;
  }
}

/** Classify rows y0..y1 of the working area. */
function survey(X, Y, y0, y1) {
  let lx = 1e9, ly = 1e9, open = false;                                     // open = nothing but grass in this tile
  for (let y = y0; y < y1; y++) for (let x = 0; x < RW; x++) {
    const sx = X + x + 0.5, sy = Y + y + 0.5, p = y * RW + x, tx = sx / 32 + sy / 16, ty = sy / 16 - sx / 32, ix = Math.floor(tx), iy = Math.floor(ty);
    if (ix !== lx || iy !== ly) { lx = ix; ly = iy; open = !feat(ix, iy); }
    if (open) { raw[p] = GR; u1[p] = 0; v1[p] = 9; wet[p] = 0; par[p] = null; continue; }
    classify(tx, ty, nMid[p] - 0.5);
    raw[p] = K; u1[p] = R[U]; v1[p] = R[V]; wet[p] = R[Q]; par[p] = PARC;
  }
}

// One brush per kind of ground. Each leaves its three answers in ca (lush), cb (drought) and cw (winter).
// p = index in the working area, (sx, sy) = world pixel. bias moves the pixel's drought threshold.
let ca = 0, cb = 0, cw = 0, bias = 0;
function grassBrush(p, sx, sy) {
  const k = cls[p], up = cls[p - RW], dn = cls[p + RW], n2 = nMid[p], q = p + blade(sx, sy) * RW;
  // The four greens come from slow noise read through the blades.
  const v = nBig[q] * 0.68 + nMid[q] * 0.32, wq = wet[p];
  let t = v < 0.36 ? 5 : v < 0.55 ? 6 : v < 0.67 ? 7 : 8;
  if (wq > 0.25 + n2 * 0.5) t = Math.max(4, t - 1);
  if (k === HE) t = Math.max(5, t - 1);
  const lip = !isGreen(dn) && dn !== PC && dn !== FI;
  if (lip) t = Math.min(t, 4) - (dn === RI || dn === SH ? 1 : 0);
  else if (!isGreen(up) && up !== PC && up !== FI) t = Math.min(9, t + 1);
  // Combed blades: short upright strokes, thick in some places and missing in others.
  const comb = H(sx, (sy + ((sx * 5) & 3)) >> 2, 47) < 0.1 + n2 * 0.34;
  ca = comb ? Gq[t] : G[t];
  cb = v < 0.31 && n2 < 0.42 && wq < 0.1 ? P[n2 < 0.36 ? 5 : 4] : comb ? Dq[t] : D[t];
  cw = lip ? SN[2] : v < 0.33 ? SN[3] : v < 0.42 ? SN[4] : v < 0.6 ? SN[5] : SN[6];
  bias = (wq * 130) | 0;
}
function woodBrush(p) {
  const n2 = nMid[p];
  const t = n2 > 0.6 ? 3 : n2 > 0.4 ? 2 : 1;
  ca = L[t]; cb = LD[t]; cw = n2 > 0.55 ? SN[3] : SN[2];
  if (u1[p] < 0.6) { ca = G[3]; cb = D[2]; }
}
function gravelBrush(p, sx, sy) {
  const up = cls[p - RW], n1 = nBig[p], n2 = nMid[p], bb = blade(sx, sy);
  const v = v1[p], ad = Math.abs(v);
  let t = 5 + (n1 > 0.55 ? 1 : 0) + (n2 > 0.64 ? 1 : 0), snow = 4 + (n2 > 0.5 ? 1 : 0);
  if (ad < 1.3) {
    // the grass that lives between the wheels: a broken ribbon, bushier here and there
    const lush = n1 * 0.8 + n2 - 0.72, half = 0.06 + lush * 0.75 + bb * 0.035;
    if (lush > 0 && ad < Math.min(0.32, half)) {
      const g = v < 0 && ad > half - 0.13 ? 8 : v > 0 && ad > half - 0.1 ? 5 : bb > 1 ? 7 : 6;
      ca = G[g]; cb = D[g]; cw = SN[6]; bias = -20;
      return;
    }
    const e = ad - 0.56 + (n2 - 0.5) * 0.16;
    if (Math.abs(e) < 0.19) { t = 4 + (n2 > 0.6 ? 1 : 0) - ((v < 0 ? e > 0.09 : e < -0.09) ? 1 : 0); snow = -1; }                  // rut, darkest under its upper rim
  } else if (v === 3) { t = 5 + (n2 > 0.56 ? 1 : 0) - (n1 < 0.42 ? 1 : 0); snow = n2 > 0.5 ? 4 : 3; }
  if (isGreen(up)) t = Math.min(t, 3) - 1;
  else if (isGreen(cls[p - 2 * RW])) t = Math.min(t, 4);
  ca = P[t]; cb = P[Math.min(8, t + 1)];
  cw = snow < 0 ? (n2 > 0.44 ? SN[2] : SN[1]) : isGreen(up) ? SN[2] : SN[snow];
}
function asphaltBrush(p, sx, sy) {
  const n1 = nBig[p], n2 = nMid[p], tx = (sx + 0.5) / 32 + (sy + 0.5) / 16;
  const lat = v1[p] * 16, al = Math.abs(lat), track = Math.abs(Math.abs(al - 5.8) - 3);
  let t = 4 + (n1 > 0.55 ? 1 : 0) + (track < 1.3 ? 1 : 0);
  if (al > 10.6 - (n2 - 0.4) * 7) t -= 1;                                  // crumbling edges
  const crack = vn(sx / 9, sy / 7, 41), slab = ((tx % 2.7) + 2.7) % 2.7;
  if (crack > 0.492 && crack < 0.508 && n1 < 0.52) t = 2;
  if (slab > 0.9 && al > 2.5 && al < 9.5 && H(Math.floor(tx / 2.7), lat > 0 ? 1 : 0, 9) < 0.07) t = 3;   // tar patches
  ca = A[t]; cb = A[Math.min(8, t + 1)];
  cw = track < 1.8 ? A[4] : al > 10 + n2 ? SN[4] : n2 > 0.46 ? SN[2] : SN[1];
  const dash = ((tx % 2.4) + 2.4) % 2.4, ed = ((tx % 1.2) + 1.2) % 1.2;
  if (al < 0.95 && dash < 1.25 && n2 < 0.72) { ca = cb = lat < 0 ? PAINT : PAINTLOW; cw = SN[4]; } else if (Math.abs(al - 11.2) < 0.5 && ed < 0.55 && n2 < 0.6) { ca = cb = A[8]; }
}
function yardBrush(p, sx, sy) {
  const up = cls[p - RW], n1 = nBig[p], n2 = nMid[p], tx = (sx + 0.5) / 32 + (sy + 0.5) / 16, ty = (sy + 0.5) / 16 - (sx + 0.5) / 32;
  const d = -u1[p], home = par[p] && par[p].home;
  let t = 5 + (n1 > 0.5 ? 1 : 0) + (n2 > 0.62 ? 1 : n2 < 0.34 ? -1 : 0);
  cw = n2 > 0.55 ? SN[5] : n2 > 0.36 ? SN[4] : SN[3];
  if (v1[p] < 0.07 && n2 > 0.33) { t = v1[p] < 0.035 ? 3 : 4; cw = SN[3]; }
  if (d < 0.25) t -= 1;
  // a worn apron of cobbles in front of the house and the barn door
  const cob = home ? Math.min(Math.hypot((tx - 23.8) / 2.7, (ty - 29.3) / 0.95), Math.hypot((tx - 30) / 1.5, (ty - 30.9) / 0.85)) + (n2 - 0.5) * 0.7 : 9;
  if (cob < 1) {
    const cv = ty * 3.2, row = Math.floor(cv), cu = tx * 2.7 + (row & 1) * 0.5, iu = Math.floor(cu), fu = cu - iu - 0.5, fv = cv - row - 0.5, h = H(iu, row, 13);
    if (h > cob - 0.45) {
      // flat field stones: joint on the shaded sides, a light lip towards the sun
      if (fu > 0.36 || fv > 0.34) { ca = P[2]; cb = P[3]; cw = SN[2]; } else {
        ca = cb = COBBLE[Math.min(3, (h > 0.7 ? 2 : 1) + (fu < -0.3 || fv < -0.28 ? 1 : 0))]; cw = SN[h > 0.6 ? 5 : 4];
      }
      if (isGreen(up)) ca = cb = P[2];
      return;
    }
  }
  if (isGreen(up)) t = 2;
  else if (isGreen(cls[p - 2 * RW])) t = Math.min(t, 4);
  ca = P[t]; cb = P[Math.min(8, t + 1)];
}
function pathBrush(p) {
  const up = cls[p - RW], n1 = nBig[p], n2 = nMid[p];
  const gate = v1[p] > 0.5;
  let t = (gate ? 3 : 4) + (n2 > 0.52 ? 1 : 0) + (n1 > 0.6 ? 1 : 0);
  if (gate && Math.abs(u1[p] - 0.55) < 0.2) t -= 1;
  if (u1[p] > 0.8) t -= 1;
  if (isGreen(up)) t = Math.max(1, t - 2);
  ca = P[t]; cb = P[Math.min(8, t + 1)]; cw = u1[p] < 0.5 ? SN[3] : SN[4];
}
function shoreBrush(p) {
  const up = cls[p - RW], n2 = nMid[p];
  const e = u1[p] + (n2 - 0.5) * 0.05, t = e > -0.022 ? 3 : 5;
  ca = e > -0.05 ? M[t] : SAND; cb = e > -0.05 ? M[t + 1] : P[6]; cw = e > -0.03 ? SN[3] : SN[5];
  if (isGreen(up)) { ca = M[2]; cb = M[3]; cw = SN[2]; }
}
const BED = new Int32Array(4);                                             // for the water: height of the bed (255 = bank), along, across, in shade
function riverBrush(p, sx) {
  const n2 = nMid[p];
  // The far bank shows its earth face, the near one hides behind its grass.
  let face = 0;
  for (let j = 1; j <= 6; j++) if (cls[p - j * RW] !== RI) { face = j; break; }
  const s = u1[p], n = v1[p];
  if (face && face < 6) {
    const root = H(sx, 0, 6) > 0.72 ? 1 : 0, t = face < 4 ? 2 + root : 1 + root;
    ca = face === 1 ? G[2] : M[t]; cb = face === 1 ? D[2] : M[t + 1]; cw = face === 1 ? SN[2] : M[t]; BED[0] = 255;
  } else {
    const bar = Math.abs(n - 0.42 * Math.sin(s * 0.42 + 1.3) - 0.2 * Math.sin(s * 1.1)), t = bar < 0.35 ? 3 : n2 > 0.62 ? 6 : n2 > 0.38 ? 5 : 4;
    ca = t > 4 ? GRAVELBED : M[t]; cb = t > 5 ? P[5] : t > 4 ? GRAVELDRY : M[t + 1]; cw = t > 5 ? SN[4] : t > 4 ? SN[3] : M[t];
    const dep = bar * 0.86 + (n2 - 0.5) * 0.5 + Math.max(0, Math.abs(n) - 0.8) * 0.5;
    BED[0] = Math.max(0, Math.min(249, Math.round(dep * 150 + 20)));
    BED[1] = Math.round(s * 16) & 1023; BED[2] = Math.round((n + 1.2) * 26); BED[3] = face === 6 || Math.abs(n) > 0.82 ? 1 : 0;
  }
}
function cropBrush(p, sx, sy) {
  const up = cls[p - RW], n1 = nBig[p], n2 = nMid[p], tx = (sx + 0.5) / 32 + (sy + 0.5) / 16, ty = (sy + 0.5) / 16 - (sx + 0.5) / 32;
  const pc = par[p], kind = pc ? pc.kind : 'vall', rows = !pc || pc.rows, r = rows ? sy - (sx >> 1) : sy + (sx >> 1), ph = r & 7, ac = rows ? ty : tx;
  const lump = H((sx + (r >> 3) * 5) >> 1, r >> 2, 17);
  if (kind === 'raps') {
    const tuft = H((sx + (r >> 2) * 3) >> 2, r >> 2, 19), t = ph === 0 ? 0 : (ph & 3) === 0 ? 1 : n1 + (tuft - 0.5) * 0.3 > 0.54 ? 3 : 2;
    ca = t === 0 ? (tuft < 0.55 ? G[6] : RAPSGREEN) : t === 1 ? Y[2] : t === 2 ? Y[3] : tuft > 0.3 ? RAPSLIGHT : Y[3]; cb = D[t + 4];
  } else if (kind === 'vete') {
    const tram = Math.abs(((ac % 5) + 5) % 5 - 2.5), t = 5 + (n1 > 0.52 ? 1 : 0) + ((ph & 3) === 0 ? -1 : 0) + (lump > 0.78 ? 1 : 0) - (tram > 0.2 && tram < 0.34 ? 2 : 0);
    ca = ST[t]; cb = ST[Math.min(8, t + 1)];
  } else if (kind === 'vall') {
    const t = ((Math.floor(ac / 1.5) & 1) ? 7 : 6) + (ph === 0 ? -1 : 0) + (n2 > 0.7 ? 1 : 0);
    ca = G[t]; cb = D[t];
  } else if (kind === 'beta') {
    const hill = ph > 1 && ph < 7, t = 4 + (ph < 4 ? 1 : 0) + (lump > 0.6 ? 1 : lump < 0.25 ? -1 : 0);
    ca = hill ? L[t + (ph === 2 ? 1 : 0)] : SD[1]; cb = hill ? LD[t] : SD[3];
  } else {
    const t = [1, 2, 4, 5, 4, 3, 3, 2][ph] + (n2 > 0.6 ? 1 : 0);
    ca = SD[Math.min(6, t)]; cb = SD[Math.min(8, t + 1)];
  }
  if (isGreen(up)) { ca = kind === 'vall' ? G[5] : kind === 'vete' ? ST[2] : L[3]; cb = D[3]; }
  cw = isGreen(up) ? SN[2] : ph === 0 ? SN[3] : ph === 1 || ph === 7 ? SN[4] : n1 > 0.52 ? SN[6] : SN[5];
}

/** Colour rows y0..y1 of a chunk from what the survey found. */
function colour(c, buf, river, winter, y0, y1) {
  const { a, b, m, over } = buf;
  for (let y = y0; y < y1; y++) for (let x = 0; x < CH; x++) {
    const p = (y + UP) * RW + x + PAD, o = y * CH + x, sx = c.x + x, sy = c.y + y, k = cls[p];
    bias = 0;
    switch (k) {
      case GR: case HE: grassBrush(p, sx, sy); break;
      case RO: gravelBrush(p, sx, sy); break;
      case PC: cropBrush(p, sx, sy); break;
      case FO: woodBrush(p); break;
      case YA: yardBrush(p, sx, sy); break;
      case PA: pathBrush(p); break;
      case AS: asphaltBrush(p, sx, sy); break;
      case SH: shoreBrush(p); break;
      case RI:
        riverBrush(p, sx);
        if (BED[0] === 255) over[o] = 1; else river.push(o, BED[1], BED[2], BED[0], BED[3]);
        break;
      case FI: ca = EARTH[0]; cb = EARTH[1]; cw = SN[4]; break;
      default: ca = M[4]; cb = M[5]; cw = ICE[2];                                   // the pond lies on top of this
    }
    a[o] = winter ? cw : ca;
    if (!winter) b[o] = cb;
    // Turn in patches, with a dithered seam. Banks and shores keep their green even in the worst year.
    const mask = ((nBig[p] - 0.5) * 1.35 + (nMid[p] - 0.5) * 0.45 + 0.5) * 205 + bayer(sx, sy) * 43 - 4 + bias;
    m[o] = mask < 0 ? 0 : mask > 215 && (k === GR || k === HE) && wet[p] > 0.55 ? 255 : Math.min(248, mask);
  }
}

/** Paint one chunk. A generator, so a slow phone can spread one over several frames. */
function* paint(c, winter, trees) {
  buildTrees();
  const X = c.x - PAD, Y0 = c.y - UP, a = new Uint8Array(CH * CH), b = winter ? a : new Uint8Array(CH * CH), m = new Uint8Array(CH * CH), over = new Uint8Array(CH * CH);
  const buf = { a, b, m, over, w: CH, h: CH };
  fillNoise(nBig, X, Y0, 8, bigN);
  fillNoise(nMid, X, Y0, 4, midN);
  // 1. what is where
  for (let y = 0; y < RH; y += 24) { survey(X, Y0, y, Math.min(RH, y + 24)); yield; }
  // 2. let the grass grow over the edges
  for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
    const p = y * RW + x, k = raw[p];
    cls[p] = k;
    if (k === GR || k === FO || k === FI || k === HE) continue;
    const q = Math.min(RH - 1, y + (blade(X + x, Y0 + y) >> (k === PC ? 1 : 0))) * RW + x;
    if (raw[q] === GR || (raw[q] === HE && k !== PC)) { cls[p] = GR; wet[p] = wet[q]; }
  }
  yield;
  // 3. colour
  const river = [];
  for (let y = 0; y < CH; y += 32) { colour(c, buf, river, winter, y, y + 32); yield; }
  // 4. shade under the trees that stand here
  if (trees) for (const t of trees) {
    const q = iso(t.x, t.y), rx = t.r * 16, ry = t.r * 8;
    if (q.x + rx < c.x || q.x - rx > c.x + CH || q.y + ry < c.y || q.y - ry > c.y + CH) continue;
    for (let y = Math.max(0, Math.floor(q.y - ry - c.y)); y < CH && y < q.y + ry - c.y; y++) for (let x = Math.max(0, Math.floor(q.x - rx - c.x)); x < CH && x < q.x + rx - c.x; x++) {
      const dx = (c.x + x - q.x - 2) / rx, dy = (c.y + y + blade(c.x + x, c.y + y) - q.y - 1) / ry, o = y * CH + x, d = dx * dx + dy * dy;
      if (d > 1 || !isGreen(cls[(y + UP) * RW + x + PAD])) continue;
      for (const z of winter ? [a] : [a, b]) { z[o] = DARKER[z[o]] || z[o]; if (d < 0.45) z[o] = DARKER[z[o]] || z[o]; }
    }
  }
  // 5. details: walk a jittered lattice, so chunks agree on what stands on their seam
  const at0 = (sx, sy) => classify((sx + 0.5) / 32 + (sy + 0.5) / 16, (sy + 0.5) / 16 - (sx + 0.5) / 32, midN(sx, sy) - 0.5);
  const CW = 10, CV = 7;
  for (let cy = Math.floor((c.y - 6) / CV); cy * CV < c.y + CH + 12; cy++) {
    for (let cx = Math.floor((c.x - 8) / CW); cx * CW < c.x + CH + 8; cx++) {
      const h = H(cx, cy, 51), sx = cx * CW + Math.floor(H(cx, cy, 52) * CW), sy = cy * CV + Math.floor(H(cx, cy, 53) * CV);
      const x = (sx + 0.5) / 32 + (sy + 0.5) / 16, y = (sy + 0.5) / 16 - (sx + 0.5) / 32;
      at0(sx, sy);
      const pick = (l) => l[Math.floor(H(cx, cy, 54) * l.length)], at = (s) => put(buf, s, sx - c.x, sy - c.y, winter, FLOWERS.has(s) && H(cx, cy, 57) > 0.35);
      if (K === GR || K === HE) detailGrass(sx, sy, x, y, h, K === HE, R[Q], pick, at, winter);
      else if (K === RO) { if (h < (R[V] === 3 ? 0.2 : Math.abs(Math.abs(R[V]) - 0.53) < 0.2 ? 0.08 : 0.3)) at(pick(ART.pebble)); } else if (K === YA) {
        const barn = PARC.home ? Math.hypot((x - 30.2) / 1.9, (y - 31.2) / 1.1) : 9;
        if (barn < 1 && h < 0.75 - barn * 0.5) at(pick(ART.straw)); else if (h < 0.2) at(pick(ART.pebble)); else if (h > 0.965) at(pick(ART.chaff));
        else if (h > 0.93 && R[U] > -0.7) at(pick(ART.tick));
      } else if (K === PA) { if (h < 0.16) at(pick(ART.pebble)); } else if (K === SH) {
        if (h < 0.34) at(pick(ART.stones)); else if (h < 0.4) at(pick(ART.pebble)); else if (h > 0.93) at(ART.reed[h > 0.965 ? 2 : 1]);
      } else if (K === RI) { if (Math.abs(R[V]) < 0.93 && h < 0.34) { const s = pick(ART.stones); buf.over = null; at(s); buf.over = over; } } else if (K === FO && h < 0.2) at(pick(h < 0.05 ? ART.fern : ART.leafy));
    }
  }
  if (winter) for (const g of TRACKS) for (let t = 0; t < g.l; t += 0.42) {
    const x = g.ax + (g.vx * t) / g.l, y = g.ay + (g.vy * t) / g.l, q = iso(x, y), side = Math.floor(t / 0.42) & 1;
    classify(x, y, 0);
    if (K === GR) put(buf, ART.paw[side], Math.round(q.x) - c.x, Math.round(q.y) - c.y, true);
  }
  // boulders that always stand up out of the river, and reeds rising from the near bank
  for (let cy = Math.floor((c.y - 4) / 22); cy * 22 < c.y + CH + 14; cy++) for (let cx = Math.floor((c.x - 10) / 34); cx * 34 < c.x + CH + 10; cx++) {
    const h = H(cx, cy, 61), sx = cx * 34 + Math.floor(H(cx, cy, 62) * 34), sy = cy * 22 + Math.floor(H(cx, cy, 63) * 22);
    if (h > 0.4) continue;
    at0(sx, sy);
    if (K === RI && Math.abs(R[V]) > 0.2 && Math.abs(R[V]) < 0.7) put(buf, ART.rock[h < 0.1 ? 0 : h < 0.25 ? 1 : 2], sx - c.x, sy - c.y, winter);
  }
  for (let sx = Math.floor((c.x - 6) / 5) * 5; sx < c.x + CH + 6; sx += 5) {
    if (vn(sx / 70, 3, 64) < 0.46) continue;
    for (let sy = c.y - 1; sy < c.y + CH + 10; sy++) {
      const f = feat(Math.floor((sx + 0.5) / 32 + (sy + 0.5) / 16), Math.floor((sy + 0.5) / 16 - (sx + 0.5) / 32));
      if (!f || !f.river) { sy += 3; continue; }
      at0(sx, sy);
      if (K !== RI) continue;
      at0(sx, sy + 1);
      if (K !== RI && H(sx, sy >> 4, 65) < 0.7) put(buf, ART.reed[Math.floor(H(sx, 1, 66) * 3)], sx - c.x + Math.floor(H(sx, 2, 66) * 3), sy + 2 - c.y, winter);
    }
  }
  yield;
  // 6. backdrop woods and hedges, back to front
  const TX = 19, TY = 9;
  for (let cy = Math.floor((c.y - 4) / TY); cy * TY < c.y + CH + 40; cy++) for (let cx = Math.floor((c.x - 20) / TX) - 1; cx * TX < c.x + CH + 20; cx++) {
    const h = H(cx, cy, 71), sx = cx * TX + (((cy & 1) * TX) >> 1) + Math.floor(H(cx, cy, 72) * 8), sy = cy * TY + Math.floor(H(cx, cy, 73) * 6);
    const x = sx / 32 + sy / 16, y = sy / 16 - sx / 32, f = feat(Math.floor(x), Math.floor(y));
    if (!f || !f.parcel) continue;
    classify(x, y, 0);
    const p = f.parcel, k97 = Math.floor(h * 97);
    if (K === FO && R[U] > 0.7) {
      if (h < 0.1) continue;
      put(buf, vn(x / 5, y / 5, 74) > 0.52 ? spruces[k97 % 3] : crowns[k97 % 5], sx - c.x, sy - c.y, winter);
    } else if (K === GR && p.kind !== 'skog' && R[Q] < 0.02) {
      const ex = Math.min(x - p.x0, p.x1 - x), ey = Math.min(y - p.y0, p.y1 - y), hedge = H(p.id, ex < ey ? 1 : 2, 75);
      if (Math.min(ex, ey) < 0.4 && hedge < 0.6 && h < 0.62) put(buf, h < 0.06 ? crowns[2] : bushes[k97 % 4], sx - c.x, sy - c.y, winter);
    } else if (K === PC && p.kind === 'vall' && h < 0.05 && R[U] > 1.4) put(buf, ART.bale[0], sx - c.x, sy - c.y, winter);
  }
  // 7. mist at the rim of the world
  const ex0 = Math.min(c.x - BOUNDS.x, BOUNDS.x + BOUNDS.w - c.x - CH), ey0 = Math.min(c.y - BOUNDS.y, BOUNDS.y + BOUNDS.h - c.y - CH);
  if (ex0 < CH || ey0 < CH) for (let y = 0; y < CH; y++) for (let x = 0; x < CH; x++) {
    const sx = c.x + x, sy = c.y + y, e = Math.min(sx - BOUNDS.x, BOUNDS.x + BOUNDS.w - 1 - sx, (sy - BOUNDS.y) * 1.5, (BOUNDS.y + BOUNDS.h - 1 - sy) * 1.5);
    if (e > 150) continue;
    const p = (y + UP) * RW + x + PAD, t = e - 8 - (nBig[p] - 0.5) * 64 - (nMid[p] - 0.5) * 22, o = y * CH + x, k = bayer(sx, sy);
    const z = t < 4 ? 2 : t < 22 ? ((t - 4) / 18 < k ? 2 : 1) : t < 42 ? ((t - 22) / 20 < k ? 1 : 0) : t < 80 ? ((t - 42) / 38 < k ? 0 : -1) : -1;
    if (z < 0) continue;
    a[o] = winter ? HAZE.vinter[z] : HAZE.sommar[z];
    if (!winter) b[o] = HAZE.torka[z];
    m[o] = Math.min(m[o], 248); over[o] = 1;
  }
  // The river may only cover pixels nothing that stands up was painted on.
  c.river = null;
  if (river.length) {
    const keep = [];
    for (let i = 0; i < river.length; i += 5) if (!over[river[i]]) keep.push(river[i], river[i + 1], river[i + 2], river[i + 3], river[i + 4]);
    c.river = Int16Array.from(keep);
  }
  c.a = a; c.b = b; c.m = m;
}

/** What grows on a patch of grass. Every flower keeps to its own drift. */
function detailGrass(sx, sy, x, y, h, head, moist, pick, at, winter) {
  if (winter) { const c = vn(sx / 40, sy / 20, 40); if (h < (c > 0.6 ? 0.2 : 0.012) || (head && h < 0.07)) at(pick(h < 0.1 ? ART.dead : ART.tall)); return; }
  if (h > 0.997) return at(ART.rock[2]);
  const drift = (s, sc = 46) => vn(sx / sc, sy / (sc / 2), s);
  const f = feat(Math.floor(x), Math.floor(y));
  const verge = f && (f.road || f.asphalt) && !f.pond && !f.yard;
  const more = x > 19.4 && x < 25.6 && y > 34.8 && y < 41.8 ? 0.13 : 0;            // the meadow where the maypole goes up
  if (verge && h < 0.2 && drift(31, 60) > 0.6) return at(pick(ART.lupin));
  if (verge && h < 0.3 && drift(32, 52) > 0.55) return at(pick(ART.parsley));
  const g = H(sx, sy, 55);
  if (g < 0.62 && drift(33) > 0.76 - more) return at(pick(ART.daisy));
  if (g < 0.6 && drift(34) > 0.78 - more) return at(pick(ART.butter));
  if (g < 0.5 && drift(35, 40) > 0.83 - more) return at(pick(ART.poppy));
  if (g < 0.5 && drift(36, 40) > 0.83 - more) return at(pick(ART.corn));
  if (g < 0.6 && drift(37, 34) > 0.74) return at(pick(ART.clover));
  const thick = drift(38, 34) * 0.75 + drift(39, 15) * 0.25;
  if (moist > 0.3 && h < 0.34) return at(pick(h < 0.2 ? ART.tall : ART.tuft));
  if (thick > 0.56) { if (h < 0.62) at(pick(h < 0.12 ? ART.tall : h < 0.4 ? ART.tuft : ART.tick)); return; }
  if (thick > 0.42 ? h < 0.22 : h < 0.05) return at(pick(ART.tick));
  if (h > 0.985) at(pick(ART.stones));
}

// ---- water textures ----------------------------------------------------------------------
const TWX = 256, TWY = 64;
let waves = null, cracks = null;
/** Add tileable noise with cw x ch px features. */
function tileNoise(w, h, cw, ch, seed, out, amp) {
  const nx = w / cw, ny = h / ch;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const fx = x / cw, fy = y / ch, ix = Math.floor(fx), iy = Math.floor(fy);
    let u = fx - ix, v = fy - iy;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const q = (i, j) => H(i % nx, j % ny, seed);
    out[y * w + x] += amp * ((q(ix, iy) * (1 - u) + q(ix + 1, iy) * u) * (1 - v) + (q(ix, iy + 1) * (1 - u) + q(ix + 1, iy + 1) * u) * v - 0.5);
  }
}
function buildTextures() {
  const f = new Float32Array(TWX * TWY);
  tileNoise(TWX, TWY, 32, 8, 201, f, 1.2); tileNoise(TWX, TWY, 16, 4, 202, f, 0.7);
  waves = Int8Array.from(f, (v) => Math.max(-64, Math.min(63, Math.round(v * 80))));
  // Cracked mud: distance between the two nearest cell centres, in the ground plane.
  cracks = new Uint8Array(TWX * 128);
  const nx = 12, ny = 12, cw = TWX / nx, ch = 128 / ny;
  for (let y = 0; y < 128; y++) for (let x = 0; x < TWX; x++) {
    const cx = Math.floor(x / cw), cy = Math.floor(y / ch);
    let d1 = 9, d2 = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const ix = (cx + i + nx) % nx, iy = (cy + j + ny) % ny;
      const d = Math.hypot(x / cw - (cx + i + 0.15 + 0.7 * H(ix, iy, 211)), y / ch - (cy + j + 0.15 + 0.7 * H(ix, iy, 212)));
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    cracks[y * TWX + x] = Math.min(255, (d2 - d1) * 255);
  }
}

// ---- the pond --------------------------------------------------------------------------------
const LEVELS = 40;
const SHORES = [0.1, 0.19, 0.31, 0.43, 0.56, 0.7, 0.84];                       // bed depths where the water once paused
class Pond {
  constructor() {
    const c = iso(POND.cx, POND.cy);
    this.w = 344; this.h = 176; this.x = Math.round(c.x) - 172; this.y = Math.round(c.y) - 88;
    this.canvas = makeCanvas(this.w, this.h);
    this.img = null; this.key = ''; this.tick = -1; this.rings = [];
  }
  /** Things that never change: depth, slope light, noise. */
  prepare() {
    const { w, h } = this, n = w * h;
    this.bed = new Float32Array(n).fill(-9); this.lit = new Float32Array(n); this.n1 = new Float32Array(n); this.n2 = new Float32Array(n); this.alg = new Float32Array(n);
    this.ground = new Uint32Array(n); this.tone = new Uint8Array(n); this.greens = new Uint8Array(n);
    this.old = new Uint8Array(n); this.px = new Int32Array(n); this.edge = new Int32Array(n); this.nPx = this.nEdge = 0;
    const list = [];
    this.img = new ImageData(w, h); this.out = new Uint32Array(this.img.data.buffer);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const sx = this.x + x + 0.5, sy = this.y + y + 0.5, tx = sx / 32 + sy / 16, ty = sy / 16 - sx / 32, b = pondBed(tx, ty), i = y * w + x;
      if (b <= 0) continue;
      this.bed[i] = b; list.push(i);
      this.lit[i] = Math.max(-1, Math.min(1, (pondBed(tx - 0.35, ty) - b) * 5));                  // the slope that faces the light
      this.n1[i] = vn(sx / 44, sy / 18, 221) * 0.65 + vn(sx / 18, sy / 8, 222) * 0.35;
      this.n2[i] = vn(sx / 14, sy / 6, 223) * 0.6 + vn(sx / 6, sy / 4, 224) * 0.4;
      // Algae pile up along the shore the summer wind blows towards, then creep out.
      this.alg[i] = 0.5 * (1 - (tx - ty - 9.5) / 13.4) + 0.42 * b + (this.n1[i] - 0.5) * 0.9 + (this.n2[i] - 0.5) * 0.3;
      // Old shorelines: a pale line of silt where the water once paused.
      const steep = Math.max(Math.abs(pondBed(tx + 0.0625, ty + 0.0625) - b), Math.abs(pondBed(tx + 0.03125, ty - 0.03125) - b)) * 0.5;       // bed change over half a pixel
      if (this.n2[i] > 0.36 && SHORES.some((s) => Math.abs(b - s - (this.n1[i] - 0.5) * 0.02) < Math.max(steep, 0.005 + s * 0.005))) this.old[i] = 1;
    }
    this.list = Int32Array.from(list);
  }
  /** Water mask, mud rings and base tones for one level. */
  shape(level, algae, winter) {
    const { w, h, bed, lit, n1, n2, tone, ground, greens, list, px, edge, old } = this, rim = 1 - level;
    let nPx = 0, nEdge = 0;
    tone.fill(0); ground.fill(0); greens.fill(0);
    for (let k = 0; k < list.length; k++) {
      const i = list[k], b = bed[i], x = i % w, y = (i / w) | 0;
      const gx = (this.x + x) & 255, gy = (this.y + y) & 127, cr = cracks[gy * TWX + gx];
      if (b > rim) {
        px[nPx++] = i;
        const depth = b - rim, wob = (n2[i] - 0.5) * 0.12;
        let t = depth < 0.05 ? 7.4 : 6.9 - Math.min(1, (depth + wob) / 0.85) * 3.5;
        // the sky lies on the water in a broad soft band
        const band = 1 - Math.abs((y - h * 0.36 + (x - w / 2) * 0.12) / 17 + (n1[i] - 0.5) * 3.2);
        if (band > 0) t += Math.min(1, band * 1.4) * 1.9;
        tone[i] = Math.max(16, Math.round(t * 16));
        if (algae > 0.02) {
          const g = this.alg[i] - (1.06 - algae * 1.16);
          const hole = n2[i] < 0.3 && g < 0.45 && n1[i] < 0.52;                                    // the wind tears the carpet open
          if (g > -0.02 && !hole) greens[i] = g < 0.03 ? 9 : g < 0.09 ? 3 : 4 + (n1[i] > 0.56 ? 1 : n1[i] < 0.4 ? -1 : 0) + (n2[i] > 0.62 ? 1 : 0);
        }
        if (winter) {
          const line = Math.abs(vn(gx / 40, gy / 26, 231) - 0.5) < 0.006 || Math.abs(vn(gx / 34, gy / 30, 232) - 0.42) < 0.006;
          ground[i] = LUT[n1[i] > 0.66 ? SN[6] : n1[i] > 0.6 ? SN[5] : n1[i - w] >= 0.6 ? ICE[1] : ICE[line || depth < 0.05 ? 4 : n1[i] > 0.4 ? 3 : 2]];
        }
        continue;
      }
      // Dry land that used to be pond. up = how far the water has left it behind.
      const up = rim - b + (n2[i] - 0.5) * 0.06 + (n1[i] - 0.5) * 0.05, dry = up > 0.1;
      let t = up < 0.02 ? 1 : up < 0.06 ? 2 : up < 0.13 ? 3 : up < 0.22 ? 4 : up < 0.36 ? 5 : 6;
      t += lit[i] > 0.24 ? 1 : lit[i] < -0.24 ? -1 : 0;
      if (dry) {
        // Wide cracks first, a finer net where it has been dry the longest. They fade in, never paving.
        const deep = up + (n1[i] - 0.5) * 0.3;
        if (cr < Math.min(27, deep * 90) && n2[i] > 0.34) t -= deep > 0.3 ? 2 + (cr < 14 ? 1 : 0) : deep > 0.17 ? 2 : 1;
        else if (deep > 0.45 && cracks[((gy * 2) & 127) * TWX + ((gx * 2 + 40) & 255)] < 26) t -= 1;
        else if (deep > 0.24 && cr < 62 && cracks[((gy + 1) & 127) * TWX + gx] > cr + 9) t += 1;                     // lit lip of a plate
      }
      if (old[i] && up > 0.04) t = dry ? 7 : 5;
      ground[i] = winter ? LUT[t < 3 ? SN[2] : t < 5 ? SN[3] : t < 7 ? SN[4] : SN[5]] : LUT[M[Math.max(0, Math.min(8, t))]];
    }
    // Pebbles and green sprouts on the bare bed.
    if (!winter) for (let cy = 0; cy < h; cy += 8) for (let cx = 0; cx < w; cx += 12) {
      const x = cx + Math.floor(H(cx, cy, 241) * 12), y = cy + Math.floor(H(cx, cy, 242) * 8), i = y * w + x, r = H(cx, cy, 243);
      if (y >= h || x >= w || bed[i] <= 0.03) continue;
      const up = rim - bed[i];
      const s = up < 0.05 ? null : r < 0.16 ? ART.stones[Math.floor(r * 37) % 6] : up > 0.3 && r > 0.86 ? ART.tuft[Math.floor(r * 91) % 5] : null;
      if (s) for (let j = 0; j < s.h; j++) for (let k = 0; k < s.w; k++) {
        const p = (y - s.oy + j) * w + x - s.ox + k, v = s.d[0][j * s.w + k];
        if (v && bed[p] > 0 && bed[p] <= rim) ground[p] = LUT[v];
      }
    }
    // One pixel of foam where water meets land.
    for (let k = 0; k < nPx; k++) { const i = px[k]; if (bed[i - 1] <= rim || bed[i + 1] <= rim || bed[i - w] <= rim || bed[i + w] <= rim) edge[nEdge++] = i; }
    this.nPx = nPx; this.nEdge = nEdge; this.rim = rim;
  }
  animate(tick, still, world) {
    const { w, out, tone, px, edge, greens, ground } = this;
    out.set(ground);
    if (!still) {
      const o1 = tick, o2 = tick >> 1, y1 = tick >> 3;
      for (let k = 0; k < this.nPx; k++) {
        const i = px[k], x = i % w, y = (i / w) | 0, g = greens[i];
        const s = waves[(((y + y1) & 63) << 8) | ((x + o1) & 255)] + waves[(((y * 2 + 31) & 63) << 8) | ((x - o2 + 97) & 255)];
        if (g && (g < 9 || s > 5)) {
          const t = (g === 9 ? 5 : g) + (s > 46 ? 2 : s > 18 && s < 24 ? 1 : s < -34 ? -1 : 0);
          out[i] = LUT[ALG[t]];
          continue;
        }
        let t = (tone[i] + (s >> 2)) >> 4;
        if (s > 30 && s < 35) t += 2; else if (s > 62) t += 1;                  // light caught on the ripples
        out[i] = LUT[W[t < 1 ? 1 : t > 10 ? 10 : t]];
      }
      for (let k = 0; k < this.nEdge; k++) {
        const i = edge[k], ph = (H((i % w) >> 2, (i / w) | 0, 9) * 16 + tick * 0.5) & 15;
        out[i] = greens[i] ? LUT[ALG[ph < 8 ? 7 : 6]] : LUT[W[ph < 11 ? 9 : 7]];
      }
      this.ripples(tick, world);
    }
    this.canvas.getContext('2d').putImageData(this.img, 0, 0);
  }
  ripples(tick, world) {
    const { w, h, out, bed, rim, rings } = this, rain = world.weather?.rain || 0, drops = rain > 0.05 ? 2 + Math.round(rain * 7) : 0;
    const add = (x, y, max) => { if (x > 3 && x < w - 3 && y > 3 && y < h - 3 && bed[y * w + x] > rim + 0.03) rings.push({ x, y, t: tick, max }); };
    const any = (n, k) => Math.floor(H(tick, k, 251) * n);
    for (let i = 0; i < drops; i++) add(any(w, i * 2), any(h, i * 2 + 1), 5);
    if (tick % 17 === 0) add(60 + any(w - 120, 90), 30 + any(h - 60, 91), 13);              // a fish, or a fly
    if (world.pond?.filling && tick % 3 === 0) { const p = iso(24.6, 9.2); add(Math.round(p.x) - this.x + (tick % 5) - 2, Math.round(p.y) - this.y, 11); }
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i], age = tick - r.t;
      if (age > r.max || age < 0) { rings.splice(i, 1); continue; }
      const rx = 1 + age, ry = rx / 2, c = LUT[W[age < r.max * 0.5 ? 9 : 8]], n = Math.max(6, rx * 5);
      for (let k = 0; k < n; k++) {
        if (age > r.max * 0.6 && k % 3 === 0) continue;                                     // the ring breaks up as it dies
        const a = (k / n) * Math.PI * 2, x = Math.round(r.x + Math.cos(a) * rx), y = Math.round(r.y + Math.sin(a) * ry), p = y * w + x;
        if (x >= 0 && x < w && y >= 0 && y < h && bed[p] > rim) out[p] = c;
      }
    }
  }
  draw(g, world, tSec, winter, reduced) {
    if (!this.img) this.prepare();
    const level = Math.max(1, Math.round((world.pond?.level ?? 0.8) * LEVELS)) / LEVELS, alg = Math.round((world.pond?.algae || 0) * 12) / 12;
    const key = `${level}|${alg}|${winter}`, tick = reduced ? 0 : Math.floor(tSec * 9), fresh = key !== this.key;
    if (fresh) { this.shape(level, alg, winter); this.key = key; }
    if (fresh || (!winter && tick !== this.tick)) { this.animate(tick, winter, world); this.tick = tick; }
    g.drawImage(this.canvas, this.x, this.y);
  }
}

// ---- the river ----------------------------------------------------------------------------------
const riverLim = (world) => 60 + Math.round(Math.max(0, Math.min(1, world.river ?? 0.7)) * 10) * 19;
function flow(c, lim, tick, winter) {
  if (!c.water) { c.water = makeCanvas(CH, CH); c.wimg = new ImageData(CH, CH); c.wout = new Uint32Array(c.wimg.data.buffer); }
  const out = c.wout, r = c.river, o1 = tick * 3, o2 = tick;
  out.fill(0);
  for (let i = 0; i < r.length; i += 5) {
    const q = r[i + 3];
    if (q >= lim) continue;
    const s = r[i + 1], n = r[i + 2], d = lim - q;
    // two layers of streaks sliding downstream at different speed
    const v = waves[((n * 2 & 63) << 8) | (((s >> 1) - o2) & 255)] + waves[((n + 17 & 63) << 8) | ((s - o1) & 255)];
    if (d < 9) { out[r[i]] = LUT[winter ? SN[5] : W[v > -8 ? 9 : 7]]; continue; }
    let t = 6.8 - Math.min(1, d / 170) * 2.5 - (r[i + 4] ? 1.1 : 0) + v / 40;
    if (v > 26 && v < 33) t += 2; else if (v > 58) t += 1.5;
    if (winter) t -= 0.7;
    out[r[i]] = LUT[W[Math.max(1, Math.min(10, Math.round(t)))]];
  }
  c.water.getContext('2d').putImageData(c.wimg, 0, 0);
}

/** Arched plank bridge on the church path. The only thing here with height. */
function footbridge(winter) {
  const px = new Px(150, 110), ox = 80, oy = 30, w = PAL.wood, n = 22, x0 = -0.42, len = 4.3;
  const z = (t) => 4 + Math.sin(Math.max(0, Math.min(1, t)) * Math.PI) * 7, snow = winter ? white[4] : null;
  const post = (x, t) => box(px, ox, oy, x, t * len, z(t) - 1, 0.1, 0.1, 10, { top: snow || w[5], left: w[3], right: w[1] });
  const rail = (x) => { for (let i = 0; i < 60; i++) { const t = i / 59; box(px, ox, oy, x, t * len, z(t) + 6, 0.08, 0.075, 2, { top: snow || w[4], left: w[3], right: w[2] }); } };
  const posts = [0.02, 0.26, 0.5, 0.74, 0.97];
  for (const t of posts) post(x0 - 0.02, t);
  rail(x0);
  for (let i = 0; i < n; i++) {
    const c = [w[3], w[4], w[4], w[3], mix(w[3], w[4], 0.5)][i % 5];
    box(px, ox, oy, x0 + 0.05, (i / n) * len, z(i / (n - 1)) - 3, 0.8, len / n - 0.045, 3, { top: snow && i % 3 ? snow : c, left: w[2], right: w[1] });
  }
  for (const t of posts) post(x0 + 0.86, t);
  rail(x0 + 0.88);
  px.outline(PAL.ink);
  return px.sprite(ox, oy);
}

// ---- soil ------------------------------------------------------------------------------------------
const STEPS = 8;
// Seven tones per moisture step, from furrow to crest. Dry is pale and warm, wet is dark and cool.
const soilTones = (kind) => {
  const tint = { sand: [PAL.straw[4], 0.2], mull: [PAL.soilWet[1], 0.26], lera: [PAL.stone[2], 0.1] }[kind] || [PAL.soilDry[3], 0];
  const d = PAL.soilDry, w = PAL.soilWet, half = (r, i) => mix(r[i], r[i + 1], 0.5);
  const dry = [d[1], half(d, 1), d[2], half(d, 2), d[3], half(d, 3), d[4]].map((c) => mix(c, tint[0], tint[1]));
  const soaked = [w[0], half(w, 0), w[1], half(w, 1), w[2], w[3], w[4]].map((c) => mix(mix(c, tint[0], tint[1] * 0.35), PAL.water[0], 0.1));
  return Array.from({ length: STEPS }, (_, k) => Uint32Array.from(dry, (c, i) => pack(mix(c, soaked[i], Math.pow(k / (STEPS - 1), 1.25)))));
};
const SOIL_OF = { hem: 'lera', stor: 'mo', backe: 'sand', pil: 'mo', norr: 'lera', sand: 'sand', soder: 'lera', mosse: 'mull', granne: 'lera' };
// Rows follow the crops: ridge tops at y = .25 and .75 of every tile, light from above left.
const RIDGE = [0, 1, 3, 5, 5, 4, 2, 1];
const palettes = new Map();

class Field {
  constructor(f) {
    this.f = f; this.id = f.id;
    const { x, y, w, h } = f.rect;
    this.x = (x - y - h) * 16 - 8; this.y = (x + y) * 8 - 10; this.w = (w + h) * 16 + 16; this.h = (w + h) * 8 + 20;
    this.key = ''; this.shown = null; this.before = 0; this.last = 0; this.p = 0; this.wasWet = false;
  }
  prepare() {
    const { w, h, f } = this, n = w * h, r = f.rect;
    this.canvas = makeCanvas(w, h);
    this.edge = new Uint8Array(n); this.ph = new Uint8Array(n); this.off = new Int8Array(n); this.run = new Float32Array(n);
    this.glints = [];
    const inside = (sx, sy, out) => boxDist((sx + 0.5) / 32 + (sy + 0.5) / 16, (sy + 0.5) / 16 - (sx + 0.5) / 32, r, 0.3) < 0.1 + out + (vn(sx / 13, sy / 8, 301) - 0.5) * 0.24;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const sx = this.x + x, sy = this.y + y, i = y * w + x;
      const b = blade(sx, sy) >> 1;
      if (!inside(sx, sy, 0) || !inside(sx, sy + b, 0)) {
        if (inside(sx, sy, 0.07) && inside(sx, sy + b, 0.07)) this.edge[i] = 4;                    // crumbs of bare earth against the grass
        continue;
      }
      const tx = (sx + 0.5) / 32 + (sy + 0.5) / 16, ty = (sy + 0.5) / 16 - (sx + 0.5) / 32;
      this.edge[i] = !inside(sx, sy - 1, 0) ? 2 : !inside(sx, sy - 3, 0) ? 3 : 1;
      const row = sy - (sx >> 1), ph = row & 7, line = row >> 3;
      this.ph[i] = ph;
      const lump = H((sx + line * 7) >> 2, line, 303), patch = vn(sx / 40, sy / 20, 304), clod = H((sx + line * 3) >> 1, row, 305);
      this.off[i] = (patch > 0.62 ? 1 : patch < 0.36 ? -1 : 0) + (ph > 1 && ph < 6 ? (lump > 0.8 ? 1 : lump < 0.16 ? -1 : 0) : 0) + (clod > 0.965 ? 2 : clod < 0.03 ? -2 : 0);
      const u = f.pull === 'x+' ? (tx - r.x) / r.w : f.pull === 'x-' ? 1 - (tx - r.x) / r.w : f.pull === 'y+' ? (ty - r.y) / r.h : 1 - (ty - r.y) / r.h;
      const v = f.pull[0] === 'x' ? (ty - r.y) / r.h - 0.5 : (tx - r.x) / r.w - 0.5;
      this.run[i] = u + v * v * 0.35;                                             // 0 at the reel, 1 at the far end; the throw is an arc
      if (ph === 0 && this.edge[i] === 1 && (sx & 7) === 2 && H(sx >> 3, line, 306) < 0.09) this.glints.push(x, y, Math.floor(H(sx, sy, 307) * 32));
    }
  }
  render(dryStep, wetStep, front, winter, drip) {
    const { w, h, edge, ph, off, run, id } = this, kind = SOIL_OF[id];
    if (!palettes.has(kind)) palettes.set(kind, soilTones(kind));
    const pal = palettes.get(kind), hose = pack(PAL.metal[0]), hoseLit = pack(PAL.metal[2]);
    upload(this.canvas, w, h, (out) => {
      for (let i = 0; i < w * h; i++) {
        const e = edge[i];
        if (!e) { out[i] = 0; continue; }
        const x = i % w, y = (i / w) | 0, sx = this.x + x, sy = this.y + y;
        if (e === 4) { out[i] = LUT[winter ? SN[3] : EARTH[H(sx >> 1, sy, 311) > 0.5 ? 1 : 0]]; continue; }
        let t = RIDGE[ph[i]] + off[i], k = dryStep;
        if (e === 2) t = 0; else if (e === 3) t = Math.min(t, 2);
        if (winter) { out[i] = LUT[ph[i] === 0 && off[i] < 0 && H(sx >> 3, sy >> 2, 310) > 0.4 ? EARTH[1] : SN[t < 1 ? 3 : t < 3 ? 4 : t < 5 ? 5 : 6]]; continue; }
        if (front >= 0) {
          const far = run[i] - 1 + front, d = far > 0.16 || far < -0.18 ? far : far + (bayer(sx, sy) - 0.5) * 0.1 + (H(sx >> 1, sy, 308) - 0.5) * 0.05;
          if (d > 0) k = d < 0.07 ? wetStep - 1 : wetStep;
          else if (d > -0.09 && H(sx >> 1, sy, 309) > 0.8) k = Math.min(wetStep, k + 2);       // first drops ahead of the front
        }
        if (k === 0) {
          const cr = cracks[((sy + 40) & 127) * TWX + ((sx + 90) & 255)];
          t = (t * 0.7 + 1.4) | 0; if (cr < 24) t = Math.max(0, t - 3); else if (cr < 50) t += 1;             // crusted over: the ridges have slumped
        }
        out[i] = pal[Math.max(0, Math.min(STEPS - 1, k))][t < 0 ? 0 : t > 6 ? 6 : t];
        if (drip && ph[i] === 0 && ((sy - (sx >> 1)) >> 3 & 1) && e === 1) out[i] = (sx & 15) === 3 ? hoseLit : hose;
      }
    });
  }
  /** Nobody farms here yet: tall grass, thistles, and a sign by the road. */
  fallow(step, winter) {
    const { w, h, edge, f } = this, n = w * h, a = new Uint8Array(n), b = new Uint8Array(n), m = new Uint8Array(n), buf = { a, b, m, w, h };
    for (let i = 0; i < n; i++) {
      if (!edge[i] || edge[i] === 4) continue;
      const x = i % w, y = (i / w) | 0, sx = this.x + x, sy = this.y + y, by = sy + blade(sx, sy);
      const v = vn(sx / 46, by / 22, 321) * 0.6 + vn(sx / 17, by / 9, 322) * 0.4, old = ((sy - (sx >> 1)) & 7) < 2;            // last year's furrows still show
      const t = (v < 0.36 ? 3 : v < 0.54 ? 4 : v < 0.68 ? 5 : 6) - (old && v > 0.4 ? 1 : 0);
      a[i] = winter ? (v < 0.4 || old ? SN[4] : SN[5]) : G[t]; b[i] = D[Math.max(2, t)];
      m[i] = Math.min(248, Math.max(0, (v - 0.2) * 330 + bayer(sx, sy) * 40));
    }
    for (let cy = 0; cy < h; cy += 6) for (let cx = 0; cx < w; cx += 9) {
      const X = this.x + cx, Y2 = this.y + cy, r = H(X, Y2, 331), x = cx + Math.floor(H(X, Y2, 332) * 9), y = cy + Math.floor(H(X, Y2, 333) * 6);
      if (x < 5 || x > w - 6 || y < 9 || y >= h || !edge[y * w + x] || !edge[(y - 7) * w + x]) continue;
      const pick = (l) => put(buf, l[Math.floor(H(X, Y2, 334) * l.length)], x, y, winter), dr = (s) => vn(X / 40, Y2 / 20, s);
      if (dr(335) > 0.6 && r < 0.3) pick(ART.thistle);
      else if (dr(336) > 0.62 && r < 0.3) pick(ART.dock);
      else if (winter) { if (r < 0.12) pick(ART.tall); } else if (dr(337) > 0.68 && r < 0.35) pick(ART.poppy);
      else if (dr(338) > 0.66 && r < 0.35) pick(ART.daisy);
      else if (r < 0.8) pick(r < 0.34 ? ART.seed : r < 0.62 ? ART.tall : ART.tuft);
    }
    const lim = winter ? -1 : THRESH[step];
    upload(this.canvas, w, h, (out) => { for (let i = 0; i < n; i++) out[i] = LUT[m[i] < lim ? b[i] : a[i]]; });
    // The sign stands at the edge nearest the gate.
    const r = f.rect, gx = Math.max(r.x + 0.6, Math.min(r.x + r.w - 0.6, f.gate.x + 0.5)), gy = Math.max(r.y + 0.6, Math.min(r.y + r.h - 0.6, f.gate.y + 0.5)), q = iso(gx, gy);
    const s = signPost(winter);
    this.canvas.getContext('2d').drawImage(s.img, Math.round(q.x) - this.x - s.ox, Math.round(q.y) - this.y - s.oy);
  }
}
const signs = {};
function signPost(winter) {
  if (signs[winter]) return signs[winter];
  const w = PAL.wood, px = new Px(20, 22);
  px.rect(8, 9, 2, 10, (i) => w[i ? 1 : 3]);
  px.rect(3, 3, 13, 8, (i, j) => (j === 0 ? (winter ? white[5] : w[5]) : j === 7 || i === 12 ? w[2] : j === 4 ? w[3] : w[4]));
  px.text(5, 5, ['ccc.cc.cc', '.........', 'cc.cccc..'], { c: w[1] });
  px.outline(PAL.ink);
  return (signs[winter] = px.sprite(9, 19));
}

// ---- putting it together ----------------------------------------------------------------------------
export function createTerrain({ reduced = false, trees = null } = {}) {
  const chunks = [];
  for (let y = 0; y < BOUNDS.h; y += CH) for (let x = 0; x < BOUNDS.w; x += CH) {
    // a, b, m: lush indices, drought indices, drought threshold. river: pixels the river can cover.
    chunks.push({ x: BOUNDS.x + x, y: BOUNDS.y + y, a: null, b: null, m: null, river: null, canvas: null, key: '', season: '', trees: -1, job: null, jobFor: '', wkey: '' });
  }
  // Build the farm first, the far corners last.
  const far = (c) => Math.hypot(c.x + 64 - 60, (c.y + 64 - 400) * 1.6);
  const queue = [...chunks].sort((a, b) => far(a) - far(b));
  const pond = new Pond(), fields = [...FIELDS, NEIGHBOUR_FIELD].map((f) => new Field(f));
  const bridgePos = iso(7.05, 4.0), bridge = {};
  let season = 'sommar', step = 0, treeVer = 0, dirty = true, cur = null, pending = chunks.length;
  const now = () => performance.now();
  const shape = () => `${season}|${treeVer}`, want = () => `${shape()}|${season === 'vinter' ? 0 : step}`;
  const stale = (c) => c.key !== want();
  const drop = (c) => { c.job = null; if (cur === c) cur = null; };

  function run(c, until) {
    for (;;) {
      if (c.job.next().done) { c.season = season; c.trees = treeVer; drop(c); return true; }
      if (now() > until) return false;
    }
  }
  /** Advance one chunk. Returns true when it is up to date. */
  function work(c, until) {
    // The painter shares scratch arrays, so only one chunk may be half done at a time.
    if (cur && cur.jobFor !== shape()) drop(cur);
    if (!c.a || c.season !== season || c.trees !== treeVer) {
      if (cur && cur !== c && !run(cur, until)) return false;
      if (!c.job) { c.job = paint(c, season === 'vinter', trees); c.jobFor = shape(); cur = c; }
      if (!run(c, until)) return false;
    }
    if (stale(c)) {
      if (!c.canvas) c.canvas = makeCanvas(CH, CH);
      const lim = season === 'vinter' ? -1 : THRESH[step], { a, b, m } = c;
      upload(c.canvas, CH, CH, (out) => { for (let i = 0; i < out.length; i++) out[i] = LUT[m[i] < lim ? b[i] : a[i]]; });
      c.key = want();
    }
    return true;
  }
  function sync(world) {
    const s = world.season === 'vinter' ? 'vinter' : 'sommar', d = Math.max(0, Math.min(1, world.dryness || 0)) * 6;
    // A little stickiness, so a value resting on a boundary does not flicker.
    const st = Math.abs(d - step) > 0.6 || d === 6 || d === 0 ? Math.round(d) : step;
    if (s !== season || st !== step) { season = s; step = st; dirty = true; }
  }
  /** Bring chunks up to date, nearest the farm first, for about ms. */
  function warm(ms) {
    if (!waves) buildTextures();
    if (!dirty) return 1;
    const until = now() + ms;
    let left = 0;
    for (const c of queue) if (stale(c) && (now() > until || !work(c, until))) left++;
    pending = left;
    dirty = left > 0;
    return 1 - left / chunks.length;
  }
  /** The same for a loading screen: fields first, so they are not all prepared in the first frame that shows them. */
  function preload(ms) {
    if (!waves) buildTextures();
    const until = now() + ms;
    for (const fl of fields) if (!fl.canvas) { if (now() > until) return 0; fl.prepare(); }
    return warm(Math.max(0, until - now()));
  }
  const hits = (o, w, h, v) => o.x < v.x + v.w && o.y < v.y + v.h && o.x + w > v.x && o.y + h > v.y;

  function draw(g, view, world = {}, tSec = 0) {
    if (!waves) buildTextures();
    sync(world);
    const winter = season === 'vinter', tick = reduced ? 0 : Math.floor(tSec * 9), lim = riverLim(world);
    const shown = chunks.filter((c) => hits(c, CH, CH, view));
    // What is missing is painted now, up to a limit so a slow phone stays responsive while it
    // starts up. What is only out of date waits its turn.
    const box = now() + 60;
    for (const c of shown) if (!c.canvas && (now() > box || !work(c, box))) break;
    if (dirty) {
      const until = now() + 3;
      for (const c of shown) if (stale(c) && (now() > until || !work(c, until))) break;
      warm(Math.max(0, until - now()));
    }
    g.fillStyle = winter ? SNOWY : step > 3 ? PAL.dry[3] : PAL.grass[3];
    for (const c of shown) if (c.canvas) g.drawImage(c.canvas, c.x, c.y); else g.fillRect(c.x, c.y, CH, CH);
    for (const c of shown) if (c.river?.length) {
      const key = `${tick}|${lim}|${c.season}|${c.trees}`;
      if (c.wkey !== key) { flow(c, lim, tick, winter); c.wkey = key; }
      g.drawImage(c.water, c.x, c.y);
    }
    if (hits({ x: bridgePos.x - 80, y: bridgePos.y - 30 }, 150, 110, view)) {
      const b = (bridge[winter] ||= footbridge(winter));
      g.drawImage(b.img, Math.round(bridgePos.x) - b.ox, Math.round(bridgePos.y) - b.oy);
    }
    if (hits(pond, pond.w, pond.h, view)) pond.draw(g, world, tSec, winter, reduced);
  }

  /** Moisture 0..1 -> soil step. Bone dry and soaked have a step of their own. */
  const soilStep = (v) => (v < 0.15 ? 0 : v > 0.95 ? STEPS - 1 : 1 + Math.min(STEPS - 3, Math.floor(((v - 0.15) / 0.8) * (STEPS - 2))));
  function drawFields(g, view, world = {}, tSec = 0) {
    if (!waves) buildTextures();
    const winter = season === 'vinter', nb = world.neighbour || {};
    for (const fl of fields) {
      if (!hits(fl, fl.w, fl.h, view)) continue;
      if (!fl.canvas) fl.prepare();
      const s = fl.id === 'granne'
        ? { owned: true, moisture: [0.62, 0.36, 0.1][nb.dry ?? 0], water: nb.spraying ? { p: 1 - (nb.out ?? 0) } : null }
        : (world.fields || []).find((f) => f.id === fl.id) || { owned: false };
      if (!s.owned) {
        const key = `trada|${winter ? 'v' : step}`;
        if (key !== fl.key) { fl.fallow(step, winter); fl.key = key; }
        g.drawImage(fl.canvas, fl.x, fl.y);
        continue;
      }
      const m = Math.max(0, Math.min(1, s.moisture ?? 0.5)), dt = Math.max(0, Math.min(0.1, tSec - fl.last));
      fl.last = tSec;
      if (s.water) {
        // The dry part keeps the tone it had when the cart started, whatever the model does meanwhile.
        if (!fl.wasWet || s.water.p < fl.p - 0.02) fl.before = fl.shown ?? m;
        fl.wasWet = true; fl.p = s.water.p; fl.shown = m;
      } else if (fl.wasWet) { fl.wasWet = false; fl.shown = Math.max(m, 0.92); } else if (fl.shown == null || Math.abs(fl.shown - m) > 0.6) fl.shown = m;
      else fl.shown += Math.max(-dt * 0.22, Math.min(dt * 0.22, m - fl.shown));                 // soak in and dry out gently
      const front = s.water ? Math.round(s.water.p * 64) / 64 : -1, dry = soilStep(s.water ? fl.before : fl.shown), wetTo = Math.max(soilStep(m), STEPS - 2);
      const key = `${dry}|${wetTo}|${front}|${winter}|${!!s.drip}`;
      if (key !== fl.key) { fl.render(dry, wetTo, front, winter, !!s.drip); fl.key = key; }
      g.drawImage(fl.canvas, fl.x, fl.y);
      if (winter || !(dry === STEPS - 1 || front > 0)) continue;
      // Standing water blinks in the furrows.
      const tk = reduced ? 0 : Math.floor(tSec * 5), gl = fl.glints;
      for (let i = 0; i < gl.length; i += 3) {
        if (front > 0 && dry < STEPS - 1 && fl.run[gl[i + 1] * fl.w + gl[i]] < 1 - front + 0.09) continue;
        const ph = (tk + gl[i + 2]) & 31, x = fl.x + gl[i], y = fl.y + gl[i + 1];
        g.fillStyle = PAL.water[ph < 3 ? 5 : ph < 14 ? 4 : 3];
        g.fillRect(x, y, 2, 1); g.fillRect(x + 2, y + 1, 2, 1);
        if (ph < 14) { g.fillStyle = PAL.water[2]; g.fillRect(x - 2, y - 1, 2, 1); }
      }
    }
  }

  return {
    bounds: { ...BOUNDS }, draw, drawFields, warm: preload, forestAt,
    ready: (view) => chunks.every((c) => c.canvas || !hits(c, CH, CH, view)),
    setTrees(list) { trees = list; treeVer++; dirty = true; },
    haze(world) { return HAZE_HEX[world?.season === 'vinter' ? 2 : (world?.dryness || 0) > 0.5 ? 1 : 0]; },
    get pending() { return dirty ? pending : 0; },
  };
}

/** Contact sheet for studio.html. */
export const catalog = () => {
  buildTrees();
  const o = [];
  const add = (name, s) => ['', '-torka', '-vinter'].forEach((n, k) => {
    const px = new Px(s.w, s.h);
    for (let i = 0; i < s.w * s.h; i++) px.d[i] = LUT[s.d[k][i]];
    o.push({ name: name + n, sprite: px.sprite(s.ox, s.oy) });
  });
  for (const [k, l] of Object.entries(ART)) l.forEach((s, i) => add(`${k}${i}`, s));
  crowns.forEach((s, i) => add(`krona${i}`, s)); bushes.forEach((s, i) => add(`buske${i}`, s)); spruces.forEach((s, i) => add(`gran${i}`, s));
  o.push({ name: 'spang', sprite: footbridge(false) }, { name: 'skylt', sprite: signPost(false) });
  return o;
};
