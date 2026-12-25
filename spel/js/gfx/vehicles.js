// Everything with wheels, plus the things that float in (or stick up out of) the pond.
//
//   vehicle(kind, dir 0..3, { frame, variant }) -> Sprite
//   vehicleInfo(kind) -> { len, hitch, tow, lights, ... } (see the function)
//   nozzle(dir) / nozzles(dir) -> where the water leaves the cannon / the boom
//   catalog() -> [{ name, sprite }]
//
// The vehicles are voxel models: 1 voxel = 1/16 tile = 1 art px high, front towards +x,
// the driver's right hand side towards +y (doors to the kerb are on that side).
// `Model` below is a denser cousin of Vox with three extras: see-through glass
// (people inside stay visible), rounded shading and a contact line where one
// part passes in front of another. Ground contact and anchor follow px.js.

import { PAL, pack, ramp } from './palette.js';
import { Px, noise2 } from './px.js';

const TAU = Math.PI * 2;

// ---- materials -------------------------------------------------------------
// A colour is [ramp, index, flags?] or '#hex'. Flags: g = glass, p = person (seen
// through glass), f = flat, never shaded (lamps, small signs), h = hole: stays see-through
// instead of being filled by the outline (bicycle wheels).
const mats = [null];
const matIds = new Map();
function mat(c) {
  const key = Array.isArray(c) ? c.join() : c;
  let id = matIds.get(key);
  if (id === undefined) {
    const fl = Array.isArray(c) ? c[2] || '' : '';
    id = mats.push({ c, glass: fl.includes('g'), person: fl.includes('p'), hole: fl.includes('h'), flat: fl.includes('f') || !Array.isArray(c) }) - 1;
    matIds.set(key, id);
  }
  return id;
}
const HOLE = ['metal', 0, 'h'];
const lamp = ['yellow', 4, 'f'];
const tail = ['red', 3, 'f'];
const TYRE = ['metal', 0], RUBBER = ['metal', 1], CHROME = ['metal', 4], STEEL = ['metal', 2], DARK = ['metal', 1];
/** Window glass with one diagonal glint. u runs along the pane, k upwards. */
const glass = (u, k, big = 9) => ((((u - k) % big) + big) % big < 2 ? ['blue', 3, 'g'] : ['blue', 1, 'g']);

class Model {
  /** (ax, ay): the point of the model that stands on the anchor. */
  constructor(nx, ny, nz, ax = nx / 2, ay = ny / 2) {
    Object.assign(this, { nx, ny, nz, ax, ay });
    this.m = new Uint16Array(nx * ny * nz);
    this.n = null;                                        // optional normals for rounded parts
    this.marks = { light: [], tail: [] };
  }
  at(x, y, z) { return (z * this.ny + y) * this.nx + x; }
  in(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < this.nx && y < this.ny && z < this.nz; }
  set(x, y, z, c, n) {
    x = Math.round(x); y = Math.round(y); z = Math.round(z);
    if (!this.in(x, y, z)) return this;
    const i = this.at(x, y, z);
    this.m[i] = c == null ? 0 : mat(c);
    if (n) { (this.n ||= new Map()).set(i, n); } else if (this.n) this.n.delete(i);
    return this;
  }
  /** Give existing voxels a common normal, so a slope is one even tone instead of a staircase. */
  bend(x, y, z, w, d, h, n) {
    for (let k = z; k < z + h; k++) for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) {
      if (this.in(i, j, k) && this.m[this.at(i, j, k)]) (this.n ||= new Map()).set(this.at(i, j, k), n);
    }
    return this;
  }
  /** One pixel wide line without outline (aerials, stays), drawn last where nothing is in front. */
  wire(a, b, c = PAL.ink) { (this.wires ||= []).push([a, b, c]); return this; }
  /** Repaint what is already there. */
  paint(x, y, z, w, d, h, c) {
    for (let k = z; k < z + h; k++) for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) {
      if (this.in(i, j, k) && this.m[this.at(i, j, k)]) this.m[this.at(i, j, k)] = mat(typeof c === 'function' ? c(i - x, j - y, k - z) : c);
    }
    return this;
  }
  box(x, y, z, w, d, h, c) {
    for (let k = 0; k < h; k++) for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) {
      const v = typeof c === 'function' ? c(i, j, k) : c;
      if (v !== undefined) this.set(x + i, y + j, z + k, v);
    }
    return this;
  }
  /** Same box on both sides of the centre line. */
  pair(x, y, z, w, d, h, c) { return this.box(x, y, z, w, d, h, c).box(x, this.ny - y - d, z, w, d, h, c); }
  /** Hollow glass box. */
  glass(x, y, z, w, d, h, big) {
    return this.box(x, y, z, w, d, h, (i, j, k) => {
      if (j === 0 || j === d - 1) return glass(i, k, big);
      if (i === 0 || i === w - 1) return glass(j + 3, k, big);
      return undefined;
    });
  }
  line(a, b, c) {
    const n = Math.max(1, Math.ceil(Math.max(...a.map((v, i) => Math.abs(b[i] - v)))));
    for (let i = 0; i <= n; i++) this.set(...a.map((v, j) => v + ((b[j] - v) * i) / n), c);
    return this;
  }
  /** Wheel in the x-z plane. fn(d, angle) -> colour, undefined = hole. */
  disc(cx, cz, r, y, t, fn) {
    for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const d = Math.hypot(x - cx, z - cz);
      if (d > r) continue;
      const c = fn(d, Math.atan2(z - cz, x - cx));
      if (c !== undefined) for (let j = 0; j < t; j++) this.set(x, y + j, z, c);
    }
    return this;
  }
  /** A pair of wheels, `y` in from each side. turn = 0..1 through one lug. */
  wheels(cx, cz, r, y, t, { hub = CHROME, rHub = r * 0.5, lugs = 0, turn = 0, tyre = TYRE, bolt = null } = {}) {
    const f = (d, a) => {
      if (bolt && d < 0.8) return bolt;
      if (d <= rHub) return hub;
      if (lugs && d > r - 1.1 && ((a / TAU) * lugs + 9 - turn) % 1 < 0.5) return RUBBER;
      return tyre;
    };
    return this.disc(cx, cz, r, y, t, f).disc(cx, cz, r, this.ny - y - t, t, f);
  }
  /** Cylinder lying along x (tanks). fn(i, angle) -> colour; angle 0 = towards +y, PI/2 = up. */
  tube(x, len, cy, cz, r, c) {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) {
      const d = Math.hypot(y - cy, z - cz);
      if (d > r) continue;
      const nn = d > r - 1.5 ? [0, (y - cy) / d, (z - cz) / d] : null;
      for (let i = 0; i < len; i++) this.set(x + i, y, z, typeof c === 'function' ? c(i, Math.atan2(z - cz, y - cy)) : c, i > 0 && i < len - 1 ? nn : null);
    }
    return this;
  }
  /** Rounded lump. */
  ball(cx, cy, cz, rx, ry, rz, c) {
    for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++) for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const u = (x - cx) / rx, v = (y - cy) / ry, w = (z - cz) / rz, d = Math.hypot(u, v, w);
      if (d <= 1) this.set(x, y, z, typeof c === 'function' ? c(x, y, z) : c, d > 0.3 ? [u / d, v / d, w / d] : null);
    }
    return this;
  }
  /** Seated person, 4 wide: shirt, head with face towards `face` (1 = +x, -1 = -x), hair or cap. */
  person(x, y, z, { shirt = ['blue', 2], hair = ['wood', 1], cap = null, skin = ['skin', 3], face = 1, w = 3, body = 3, helmet = null, open = false } = {}) {
    const p = (c) => [c[0], c[1], 'p'];
    this.box(x, y, z, 3, w, body, open ? p(shirt) : shirt);
    const h = z + body, f = face > 0 ? x + 2 : x, b = face > 0 ? x : x + 2;
    this.box(x, y, h, 3, w, 3, p(skin));
    const top = helmet || cap || hair;
    this.box(x, y, h + 2, 3, w, 1, p(top));
    if (cap) this.box(face > 0 ? x + 3 : x - 1, y, h + 2, 1, w, 1, p(cap));
    this.box(b, y, h + (helmet ? 0 : 1), 1, w, helmet ? 3 : 2, p(helmet || hair));
    if (!cap && !helmet) this.set(f, y, h + 2, p(hair)).set(f, y + w - 1, h + 2, p(hair));
    this.set(f, y, h + 1, [...['metal', 0], 'pf']).set(f, y + w - 1, h + 1, [...['metal', 0], 'pf']);
    return this;
  }
  /** The same model facing the other way. */
  halfTurn() {
    const { nx, ny, nz } = this, o = new Model(nx, ny, nz, nx - this.ax, ny - this.ay);
    for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const i = this.at(x, y, z), k = this.at(nx - 1 - x, ny - 1 - y, z), n = this.n && this.n.get(i);
      o.m[k] = this.m[i];
      if (n) (o.n ||= new Map()).set(k, [-n[0], -n[1], n[2]]);
    }
    const p = ([x, y, z]) => [nx - x, ny - y, z];
    for (const [k, v] of Object.entries(this.marks)) o.marks[k] = v.map(p);
    if (this.wires) o.wires = this.wires.map(([a, b, c]) => [p(a), p(b), c]);
    return o;
  }
  mark(name, ...pts) { (this.marks[name] ||= []).push(...pts); return this; }
  /** Lamps on both sides: paints them and remembers where they are. */
  lamps(x, y, z, d = 1, h = 1, c = lamp, name = 'light') {
    this.pair(x, y, z, 1, d, h, c);
    const fx = name === 'light' ? x + 1 : x;
    return this.mark(name, [fx, y + d / 2, z + h / 2], [fx, this.ny - y - d / 2, z + h / 2]);
  }

  rot(u, v, dir) { return dir === 0 ? [u, v] : dir === 1 ? [-v, u] : dir === 2 ? [-u, -v] : [v, -u]; }
  /** Model point -> offset from the anchor in art px, for one direction. */
  project([x, y, z], dir) {
    const [a, b] = this.rot(x - this.ax, y - this.ay, dir);
    return { x: Math.round(a - b), y: Math.round((a + b) / 2 - z) };
  }

  render(dir = 0, { shadow = true, outline = PAL.ink, sink = 0 } = {}) {
    const { nx, ny, nz, m } = this;
    const rx = dir % 2 ? ny : nx, ry = dir % 2 ? nx : ny;
    const cell = (x, y) => dir === 0 ? [x, y] : dir === 1 ? [ny - 1 - y, x] : dir === 2 ? [nx - 1 - x, ny - 1 - y] : [y, nx - 1 - x];
    // step in model space for one step along +a / +b on screen
    const [ax, ay] = [[1, 0], [0, -1], [-1, 0], [0, 1]][dir];
    const [bx, by] = [[0, 1], [1, 0], [0, -1], [-1, 0]][dir];
    const w = rx + ry + 6, h = Math.ceil((rx + ry) / 2) + nz + 6;
    const ox = ry + 2, oy = nz + 2;
    const dep = new Int16Array(w * h).fill(-1), id = new Uint16Array(w * h), sh = new Int8Array(w * h);
    const solid = (x, y, z, g) => {
      if (!this.in(x, y, z)) return false;
      const t = m[this.at(x, y, z)];
      return t > 0 && !mats[t].hole && (g || !mats[t].glass);
    };
    const glassy = [], holes = [];
    const plot = (X, Y, d, t, s) => {
      const i = Y * w + X;
      if (d >= dep[i]) { dep[i] = d; id[i] = t; sh[i] = s; }
    };
    const emit = (x, y, z, t, put) => {
      const g = mats[t].glass;
      const top = !solid(x, y, z + 1, g), left = !solid(x + bx, y + by, z, g), right = !solid(x + ax, y + ay, z, g);
      if (!top && !left && !right) return;
      const [a, b] = cell(x, y), d = a + b + z;
      const sx = ox + a - b, sy = Math.floor(oy + (a + b) / 2 - z);
      let T = 1, L = 0, R = -1;
      const nn = this.n && this.n.get(this.at(x, y, z));
      if (nn) T = L = R = Math.round(nn[2] * 1.1 - (nn[0] * ax + nn[1] * ay) * 1.1);
      if (left) put(sx - 1, sy + 1, d, t, L);
      if (right) put(sx, sy + 1, d, t, R);
      if (top) { put(sx - 1, sy, d, t, T); put(sx, sy, d, t, T); } else { if (left) put(sx - 1, sy, d, t, L); if (right) put(sx, sy, d, t, R); }
    };
    for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const t = m[this.at(x, y, z)];
      if (!t) continue;
      if (mats[t].glass) glassy.push(x, y, z, t); else if (mats[t].hole) holes.push(x, y, z, t); else emit(x, y, z, t, plot);
    }
    for (let i = 0; i < glassy.length; i += 4) {
      emit(glassy[i], glassy[i + 1], glassy[i + 2], glassy[i + 3], (X, Y, d, t, s) => {
        const j = Y * w + X;
        if (d > dep[j] && !(id[j] && mats[id[j]].person)) { dep[j] = d; id[j] = t; sh[j] = s; }
      });
    }
    const open = [];
    for (let i = 0; i < holes.length; i += 4) {
      emit(holes[i], holes[i + 1], holes[i + 2], holes[i + 3], (X, Y, d, t) => { const j = Y * w + X; if (!id[j]) { id[j] = t; open.push(X, Y); } });
    }
    const px = new Px(w, h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, t = id[i];
      if (!t) continue;
      const M = mats[t];
      let s = sh[i];
      if (!M.flat) {
        // contact line: this pixel lies well behind its neighbour above, left or below
        const d = dep[i];
        if (dep[i - w] - d > 4 || dep[i - 1] - d > 4 || dep[i + w] - d > 5) s -= 1;
      }
      px.set(x, y, M.flat ? (Array.isArray(M.c) ? ramp(M.c[0], M.c[1]) : M.c) : ramp(M.c[0], M.c[1] + s));
    }
    if (outline) px.outline(outline);
    for (let i = 0; i < open.length; i += 2) px.clear(open[i], open[i + 1]);
    for (const [p, q, c] of this.wires || []) {
      const P = [p, q].map(([x, y, z]) => { const [a, b] = dir === 0 ? [x, y] : dir === 1 ? [ny - y, x] : dir === 2 ? [nx - x, ny - y] : [y, nx - x]; return [ox + a - b, oy + 1 + (a + b) / 2 - z, a + b + z]; });
      const n = Math.ceil(Math.max(Math.abs(P[1][0] - P[0][0]), Math.abs(P[1][1] - P[0][1]), 1));
      for (let i = 0; i <= n; i++) {
        const [x, y, d] = P[0].map((v, j) => v + ((P[1][j] - v) * i) / n), X = Math.floor(x), Y = Math.floor(y);
        if (X >= 0 && Y >= 0 && X < w && Y < h && d >= dep[Y * w + X] - 2) px.set(X, Y, c);
      }
    }
    const [A, B] = [[this.ax, this.ay], [ny - this.ay, this.ax], [nx - this.ax, ny - this.ay], [this.ay, nx - this.ax]][dir];
    const s = px.sprite(ox + A - B, oy + 1 + (A + B) / 2 - sink);
    s.shadow = shadow ? this.shadow(cell, rx, ry, A, B) : null;
    return s;
  }
  /** Real cast shadow: every voxel throws a little towards the lower right. */
  shadow(cell, rx, ry, A, B) {
    const e = 5, px = new Px(rx + ry + 2 * e + 4, Math.ceil((rx + ry) / 2) + e + 4);
    const ox = ry + e + 1, oy = 1, c = pack('#1a183855');
    for (let z = 0; z < this.nz; z++) for (let y = 0; y < this.ny; y++) for (let x = 0; x < this.nx; x++) {
      const t = this.m[this.at(x, y, z)];
      if (!t || mats[t].hole) continue;
      const [a, b] = cell(x, y), k = Math.min(z, 12);
      const p = a + Math.round(k * 0.34), q = b + Math.round(k * 0.12);
      const X = ox + p - q, Y = oy + Math.floor((p + q) / 2);
      px.set(X, Y, c); px.set(X - 1, Y, c);
    }
    return px.sprite(ox + A - B, oy + (A + B) / 2);
  }
}

// ---- farm machines -----------------------------------------------------------
const TRACTORS = [
  { body: ['green', 2], dark: ['green', 1], trim: ['yellow', 3], hub: ['yellow', 2], roof: ['white', 4], shirt: ['falu', 3], cap: ['yellow', 2] },
  { body: ['red', 2], dark: ['red', 1], trim: ['white', 4], hub: ['blue', 3], roof: ['blue', 2], shirt: ['blue', 3], cap: ['straw', 3] },
];
function traktor(f, v) {
  const t = TRACTORS[v], m = new Model(21, 12, 21, 10, 6), b = [0, 0, 1, 1][f], turn = f / 4;
  m.box(3, 4, 3, 15, 4, 2, DARK).box(0, 5, 3, 3, 2, 1, STEEL);
  m.wheels(15.5, 2.5, 2.9, 0, 2, { hub: t.hub, rHub: 1.3, lugs: 5, turn });
  m.wheels(5, 4, 4.4, 0, 3, { hub: t.hub, rHub: 2.1, lugs: 8, turn, bolt: ['yellow', 0] });
  // bonnet
  m.box(9, 3, 5 + b, 9, 6, 4, t.body).box(9, 4, 9 + b, 8, 4, 1, t.body);
  m.pair(11, 3, 6 + b, 6, 1, 1, t.dark).pair(10, 3, 8 + b, 8, 1, 1, t.trim);
  m.box(18, 4, 5 + b, 1, 4, 4, DARK).box(18, 4, 7 + b, 1, 4, 1, STEEL).box(18, 4, 3, 2, 4, 2, STEEL);
  m.lamps(18, 3, 7 + b, 1, 2);
  m.box(13, 5, 10 + b, 1, 1, 6, STEEL).set(13, 5, 16 + b, f % 2 ? CHROME : STEEL).mark('exhaust', [13.5, 5.5, 17]);
  // mudguards
  for (let x = 0; x < 11; x++) for (let z = 6; z < 12; z++) {
    const d = Math.hypot(x - 5, z - 4);
    if (d > 4.7 && d <= 5.9) m.pair(x, 0, z + b, 1, 3, 1, t.body);
  }
  m.lamps(1, 1, 7 + b, 1, 1, tail, 'tail');
  // cab
  m.box(2, 3, 5 + b, 8, 6, 4, t.body);
  m.person(4, 4, 7 + b, { shirt: t.shirt, cap: t.cap, w: 4, body: 3, open: true });
  m.glass(2, 2, 9 + b, 8, 8, 7, 8);
  for (const x of [2, 9]) m.pair(x, 2, 9 + b, 1, 1, 7, t.dark);
  m.box(1, 2, 16 + b, 10, 8, 1, t.roof).box(2, 1, 16 + b, 8, 10, 1, t.roof);
  m.box(2, 5, 17 + b, 1, 2, 1, ['orange', 3, 'f']);
  return Object.assign(m, { hitch: 0 });
}

const FRAME = ['blue', 2], FRAME_D = ['blue', 1];
/** The gun cart, placed with its axle at (x, y, z). Used on the ground and lifted on the reel. */
function gunCart(m, x, y, z) {
  m.disc(x, z + 2.5, 2.9, y - 5, 2, (d) => (d < 1.3 ? ['yellow', 2] : TYRE)).disc(x, z + 2.5, 2.9, y + 3, 2, (d) => (d < 1.3 ? ['yellow', 2] : TYRE));
  m.disc(x + 7, z + 1.5, 1.9, y - 1, 2, (d) => (d < 0.8 ? ['yellow', 2] : TYRE));
  m.box(x - 1, y - 3, z + 3, 2, 6, 2, FRAME);
  m.line([x, y - 3, z + 4], [x + 6, y - 1, z + 4], FRAME).line([x, y + 2, z + 4], [x + 6, y, z + 4], FRAME).box(x + 6, y - 1, z + 3, 2, 2, 2, FRAME);
  m.box(x - 5, y - 1, z + 3, 5, 2, 1, STEEL);
  m.box(x, y - 1, z + 5, 2, 2, 5, CHROME).box(x - 1, y - 2, z + 7, 4, 4, 1, ['gold', 1]);
  // barrel, tilted about 25 degrees
  for (let i = -2; i < 13; i++) {
    const zz = z + 9 + Math.round((i + 1) * 0.47);
    m.box(x + i, y - 1, zz, 1, 2, i < 9 ? 2 : 1, i < 1 ? ['gold', 1] : i < 10 ? ['metal', 3] : ['red', 2]);
  }
  m.box(x + 3, y - 1, z + 13, 1, 2, 2, ['gold', 2]);
  return [x + 13, y, z + 16];
}
function kanonvagn() {
  const m = new Model(21, 12, 19, 8, 6);
  m.mark('nozzle', gunCart(m, 7, 6, 0));
  return Object.assign(m, { hitch: 1 });
}

/**
 * The hose reel. On the road ('kanon') the drawbar is the front. Standing on the
 * headland ('vinda') it is turned round, so that `dir` is the way the hose runs out
 * and the reel and its cart share one direction.
 * fill 0 = all hose out in the field, 1 = half, 2 = wound up. spin 0..1 through one spoke.
 */
function reel(fill, spin, cart) {
  const o = cart ? 9 : 0;
  const m = new Model(29 + o, 15, 21, 11 + o, 7.5), cx = 10 + o, cz = 11;
  // frame, axle, legs, drawbar
  m.pair(o + 2, 1, 4, 19, 1, 2, FRAME).box(o + 2, 1, 4, 1, 13, 2, FRAME).box(o + 20, 1, 4, 1, 13, 2, FRAME);
  m.line([o + 21, 3, 4], [o + 27, 7, 4], FRAME).line([o + 21, 11, 4], [o + 27, 7, 4], FRAME).box(o + 26, 7, 3, 3, 1, 1, STEEL);
  m.wheels(cx, 3, 3.4, 0, 1, { hub: ['yellow', 2], rHub: 1.5 }).wheels(cx, 3, 3.4, 1, 1, { hub: TYRE });
  const foot = cart ? 2 : 0;
  m.pair(o + 21, 2, foot, 1, 1, 6 - foot, CHROME).pair(o + 20, 2, foot, 3, 1, 1, STEEL);
  if (!cart) m.pair(1, 2, 0, 1, 1, 5, CHROME).pair(0, 2, 0, 3, 1, 1, STEEL);
  // drum: flanges with spokes, dark hose wound between them
  const rHose = [3, 5, 6.6][fill], n = 6;
  for (let y = 4; y <= 10; y++) m.disc(cx, cz, rHose, y, 1, () => (fill === 0 ? FRAME_D : y % 2 ? ['asphalt', 0] : ['asphalt', 1]));
  const flange = (d, a) => {
    if (d < 1.3) return FRAME_D;
    if (d < 2.4) return ['yellow', 2];
    if (d > 6.9) return ['metal', 3];
    const p = ((a / TAU) * n + 9 - spin) % 1;
    return (p < 0.5 ? p : 1 - p) * (TAU / n) * d < 0.62 ? ['metal', 2] : undefined;
  };
  m.disc(cx, cz, 7.9, 3, 1, flange).disc(cx, cz, 7.9, 11, 1, flange);
  // A-frame carrying the hub, small turbine box with control panel
  m.line([o + 5, 2, 5], [cx, 2, cz], FRAME).line([o + 15, 2, 5], [cx, 2, cz], FRAME);
  m.line([o + 5, 12, 5], [cx, 12, cz], FRAME).line([o + 15, 12, 5], [cx, 12, cz], FRAME);
  m.box(o + 19, 6, 6, 3, 3, 3, ['yellow', 2]);
  m.mark('hose', [o, 7.5, 2]);
  if (cart) m.mark('nozzle', gunCart(m, 4, 7, 5)).box(5, 3, 4, 5, 1, 1, STEEL).box(5, 11, 4, 5, 1, 1, STEEL);
  return Object.assign(m, { tow: 29 + o, hitch: 0 });
}

/** Heap on a trailer: height falls off towards the edges. lump(i, j) -> colour per column. */
function heap(m, x, y, z, w, d, peak, lump) {
  for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) {
    const u = ((i + 0.5) / w) * 2 - 1, v = ((j + 0.5) / d) * 2 - 1;
    const top = Math.round(peak * (1 - u ** 4) * (1 - v * v * 0.9));
    for (let k = 0; k <= top; k++) m.set(x + i, y + j, z + k, lump(i, j, k), [u * u * u * 0.7, v * 0.6, 0.75]);
  }
}
const LOADS = {
  tom: null,
  korn: (m) => heap(m, 4, 1, 8, 16, 10, 5, (i, j) => ['straw', noise2(i, j, 3) > 0.86 ? 3 : 2]),
  morot: (m) => {
    // brick pattern of single carrots, some with the tops still on
    heap(m, 4, 1, 8, 16, 10, 4, (i, j) => {
      const u = i + ((j * 7) % 5), n = noise2(Math.floor(u / 5), j, 5), e = u % 5;
      return e === 0 ? (n > 0.45 ? ['leaf', 3] : ['orange', 1]) : e === 1 && n > 0.75 ? ['leaf', 3] : ['orange', n > 0.5 ? 2 : 3];
    });
  },
  potatis: (m) => lumps(m, 1.6, 3.1, [['soilDry', 3], ['soilDry', 2], ['soilDry', 3], ['straw', 1]], ['soilDry', 0]),
  sallad: (m) => { lumps(m, 2.2, 4.2, [['grass', 4], ['leaf', 4]], ['leaf', 1]); },
  beta: (m) => { lumps(m, 1.7, 3.2, [['cream', 1], ['cream', 0], ['cream', 1], ['thatch', 4]], ['soilDry', 0]); for (const [i, j] of [[7, 3], [12, 6], [16, 3], [9, 8]]) m.box(i, j, 12, 1, 1, 2, ['leaf', 4]); },
};
/** Round things in a heap: r = size, gap = the dark between them. */
function lumps(m, r, step, cols, gap) {
  heap(m, 4, 1, 7, 16, 10, 4, () => gap);
  let n = 0;
  for (let i = 5.5; i < 19.5; i += step) for (let j = 2.5; j < 10; j += step * 0.85) {
    const u = (i - 11.5) / 8, v = (j - 5.5) / 5, jx = noise2(n, 1, 9) - 0.5, jy = noise2(n, 2, 9) - 0.5;
    m.ball(i + jx, j + jy, 9 + 3 * (1 - u * u) * (1 - v * v), r, r, r, cols[n++ % cols.length]);
  }
}
/** Harvest trailer with plank sides. */
function vagn(f, v) {
  const m = new Model(29, 12, 18, 11.5, 6), plank = (i, j, k) => ['wood', k === 2 ? 2 : 3];
  m.box(3, 1, 4, 18, 10, 1, DARK).box(4, 1, 5, 16, 10, 1, ['wood', 2]);
  for (const x of [8, 15]) m.wheels(x, 2.5, 2.9, 0, 2, { hub: ['cream', 1], rHub: 1.3 });
  LOADS[Object.keys(LOADS)[v]]?.(m);
  m.pair(3, 0, 5, 18, 1, 5, plank).box(3, 0, 5, 1, 12, 5, plank).box(20, 0, 5, 1, 12, 5, plank);
  for (const x of [3, 9, 14, 20]) m.pair(x, 0, 5, 1, 1, 5, ['falu', 2]);
  m.box(3, 3, 5, 1, 1, 5, ['falu', 2]).box(3, 8, 5, 1, 1, 5, ['falu', 2]).box(20, 3, 5, 1, 1, 5, ['falu', 2]).box(20, 8, 5, 1, 1, 5, ['falu', 2]);
  m.line([21, 3, 4], [26, 5, 3], ['falu', 2]).line([21, 8, 4], [26, 6, 3], ['falu', 2]).box(26, 5, 3, 3, 2, 1, STEEL);
  m.lamps(2, 1, 5, 1, 1, tail, 'tail');
  return Object.assign(m, { tow: 29 });
}

/** Seed drill: a long hopper across, tubes down to a row of discs. */
function saningsmaskin() {
  const m = new Model(22, 26, 15, 9, 13), R = ['red', 2];
  m.wheels(9, 3, 3.4, 0, 2, { hub: ['yellow', 2], rHub: 1.5, lugs: 6 });
  m.box(5, 3, 4, 2, 20, 1, STEEL).box(9, 2, 3, 1, 22, 1, DARK);
  for (let y = 4; y < 23; y += 3) { m.disc(4, 1.5, 1.9, y, 1, () => ['metal', 3]); m.line([4, y, 2], [8, y, 6], DARK); m.set(1, y, 0, STEEL).line([1, y, 1], [3, y, 4], STEEL); }
  m.box(7, 3, 6, 6, 20, 1, R).box(6, 2, 7, 8, 22, 4, R).box(6, 2, 11, 8, 22, 1, ['yellow', 2]).box(7, 3, 12, 6, 20, 1, ['yellow', 2]);
  m.pair(14, 5, 8, 1, 3, 2, ['white', 4]);
  m.line([14, 5, 4], [19, 12, 3], R).line([14, 20, 4], [19, 13, 3], R).box(19, 12, 3, 3, 2, 1, STEEL).box(12, 4, 4, 2, 18, 1, R);
  return Object.assign(m, { tow: 22 });
}

/** Small combine from the seventies, reel turning in front. */
function troska(f) {
  const m = new Model(32, 24, 24, 13, 12), R = ['red', 2], C = ['cream', 2], turn = f / 4;
  // body with chute at the back, white belt, grain tank with a little barley showing
  m.box(3, 7, 4, 16, 10, 2, DARK).box(3, 6, 6, 16, 12, 7, R).box(1, 7, 7, 2, 10, 5, R).box(0, 8, 5, 1, 8, 5, ['straw', 2]).box(3, 7, 13, 9, 10, 1, R);
  m.pair(3, 6, 8, 15, 1, 2, C).pair(5, 6, 11, 5, 1, 1, DARK).box(4, 8, 14, 7, 8, 2, R).box(5, 9, 15, 5, 6, 1, ['straw', 3]).box(5, 9, 16, 5, 6, 1, null);
  // unloading auger along the far side, exhaust
  m.tube(0, 13, 18, 14, 1.3, ['metal', 3]).box(12, 8, 13, 1, 1, 5, STEEL).mark('exhaust', [12.5, 8.5, 18]);
  // cab
  m.box(14, 7, 13, 6, 10, 1, R).person(15, 10, 11, { shirt: ['blue', 3], cap: ['green', 3], w: 4 });
  m.glass(14, 8, 13, 6, 8, 6, 8); for (const x of [14, 19]) { m.box(x, 8, 13, 1, 1, 6, C).box(x, 15, 13, 1, 1, 6, C); }
  m.box(13, 7, 19, 8, 10, 1, ['white', 4]).box(14, 8, 20, 6, 8, 1, ['white', 4]).box(14, 12, 21, 1, 1, 1, ['orange', 3, 'f']);
  m.lamps(19, 6, 11, 1, 2);
  m.wheels(16, 4, 4.4, 3, 3, { hub: ['yellow', 2], rHub: 2, lugs: 8, turn, bolt: ['yellow', 0] }).wheels(5, 2.5, 2.9, 5, 2, { hub: ['yellow', 2], rHub: 1.3, lugs: 5, turn });
  // elevator and header
  m.line([19, 11, 7], [24, 11, 3], R).line([19, 12, 7], [24, 12, 3], R).box(19, 9, 4, 4, 6, 3, R);
  m.box(23, 0, 1, 2, 24, 4, R).box(25, 0, 0, 5, 24, 1, ['metal', 3]).pair(23, 0, 0, 8, 1, 4, R).pair(30, 0, 0, 2, 1, 2, ['yellow', 2]);
  for (let i = 0; i < 5; i++) {
    const a = ((i + turn) / 5) * TAU, x = 27.5 - Math.cos(a) * 2.9, z = 5 + Math.sin(a) * 2.9;
    m.box(Math.round(x), 1, Math.round(z), 1, 22, 1, ['yellow', 2]);
    for (const y of [1, 22]) m.line([27, y, 5], [x, y, z], ['yellow', 1]);
  }
  return Object.assign(m, { hitch: 0 });
}

/** One boom arm, h voxels high: light rail on top, zigzag stays, blue water pipe underneath. */
function lattice(m, a, b, h) {
  const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
  for (let i = 0; i <= n; i++) {
    const x = Math.round(a[0] + ((b[0] - a[0]) * i) / n), y = Math.round(a[1] + ((b[1] - a[1]) * i) / n);
    for (let k = 0; k <= h; k++) m.set(x, y, a[2] + k, k === h ? ['metal', 4] : k === 0 ? ['blue', 3] : k === 4 - Math.abs((i % 8) - 4) ? ['metal', 3] : ['metal', 0, 'f']);
  }
}
/** Boom cart, arms folded along the sides for the road. */
function ramp_() {
  const m = new Model(34, 14, 20, 13, 7);
  boomCart(m, 13, 7);
  for (const y of [1, 12]) { lattice(m, [1, y, 9], [26, y, 9], 4); m.box(26, y, 9, 1, 1, 5, ['red', 2]).box(1, y, 9, 1, 1, 5, ['red', 2]); for (let x = 4; x < 26; x += 5) m.box(x, y, 7, 1, 1, 2, ['metal', 2]); }
  m.pair(11, 2, 8, 2, 3, 1, FRAME).pair(15, 2, 8, 2, 3, 1, FRAME);
  m.line([16, 5, 4], [30, 6, 3], FRAME).line([16, 8, 4], [30, 7, 3], FRAME).box(30, 6, 3, 4, 2, 1, STEEL);
  return Object.assign(m, { tow: 34, hitch: 8 });
}
function boomCart(m, x, y) {
  for (const s of [-6, 4]) m.disc(x, 2.5, 2.9, y + s, 2, (d) => (d < 1.3 ? ['yellow', 2] : TYRE));
  m.box(x - 4, y - 3, 4, 8, 6, 2, FRAME).box(x - 1, y - 1, 6, 2, 2, 10, FRAME).box(x - 2, y - 2, 6, 4, 4, 2, FRAME).box(x - 1, y - 1, 16, 2, 2, 1, ['yellow', 2]).box(x - 5, y - 1, 4, 1, 2, 1, STEEL);
}
/** Boom cart at work: four tiles wide across the way it is pulled. */
function rampvagn() {
  const m = new Model(16, 66, 19, 8, 33);
  boomCart(m, 8, 33);
  for (const [a, b] of [[31, 1], [34, 64]]) lattice(m, [8, a, 9], [8, b, 9], 4);
  m.box(7, 30, 9, 2, 6, 5, FRAME).pair(8, 1, 9, 1, 2, 5, ['red', 2]);
  for (const y of [12]) { m.wire([8.5, 33, 18], [8.5, y - 1, 14]).wire([8.5, 33, 18], [8.5, 67 - y, 14]); }
  for (let y = 3; y < 64; y += 6) {
    m.box(8, y, 6, 1, 1, 3, ['metal', 2]).box(8, y, 5, 1, 1, 1, ['blue', 4]);
    m.mark('nozzle', [8.5, y + 0.5, 5]);
  }
  return Object.assign(m, { hitch: 3 });
}

// ---- cars ----------------------------------------------------------------------
/**
 * Ordinary car. Boxy (volvo) or rounder. Rear at x = 1, front at x = len.
 * cab = [x0, x1] of the glasshouse at the belt line, rake = how much the screens lean.
 */
function car(m, { L = 17, body, roof = body, cab = [2, 11], rake = [0, 2], bump = DARK, hub = CHROME, turn = 0, people = [], belt = 6, hood = 6, tailH = belt, stripe = null, lugs = 0 }) {
  const ny = m.ny, D = [body[0], body[1] - 1];
  m.box(1, 1, 1, L, ny - 2, 1, DARK);
  m.box(1, 0, 2, L, ny, belt - 2, body);
  for (const x of [1, L]) m.pair(x, 0, 2, 1, 1, belt - 2, null);           // rounded corners
  m.box(cab[1], 1, belt, L - cab[1], ny - 2, hood - belt, body);
  if (cab[0] > 2) m.box(1, 1, belt, cab[0] - 1, ny - 2, tailH - belt, body);
  // wheel arches
  for (const x of [4, L - 3]) {
    m.pair(x - 2, 0, 1, 5, 1, 4, DARK);
    m.disc(x, 2, 2.4, 0, 1, (d, a) => (d < 1.2 ? hub : d < 1.5 ? STEEL : lugs && ((a / TAU) * 4 + 9 - turn) % 1 < 0.4 ? RUBBER : TYRE));
    m.disc(x, 2, 2.4, ny - 1, 1, (d, a) => (d < 1.2 ? hub : d < 1.5 ? STEEL : lugs && ((a / TAU) * 4 + 9 - turn) % 1 < 0.4 ? RUBBER : TYRE));
  }
  if (stripe) m.pair(1, 0, 4, L, 1, 1, null).pair(2, 0, 4, L - 2, 1, 1, stripe);
  // glasshouse, 4 high, then the roof
  for (const [x, y, o] of people) m.person(x, y, belt - 2, { w: 3, body: 2, ...o });
  for (let k = 0; k < 4; k++) {
    const x0 = cab[0] + Math.round((rake[0] * k) / 3), x1 = cab[1] - Math.round((rake[1] * k) / 3);
    m.glass(x0, 1, belt + k, x1 - x0, ny - 2, 1);
    if (rake[1]) m.bend(x1 - 1, 2, belt + k, 1, ny - 4, 1, [0.6, 0, 0.6]);
    if (rake[0]) m.bend(x0, 2, belt + k, 1, ny - 4, 1, [-0.6, 0, 0.6]);
    m.pair(x0, 1, belt + k, 1, 1, 1, D).pair(x1 - 1, 1, belt + k, 1, 1, 1, D);
    m.pair(Math.round((cab[0] + cab[1]) / 2) - 1, 1, belt + k, 1, 1, 1, D);
  }
  const r0 = cab[0] + rake[0], r1 = cab[1] - rake[1];
  m.box(r0, 1, belt + 4, r1 - r0, ny - 2, 1, roof);
  m.mark('wiper', [cab[1] + 0.5, ny / 2 - 2, belt + 1]);
  // bumpers, grille, lamps
  m.box(0, 1, 2, 1, ny - 2, 1, bump).box(L + 1, 1, 2, 1, ny - 2, 1, bump);
  m.box(L, 3, 3, 1, ny - 6, belt - 3, DARK).box(L, 3, belt - 2, 1, ny - 6, 1, CHROME);
  m.lamps(L, 1, belt - 3, 2, 2).lamps(1, 1, belt - 3, 1, 2, tail, 'tail');
  return m;
}
const who = (x, y, shirt, hair, more) => [x, y, { shirt, hair, ...more }];
const HAIR = [['wood', 1], ['straw', 3], ['orange', 1], ['white', 3], ['wood', 3]];
// left-hand drive: the driver sits at y = 2, the passenger at y = 5
const VOLVO = [['red', 2], ['blue', 3], ['white', 4], ['green', 1]];
function volvo(f, v) {
  const m = new Model(19, 10, 15, 9.5, 5), W = ['metal', 1];
  car(m, { body: VOLVO[v], cab: [1, 12], rake: [0, 2], turn: f / 2, lugs: 1, stripe: v === 2 ? ['metal', 2] : null,
    people: [who(7, 2, W, HAIR[v]), ...(v !== 1 ? [who(7, 5, W, HAIR[(v + 1) % 5])] : []), ...(v === 3 ? [who(3, 2, W, HAIR[1]), who(3, 5, W, HAIR[2])] : [])] });
  if (v === 3) m.pair(3, 1, 11, 6, 1, 1, DARK).box(2, 2, 12, 9, 6, 2, ['metal', 3]).box(3, 3, 14, 7, 4, 1, ['metal', 3]);
  return m;
}

/** Hatchback with a tow bar, for the caravans and the small trailers. */
const TOWCAR = [['orange', 2], ['water', 3], ['cream', 0]];
function husvagnsbil(f, v) {
  const m = new Model(19, 10, 13, 10, 5), W = ['metal', 1];
  car(m, { body: TOWCAR[v], cab: [2, 12], rake: [2, 3], turn: f / 2, lugs: 1, tailH: 6,
    people: [who(7, 2, W, HAIR[(v + 3) % 5]), who(7, 5, W, HAIR[v])] });
  m.box(0, 4, 2, 1, 2, 1, CHROME);
  return Object.assign(m, { hitch: 0 });
}
const STRIPE = [['orange', 2], ['water', 2], ['falu', 3]];
function husvagn(f, v) {
  const m = new Model(28, 12, 17, 11, 6), C = ['cream', 2], S = STRIPE[v];
  m.box(2, 0, 3, 18, 12, 10, C);
  // egg shape: shave the ends
  for (const [z, a, b] of [[3, 1, 1], [11, 0, 1], [12, 1, 2]]) m.box(2, 0, z, a, 12, 1, null).box(20 - b, 0, z, b, 12, 1, null);
  m.box(4, 1, 13, 13, 10, 1, C).box(9, 4, 14, 4, 4, 1, ['white', 3]).bend(17, 0, 11, 3, 12, 2, [0.45, 0, 0.55]).bend(2, 0, 11, 3, 12, 2, [-0.3, 0, 0.7]);
  m.pair(2, 0, 5, 18, 1, 2, S);
  m.wheels(10, 2, 2.4, 0, 1, { hub: CHROME, rHub: 1.1 }).pair(7, 0, 5, 7, 1, 1, S);
  m.pair(7, 1, 0, 7, 1, 4, DARK);
  // windows with curtains, the door on the kerb side, front pane
  const pane = (i, j, k) => (i === 0 || i === 4 ? ['pink', 3] : glass(i, k, 7));
  m.box(4, 0, 7, 5, 1, 4, pane).box(12, 0, 7, 5, 1, 4, pane).box(5, 11, 7, 5, 1, 4, pane);
  m.box(13, 11, 4, 4, 1, 7, ['white', 3]).box(14, 11, 8, 2, 1, 2, glass(5, 0));
  m.box(19, 2, 8, 1, 8, 3, (i, j, k) => glass(j, k)).box(2, 3, 8, 1, 6, 3, (i, j, k) => glass(j, k));
  m.lamps(2, 1, 4, 1, 1, tail, 'tail');
  // drawbar, gas bottles, jockey wheel
  m.box(20, 3, 3, 3, 6, 1, STEEL).box(20, 4, 4, 2, 4, 3, ['white', 3]).box(23, 5, 3, 5, 2, 1, STEEL).box(24, 5, 0, 1, 1, 3, DARK);
  return Object.assign(m, { tow: 28 });
}

/** EPA tractor: an old estate cut off behind the front seats, with a flatbed, extra lights and the orange triangle. */
const EPA = [['purple', 2], ['water', 3], ['orange', 2]];
function epa(f, v) {
  const m = new Model(20, 10, 18, 10, 5), body = EPA[v], b = f;
  car(m, { body, L: 18, cab: [6, 12], rake: [0, 1], turn: f / 2, lugs: 1, bump: CHROME, hub: v === 1 ? ['white', 4] : CHROME,
    people: [who(7, 2, ['red', 2], HAIR[1], { cap: v === 0 ? ['red', 2] : ['metal', 1] }), who(7, 5, ['metal', 1], HAIR[(v + 2) % 5])] });
  // the bed: planks with low sides
  m.box(1, 0, 6, 5, 10, 6, null).box(1, 1, 5, 5, 8, 1, ['wood', 3]).pair(1, 0, 5, 5, 1, 2, body).box(1, 0, 5, 1, 10, 2, body);
  m.box(4, 2, 6, 2, 6, 4 + b, ['metal', 1]).box(3, 3, 7, 1, 1, 1, ['metal', 3]).box(3, 6, 7, 1, 1, 1, ['metal', 3]);     // the bass box jumps
  // slow vehicle triangle
  m.box(0, 1, 3, 1, 8, 7, (i, j, k) => ({ r: ['red', 3, 'f'], o: ['orange', 3, 'f'], '.': ['white', 4, 'f'] })[['........', 'rrrrrrrr', '.roooor.', '.roooor.', '..roor..', '..rrrr..', '...rr...'][k][j]]).box(1, 1, 7, 1, 8, 3, (i, j, k) => (k < 2 || (j > 1 && j < 6) ? DARK : undefined));
  // roof lights, whip aerial with a fox tail
  m.box(10, 2, 11, 1, 6, 1, DARK); for (const y of [2, 4, 5, 7]) m.set(11, y, 11, lamp);
  m.wire([2, 9, 7], [1, 9, 15]).box(0, 8, 14 + b, 1, 2, 2, ['orange', 2]).box(0, 8, 13 + b, 1, 2, 1, ['white', 4]);
  return m;
}

function veteranbil(f, v) {
  const m = new Model(20, 10, 18, 9.5, 5), body = [['falu', 2], ['green', 2]][v], fen = [['falu', 0], ['metal', 0]][v], b = f;
  m.box(3, 2, 2, 14, 6, 2, DARK).pair(4, 0, 2, 11, 2, 1, fen);
  for (const x of [4, 15]) {
    m.wheels(x, 2.5, 2.9, 0, 1, { hub: ['cream', 1], rHub: 1.9, bolt: fen });
    for (let i = -4; i <= 4; i++) { const h = Math.round(Math.sqrt(Math.max(0, 16 - i * i)) * 0.95); if (h > 1) m.pair(x + i, 0, 2 + h, 1, 2, 1, fen); }
  }
  // tub, bonnet with louvres, upright radiator
  m.box(2, 2, 4 + b, 9, 6, 4, body).box(3, 3, 6 + b, 7, 4, 2, ['wood', 2]).box(11, 2, 4 + b, 6, 6, 3, body).box(11, 3, 7 + b, 6, 4, 1, body);
  m.box(17, 3, 3 + b, 1, 4, 5, ['gold', 2]).box(17, 4, 4 + b, 1, 2, 3, DARK);
  m.lamps(17, 1, 5 + b, 2, 2).pair(16, 1, 5 + b, 1, 2, 2, ['gold', 1]);
  m.box(18, 1, 2, 1, 8, 1, CHROME);
  m.box(1, 3, 3 + b, 1, 4, 4, TYRE).box(1, 4, 4 + b, 1, 2, 2, ['cream', 1]);
  if (v === 0) {
    // open for Sunday: straw hat and headscarf, hood folded at the back
    m.person(5, 2, 6 + b, { shirt: ['mud', 2], cap: ['straw', 3], open: true }).person(5, 5, 6 + b, { shirt: ['blue', 3], hair: ['pink', 2], open: true });
    m.box(1, 2, 8 + b, 2, 6, 2, ['wood', 1]);
    m.box(10, 2, 8 + b, 1, 6, 3, (i, j, k) => (k === 2 ? ['gold', 2] : ['blue', 3, 'g']));
  } else {
    m.person(6, 2, 6 + b, { body: 2 }).person(6, 5, 6 + b, { body: 2, hair: HAIR[3] });
    m.glass(3, 2, 8 + b, 8, 6, 4); for (const x of [3, 7, 10]) m.pair(x, 2, 8 + b, 1, 1, 4, body);
    m.box(2, 1, 12 + b, 10, 8, 1, ['metal', 1]);
  }
  return m;
}

/** Small box van of the village post. */
function brevbil(f) {
  const m = new Model(17, 10, 15, 8.5, 5), Y = ['yellow', 2], B = ['blue', 1];
  car(m, { L: 15, body: Y, cab: [1, 12], rake: [0, 2], hood: 6, turn: f / 2, lugs: 1, people: [who(8, 2, B, HAIR[0], { cap: B }) ] });
  m.box(1, 1, 6, 7, 8, 6, Y).box(1, 1, 12, 9, 8, 1, Y).pair(1, 0, 4, 15, 1, 1, null).pair(1, 0, 4, 15, 1, 1, B);
  // a letter on each side, two small panes in the back doors
  const letter = (u, k) => (['######', '##bb##', '#b##b#', 'b####b'][k][u] === '#' ? ['white', 4] : B);
  m.pair(2, 1, 7, 6, 1, 4, (i, j, k) => letter(i, k));
  m.box(1, 2, 8, 1, 6, 3, (i, j, k) => (j === 2 || j === 3 ? Y : glass(j, k)));
  return m;
}

function mjolkbil(f) {
  const m = new Model(35, 12, 20, 17.5, 6), B = ['blue', 2], W = ['white', 4], turn = f / 2;
  m.box(1, 2, 2, 31, 8, 2, DARK);
  for (const x of [5, 10, 28]) m.wheels(x, 2.5, 2.9, 0, 2, { hub: CHROME, rHub: 1.3, lugs: 5, turn });
  // tank: white, blue belly, a few cow spots so nobody can miss what is in it
  const spot = (i, a) => { const u = i - 11, w = a * 4; return Math.hypot((u + 6) / 2.6, (w - 5) / 1.8) < 1 || Math.hypot((u - 3) / 3.2, (w - 7.4) / 2) < 1 || Math.hypot((u - 6) / 1.7, (w - 3.2) / 1.1) < 1 || Math.hypot((u + 2) / 1.8, (w - 9.6) / 1.2) < 1 || Math.hypot((u + 7) / 2, (w - 9) / 1.3) < 1; };
  m.tube(1, 22, 5.5, 9.5, 5.9, (i, a) => (i === 0 || i === 21 ? ['white', 3] : Math.sin(a) < -0.35 ? B : spot(i, a) ? ['metal', 0] : W));
  m.box(8, 5, 15, 3, 2, 2, CHROME).box(15, 5, 15, 3, 2, 2, CHROME).box(1, 4, 15, 20, 1, 1, ['white', 3]).box(1, 7, 15, 20, 1, 1, ['white', 3]);
  m.box(0, 4, 5, 1, 1, 10, CHROME).box(0, 7, 5, 1, 1, 10, CHROME); for (const z of [6, 8, 10, 12, 14]) m.box(0, 5, z, 1, 2, 1, STEEL);
  m.lamps(0, 1, 3, 1, 2, tail, 'tail');
  // cab
  m.box(24, 0, 4, 9, 12, 5, B).box(24, 0, 2, 2, 12, 2, B).box(31, 0, 2, 2, 12, 2, B).box(24, 1, 9, 8, 10, 6, B).box(25, 1, 15, 6, 10, 1, W).box(24, 0, 7, 9, 12, 1, W);
  m.box(25, 2, 9, 6, 8, 5, null).box(24, 1, 14, 8, 10, 1, W);
  m.person(27, 2, 7, { shirt: ['white', 3], cap: W });
  m.pair(26, 1, 9, 5, 1, 4, (i, j, k) => glass(i, k)).box(31, 2, 9, 1, 8, 4, (i, j, k) => glass(j, k));
  m.box(33, 3, 4, 1, 6, 3, STEEL).box(33, 1, 2, 1, 10, 1, CHROME).lamps(32, 1, 4, 2, 2).mark('wiper', [32, 4, 9]);
  return m;
}

function buss(f) {
  const m = new Model(36, 12, 20, 18, 6), Y = ['yellow', 2], turn = f / 2;
  m.box(1, 1, 1, 33, 10, 2, DARK).box(1, 0, 2, 33, 12, 6, Y).box(1, 0, 8, 33, 12, 5, null).box(1, 0, 13, 33, 12, 2, Y).box(2, 1, 15, 31, 10, 1, ['yellow', 3]);
  for (const x of [1, 33]) m.pair(x, 0, 1, 1, 1, 14, null);
  for (const x of [8, 26]) { m.pair(x - 3, 0, 1, 7, 1, 5, DARK); m.wheels(x, 2.5, 2.9, 0, 2, { hub: CHROME, rHub: 1.3, lugs: 5, turn }); }
  const H = [[4, 7, 4], [9, 7, 1], [9, 2, 0], [14, 2, 3], [15, 7, 2], [20, 7, 0], [21, 2, 1]];
  for (const [x, y, h] of H) m.person(x, y, 7, { body: 2, hair: HAIR[h] });
  m.person(29, 2, 7, { body: 2, hair: HAIR[3], shirt: ['blue', 2] });
  m.glass(1, 0, 8, 33, 12, 5, 11); for (const x of [1, 33]) m.pair(x, 0, 8, 1, 1, 5, null);
  for (const x of [2, 8, 14, 20, 26, 32]) m.pair(x, 0, 8, 1, 1, 5, Y);
  m.pair(2, 0, 4, 31, 1, 1, null).pair(2, 0, 4, 31, 1, 1, ['orange', 1]).pair(5, 0, 4, 7, 1, 1, DARK).pair(23, 0, 4, 7, 1, 1, DARK);
  // doors on the kerb side
  for (const x of [15, 30]) m.box(x, 11, 2, 2, 1, 10, (i, j, k) => (k < 1 ? DARK : glass(i, k, 11)));
  m.box(17, 11, 2, 1, 1, 10, DARK).box(1, 3, 8, 1, 6, 4, (i, j, k) => glass(j, k));
  // destination sign, air conditioning, lamps, mirrors
  m.box(33, 1, 13, 1, 10, 2, DARK).box(33, 3, 13, 1, 6, 1, (i, j) => (j % 3 === 2 ? DARK : ['orange', 3, 'f']));
  m.box(6, 3, 16, 9, 6, 1, ['white', 3]).box(33, 3, 4, 1, 6, 1, DARK).box(34, 1, 2, 1, 10, 1, DARK);
  m.lamps(33, 1, 4, 2, 2).lamps(1, 1, 5, 1, 2, tail, 'tail').mark('wiper', [34, 4, 8]);
  return m;
}

/** Small trailer behind a car. */
function slapvagn(f, v) {
  const m = new Model(21, 10, 15, 8, 5);
  m.box(2, 1, 3, 12, 8, 1, ['wood', 3]).pair(2, 1, 4, 12, 1, 2, ['metal', 3]).box(2, 1, 4, 1, 8, 2, ['metal', 3]).box(13, 1, 4, 1, 8, 2, ['metal', 3]);
  m.wheels(8, 2, 2.4, 0, 1, { hub: CHROME, rHub: 1.1 }).pair(5, 0, 5, 7, 1, 1, ['metal', 2]);
  m.line([14, 2, 3], [18, 4, 3], STEEL).line([14, 7, 3], [18, 5, 3], STEEL).box(18, 4, 3, 3, 2, 1, STEEL).lamps(1, 1, 3, 1, 2, tail, 'tail');
  if (v === 0) m.ball(7.5, 4.5, 5, 6.2, 4.2, 4, ['leaf', 2]).pair(3, 1, 6, 10, 1, 1, ['leaf', 2]);
  if (v === 1) {                                         // moving house: an armchair, a rolled rug and a lamp
    m.box(3, 2, 4, 5, 6, 3, ['pink', 2]).box(3, 2, 7, 2, 6, 4, ['pink', 2]).pair(5, 2, 7, 3, 1, 1, ['pink', 2]);
    m.tube(9, 4, 4, 6, 1.8, ['straw', 2]).box(11, 6, 5, 1, 1, 6, ['gold', 1]).box(10, 5, 11, 3, 3, 2, ['yellow', 3]);
  }
  return Object.assign(m, { tow: 21 });
}

// ---- two wheels ------------------------------------------------------------------
/** Bicycle in the plane y = 3 with wheels at x = 3 and 11. Shared by the cyclist and the find in the pond. */
function bike(m, y, c, tyre, z = 0) {
  for (const x of [3, 11]) m.disc(x, z + 3, 3.3, y, 1, (d) => (d > 2.3 ? tyre : HOLE));
  m.line([3, y, z + 3], [6, y, z + 3], c).line([6, y, z + 3], [5, y, z + 7], c).line([3, y, z + 3], [5, y, z + 6], c);
  m.line([5, y, z + 6], [9, y, z + 6], c).line([6, y, z + 3], [9, y, z + 6], c).line([11, y, z + 3], [9, y, z + 8], c);
  return m;
}
const CYCLISTS = [
  { frame: ['red', 2], shirt: ['pink', 2], legs: ['blue', 1], hair: ['wood', 3], cap: ['straw', 3], basket: true },
  { frame: ['yellow', 3], shirt: ['blue', 2], legs: ['metal', 0], hair: ['wood', 0], helmet: ['yellow', 3] },
  { frame: ['green', 2], shirt: ['orange', 2], legs: ['mud', 2], hair: ['orange', 1], helmet: ['white', 4] },
];
/** Rider from the hips up, leaning forward, 3 wide, hands on (hx, hz). */
function rider(m, x, y, z, r, hx, hz) {
  m.box(x, y, z, 3, 3, 2, r.shirt).box(x + 1, y, z + 2, 3, 3, 3, r.shirt);
  m.line([x + 3, y, z + 3], [hx, y, hz], r.shirt).line([x + 3, y + 2, z + 3], [hx, y + 2, hz], r.shirt).set(hx, y, hz, ['skin', 3]).set(hx, y + 2, hz, ['skin', 3]);
  m.person(x + 1, y, z + 5, { body: 0, hair: r.hair, cap: r.cap, helmet: r.helmet, open: true });
}
function cyklist(f, v) {
  const m = new Model(16, 7, 22, 7.5, 3.5), r = CYCLISTS[v], y = 3;
  bike(m, y, r.frame, TYRE);
  m.box(4, y, 7, 3, 1, 1, ['wood', 1]).box(9, y - 1, 8, 1, 3, 1, CHROME);
  if (r.basket) m.box(11, y - 1, 6, 3, 3, 3, ['straw', 1]).box(11, y - 1, 9, 3, 3, 1, (i, j) => ((i + j) % 2 ? ['white', 4] : ['leaf', 3]));
  // legs: hip, knee, pedal
  for (const [s, yy] of [[0, y - 1], [0.5, y + 1]]) {
    const a = -((f / 4) + s) * TAU, px = 6 + Math.cos(a) * 1.7, pz = 2.6 + Math.sin(a) * 1.7;
    const kx = 7.4 + Math.cos(a) * 0.9, kz = 6 + Math.sin(a) * 0.9;
    m.line([5, yy, 8], [kx, yy, kz], r.legs).line([kx, yy, kz], [px, yy, pz], r.legs).set(px + 1, yy, pz, ['metal', 0]).set(px, yy, pz, ['metal', 0]);
  }
  rider(m, 4, y - 1, 8, r, 9, 9);
  m.mark('light', [12, y, 7]);
  return m;
}
function moped(f, v) {
  const m = new Model(18, 9, 21, 8, 4.5), y = 4, body = [['blue', 3], ['red', 2]][v], b = f;
  const wheel = (x, yy) => m.disc(x, 2, 2.4, yy, 1, (d) => (d < 1 ? CHROME : TYRE));
  wheel(3, y);
  if (v === 0) {
    wheel(12, y);
    m.box(2, y - 1, 5 + b, 6, 3, 2, body).box(5, y, 3, 5, 1, 1, DARK).box(4, y - 1, 2, 3, 3, 2, STEEL).line([12, y, 3], [10, y, 10], CHROME).box(10, y - 1, 4 + b, 1, 3, 4, body);
    m.box(3, y - 1, 7 + b, 5, 3, 1, ['wood', 1]).box(10, y - 2, 10, 1, 5, 1, CHROME).set(12, y, 8, lamp).set(1, y, 6, tail);
    m.box(5, y - 1, 8 + b, 4, 1, 1, ['mud', 2]).box(5, y + 1, 8 + b, 4, 1, 1, ['mud', 2]).box(8, y - 1, 4, 1, 1, 4, ['mud', 2]).box(8, y + 1, 4, 1, 1, 4, ['mud', 2]).box(8, y - 1, 3, 2, 1, 1, TYRE).box(8, y + 1, 3, 2, 1, 1, TYRE);
    rider(m, 4, y - 1, 8 + b, { shirt: ['falu', 3], hair: ['wood', 2], helmet: ['white', 4] }, 10, 10);
    m.mark('light', [13, y + 0.5, 8]);
  } else {
    // platform moped: two wheels and a wooden box in front, a dog in the box
    wheel(13, 1); wheel(13, 7);
    m.box(9, 1, 4, 8, 7, 1, ['wood', 3]).box(9, 1, 5, 8, 7, 3, (i, j) => (i === 0 || i === 7 || j === 0 || j === 6 ? ['wood', 3] : undefined));
    m.box(3, y, 3, 7, 1, 2, body).box(2, y - 1, 5, 4, 3, 2, body).box(3, y - 1, 7, 4, 3, 1, ['wood', 1]).box(8, y - 2, 9, 1, 5, 1, CHROME);
    m.box(5, y - 1, 8, 3, 1, 1, ['blue', 1]).box(5, y + 1, 8, 3, 1, 1, ['blue', 1]).box(7, y - 1, 4, 1, 1, 4, ['blue', 1]).box(7, y + 1, 4, 1, 1, 4, ['blue', 1]);
    rider(m, 3, y - 1, 8, { shirt: ['green', 2], hair: ['white', 3], cap: ['mud', 2] }, 8, 9);
    m.box(12, 3, 5, 3, 3, 4 + b, ['white', 4]).box(12, 3, 9 + b, 3, 3, 2, ['white', 4]).box(15, 4, 9 + b, 1, 1, 1, ['metal', 0, 'f']).pair(12, 3, 10 + b, 1, 1, 2, ['wood', 2]);
    m.set(14, 3, 10 + b, ['metal', 0, 'f']).set(14, 5, 10 + b, ['metal', 0, 'f']).lamps(17, 1, 5).mark('dog', [13, 4, 12]);
  }
  return m;
}

// ---- on and in the water ------------------------------------------------------------
/** Rowing boat. The four students: two in the stern, one at the oars (facing aft), one in the bow. */
function eka(f, v) {
  const m = new Model(38, 28, 18, 17, 14), cy = 14;
  const half = (x) => (x < 16 ? 6 - ((16 - x) / 16) ** 2 * 1.8 : 6 * Math.sqrt(Math.max(0, 1 - ((x - 16) / 19) ** 2.6)));
  for (let x = 2; x < 36; x++) {
    const h = half(x), up = x > 25 ? Math.round((x - 25) / 4) : 0;
    for (let y = 0; y < 28; y++) {
      const d = Math.abs(y + 0.5 - cy);
      if (d > h) continue;
      if (d > h - 1.1 || x === 2 || half(x + 1) < d) for (let z = 0; z < 4 + up; z++) m.set(x, y, z, z === 3 + up ? ['wood', 4] : z === 2 + up ? ['white', 4] : ['limna', 3]);
      else m.box(x, y, 0, 1, 1, d > h - 2.1 || half(x + 2) < d ? 3 : 1, ['wood', 2]);
    }
  }
  for (const x of [5, 15, 25]) for (let y = 0; y < 28; y++) if (Math.abs(y + 0.5 - cy) < half(x) - 1) m.box(x, y, 2, 3, 1, 1, ['wood', 3]);
  const reach = [5, 0, -5, 0][f], lift = [0, 0, 0, 5][f], wood = PAL.wood[5];
  if (!v) {
    const lean = [-1, 0, 1, 0][f];
    const crew = [[5, 10, 1, ['wood', 0]], [5, 15, 1, ['straw', 3]], [15 + lean, 12, -1, ['orange', 1]], [25, 12, 1, ['wood', 2]]];
    crew.forEach(([x, y, face, hair], i) => m.person(x, y, 3, { shirt: i === 2 ? ['yellow', 2] : ['orange', 2], hair, face, w: 3, body: 5, open: true }));
  }
  for (const s of [-1, 1]) {
    const lock = [15, cy + s * 6.5, 5];
    if (v) { m.wire([8, cy + s * 2, 4], [28, cy + s * 2.5, 4], wood); continue; }
    const tip = [15 + reach * 1.3, cy + s * 13, lift];
    m.wire([14 + reach * -0.3, cy + s * 1.5, 8], lock, wood).wire(lock, tip, wood);
    m.line([tip[0] - reach * 0.2, tip[1] - s * 2, lift + 1], [tip[0], tip[1] - s, lift], ['white', 4]);
  }
  return m;
}

/** Ripple ring on the water around something floating. phase 0..1, drawn before the thing itself. */
function ripple(px, cx, cy, rx, ry, c, gap = 0) {
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * TAU;
    if (gap && Math.sin(a * 3 + gap) > 0.55) continue;
    px.set(Math.floor(cx + Math.cos(a) * rx), Math.floor(cy + Math.sin(a) * ry), c);
  }
}
/**
 * The Limna buoy: a plain matte teal shell, a gold ring where the short mast
 * meets the body, a small solar panel and a thin aerial. Four bobbing frames;
 * variant 1 has the little lamp at the top lit.
 */
const BOJ_TOP = [
  '....ooooooooo...',
  '...oabbabbabo...',
  '..oabbabbabbo...',
  '..oaaaaaaaaao...',
  '.oabbabbabbo....',
  '.osssssssssoo...',
  '.ooooooooooto...',
  '......o4321o....',
  '......o4321o....',
  '.....og4321go...',
  '....ogGGGGGdo...',
  '....oogGGGdoo...',
];
function boj(f, v) {
  const lit = v === 1, k = f, dy = [0, 1, 1, 0][k], sway = [0, 0, 1, 1][k];
  const W = 36, H = 48, px = new Px(W, H), body = new Px(W, H), cx = 18, wl = 38, L = PAL.limna, G = PAL.gold;
  // shell: a rounded dome, matte, lit from the upper left
  const R = 10.5, S = 9.5, my = 33 + dy;
  body.ellipse(cx, my, R, S, (x, y) => {
    const t = -x * 0.5 - y * 0.6 + Math.sqrt(Math.max(0, 1 - x * x - y * y)) * 0.45;
    return t > 0.86 ? L[4] : t > 0.42 ? L[3] : t > -0.08 ? L[2] : L[1];
  });
  // the water closes around it: cut along the front half of the waterline ellipse
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = (x + 0.5 - cx) / R;
    if (y >= wl + Math.sqrt(Math.max(0, 1 - u * u)) * 3.4 - 1) body.clear(x, y);
  }
  body.outline(PAL.ink);
  body.text(cx - 9 + sway, my - 20, BOJ_TOP, { o: PAL.ink, a: PAL.blue[3], b: PAL.blue[1], s: PAL.metal[4], t: PAL.metal[2], 4: L[4], 3: L[3], 2: L[2], 1: L[1], g: G[3], G: G[2], d: G[1] });
  const wide = [0, 1, 2, 1][k];
  ripple(px, cx, wl - 0.5, 14.5 + wide, 5.4 + wide * 0.4, PAL.water[4], 1 + k * 0.3);
  ripple(px, cx, wl - 0.5, 11.6, 4.1, PAL.water[5]);
  px.blit(body, 0, 0);
  // aerial and lamp
  const ax = cx + 4 + sway, ay = my - 20;
  px.line(ax, ay + 1, ax + sway, ay - 7, PAL.ink);
  const lx = ax + sway, ly = ay - 9;
  px.rect(lx - 1, ly - 1, 3, 3, PAL.ink).set(lx, ly, lit ? PAL.yellow[4] : G[1]);
  if (lit) px.rect(lx - 1, ly - 1, 3, 3, PAL.yellow[3]).set(lx, ly, PAL.white[5]).set(lx - 2, ly, PAL.yellow[2]).set(lx + 2, ly, PAL.yellow[2]).set(lx, ly - 2, PAL.yellow[2]);
  return px.sprite(cx, wl);
}

/** Pond aerator: a small float with a fountain that opens like an umbrella. */
function luftare(f) {
  const w = 56, h = 50, px = new Px(w, h), cx = 28, wl = 38, W = PAL.water, p = f / 4;
  ripple(px, cx, wl, 19 + p * 5, 8 + p * 2, W[4], 1 + p);
  ripple(px, cx, wl, 15 + p * 3, 6 + p * 1.2, W[5], 2.6 + p);
  const jets = 11, jet = (a, back) => {
    for (let t = 0.04; t < 1; t += 0.012) {
      if ((t * 5 - p + Math.sin(a * 7) + 9) % 1 > 0.7) continue;
      const rr = 17 * t, z = 7 * (1 - t) + 62 * t * (1 - t) * (1 - t * 0.25);
      px.set(Math.floor(cx + Math.cos(a) * rr), Math.floor(wl + Math.sin(a) * rr * 0.42 - z), back ? W[3] : t < 0.35 ? PAL.white[5] : Math.cos(a) < 0.3 ? W[5] : W[4]);
    }
  };
  const angles = Array.from({ length: jets }, (_, i) => (i / jets) * TAU + 0.25);
  angles.filter((a) => Math.sin(a) < -0.15).forEach((a) => jet(a, true));
  const fl = new Px(w, h);
  fl.ellipse(cx, wl, 7.5, 3.6, (x, y) => PAL.metal[x + y < -0.5 ? 4 : x + y < 0.5 ? 3 : 2]).ellipse(cx, wl - 1, 4, 1.8, PAL.limna[3]).rect(cx - 1, wl - 7, 2, 6, (i) => PAL.metal[i ? 1 : 3]);
  px.blit(fl.outline(), 0, 0);
  angles.filter((a) => Math.sin(a) >= -0.15).forEach((a) => jet(a, false));
  // little crowns where the drops land
  angles.forEach((a, j) => {
    if ((j + f) % 4 > 1) return;
    const x = Math.floor(cx + Math.cos(a) * 17), y = Math.floor(wl + Math.sin(a) * 7.2);
    if ((j + f) % 4 === 0) px.set(x, y - 1, PAL.white[5]).set(x - 1, y, W[5]).set(x + 1, y, W[5]); else px.set(x - 2, y, W[5]).set(x + 2, y, W[5]).set(x - 1, y - 2, W[5]);
  });
  return px.sprite(cx, wl);
}

/** Old bicycle, rusty, sunk to the hubs in the mud. Drawn side on, slanted along its tile axis. */
function cykel(f, v, dir) {
  const px = new Px(46, 44), O = PAL.orange, back = dir === 2 || dir === 3;
  // u = along the bicycle from the rear hub, h = height over the mud
  const at = (u, h) => { const q = back ? 16 - u : u; return [Math.round(13 + q), Math.round(27 + q / 2 - h)]; };
  const ln = (a, b, c) => px.line(...at(...a), ...at(...b), c);
  for (const [c, r] of [[0, 7], [16, 7]]) for (let a = -0.25; a < Math.PI + 0.25; a += 0.05) px.set(...at(c + Math.cos(a) * r, 1 + Math.sin(a) * r), noise2(a * 5, c, 4) > 0.55 ? O[1] : PAL.mud[1]);
  ln([0, 1], [7, 0], O[0]); ln([7, 0], [4.5, 10], O[1]); ln([0, 1], [5, 8], O[0]); ln([5, 8], [13.5, 9], O[2]); ln([7, 0], [13.5, 8], O[1]); ln([16, 1], [13, 13], O[2]);
  ln([3, 11], [7, 11], PAL.wood[3]); ln([3, 10], [5, 10], PAL.wood[1]);                            // saddle
  px.outline();
  for (const c of [0, 16]) for (const a of [0.55, 1.57, 2.6]) for (let q = 1.5; q < 6; q++) px.set(...at(c + Math.cos(a) * q, 1 + Math.sin(a) * q), PAL.metal[2]);   // spokes
  // handlebars across the tile axis, a bell, a strand of weed
  const [hx, hy] = at(13, 13);
  px.line(hx - 4, hy + 1, hx + 4, hy - 3, PAL.ink).line(hx - 4, hy, hx + 4, hy - 4, PAL.metal[3]).set(hx - 4, hy, PAL.wood[2]).set(hx - 3, hy, PAL.wood[2]).set(hx + 4, hy - 4, PAL.wood[2]).set(hx + 1, hy - 3, PAL.gold[2]);
  const [wx, wy] = at(10, 8);
  px.set(wx, wy, PAL.algae[3]).set(wx, wy + 1, PAL.algae[2]).set(wx, wy + 2, PAL.algae[3]).set(wx, wy + 3, PAL.algae[2]).set(wx + 1, wy, PAL.algae[2]);
  // one mound of mud, slanted like the bicycle
  for (let x = 0; x < 46; x++) for (let y = 0; y < 44; y++) {
    const dx = (x + 0.5 - 21) / 17, dy = (y - 29.5 - (x - 13) / 2) / (2.6 + noise2(x >> 1, 7, 2) * 1.2);
    if (dx * dx + dy * dy < 1) px.set(x, y, PAL.mud[dy < -0.3 ? 3 : dy < 0.5 ? 2 : 1]);
  }
  return (dir % 2 ? px.flipX() : px).sprite(dir % 2 ? 46 - 21 : 21, 33);
}
/** Milk churn, dented and rusty, leaning in the mud. */
function kanna(f, v, dir) {
  const px = new Px(26, 30), M = PAL.metal, cx = 12, flip = dir % 2;
  // half width per row from the lid down
  const rows = [3, 4, 4, 2.5, 2.5, 3, 4, 5, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6];
  rows.forEach((w, j) => {
    const x0 = cx + Math.round((rows.length - j) * 0.13);
    for (let x = Math.ceil(-w); x < w; x++) {
      const t = (x + 0.5) / w, band = j === 2 || j === 8 || j === 16;
      px.set(x0 + x, 5 + j, M[Math.max(1, (t < -0.6 ? 3 : t < -0.1 ? 4 : t < 0.4 ? 3 : t < 0.8 ? 2 : 1) - (band ? 1 : 0))]);
    }
  });
  px.set(cx + 3, 17, PAL.orange[1]).set(cx + 3, 18, PAL.orange[0]).set(cx + 4, 18, PAL.orange[1]).set(cx - 3, 19, PAL.orange[1]);
  px.outline();
  // the two handles at the shoulders
  for (const s of [-1, 1]) { const hx = cx + 1 + s * 6 - (s < 0 ? 1 : 0); px.set(hx, 10, PAL.ink).set(hx + s, 11, PAL.ink).set(hx + s, 12, PAL.ink).set(hx + s, 13, PAL.ink).set(hx, 11, M[3]).set(hx, 12, M[2]); }
  for (let x = 1; x < 24; x++) { const n = Math.round(4 * Math.sqrt(Math.max(0, 1 - ((x - 12) / 11.5) ** 2))); for (let y = 0; y < n; y++) px.set(x, 25 - y, PAL.mud[y === n - 1 ? 3 : 2]); }
  return (flip ? px.flipX() : px).sprite(flip ? 13 : 12, 24);
}
/** Flat drought stone: people carved the years when the water was this low. */
function sten(f, v, dir) {
  const px = new Px(40, 26), S = PAL.stone;
  px.poly([[4, 12], [13, 5], [29, 4], [36, 10], [33, 17], [20, 21], [8, 19]], (x, y) => S[(x * 0.4 + y) < 14 ? 4 : 3]);
  const top = px.d.slice();
  for (let y = 25; y > 2; y--) for (let x = 0; x < 40; x++) if (!top[y * 40 + x] && (top[(y - 1) * 40 + x] || top[(y - 2) * 40 + x] || top[(y - 3) * 40 + x])) px.set(x, y, x < 19 ? S[2] : S[1]);
  px.set(31, 9, PAL.algae[3]).set(32, 10, PAL.algae[2]).set(30, 10, PAL.algae[3]).set(7, 14, PAL.algae[3]).set(8, 15, PAL.algae[2]);
  px.outline();
  if (dir % 2) px.d = px.flipX().d;
  // rows of carved strokes, slanted with the stone
  const cut = (x, y, rows) => rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') { px.set(x + i, y + j + (dir % 2 ? 1 : -1) * ((i / 4) | 0), S[1]); } });
  cut(12, 10, ['#.##.##.##', '#.##.#..##', '#..#.##.##']);
  cut(16, 15, ['#.##.##.#', '#.#..##.#', '#.##..#.#']);
  return px.sprite(20, 13);
}

// ---- registry ------------------------------------------------------------------
// build(frame, variant) -> Model, or draw(frame, variant, dir) -> Sprite for flat art.
const KINDS = {
  traktor: { frames: 4, variants: ['gron', 'rod'], build: traktor },
  slangvinda: null,
  kanon: { frames: 1, variants: ['upprullad'], build: () => reel(2, 0.25, true) },
  vinda: { frames: 4, variants: ['ute', 'halv', 'full'], build: (f, v) => reel(v, 1 - f / 4, false).halfTurn() },
  kanonvagn: { frames: 1, variants: ['std'], build: kanonvagn },
  ramp: { frames: 1, variants: ['falld'], build: ramp_ },
  rampvagn: { frames: 1, variants: ['utfalld'], build: rampvagn },
  vagn: { frames: 1, variants: Object.keys(LOADS), build: vagn },
  saningsmaskin: { frames: 1, variants: ['std'], build: saningsmaskin },
  troska: { frames: 4, variants: ['std'], build: troska },
  volvo: { frames: 2, variants: ['rod', 'bla', 'vit', 'takbox'], build: volvo },
  epa: { frames: 2, variants: ['lila', 'turkos', 'orange'], build: epa },
  husvagnsbil: { frames: 2, variants: ['orange', 'turkos', 'beige'], build: husvagnsbil },
  husvagn: { frames: 1, variants: ['orange', 'turkos', 'rod'], build: husvagn },
  slapvagn: { frames: 1, variants: ['presenning', 'flytt', 'tom'], build: slapvagn },
  veteranbil: { frames: 2, variants: ['oppen', 'tackt'], build: veteranbil },
  brevbil: { frames: 2, variants: ['gul'], build: brevbil },
  mjolkbil: { frames: 2, variants: ['ko'], build: mjolkbil },
  buss: { frames: 2, variants: ['gul'], build: buss },
  cyklist: { frames: 4, variants: ['korg', 'racer', 'vardag'], build: cyklist },
  moped: { frames: 2, variants: ['moped', 'flak'], build: moped },
  boj: { frames: 4, variants: ['slackt', 'lyser'], draw: boj, lamp: { x: 4, y: -33 } },
  eka: { frames: 4, variants: ['studenter', 'tom'], build: eka, opt: { shadow: false } },
  luftare: { frames: 4, variants: ['std'], draw: luftare },
  cykel: { frames: 1, variants: ['std'], draw: cykel },
  kanna: { frames: 1, variants: ['std'], draw: kanna },
  sten: { frames: 1, variants: ['std'], draw: sten },
};
KINDS.slangvinda = KINDS.kanon;

const models = new Map(), sprites = new Map();
const mod = (i, n) => ((Math.trunc(i) % n) + n) % n;
function pick(kind, frame, variant) {
  const K = KINDS[kind];
  if (!K) throw new Error(`vehicles: unknown kind "${kind}"`);
  const named = typeof variant === 'string' ? K.variants.indexOf(variant) : variant;
  return [K, mod(frame, K.frames), named < 0 ? 0 : mod(named, K.variants.length)];
}
function model(kind, frame = 0, variant = 0) {
  const [K, f, v] = pick(kind, frame, variant), key = `${kind}|${f}|${v}`;
  if (!models.has(key)) models.set(key, K.build(f, v));
  return models.get(key);
}

/** Cached sprite. variant is an index or a name from vehicleInfo(kind).variants; both wrap around. */
export function vehicle(kind, dir = 0, { frame = 0, variant = 0 } = {}) {
  const [K, f, v] = pick(kind, frame, variant), d = mod(dir, 4), key = `${kind}|${d}|${f}|${v}`;
  let s = sprites.get(key);
  if (!s) sprites.set(key, s = K.draw ? K.draw(f, v, d) : model(kind, f, v).render(d, K.opt));
  return s;
}

const infos = new Map();
const DIRS = [0, 1, 2, 3];
/**
 * Everything the scene needs to place, tow and light a vehicle. Tiles are measured
 * along the vehicle from its anchor; px offsets are from the anchor on screen, y up = negative.
 *   len, front, back    whole length, and how far it reaches ahead of / behind the anchor (tiles)
 *   hitch               tiles behind the anchor where a towed thing couples on
 *   tow                 tiles ahead of the anchor where its own drawbar ends:
 *                       distance between two anchors = puller.hitch + towed.tow
 *   height              top of the model, px
 *   lights, tail        [dir] -> [{ x, y }] lamps
 *   exhaust, hose       [dir] -> { x, y } or null (hose = where it leaves the reel, on the ground)
 *   wiper               { x, y } foot of the windscreen as seen in dir 0, or null
 *   frames, variants    number of frames, names of the variants
 */
export function vehicleInfo(kind) {
  if (infos.has(kind)) return infos.get(kind);
  const [K] = pick(kind, 0, 0);
  let i;
  if (K.draw) i = { len: 0.7, front: 0.35, back: 0.35, hitch: 0.35, tow: 0.35, height: 20, lights: DIRS.map(() => (K.lamp ? [K.lamp] : [])), tail: DIRS.map(() => []), exhaust: DIRS.map(() => null), hose: DIRS.map(() => null), wiper: null };
  else {
    const m = model(kind);
    let x0 = m.nx, x1 = 0, top = 0;
    for (let z = 0; z < m.nz; z++) for (let y = 0; y < m.ny; y++) for (let x = 0; x < m.nx; x++) if (m.m[m.at(x, y, z)]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); top = z + 1; }
    const t = (v) => v / 16, all = (name) => DIRS.map((d) => (m.marks[name] || []).map((p) => m.project(p, d))), one = (name) => all(name).map((l) => l[0] || null);
    i = {
      len: t(x1 - x0), front: t(x1 - m.ax), back: t(m.ax - x0), hitch: t(m.ax - (m.hitch ?? x0)), tow: t((m.tow ?? x1) - m.ax), height: top,
      lights: all('light'), tail: all('tail'), exhaust: one('exhaust'), hose: one('hose'), wiper: one('wiper')[0],
    };
  }
  i.frames = K.frames; i.variants = K.variants;
  infos.set(kind, i);
  return i;
}
const tip = (m, p, dir) => ({ ...m.project(p, dir), z: Math.round(p[2]) });
/**
 * Tip of the cannon on the 'kanonvagn' for a direction, in px from the cart's anchor.
 * (x, y) is the pixel on screen, z the height above ground: (x, y + z) is the spot on the ground below it.
 */
export const nozzle = (dir = 0) => { const m = model('kanonvagn'); return tip(m, m.marks.nozzle[0], mod(dir, 4)); };
/** The same for every small nozzle along the unfolded boom ('rampvagn'), from one end to the other. */
export const nozzles = (dir = 0) => { const m = model('rampvagn'); return m.marks.nozzle.map((p) => tip(m, p, mod(dir, 4))); };

/** For the contact sheet: every variant in four directions, then the extra frames in direction 0. */
export function catalog() {
  const out = [];
  for (const [name, K] of Object.entries(KINDS)) {
    if (name === 'slangvinda') continue;
    for (let v = 0; v < K.variants.length; v++) {
      for (let d = 0; d < 4; d++) out.push({ name: `${name}-${K.variants[v]}-d${d}`, sprite: vehicle(name, d, { variant: v }) });
      for (let f = 1; f < K.frames; f++) out.push({ name: `${name}-${K.variants[v]}-f${f}`, sprite: vehicle(name, 0, { variant: v, frame: f }) });
    }
  }
  return out;
}
