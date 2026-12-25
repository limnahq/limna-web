// Houses, landmarks and farm props.
//
//   building(kind, { winter, w, d, frame, lit }) -> { sprite, lights, smoke, frames }
//   sprite  anchored at the CENTRE of the w x d footprint on the ground
//   lights  [{ x, y, r, c }] offsets in art px from the anchor (windows, lamps)
//   smoke   { x, y } offset of the chimney top, or null
//   frames  number of animation frames (1 = static)
//
// How a house is made: every wall is drawn as a flat elevation (plain 2D pixel
// art) and then sheared onto its face of the iso box, so vertical lines stay
// vertical and level lines step 2:1. Roof planes are textured in "screen
// steps" (see Site.slope), which keeps thatch strokes and roof ribs even. Roof
// pitches are 8, 16, 24 or 40 px per tile: those give clean pixel slopes.

import { PAL, pack, mix } from './palette.js';
import { Px, box, noise2, vnoise, rng } from './px.js';

const { ink: INK, wood: WOOD, white: WHITE, falu: FALU, stone: STONE, thatch: THATCH, tile: TILE, straw: STRAW,
  metal: METAL, leaf: LEAF, grass: GRASS, limna: LIMNA, water: WATER, blue: BLUE, red: RED, yellow: YELLOW,
  orange: ORANGE, pink: PINK, purple: PURPLE, cream: CREAM, green: GREEN, gold: GOLD } = PAL;

// ---- colour helpers ----------------------------------------------------------
const WHERE = new Map();                                       // packed colour -> [ramp, index]
for (const r of Object.values(PAL)) if (Array.isArray(r)) r.forEach((c, i) => { if (!WHERE.has(pack(c))) WHERE.set(pack(c), [r, i]); });
/** Step a packed colour down its own ramp (up with a negative n). */
const dim = (p, n = 1) => { const w = WHERE.get(p); return w ? w[0][Math.max(0, Math.min(w[0].length - 1, w[1] - n * (w[2] || 1)))] : p; };
const at = (r, i) => r[Math.max(0, Math.min(r.length - 1, i))];
/** A ramp with a half step between each pair, for big quiet surfaces. Index 2 * i is the palette tone. */
const fine = (r) => {
  const o = [];
  r.forEach((c, i) => { if (i) o.push(mix(r[i - 1], c, 0.5)); o.push(c); });
  o.forEach((c, i) => { if (i % 2) WHERE.set(pack(c), [o, i, 2]); });
  return o;
};
const THATCH2 = fine(THATCH), METAL2 = fine(METAL), WHITE2 = fine(WHITE), TILE2 = fine(TILE), WOOD2 = fine(WOOD);
// snow: warm where the sky lights it, blue in the hollows, so it never reads as whitewash
const SNOW = fine([WHITE[1], mix(WHITE[2], BLUE[4], 0.45), mix(WHITE[4], BLUE[4], 0.5), mix(WHITE[5], BLUE[4], 0.28), mix(WHITE[5], BLUE[4], 0.1), WHITE[5]]);
const MOSS = [mix(THATCH[2], PAL.algae[2], 0.35), mix(THATCH[2], PAL.algae[2], 0.7)];
const RUST = [mix(METAL[2], TILE[1], 0.6), mix(METAL[3], TILE[2], 0.55)];
const qt = (v) => Math.round(v * 4) / 4;                       // footprints snap to quarter tiles = whole pixels

// ---- elevations (flat wall drawings) -------------------------------------------
class Elev extends Px {
  constructor(w, h) { super(w, h); this.marks = []; }
  /** Darken a block of rows, e.g. the shadow under the eaves. */
  shade(y0, y1, n = 1, x0 = 0, x1 = this.w) {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (this.has(x, y)) this.set(x, y, dim(this.get(x, y), n));
    return this;
  }
  mark(u, v, r, c = ORANGE[4]) { this.marks.push({ u, v, r, c }); return this; }
}

/** Limewashed plaster: flat, a few soft brushed patches, a little earth splashed up at the foot. */
function plaster(e, x0, y0, w, h, seed, base = 4) {
  e.rect(x0, y0, w, h, (i, j) => {
    const x = x0 + i, y = y0 + j;
    if (h - j <= 3 && vnoise(x, 0, 5, seed + 9) * 4 > h - j) return at(CREAM, base - 3);
    const n = vnoise(x * 0.7, y * 1.4, 6, seed);
    return at(WHITE, n > 0.72 ? base + 1 : n < 0.2 ? base - 1 : base);
  });
}
/** Vertical boards: a dark seam, now and then a lit edge, plank tone varies. */
function boards(e, x0, y0, w, h, r, base, seed, step = 4) {
  e.rect(x0, y0, w, h, (i, j) => {
    const p = Math.floor(i / step), k = i % step;
    if (k === step - 1) return at(r, base - 1);
    const n = noise2(p, 3, seed);
    let t = base;
    if (k === 0 && n > 0.35) t++;
    if (n < 0.16) t = base - (k ? 0 : 1);
    if (noise2(p * 7 + k, Math.floor((j + n * 9) / 7), seed + 1) > 0.93) t--;
    return at(r, t);
  });
}
/** Brick: a calm base with only some of the bricks picked out. */
function bricks(e, x0, y0, w, h, r, base, seed) {
  e.rect(x0, y0, w, h, (i, j) => {
    const row = j >> 1, col = Math.floor((i + (row % 2) * 2) / 4), k = (i + (row % 2) * 2) % 4, n = noise2(col, row, seed);
    if (j % 2 === 1) return n < 0.3 ? at(r, base - 1) : at(r, base);
    return at(r, k < 3 ? (n > 0.82 ? base + 1 : n < 0.22 ? base - 1 : base) : base);
  });
}
/** Field stones along the foot of a wall. */
function footing(e, x0, w, h, seed, base = 2) {
  const rnd = rng(seed), y0 = e.h - h;
  let x = x0;
  while (x < x0 + w) {
    const s = Math.min(x0 + w - x, 4 + Math.floor(rnd() * 4)), t = base + (rnd() < 0.35 ? 1 : 0);
    e.rect(x, y0, s, h, (i, j) => (i === s - 1 ? at(STONE, base - 1) : j === 0 ? at(STONE, t + 1) : j === h - 1 && h > 2 ? at(STONE, t - 1) : at(STONE, t)));
    x += s;
  }
}
/** Small paned window. Returns its height. */
function win(e, x, y, { cols = 2, rows = 2, pw = 2, ph = 3, frame = [WHITE[5], WHITE[3]], lit = false, sill = true, winter = false, curtain = false, r = 11 } = {}) {
  const W = cols * pw + cols + 1, H = rows * ph + rows + 1;
  e.rect(x, y, W, H, (i, j) => (i === W - 1 || j === H - 1 ? frame[1] : frame[0]));
  for (let a = 0; a < cols; a++) for (let b = 0; b < rows; b++) for (let i = 0; i < pw; i++) for (let j = 0; j < ph; j++) {
    const X = x + 1 + a * (pw + 1) + i, Y = y + 1 + b * (ph + 1) + j;
    let c;
    if (lit) c = b === rows - 1 && j === ph - 1 ? ORANGE[3] : b === 0 && j === 0 ? YELLOW[3] : (a + i) % 2 && b ? YELLOW[3] : YELLOW[4];
    else {
      c = b === 0 ? WATER[1] : WATER[2];
      if (i + j === 0 && b === 0) c = WATER[4];
      else if (i === pw - 1 && j === ph - 1 && b === rows - 1) c = WATER[3];
      if (curtain && b === 0 && j < 2 && (a === 0 ? i === 0 : i === pw - 1)) c = WHITE[4];
    }
    e.set(X, Y, c);
  }
  if (sill) {
    e.rect(x - 1, y + H, W + 2, 1, winter ? WHITE[5] : frame[0]);
    if (winter) e.rect(x, y + H - 1, W - 1, 1, WHITE[5]);
    e.rect(x, y + H + 1, W + 1, 1, (i) => dim(e.get(x + i, y + H + 1) || pack(WHITE[4]), 1));
  }
  e.mark(x + W / 2, y + H / 2, r);
  return H;
}
/** Panelled door with a light over it. r = colour ramp. */
function door(e, x, y, w, h, r, base, { lit = false, frame = null, glass = true, split = false } = {}) {
  e.rect(x, y, w, h, frame || at(r, base - 2));
  e.rect(x + 1, y + 1, w - 2, h - 1, (i, j) => (i === 0 ? at(r, base + 1) : at(r, base)));
  let top = y + 1;
  if (glass) {
    e.rect(x + 1, y + 1, w - 2, 2, (i, j) => (lit ? (j ? YELLOW[3] : YELLOW[4]) : i === 0 && !j ? WATER[4] : WATER[1]));
    e.rect(x + 1, y + 3, w - 2, 1, at(r, base - 2));
    top += 3;
  }
  const mid = x + (w >> 1);
  if (split) e.rect(mid, top, 1, y + h - top, at(r, base - 2));
  const half = top + ((y + h - top) >> 1);
  e.rect(x + 2, half, w - 4, 1, at(r, base - 1));
  e.rect(x + 2, top + 1, 1, half - top - 1, at(r, base - 1));
  e.set(split ? mid + 1 : x + w - 3, half - 1, GOLD[2]);
  if (glass) e.mark(x + w / 2, y + 2, 8);
}

// ---- roof textures: (iu, iv, span) -> colour ------------------------------------
/** Straw thatch: long strokes down the slope, soft courses, a sewn ridge with oak sticks. */
const thatchTex = (seed, base = 3, { ridge = 8, moss = true, sticks = true } = {}) => (iu, iv, span) => {
  const lip = ridge + Math.round(vnoise(iu, 5, 5, seed) * 2);
  if (iv < lip) {                                              // ridge: fresh, lighter straw
    if (iv === lip - 1) return at(THATCH, base - 2);
    if (sticks) {
      const k = ((iu + (iv >> 1)) % 11 + 11) % 11;
      if (k === 4 && iv < lip - 2) return WOOD[1];
      if (k === 5 && iv > 0 && iv < lip - 2) return at(THATCH, base - 1);
    }
    if (iv === 0) return at(STRAW, base + 1);
    return noise2(iu, iv >> 2, seed) > 0.72 ? at(THATCH, base) : at(STRAW, base);
  }
  // everything below the ridge is in half steps, so the big roof stays calm
  const course = 13, wob = Math.round(vnoise(iu, 1, 9, seed) * 5), k = (iv - lip + wob) % course, row = Math.floor((iv - lip + wob) / course);
  let t = base * 2 + (row === 0 ? 1 : 0);
  if (k >= course - 2) t -= k === course - 1 && noise2(iu >> 1, row, seed) < 0.6 ? 2 : 1;
  const len = 9, seg = Math.floor((iv + noise2(iu, 7, seed) * len) / len), n = noise2(iu, seg, seed + 4);
  if (n < 0.13) t -= 1; else if (n > 0.88) t += 1;
  if (vnoise(iu * 0.7, iv, 13, seed + 6) < 0.26) t -= 1;
  if (iv > span - 6) t -= noise2(iu, 11, seed) < 0.55 ? 2 : 1;
  if (moss) {
    const m = vnoise(iu, iv * 1.4, 8, seed + 20);
    if (m > 0.84 && iv > lip + 5) return m > 0.9 ? MOSS[1] : MOSS[0];
  }
  return at(THATCH2, t);
};
/** Clay pantiles: 4 px columns, 5 px courses with a rounded lower lip. Tile to tile they differ by half a step. */
const pantileTex = (seed, base = 3) => (iu, iv) => {
  if (iv < 2) return at(TILE2, base * 2 + (iv ? -2 : 2));
  const col = Math.floor(iu / 4), i = iu - col * 4, row = Math.floor((iv - 2) / 5), j = iv - 2 - row * 5, n = noise2(col, row, seed);
  const d = n > 0.86 ? 1 : n < 0.16 ? -1 : 0;
  if (i === 3) return at(TILE2, base * 2 - 3);
  if (j === 4) return at(TILE2, base * 2 - (i === 1 ? 2 : 3));
  return at(TILE2, base * 2 + d - (i === 2 ? 1 : 0) + (i === 0 && j < 2 ? 1 : 0));
};
/** Corrugated sheets: ribs, joints, a few rust runs that start at a joint. */
const sheetTex = (seed, base = 3, { rust = 0.1, joint = 13, rib = 4 } = {}) => (iu, iv) => {
  const k = ((iu % rib) + rib) % rib, col = Math.floor(iu / rib), row = Math.floor(iv / joint), j = iv % joint, n = noise2(col, row, seed);
  if (iv === 0) return at(METAL, base + 1);
  if (j === joint - 1) return at(METAL2, base * 2 - 2);
  if (n < rust && k < 2 && j < 4 + (n / rust) * 7 - k * 2) return j < 2 && !k ? TILE[1] : RUST[base > 2 ? 1 : 0];
  const sheet = noise2(Math.floor(iu / (rib * 6)), row, seed + 1) > 0.6 ? 1 : 0;
  return at(METAL2, base * 2 - (k === rib - 1 ? 2 : 0) + (k === 0 ? 1 : 0) + (k === rib - 1 ? 0 : sheet));
};
/** Snow blanket over another texture; the roof peeps out along the eave and in a melted patch or two. */
const snowTex = (under, seed, { base = 5, edge = 3, melt = 0.86 } = {}) => (iu, iv, span) => {
  const lip = span - edge - Math.round(vnoise(iu, 3, 6, seed) * 5);
  if (iv >= lip) return under(iu, iv, span);
  if (iv >= lip - 3) return at(SNOW, base * 2 - [2, 4, 6][Math.floor(iv - lip + 3)]);
  const n = vnoise(iu * 0.7, iv * 1.3, 11, seed + 1);
  if (n > melt && iv > 9) return under(iu, iv, span);
  if (n > melt - 0.06 && iv > 9) return at(SNOW, base * 2 - 4);
  const deep = iv / span > 0.62 ? 1 : 0;                       // the pillow turns away from the sky lower down
  return at(SNOW, base * 2 - deep - (n < 0.36 ? 2 : n < 0.42 ? 1 : 0));
};

const shadows = new Map();
let plot = '';                                                 // kind and size being built, key of the shared shadow

// ---- the site: one sprite under construction -------------------------------------
class Site {
  /** w, d in tiles; up = tallest point in px; l r b = margins in px outside the footprint. */
  constructor(w, d, up, { l = 12, r = 12, b = 10, t = 4 } = {}) {
    this.w = qt(w); this.d = qt(d);
    this.ox = Math.round(this.d * 16) + l; this.oy = up + t;   // pixel of world (0, 0, 0), the back corner
    this.px = new Px(this.ox + this.w * 16 + r, this.oy + (this.w + this.d) * 8 + b);
    this.cx = this.ox + (this.w - this.d) * 8; this.cy = this.oy + (this.w + this.d) * 4;
    this.lights = []; this.smoke = null; this.vols = [];
  }
  /** Screen pixel of a world point (tiles, tiles, px). */
  p(x, y, z = 0) { return [Math.floor(this.ox + (x - y) * 16 + 1e-6), Math.floor(this.oy + (x + y) * 8 - z + 1e-6)]; }
  light(x, y, r, c = ORANGE[4]) { this.lights.push({ x: Math.round(x - this.cx), y: Math.round(y - this.cy), r, c }); }
  smokeAt(x, y, z) { const [a, b] = this.p(x, y, z); this.smoke = { x: Math.round(a - this.cx), y: Math.round(b - this.cy) }; }
  /** Stand an elevation on the +y side (lower left, lit). (x, y) = its left end. */
  wallY(e, x, y, z = 0) {
    const [bx, by] = this.p(x, y, z);
    for (let u = 0; u < e.w; u++) for (let j = 0; j < e.h; j++) { const c = e.d[j * e.w + u]; if (c) this.px.set(bx + u, by + ((u + 1) >> 1) - e.h + j, c); }
    for (const m of e.marks) this.light(bx + m.u, by + m.u / 2 - e.h + m.v, m.r, m.c);
  }
  /** Stand an elevation on the +x side (lower right, in shade). (x, y) = its left end, the corner nearest the viewer. */
  wallX(e, x, y, z = 0) {
    const [bx, by] = this.p(x, y, z);
    for (let u = 0; u < e.w; u++) for (let j = 0; j < e.h; j++) { const c = e.d[j * e.w + u]; if (c) this.px.set(bx + u, by - ((u + 1) >> 1) - e.h + j, c); }
    for (const m of e.marks) this.light(bx + m.u, by - m.u / 2 - e.h + m.v, m.r, m.c);
  }
  box(x, y, z, w, d, h, c) { box(this.px, this.ox, this.oy, x, y, z, w, d, h, c); return this; }
  /**
   * One roof plane from its upper edge (t = tA, z = zA) down to its lower edge (tB, zB).
   * axis 'x': the ridge runs along x from s0 to s1 and t is y. axis 'y': the other way round.
   * fn(iu, iv, span, sx, sy, u): iu counts whole pixels along a screen row, iv whole pixels
   * down a screen column from the upper edge, span = iv at the lower edge. null = hole.
   */
  slope(axis, s0, s1, tA, zA, tB, zB, fn) {
    const X = axis === 'x', n = Math.round((s1 - s0) * 16), k = X ? 0.5 : -0.5, dt = (tB - tA) * 16;
    const ax = this.ox + (X ? s0 - tA : tA - s1) * 16, ay = this.oy + (X ? s0 + tA : tA + s1) * 8 - zA;
    const vx = X ? -dt : dt, vy = dt / 2 + zA - zB, span = vy - k * vx, m = Math.abs(vy) < 1 ? 0 : vx / vy;
    if (span < 0.5) return;
    const xs = [0, n, vx, n + vx], ys = [0, n * k, vy, n * k + vy];
    for (let y = Math.floor(ay + Math.min(...ys)); y <= Math.ceil(ay + Math.max(...ys)); y++) for (let x = Math.floor(ax + Math.min(...xs)); x <= Math.ceil(ax + Math.max(...xs)); x++) {
      const qx = x + 0.5 - ax, qy = y + 0.5 - ay, iv = qy - k * qx;
      if (iv < 0 || iv >= span) continue;
      const u = qx - (iv / span) * vx;
      if (u < 0 || u >= n) continue;
      const c = fn(Math.floor(qx - m * qy + 1e-4), Math.floor(iv + 1e-4), span, x, y, u);
      if (c != null) this.px.set(x, y, c);
    }
  }
  /** Rows of characters standing on a ground point, centred. */
  put(x, y, z, rows, legend, dx = 0, dy = 0) {
    const [a, b] = this.p(x, y, z), w = Math.max(...rows.map((r) => r.length));
    this.px.text(a - (w >> 1) + dx, b - rows.length + 1 + dy, rows, legend);
    return this;
  }
  /** Like put, but the thing gets its own outline: for clutter added after the house is outlined. */
  prop(x, y, z, rows, legend, dx = 0, dy = 0) {
    const [a, b] = this.p(x, y, z), w = Math.max(...rows.map((r) => r.length)), t = new Px(w + 2, rows.length + 2);
    t.text(1, 1, rows, legend); selout(t);
    this.px.blit(t, a - (w >> 1) - 1 + dx, b - rows.length + dy);
    return this;
  }
  /** A volume that casts shadow: rect r0 at z0 tapering to r1 at z1 (tiles, px). */
  vol(r0, z0, z1, r1 = r0) { this.vols.push([r0, z0, z1, r1]); return this; }
  /** Same for a round thing: centre in tiles, radius in screen px, tapering to R1. */
  volRound(cx, cy, R0, z0, z1, R1 = R0) { this.vols.push([null, z0, z1, null, cx, cy, R0, R1]); return this; }
  /** Dark line round the shape: ink below and to the right, the darkest tone of the local colour on lit sides. */
  outline() { selout(this.px); return this; }
  shadow() {
    if (shadows.has(plot)) return shadows.get(plot);            // same volumes summer, winter, lit and in every frame
    const reach = 1 / 46;                                      // tiles of shadow per px of height
    const dark = pack('#1a1838'), s = new Px(this.px.w + 40, this.px.h + 24), P = (x, y) => [this.ox + (x - y) * 16, this.oy + (x + y) * 8];
    for (const [a, z0, z1, b, cx, cy, R0, R1] of this.vols) for (let z = z0; z <= z1; z += 2) {
      const t = z1 > z0 ? (z - z0) / (z1 - z0) : 0, o = z * reach;
      if (!a) { const [x, y] = P(cx + o, cy), R = R0 + (R1 - R0) * t; if (R > 1) s.ellipse(x, y, R, R / 2, dark); continue; }
      const r = a.map((v, i) => v + (b[i] - v) * t);
      if (r[2] - r[0] < 0.03 || r[3] - r[1] < 0.03) continue;
      s.poly([P(r[0] + o, r[1]), P(r[2] + o, r[1]), P(r[2] + o, r[3]), P(r[0] + o, r[3])], dark);
    }
    const out = softShadow(s, this.cx, this.cy);
    shadows.set(plot, out);
    return out;
  }
  done(extra = {}) {
    const p = this.px;
    let x0 = p.w, y0 = p.h, x1 = 0, y1 = 0;
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.has(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const sprite = new Px(x1 - x0 + 1, y1 - y0 + 1).blit(p, -x0, -y0).sprite(this.cx - x0, this.cy - y0);
    sprite.shadow = this.vols.length ? this.shadow() : null;
    return { sprite, lights: this.lights, smoke: this.smoke, frames: 1, ...extra };
  }
}
/** Turn a solid mask into a shadow whose rim fades in two steps. */
function softShadow(s, cx, cy) {
  const o = new Px(s.w, s.h), d = (x, y) => (s.has(x, y) ? 1 : 0);
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    if (!s.has(x, y)) continue;
    const n1 = d(x - 1, y) + d(x + 1, y) + d(x, y - 1) + d(x, y + 1), n2 = d(x - 3, y) + d(x + 3, y) + d(x, y - 2) + d(x, y + 2);
    o.set(x, y, n1 < 4 ? '#1a183822' : n2 < 4 ? '#1a183840' : '#1a183858');
  }
  return { img: o.toCanvas(), ox: Math.round(cx), oy: Math.round(cy) };
}
const DARKEST = new Map();
for (const r of Object.values(PAL)) if (Array.isArray(r)) r.forEach((c) => DARKEST.set(pack(c), r[0]));
DARKEST.set(pack(CREAM[2]), WOOD[0]); DARKEST.set(pack(CREAM[3]), WOOD[0]);
function selout(px) {
  const o = [];
  for (let y = 0; y < px.h; y++) for (let x = 0; x < px.w; x++) {
    if (px.has(x, y)) continue;
    if (px.has(x, y - 1) || px.has(x - 1, y)) o.push(x, y, INK);
    else if (px.has(x, y + 1)) o.push(x, y, DARKEST.get(px.get(x, y + 1)) || INK);
    else if (px.has(x + 1, y)) o.push(x, y, DARKEST.get(px.get(x + 1, y)) || INK);
  }
  for (let i = 0; i < o.length; i += 3) px.set(o[i], o[i + 1], o[i + 2]);
}
/** Snow on everything that has sky above it. For props; roofs use snowTex. */
function snowTop(px, thick = 2, skip = null) {
  const o = [];
  for (let x = 0; x < px.w; x++) for (let y = 0; y < px.h; y++) {
    if (!px.has(x, y) || px.has(x, y - 1) || (skip && skip(x, y))) continue;
    for (let k = 0; k < thick; k++) if (px.has(x, y + k)) o.push(x, y + k, k === thick - 1 && thick > 1 ? SNOW[7] : SNOW[10]);
  }
  for (let i = 0; i < o.length; i += 3) px.set(o[i], o[i + 1], o[i + 2]);
}

// ---- planting and clutter ----------------------------------------------------------
/** Grass blades (or a snow drift) along the foot of a wall, from ground point a to b. */
function tufts(s, a, b, seed, { winter = false, density = 0.5, flowers = null } = {}) {
  const rnd = rng(seed), [x0, y0] = s.p(a[0], a[1]), [x1, y1] = s.p(b[0], b[1]), n = Math.abs(x1 - x0);
  for (let i = 0; i <= n; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / n), y = Math.round(y0 + ((y1 - y0) * i) / n);
    if (winter) {
      const h = 1 + Math.round(vnoise(i, 0, 6, seed) * 3);
      for (let k = 0; k < h; k++) s.px.set(x, y - k, k === h - 1 ? SNOW[10] : SNOW[8]);
      s.px.set(x, y + 1, SNOW[5]);
      continue;
    }
    if (vnoise(i, 0, 5, seed) < 1 - density) continue;
    const h = 1 + Math.floor(rnd() * 3.4);
    for (let k = 0; k < h; k++) s.px.set(x, y - k, k === h - 1 && h > 1 ? GRASS[3] : k ? GRASS[2] : GRASS[1]);
    if (flowers && h > 2 && rnd() < 0.4) s.px.set(x, y - h, flowers[Math.floor(rnd() * flowers.length)]);
  }
}
/** The same round the foot of a round building, along its front. */
function tuftsRound(s, cx, cy, R, seed, { winter = false, density = 0.6, flowers = null, from = -0.95, to = 0.75 } = {}) {
  const rnd = rng(seed), [x0, y0] = s.p(cx, cy);
  for (let dx = Math.ceil(R * from); dx <= R * to; dx++) {
    const x = x0 + dx, y = y0 + Math.round((Math.sqrt(R * R - dx * dx)) / 2);
    if (winter) { const h = 1 + Math.round(vnoise(dx, 0, 6, seed) * 3); for (let k = -1; k < h; k++) s.px.set(x, y - k, k < 0 ? SNOW[5] : k === h - 1 ? SNOW[10] : SNOW[8]); continue; }
    if (vnoise(dx, 0, 5, seed) < 1 - density) continue;
    const h = 1 + Math.floor(rnd() * 3.4);
    for (let k = 0; k < h; k++) s.px.set(x, y - k, k === h - 1 && h > 1 ? GRASS[3] : k ? GRASS[2] : GRASS[1]);
    if (flowers && h > 2 && rnd() < 0.5) s.px.set(x, y - h, flowers[Math.floor(rnd() * flowers.length)]);
  }
}
/** Hollyhock: the flower of every Scanian house wall. */
function hollyhock(px, x, y, h, r, seed) {
  const rnd = rng(seed);
  for (let k = 0; k < h; k++) px.set(x + (k > h * 0.6 ? 1 : 0), y - k, k % 4 === 3 ? LEAF[4] : LEAF[3]);
  for (const [dx, dy, c] of [[-2, 0, 2], [-1, -1, 3], [2, 0, 2], [1, -1, 3], [-3, -1, 3], [3, -2, 3], [-2, -2, 4], [2, -3, 4], [-1, -4, 3], [1, 0, 1], [-1, 0, 1]]) px.set(x + dx, y + dy, LEAF[c]);
  for (let k = 5; k < h; k += 3) {
    const side = (k % 2 ? 1 : -1) * (k < h - 4 ? 1 : 0), X = x + (k > h * 0.6 ? 1 : 0) + side, big = k < h - 5;
    if (big) { px.set(X, y - k, r[3]); px.set(X + 1, y - k, r[2]); px.set(X, y - k - 1, r[4]); px.set(X + 1, y - k - 1, r[3]); if (rnd() < 0.5) px.set(X - 1, y - k, r[2]); } else px.set(X, y - k, rnd() < 0.5 ? r[3] : r[2]);
  }
}
/** Leafy climber: a clump of 2-3 px leaves inside a mask (fn -> 0..1 density). */
function climber(px, x0, y0, w, h, fn, seed, { bloom = null, bare = false } = {}) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const m = fn(i / w, j / h), n = vnoise(i, j, 3, seed);
    if (n > m) continue;
    if (bare) { if (noise2(i >> 1, j, seed) > 0.75) px.set(x0 + i, y0 + j, WOOD[1]); continue; }
    const t = noise2(i >> 1, j >> 1, seed + 1);
    let c = LEAF[n > m - 0.12 ? 1 : t > 0.7 ? 4 : t > 0.3 ? 3 : 2];
    if (bloom && noise2(i, j, seed + 3) > 0.93) c = bloom[2 + (j % 2)];
    px.set(x0 + i, y0 + j, c);
  }
}
const LEG = { k: INK, w: WOOD[1], W: WOOD[2], b: WOOD[3], B: WOOD[4], m: METAL[1], M: METAL[2], n: METAL[3], N: METAL[4],
  t: TILE[1], T: TILE[2], u: TILE[3], l: LEAF[2], L: LEAF[3], G: LEAF[4], r: RED[2], R: RED[3], p: PINK[2], P: PINK[3], y: YELLOW[2], Y: YELLOW[3],
  s: WHITE[4], S: WHITE[5], e: WHITE[3], f: WHITE[2], d: WOOD[0], a: WATER[2], A: WATER[4], o: ORANGE[2], O: ORANGE[3], c: BLUE[2], C: BLUE[3], h: STRAW[2], H: STRAW[3], g: STRAW[1] };
const BARREL = ['.bBBb.', 'BWbbWb', 'mmMMnm', 'bWbbWw', 'bWbbWw', 'mmMMnm', 'bWbbWw', '.wWWw.'];
const BARREL_WATER = ['.bAAb.', 'BaaaaW', 'mmMMnm', 'bWbbWw', 'bWbbWw', 'mmMMnm', 'bWbbWw', '.wWWw.'];
const POT = ['.RpR.', 'RLRGR', 'LGLLL', 'uTTTt', '.TTt.', '.Ttt.'];
const POT_SNOW = ['.....', '.SSS.', 'sSSSs', 'uTTTt', '.TTt.', '.Ttt.'];
const BUCKET = ['.nn.', 'n..n', 'NMMm', 'nnMm', '.Mm.'];
const CAN = ['.nn.', '.Mm.', 'nNMm', 'NNMm', 'NnMm', 'nnMm'];
const WHEELBARROW = ['..........b', '.GLG.LG..bb', 'LGLLGLLGbb.', 'uCCCCCCcb..', '.CCCCCcc...', '..CCCcm....', '.nm..mm....', 'nkkm..m....', 'mkkm..m....', '.mm........'];
/** Ladder leaning on a +x wall: foot at screen (x, y), h px tall, the top leans lean px towards the wall. */
function ladder(px, x, y, h, lean = 4, gap = 5) {
  const t = new Px(px.w, px.h);
  for (let i = 0; i < h; i++) {
    const X = x - Math.round((i / h) * lean), Y = y - i;
    if (i % 4 === 2) for (let k = 1; k < gap; k++) t.set(X + k, Y - ((k + 1) >> 1), WOOD[3]);
    t.set(X, Y, WOOD[5]); t.set(X + gap, Y - ((gap + 1) >> 1), WOOD[4]);
  }
  for (let j = 0; j < t.h; j++) for (let i = 0; i < t.w; i++) if (t.has(i, j) && !t.has(i + 1, j)) px.set(i + 1, j, WOOD[0]);
  px.blit(t, 0, 0);
}
/** Brick chimney through the roof. The far half hides behind the ridge line on its own. */
function chimney(s, x, y, z, h, { size = 0.5, r = TILE, base = 2, winter = false, seed = 5, cap = STONE } = {}) {
  const n = Math.round(size * 16), L = new Elev(n, h), R = new Elev(n, h);
  bricks(L, 0, 0, n, h, r, base, seed); bricks(R, 0, 0, n, h, r, base - 1, seed + 1);
  L.shade(3, 4); R.shade(3, 4);
  s.wallY(L, x, y + size, z); s.wallX(R, x + size, y + size, z);
  s.box(x - 0.0625, y - 0.0625, z + h, size + 0.125, size + 0.125, 2, { left: cap[3], right: cap[1], top: winter ? WHITE[5] : cap[4] });
  s.box(x + 0.0625, y + 0.0625, z + h + 2, size - 0.125, size - 0.125, 0.01, { top: INK });
  s.smokeAt(x + size / 2, y + size / 2, z + h + 3);
}

// ---- langa: farmor Gärda's house -----------------------------------------------------
function langa(w, d, { winter, lit }) {
  const s = new Site(w, d, 80, { l: 14, r: 14, b: 14 }), W = s.w * 16, D = s.d * 16, H = 28, rise = (D / 2) * 1.5;
  const post = (e, x, y0, y1, r = WOOD) => { e.rect(x, y0, 1, y1 - y0, r[2]); e.rect(x + 1, y0, 1, y1 - y0, r[1]); };
  const FR = [LIMNA[4], LIMNA[3]];

  // gable towards the road, in shade: timber frame below, tarred boards above
  const g = new Elev(D, H + rise), top = (u) => H + Math.min(u + 0.5, D - u - 0.5) * 1.5, G = g.h;
  plaster(g, 0, G - H, D, H, 31);
  boards(g, 0, 0, D, G - H, WOOD, 3, 12, 4);
  g.rect(0, G - H - 1, D, 1, WOOD[3]); g.rect(0, G - H, D, 2, WOOD[1]);
  for (const x of [0, 12, 26, D - 2]) post(g, x, G - H + 2, G - 3);
  g.rect(0, G - 5, D, 2, (i, j) => WOOD[j ? 1 : 2]);
  g.rect(2, G - 15, 10, 1, WOOD[2]); g.rect(28, G - 15, D - 30, 1, WOOD[2]);
  for (let i = 0; i < 9; i++) { g.set(2 + i, G - 6 - i, WOOD[2]); g.set(3 + i, G - 6 - i, WOOD[1]);  }
  win(g, 16, G - 20, { frame: FR, lit, winter, curtain: true });
  win(g, 16, G - H - 13, { ph: 2, frame: FR, lit, winter, r: 9 });
  footing(g, 0, D, 3, 77, 3);
  g.rect(29, G - 9, 6, 6, WOOD[1]); g.rect(30, G - 8, 4, 5, (i, j) => (j === 4 ? WOOD[2] : LIMNA[i ? 3 : 4])); g.set(33, G - 6, GOLD[2]);   // cat hatch
  g.shade(0, G, 1);
  g.map((x, y, c) => (c === pack(WHITE[3]) ? WHITE2[5] : c === pack(WHITE[4]) ? WHITE[3] : undefined));   // the shaded wall leans blue
  g.map((x, y) => (G - y > top(x) ? 0 : undefined));
  s.wallX(g, s.w, s.d);

  // long side towards the yard
  const f = new Elev(W, H);
  plaster(f, 0, 0, W, H, 8);
  const rail = (a, b, y) => f.rect(a, y, b - a, 1, WOOD[2]);
  rail(0, W, 21); f.rect(0, 23, W, 2, (i, j) => WOOD[j ? 1 : 2]);
  for (const x of [0, 12, 24, 35, 46, 57, 68, W - 2]) post(f, x, 0, 24);
  for (const x of [4, 26, 49, 71]) win(f, x, 11, { frame: FR, lit, winter, curtain: true });
  footing(f, 0, W, 3, 5, 3);
  door(f, 37, 10, 9, 16, LIMNA, 4, { lit, split: true, frame: LIMNA[2] });
  f.shade(0, 11, 2); f.shade(11, 12, 1);
  s.wallY(f, 0, s.d);

  // roof: a thick slab of straw
  const o = 0.125, seed = 41, zE = H - 3, T = 4, tex = thatchTex(seed), roof = winter ? snowTex(tex, 6, { edge: 4 }) : tex;
  const verge = new Elev(D + 4, H + rise + 4), under = new Elev(D + 4, H + rise + 4), rk = (u) => zE + rake(u, D + 4, 1.5);
  for (let u = 0; u < verge.w; u++) for (let j = -1; j < 2; j++) under.set(u, under.h - rk(u) + j, winter ? SNOW[10] : THATCH[3]);
  s.wallX(under, s.w + o, s.d + o);
  s.slope('x', -o, s.w + o, s.d / 2, H + rise, s.d + o, zE, roof);
  const eave = new Elev(W + 4, T + 2);
  for (let u = 0; u < eave.w; u++) {
    const drop = T + (vnoise(u, 0, 4, 3) > 0.62 ? 1 : 0) - (u % 9 === 4 ? 1 : 0);
    for (let j = 0; j < drop; j++) eave.set(u, j, j === 0 ? THATCH[2] : j === drop - 1 ? THATCH[0] : noise2(u, j, 9) > 0.7 ? THATCH[2] : THATCH[1]);
    if (winter && u % 7 === 3) for (let j = 0; j < 2 + (u % 3); j++) eave.set(u, Math.min(T + 1, drop + j - 1), j ? BLUE[4] : WHITE[5]);
  }
  s.wallY(eave, -o, s.d + o, zE - T - 2);
  for (let u = 0; u < verge.w; u++) {
    const zt = rk(u), n = 7;
    for (let j = 0; j < n; j++) {
      const c = j === 0 ? (winter ? WHITE[4] : THATCH[3]) : winter && j < 3 ? WHITE[3] : j === n - 1 ? THATCH[0] : (j === 3 || noise2(u >> 1, j, 4) > 0.8) ? THATCH[2] : THATCH[1];
      verge.set(u, verge.h - zt + j, c);
    }
  }
  s.wallX(verge, s.w + o, s.d + o);

  // eyebrow dormer over the door
  const mid = 41, yf = D - 3, half = 16, z0 = H + 3, arch = (a) => z0 + 15 * (0.5 + 0.5 * Math.cos((Math.PI * a) / half));
  const main = (yp) => H + (D - yp) * 1.5;
  const plot = (xp, yp, z, c) => { const [a, b] = s.p(xp / 16, yp / 16, z); s.px.set(a, b, c); };
  for (let k = 13; k >= 0; k--) for (let u = -half; u <= half; u++) {
    const z = arch(u);
    if (z <= main(yf - k)) continue;
    const n = noise2(u, k >> 3, 77), t = 7 + (u < -4 ? 0 : u > 5 ? -2 : u > 11 ? -3 : 0) + (n < 0.16 ? -1 : n > 0.9 ? 1 : 0);
    const c = winter ? at(SNOW, u > 5 ? 7 : 10) : at(THATCH2, t);
    plot(mid + u, yf - k, z, c); plot(mid + u, yf - k, z - 1, c);
  }
  const dusk = new Set();                                        // its shade on the roof beside it
  for (let k = 0; k < 20; k++) for (let i = 0; i < 10 - k * 0.3; i++) {
    const yp = yf - k / 2, [a, b] = s.p((mid + 11 + i / 2 - k * 0.18) / 16, yp / 16, main(yp));
    if (main(yp) > arch(11 + i / 2 - k * 0.18)) dusk.add(b * s.px.w + a);
  }
  const soft = new Map((winter ? SNOW : THATCH2).map((c, i, r) => [pack(c), pack(r[Math.max(0, i - 1)])]));
  for (const q of dusk) s.px.d[q] = soft.get(s.px.d[q]) || s.px.d[q];
  const ey = new Elev(half * 2 + 1, 26);
  for (let i = 0; i < ey.w; i++) {
    const a = i - half, zt = Math.round(arch(a) - z0), low = Math.round(main(yf) - z0);
    for (let z = Math.max(0, low); z < zt; z++) {
      const j = zt - z;
      ey.set(i, 26 - z - 1, j <= 1 ? (winter ? WHITE[5] : THATCH[4]) : j === 2 ? (winter ? WHITE[3] : THATCH[2]) : j <= 4 ? THATCH[1] : j === 5 ? THATCH[0] : j === 6 ? WHITE[3] : WHITE[4]);
    }
  }
  win(ey, half - 5, 16, { cols: 3, rows: 1, ph: 4, frame: FR, lit, winter, sill: false, r: 9 });
  ey.rect(half - 6, 22, 13, 1, WOOD[1]);
  s.wallY(ey, (mid - half) / 16, yf / 16, z0);

  chimney(s, 1.125, s.d / 2 - 0.1875, H + rise - 5, 14, { size: 0.375, winter });
  s.box(37 / 16 - 0.06, s.d, 0, 0.7, 0.35, 2, { top: winter ? WHITE[5] : STONE[4], left: STONE[3], right: STONE[1] });
  s.vol([0, 0, s.w, s.d], 0, H - 4).vol([-0.1, -0.1, s.w + 0.1, s.d + 0.1], H - 4, H + rise, [-0.1, s.d / 2 - 0.02, s.w + 0.1, s.d / 2 + 0.02]);
  s.outline();

  // life along the wall
  tufts(s, [0, s.d + 0.06], [2.2, s.d + 0.06], 4, { winter, density: 0.62, flowers: [WHITE[5], YELLOW[3]] });
  tufts(s, [3, s.d + 0.06], [s.w, s.d + 0.06], 7, { winter, density: 0.62, flowers: [WHITE[5], PINK[3]] });
  tufts(s, [s.w + 0.06, s.d], [s.w + 0.06, 0], 9, { winter, density: 0.6 });
  if (!winter) {
    const hh = (x, h, r, n) => { const [a, b] = s.p(x, s.d + 0.16); hollyhock(s.px, a, b, h, r, n); };
    hh(1.02, 20, PINK, 1); hh(1.28, 16, RED, 2); hh(1.5, 22, YELLOW, 3); hh(3.72, 21, RED, 4); hh(3.98, 24, PINK, 5); hh(4.2, 17, PURPLE, 6);
    const [cx, cy] = s.p(s.w, 0.62);
    climber(s.px, cx, cy - 31, 11, 31, (a, b) => (b > 0.12 + Math.abs(a - 0.72) * 0.95 + vnoise(a * 9, 0, 3, 8) * 0.18 ? 0.86 : 0), 14, { bloom: PINK });
    s.prop(2.12, s.d + 0.42, 0, POT, LEG); s.prop(3.2, s.d + 0.42, 0, POT, { ...LEG, R: PINK[3], p: PINK[4] });
  } else { s.prop(2.12, s.d + 0.42, 0, POT_SNOW, LEG); s.prop(3.2, s.d + 0.42, 0, POT_SNOW, LEG); }
  s.prop(s.w + 0.3, s.d - 0.24, 0, winter ? ['.SSSS.', ...BARREL.slice(1)] : BARREL_WATER, LEG);
  return s.done();
}

// ---- lada: the red barn -----------------------------------------------------------------
function lada(w, d, { winter, lit }) {
  const s = new Site(w, d, 92, { l: 14, r: 14, b: 14 }), W = s.w * 16, D = s.d * 16, H = 25, k1 = 8;
  const zk = H + k1 * 2.5, R = zk + (W / 2 - k1);
  const prof = (t) => (t < k1 ? H + t * 2.5 : zk + (t - k1)), top = (u) => prof(Math.min(u + 0.5, W - u - 0.5));

  // long side in shade
  const e = new Elev(D, H);
  boards(e, 0, 0, D, H, FALU, 2, 3); footing(e, 0, D, 4, 21, 2);
  for (const x of [9, 28, 47]) win(e, x, 10, { cols: 2, rows: 2, ph: 2, frame: [WHITE[4], WHITE[3]], lit, winter });
  e.rect(0, 0, 3, H - 4, (i) => WHITE[i === 2 ? 2 : 4]); e.rect(D - 2, 0, 2, H - 4, WHITE[4]);
  e.shade(0, H, 1); e.shade(0, 9, 1);
  s.wallX(e, s.w, s.d);

  // gable towards the yard
  const f = new Elev(W, R), F = f.h, c = W / 2;
  boards(f, 0, 0, W, F, FALU, 2, 6);
  footing(f, 0, W, 4, 22, 3);
  f.rect(0, F - H - 1, W, 1, FALU[1]); f.rect(0, F - H, W, 1, FALU[3]);
  f.rect(0, F - H, 3, H - 4, (i) => WHITE[i === 2 ? 3 : 5]); f.rect(W - 3, F - H, 3, H - 4, (i) => WHITE[i === 0 ? 5 : 4]);
  // the opening, hay inside
  const ox = c - 9, ow = 18, oh = 21;
  f.rect(ox - 1, F - oh - 1, ow + 2, oh + 1, WHITE[4]);
  f.rect(ox, F - oh, ow, oh, (i, j) => {
    const heap = 8 + Math.round(4 * Math.sin(i * 0.33 + 0.4) + 2 * Math.sin(i * 0.9)), z = oh - j;
    if (z <= 1) return WOOD[2];
    if (z > heap) return lit ? (j < 3 ? WOOD[1] : j < 7 ? WOOD[2] : WOOD[3]) : j < 5 ? INK : j < 9 ? FALU[0] : WOOD[1];
    const n = noise2(i >> 1, j, 5);
    return at(STRAW, (z === heap ? 3 : z > heap - 3 ? 2 : 1) + (n > 0.75 ? 1 : n < 0.2 ? -1 : 0) + (lit ? 1 : 0));
  });
  f.mark(c, F - 9, lit ? 20 : 16, ORANGE[3]);
  if (lit) { f.rect(c + 3, F - oh + 1, 1, 4, INK); f.rect(c + 2, F - oh + 5, 3, 3, (i, j) => (j === 1 ? YELLOW[4] : ORANGE[3])); }
  const leaf = (x) => {
    f.rect(x, F - 21, 11, 19, (i, j) => (i === 10 || j === 18 ? WHITE[3] : i === 0 || j === 0 || j === 9 ? WHITE[5] : (i + 1) % 3 === 0 ? FALU[2] : FALU[3]));
    for (let i = 0; i < 9; i++) { f.set(x + 1 + i, F - 20 + Math.round(i * 0.88), WHITE[4]); f.set(x + 9 - i, F - 11 + Math.round(i * 0.88), WHITE[4]); }
    f.set(x + 5, F - 22, METAL[1]); f.rect(x + 11, F - 20, 1, 18, FALU[1]);
  };
  leaf(ox - 7); leaf(ox + ow - 4);
  f.rect(5, F - 23, W - 10, 1, METAL[1]); f.rect(5, F - 22, W - 10, 1, FALU[1]);
  // loft hatch with hoist
  const hy = F - 45;
  f.rect(c - 6, hy, 12, 13, (i, j) => (i === 0 || j === 0 ? WHITE[5] : i === 11 || j === 12 ? WHITE[3] : i % 3 === 0 ? FALU[2] : FALU[3]));
  for (let i = 0; i < 10; i++) { f.set(c - 5 + i, hy + 1 + i, WHITE[4]); f.set(c + 4 - i, hy + 1 + i, WHITE[4]); }
  f.rect(c - 2, F - 57, 4, 4, (i, j) => ((i === 0 || i === 3) && (j === 0 || j === 3) ? null : lit ? YELLOW[3] : INK));
  if (winter) f.rect(c - 6, hy + 12, 12, 1, WHITE[5]);
  f.map((x, y) => (F - y > top(x) ? 0 : undefined));
  for (let u = 0; u < W; u++) { const y = Math.ceil(F - top(u)); for (let j = 0; j < 7; j++) if (f.has(u, y + j)) f.set(u, y + j, dim(f.get(u, y + j), 1)); }
  s.wallY(f, 0, s.d);

  // roof
  const o = 0.125, kt = k1 / 16, tex = sheetTex(17, 2, { rust: 0.05, joint: 14 }), tex2 = sheetTex(18, 3, { rust: 0.05, joint: 17 });
  const snow = (t, n, m) => (winter ? snowTex(t, n, { base: 4, edge: 3, melt: m }) : t);
  const lip = new Elev(W + 4, R + 4);                            // closes the seam between roof and barge board
  for (let u = lip.w >> 1; u < lip.w; u++) { const t = lip.w - u - 0.5 - 2, zt = Math.floor(prof(t)); for (let j = -2; j < 2; j++) lip.set(u, lip.h - zt + j, winter ? SNOW[t < k1 ? 8 : 10] : METAL[t < k1 ? 2 : 3]); }
  s.wallY(lip, -o, s.d + o);
  s.slope('y', -o, s.d + o, s.w - kt, zk, s.w + o, H - 5, snow(tex, 5, 0.8));
  s.slope('y', -o, s.d + o, s.w / 2, R, s.w - kt, zk, winter ? snowTex(tex2, 8, { base: 5, edge: 0, melt: 2 }) : tex2);
  const v = new Elev(W + 4, R + 2);
  for (let u = 0; u < v.w; u++) {
    const t = Math.min(u + 0.5, v.w - u - 0.5) - 2, zt = Math.floor(prof(t)), n = t < k1 ? 5 : 3;
    for (let j = 0; j < n; j++) v.set(u, v.h - zt + j, winter && j < 2 ? SNOW[10] : j === n - 1 ? WHITE[2] : u < v.w / 2 ? WHITE[5] : WHITE[4]);
  }
  s.wallY(v, -o, s.d + o);

  // hoist beam under the ridge
  const [bx, by] = s.p(s.w / 2, s.d + o, R - 6);
  for (let i = 0; i < 7; i++) { const y = by + (i >> 1); s.px.set(bx - i, y - 1, winter ? WHITE[5] : WOOD[5]); s.px.set(bx - i, y, WOOD[3]); s.px.set(bx - i, y + 1, WOOD[1]); }
  for (let j = 0; j < 5; j++) s.px.set(bx - 5, by + 4 + j, STRAW[3]);
  s.px.text(bx - 6, by + 9, ['.k.', '..k', 'k.k', '.k.'], { k: METAL[4] });

  // weather vane: a cock on a rod
  const [vx, vy] = s.p(s.w / 2, s.d - 0.6, R);
  s.px.text(vx - 6, vy - 18, ['.........r...', 'gg.......GG..', 'gGg.....GGGy.', 'ggGg...gGg...', 'g.gGGGGGGg...', '...gGGGGg....', '....gggg.....', '......k......', '......k......', '..k...k...k..', 'nkkkkkkkkkkkn', '..k...k...k..', '......k......', '......k......', '......k......', '......k......', '......k......', '.....kkk.....'], { k: METAL[1], n: METAL[3], g: GOLD[1], G: GOLD[2], y: YELLOW[2], r: RED[3] });

  s.vol([0, 0, s.w, s.d], 0, H).vol([-o, -o, s.w + o, s.d + o], H - 4, zk, [kt, -o, s.w - kt, s.d + o]).vol([kt, -o, s.w - kt, s.d + o], zk, R, [s.w / 2, -o, s.w / 2 + 0.05, s.d + o]);
  s.outline();

  tufts(s, [0, s.d + 0.06], [0.6, s.d + 0.06], 4, { winter, density: 0.7 }); tufts(s, [2.9, s.d + 0.06], [s.w, s.d + 0.06], 5, { winter, density: 0.7 });
  tufts(s, [s.w + 0.06, s.d], [s.w + 0.06, 0], 12, { winter, density: 0.55, flowers: [YELLOW[3], WHITE[5]] });
  const [lx, ly] = s.p(s.w + 0.3, s.d - 1.0); ladder(s.px, lx, ly, 26);
  s.prop(3.24, s.d + 0.5, 0, WHEELBARROW, winter ? { ...LEG, L: SNOW[10], G: SNOW[10] } : LEG);
  s.prop(0.34, s.d + 0.3, 0, CAN, LEG); s.prop(0.66, s.d + 0.42, 0, CAN, LEG);
  return s.done();
}

// ---- shared house body: ridge along x, gable in shade on the right -----------------------
/** Height of a rake over its low end, in px, for column u of n. Paired with the shear in wallX so the line steps evenly. */
const rake = (u, n, pitch) => (u < n / 2 ? Math.floor(pitch * u) : Math.floor(pitch * (n - 1 - u) + 0.5));
/**
 * front(e) and gable(e) paint the two visible elevations (e.h = wall height, gable is taller).
 * pitch = px of rise per px of depth (1.5 steep, 0.5 low). verge = [light, dark] colour of the barge board.
 */
function gabled(s, { x = 0, y = 0, w = s.w, d = s.d, z = 0, H, pitch = 1.5, over = 0.125, front, gable, roof, snow = null, verge = [WHITE[4], WHITE[2]], vergeH = 3, fascia = [WHITE[4], WHITE[2]], lip = snow ? SNOW[10] : METAL[2] }) {
  const W = Math.round(w * 16), D = Math.round(d * 16), rise = (D / 2) * pitch, o = over, drop = Math.round(o * 16 * pitch), zE = z + H - drop;
  const g = new Elev(D, H + rise); gable(g, g.h - H);
  g.shade(0, g.h, 1);
  g.map((u, j) => (g.h - j > H + Math.min(u + 0.5, D - u - 0.5) * pitch ? 0 : undefined));
  for (let u = 0; u < D; u++) { const j0 = Math.ceil(g.h - H - Math.min(u + 0.5, D - u - 0.5) * pitch); for (let j = 0; j < 4 + vergeH; j++) if (g.has(u, j0 + j)) g.set(u, j0 + j, dim(g.get(u, j0 + j), 1)); }
  s.wallX(g, x + w, y + d, z);
  const f = new Elev(W, H); front(f);
  const hid = drop + Math.round(o * 16) + fascia.length;       // rows covered by the eave
  f.shade(0, hid + 2, 1); f.shade(0, hid, 1);
  s.wallY(f, x, y + d, z);
  const m = y + d / 2, R = z + H + rise, tex = snow ? snow(roof) : roof;
  const n = D + Math.round(o * 32), v = new Elev(n, H + rise + 2), under = new Elev(n, H + rise + 4), zt = (u) => zE - z + rake(u, n, pitch);
  for (let u = 0; u < n; u++) for (let j = -1; j < 2; j++) under.set(u, under.h - zt(u) + j, lip);   // closes the seam between roof and barge board
  s.wallX(under, x + w + o, y + d + o, z);
  if (pitch < 1) s.slope('x', x - o, x + w + o, m, R, y - o, zE, tex);
  s.slope('x', x - o, x + w + o, m, R, y + d + o, zE, tex);
  const e = new Elev(W + Math.round(o * 32), fascia.length);
  fascia.forEach((c, j) => e.rect(0, j, e.w, 1, c));
  s.wallY(e, x - o, y + d + o, zE - fascia.length);
  for (let u = 0; u < n; u++) for (let j = 0; j < vergeH; j++) v.set(u, v.h - zt(u) + j, snow && j === 0 ? SNOW[10] : j === vergeH - 1 ? verge[1] : verge[0]);
  s.wallX(v, x + w + o, y + d + o, z);
  s.vol([x, y, x + w, y + d], z, z + H).vol([x - o, y - o, x + w + o, y + d + o], zE, R, [x - o, m - 0.03, x + w + o, m + 0.03]);
  return { ridge: R, eave: zE, mid: m };
}
/** Solid of revolution seen in the iso view. rad(z) in px, tone(fx, z) -> colour, fx = -1 (left) .. 1 (right). */
function turned(s, cx, cy, z0, z1, rad, tone, facets = false) {
  const X = Math.floor(s.ox + (cx - cy) * 16), Y = Math.floor(s.oy + (cx + cy) * 8);
  for (let z = z0; z <= z1; z++) {
    const R = rad(z);
    for (let dx = -Math.floor(R); dx < Math.floor(R); dx++) {
      const f = Math.abs(dx + 0.5) / R, dep = facets ? (f < 0.707 ? 1 - f * 0.414 : (1 - f) * 2.414) : Math.sqrt(1 - f * f);
      const c = tone((dx + 0.5) / R, z, dx), y = Y + Math.round((dep * R) / 2) - z;
      if (c != null) { s.px.set(X + dx, y - 1, c); s.px.set(X + dx, y, c); }
    }
  }
}
const roundTone = (fx) => (fx < -0.8 ? 0 : fx < -0.25 ? 1 : fx < 0.3 ? 0 : fx < 0.72 ? -1 : -2);

// ---- silo ----------------------------------------------------------------------------------
function silo(w, d, { winter }) {
  const s = new Site(w, d, 84), c = s.w / 2, R = s.w * 11.3 - 1, H = 56;
  turned(s, c, c, 0, 3, () => R + 1, (fx) => at(STONE, 3 + roundTone(fx)));
  turned(s, c, c, 3, H, () => R, (fx, z, dx) => {
    const k = (z - 3) % 9;
    let t = 3 + roundTone(fx);
    if (k === 0) return at(METAL, t - 1);
    if (k === 1) return at(METAL, t + 1);
    const n = noise2(dx, Math.floor((z - 3) / 9), 6);           // rust runs down from the hoops
    if (n > 0.9 && k > 8 - (n - 0.9) * 60) return RUST[fx > 0.3 ? 0 : 1];
    return at(METAL2, t * 2 + (vnoise(dx, z, 6, 3) > 0.7 ? 1 : 0));
  });
  // dome in gores
  const dome = (z) => R * Math.sqrt(Math.max(0, 1 - ((z - H) / 12) ** 2));
  turned(s, c, c, H, H + 11, (z) => dome(z) + (z === H ? 1 : 0), (fx, z) => {
    if (z === H) return at(METAL, 2 + roundTone(fx));
    if (winter && z > H + 2) return at(SNOW, 10 + roundTone(fx) * 2);
    const seam = [-0.62, 0.02, 0.6].some((a) => Math.abs(fx - a) < 0.07);
    return at(METAL, 4 + roundTone(fx) - (seam ? 1 : 0));
  });
  turned(s, c, c, H + 11, H + 14, () => 3, (fx) => at(METAL, 3 + roundTone(fx)));
  if (winter) turned(s, c, c, H + 14, H + 15, () => 3, () => WHITE[5]);
  // caged ladder down the shaded side
  const [lx, ly] = s.p(c, c);
  for (let z = 4; z < H + 3; z++) {
    const y = ly + Math.round(R / 2) - 2 - z;
    s.px.set(lx + 5, y, METAL[1]); s.px.set(lx + 8, y - 1, METAL[0]);
    if (z % 3 === 0) { s.px.set(lx + 6, y, METAL[1]); s.px.set(lx + 7, y - 1, METAL[1]); }
  }
  s.volRound(c, c, R + 1, 0, H).volRound(c, c, R, H, H + 14, 4);
  s.outline();
  tuftsRound(s, c, c, R + 2, 3, { winter, density: 0.65, flowers: [WHITE[5]] });
  s.prop(0.3, s.d + 0.22, 0, winter ? ['.SSSS.', ...BARREL.slice(1)] : BARREL, LEG);
  return s.done();
}

// ---- pumphus ---------------------------------------------------------------------------------
function pumphus(w, d, { winter, lit }) {
  const s = new Site(w, d, 46, { r: 26, b: 14 }), W = s.w * 16;
  // the pressure pipe: out through the gable, down into the ground towards the pond
  const pipe = () => {
    const [x, y] = s.p(s.w, 0.56, 9), T = [LIMNA[5], LIMNA[4], LIMNA[3], LIMNA[2]], M = [METAL[4], METAL[3], METAL[2], METAL[1]];
    for (let i = 0; i < 14; i++) for (let j = 0; j < 4; j++) s.px.set(x + i, y + ((i + 1) >> 1) + j, T[j]);
    for (let j = 1; j < 10; j++) for (let i = 0; i < 4; i++) s.px.set(x + 11 + i, y + 6 + j + (i > 2 ? 0 : 1), T[i]);
    const ring = (a) => { for (let i = 0; i < 2; i++) for (let j = -1; j < 5; j++) s.px.set(x + a + i, y + ((a + i + 1) >> 1) + j, i ? M[Math.min(3, (j + 3) >> 1)] : M[Math.max(0, (j + 1) >> 1)]); };
    ring(0); ring(7);
    for (let i = -1; i < 5; i++) s.px.rect(x + 11 + i, y + 11 + (i > 2 ? 0 : 1), 1, 2, M[Math.max(0, Math.min(3, i))]);
  };
  gabled(s, {
    H: 21, pitch: 1.5,
    front: (e) => { boards(e, 0, 0, W, e.h, FALU, 2, 4); footing(e, 0, W, 3, 6, 3); e.rect(0, 0, 2, 18, WHITE[5]); e.rect(W - 2, 0, 2, 18, WHITE[4]); door(e, 4, 6, 9, 14, WHITE, 4, { glass: false, frame: WHITE[5] }); win(e, 15, 9, { cols: 1, rows: 2, ph: 2, lit, winter, r: 8 }); },
    gable: (e, y0) => { const D = e.w; boards(e, 0, 0, D, e.h, FALU, 2, 9); footing(e, 0, D, 3, 8, 3); e.rect(0, y0, 2, 18, WHITE[5]); e.rect(D - 2, y0, 2, 18, WHITE[4]); 
      // pressure gauge with its lamp
      e.ellipse(6.5, y0 + 8.5, 3.6, 3.6, METAL[1]); e.ellipse(6.5, y0 + 8.5, 2.6, 2.6, WHITE[5]); e.set(6, y0 + 8, INK); e.set(7, y0 + 7, RED[3]); e.set(8, y0 + 7, RED[3]);
      e.rect(12, y0 + 3, 4, 4, METAL[1]); e.rect(13, y0 + 4, 2, 2, YELLOW[4]);
    },
    roof: sheetTex(5, 2, { rust: 0.1, joint: 11 }), snow: winter ? (t) => snowTex(t, 4, { edge: 2 }) : null,
  });
  pipe();
  const [mx, my] = s.p(s.w, s.d, 14);                            // relight the lamp: walls in shade are dimmed as a whole
  for (const [i, j] of [[13, 0], [14, 0], [13, 1], [14, 1]]) s.px.set(mx + i, my - 7 + j, lit ? YELLOW[j ? 3 : 4] : PAL.leaf[j ? 4 : 5]);
  s.light(mx + 14, my - 6, 12, lit ? YELLOW[3] : LIMNA[5]);
  s.vol([s.w, 0.44, s.w + 0.8, 0.62], 0, 6);
  s.outline();
  tufts(s, [0, s.d + 0.06], [0.24, s.d + 0.06], 4, { winter, density: 0.8 }); tufts(s, [0.85, s.d + 0.06], [s.w, s.d + 0.06], 5, { winter, density: 0.75 });
  tufts(s, [s.w + 0.06, s.d], [s.w + 0.06, 0.75], 6, { winter, density: 0.7 }); tufts(s, [s.w + 0.6, 0.72], [s.w + 0.84, 0.62], 8, { winter, density: 0.95 });
  s.prop(1.1, s.d + 0.26, 0, BUCKET, LEG);
  return s.done();
}

// ---- kvarn: smock mill -------------------------------------------------------------------------
const MILL_FRAMES = 8;
const towers = new Map();
function kvarn(w, d, { winter, lit, frame }) {
  const key = `${w}|${d}|${winter}|${lit}`;
  if (!towers.has(key)) towers.set(key, millTower(w, d, { winter, lit }));
  const t = towers.get(key), s = Object.assign(Object.create(Site.prototype), t.s, { px: new Px(t.s.px.w, t.s.px.h) });
  s.px.d.set(t.s.px.d);
  return millSails(s, t.hub, winter, frame);
}
function millTower(w, d, { winter, lit }) {
  const s = new Site(w, d, 128, { l: 26, r: 26, b: 12 }), c = s.w / 2, B = 21, H0 = 18, H1 = 66;
  const facet = (fx) => (fx < -0.707 ? 0 : fx < 0 ? 1 : fx < 0.707 ? 0 : -1);
  // stone base, limewashed
  turned(s, c, c, 0, H0, () => B, (fx, z, dx) => (z < 4 ? at(STONE, 3 + facet(fx) - (dx % 5 === 0 ? 1 : 0)) : at(WHITE2, 8 + facet(fx) * 2 - (vnoise(dx, z, 5, 3) > 0.7 ? 1 : 0))), true);
  const [X, Y] = s.p(c, c);
  // door in the lit facet
  const de = new Elev(9, 15); door(de, 0, 0, 9, 15, LIMNA, 4, { glass: false, split: true, frame: WHITE[5] });
  for (let u = 0; u < 9; u++) for (let j = 0; j < 15; j++) if (de.has(u, j)) s.px.set(X - 12 + u, Y + 8 - 14 + j + (u >> 2), de.get(u, j));
  // shingled smock
  const rad = (z) => 18.5 - ((z - H0) / (H1 - H0)) * 7.5;
  turned(s, c, c, H0, H1, rad, (fx, z, dx) => {
    const edge = Math.abs(Math.abs(fx) - 0.707) < 0.045 || Math.abs(fx) < 0.035, k = (z - H0) % 4, row = Math.floor((z - H0) / 4), f = facet(fx);
    if (edge) return at(WOOD, 3 + f);
    if (k === 0) return at(WOOD, 1 + f);
    const n = noise2((dx + row) >> 1, row, 5);
    return at(WOOD, 2 + f + (n > 0.86 ? 1 : 0) - (n < 0.1 ? 1 : 0));
  }, true);
  // little windows
  const wnd = (dx, z, k) => { const y = Y + 7 - z; s.px.rect(X + dx - 1, y - 1, 5, 7, k ? WHITE[4] : WHITE[5]); s.px.rect(X + dx, y, 3, 5, (i, j) => (lit ? YELLOW[j < 2 ? 4 : 3] : j < 2 ? WATER[1] : WATER[2])); s.px.rect(X + dx, y + 2, 3, 1, WHITE[4]); s.light(X + dx + 1, y + 2, 10); };
  wnd(-8, 34, 0); wnd(-6, 52, 0); wnd(5, 40, 1);
  // gallery
  turned(s, c, c, H0 - 2, H0 + 1, () => 25, (fx, z) => at(WOOD, z > H0 ? 4 + (fx > 0.5 ? -1 : 0) : 2 + (fx > 0.3 ? -1 : 0)), true);
  for (let dx = -24; dx <= 24; dx++) {
    const f = Math.abs(dx) / 25, dep = f < 0.707 ? 1 - f * 0.414 : (1 - f) * 2.414, y = Y + Math.round((dep * 25) / 2) - H0 - 1, dark = dx > 12 ? 1 : 0;
    if (dx % 6 === 0) for (let j = 1; j < 7; j++) s.px.set(X + dx, y - j, WOOD[3 - dark]);
    s.px.set(X + dx, y - 7, winter ? WHITE[5] : WOOD[5 - dark]); s.px.set(X + dx, y - 4, WOOD[3 - dark]);
  }
  // cap
  const cap = (z) => 13.5 * Math.pow(Math.max(0, 1 - ((z - H1) / 15) ** 2), 0.6);
  turned(s, c, c, H1 - 1, H1 + 14, (z) => (z < H1 + 1 ? 14 : cap(z)), (fx, z) => {
    if (z < H1 + 1) return at(WHITE, 4 + facet(fx));
    if (winter && z > H1 + 4) return at(SNOW, 10 + roundTone(fx) * 2);
    return at(LIMNA, 3 + roundTone(fx) + (z > H1 + 11 ? 1 : 0) - ((z - H1) % 4 === 0 ? 1 : 0));
  });
  s.px.rect(X - 1, Y - H1 - 17, 2, 4, GOLD[2]); s.px.set(X - 1, Y - H1 - 18, GOLD[3]);
  s.volRound(c, c, B, 0, H0).volRound(c, c, 19, H0, H1, 12).volRound(c, c, 13, H1, H1 + 14, 4);
  s.outline();
  tuftsRound(s, c, c, B + 1, 3, { winter, density: 0.65, flowers: [YELLOW[3], WHITE[5]], to: -0.62 }); tuftsRound(s, c, c, B + 1, 4, { winter, density: 0.65, flowers: [PURPLE[3]], from: -0.05, to: 0.95 });
  return { s, hub: [X - 6, Y - H1 + 1] };
}
/** Sails are sampled per pixel, so every frame keeps the same weight. */
function millSails(s, [hx, hy], winter, frame) {
  const sail = new Px(s.px.w, s.px.h), a0 = (frame / MILL_FRAMES) * (Math.PI / 2) + 0.2, L = 45;
  for (let y = -L - 2; y <= L + 2; y++) for (let x = -L; x <= L; x++) {
    const px = x / 0.93, py = y - x * 0.16;                    // the disc is turned a little to the left
    const r = Math.hypot(px, py);
    if (r > L) continue;
    for (let q = 0; q < 4; q++) {
      const a = a0 + (q * Math.PI) / 2, u = px * Math.cos(a) + py * Math.sin(a), v = -px * Math.sin(a) + py * Math.cos(a);
      if (u < 0) continue;
      let col = null;
      if (Math.abs(v) < 1) col = v < 0 ? WOOD[5] : WOOD[3];
      else if (u > 10 && v > 0 && v < 9) {
        const k = (u - 10) % 5.6;
        if (v > 8 || k < 1.1 || u > L - 1.2) col = WOOD[4];
        else if (q !== 1 || u < 26) col = winter ? null : k < 2.2 ? CREAM[1] : CREAM[2];   // one sail is reefed
      } else if (u > 10 && v < 0 && v > -2.4) col = WOOD[4];
      if (col) sail.set(hx + x, hy + y, col);
    }
  }
  selout(sail);
  sail.ellipse(hx + 0.5, hy + 0.5, 3, 3, (dx, dy) => (dx + dy < -0.3 ? GOLD[2] : dx + dy > 0.6 ? WOOD[1] : WOOD[3]));
  s.px.blit(sail, 0, 0);
  return s.done({ frames: MILL_FRAMES });
}

// ---- grannhus: Bengt-Åke's brick house ------------------------------------------------------------
function grannhus(w, d, { winter, lit }) {
  const s = new Site(w, d, 84, { b: 18 }), W = s.w * 16, B = fine([STRAW[0], THATCH[2], STRAW[2], THATCH[4], CREAM[1]]);
  const wo = { lit, winter, frame: [WHITE[5], WHITE[3]], curtain: true };
  const r = gabled(s, {
    H: 29, pitch: 1.5,
    front: (e) => {
      bricks(e, 0, 0, W, e.h, B, 5, 4); footing(e, 0, W, 3, 6, 2);
      e.rect(0, 24, W, 1, B[3]);
      win(e, 5, 12, { ...wo, cols: 3 }); win(e, 21, 12, { ...wo, cols: 3 }); win(e, 51, 12, { ...wo, cols: 3 });
      door(e, 37, 10, 9, 17, GREEN, 2, { lit, frame: WHITE[5] });
      e.rect(47, 13, 2, 3, (i, j) => (j === 0 ? METAL[1] : lit ? YELLOW[4] : WHITE[5])); e.mark(48, 14, 10);
    },
    gable: (e, y0) => {
      bricks(e, 0, 0, e.w, e.h, B, 5, 9); footing(e, 0, e.w, 3, 8, 2); e.rect(0, y0 - 2, e.w, 1, B[3]); e.rect(0, y0 + 24, e.w, 1, B[3]);
      win(e, 5, y0 + 9, { ...wo, cols: 3 }); win(e, 25, y0 + 9, { ...wo, cols: 3 }); win(e, 16, y0 - 13, { ...wo, ph: 2, r: 9 });
    },
    lip: winter ? SNOW[10] : TILE[2], roof: pantileTex(12), snow: winter ? (t) => snowTex(t, 9, { edge: 3 }) : null,
  });
  // porch roof on two brackets, step
  s.slope('x', 2.18, 3.02, s.d, 25, s.d + 0.3125, 20, winter ? () => WHITE[5] : pantileTex(3));
  s.wallY(new Elev(14, 2).rect(0, 0, 14, 2, (i, j) => (j ? WHITE[2] : WHITE[4])), 2.1875, s.d + 0.3125, 18);
  s.box(2.3, s.d, 0, 0.6, 0.3, 2, { top: winter ? WHITE[5] : STONE[4], left: STONE[3], right: STONE[1] });
  chimney(s, 2.75, r.mid - 0.1875, r.ridge - 5, 11, { size: 0.375, winter, base: 2 });
  // clipped hedges either side of the path
  const hedge = (x0, x1, y) => {
    const leafy = (n, t) => (i, j) => at(LEAF, t + (vnoise(i, j, 3, n) > 0.62 ? 1 : 0) - (vnoise(i, j, 3, n + 5) > 0.75 ? 1 : 0));
    s.box(x0, y, 0, x1 - x0, 0.3125, 9, { top: winter ? WHITE[5] : leafy(3, 3), left: (i, j) => leafy(4, 2)(i, j), right: leafy(6, 1) });
    s.vol([x0, y, x1, y + 0.3125], 0, 8);
  };
  hedge(0, 2, s.d + 0.375); hedge(3.1875, s.w, s.d + 0.375);
  s.outline();
  tufts(s, [s.w + 0.06, s.d], [s.w + 0.06, 0], 9, { winter, density: 0.4 });
  s.prop(s.w, 1.31, 15, ['..nNN...', '.nNNNN..', 'nNNSNNm.', 'NNSNkNm.', 'NNNNNkm.', 'nNNNNmk.', '.nNNmm..', '..nmmMM.', '......M.'], LEG);      // the dish, aimed at the football
  s.prop(2.02, s.d + 0.98, 0, winter ? ['.r..', '.R..', 'rRr.', 'SPS.', 'sSs.', 'cCc.', 'cCc.', 'k.k.'] : ['.r..', '.R..', 'rRr.', 'sPs.', 'SSs.', 'cCc.', 'cCc.', 'k.k.'], LEG);   // garden gnome
  return s.done();
}

// ---- grannlada: machine hall -------------------------------------------------------------------------
function grannlada(w, d, { winter, lit }) {
  const s = new Site(w, d, 50, { b: 14 }), W = s.w * 16, D = s.d * 16;
  const metalWall = (e, x0, y0, wd, h, t) => e.rect(x0, y0, wd, h, (i, j) => at(METAL2, t * 2 - (i % 4 === 3 ? 2 : 0) + (i % 4 === 0 ? 1 : 0)));
  gabled(s, {
    H: 30, pitch: 0.5, over: 0.125, vergeH: 3, verge: [RED[2], RED[1]], fascia: [RED[2], RED[1]],
    front: (e) => {
      metalWall(e, 0, 0, W, e.h, 3); e.rect(0, e.h - 4, W, 4, (i, j) => (j === 0 ? STONE[4] : STONE[3]));
      // two rolling gates, one half up with the big red thing behind it
      e.rect(4, 9, 18, 21, (i, j) => (i === 0 || i === 17 || j === 0 ? METAL[1] : j % 3 === 0 ? METAL[3] : METAL[4]));
      e.rect(26, 9, 18, 21, (i, j) => (i === 0 || i === 17 || j === 0 ? METAL[1] : j < 7 ? (j % 3 === 0 ? METAL[3] : METAL[4]) : lit ? (j < 10 ? WOOD[2] : WOOD[3]) : j < 10 ? INK : METAL[0]));
      e.rect(29, 19, 12, 7, (i, j) => (j === 0 ? RED[3] : j < 5 ? RED[2] : RED[1])); e.rect(30, 20, 3, 2, YELLOW[4]); e.rect(37, 20, 3, 2, YELLOW[4]); e.rect(33, 21, 4, 3, METAL[1]);
      e.rect(28, 24, 4, 6, INK); e.rect(38, 24, 4, 6, INK); e.rect(29, 26, 2, 2, YELLOW[2]); e.rect(39, 26, 2, 2, YELLOW[2]);
      e.mark(35, 20, 16);
    },
    gable: (e) => {
      metalWall(e, 0, 0, D, e.h, 3); e.rect(0, e.h - 4, D, 4, (i, j) => (j === 0 ? STONE[4] : STONE[3]));
      door(e, 5, e.h - 19, 8, 17, METAL, 3, { glass: true, lit, frame: WHITE[4] }); win(e, 20, e.h - 19, { cols: 4, rows: 1, ph: 4, pw: 3, lit, winter, r: 12 });
    },
    roof: sheetTex(31, 3, { rust: 0, joint: 60 }), snow: winter ? (t) => snowTex(t, 3, { edge: 2, melt: 2 }) : null,
  });
  s.outline();
  // diesel tank on legs
  const t = new Px(s.px.w, s.px.h), [tx, ty] = s.p(s.w + 0.42, 0.8);
  t.rect(tx - 5, ty - 5, 1, 5, METAL[0]); t.rect(tx + 5, ty - 8, 1, 5, METAL[0]);
  for (let i = 0; i < 13; i++) for (let j = 0; j < 8; j++) t.set(tx - 6 + i, ty - 12 + j - (i >> 1) + 1, j === 0 ? (winter ? WHITE[5] : GREEN[4]) : j < 4 ? GREEN[3] : j < 6 ? GREEN[2] : GREEN[1]);
  selout(t); s.px.blit(t, 0, 0); s.vol([s.w + 0.2, 0.4, s.w + 0.6, 1.1], 0, 10);
  tufts(s, [0, s.d + 0.06], [0.2, s.d + 0.06], 4, { winter, density: 0.9 }); tufts(s, [s.w + 0.06, s.d], [s.w + 0.06, 1.2], 6, { winter, density: 0.6 });
  s.prop(1.52, s.d + 0.3, 0, ['.kkkk.', 'kmkkmk', 'kkmmkk', '.kkkkm', 'kmkkmk', 'kkmmkk', '.kkkk.'], LEG);     // two old tyres
  return s.done();
}

// ---- kyrka ---------------------------------------------------------------------------------------------
/** Trappgavel: a stack of boxes that narrows step by step. face 'y' looks towards +y, 'x' towards +x. */
function stepGable(s, face, a0, a1, b, z, step, h, thick, winter) {
  for (let i = 0; a1 - a0 - 2 * i * step > 0.05; i++) {
    const p = a0 + i * step, n = a1 - a0 - 2 * i * step, col = { top: winter ? WHITE[5] : TILE[2], left: WHITE[4], right: WHITE2[5] };
    if (face === 'y') s.box(p, b - thick, z + i * h, n, thick, h, col); else s.box(b - thick, p, z + i * h, thick, n, h, col);
  }
}
function kyrka(w, d, { winter, lit }) {
  const s = new Site(w, d, 92, { b: 14 }), sn = (n) => (winter ? (t) => snowTex(t, n, { edge: 1, melt: 2 }) : null), wrap = (t, n) => (winter ? sn(n)(t) : t);
  const wall = (e, seed) => { plaster(e, 0, 0, e.w, e.h, seed); footing(e, 0, e.w, 2, seed, 3); return e; };
  const arch = (e, x, y, wd, h, r = 9) => { e.rect(x - 1, y, wd + 2, h + 1, WHITE[5]); e.rect(x, y - 1, wd, 1, WHITE[5]); e.rect(x, y, wd, h, (i, j) => (j === 0 && wd > 2 && (i === 0 || i === wd - 1) ? null : lit ? (j < h - 2 ? YELLOW[4] : YELLOW[3]) : i === 0 && j < 3 ? WATER[2] : WATER[0])); e.mark(x + wd / 2, y + h / 2, r); };
  const m = s.d / 2;
  // tower
  const T = { x1: 1.25, y0: 0.25, y1: 1.75, H: 50 };
  const tx = wall(new Elev(24, T.H), 4); arch(tx, 7, 8, 3, 7); arch(tx, 14, 8, 3, 7); tx.shade(0, T.H, 1); s.wallX(tx, T.x1, T.y1);
  const ty = wall(new Elev(20, T.H), 5); arch(ty, 5, 8, 3, 7); arch(ty, 12, 8, 3, 7); arch(ty, 8, 30, 3, 6);
  ty.rect(0, 22, 20, 1, WHITE[3]);
  s.wallY(ty, 0, T.y1);
  stepGable(s, 'y', 0, T.x1, T.y0 + 0.1875, T.H, 0.125, 4, 0.1875, winter);
  s.slope('y', T.y0 + 0.1, T.y1 - 0.12, T.x1 / 2, T.H + 15, T.x1 + 0.0625, T.H - 1.5, wrap(pantileTex(4, 2), 5));
  stepGable(s, 'y', 0, T.x1, T.y1, T.H, 0.125, 4, 0.1875, winter);
  const [kx, ky] = s.p(T.x1 / 2, T.y1, T.H + 5);                 // clock
  s.px.ellipse(kx, ky, 3, 3, INK); s.px.set(kx - 1, ky - 1, GOLD[2]); s.px.set(kx - 1, ky - 2, GOLD[2]); s.px.set(kx, ky - 1, GOLD[2]);
  // weather cock over the tower
  const [cx, cy] = s.p(T.x1 / 2, m, T.H + 18);
  s.px.text(cx - 2, cy - 7, ['..g..', '.ggg.', '..g..', '..k..', '..k..', '..k..', '..k..'], { g: GOLD[2], k: METAL[0] });
  // nave and chancel
  const long = (x0, x1, y0, y1, H, n, k) => {
    const D = Math.round((y1 - y0) * 16), W = Math.round((x1 - x0) * 16), ym = (y0 + y1) / 2, rise = (D / 2) * 1.5;
    const f = wall(new Elev(W, H), n); for (const x of k) arch(f, x, 9, 3, 8); f.shade(0, 7, 1); s.wallY(f, x0, y1);
    const g = wall(new Elev(D, H), n + 1); arch(g, (D >> 1) - 1, 6, 3, 8); g.shade(0, H, 1); s.wallX(g, x1, y1);
    s.slope('x', x0, x1 - 0.12, ym, H + rise, y1 + 0.0625, H - 1.5, wrap(pantileTex(n), n));
    stepGable(s, 'x', y0, y1, x1, H, 0.125, 4, 0.1875, winter);
    s.vol([x0, y0, x1, y1], 0, H).vol([x0, y0, x1, y1], H, H + rise, [x0, ym - 0.02, x1, ym + 0.02]);
  };
  s.vol([0, T.y0, T.x1, T.y1], 0, T.H + 4).vol([0, T.y0, T.x1, T.y1], T.H + 4, T.H + 17, [0.55, T.y0, 0.7, T.y1]);
  long(T.x1, 2.875, 0.25, 1.75, 25, 11, [17, 21].slice(0, 1));
  long(2.875, s.w, 0.5, 1.5, 19, 14, [4]);
  // porch
  const pf = wall(new Elev(10, 11), 19); pf.rect(3, 3, 4, 7, (i, j) => (j === 0 && (i === 0 || i === 3) ? null : WOOD[i === 0 ? 2 : 1]));
  const pg = wall(new Elev(5, 11), 20); pg.shade(0, 11, 1);
  s.wallX(pg, 2.0625, 2.0625); s.wallY(pf, 1.4375, 2.0625);
  stepGable(s, 'y', 1.4375, 2.0625, 2.0625, 11, 0.125, 3, 0.125, winter);
  s.outline();
  tufts(s, [0, 1.8], [1.4, 1.82], 5, { winter, density: 0.6 }); tufts(s, [2.1, 1.82], [s.w, 1.56], 6, { winter, density: 0.6 });
  for (const [x, y] of [[2.62, 2.06], [3.1, 1.98], [0.55, 2.14]]) s.prop(x, y, 0, winter ? ['.SSS.', 'Seenm', 'nennm', 'nenmm', 'SSSSS'] : ['.nnM.', 'nnnMm', 'nmmMm', 'nnnMm', 'LnMLm'], LEG);
  return s.done();
}

// ---- busskur ------------------------------------------------------------------------------------------
function busskur(w, d, { winter }) {
  const s = new Site(w, d, 46, { l: 18, r: 14 }), W = s.w * 16, D = s.d * 16, H = 25, GL = '#93c6e266', GH = '#d6d9dc88';
  // it opens towards the road (away from us): seen from behind through its panes
  s.box(0, 0, 0, s.w, s.d, 1, { top: STONE[3], left: STONE[2], right: STONE[1] });
  s.box(0.12, 0.42, 6, s.w - 0.3, 0.2, 2, { top: WOOD[4], left: WOOD[3], right: WOOD[2] });
  const pane = (e, t) => {
    e.rect(0, 0, e.w, e.h, (i, j) => (i === 0 || i === e.w - 1 || j < 3 || i === e.w >> 1 ? LIMNA[t] : j > e.h - 9 ? ((i % 3 === 2) ? LIMNA[t - 1] : LIMNA[t]) : (i + j) % 11 < 2 ? GH : GL));
    return e;
  };
  s.wallX(pane(new Elev(D, H), 2), s.w, s.d); s.wallY(pane(new Elev(W, H), 4), 0, s.d);
  s.box(-0.125, -0.125, H, s.w + 0.25, s.d + 0.25, 2, { top: winter ? WHITE[5] : (i, j) => (j < 2 ? LIMNA[5] : LIMNA[4]), left: LIMNA[3], right: LIMNA[1] });
  s.vol([0, 0, s.w, s.d], 20, H + 2);
  // bus stop sign
  const [x, y] = s.p(-0.35, s.d + 0.1);
  s.px.rect(x, y - 33, 1, 34, METAL[3]); s.px.rect(x + 1, y - 33, 1, 34, METAL[1]);
  s.px.rect(x - 4, y - 38, 10, 10, (i, j) => (i === 0 || j === 0 || i === 9 || j === 9 ? YELLOW[4] : BLUE[2]));
  s.px.text(x - 3, y - 36, ['........', 'YYYYYYY.', 'YaYaYaaY', 'YYYYYYYY', 'yyyyyyyy', '.k...k..'], { Y: YELLOW[3], a: BLUE[1], y: YELLOW[2], k: WHITE[5] });   // a little bus
  s.outline();
  tufts(s, [0, s.d + 0.06], [s.w, s.d + 0.06], 4, { winter, density: 0.55, flowers: [WHITE[5], PURPLE[3]] });
  return s.done();
}

// ---- torp ------------------------------------------------------------------------------------------------
function torp(w, d, { winter, lit }) {
  const s = new Site(w, d, 66, { b: 14 }), W = s.w * 16, wo = { lit, winter, curtain: true };
  const r = gabled(s, {
    H: 24, pitch: 1.5,
    front: (e) => {
      boards(e, 0, 0, W, e.h, FALU, 2, 44); footing(e, 0, W, 3, 6, 3); e.rect(0, 0, 2, 21, WHITE[5]); e.rect(W - 2, 0, 2, 21, WHITE[4]);
      win(e, 5, 10, { ...wo, ph: 2 }); win(e, 28, 10, { ...wo, ph: 2 }); door(e, 16, 8, 9, 15, BLUE, 3, { lit, frame: WHITE[5] });
    },
    gable: (e, y0) => { boards(e, 0, 0, e.w, e.h, FALU, 2, 45); footing(e, 0, e.w, 3, 8, 3); e.rect(0, y0, 2, 21, WHITE[5]); e.rect(e.w - 2, y0, 2, 21, WHITE[4]); win(e, 10, y0 + 7, { ...wo, ph: 2 }); win(e, 11, y0 - 8, { ...wo, cols: 1, rows: 1, pw: 4, ph: 4, r: 8 }); },
    lip: winter ? SNOW[10] : TILE[2], roof: pantileTex(21), snow: winter ? (t) => snowTex(t, 14, { edge: 3 }) : null,
  });
  chimney(s, 1.0, r.mid - 0.1875, r.ridge - 5, 11, { size: 0.375, winter, r: WHITE, base: 4 });
  s.box(1.02, s.d, 0, 0.54, 0.25, 2, { top: winter ? WHITE[5] : WOOD[4], left: WOOD[3], right: WOOD[1] });
  s.outline();
  tufts(s, [0, s.d + 0.06], [0.95, s.d + 0.06], 4, { winter, density: 0.7, flowers: [WHITE[5], YELLOW[3]] }); tufts(s, [1.7, s.d + 0.06], [s.w, s.d + 0.06], 5, { winter, density: 0.7, flowers: [PINK[3]] });
  tufts(s, [s.w + 0.06, s.d], [s.w + 0.06, 0], 9, { winter, density: 0.6 });
  if (!winter) {
    const [a, b] = s.p(1.72, s.d + 0.14); hollyhock(s.px, a, b, 18, PINK, 5);
    const [e, f] = s.p(0.8, s.d + 0.14); hollyhock(s.px, e, f, 15, YELLOW, 8);
  }
  s.prop(s.w + 0.42, 0.7, 0, winter ? ['...SSSSSS..', '..SsSsSsS..', '.bBWbBWbBW.', '.wbBWbBWbBw', '.BWbBWbBWbw'] : ['....bB.bB..', '..bBWbBWb..', '.bBWbBWbBW.', '.wbBWbBWbBw', '.BWbBWbBWbw'], LEG);   // wood pile
  return s.done();
}

// ---- things the player buys, and small props -------------------------------------------------------------
const crate = (s, x, y, z, w, d, fill, seed) => {
  s.box(x, y, z, w, d, 4, { left: (i, j) => (j === 2 ? WOOD[2] : WOOD[4]), right: (i, j) => (j === 2 ? WOOD[0] : WOOD[2]), top: (i, j) => { const n = noise2(i, j, seed); return at(fill, n > 0.7 ? 4 : n > 0.3 ? 3 : 2); } });
};
function butik(w, d, { winter, lit }) {
  const s = new Site(w, d, 52, { l: 16, r: 14, b: 16 }), W = s.w * 16;
  const post = (x, y, h) => s.box(x, y, 0, 0.125, 0.125, h, { top: WOOD[4], left: WOOD[4], right: WOOD[2] });
  // back wall with shelves
  const b = new Elev(W, 30); boards(b, 0, 0, W, 30, WOOD, 3, 5, 5);
  for (const y of [9, 17]) { b.rect(1, y, W - 2, 1, WOOD[5]); b.rect(1, y + 1, W - 2, 1, WOOD[1]); }
  for (let i = 0; i < 9; i++) { const c = [RED, ORANGE, GREEN, PURPLE, YELLOW][i % 5]; b.rect(3 + i * 3, 14, 2, 3, (u, v) => (v === 0 ? WHITE[4] : c[u ? 2 : 3])); }   // jars of jam
  b.shade(0, 9, 1); if (lit) b.mark(W / 2, 12, 18);
  s.wallY(b, 0, 0.125);
  post(0, 0, 32); post(s.w - 0.125, 0, 32);
  const side = new Elev(12, 12); boards(side, 0, 0, 12, 12, WOOD, 2, 8); s.wallX(side, s.w, 0.8125);
  // counter and crates stepping down towards the customer
  s.box(0.0625, 0.4375, 0, s.w - 0.125, 0.375, 11, { top: WOOD[5], left: (i, j) => (i % 5 === 4 ? WOOD[2] : j > 8 ? WOOD[2] : WOOD[3]), right: WOOD[1] });
  const veg = winter ? [[STRAW, 1], [ORANGE, 2], [TILE, 3], [LEAF, 4]] : [[RED, 1], [ORANGE, 2], [LEAF, 3], [YELLOW, 4]];
  veg.forEach(([c, n], i) => crate(s, 0.0625 + i * 0.375 + (i ? 0.0625 * i : 0), 0.5, 11, 0.3125, 0.3125, c, n));
  crate(s, 0.125, 0.875, 0, 0.5, 0.3125, winter ? TILE : GREEN, 7); crate(s, 0.75, 0.875, 0, 0.5, 0.3125, winter ? ORANGE : PINK, 8);
  post(0, 0.9375, 26); post(s.w - 0.125, 0.9375, 26);
  // awning
  const str = (iu) => (Math.floor(iu / 5) % 2 ? 1 : 0);
  s.slope('x', -0.125, s.w + 0.125, -0.0625, 38, 1.1875, 26, (iu, iv, span, x, y, u) => (winter && iv < span - 4 ? at(SNOW, vnoise(iu, iv, 7, 2) < 0.4 ? 8 : 10) : str(u) ? (iv > span - 5 ? WHITE[4] : WHITE[5]) : iv > span - 5 ? LIMNA[3] : LIMNA[4]));
  const va = new Elev(W + 4, 5);
  for (let u = 0; u < va.w; u++) { const k = u % 5, h = k === 0 || k === 4 ? 3 : 4; for (let j = 0; j < h; j++) va.set(u, j, str(u) ? WHITE[j ? 3 : 4] : LIMNA[j ? 2 : 3]); }
  s.wallY(va, -0.125, 1.1875, 21);
  s.vol([0, 0, s.w, 0.9], 0, 12).vol([-0.1, 0, s.w + 0.1, 1.18], 24, 34);
  s.outline();
  // hand painted sign and a pumpkin
  s.prop(-0.22, 1.12, 0, ['.wwwwwwwww.', '.wkkkkkkkw.', '.wkSSkSSkw.', '.wkkkkkkkw.', '.wkkGkkkkw.', '.wkOOOOkkw.', '.wkkkkkkkw.', '.wkSSSkSkw.', '.wwwwwwwww.', '.w.......w.', 'w.........w'], { ...LEG, w: WOOD[4], k: LIMNA[1] });
  if (!winter) { s.prop(s.w + 0.16, 0.86, 0, ['...L...', '.OoOo..', 'OOoOoo.', 'OOoOoo.', '.OoOo..'], LEG); s.prop(1.46, 1.42, 0, POT, LEG); }
  tufts(s, [0, 1.24], [0.1, 1.24], 4, { winter, density: 0.9 });
  return s.done();
}
function bikupor(w, d, { winter }) {
  const s = new Site(w, d, 30, { b: 12 });
  [[YELLOW, 3], [BLUE, 3], [PINK, 3]].forEach(([c, t], i) => {
    const x = 0.0625 + i * 0.75, y = 0.125, n = 0.4375;
    for (const [a, b] of [[0, 0], [n - 0.0625, 0], [0, n - 0.0625], [n - 0.0625, n - 0.0625]]) s.box(x + a, y + b, 0, 0.0625, 0.0625, 3, { top: WOOD[2], left: WOOD[3], right: WOOD[1] });
    s.box(x - 0.0625, y, 3, n + 0.125, n + 0.0625, 1, { top: WOOD[4], left: WOOD[3], right: WOOD[1] });
    const two = i !== 2, h = two ? 12 : 8;
    s.box(x, y, 4, n, n, h, { left: (u, v) => (two && v === 5 ? at(c, t - 1) : v === h - 1 ? at(c, t - 1) : u === 0 ? at(c, t + 1) : c[t]), right: (u, v) => (two && v === 5 ? at(c, t - 2) : at(c, t - 1)), top: c[4] });
    const [a, b] = s.p(x + n / 2, y + n, 5); s.px.rect(a - 1, b - 1, 3, 1, INK); s.px.set(a - 2, b - 1, INK);
    s.box(x - 0.0625, y - 0.0625, 4 + h, n + 0.125, n + 0.125, 2, { top: (u, v) => (u % 4 === 3 ? METAL[2] : METAL[3]), left: METAL[2], right: METAL[1] });
    if (winter) s.box(x - 0.0625, y - 0.0625, 6 + h, n + 0.125, n + 0.125, 2, { top: WHITE[5], left: WHITE[4], right: WHITE[2] });
    s.vol([x, y, x + n, y + n], 0, 4 + h);
  });
  s.outline();
  if (!winter) tufts(s, [0, s.d + 0.02], [s.w, s.d + 0.02], 5, { density: 0.75, flowers: [WHITE[5], PURPLE[3], YELLOW[3]] });
  if (!winter) for (const [x, y, z] of [[0.3, 0.9, 13], [0.95, 0.95, 21], [1.5, 0.6, 25], [2.2, 0.7, 13], [1.35, 1.0, 9]]) { const [a, b] = s.p(x, y, z); s.px.set(a, b, YELLOW[3]); s.px.set(a + 1, b, INK); s.px.set(a, b - 1, WHITE[5]); }
  return s.done();
}
function honshus(w, d, { winter, lit }) {
  const s = new Site(w, d, 44, { l: 18, b: 14 }), W = s.w * 16;
  for (const [x, y] of [[0, 0], [s.w - 0.125, 0], [0, s.d - 0.125], [s.w - 0.125, s.d - 0.125]]) s.box(x, y, 0, 0.125, 0.125, 6, { top: WOOD[3], left: WOOD[3], right: WOOD[1] });
  gabled(s, {
    z: 6, H: 15, pitch: 1.5, verge: [WHITE[5], WHITE[3]], fascia: [WHITE[4]],
    front: (e) => {
      boards(e, 0, 0, W, e.h, YELLOW, 3, 4); e.rect(0, 0, 1, e.h, WHITE[5]); e.rect(W - 1, 0, 1, e.h, WHITE[4]); e.rect(0, e.h - 1, W, 1, WOOD[2]);
      e.rect(3, 6, 6, 8, WHITE[5]); e.rect(4, 7, 4, 7, (i, j) => (j === 0 && (i === 0 || i === 3) ? WHITE[5] : lit ? YELLOW[4] : INK)); e.mark(6, 10, 7);
      win(e, W - 8, 7, { cols: 2, rows: 1, pw: 1, ph: 3, lit, winter, sill: false, r: 6 });
    },
    gable: (e) => { boards(e, 0, 0, e.w, e.h, YELLOW, 3, 6); e.rect(0, 0, 1, e.h, WHITE[5]); e.rect(e.w - 1, 0, 1, e.h, WHITE[4]); e.rect(3, e.h - 7, 6, 5, (i, j) => (i === 0 || j === 0 || i === 5 || j === 4 ? WHITE[5] : YELLOW[2])); },
    lip: winter ? SNOW[10] : TILE[2], roof: pantileTex(7), snow: winter ? (t) => snowTex(t, 4, { edge: 1, melt: 2 }) : null,
  });
  // ramp with cleats
  s.slope('x', 0.25, 0.5625, s.d, 6, s.d + 0.5625, 0, (iu, iv, span, x, y, u) => (iv % 3 === 2 ? WOOD[2] : u < 1 ? WOOD[5] : winter && iv % 3 === 0 ? WHITE[5] : WOOD[4]));
  s.outline();
  if (!winter) { tufts(s, [0, s.d + 0.02], [0.2, s.d + 0.02], 5, { density: 0.9 }); tufts(s, [0.65, s.d + 0.02], [s.w, s.d + 0.02], 8, { density: 0.7 }); }
  if (!winter) s.prop(0.95, s.d + 0.34, 0, ['..H.h..', '.hHhHg.', 'gHhhgHg'], LEG);
  return s.done();
}
const FLAG_FRAMES = 4;
/** Swedish flag flying to the right from (x, y), its upper hoist corner. */
function flag(px, x, y, frame, w = 27, h = 17, amp = 2.4) {
  const t = new Px(px.w, px.h);
  for (let i = 0; i < w; i++) {
    const ph = (i / 17 - frame / FLAG_FRAMES) * Math.PI * 2, k = Math.min(1, i / 9), dy = Math.round(Math.sin(ph) * amp * k + i * 0.06), sl = Math.cos(ph) * k;
    const sh = sl > 0.45 ? -1 : sl < -0.5 ? 1 : 0;
    for (let j = 0; j < h; j++) {
      const cross = (i >= 8 && i < 11) || (j >= (h >> 1) - 1 && j <= (h >> 1) + 1);
      t.set(x + i, y + j + dy, cross ? YELLOW[3 + (sh > 0 ? 1 : sh)] : BLUE[2 + (sh > 0 ? 1 : 0)] && (sh < 0 ? mix(BLUE[1], BLUE[2], 0.5) : sh > 0 ? mix(BLUE[2], BLUE[3], 0.6) : BLUE[2]));
    }
  }
  selout(t); px.blit(t, 0, 0);
}
function flagga(w, d, { winter, frame }) {
  const s = new Site(w, d, 96, { l: 8, r: 34, b: 6 }), [x, y] = s.p(s.w / 2, s.d / 2), H = 88;
  s.box(s.w / 2 - 0.1875, s.d / 2 - 0.1875, 0, 0.375, 0.375, 3, { top: winter ? WHITE[5] : STONE[4], left: STONE[3], right: STONE[1] });
  s.px.rect(x - 1, y - H, 1, H - 2, WHITE[5]); s.px.rect(x, y - H, 1, H - 2, WHITE[4]); s.px.rect(x + 1, y - H * 0.62, 1, H * 0.62 - 3, WHITE[2]);
  s.px.rect(x - 1, y - H - 3, 3, 3, (i, j) => (i + j === 0 ? GOLD[3] : i + j > 2 ? GOLD[1] : GOLD[2]));
  s.px.line(x + 2, y - 14, x + 2, y - 11, WOOD[3]);
  s.outline();
  flag(s.px, x + 2, y - H + 1, frame);
  s.vol([s.w / 2 - 0.09, s.d / 2 - 0.09, s.w / 2 + 0.09, s.d / 2 + 0.09], 0, 60);
  tufts(s, [0.3, 0.7], [0.72, 0.7], 5, { winter, density: 0.9, flowers: [BLUE[3], YELLOW[3]] });
  return s.done({ frames: FLAG_FRAMES });
}
function majstang(w, d, { winter, frame }) {
  const s = new Site(w, d, 84, { l: 18, r: 18, b: 8 }), [x, y] = s.p(s.w / 2, s.d / 2), H = 72, G = new Px(s.px.w, s.px.h);
  const leafy = (cx, cy, r, n) => { if (!winter) G.ellipse(cx, cy, r, r, (dx, dy, X, Y) => { const m = noise2(X >> 1, Y >> 1, 9) * 0.9 - 0.45 + dx + dy; return m < -0.62 ? LEAF[4] : m < 0.2 ? LEAF[3] : m < 0.95 ? LEAF[2] : LEAF[1]; }); };
  const bloom = (a, b, c) => { if (winter) return; G.set(a, b, c[3]); G.set(a + 1, b, c[2]); G.set(a, b - 1, c[4]); G.set(a + 1, b - 1, c[3]); };
  s.box(s.w / 2 - 0.25, s.d / 2 - 0.25, 0, 0.5, 0.5, 2, { top: winter ? WHITE[5] : STONE[4], left: STONE[2], right: STONE[1] });
  G.rect(x - 1, y - H, 3, H - 1, (i) => WOOD[5 - i]);
  for (let k = 4; k < H; k += 2) leafy(x + 0.5 + Math.sin(k * 0.55) * 1.3, y - k, 2.9, k);
  const ay = y - H + 13;
  G.rect(x - 17, ay - 1, 35, 2, (i, j) => (j ? WOOD[2] : WOOD[4]));
  if (!winter) for (let i = -19; i <= 19; i++) {
    const up = 2 + (vnoise(i, 0, 4, 3) > 0.55 ? 1 : 0) - (Math.abs(i) > 18 ? 1 : 0), dn = 2 + (vnoise(i, 5, 4, 6) > 0.5 ? 1 : 0) - (Math.abs(i) > 18 ? 1 : 0);
    for (let j = -up; j <= dn; j++) G.set(x + i, ay + j, noise2((x + i) >> 1, (j + 9) >> 1, 4) > 0.8 ? LEAF[3] : j < -1 ? LEAF[4] : j < 1 ? LEAF[3] : LEAF[2]);
  }
  for (const sx of [-1, 1]) {                                    // the two rings
    const cx = x + sx * 14 + 0.5, cy = ay + 14;
    G.rect(Math.floor(cx), ay + 2, 1, 4, STRAW[2]);
    if (winter) G.ellipse(cx, cy, 7, 8.5, (dx, dy) => (dx * dx + dy * dy > 0.68 ? WOOD[dx + dy < 0 ? 4 : 2] : null));
    for (let a = 0; a < 40; a++) { const t = (a / 40) * Math.PI * 2; leafy(cx + Math.cos(t) * 6.5, cy + Math.sin(t) * 8, 2.1, a); }
    [PINK, YELLOW, RED, PURPLE, YELLOW, PINK, WHITE].forEach((c, k) => { const t = (k / 7) * Math.PI * 2 + 0.3; bloom(Math.floor(cx + Math.cos(t) * 6.5), Math.floor(cy + Math.sin(t) * 8), c === WHITE ? [0, 0, WHITE[3], WHITE[4], WHITE[5]] : c); });
  }
  [[0, 0, RED], [-6, 1, YELLOW], [6, 1, PINK], [-11, -1, WHITE], [11, 0, PURPLE]].forEach(([a, b, c]) => bloom(x + a, ay + b, c === WHITE ? [0, 0, WHITE[3], WHITE[4], WHITE[5]] : c));
  for (let k = 10; k < H - 16; k += 8) bloom(x + ((k >> 3) % 2 ? 2 : -2), y - k, [PINK, YELLOW, PURPLE, RED][(k >> 3) % 4]);
  leafy(x + 0.5, y - H, 4, 7); bloom(x, y - H - 1, YELLOW);
  if (winter) snowTop(G, 1);
  selout(G);
  if (!winter) for (const sx of [-1, 1]) for (let j = 0; j < 17; j++) {   // blue and yellow ribbons
    const u = x + sx * 4 + Math.round(Math.sin(j * 0.5 - (frame / 4) * Math.PI * 2) * (0.4 + j * 0.09)); G.set(u, ay + 2 + j, BLUE[j % 5 === 4 ? 2 : 3]); G.set(u + sx, ay + 2 + j, YELLOW[j % 5 === 2 ? 2 : 3]);
  }
  selout(s.px); s.px.blit(G, 0, 0);
  s.vol([s.w / 2 - 0.12, s.d / 2 - 0.12, s.w / 2 + 0.12, s.d / 2 + 0.12], 0, 52);
  tufts(s, [0.22, 0.78], [0.78, 0.78], 5, { winter, density: 0.8, flowers: [WHITE[5], YELLOW[3], PURPLE[3]] });
  return s.done({ frames: 4 });
}
function brunn(w, d, { winter }) {
  const s = new Site(w, d, 46, { b: 10 }), c = s.w / 2, R = 13;
  turned(s, c, c, 0, 10, () => R, (fx, z, dx) => {
    const row = z >> 2, k = (dx + (row % 2) * 3 + 60) % 6, n = noise2(Math.floor((dx + (row % 2) * 3 + 60) / 6), row, 4);
    return at(STONE, 3 + (roundTone(fx) < 0 ? roundTone(fx) + (fx < 0.72 ? 0 : 1) : 0) + (n > 0.7 ? 1 : 0) - (k === 0 || z % 4 === 0 ? 1 : 0));
  });
  const [x, y] = s.p(c, c);
  s.px.ellipse(x, y - 10, R, R / 2, winter ? WHITE[5] : STONE[4]); s.px.ellipse(x, y - 9.5, R - 3, R / 2 - 1.6, (a, b) => (b < -0.2 ? STONE[0] : b > 0.35 ? WATER[3] : WATER[1])); s.px.set(x + 2, y - 8, WATER[5]);
  const post = (px, h) => { s.px.rect(px, y - h, 2, h - 8, (i) => WOOD[i ? 2 : 4]); };
  post(x - 11, 28); post(x + 9, 28);
  s.px.rect(x - 9, y - 24, 18, 2, (i, j) => WOOD[j ? 2 : 4]); s.px.rect(x - 3, y - 25, 5, 4, (i, j) => (j % 2 ? STRAW[1] : STRAW[2]));
  s.px.rect(x + 11, y - 24, 3, 1, METAL[1]); s.px.rect(x + 13, y - 24, 1, 5, METAL[1]);
  s.px.rect(x - 1, y - 21, 1, 5, STRAW[2]); s.px.text(x - 3, y - 16, ['.nn..', 'bBbW.', 'mMMm.', 'bBbW.'], LEG);
  // little shingled roof across the posts, ridge level on screen
  for (let j = 0; j < 13; j++) { const o = Math.round(j * 0.55); for (let i = -13 - (j >> 2); i <= 13 + (j >> 2); i++) { const k = j % 4, n = noise2((i + 40 + (j >> 2) * 2) >> 2, j >> 2, 3); s.px.set(x + i, y - 39 + j, winter && j < 9 + ((i * i) % 3) ? WHITE[j > 7 ? 4 : 5] : k === 3 ? TILE[1] : (i + 40 + (j >> 2) * 2) % 4 === 0 ? TILE[1] : at(TILE, n > 0.75 ? 4 : n < 0.2 ? 2 : 3)); } }
  s.volRound(c, c, R, 0, 11).volRound(c, c, 14, 28, 38, 9);
  s.outline();
  tuftsRound(s, c, c, R + 1, 5, { winter, density: 0.7, flowers: [BLUE[3], WHITE[5]] });
  s.prop(s.w + 0.06, s.d - 0.3, 0, BUCKET, LEG);
  return s.done();
}
function skjul(w, d, { winter }) {
  const s = new Site(w, d, 52, { l: 14, r: 14, b: 12 }), W = s.w * 16, D = s.d * 16;
  // the inside is what we see: back wall and left wall
  s.box(0, 0, 0, s.w, s.d, 0.01, { top: (i, j) => (vnoise(i, j, 5, 3) > 0.6 ? PAL.path[1] : vnoise(i, j, 4, 8) > 0.72 ? STRAW[1] : PAL.path[0]) });
  const b = new Elev(W, 25); boards(b, 0, 0, W, 25, WOOD, 2, 5); b.shade(0, 10, 1);
  b.rect(4, 9, 12, 1, WOOD[4]); b.rect(6, 5, 2, 4, METAL[3]); b.rect(10, 6, 3, 3, RED[2]); b.rect(20, 8, 1, 14, WOOD[4]); b.rect(18, 6, 5, 2, METAL[3]); b.rect(26, 9, 1, 13, WOOD[4]); b.rect(25, 19, 3, 4, METAL[2]);
  s.wallY(b, 0, 0.125);
  const l = new Elev(D, 28); boards(l, 0, 0, D, 28, WOOD, 1, 9); s.wallX(l, 0.125, s.d);
  s.box(s.w - 0.75, 0.1875, 0, 0.5625, 0.4375, 9, { top: STRAW[3], left: (i, j) => (j === 4 ? STRAW[1] : (i + j * 3) % 5 === 0 ? STRAW[1] : STRAW[2]), right: STRAW[1] });
  const post = (x, y, h) => s.box(x, y, 0, 0.125, 0.125, h, { top: WOOD[4], left: WOOD[4], right: WOOD[2] });
  post(s.w - 0.125, 0, 27); post(s.w - 0.125, s.d - 0.125, 32); post(s.w / 2, s.d - 0.125, 32); post(0, s.d - 0.125, 32);
  const beam = new Elev(W, 3); beam.rect(0, 0, W, 3, (i, j) => WOOD[j === 2 ? 2 : 4]); s.wallY(beam, 0, s.d, 30);
  // lean-to roof, higher in front
  const o = 0.1875, tex = (iu, iv, span) => { const k = iv % 5; return k === 4 ? METAL[1] : at(METAL2, 5 + (noise2(iu >> 4, Math.floor(iv / 5), 3) > 0.6 ? 1 : 0) + (k === 0 ? 1 : 0)); };
  s.slope('x', -o, s.w + o, -o, 26, s.d + o, 35, winter ? (iu, iv, span) => (iv > span - 2 ? SNOW[7] : at(SNOW, vnoise(iu * 0.5, iv, 7, 3) < 0.35 ? 8 : 10)) : tex);
  const e = new Elev(W + 6, 2); e.rect(0, 0, W + 6, 2, (i, j) => (winter && !j ? WHITE[3] : WOOD[j ? 2 : 4])); s.wallY(e, -o, s.d + o, 33);
  const g = new Elev(D + 6, 14); for (let u = 0; u < D + 6; u++) { const zt = Math.round(9 - (u / (D + 6)) * 9); g.set(u, 14 - zt - 2, WOOD[3]); g.set(u, 14 - zt - 1, WOOD[1]); } s.wallX(g, s.w + o, s.d + o, 24);
  s.vol([0, 0, s.w, 0.12], 0, 26).vol([0, 0, 0.12, s.d], 0, 26).vol([-0.1, -0.1, s.w + 0.1, s.d + 0.1], 27, 32);
  s.outline();
  tufts(s, [s.w + 0.05, s.d], [s.w + 0.05, 0], 5, { winter, density: 0.4 });
  s.prop(0.3, s.d + 0.12, 0, BARREL, LEG);
  return s.done();
}
function brygga(w, d, { winter, lit }) {
  const s = new Site(w, d, 26, { b: 12 }), D = s.d * 16;
  const pile = (x, y, h, lo = -4) => s.box(x, y, lo, 0.125, 0.125, h - lo, { top: winter ? WHITE[5] : WOOD[5], left: (i, j) => (j > h - 1 ? WOOD[1] : WOOD[3]), right: WOOD[1] });
  for (const y of [0, s.d / 2 - 0.06]) pile(0, y, 5);
  s.box(0, 0, 3, s.w, s.d, 2, { left: WOOD[2], right: (i, j) => (j ? WOOD[1] : WOOD[2]), top: (i, j) => { const k = j % 4, p = j >> 2, n = noise2(p, 4, 3); return k === 3 ? WOOD[1] : winter && vnoise(i, j, 4, 5) > 0.32 ? WHITE[5] : at(WOOD2, 8 + (n > 0.72 ? 1 : n < 0.35 ? -1 : 0) - (noise2(i, p, 8) > 0.92 ? 2 : 0)); } });
  for (const y of [0, s.d / 2 - 0.06, s.d - 0.125]) pile(s.w - 0.125, y, y === 0 ? 12 : 5, y > s.d - 0.2 ? 0 : -4);
  pile(0, s.d - 0.125, 5, 0); pile(0, 0, 12);
  // lantern on the outer post, rope between the posts
  const [x, y] = s.p(s.w - 0.0625, 0.0625, 12);
  s.px.text(x - 2, y - 7, ['..k..', '.kkk.', '.kYk.', '.kyk.', '.kkk.'], { k: METAL[0], Y: lit ? YELLOW[4] : WATER[4], y: lit ? YELLOW[3] : WATER[3] });
  s.light(x, y - 5, 13);
  const [a, b] = s.p(0.0625, 0.0625, 10); for (let i = 1; i < x - a; i++) s.px.set(a + i, b + Math.round(i / 2 + Math.sin((i / (x - a)) * Math.PI) * 2.4), STRAW[3]);
  s.vol([0, 0, s.w, s.d], 0, 5);
  s.outline();
  s.prop(0.2, s.d * 0.62, 5, BUCKET, LEG);
  return s.done();
}
function pegel(w, d) {
  // white staff: black ticks, a longer one in the middle, a red block every tenth
  const s = new Site(w, d, 46, { l: 4, r: 6, b: 4 }), H = 40, N = 7, x = s.w / 2 - 0.25, y = s.d / 2 + 0.0625, e = new Elev(N, H), g = new Elev(3, H);
  e.rect(0, 0, N, H, (i, j) => {
    const z = H - 1 - j, k = z % 10;
    if (k === 9) return INK;
    if (k > 5) return i > 2 && i < 6 ? RED[k === 8 ? 3 : 2] : i === N - 1 ? WHITE[4] : WHITE[5];
    if (k === 4) return i < 5 ? INK : WHITE[5];
    if (k % 2 === 1) return i < 3 ? INK : i === N - 1 ? WHITE[4] : WHITE[5];
    return i === N - 1 ? WHITE[4] : WHITE[5];
  });
  for (let j = 0; j < 4; j++) for (let i = 0; i < N; i++) if (noise2(i, j, 3) > j * 0.28) e.set(i, H - 1 - j, PAL.algae[j < 2 ? 2 : 3]);   // the line the water leaves
  g.rect(0, 0, 3, H, (i, j) => ((H - 1 - j) % 10 === 9 ? INK : WHITE[2]));
  s.wallX(g, x + N / 16, y); s.wallY(e, x, y);
  s.box(x - 0.0625, y - 0.25, H, N / 16 + 0.125, 0.3125, 2, { left: LIMNA[4], right: LIMNA[2], top: LIMNA[5] });
  s.outline();
  return s.done();
}
function skylt(w, d, { winter }) {
  const s = new Site(w, d, 34, { l: 8, r: 8, b: 6 }), W = s.w * 16, y = s.d / 2;
  const post = (x) => s.box(x, y - 0.0625, 0, 0.125, 0.125, 25, { top: winter ? WHITE[5] : WOOD[5], left: WOOD[3], right: WOOD[1] });
  post(0.0625); post(s.w - 0.1875);
  const e = new Elev(W - 1, 13);
  e.rect(0, 0, W - 1, 13, (i, j) => (j === 0 ? WOOD[5] : j === 12 || i === W - 2 ? WOOD[2] : i === 0 ? WOOD[5] : j === 6 ? WOOD[3] : noise2(i >> 3, j, 4) > 0.9 ? WOOD2[7] : WOOD[4]));
  e.text(2, 2, ['...A...', '..AA...', '.AaaA..', 'AaaaaA.', 'AaaaaaA', 'AaaaaaA', '.AaaaA.', '..AAA..'], { A: LIMNA[3], a: LIMNA[4] }); e.set(4, 7, LIMNA[5]); e.set(4, 6, LIMNA[5]);
  // two carved lines and an ear of wheat instead of words
  e.rect(12, 3, W - 16, 2, (i, j) => ((i % 6 === 5) ? null : WOOD[j ? 2 : 1])); e.rect(12, 8, W - 21, 2, (i, j) => ((i % 5 === 4) ? null : WOOD[j ? 2 : 1]));
  s.wallY(e, 0.03, y + 0.125, 10);
  const [x1, y1] = s.p(s.w, y + 0.125, 10); s.px.rect(x1 - 1, y1 - 14, 1, 13, WOOD[1]);
  if (winter) s.wallY(new Elev(W - 1, 2).rect(0, 0, W - 1, 2, (i, j) => SNOW[j ? 7 : 10]), 0.03, y + 0.125, 22);
  s.vol([0.06, y - 0.05, s.w - 0.06, y + 0.08], 0, 24);
  s.outline();
  if (winter) for (const x of [0, s.w - 0.25]) tufts(s, [x, y + 0.08], [x + 0.25, y + 0.08], 6, { winter });
  else tufts(s, [0.06, y + 0.1], [s.w, y + 0.1], 6, { density: 0.65, flowers: [WHITE[5], YELLOW[3], RED[3]] });
  return s.done();
}
function vattenpost(w, d, { winter }) {
  const s = new Site(w, d, 24, { l: 2, r: 4, b: 4 });
  s.vol([0.36, 0.36, 0.62, 0.62], 0, 14);
  s.put(s.w / 2, s.d / 2, 0, winter
    ? ['...SS....', '..SSSS...', '.SSSSSS..', '.RRrrrq..', '..nNMm...', '..nNMm...', 'nmnNMmnm.', 'MmnNMmMm.', '..nNMm...', '..nNMm...', '..nNMm...', '.nNNMMm..', '.sSSSSf..']
    : ['...PP....', '..PRRr...', '.PRRrrq..', '.RRrrqq..', '..nNMm...', '..nNMm...', 'nmnNMmnm.', 'MmnNMmMm.', '..nNMm...', '..nNMm...', '..nNMm...', '.nNNMMm..', '.nMMMmm..'], { ...LEG, P: RED[4], q: RED[1] }, 1, 2);
  s.outline();
  tufts(s, [0.28, 0.6], [0.66, 0.6], 6, { winter, density: 0.95 });
  return s.done();
}
function postlada(w, d, { winter }) {
  const s = new Site(w, d, 28, { l: 4, r: 6, b: 6 }), c = s.w / 2;
  s.box(c - 0.0625, c - 0.0625, 0, 0.125, 0.125, 13, { top: WOOD[4], left: WOOD[4], right: WOOD[2] });
  s.box(c - 0.1875, c - 0.3125, 13, 0.375, 0.5625, 7, { left: (i, j) => (i === 0 ? LIMNA[5] : j === 2 && i > 0 && i < 5 ? INK : LIMNA[4]), right: (i, j) => (j === 6 ? LIMNA[1] : LIMNA[2]), top: winter ? WHITE[5] : (i) => LIMNA[i > 3 ? 4 : 5] });
  const [x, y] = s.p(c + 0.1875, c + 0.02, 15); s.px.rect(x + 1, y - 9, 1, 8, METAL[1]); s.px.rect(x + 2, y - 9, 4, 3, (i, j) => RED[j === 2 ? 2 : 3]);
  s.vol([c - 0.15, c - 0.3, c + 0.18, c + 0.25], 0, 18);
  s.outline();
  tufts(s, [0.3, 0.58], [0.72, 0.58], 3, { winter, density: 0.95, flowers: [YELLOW[3], WHITE[5], PINK[3]] });
  return s.done();
}
function bank(w, d, { winter }) {
  const s = new Site(w, d, 22, { l: 8, r: 8, b: 6 }), W = s.w;
  const leg = (x, y, h) => s.box(x, y, 0, 0.0625, 0.0625, h, { top: METAL[2], left: METAL[1], right: METAL[0] });
  leg(0.0625, 0, 14); leg(W - 0.125, 0, 14);
  const wood = (t) => ({ top: winter ? WHITE[5] : at(WOOD, t + 1), left: at(WOOD, t), right: at(WOOD, t - 2) });
  s.box(0, 0.0625, 8, W, 0.0625, 2, wood(3)); s.box(0, 0.0625, 12, W, 0.0625, 3, wood(4));
  leg(0.0625, 0.375, 6); leg(W - 0.125, 0.375, 6);
  s.box(0, 0.125, 5, W, 0.3125, 1, { top: winter ? WHITE[5] : (i, j) => (j === 2 ? WOOD[2] : WOOD[5]), left: WOOD[4], right: WOOD[2] });
  s.vol([0, 0.06, W, 0.42], 0, 8);
  s.outline();
  if (!winter) tufts(s, [0, 0.54], [W, 0.54], 6, { density: 0.45, flowers: [WHITE[5]] });
  return s.done();
}
function langbord(w, d, { winter, lit }) {
  const s = new Site(w, d, 46, { l: 12, r: 12, b: 10 }), W = s.w, W16 = W * 16;
  const bench = (y) => { for (const x of [0.25, W - 0.375]) s.box(x, y + 0.06, 0, 0.125, 0.125, 5, { top: WOOD[2], left: WOOD[2], right: WOOD[0] }); s.box(0.125, y, 5, W - 0.25, 0.25, 1, { top: winter ? WHITE[5] : WOOD[4], left: WOOD[3], right: WOOD[1] }); };
  // poles with a string of flags and lanterns behind the table
  const pole = (x) => s.box(x, 0, 0, 0.125, 0.125, 34, { top: WOOD[5], left: WOOD[4], right: WOOD[2] });
  pole(0); pole(W - 0.125); bench(0.125);
  // table: white cloth with scalloped hem
  s.box(0.0625, 0.5, 0, W - 0.125, 0.625, 9, {
    left: (i, j) => (j > 6 && i % 6 !== 2 && i % 6 !== 3 ? null : j === 4 ? RED[3] : i % 6 === 5 ? WHITE[3] : WHITE[4]),
    right: (i, j) => (j > 6 ? null : j === 4 ? RED[2] : WHITE[2]),
    top: (i, j) => (j === 0 || j === 9 || i === 0 || i === W16 - 3 ? WHITE[4] : j === 4 || j === 5 ? RED[3] : WHITE[5]),
  });
  const on = (x, y, rows) => s.prop(x, y, 9, rows, { ...LEG, i: YELLOW[4] }, 0, 1);
  const flame = lit ? 'i' : 'Y';
  bench(1.25);
  s.vol([0.06, 0.5, W - 0.06, 1.12], 0, 9).vol([0.12, 1.25, W - 0.12, 1.5], 0, 5).vol([0.12, 0.125, W - 0.12, 0.375], 0, 5);
  s.outline();
  if (!winter) {
    on(0.42, 0.78, ['.SSS.', 'SPpPS', 'SSSSS', '.eee.']);                    // strawberry cake
    on(0.8, 0.86, [flame, 'S', 'S', 'n']);
    on(1.12, 0.74, ['.LGL.', 'LGLGL', 'bBBBW', '.bWW.']);                   // bowl of salad
    on(1.5, 0.9, ['.yYYy.', 'yYBYyb', '.bbWb.']);                           // loaves
    on(1.86, 0.74, ['.P.y.', 'PLYL.', '.LL..', '.CC..', '.Cc..']);          // meadow flowers in a jug
    on(2.24, 0.9, ['.OOO..', 'OoTooT', 'nNNNNm']);                         // crayfish
    on(2.55, 0.8, [flame, 'S', 'S', 'n']);
    on(2.86, 0.76, ['.RrR.', 'rRLRr', 'bBBBW', '.bWW.']);                   // apples
    for (const x of [0.24, 0.62, 1.3, 1.7, 2.05, 2.42, 2.72, W - 0.22]) { const [a, b] = s.p(x, 1.0, 9); s.px.set(a - 1, b, WHITE[3]); s.px.set(a, b, BLUE[4]); s.px.set(a + 1, b, WHITE[3]); s.px.set(a, b - 1, WHITE[5]); }
  }
  for (const x of [0.8, 2.55]) { const [a, b] = s.p(x, 0.82, 13); s.light(a, b, 12); }
  const [a, b] = s.p(0.0625, 0.0625, 34), [c, e] = s.p(W - 0.0625, 0.0625, 34);
  for (let i = 0; i <= c - a; i++) {
    const t = i / (c - a), y = Math.round(b + (e - b) * t + Math.sin(t * Math.PI) * 7); s.px.set(a + i, y, WOOD[1]);
    if (i % 9 === 4) { const col = [RED, YELLOW, BLUE, WHITE, PINK][Math.floor(i / 9) % 5]; for (let j = 0; j < 4; j++) for (let k = 0; k < 4 - j; k++) s.px.set(a + i + (j >> 1) + k, y + 1 + j, at(col, k + j > 2 ? 2 : 3)); }
    if (i % 18 === 0 && i && i < c - a - 4) { s.px.rect(a + i - 1, y + 1, 3, 4, (u, v) => (v === 0 ? METAL[1] : lit ? YELLOW[u === 1 ? 4 : 3] : u === 0 ? ORANGE[4] : ORANGE[3])); s.light(a + i, y + 3, 13); }
  }
  return s.done();
}

// ---- fences and walls: one tile that repeats seamlessly ---------------------------------------------------
/** Build three tiles in a row, outline them, keep the middle one. draw(s, a) draws the tile that starts at a. */
function repeat(axis, draw, up) {
  const X = axis === 'x', s = new Site(X ? 3 : 1, X ? 1 : 3, up, { l: 8, r: 8, b: 6 });
  for (let i = 0; i < 3; i++) draw(s, i);
  s.outline();
  const c = X ? s.p(1.5, 0.5) : s.p(0.5, 1.5), o = new Px(26, 26 + up), ox = 13, oy = 14 + up;
  // 16 columns repeat exactly; the post that starts the tile keeps its outline on the left
  for (let j = 0; j < o.h; j++) for (let i = -8; i < 8; i++) { const v = s.px.get(c[0] + i, c[1] - oy + j); if (v >>> 24) o.set(ox + i, j, v); }
  const sh = new Px(30, 24), P = (x, y) => [13 + (x - y) * 16, 12 + (x + y) * 8], h = up * 0.02;
  sh.poly(X ? [P(-0.5, -0.05), P(0.5, -0.05), P(0.5 + h * 0.3, 0.12), P(-0.5 + h * 0.3, 0.12)] : [P(-0.05, -0.5), P(0.05 + h, -0.5), P(0.05 + h, 0.5), P(-0.05, 0.5)], '#1a183848');
  const sprite = o.sprite(ox, oy); sprite.shadow = { img: sh.toCanvas(), ox: 13, oy: 12 };
  return { sprite, lights: [], smoke: null, frames: 1 };
}
const fence = (axis) => (w, d, { winter }) => repeat(axis, (s, i) => {
  const X = axis === 'x', c = 0.5;
  const pale = { left: WOOD[4], right: WOOD[2], top: winter ? WHITE[5] : WOOD[5] };
  const rail = (z) => (X ? s.box(i, c - 0.0625, z, 1, 0.0625, 2, pale) : s.box(c, i, z, 0.0625, 1, 2, { ...pale, right: WOOD[3] }));
  rail(5); rail(10);
  if (X) s.box(i + 0.4375, c - 0.0625, 0, 0.125, 0.125, 15, pale); else s.box(c - 0.0625, i + 0.4375, 0, 0.125, 0.125, 15, { ...pale, right: WOOD[2] });
}, 18);
const stenmur = (axis) => (w, d, { winter }) => repeat(axis, (s, i) => {
  const X = axis === 'x', c = 0.5, seed = X ? 3 : 8;
  // boulders, big below and small on top; the same ones in every tile so they join up
  const rows = [[0, 5, [6, 5, 5]], [5, 4, [4, 6, 6]]];
  const side = (t) => (u, v) => {
    const z = 8 - v, [z0, h, ws] = rows[z >= 5 ? 1 : 0], n = ws.length;
    let a = 0, k = 0; while (k < n - 1 && u >= a + ws[k]) a += ws[k++];
    const x = u - a, y = z - z0, e = x === ws[k] - 1 || y === 0, m = noise2(k, z0, seed);
    if (e) return at(STONE, t - 2);
    const moss = y === h - 1 && noise2(u, z, seed) > 0.66;
    return moss && !winter ? PAL.algae[2] : at(STONE, t + (m > 0.6 ? 1 : m < 0.25 ? -1 : 0) + (x === 0 || y === h - 1 ? 1 : 0) - (x > ws[k] - 3 && y < 2 ? 1 : 0));
  };
  const top = (u, v) => { const k = Math.floor((X ? u : v) / 5.34), m = noise2(k, 5, seed); return winter ? (m > 0.7 ? SNOW[8] : SNOW[10]) : ((X ? u : v) % 5 === 4 ? STONE[2] : at(STONE, m > 0.5 ? 4 : 3)); };
  if (X) s.box(i, c - 0.1875, 0, 1, 0.375, 9, { left: side(3), top }); else s.box(c - 0.1875, i, 0, 0.375, 1, 9, { right: side(2), top });
}, 12);

// ---- registry --------------------------------------------------------------------------
/** kind: [w, d, builder, frames] */
const KINDS = {
  langa: [5, 2.4, langa], lada: [3.4, 4, lada], silo: [1.2, 1.2, silo], pumphus: [1.4, 1.2, pumphus], kvarn: [2, 2, kvarn, MILL_FRAMES],
  grannhus: [4.2, 2.4, grannhus], grannlada: [3, 2.4, grannlada], kyrka: [3.6, 2, kyrka], busskur: [1.4, 0.8, busskur], torp: [2.6, 1.8, torp],
  butik: [1.75, 1.25, butik], bikupor: [2.25, 0.75, bikupor], honshus: [1.25, 1, honshus], flagga: [1, 1, flagga, FLAG_FRAMES], majstang: [1, 1, majstang, 4],
  brunn: [1.25, 1.25, brunn], skjul: [2.5, 1.75, skjul], brygga: [0.75, 2.5, brygga], pegel: [0.5, 0.5, pegel], skylt: [1.75, 0.5, skylt],
  vattenpost: [1, 1, vattenpost], postlada: [1, 1, postlada], bank: [1.25, 0.5, bank], langbord: [3.25, 1.5, langbord],
  'staket-x': [1, 1, fence('x')], 'staket-y': [1, 1, fence('y')], 'stenmur-x': [1, 1, stenmur('x')], 'stenmur-y': [1, 1, stenmur('y')],
};
const memo = new Map();
export function building(kind, { winter = false, w, d, frame = 0, lit = false } = {}) {
  const k = KINDS[kind] || KINDS.lada, W = w ?? k[0], D = d ?? k[1], n = k[3] || 1, f = ((frame % n) + n) % n;
  const id = `${kind}|${winter ? 1 : 0}|${W}|${D}|${f}|${lit ? 1 : 0}`;
  if (!memo.has(id)) { plot = `${kind}|${W}|${D}`; memo.set(id, k[2](W, D, { winter, lit, frame: f })); }
  return memo.get(id);
}
export function catalog() {
  const out = [], add = (name, kind, o) => out.push({ name, sprite: building(kind, o).sprite });
  for (const kind of Object.keys(KINDS)) add(kind, kind);
  for (const kind of ['langa', 'lada', 'silo', 'pumphus', 'kvarn', 'grannhus', 'grannlada', 'kyrka', 'torp']) { add(kind + ' vinter', kind, { winter: true }); add(kind + ' natt', kind, { lit: true }); }
  for (const kind of ['busskur', 'butik', 'bikupor', 'honshus', 'flagga', 'majstang', 'brunn', 'skjul', 'brygga', 'skylt', 'vattenpost', 'postlada', 'bank', 'staket-x', 'staket-y', 'stenmur-x', 'stenmur-y']) add(kind + ' vinter', kind, { winter: true });
  for (const kind of ['butik', 'honshus', 'brygga', 'langbord']) add(kind + ' natt', kind, { lit: true });
  for (const [kind, n] of [['kvarn', MILL_FRAMES], ['flagga', FLAG_FRAMES]]) for (let f = 1; f < n; f++) add(`${kind} bild ${f}`, kind, { frame: f });
  return out;
}
