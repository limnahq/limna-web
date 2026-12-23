// Pixel toolkit: a small software canvas plus isometric helpers.
//
// PROJECTION (the whole game uses this, see iso()):
//   one tile = 32 x 16 art pixels. x runs down-right, y runs down-left, z is up.
//   screenX = (x - y) * 16      screenY = (x + y) * 8 - z        (x, y in tiles, z in art px)
//
// LIGHT comes from the upper left. Top faces are lightest, faces toward +y
// (lower left on screen) are mid, faces toward +x (lower right) are dark.
// Shadows on the ground fall to the lower right.
//
// SPRITE = { img: canvas, ox, oy }. (ox, oy) is the pixel in img that sits on
// the sprite's ground anchor. Draw with ctx.drawImage(s.img, sx - s.ox, sy - s.oy).

import { PAL, pack, ramp } from './palette.js';

export const TW = 32;
export const TH = 16;

export const iso = (x, y, z = 0) => ({ x: (x - y) * 16, y: (x + y) * 8 - z });
export const unIso = (sx, sy) => ({ x: sx / 32 + sy / 16, y: sy / 16 - sx / 32 });

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  return c;
}

/** Small fast seeded generator, 0..1. Use for texture so art is identical on every load. */
export function rng(seed) {
  let a = (typeof seed === 'string' ? hash(seed) : seed) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** Stable 0..1 noise for a pixel or tile. */
export function noise2(x, y, seed = 0) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Smooth value noise, 0..1. scale = pixels per cell. */
export function vnoise(x, y, scale, seed = 0) {
  const fx = x / scale, fy = y / scale;
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const s = (t) => t * t * (3 - 2 * t);
  const u = s(fx - x0), v = s(fy - y0);
  const a = noise2(x0, y0, seed), b = noise2(x0 + 1, y0, seed);
  const c = noise2(x0, y0 + 1, seed), d = noise2(x0 + 1, y0 + 1, seed);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Ordered dither threshold 0..1 at a pixel. */
export const bayer = (x, y) => (BAYER[((y & 3) << 2) | (x & 3)] + 0.5) / 16;
/** Pick from a ramp array with a float index, dithering between neighbours. */
export function dither(r, f, x, y) {
  const i = Math.floor(f);
  const k = f - i > bayer(x, y) ? i + 1 : i;
  return r[Math.max(0, Math.min(r.length - 1, k))];
}

export class Px {
  constructor(w, h) {
    this.w = Math.max(1, Math.ceil(w));
    this.h = Math.max(1, Math.ceil(h));
    this.d = new Uint32Array(this.w * this.h);
  }
  set(x, y, c) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || c == null) return this;
    this.d[y * this.w + x] = pack(c);
    return this;
  }
  get(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0;
    return this.d[y * this.w + x];
  }
  has(x, y) { return (this.get(x, y) >>> 24) > 0; }
  clear(x, y) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = 0; return this; }
  rect(x, y, w, h, c) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, typeof c === 'function' ? c(i, j) : c);
    return this;
  }
  line(x0, y0, x1, y1, c) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (;;) {
      this.set(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
    return this;
  }
  /** Filled ellipse. c may be a colour or (dx, dy in -1..1, x, y) => colour. */
  ellipse(cx, cy, rx, ry, c) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y, typeof c === 'function' ? c(dx, dy, x, y) : c);
      }
    }
    return this;
  }
  /** Filled polygon, pts = [[x, y], ...]. c may be a colour or (x, y) => colour. */
  poly(pts, c) {
    let y0 = Infinity, y1 = -Infinity;
    for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
      const yc = y + 0.5, xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
        if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + ((yc - ay) / (by - ay)) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) this.set(x, y, typeof c === 'function' ? c(x, y) : c);
      }
    }
    return this;
  }
  /** ASCII art: rows of chars, legend maps char -> colour. Space and '.' are transparent. */
  text(x, y, rows, legend) {
    rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (legend[r[i]]) this.set(x + i, y + j, legend[r[i]]); });
    return this;
  }
  /** Copy another Px on top, skipping transparent pixels. */
  blit(src, x, y) {
    for (let j = 0; j < src.h; j++) for (let i = 0; i < src.w; i++) {
      const c = src.d[j * src.w + i];
      if (c >>> 24) this.set(x + i, y + j, c);
    }
    return this;
  }
  flipX() {
    const o = new Px(this.w, this.h);
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) o.d[j * this.w + (this.w - 1 - i)] = this.d[j * this.w + i];
    return o;
  }
  /** Run fn(x, y, packed) over opaque pixels; return a colour to replace, undefined to keep. */
  map(fn) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const c = this.get(x, y);
      if (c >>> 24) { const n = fn(x, y, c); if (n !== undefined) this.d[y * this.w + x] = pack(n); }
    }
    return this;
  }
  /**
   * Outline. Default is a selective dark plum line outside the shape: drawn on the
   * lower and right sides at full strength, and on lit (upper left) sides only if all = true.
   */
  outline(c = PAL.ink, { all = true } = {}) {
    const o = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.has(x, y)) continue;
      const up = this.has(x, y - 1), left = this.has(x - 1, y), down = this.has(x, y + 1), right = this.has(x + 1, y);
      if (up || left || (all && (down || right))) o.push(x, y);
    }
    for (let i = 0; i < o.length; i += 2) this.set(o[i], o[i + 1], c);
    return this;
  }
  toCanvas() {
    const c = makeCanvas(this.w, this.h);
    const g = c.getContext('2d');
    const id = g.createImageData(this.w, this.h);
    new Uint32Array(id.data.buffer).set(this.d);
    g.putImageData(id, 0, 0);
    return c;
  }
  sprite(ox, oy) { return { img: this.toCanvas(), ox: Math.round(ox), oy: Math.round(oy) }; }
}

/**
 * Textured parallelogram in the 3D iso world, for walls and roofs.
 *   px, (ox, oy): target and the pixel where world (0, 0, 0) lands
 *   a: corner [x, y, z]; b: corner at the end of u; d: corner at the end of v   (x, y tiles, z px)
 *   nu, nv: how many texels along u and v
 *   fn(iu, iv, sx, sy) -> colour (null = hole). Triangles: return null outside.
 * Call back to front, the last face wins.
 */
export function face(px, ox, oy, a, b, d, nu, nv, fn) {
  const P = (p) => [ox + (p[0] - p[1]) * 16, oy + (p[0] + p[1]) * 8 - p[2]];
  const [ax, ay] = P(a), [bx, by] = P(b), [dx, dy] = P(d);
  const ux = bx - ax, uy = by - ay, vx = dx - ax, vy = dy - ay;
  const det = ux * vy - uy * vx;
  if (Math.abs(det) < 1e-6) return;
  const xs = [ax, bx, dx, bx + vx], ys = [ay, by, dy, by + vy];
  const x0 = Math.floor(Math.min(...xs)), x1 = Math.ceil(Math.max(...xs));
  const y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const qx = x + 0.5 - ax, qy = y + 0.5 - ay;
    const u = (qx * vy - qy * vx) / det, v = (ux * qy - uy * qx) / det;
    if (u < 0 || v < 0 || u >= 1 || v >= 1) continue;
    const c = fn(Math.floor(u * nu), Math.floor(v * nv), x, y);
    if (c != null) px.set(x, y, c);
  }
}

/** Axis-aligned box from (x, y, z) sized (w, d) tiles and h px. Faces: top, left (+y side), right (+x side). */
export function box(px, ox, oy, x, y, z, w, d, h, { top, left, right }) {
  const W = Math.round(w * 16), D = Math.round(d * 16);
  const f = (c) => (typeof c === 'function' ? c : () => c);
  if (left) face(px, ox, oy, [x, y + d, z + h], [x + w, y + d, z + h], [x, y + d, z], W, h, f(left));
  if (right) face(px, ox, oy, [x + w, y + d, z + h], [x + w, y, z + h], [x + w, y + d, z], D, h, f(right));
  if (top) face(px, ox, oy, [x, y, z + h], [x + w, y, z + h], [x, y + d, z + h], W, D, f(top));
}

/**
 * Gable roof over a w x d footprint starting at (x, y), eaves at height z, ridge at z + h.
 * axis 'x': ridge runs along x (gable triangle faces +x). axis 'y': ridge along y (gable faces +y).
 * over = overhang in tiles. slope(iu, iv) textures the visible slope(s), gable(iu, iv) the triangle.
 * slopeDark textures the slope that faces +x when axis is 'y' (falls back to slope).
 */
export function gableRoof(px, ox, oy, x, y, z, w, d, h, { axis = 'x', over = 0.15, slope, slopeDark, gable, back }) {
  const f = (c) => (typeof c === 'function' ? c : () => c);
  if (axis === 'x') {
    const m = y + d / 2, len = Math.hypot((d / 2 + over) * 16, h) | 0;
    const drop = (h / (d / 2)) * over;
    if (back) face(px, ox, oy, [x - over, m, z + h], [x + w + over, m, z + h], [x - over, y - over, z - drop], Math.round((w + 2 * over) * 16), len, f(back));
    if (gable) face(px, ox, oy, [x + w, y + d, z + h], [x + w, y, z + h], [x + w, y + d, z], Math.round(d * 16), h,
      (iu, iv, sx, sy) => { const t = Math.abs((iu + 0.5) / Math.round(d * 16) - 0.5) * 2; return iv / h >= t ? f(gable)(iu, iv, sx, sy) : null; });
    face(px, ox, oy, [x - over, m, z + h], [x + w + over, m, z + h], [x - over, y + d + over, z - drop], Math.round((w + 2 * over) * 16), len, f(slope));
  } else {
    const m = x + w / 2, len = Math.hypot((w / 2 + over) * 16, h) | 0;
    const drop = (h / (w / 2)) * over;
    if (back) face(px, ox, oy, [m, y + d + over, z + h], [m, y - over, z + h], [x - over, y + d + over, z - drop], Math.round((d + 2 * over) * 16), len, f(back));
    if (gable) face(px, ox, oy, [x, y + d, z + h], [x + w, y + d, z + h], [x, y + d, z], Math.round(w * 16), h,
      (iu, iv, sx, sy) => { const t = Math.abs((iu + 0.5) / Math.round(w * 16) - 0.5) * 2; return iv / h >= t ? f(gable)(iu, iv, sx, sy) : null; });
    face(px, ox, oy, [m, y + d + over, z + h], [m, y - over, z + h], [x + w + over, y + d + over, z - drop], Math.round((d + 2 * over) * 16), len, f(slopeDark || slope));
  }
}

/**
 * Voxel model, for things seen from several directions (vehicles, machines, animals).
 * One voxel = 1/16 tile. Build once in local space (front of a vehicle points to +x),
 * render in 4 directions with consistent light.
 */
export class Vox {
  constructor(nx, ny, nz) { this.nx = nx; this.ny = ny; this.nz = nz; this.v = new Map(); }
  k(x, y, z) { return ((z * 256) + y) * 256 + x; }
  /** c is a ramp name + index like ['green', 2], or a hex colour. */
  set(x, y, z, c) {
    x = Math.round(x); y = Math.round(y); z = Math.round(z);
    if (x < 0 || y < 0 || z < 0 || x >= this.nx || y >= this.ny || z >= this.nz) return this;
    if (c == null) this.v.delete(this.k(x, y, z)); else this.v.set(this.k(x, y, z), c);
    return this;
  }
  has(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && this.v.has(this.k(x, y, z)); }
  box(x, y, z, w, d, h, c) {
    for (let k = 0; k < h; k++) for (let j = 0; j < d; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, z + k, typeof c === 'function' ? c(i, j, k) : c);
    return this;
  }
  /** Disc in the x-z plane (a wheel seen from the side), thickness along y. */
  wheel(cx, cz, r, y, t, tyre, hub, rHub = r * 0.5) {
    for (let j = 0; j < t; j++) for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const d = Math.hypot(x - cx, z - cz);
      if (d <= r) this.set(x, y + j, z, d <= rHub ? hub : tyre);
    }
    return this;
  }
  /** Cylinder standing on z. */
  cyl(cx, cy, z, r, h, c) {
    for (let k = 0; k < h; k++) for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      if (Math.hypot(x - cx, y - cy) <= r) this.set(x, y, z + k, typeof c === 'function' ? c(x, y, k) : c);
    }
    return this;
  }
  /**
   * dir: 0 = front to +x (down-right), 1 = +y (down-left), 2 = -x (up-left), 3 = -y (up-right).
   * Returns a Sprite anchored at the ground centre of the model.
   */
  render(dir = 0, { outline = PAL.ink, shadow = true } = {}) {
    const { nx, ny } = this;
    const rx = dir % 2 ? ny : nx, ry = dir % 2 ? nx : ny;
    const rot = (x, y) => dir === 0 ? [x, y] : dir === 1 ? [ny - 1 - y, x] : dir === 2 ? [nx - 1 - x, ny - 1 - y] : [y, nx - 1 - x];
    const w = rx + ry + 6, h = Math.ceil((rx + ry) / 2) + this.nz + 6;
    const px = new Px(w, h);
    const ox = ry + 2, oy = this.nz + 2;                  // where voxel (0,0,0)'s top corner lands
    const list = [];
    const solid = new Set();
    for (const [key, c] of this.v) {
      const x = key % 256, y = Math.floor(key / 256) % 256, z = Math.floor(key / 65536);
      const [a, b] = rot(x, y);
      list.push([a, b, z, c]);
      solid.add((z * 256 + b) * 256 + a);
    }
    const hasR = (a, b, z) => solid.has((z * 256 + b) * 256 + a);
    list.sort((p, q) => (p[0] + p[1] + p[2]) - (q[0] + q[1] + q[2]));
    const tone = (c, d) => Array.isArray(c) ? ramp(c[0], c[1] + d) : c;
    for (const [a, b, z, c] of list) {
      const sx = ox + a - b, fy = oy + (a + b) / 2 - z;
      const sy = Math.floor(fy);
      const top = !hasR(a, b, z + 1), left = !hasR(a, b + 1, z), right = !hasR(a + 1, b, z);
      const half = (a + b) % 2;                           // odd diagonals sit half a pixel down
      // each voxel covers 2 px across; top 1 px, sides 1 px
      if (left) px.set(sx - 1, sy + 1 - (half ? 0 : 0), tone(c, 0));
      if (right) px.set(sx, sy + 1, tone(c, -1));
      if (top) { px.set(sx - 1, sy, tone(c, 1)); px.set(sx, sy, tone(c, 1)); }
      else if (!left && !right) continue;
      else { if (left) px.set(sx - 1, sy, tone(c, 0)); if (right) px.set(sx, sy, tone(c, -1)); }
    }
    if (outline) px.outline(outline);
    const s = px.sprite(ox + (rx - ry) / 2, oy + (rx + ry) / 4);
    s.shadow = shadow ? groundShadow(rx, ry) : null;
    return s;
  }
}

/** Soft-edged pixel shadow for a footprint in voxels (1/16 tile), falling lower right. Draw before the sprite. */
export function groundShadow(rx, ry, alpha = 0x55) {
  const px = new Px(rx + ry + 8, Math.ceil((rx + ry) / 2) + 6);
  const ox = ry + 1, oy = 1;
  const c = `#1a1838${alpha.toString(16).padStart(2, '0')}`;
  for (let b = 0; b < ry + 3; b++) for (let a = 0; a < rx + 3; a++) {
    const x = ox + a - b, y = oy + Math.floor((a + b) / 2);
    px.set(x, y, c); px.set(x - 1, y, c);
  }
  return { img: px.toCanvas(), ox: Math.round(ox + (rx - ry) / 2), oy: Math.round(oy + (rx + ry) / 4) };
}

/** Elliptic contact shadow for round things like trees. */
export function blobShadow(rx, ry, alpha = 0x4d) {
  const px = new Px(rx * 2 + 2, ry * 2 + 2);
  px.ellipse(rx + 1, ry + 1, rx, ry, `#1a1838${alpha.toString(16).padStart(2, '0')}`);
  return { img: px.toCanvas(), ox: rx + 1, oy: ry + 1 };
}

export const drawSprite = (g, s, x, y) => {
  if (s.shadow) g.drawImage(s.shadow.img, Math.round(x) - s.shadow.ox, Math.round(y) - s.shadow.oy);
  g.drawImage(s.img, Math.round(x) - s.ox, Math.round(y) - s.oy);
};
