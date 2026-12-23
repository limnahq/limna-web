// People and animals: 64x64 dialogue portraits and small world actors.
import { Px, bayer, blobShadow } from './px.js';
import { PAL, mix, pack } from './palette.js';

const INK = PAL.ink;
const A0 = '#4a3320';                                  // brown line for gold things

/* ------------------------------------------------------------------ *
 *  Drawing helpers
 * ------------------------------------------------------------------ */

/** Smooth curve through points (Catmull-Rom). A point [x, y, 1] is a hard corner. */
function smooth(pts, closed = true) {
  const n = pts.length, out = [];
  const at = (i) => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p1 = at(i), p2 = at(i + 1), p0 = p1[2] ? p1 : at(i - 1), p3 = p2[2] ? p2 : at(i + 2);
    for (let k = 0; k < 6; k++) {
      const t = k / 6, u = t * t, v = u * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * u + (3 * b - a - 3 * c + d) * v);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  if (!closed) out.push([at(n - 1)[0], at(n - 1)[1]]);
  return out;
}

class Art extends Px {
  constructor(w = 64, h = 64) { super(w, h); }
  /** Smooth filled shape. */
  blob(pts, c) { return this.poly(smooth(pts), c); }
  /** Smooth filled shape, only where something is already painted: this is how planes are shaded. */
  on(pts, c) {
    const m = new Px(this.w, this.h).poly(smooth(pts), INK);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (m.has(x, y) && this.has(x, y)) this.set(x, y, typeof c === 'function' ? c(x, y) : c);
    return this;
  }
  /** One pixel wide smooth line without doubled corners. clip = only on painted pixels, fat = extra row below. */
  curve(pts, c, clip = false, fat = 0) {
    const s = smooth(pts, false), path = [];
    const put = (x, y) => {
      const n = path.length, l = path[n - 1];
      if (l && l[0] === x && l[1] === y) return;
      const q = path[n - 2];
      if (q && Math.abs(q[0] - x) === 1 && Math.abs(q[1] - y) === 1) path.pop();   // drop the elbow
      path.push([x, y]);
    };
    for (let i = 0; i + 1 < s.length; i++) {
      const [ax, ay] = s[i], [bx, by] = s[i + 1], k = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 2) || 1;
      for (let j = 0; j <= k; j++) put(Math.floor(ax + (bx - ax) * j / k), Math.floor(ay + (by - ay) * j / k));
    }
    for (const [x, y] of path) for (let f = 0; f <= fat; f++) if (!clip || this.has(x, y + f)) this.set(x, y + f, c);
    return this;
  }
  dots(c, ...xy) { for (let i = 0; i < xy.length; i += 2) this.set(xy[i], xy[i + 1], c); return this; }
  ink(c = INK) { return this.outline(c); }
  add(l, x = 0, y = 0) { return this.blit(l, x, y); }
}

const SKIN = {
  ljus: PAL.skin,
  rosig: ['#7a4440', mix(PAL.skin[1], PAL.pink[1], 0.2), mix(PAL.skin[2], PAL.pink[2], 0.18), mix(PAL.skin[3], PAL.pink[3], 0.12), PAL.skin[4]],
  oliv: ['#6b3b3e', '#a5664c', '#d2966c', '#ecbd90', '#f8dcb4'],
  brun: ['#58303a', '#8a4f3e', '#b57850', '#d59c6c', '#eabf8c'],
  mork: ['#3a1e2b', '#5c3236', '#84503a', '#a76f4a', '#c9925f'],
  solig: ['#6b3436', '#a35a45', '#cf8560', '#e9b184', '#f6d2a4'],
};

/* ------------------------------------------------------------------ *
 *  Portrait parts
 * ------------------------------------------------------------------ */

/**
 * One eye. (x, y) = left end of the upper lash line. side: 1 = outer corner on the right.
 * w total width, h open height, look/up = gaze offset, iris = [dark, mid, light].
 */
function eye(p, x, y, { w = 7, h = 4, iris = PAL.wood, look = 0, up = 0, side = 1, S = PAL.skin, crease = 1, iw = 3, lash = INK, low = true, wh = PAL.white } = {}) {
  const out = side > 0 ? x + w - 1 : x, inn = side > 0 ? x : x + w - 1, d = side > 0 ? 1 : -1;
  // white of the eye, shaded under the lid, corners rounded off
  for (let j = 1; j <= h; j++) for (let i = 1; i < w - 1; i++) {
    if (j === h && (x + i === inn + d)) continue;
    p.set(x + i, y + j, j === 1 ? wh[3] : (x + i === out - d ? wh[3] : wh[5]));
  }
  // iris: dark on top, pupil, light pooled at the bottom, one glint
  const ix = Math.round(x + (w - iw) / 2 + look);
  for (let j = 1; j <= h; j++) for (let i = 0; i < iw; i++) {
    const jj = j + up;
    if (jj < 0 || jj > h + 1) continue;
    const mid = i > 0 && i < iw - 1, bot = jj >= h;
    if (jj > h) { if (mid) p.set(ix + i, y + j, iris[0]); continue; }
    p.set(ix + i, y + j, jj <= 1 ? INK : bot ? (mid ? iris[2] : iris[1]) : mid ? INK : jj === h - 1 ? iris[1] : iris[0]);
  }
  p.set(ix, y + 1, wh[5]);
  if (h > 3) p.set(ix, y + 2, wh[5]);
  // lids
  for (let i = 1; i < w - 1; i++) p.set(x + i, y, lash);
  p.set(out, y + 1, lash); p.set(out, y, lash);
  p.set(inn, y + 1, S[1]);
  if (low) for (let i = 2; i < w - 1; i++) p.set(side > 0 ? x + i : x + w - 1 - i, y + h + 1, S[i > w - 3 ? 1 : 2]);
  if (crease) for (let i = 1; i < w; i++) p.set(side > 0 ? x + i : x + w - 1 - i, y - crease - (i > w - 2 ? 0 : 0), S[crease > 1 ? 2 : 1]);
}

/** Closed, smiling eye: a soft arc with a warm crease under it. */
function eyeHappy(p, x, y, w, S = PAL.skin, c = INK) {
  for (let i = 2; i < w - 2; i++) p.set(x + i, y, c);
  p.set(x + 1, y + (w > 6 ? 1 : 0), c); p.set(x + w - 2, y + (w > 6 ? 1 : 0), c);
  if (w > 6) { p.set(x + 1, y, c); p.set(x + w - 2, y, c); }
  p.set(x, y + 1, c); p.set(x + w - 1, y + 1, c); p.set(x, y + 2, c); p.set(x + w - 1, y + 2, c);
  for (let i = 2; i < w - 2; i++) p.set(x + i, y + 3, S[2]);
}

/** Eyebrow: a dark line with a lighter row under it. */
const brow = (p, pts, c, c2, fat = 1) => { if (c2) p.curve(pts, c2, false, fat); p.curve(pts, c, false, fat > 1 ? 1 : 0); };

/**
 * Curly hair. lumps = [x, y, r, turn] back to front. Each lump is a ringlet: a lit arc on the
 * upper left, a dark one on the lower right and a little hook inside, turned a bit each time.
 * H = [line, dark, base, light, glint].
 */
function curls(p, lumps, H, lit = 0) {
  const m = new Art();
  for (const [x, y, r, turn = 0] of lumps) {
    const k = (x + y * 1.3) / 64 - lit;                                    // lumps further from the light are darker
    const base = k > 0.95 ? H[1] : H[2], hi = k > 0.95 ? H[2] : H[3], gl = k < 0.5 ? H[4] : hi;
    m.ellipse(x, y, r, r, base);
    for (let j = -r - 1; j <= r + 1; j++) for (let i = -r - 1; i <= r + 1; i++) {
      const d = Math.hypot(i + 0.5, j + 0.5) / r, a = Math.atan2(j + 0.5, i + 0.5) + turn;
      if (d > 1) continue;
      const w = Math.cos(a + 2.36);                                        // 1 = facing the light
      if (d > 0.72 && w < -0.25) m.set(x + i, y + j, k > 0.95 ? H[0] : H[1]);
      else if (d > 0.5 && d <= 0.86 && w > 0.35) m.set(x + i, y + j, w > 0.8 ? gl : hi);
      else if (d > 0.25 && d <= 0.5 && w < 0.2) m.set(x + i, y + j, k > 0.95 ? H[0] : H[1]);
    }
  }
  m.ink(H[0]);
  return p.add(m);
}

/** A hand seen from outside: list of fingers [x, y, w] over the back of the hand (a polygon). */
function fingers(p, S, list, back) {
  const h = new Art();
  if (back) h.poly(back, S[2]);
  for (const [x, y, w] of list) h.rect(x, y, w, 2, S[3]).rect(x + 1, y, w - 2, 1, S[4]).rect(x + w - 1, y, 1, 2, S[2]).rect(x, y + 2, w - 1, 1, S[1]);
  h.ink(S[0]);
  return p.add(h);
}

/** Soft vignette, lightest around (cx, cy). Tones dark to light, only the seams are dithered. */
function backdrop(r, cx = 24, cy = 20) {
  const p = new Art();
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const d = Math.hypot((x - cx) / 46, (y - cy) / 52);
    const f = (1 - Math.min(1, d)) * (r.length - 0.4);
    const i = Math.floor(f), t = (f - i - 0.62) / 0.38;
    p.set(x, y, r[Math.min(r.length - 1, t > bayer(x, y) ? i + 1 : i)]);
  }
  return p;
}

/* ------------------------------------------------------------------ *
 *  The cast. Each function paints one bust: background, back hair, body, head, face.
 * ------------------------------------------------------------------ */
const CAST = {};

CAST.garda = (mood) => {
  const S = SKIN.rosig, H = [PAL.stone[0], PAL.stone[1], mix(PAL.stone[2], PAL.stone[3], 0.4), PAL.stone[3], PAL.metal[4], PAL.white[5]];
  const glad = mood === 'glad', oro = mood === 'orolig';
  const bg = backdrop(['#3f6455', '#54785b', '#6f8e62', '#8ea86c']);
  // cardigan
  const C = PAL.falu, body = new Art();
  body.blob([[4, 65, 1], [6, 57], [14, 51], [25, 48], [41, 48], [50, 51], [57, 57], [60, 65, 1]], C[2]);
  body.on([[2, 66], [5, 56], [15, 49], [24, 48], [15, 55], [10, 66]], C[3]);
  body.on([[45, 47], [60, 50], [62, 66], [48, 66], [50, 57]], C[1]);
  for (let x = 9; x < 58; x += 4) body.curve([[x + 3, 48], [x, 57], [x - 1, 66]], x > 46 ? C[0] : x < 14 ? C[2] : mix(C[1], C[2], 0.4), true);
  body.ink(C[0]);
  // flowered dress in the neck opening
  body.on([[24, 45, 1], [43, 45, 1], [40, 56], [35, 66, 1], [31, 66, 1], [27, 56]], PAL.cream[2]);
  body.on([[35, 45], [43, 45], [40, 55], [36, 66], [34, 66]], PAL.cream[1]);
  for (const [x, y] of [[30, 57], [35, 60], [33, 64], [38, 55]]) body.dots(PAL.pink[2], x, y - 1, x - 1, y, x + 1, y, x, y + 1).dots(PAL.yellow[3], x, y);
  // ribbed edge and buttons
  body.curve([[23, 48], [26, 57], [30, 66]], C[4]).curve([[24, 48], [27, 57], [31, 66]], C[0]);
  body.curve([[43, 48], [40, 57], [36, 66]], C[1]).curve([[42, 48], [39, 57], [35, 66]], C[0]);
  body.dots(PAL.gold[3], 27, 61, 25, 55).dots(PAL.gold[0], 28, 62, 26, 56);
  // brooch: a drop
  body.text(15, 54, [' k ', 'kgk', 'gwg', 'ggd', ' k '], { k: PAL.gold[0], g: PAL.gold[2], w: PAL.white[5], d: PAL.gold[1] });
  bg.add(body);

  const head = new Art();
  // bun with a pencil through it
  const bun = new Art();
  bun.blob([[14, 9], [16, 3], [23, 1], [30, 3], [32, 9], [28, 14], [18, 14]], H[3]);
  bun.on([[24, 14], [30, 9], [30, 2], [34, 6], [32, 14], [26, 17]], H[2]);
  bun.curve([[17, 10], [19, 5], [25, 3], [29, 6]], H[4], true).curve([[19, 12], [21, 7], [26, 6], [29, 9]], H[1], true).curve([[17, 7], [20, 3], [24, 2]], H[5], true);
  bun.ink(H[0]);
  const pen = new Art();
  pen.line(8, 13, 38, 4, PAL.yellow[2]).line(8, 12, 38, 3, PAL.yellow[3]);
  pen.dots(PAL.pink[2], 8, 13, 8, 12, 9, 12, 9, 13).dots(PAL.metal[4], 10, 12, 11, 12, 10, 11).dots(PAL.metal[2], 10, 13, 11, 12).dots(PAL.skin[4], 37, 3, 38, 3, 39, 3).dots(PAL.skin[2], 37, 4, 38, 4).dots(INK, 40, 2, 40, 3);
  pen.ink(PAL.yellow[0]);
  head.add(pen); head.add(bun);
  // neck
  const n = new Art();
  n.blob([[25, 40], [41, 40], [41, 50], [34, 55], [26, 50]], S[2]);
  n.on([[24, 42], [43, 40], [42, 49], [33, 51]], S[1]);
  n.dots(S[1], 30, 52, 31, 53, 36, 52);
  head.add(n);
  // far ear hidden, near ear
  const ear = new Art();
  ear.blob([[16, 28], [14, 31], [15, 36], [19, 38], [21, 30]], S[3]);
  ear.dots(S[1], 16, 31, 17, 30, 17, 33, 18, 34).ink(S[0]);
  ear.dots(PAL.white[5], 16, 39).dots(PAL.white[2], 16, 40, 17, 39).dots(PAL.white[1], 17, 40);
  head.add(ear);
  // face
  const f = new Art();
  f.blob([[18, 22], [17.5, 31], [19, 38], [24, 43], [30, 47], [35, 48], [40, 45], [44.5, 39], [45, 33], [44, 28], [45, 21], [40, 14], [30, 11], [21, 15]], S[3]);
  f.on([[37, 49], [41, 41], [44, 34], [42, 28], [42, 18], [48, 20], [48, 42], [41, 49]], S[2]);
  f.on([[24, 45], [32, 45], [40, 43], [38, 50], [28, 50]], S[2]);
  f.on([[30, 44], [34, 43], [38, 44], [36, 46], [32, 46]], S[3]);
  f.on([[20, 25], [26, 18], [35, 19], [32, 25], [22, 27]], S[4]);
  f.on([[20, 37], [23, 35], [27, 37], [26, 39], [22, 40]], S[4]);
  f.ink(S[0]);
  // cheeks
  const bl = mix(S[3], PAL.pink[2], glad ? 0.5 : 0.34);
  f.on([[20, 39], [23, 37], [27, 39], [25, 42], [21, 42]], bl).on([[39, 38], [42, 37], [44, 39], [42, 42], [39, 41]], mix(S[2], PAL.pink[2], 0.35));
  head.add(f);
  // hair swept up from a centre parting
  const h = new Art();
  h.blob([[17, 32], [14, 29], [13, 21], [18, 13], [26, 9], [35, 8], [43, 12], [48, 20], [47.5, 27], [45, 29], [44, 23], [41, 18], [36, 15], [31, 17], [25, 20], [21, 24], [19, 30]], H[3]);
  h.on([[36, 7], [47, 13], [50, 28], [44, 30], [43, 22], [39, 16]], H[2]);
  h.on([[14, 31], [15, 24], [20, 20], [21, 23], [18, 33]], H[2]);
  h.curve([[16, 27], [17, 20], [23, 14], [31, 10]], H[4], true).curve([[17, 25], [19, 19], [25, 14], [31, 11]], H[5], true);
  h.curve([[18, 26], [21, 20], [27, 15], [32, 11]], H[1], true).curve([[21, 23], [25, 18], [30, 14], [33, 11]], H[4], true).curve([[24, 20], [29, 16], [33, 12]], H[1], true);
  h.curve([[46, 26], [45, 19], [40, 14], [35, 11]], H[1], true).curve([[43, 19], [39, 15], [35, 12]], H[3], true).curve([[47, 22], [44, 15], [38, 10]], H[4], true);
  h.ink(H[0]);
  // a few escaped wisps
  h.dots(H[3], 13, 33, 12, 34).dots(H[4], 27, 7, 24, 8).dots(H[2], 48, 30, 49, 31);
  head.add(h);
  // eyes behind glasses
  const iris = [PAL.limna[1], PAL.limna[3], PAL.limna[5]];
  if (glad) { eyeHappy(head, 21, 30, 7, S); eyeHappy(head, 36, 30, 6, S); } else {
    eye(head, 21, oro ? 28 : 29, { S, side: -1, iris, h: oro ? 4 : 3, look: oro ? 0 : 0.6, w: 7 });
    eye(head, 36, oro ? 28 : 29, { S, side: 1, iris, h: oro ? 4 : 3, look: oro ? -0.6 : 0, w: 6 });
  }
  // rims
  const G = PAL.gold;
  const rim = (x, y, w, hh) => {
    for (let i = 2; i < w - 2; i++) { head.set(x + i, y, G[i < w / 2 ? 2 : 1]); head.set(x + i, y + hh - 1, G[0]); }
    for (let j = 2; j < hh - 2; j++) { head.set(x, y + j, G[1]); head.set(x + w - 1, y + j, G[0]); }
    head.dots(G[1], x + 1, y + 1, x + w - 2, y + 1).dots(G[0], x + 1, y + hh - 2, x + w - 2, y + hh - 2);
  };
  rim(18, 27, 13, 10); rim(34, 27, 11, 10);
  head.dots(G[1], 31, 30, 32, 29, 33, 30);
  head.dots(PAL.white[5], 28, 29, 27, 30, 42, 29);
  // brows: one always a little higher than the other
  const brow = (...pts) => head.curve(pts, H[2], false, 1).curve(pts, H[1]);
  if (oro) { brow([20, 25], [24, 24], [29, 21]); brow([36, 21], [40, 23], [43, 25]); }
  else if (glad) { brow([20, 24], [24, 21], [29, 22]); brow([36, 23], [39, 22], [43, 24]); }
  else { brow([20, 24], [23, 21], [29, 23]); brow([36, 25], [40, 24], [43, 25]); }
  // nose
  head.dots(S[4], 32, 31, 32, 32, 32, 33, 32, 34, 33, 35, 33, 36, 32, 36).dots(S[2], 34, 33, 34, 34, 34, 36, 30, 36, 31, 37, 33, 37).dots(S[1], 35, 34, 36, 35, 36, 36, 35, 37, 34, 38, 32, 38, 30, 37).dots(S[0], 33, 38);
  // smile lines and mouth
  head.curve([[29, 38], [27, 40], [26, 43]], S[1]).curve([[38, 38], [40, 40], [40, 43]], S[1]);
  if (glad) head.text(28, 40, ['r........r', '.kkkkkkkk.', '.kwwwwwwk.', '..kpppkk..', '...kkk....'], { k: S[0], r: S[1], w: PAL.white[5], p: PAL.pink[1] });
  else if (oro) head.text(29, 41, ['..kkkkk..', '.k.....k.', '..rrrr...'], { k: S[0], r: S[1] });
  else head.text(28, 40, ['.........k', '..k....kk.', '...kkkk...', '....rrr...'], { k: S[0], r: mix(S[2], PAL.pink[2], 0.4) });
  bg.add(head, 0, oro ? 1 : 0);
  return bg;
};

CAST.bengt = (mood) => {
  const glad = mood === 'glad', oro = mood === 'orolig';
  const S = SKIN.solig, H = ['#4c4a5c', PAL.stone[1], PAL.stone[2], PAL.stone[3], PAL.metal[4], PAL.white[5]];
  const bg = backdrop(['#a67a3e', '#bf9450', '#d3ac62', '#e6c67e'], 24, 18);
  // checked shirt, braces
  const B = PAL.blue, body = new Art();
  body.blob([[2, 65, 1], [3, 57], [11, 51], [23, 48], [42, 48], [54, 51], [62, 57], [63, 65, 1]], (x, y) => {
    const v = (x + (y >> 3)) % 7 < 2, h = y % 6 < 2, t = x < 14 ? 3 : x < 44 ? 2 : 1;
    return v && h ? B[Math.max(0, t - 2)] : v || h ? mix(B[t], B[t - 1], 0.6) : B[t] === B[3] ? mix(B[3], B[4], 0.3) : mix(B[t], B[t + 1], 0.35);
  });
  body.ink(B[0]);
  const R = PAL.red;
  body.poly([[12, 49], [16, 48], [20, 65], [15, 65]], R[2]).poly([[12, 49], [13, 49], [16, 65], [15, 65]], R[3]).poly([[16, 48], [17, 48], [21, 65], [20, 65]], R[0]);
  body.poly([[48, 48], [52, 49], [51, 65], [46, 65]], R[1]).poly([[48, 48], [49, 48], [47, 65], [46, 65]], R[2]).poly([[52, 49], [53, 49], [52, 65], [51, 65]], R[0]);
  body.rect(16, 58, 4, 2, PAL.gold[2]).rect(47, 58, 4, 2, PAL.gold[1]);
  // open collar
  body.poly([[20, 46], [44, 46], [31, 62]], S[2]).poly([[27, 46], [44, 46], [32, 61]], S[1]);
  body.poly([[17, 48], [22, 46], [31, 58], [25, 64]], B[3]).poly([[18, 48], [21, 47], [25, 53], [22, 56]], mix(B[3], B[4], 0.5)).poly([[41, 46], [47, 48], [39, 64], [32, 58]], B[2]);
  body.curve([[22, 46], [31, 58], [31, 65]], B[0]).curve([[41, 46], [32, 58]], B[0]).curve([[17, 48], [25, 64], [31, 58]], B[0]).curve([[47, 48], [39, 64], [32, 58]], B[0]).dots(B[4], 33, 62, 33, 63);
  bg.add(body);

  const head = new Art();
  head.blob([[24, 40], [45, 36], [46, 50], [34, 56], [25, 50]], S[1]);                                  // thick neck
  // ear
  const ear = new Art();
  ear.blob([[45, 26], [50, 25], [52, 29], [50, 35], [46, 37]], S[2]).on([[46, 27], [49, 26], [50, 29], [47, 31]], mix(S[3], PAL.pink[2], 0.4));
  ear.dots(S[1], 48, 28, 49, 29, 49, 30, 48, 31, 47, 32, 47, 33).ink(S[0]);
  head.add(ear);
  // boxy face turned to the left
  const f = new Art();
  f.blob([[17, 20], [16.5, 26], [17.5, 30], [16, 34], [17, 41], [21, 47], [28, 50], [36, 49], [43, 44], [47, 36], [48, 24], [44, 16], [24, 14]], S[3]);
  f.on([[40, 51], [44, 42], [42, 34], [44, 24], [43, 14], [52, 16], [52, 44]], S[2]);
  f.on([[20, 47], [28, 47], [36, 46], [44, 40], [42, 52], [22, 52]], S[2]);
  f.on([[31, 35], [35, 33], [41, 35], [41, 40], [35, 41]], mix(S[3], PAL.red[4], 0.4)).on([[32, 35], [35, 33], [38, 34], [35, 36]], S[4]);
  f.on([[16, 33], [18, 33], [20, 37], [18, 40]], mix(S[3], PAL.red[4], 0.45));
  f.ink(S[0]);
  // stubble
  for (let y = 41; y < 51; y++) for (let x = 18; x < 46; x++) if ((x + y * 2) % 4 === 0 && f.has(x, y) && f.has(x + 1, y + 1) && f.has(x - 1, y)) f.set(x, y, mix(S[2], H[1], 0.35));
  head.add(f);
  // shade from the peak
  head.on([[14, 18], [48, 18], [48, 25], [38, 26], [26, 25], [15, 27]], S[2]);
  // sideburn
  const sb = new Art();
  sb.blob([[43, 18], [49, 18], [48.5, 27], [46, 34], [44, 32], [43.5, 26]], H[2]).on([[46, 17], [51, 17], [48, 35], [46, 33]], H[1]).dots(H[4], 44, 22, 44, 24, 45, 27, 45, 30).ink(H[0]);
  head.add(sb);
  // eyes: small and narrow under heavy brows
  const iris = [PAL.blue[1], PAL.blue[2], PAL.blue[4]];
  if (glad) { eyeHappy(head, 19, 29, 6, S); eyeHappy(head, 32, 29, 7, S); } else {
    eye(head, 19, 28, { S, w: 6, h: oro ? 4 : 3, iris, side: -1, look: oro ? 0.6 : 0, iw: 3 });
    eye(head, 32, 28, { S, w: 7, h: oro ? 4 : 3, iris, side: 1, look: oro ? 0 : -1 });
    head.dots(S[1], 40, 30, 41, 29, 41, 32, 42, 33);
  }
  const br = (...p) => { head.curve(p, H[4], false, 2).curve(p, H[2], false, 0); head.curve(p.map(([x, y]) => [x, y + 2]), H[1]); };
  if (oro) { br([18, 25], [22, 23], [26, 22]); br([31, 22], [36, 23], [42, 26]); }
  else if (glad) { br([18, 24], [22, 22], [26, 24]); br([31, 23], [36, 21], [42, 24]); }
  else { br([18, 23], [22, 23], [27, 25]); br([31, 25], [36, 22], [42, 24]); }
  head.dots(H[5], 20, oro ? 24 : 22, 36, oro ? 23 : 21);
  // nose: big and burnt by the sun
  const N = [PAL.red[1], mix(PAL.tile[2], S[1], 0.4), mix(PAL.red[3], S[2], 0.45), mix(PAL.red[4], S[3], 0.35), mix(PAL.red[4], S[4], 0.65)];
  const no = new Art();
  no.blob([[25, 26], [23, 32], [19, 36], [20, 40], [25, 41], [31, 41], [33, 38], [30, 34], [29, 27]], N[2]);
  no.on([[24, 25], [27, 26], [27, 33], [23, 38], [19, 37]], N[3]).on([[21, 35], [24, 33], [26, 35], [24, 37], [21, 37]], N[4]).dots(PAL.white[5], 22, 35, 23, 35);
  no.on([[20, 40], [26, 39], [33, 38], [33, 43], [20, 43]], N[1]);
  for (let y = 24; y < 33; y++) for (let x = 20; x < 32; x++) if (no.has(x, y) && y < 31) no.set(x, y, x < 26 ? S[3] : S[2]);
  no.dots(S[4], 24, 28, 24, 29, 24, 30, 24, 31);
  no.curve([[21, 33], [18, 36], [19, 39]], N[1]).curve([[31, 35], [33, 38], [32, 41]], N[0]).dots(N[0], 19, 40, 20, 40);
  head.add(no);
  // moustache like a doormat
  const m = new Art(), up = glad ? -1 : oro ? 1.5 : 0;
  m.blob([[13, 43 + up * 2], [16, 40 + up], [21, 39], [25, 41], [30, 39], [36, 40 + up], [42, 44 + up * 2], [41, 47 + up], [36, 47 + up], [31, 46], [25, 45], [20, 47], [15, 47 + up]], H[3]);
  m.on([[12, 45 + up], [20, 45], [25, 43], [32, 45], [43, 45 + up], [42, 50], [12, 50]], H[2]);
  m.on([[13, 42 + up], [18, 40], [22, 40], [18, 43], [14, 44 + up]], H[5]);
  for (const x of [17, 20, 23, 28, 31, 34, 37]) m.curve([[25 + (x - 25) * 0.6, 40], [x, 43], [x + (x < 25 ? -2 : 2), 48]], H[1], true);
  m.curve([[28, 41], [33, 42], [38, 44 + up]], H[4], true);
  m.ink(H[0]);
  if (glad) head.blob([[19, 45], [33, 45], [31, 49], [26, 50], [21, 49]], INK).rect(21, 46, 11, 1, PAL.white[4]).rect(23, 48, 6, 1, PAL.pink[1]);
  else head.curve([[22, 48], [26, 48], [30, 48]], S[0]).curve([[23, 49], [26, 50], [29, 49]], mix(S[1], PAL.pink[1], 0.4));
  // a straw to chew on
  if (!oro) { head.curve([[22, 48], [15, 51], [7, 50]], PAL.straw[1]).curve([[21, 47], [15, 50], [8, 49]], PAL.straw[4]); head.dots(PAL.straw[2], 6, 48, 5, 49, 4, 48, 4, 50, 3, 49, 7, 47).dots(PAL.straw[4], 5, 48, 4, 49, 6, 49).dots(PAL.straw[0], 5, 51, 6, 50, 3, 51, 2, 50); }
  head.add(m);
  // cap
  const G = PAL.green, c = new Art();
  c.blob([[16, 20], [16, 12], [22, 5], [33, 2], [43, 5], [49, 12], [50, 21], [40, 20], [28, 19]], G[2]);
  c.on([[36, 1], [46, 5], [52, 14], [51, 23], [42, 21], [43, 12]], G[1]);
  c.on([[17, 17], [18, 11], [24, 5], [30, 4], [26, 9], [22, 16]], G[3]);
  c.on([[16, 20], [17, 10], [25, 4], [30, 8], [31, 20]], PAL.cream[1]).on([[24, 20], [27, 9], [27, 4], [33, 9], [33, 21]], PAL.cream[0]).on([[17, 17], [18, 12], [22, 7], [24, 9], [20, 16]], PAL.cream[3]);
  c.curve([[31, 20], [31, 10], [28, 3]], G[0], true).curve([[42, 20], [41, 10], [35, 3]], G[0], true).curve([[33, 19], [33, 10], [31, 4]], G[3], true);
  c.ink(G[0]);
  c.dots(G[4], 33, 1, 34, 1).dots(G[0], 32, 1, 35, 1, 33, 0, 34, 0);
  c.text(20, 7, ['...g...', '.g.g.g.', '.gg.gg.', 'g.gGg.g', 'gg.G.gg', '.ggGgg.', '...G...', '..G....'], { g: PAL.gold[1], G: PAL.gold[0] });
  const pk = new Art();
  pk.blob([[6, 22], [10, 18], [18, 16], [29, 17], [36, 20], [32, 22], [22, 21], [13, 24], [8, 25]], G[2]);
  pk.on([[6, 22], [10, 18], [18, 16], [26, 17], [15, 19], [9, 23]], G[4]).on([[10, 24], [18, 21], [27, 20], [36, 20], [32, 24], [20, 23], [10, 27]], G[1]);
  pk.ink(G[0]);
  c.add(pk);
  head.add(c);
  bg.add(head, 0, oro ? 1 : 0);
  return bg;
};

CAST.monika = (mood) => {
  const glad = mood === 'glad', oro = mood === 'orolig';
  const S = PAL.skin, H = [PAL.wood[0], mix(PAL.wood[0], PAL.wood[1], 0.7), PAL.wood[1], PAL.wood[2], PAL.wood[3], PAL.wood[4]];
  const bg = backdrop(['#4d6280', '#64799a', '#7f95b0', '#9fb3c4'], 26, 18);
  for (const [x, y, l] of [[7, 5, 5], [14, 17, 4], [4, 27, 5], [56, 8, 5], [60, 22, 4], [51, 2, 3], [57, 36, 4], [9, 40, 4], [46, 3, 2]]) bg.line(x, y, x - 1, y + l, '#b9cad4').dots('#dce7ea', x - 1, y + l);
  // rain jacket
  const Y = PAL.yellow, body = new Art();
  body.blob([[3, 65, 1], [5, 57], [13, 52], [22, 49], [43, 49], [51, 52], [58, 57], [61, 65, 1]], Y[2]);
  body.on([[1, 66], [4, 56], [14, 50], [22, 49], [14, 56], [10, 66]], Y[3]).on([[45, 48], [62, 52], [62, 66], [48, 66], [49, 56]], Y[1]);
  body.on([[6, 60], [9, 55], [14, 53], [10, 58], [8, 65]], Y[4]);
  body.curve([[15, 54], [17, 60], [16, 66]], Y[1], true).curve([[50, 54], [48, 60], [49, 66]], Y[0], true);
  // hood lying round the neck
  body.blob([[16, 50], [19, 45], [27, 46], [32, 53], [38, 46], [46, 45], [49, 50], [44, 56], [35, 60], [30, 60], [21, 56]], Y[3]);
  body.on([[36, 60], [40, 52], [42, 46], [51, 46], [49, 54]], Y[2]).on([[20, 56], [30, 58], [45, 55], [36, 62], [28, 62]], Y[1]);
  body.curve([[17, 50], [21, 47], [27, 49]], Y[4]).curve([[21, 54], [28, 57], [32, 58]], Y[2]);
  body.ink(Y[0]);
  body.blob([[24, 46], [41, 46], [36, 54], [32, 57], [28, 54]], PAL.white[3]).blob([[34, 46], [42, 46], [37, 54], [33, 57]], PAL.white[2]);
  body.curve([[23, 47], [28, 54], [32, 58]], Y[0]).curve([[42, 47], [37, 54], [32, 58]], Y[0]);
  body.line(32, 58, 32, 64, Y[0]).dots(PAL.metal[4], 33, 59, 33, 60).dots(PAL.metal[2], 33, 61);
  body.dots(PAL.metal[4], 26, 60, 26, 61, 39, 60, 39, 61).dots(Y[0], 27, 62, 40, 62);
  bg.add(body);

  const head = new Art();
  // back of the bob
  const bk = new Art();
  bk.blob([[14, 40], [13, 26], [17, 12], [31, 5], [45, 10], [50, 24], [50, 40], [46, 45], [40, 42], [22, 42], [17, 44]], H[1]);
  bk.ink(H[0]);
  head.add(bk);
  head.blob([[26, 40], [38, 40], [38, 51], [32, 55], [26, 50]], S[2]).on([[25, 42], [40, 40], [39, 49], [31, 50]], S[1]);
  // narrow face
  const f = new Art();
  f.blob([[18.5, 22], [18.5, 31], [20.5, 38], [26, 45], [31.5, 48], [37, 45], [42.5, 38], [45, 31], [45, 22], [40, 14], [24, 13]], S[3]);
  f.on([[38, 48], [42, 38], [43, 30], [42, 20], [47, 18], [48, 40]], S[2]).on([[25, 45], [32, 46], [39, 43], [36, 50], [27, 50]], S[2]);
  f.on([[20, 34], [23, 33], [27, 35], [25, 38], [21, 37]], S[4]).on([[24, 24], [30, 21], [36, 23], [33, 26], [26, 26]], S[4]);
  f.on([[20, 37], [24, 36], [26, 38], [24, 41], [21, 40]], mix(S[3], PAL.pink[2], 0.3)).on([[39, 37], [43, 36], [43, 39], [40, 41]], mix(S[2], PAL.pink[2], 0.3));
  f.ink(S[0]);
  head.add(f);
  head.on([[17, 22], [24, 20], [38, 18], [46, 24], [45, 27], [37, 23], [24, 25], [18, 28]], S[2]);         // shade under the fringe
  const iris = [PAL.wood[1], PAL.wood[2], PAL.wood[4]];
  if (glad) { eyeHappy(head, 21, 30, 7, S); eyeHappy(head, 36, 30, 7, S); head.dots(S[1], 19, 30, 19, 32, 44, 30, 44, 32); }
  else {
    eye(head, 21, 29, { S, side: -1, iris, look: oro ? 0.6 : 0, h: 3 });
    eye(head, 36, 29, { S, side: 1, iris, look: oro ? 0.6 : 0, h: 3 });
    head.dots(INK, 20, 29, 43, 29);                                                                       // a touch of mascara
    head.dots(S[2], 23, 35, 24, 35, 25, 35, 39, 35, 40, 35, 41, 35, 19, 32).dots(S[1], 44, 32);            // long days show under the eyes
  }
  if (glad) { brow(head, [[21, 25], [24, 23], [28, 24]], H[1], S[1]); brow(head, [[36, 24], [40, 23], [43, 25]], H[1], S[1]); }
  else { brow(head, [[21, 26], [24, 25], [28, oro ? 21 : 22]], H[1], H[3]); brow(head, [[36, oro ? 21 : 23], [40, 24], [44, 26]], H[1], H[3]); }
  // long straight nose, smile lines
  head.dots(S[4], 31, 28, 31, 29, 31, 30, 31, 31, 31, 32, 31, 33, 31, 34, 31, 35, 32, 35, 32, 36).dots(S[2], 33, 30, 33, 31, 33, 32, 33, 33, 34, 34, 29, 36).dots(S[1], 34, 34, 35, 35, 35, 36, 34, 37, 33, 38, 32, 38, 30, 37, 29, 37);
  head.curve([[27, 38], [25, 40], [25, 42]], S[2]).curve([[37, 38], [39, 40], [39, 42]], mix(S[1], S[2], 0.6));
  if (glad) head.text(26, 40, ['.k.......k', '..kkkkkkk.', '..kwwwwwk.', '...kpppk..', '....kkk...'], { k: S[0], w: PAL.white[5], p: PAL.pink[1] });
  else if (oro) head.text(27, 41, ['...rrr...', '..rkkkr..', '.kkrrrkk.', '.k.....k.'], { k: S[0], r: mix(S[2], PAL.pink[2], 0.5) });
  else head.text(27, 40, ['...r.r....', 'k.rrrrr.k.', '.kkkkkkk..', '..rrrrr...', '...sss....'], { k: S[0], r: mix(PAL.pink[2], S[2], 0.45), s: S[2] });
  // the bob: fringe swept to the side, tips curl in under the jaw
  const h = new Art();
  h.blob([[15, 42], [12.5, 34], [13, 22], [18, 11], [30, 5], [43, 8], [50, 19], [51, 33], [49, 42], [45, 45], [43, 42], [45, 35], [45.5, 27], [42, 21], [37, 17], [32, 22], [24, 25], [19.5, 27], [19, 35], [20.5, 41], [18, 45]], H[2]);
  h.on([[44, 8], [54, 20], [52, 46], [44, 46], [46, 34], [46, 22]], H[1]).on([[14, 40], [18, 38], [21, 41], [17, 47], [13, 45]], H[1]);
  h.on([[15, 30], [16, 20], [21, 12], [29, 8], [24, 14], [19, 21], [17, 31]], H[3]).on([[27, 22], [33, 16], [40, 10], [38, 14], [33, 20]], H[3]);
  h.curve([[16, 27], [18, 19], [23, 13], [29, 10]], H[4], true).curve([[17, 27], [19, 19], [24, 14]], H[5], true).curve([[28, 21], [33, 16], [39, 11]], H[4], true);
  h.curve([[20, 25], [26, 21], [34, 13], [41, 9]], H[1], true).curve([[25, 24], [31, 19], [38, 12]], H[1], true).curve([[15, 38], [15, 28], [18, 20]], H[1], true).curve([[48, 38], [48, 27], [44, 15], [38, 9]], H[2], true);
  h.on([[40, 9], [44, 13], [47, 21], [49, 33], [47, 34], [46, 24], [43, 18], [39, 14], [37, 13]], mix(H[2], H[3], 0.6)).curve([[42, 11], [47, 20], [49, 32]], H[3], true);
  h.curve([[39, 10], [36, 14], [30, 20]], PAL.stone[3], true).curve([[40, 10], [43, 15], [46, 22], [47, 30]], PAL.stone[3], true).curve([[38, 11], [34, 16]], PAL.metal[4], true).curve([[37, 10], [33, 14], [27, 20]], PAL.stone[2], true);   // greying at the parting
  h.ink(H[0]);
  head.add(h);
  head.dots(PAL.gold[2], 20, 42).dots(PAL.gold[0], 20, 43);
  bg.add(head, 0, oro ? 1 : 0);
  // folder hugged to the chest, papers sticking up
  const F = PAL.blue, fo = new Art();
  fo.poly([[33, 55], [55, 50], [56, 54], [34, 58]], PAL.cream[3]).poly([[37, 52], [50, 49], [51, 54], [38, 56]], PAL.cream[2]).line(39, 53, 48, 51, PAL.stone[2]);
  fo.poly([[31, 57], [59, 51], [63, 66], [33, 66]], F[2]).poly([[31, 57], [59, 51], [60, 53], [31, 59]], F[4]).poly([[54, 53], [60, 52], [64, 66], [57, 66]], F[1]);
  fo.poly([[46, 57], [55, 55], [56, 60], [47, 62]], PAL.cream[2]).line(48, 58, 53, 57, PAL.stone[1]).line(48, 60, 52, 59, PAL.stone[2]);
  fo.ink(F[0]);
  bg.add(fo);
  fingers(bg, S, [[31, 57, 8], [32, 60, 9], [32, 63, 8]], [[27, 66], [25, 61], [28, 58], [33, 59], [35, 66]]);
  return bg;
};

CAST.yvonne = (mood) => {
  const glad = mood === 'glad', oro = mood === 'orolig';
  const S = SKIN.rosig, H = [PAL.tile[0], PAL.falu[1], PAL.tile[1], PAL.tile[2], PAL.tile[3], PAL.tile[4]];
  const bg = backdrop(['#8a6b8e', '#ab86a0', '#cda3ab', '#eac3b2'], 26, 20);
  // vest over a striped jumper
  const O = PAL.orange, body = new Art();
  body.blob([[1, 65, 1], [3, 57], [11, 51], [23, 48], [42, 48], [53, 51], [61, 57], [64, 65, 1]], (x, y) => ((y + Math.round(Math.abs(x - 32) / 9)) % 6 < 3 ? (x > 48 ? PAL.white[2] : PAL.white[4]) : (x > 48 ? PAL.blue[0] : PAL.blue[1])));
  body.ink(PAL.blue[0]);
  const v = new Art();
  v.blob([[11, 66, 1], [11, 55], [17, 48], [24, 47], [27, 54], [32, 61], [37, 54], [41, 47], [48, 48], [54, 55], [54, 66, 1]], O[2]);
  v.on([[10, 66], [11, 54], [18, 47], [22, 48], [17, 56], [16, 66]], O[3]).on([[44, 46], [56, 52], [56, 66], [47, 66], [48, 56]], O[1]);
  for (let y = 46; y < 65; y++) for (const x0 of [18, 43]) for (let i = 0; i < 5; i++) { const x = x0 + i + (x0 < 32 ? Math.round((y - 47) / 9) : -Math.round((y - 47) / 9)); if (v.has(x, y)) v.set(x, y, i === 0 || i === 4 ? PAL.yellow[3] : (y - i) % 8 < 2 ? PAL.white[5] : x0 < 32 ? PAL.metal[4] : PAL.metal[3]); }
  v.ink(O[0]);
  body.add(v);
  body.on([[24, 45], [41, 45], [37, 53], [32, 59], [27, 53]], S[2]).on([[25, 45], [42, 45], [38, 53], [31, 53]], S[1]);
  body.curve([[24, 47], [28, 54], [32, 60]], O[0]).curve([[41, 47], [37, 54], [32, 60]], O[0]);
  bg.add(body);

  const head = new Art();
  // the great curl cloud, back layer
  const K = [H[0], H[2], H[3], H[4], H[5]];
  curls(head, [[14, 44, 4, 1], [51, 44, 4, -1], [10, 38, 5, 0.4], [54, 38, 5, 0], [8, 30, 5, -0.4], [56, 30, 5, 0.5], [10, 21, 6, 0.3], [54, 21, 6, -0.5], [15, 12, 6, 0], [49, 12, 6, 0.6], [24, 6, 6, 0.4], [41, 6, 6, -0.3], [33, 5, 5, 0]], K);
  // broad face
  const f = new Art();
  f.blob([[17, 22], [16, 31], [18, 39], [24, 46], [31, 49], [38, 47], [45, 40], [47.5, 32], [47, 22], [41, 14], [24, 13]], S[3]);
  f.on([[39, 49], [44, 40], [45, 30], [43, 20], [50, 18], [51, 42]], S[2]).on([[23, 46], [31, 47], [41, 44], [37, 52], [26, 51]], S[2]);
  f.on([[18, 34], [22, 33], [26, 35], [24, 38], [19, 38]], S[4]).on([[24, 24], [30, 20], [36, 22], [33, 26], [26, 26]], S[4]);
  const bl = mix(S[3], PAL.pink[2], 0.45);
  f.on([[18, 38], [21, 36], [25, 38], [24, 42], [20, 42]], bl).on([[40, 38], [44, 36], [47, 38], [44, 42], [41, 42]], mix(S[2], PAL.pink[2], 0.4));
  f.ink(S[0]);
  head.add(f);
  head.on([[15, 24], [20, 20], [32, 18], [44, 20], [49, 26], [44, 24], [32, 21], [20, 25]], S[2]);
  // eyes with a bit of blue shadow
  const iris = [PAL.green[1], PAL.green[2], PAL.green[4]], E = PAL.blue;
  head.on([[19, 29], [20, 26], [24, 25], [28, 27], [27, 29]], mix(E[3], S[3], 0.55)).on([[35, 29], [36, 27], [40, 25], [44, 26], [44, 29]], mix(E[3], S[2], 0.55));
  if (glad) { eyeHappy(head, 20, 29, 7, S); eyeHappy(head, 36, 29, 7, S); }
  else { eye(head, 20, 28, { S, side: -1, iris, look: oro ? 0 : 0.6, crease: 0 }); eye(head, 36, 28, { S, side: 1, iris, crease: 0 }); head.dots(INK, 19, 28, 19, 27, 43, 28, 43, 27); }
  if (oro) { brow(head, [[19, 26], [23, 24], [27, 22]], H[1], H[2]); brow(head, [[36, 22], [40, 24], [44, 26]], H[1], H[2]); }
  else { brow(head, [[19, 25], [23, 22], [27, 23]], H[1], H[2]); brow(head, [[36, 24], [40, 23], [44, 25]], H[1], H[2]); }
  // upturned nose
  head.dots(S[4], 31, 31, 31, 32, 31, 33, 30, 34, 31, 34, 30, 35, 31, 35).dots(S[2], 33, 33, 34, 34, 28, 36, 33, 35).dots(S[1], 29, 37, 30, 36, 32, 36, 33, 37, 34, 36, 34, 35, 28, 35).dots(S[0], 30, 37, 32, 37);
  // the smile
  const P = PAL.pink;
  if (oro) head.text(26, 40, ['..rrrrrrr..', '.rkkkkkkkr.', '..k.....kk.', '..rrrrrr...'], { k: S[0], r: P[1] });
  else {
    head.text(22, 38, glad
      ? ['k.................k', '.krrrrrrrrrrrrrrrk.', '..kwwwwwwwwwwwwwk..', '..rkwwWwwWwwWwwkr..', '...rkmmmmmmmmmkr...', '....rkmppppmmkr....', '.....rrkkkkkrr.....', '.......rrrrr.......']
      : ['k.................k', '.krrr.........rrrk.', '..kkkrrrrrrrrrkkk..', '...rkwwwwwwwwwkr...', '....rkwWwwWwwkr....', '.....rrkkkkkrr.....', '.......RRRR........'], { k: S[0], r: P[1], R: P[2], w: PAL.white[5], W: PAL.white[3], m: PAL.red[0], p: P[2] });
  }
  // front curls tumble over the forehead
  curls(head, [[16, 33, 3, 0.5], [49, 33, 3, 0], [15, 27, 4, 0], [49, 26, 4, 0.6], [18, 20, 5, -0.4], [46, 19, 5, 0.3], [25, 16, 4, 0.7], [40, 16, 5, -0.2], [32, 15, 4, 0.2], [29, 19, 2, 0]], K);
  // sunglasses parked in the hair
  const g = new Art();
  g.blob([[17, 10], [23, 6], [30, 6], [31, 11], [27, 14], [20, 15]], PAL.purple[0]).blob([[35, 6], [42, 6], [48, 10], [46, 15], [39, 14], [35, 11]], PAL.purple[0]);
  g.on([[18, 11], [23, 7], [28, 7], [22, 12], [20, 14]], PAL.purple[2]).on([[36, 8], [41, 7], [44, 8], [40, 12], [37, 11]], PAL.purple[2]).dots(PAL.purple[4], 22, 8, 21, 9, 23, 8, 39, 8, 38, 9);
  g.line(30, 8, 36, 8, PAL.red[2]).ink(PAL.red[1]);
  head.add(g);
  // hoops
  for (const [x, y] of [[13, 41], [47, 42]]) head.text(x, y, ['.gg.', 'g..d', 'g..d', '.dd.'], { g: PAL.gold[2], d: PAL.gold[0] });
  bg.add(head, 0, oro ? 1 : 0);
  return bg;
};

CAST.student1 = (mood) => {                                                    // the one who rows
  const glad = mood === 'glad', oro = mood === 'orolig';
  const S = SKIN.mork, H = ['#1f1424', INK, '#3f2a42', '#5d4258', '#7d6076'];
  const bg = backdrop([PAL.water[1], '#1f586a', PAL.water[2], '#338290'], 22, 16);
  for (const [x, y, w] of [[3, 9, 7], [52, 14, 8], [6, 30, 5], [55, 33, 6], [2, 44, 6], [50, 5, 5], [57, 46, 5]]) bg.rect(x, y, w, 1, PAL.water[3]).rect(x + 2, y + 1, w - 3, 1, '#338290');
  // oar over the shoulder
  const o = new Art();
  o.poly([[48, 20], [51, 20], [58, 66], [55, 66]], PAL.wood[3]).poly([[48, 20], [49, 20], [56, 66], [55, 66]], PAL.wood[5]);
  o.blob([[44, 2], [50, 0], [54, 4], [55, 16], [52, 24], [48, 24], [45, 14]], PAL.wood[4]).on([[50, 0], [56, 3], [56, 20], [52, 26], [51, 12]], PAL.wood[3]).curve([[48, 2], [49, 12], [51, 23]], PAL.wood[2], true);
  o.on([[43, 0], [56, 0], [56, 7], [43, 8]], PAL.red[3]).on([[51, 0], [56, 0], [56, 7], [52, 7]], PAL.red[2]).ink(PAL.wood[0]);
  bg.add(o);
  const N = PAL.blue, body = new Art();
  body.blob([[3, 65, 1], [4, 57], [12, 51], [24, 48], [42, 48], [53, 51], [60, 57], [62, 65, 1]], N[1]).on([[1, 66], [4, 55], [13, 50], [12, 58], [10, 66]], N[2]).ink(N[0]);
  // life vest
  const O = PAL.orange, v = new Art();
  v.blob([[11, 66, 1], [10, 57], [14, 49], [21, 45], [26, 47], [31, 55], [31, 66, 1]], O[2]).blob([[33, 66, 1], [33, 55], [39, 47], [45, 45], [51, 49], [55, 57], [54, 66, 1]], O[2]);
  v.on([[9, 66], [10, 55], [15, 48], [21, 45], [18, 53], [15, 66]], O[3]).on([[46, 44], [56, 50], [56, 66], [48, 66], [50, 54]], O[1]).on([[22, 48], [26, 48], [31, 56], [31, 66], [28, 66], [28, 57]], O[1]).on([[33, 56], [38, 48], [40, 47], [37, 57], [36, 66], [33, 66]], O[3]);
  v.curve([[15, 50], [21, 51], [28, 55]], O[1], true).curve([[37, 54], [43, 51], [51, 51]], O[1], true).dots(O[4], 13, 53, 13, 54, 12, 55, 17, 48, 18, 47, 40, 49, 41, 48);
  v.ink(O[0]);
  v.rect(11, 58, 44, 3, INK).rect(11, 58, 44, 1, '#4b3a52').rect(28, 57, 8, 5, PAL.metal[1]).rect(29, 58, 6, 1, PAL.metal[3]).rect(31, 59, 2, 2, PAL.metal[0]);
  v.poly([[17, 62], [23, 62], [23, 66], [17, 66]], PAL.white[4]);
  body.add(v);
  bg.add(body);

  const head = new Art();
  head.blob([[25, 40], [43, 38], [43, 50], [34, 55], [26, 50]], S[2]).on([[24, 43], [44, 40], [44, 49], [33, 52]], S[1]);
  const ear = new Art();
  ear.blob([[43, 27], [47, 26], [49, 30], [47, 35], [44, 36]], S[2]).dots(S[1], 46, 28, 47, 29, 47, 30, 46, 32, 45, 33).dots(S[3], 45, 27, 46, 27).ink(S[0]).dots(PAL.gold[2], 47, 35);
  head.add(ear);
  const f = new Art();
  f.blob([[18, 19], [17, 26], [18.5, 30], [17, 35], [19, 42], [24, 48], [29.5, 50], [37, 47], [43, 40], [45.5, 30], [45, 19], [38, 13], [24, 13]], S[3]);
  f.on([[33, 52], [40, 43], [41, 32], [42, 18], [49, 17], [49, 42], [38, 52]], S[2]).on([[20, 45], [27, 48], [36, 46], [43, 40], [38, 52], [22, 52]], S[2]);
  f.on([[19, 24], [22, 17], [31, 17], [32, 23], [25, 25]], S[4]).on([[31, 34], [35, 33], [39, 35], [36, 38], [32, 37]], S[4]).dots(S[4], 19, 35, 19, 36, 20, 36, 19, 34);
  f.ink(S[0]);
  head.add(f);
  const iris = [PAL.wood[0], PAL.wood[1], PAL.wood[3]];
  if (glad) { eyeHappy(head, 20, 29, 6, S); eyeHappy(head, 32, 29, 7, S); }
  else { eye(head, 20, 27, { S, w: 6, side: -1, iris, look: oro ? -0.6 : 0.4, iw: 3 }); eye(head, 32, 27, { S, side: 1, iris, look: oro ? -0.6 : 0 }); }
  if (oro) { brow(head, [[19, 25], [22, 24], [26, 21]], H[0], H[2]); brow(head, [[32, 21], [36, 23], [41, 25]], H[0], H[2]); }
  else { brow(head, [[19, 24], [22, 24], [26, 25]], H[0], H[2]); brow(head, [[32, 23], [36, 20], [41, 22]], H[0], H[2]); }
  // broad nose, full lips
  head.dots(S[4], 28, 28, 28, 29, 28, 30, 28, 31, 27, 33, 28, 33, 27, 34).dots(S[2], 30, 30, 30, 31, 30, 32, 31, 33, 25, 35, 27, 36, 29, 36).dots(S[1], 24, 34, 24, 35, 25, 36, 28, 36, 30, 36, 31, 36, 32, 35, 32, 34).dots(S[0], 26, 36, 31, 37, 30, 37);
  const L = mix(S[2], PAL.pink[1], 0.45), L2 = mix(S[3], PAL.pink[2], 0.5);
  if (glad) head.text(20, 38, ['k..............k', '.kkkkkkkkkkkkkk.', '..kwwwwwwwwwwk..', '..rkwwwwwwwwkr..', '...rkppppppkr...', '....rkkkkkkr....', '.....RRRRRr.....'], { k: S[0], r: L, R: L2, w: PAL.white[5], p: PAL.pink[1] });
  else if (oro) head.text(22, 40, ['...rrrrr...', '..rkkkkkr..', '.kk.....kk.', '..rRRRRr...', '...ssss....'], { k: S[0], r: L, R: L2, s: S[1] });
  else head.text(21, 39, ['..............k', '...rrrrrrr..kk.', 'k.rkkkkkkkkkk..', '.kkwwwwwwwkr...', '..rkkkkkkkr....', '...RRRRRr......', '....sssss......'], { k: S[0], r: L, R: L2, w: PAL.white[5], s: S[1] });
  // short fade with twists on top
  const h = new Art();
  h.blob([[17, 21], [16.5, 14], [21, 9], [32, 7], [42, 9], [48, 15], [48.5, 26], [45, 29], [43.5, 22], [41, 17], [33, 16.5], [22, 17]], H[1]);
  h.on([[43, 16], [50, 16], [50, 30], [43, 30]], mix(S[1], H[2], 0.5)).on([[45, 24], [50, 24], [48, 31], [44, 30]], mix(S[2], H[2], 0.25));
  h.ink(H[0]);
  head.add(h);
  curls(head, [[20, 15, 3], [24, 14, 3, 0.5], [44, 15, 3, 0.4], [40, 14, 3], [36, 14, 3, 0.6], [32, 14, 3, 0], [28, 14, 3, -0.4], [21, 10, 4, 0.2], [43, 10, 4], [37, 9, 4, 0.5], [29, 8, 4, -0.2], [34, 6, 3, 0.2]], [H[0], H[1], H[2], H[3], H[4]], 0.1);
  // splashes: rowing is wet work
  for (const [x, y] of [[13, 25], [39, 24], [54, 42]]) head.dots(PAL.water[5], x, y).dots(PAL.water[4], x, y + 1, x - 1, y + 1);
  bg.add(head, 0, oro ? 1 : 0);
  return bg;
};

CAST.student2 = (mood) => {                                                    // the one with the cables
  const glad = mood === 'glad', oro = mood === 'orolig';
  const S = SKIN.oliv, H = ['#1b1430', PAL.purple[0], '#3d3566', '#5c5490', '#8f8bbd'];
  const bg = backdrop(['#5a4560', '#74586b', '#947178', '#b58f86'], 24, 18);
  // hoodie
  const C = ['#3a4258', '#566079', '#76829a', '#98a4b5', '#bcc6cd'], body = new Art();
  body.blob([[4, 65, 1], [5, 58], [12, 52], [23, 48], [42, 48], [52, 52], [59, 58], [61, 65, 1]], C[2]);
  body.on([[1, 66], [5, 56], [14, 50], [22, 49], [14, 57], [11, 66]], C[3]).on([[46, 49], [62, 53], [62, 66], [49, 66], [50, 57]], C[1]);
  body.blob([[15, 51], [18, 45], [27, 46], [32, 52], [38, 46], [47, 45], [50, 51], [44, 58], [32, 62], [21, 58]], C[3]).on([[36, 62], [41, 53], [43, 45], [52, 45], [50, 56]], C[2]).on([[19, 56], [32, 60], [46, 56], [38, 64], [26, 64]], C[1]);
  body.ink(C[0]);
  bg.add(body);
  const head = new Art();
  // hair at the back
  const bk = new Art();
  bk.blob([[16, 24], [14, 34], [17, 43], [24, 44], [28, 30]], H[1]).ink(H[0]);
  head.add(bk);
  head.blob([[25, 40], [39, 40], [39, 50], [32, 54], [26, 50]], S[2]).on([[24, 43], [41, 40], [40, 49], [31, 51]], S[1]);
  // cables looped round the neck, back to front
  const wire = (pts, c, hi) => { const w = new Art(); w.curve(pts, c, false, 2); w.curve(pts.map(([x, y]) => [x, y]), hi); w.ink(INK); head.add(w); };
  wire([[17, 46], [18, 52], [26, 57], [35, 57], [44, 52], [46, 46]], PAL.yellow[2], PAL.yellow[4]);
  wire([[15, 47], [18, 55], [28, 60], [38, 59], [46, 53], [47, 45]], PAL.metal[1], PAL.metal[3]);
  wire([[19, 45], [20, 50], [27, 53], [36, 53], [42, 49], [44, 45]], PAL.red[2], PAL.red[4]);
  wire([[42, 53], [46, 57], [45, 61], [47, 66]], PAL.red[2], PAL.red[4]);
  wire([[24, 58], [21, 62], [22, 67]], PAL.yellow[2], PAL.yellow[4]);
  // face, small and pointed, turned right
  const f = new Art();
  f.blob([[19, 21], [18.5, 30], [20.5, 38], [27, 45], [33.5, 48], [38, 45], [43, 38], [44.5, 32], [43.5, 27], [44.5, 21], [38, 13], [23, 14]], S[3]);
  f.on([[37, 49], [41, 39], [42, 30], [41, 18], [48, 18], [48, 42]], S[2]).on([[25, 44], [33, 46], [40, 43], [36, 51], [26, 50]], S[2]);
  f.on([[21, 35], [24, 34], [28, 36], [26, 39], [22, 38]], S[4]).ink(S[0]);
  f.on([[21, 39], [24, 38], [26, 40], [24, 42]], mix(S[3], PAL.pink[2], 0.25)).on([[39, 38], [42, 37], [42, 40], [40, 41]], mix(S[2], PAL.pink[2], 0.3));
  head.add(f);
  head.on([[17, 22], [28, 19], [45, 20], [45, 26], [36, 25], [26, 28], [19, 28]], S[2]);
  const iris = [PAL.wood[0], PAL.wood[1], PAL.wood[3]];
  if (glad) { eyeHappy(head, 21, 30, 7, S); eyeHappy(head, 36, 30, 6, S); }
  else { eye(head, 21, oro ? 28 : 29, { S, side: -1, iris, look: oro ? 0 : 0.6, h: oro ? 4 : 3 }); eye(head, 36, oro ? 28 : 29, { S, w: 6, side: 1, iris, look: 0.4, h: oro ? 4 : 3 }); }
  if (oro) brow(head, [[36, 22], [39, 23], [43, 26]], H[1], H[2]); else brow(head, [[35, 26], [39, 24], [43, 25]], H[1], H[2]);
  head.dots(S[4], 32, 32, 32, 33, 33, 34, 33, 35, 32, 35).dots(S[2], 34, 33, 34, 34, 30, 36).dots(S[1], 35, 35, 35, 36, 34, 37, 32, 37, 31, 36);
  if (glad) head.text(28, 40, ['k........k', '.kkkkkkkk.', '.kwwwwwwk.', '..kpppkk..', '...kkk....'], { k: S[0], w: PAL.white[5], p: PAL.pink[1] });
  else if (oro) head.text(29, 41, ['.kkk...', 'k...kkk', '..rr...'], { k: S[0], r: S[1] });
  else head.text(28, 40, ['.........k', '........k.', '.kkkkkkk..', '...rrr....'], { k: S[0], r: S[1] });
  head.dots(mix(S[2], H[2], 0.6), 23, 38, 24, 38, 25, 39);                                                 // soot from the soldering iron
  // choppy fringe over one eyebrow, teal tips
  const h = new Art();
  h.blob([[16, 33, 1], [13, 24], [15, 13], [24, 6], [36, 5], [45, 10], [48.5, 20], [47, 28, 1], [44, 22, 1], [42, 26, 1], [39, 20, 1], [36, 25, 1], [32, 21, 1], [29, 28, 1], [26, 23, 1], [22, 28, 1], [20.5, 26, 1], [19, 34, 1]], H[1]);
  h.on([[17, 26], [18, 15], [26, 8], [34, 7], [26, 13], [22, 22], [19, 30]], H[2]).on([[30, 21], [36, 12], [42, 9], [41, 18], [36, 23]], H[2]);
  h.curve([[18, 24], [20, 16], [26, 10]], H[3], true).curve([[24, 24], [28, 16], [34, 10]], H[3], true).curve([[34, 22], [38, 16], [40, 11]], H[3], true).curve([[20, 21], [22, 15], [27, 10]], H[4], true).curve([[44, 21], [43, 15], [40, 10]], H[3], true);
  h.curve([[27, 22], [31, 15], [36, 9]], H[0], true).curve([[40, 20], [41, 15], [38, 9]], H[0], true).curve([[17, 30], [17, 22], [21, 13]], H[0], true);
  const T = PAL.water;
  h.on([[27, 24], [31, 24], [29, 30], [26, 28]], T[3]).on([[34, 22], [38, 22], [36, 27], [33, 26]], T[3]).on([[20, 25], [24, 25], [22, 30], [19, 29]], T[3]).on([[40, 23], [44, 23], [42, 28]], T[2]).on([[14, 30], [20, 30], [18, 36], [15, 36]], T[3]).on([[45, 25], [49, 25], [48, 30], [45, 30]], T[2]);
  h.ink(H[0]);
  head.add(h);
  // safety goggles pushed up
  const g = new Art();
  g.blob([[12, 18], [17, 13], [48, 12], [51, 16], [48, 17], [17, 18], [13, 22]], PAL.metal[0]);
  g.blob([[18, 11], [23, 8], [31, 8], [33, 12], [31, 17], [21, 18], [18, 16]], PAL.orange[2]).blob([[34, 8], [41, 8], [46, 11], [46, 16], [43, 17], [35, 17], [33, 13]], PAL.orange[1]);
  g.on([[20, 12], [24, 10], [30, 10], [30, 15], [22, 16]], PAL.water[3]).on([[36, 10], [41, 10], [44, 12], [43, 15], [36, 15]], PAL.water[2]);
  g.on([[21, 12], [25, 10], [28, 10], [23, 15], [21, 15]], PAL.water[5]).on([[37, 10], [40, 10], [38, 13], [37, 13]], PAL.water[4]).dots(PAL.orange[4], 19, 11, 20, 10, 21, 9, 22, 9);
  g.ink(INK);
  head.add(g);
  bg.add(head, 0, oro ? 1 : 0);
  // connector dangling from the red cable, and the drawstring
  bg.text(43, 59, ['kkkkk', 'kmMmk', 'kmMmk', 'kkkkk'], { k: INK, m: PAL.metal[2], M: PAL.metal[4] });
  return bg;
};

CAST.student3 = (mood) => {                                                    // the one with the notebook
  const glad = mood === 'glad', oro = mood === 'orolig';
  const S = SKIN.brun, V = ['#2b2a55', '#3d4580', '#5668a6', '#7a92c4', '#a8bfdf'];
  const bg = backdrop(['#a8715a', '#c28d6c', '#d9aa82', '#ecc79c'], 26, 18);
  // coat and scarf
  const C = PAL.limna, body = new Art();
  body.blob([[4, 65, 1], [5, 58], [12, 52], [23, 49], [42, 49], [52, 52], [59, 58], [61, 65, 1]], C[3]);
  body.on([[1, 66], [5, 56], [14, 51], [21, 50], [14, 58], [11, 66]], C[4]).on([[46, 49], [62, 53], [62, 66], [49, 66], [50, 57]], C[2]).ink(C[0]);
  bg.add(body);
  const head = new Art();
  // scarf: outer drape first
  const sc = new Art();
  sc.blob([[15, 44], [13, 30], [16, 15], [25, 6], [36, 5], [46, 11], [51, 24], [50, 38], [48, 46], [51, 53], [44, 59], [32, 61], [19, 58], [13, 52]], V[2]);
  sc.on([[42, 6], [53, 16], [54, 56], [40, 62], [45, 48], [47, 36], [47, 22]], V[1]).on([[15, 40], [15, 27], [19, 15], [27, 8], [34, 7], [25, 14], [20, 25], [19, 40]], V[3]);
  sc.on([[15, 52], [19, 48], [28, 53], [40, 53], [48, 47], [50, 52], [42, 58], [31, 60], [19, 57]], V[2]).on([[16, 51], [20, 48], [29, 53], [36, 54], [28, 57], [19, 56]], V[3]);
  sc.curve([[17, 47], [24, 53], [34, 55], [46, 50]], V[0], true).curve([[19, 55], [28, 58], [38, 58], [47, 54]], V[1], true).curve([[16, 33], [17, 20], [25, 10]], V[4], true).curve([[18, 24], [22, 15], [28, 10]], V[4], true);
  sc.curve([[48, 40], [49, 26], [43, 11]], V[0], true).curve([[15, 44], [18, 47], [21, 49]], V[4], true);
  sc.ink(V[0]);
  head.add(sc);
  // face opening
  const f = new Art();
  f.blob([[20.5, 25], [20, 32], [22, 39], [27, 45], [32.5, 47.5], [38, 45], [43, 39], [44.5, 32], [44, 24], [39, 17.5], [32, 15.5], [25, 18]], S[3]);
  f.on([[36, 48], [41, 39], [42, 31], [41, 20], [47, 20], [47, 42]], S[2]).on([[25, 43], [32, 45], [40, 42], [36, 50], [26, 49]], S[2]);
  f.on([[22, 35], [25, 34], [28, 36], [26, 39], [23, 38]], S[4]).on([[27, 21], [32, 19], [37, 21], [34, 25], [28, 25]], S[4]);
  f.on([[22, 39], [25, 38], [27, 40], [25, 42]], mix(S[3], PAL.pink[2], 0.3)).on([[39, 38], [42, 37], [42, 40], [40, 41]], mix(S[2], PAL.pink[2], 0.3));
  f.on([[19, 24], [26, 16], [38, 16], [46, 24], [44, 24], [37, 19], [27, 19], [21, 28]], S[2]);
  f.ink(S[0]);
  head.add(f);
  // folds round the face, on top of the edge
  head.curve([[19, 34], [19, 24], [25, 16], [32, 14], [39, 16], [45, 24], [45, 34]], V[1]).curve([[18, 33], [18, 23], [24, 15], [32, 13], [40, 15]], V[4]);
  const iris = [PAL.wood[0], PAL.wood[1], PAL.wood[3]];
  if (glad) { eyeHappy(head, 22, 29, 7, S); eyeHappy(head, 36, 29, 7, S); }
  else { eye(head, 22, 28, { S, side: -1, iris, look: oro ? 0.6 : 0, crease: 1 }); eye(head, 36, 28, { S, side: 1, iris, look: oro ? 0.6 : 0 }); head.dots(INK, 21, 28, 21, 27, 43, 28, 43, 27); }
  const Q = PAL.wood;
  if (oro) { brow(head, [[22, 25], [25, 24], [28, 22]], Q[0], Q[1]); brow(head, [[36, 22], [39, 24], [42, 25]], Q[0], Q[1]); }
  else { brow(head, [[22, 25], [25, 23], [29, 24]], Q[0], Q[1]); brow(head, [[36, 23], [39, 21], [42, 23]], Q[0], Q[1]); }
  head.dots(S[4], 32, 29, 32, 30, 32, 31, 32, 32, 32, 33, 32, 34, 33, 35, 32, 35).dots(S[2], 34, 32, 34, 33, 34, 34, 30, 36).dots(S[1], 35, 35, 35, 36, 34, 37, 32, 37, 31, 36);
  const L = mix(S[2], PAL.pink[1], 0.35);
  if (glad) head.text(27, 39, ['k.........k', '.kkkkkkkkk.', '..kwwwwwwk.', '..rkpppkr..', '....kkk....'], { k: S[0], w: PAL.white[5], p: PAL.pink[1], r: L });
  else if (oro) head.text(29, 41, ['.kkkk..', 'k....k.', '.rrr...'], { k: S[0], r: L });
  else head.text(28, 40, ['........k', '.rr.rr.k.', 'kkkkkkk..', '..rrrr...'], { k: S[0], r: L });
  bg.add(head, 0, oro ? 1 : 0);
  // notebook held up, pen ready
  const nb = new Art();
  nb.poly([[4, 51], [26, 48], [30, 66], [6, 66]], PAL.gold[2]).poly([[4, 51], [7, 50], [10, 66], [6, 66]], PAL.gold[1]).poly([[7, 50], [26, 48], [26, 49], [7, 52]], PAL.gold[3]);
  nb.poly([[12, 54], [22, 53], [24, 61], [14, 62]], PAL.cream[3]);
  nb.text(16, 54, ['.d.', '.d.', 'dDd', 'dDd', '.d.'], { d: PAL.limna[3], D: PAL.limna[5] });
  nb.ink(PAL.gold[0]);
  for (let i = 0; i < 6; i++) nb.dots(PAL.metal[4], 8 + i * 3, 49 - Math.round(i * 0.4), 8 + i * 3, 48 - Math.round(i * 0.4)).dots(PAL.metal[1], 8 + i * 3, 50 - Math.round(i * 0.4));
  bg.add(nb);
  fingers(bg, S, [[24, 54, 7], [25, 57, 7], [25, 60, 7], [26, 63, 6]], [[27, 53], [34, 55], [36, 66], [28, 66]]);
  // the other hand taps the pen against the cheek
  const pn = new Art();
  pn.line(41, 39, 48, 54, PAL.red[3]).line(42, 39, 49, 54, PAL.red[2]).line(43, 39, 50, 54, PAL.red[1]).dots(PAL.metal[4], 41, 38, 42, 38).dots(PAL.metal[2], 43, 38).ink(PAL.red[0]);
  bg.add(pn);
  fingers(bg, S, [[43, 49, 7], [43, 52, 8], [44, 55, 7]], [[45, 50], [52, 52], [58, 66], [47, 66]]);
  return bg;
};

CAST.student4 = (mood) => {                                                    // the one with the cinnamon bun
  const glad = mood === 'glad', oro = mood === 'orolig';
  const S = SKIN.rosig, H = [PAL.tile[0], '#8f3c30', PAL.tile[2], PAL.orange[2], PAL.orange[3], PAL.orange[4]];
  const bg = backdrop(['#5f8f86', '#7baa9a', '#9cc3ab', '#c0d9bb'], 24, 18);
  // cable-knit jumper
  const C = ['#4a3a5e', PAL.purple[1], '#6a4c96', '#8b6bb3', '#b195d0'], K = PAL.leaf, body = new Art();
  body.blob([[3, 65, 1], [5, 57], [12, 51], [23, 48], [42, 48], [53, 51], [60, 57], [62, 65, 1]], K[2]);
  body.on([[1, 66], [5, 55], [14, 49], [22, 48], [14, 57], [11, 66]], K[3]).on([[46, 48], [62, 53], [62, 66], [49, 66], [50, 57]], K[1]);
  for (let y = 49; y < 65; y++) for (let x = 3; x < 62; x++) if (body.has(x, y)) { const m = (x + 40) % 9; if (m === 0) body.set(x, y, K[1]); else if (m === 4 && y % 4 < 2 || (m === 3 && y % 4 === 2) || (m === 5 && y % 4 === 0)) body.set(x, y, x > 48 ? K[2] : K[4]); }
  body.ink(K[0]);
  body.blob([[21, 46], [44, 46], [44, 51], [33, 55], [22, 51]], K[3]).on([[34, 45], [46, 45], [45, 52], [35, 56]], K[2]);
  for (let x = 22; x < 45; x += 2) body.line(x, 47 + Math.round(3 * Math.sin((x - 21) / 24 * 3.14)), x, 50 + Math.round(4 * Math.sin((x - 21) / 24 * 3.14)), K[1]);
  body.curve([[21, 50], [32, 55], [44, 50]], K[0]).curve([[22, 47], [32, 51], [43, 47]], K[0]);
  bg.add(body);
  const head = new Art();
  head.blob([[24, 40], [41, 40], [40, 50], [33, 52], [25, 49]], S[2]).on([[24, 42], [42, 40], [41, 50], [31, 50]], S[1]);
  const ear = new Art();
  ear.blob([[18, 27], [14, 26], [12.5, 30], [15, 36], [19, 36]], S[3]).dots(S[1], 15, 28, 14, 30, 15, 31, 16, 33, 17, 34).on([[13, 28], [16, 27], [16, 31], [14, 32]], mix(S[3], PAL.pink[2], 0.4)).ink(S[0]);
  head.add(ear);
  // long face, one cheek full of bun
  const f = new Art();
  f.blob([[18.5, 20], [18, 29], [18, 36], [21, 43], [27, 48], [34, 49], [41, 46], [46.5, 40], [46, 34], [43.5, 29], [44.5, 21], [38, 13], [24, 13]], S[3]);
  f.on([[37, 50], [44, 43], [44, 36], [42, 28], [42, 18], [49, 18], [50, 44]], S[2]).on([[21, 44], [30, 46], [40, 45], [37, 52], [24, 52]], S[2]);
  f.on([[20, 34], [23, 33], [27, 35], [25, 38], [21, 38]], S[4]).on([[23, 23], [29, 19], [36, 21], [33, 25], [25, 26]], S[4]).on([[38, 35], [42, 34], [44, 37], [41, 39], [38, 38]], S[4]);
  f.on([[19, 38], [22, 37], [26, 39], [24, 42], [20, 41]], mix(S[3], PAL.pink[2], 0.42)).ink(S[0]);
  head.add(f);
  // freckles
  head.dots(mix(S[2], PAL.tile[2], 0.45), 21, 35, 23, 36, 25, 35, 24, 38, 27, 37, 22, 38, 38, 34, 40, 36, 42, 35, 39, 38, 32, 33, 30, 35, 34, 35, 28, 34, 27, 21, 33, 20);
  const iris = [PAL.leaf[1], PAL.leaf[2], PAL.leaf[4]];
  if (!oro && !glad) { eye(head, 21, 28, { S, side: -1, iris, look: 0.6, h: 4 }); eye(head, 36, 28, { S, w: 6, side: 1, iris, look: 0.4, h: 4 }); }
  else if (glad) { eyeHappy(head, 21, 29, 7, S); eyeHappy(head, 36, 29, 6, S); }
  else { eye(head, 21, 28, { S, side: -1, iris, look: 0, h: 4 }); eye(head, 36, 28, { S, w: 6, side: 1, iris, look: 0, h: 4 }); }
  if (oro) { brow(head, [[20, 25], [24, 23], [28, 21]], H[1], H[2]); brow(head, [[36, 21], [39, 22], [43, 25]], H[1], H[2]); }
  else { brow(head, [[20, 25], [24, 22], [28, 23]], H[1], H[2]); brow(head, [[36, 23], [39, 21], [43, 23]], H[1], H[2]); }
  head.dots(S[4], 31, 30, 31, 31, 31, 32, 31, 33, 32, 34, 32, 35, 31, 35).dots(S[2], 33, 33, 33, 34, 29, 36).dots(S[1], 34, 35, 34, 36, 33, 37, 31, 37, 30, 36);
  if (glad) head.text(25, 41, ['k.........', '.k.....kk.', '..kkkkk...', '...rrr....'], { k: S[0], r: S[1] });
  else if (oro) head.text(26, 41, ['..kkkk....', '.k....kk..', '...rr.....'], { k: S[0], r: S[1] });
  else head.text(25, 41, ['k......k..', '.kkkkkk...', '...rrr....'], { k: S[0], r: S[1] });
  head.dots(PAL.wood[4], 24, 44, 28, 45, 33, 44).dots(PAL.white[5], 30, 45, 26, 42);
  // tall ginger quiff
  const h = new Art();
  h.blob([[17, 29, 1], [15, 21], [15, 13], [20, 7], [27, 6], [31, 1], [40, 1], [47, 6], [45, 9], [48, 14], [47, 22], [45, 27, 1], [43, 20], [38, 17], [32, 19], [26, 17], [21, 20], [20, 28, 1]], H[3]);
  h.on([[36, 18], [42, 10], [48, 6], [50, 16], [46, 28], [42, 20]], H[2]).on([[15, 28], [15, 18], [20, 17], [20, 28]], H[2]);
  h.curve([[19, 18], [22, 11], [30, 7], [38, 3]], H[5], true).curve([[17, 18], [19, 11], [26, 8]], H[4], true).curve([[27, 16], [32, 10], [41, 5]], H[4], true).curve([[23, 17], [28, 11], [36, 7]], H[2], true).curve([[33, 17], [38, 11], [45, 8]], H[1], true).curve([[40, 17], [43, 13], [46, 12]], H[3], true).curve([[18, 25], [18, 20]], H[1], true);
  h.ink(H[0]);
  head.add(h);
  bg.add(head, 0, oro ? 1 : 0);
  // the bun, one bite gone
  const W = PAL.wood, b = new Art(), dy = glad ? -2 : 2;
  b.blob([[37, 50 + dy], [40, 44 + dy], [47, 42 + dy], [54, 44 + dy], [58, 50 + dy], [56, 56 + dy], [49, 60 + dy], [41, 58 + dy]], W[4]);
  b.on([[50, 60 + dy], [55, 52 + dy], [55, 44 + dy], [61, 46 + dy], [60, 60 + dy]], W[3]).on([[39, 48 + dy], [43, 44 + dy], [49, 43 + dy], [45, 46 + dy], [41, 51 + dy]], W[5]);
  b.curve([[49, 51 + dy], [50, 52 + dy], [48, 53 + dy], [46, 51 + dy], [48, 48 + dy], [52, 49 + dy], [53, 53 + dy], [49, 56 + dy], [43, 54 + dy], [42, 49 + dy], [46, 45 + dy], [53, 45 + dy]], W[1], true);
  b.curve([[48, 47 + dy], [52, 48 + dy], [54, 51 + dy]], W[5], true).curve([[43, 53 + dy], [43, 49 + dy], [46, 46 + dy]], W[5], true);
  b.ink(W[1]);
  for (const [x, y] of [[44, 45], [49, 45], [53, 48], [44, 50], [48, 49], [50, 54], [55, 53], [47, 57], [43, 55]]) b.dots(PAL.white[5], x, y + dy).dots(PAL.white[3], x + 1, y + dy);
  for (const [x, y] of [[37, 46], [38, 48], [38, 45], [39, 44], [37, 49], [37, 47], [38, 46], [38, 47], [39, 45], [39, 46], [36, 48], [36, 49]]) b.clear(x, y + dy);
  b.dots(W[5], 40, 45 + dy, 40, 46 + dy, 39, 47 + dy, 39, 48 + dy, 38, 49 + dy, 38, 50 + dy);
  bg.add(b);
  fingers(bg, S, [[42, 57 + dy, 5], [47, 58 + dy, 5], [52, 57 + dy, 5]], [[44, 59 + dy], [56, 58 + dy], [58, 68], [44, 68]]);
  return bg;
};

CAST.krogaren = (mood) => {
  const glad = mood === 'glad', oro = mood === 'orolig';
  const S = SKIN.rosig, H = ['#1f1424', '#33202f', '#4a3040', '#6d4a55', '#9a7276'];
  const bg = backdrop(['#7a3b34', '#94503c', '#b06c48', '#cf9058'], 26, 18);
  for (const x of [5, 57]) bg.line(x, 0, x, 9, PAL.wood[0]).rect(x - 2, 9, 5, 5, PAL.gold[2]).rect(x - 1, 10, 2, 3, PAL.yellow[4]).rect(x - 2, 14, 5, 1, PAL.gold[0]);
  const W = PAL.white, body = new Art();
  body.blob([[0, 65, 1], [1, 58], [9, 52], [21, 48], [44, 48], [56, 52], [63, 58], [64, 65, 1]], W[4]);
  body.on([[45, 47], [66, 52], [66, 66], [50, 66], [51, 56]], W[2]).on([[10, 54], [14, 57], [13, 66], [9, 66]], W[3]).on([[30, 50], [47, 48], [47, 60], [40, 56]], W[3]);
  body.curve([[14, 54], [16, 60], [15, 66]], W[2], true).curve([[51, 54], [49, 60], [50, 66]], W[1], true).ink(W[0]);
  // apron with bib, bow tie, towel over the shoulder
  const A = PAL.limna, ap = new Art();
  ap.poly([[17, 58], [47, 58], [49, 66], [15, 66]], A[3]).poly([[40, 58], [47, 58], [49, 66], [42, 66]], A[2]).poly([[17, 58], [47, 58], [47, 59], [17, 59]], A[4]).poly([[18, 50], [21, 49], [22, 58], [19, 58]], A[3]).poly([[43, 49], [46, 50], [45, 58], [42, 58]], A[2]).ink(A[0]);
  body.add(ap).dots(W[1], 32, 56, 32, 57);
  const tw = new Art();
  tw.blob([[49, 48], [55, 47], [61, 53], [62, 66], [51, 66], [50, 56]], PAL.cream[2]).on([[57, 47], [64, 52], [64, 66], [58, 66], [58, 56]], PAL.cream[1]);
  for (const y of [57, 59]) tw.line(50, y + 1, 63, y, PAL.red[3]);
  tw.ink(PAL.cream[0]).outline(W[0]);
  body.add(tw);
  bg.add(body);
  const head = new Art();
  // a round, well fed face with a double chin
  head.blob([[21, 40], [44, 40], [46, 47], [40, 53], [32, 55], [24, 53], [19, 47]], S[2]).on([[30, 48], [46, 42], [48, 48], [40, 55], [30, 56]], S[1]).ink(S[0]);
  for (const d of [1, -1]) { const e = new Art(), x = d > 0 ? 15 : 49; e.ellipse(x, 31, 3, 4.5, d > 0 ? S[3] : S[2]).dots(S[1], x, 30, x, 31, x - d, 32).ink(S[0]); head.add(e); }
  const f = new Art();
  f.blob([[18, 18], [16, 27], [14.5, 36], [18, 44], [25, 48.5], [32, 49.5], [39, 48.5], [46, 44], [49.5, 36], [48, 27], [46, 18], [39, 10], [25, 10]], S[3]);
  f.on([[41, 49], [46, 40], [46, 28], [43, 14], [51, 16], [53, 42]], S[2]).on([[18, 43], [25, 46], [33, 47], [42, 45], [48, 40], [42, 52], [22, 52]], S[2]);
  f.on([[22, 20], [28, 14], [36, 15], [34, 20], [26, 22]], S[4]).on([[16, 33], [20, 32], [24, 34], [22, 37], [17, 37]], S[4]);
  f.on([[15, 37], [19, 35], [24, 37], [23, 42], [18, 42]], mix(S[3], PAL.pink[2], 0.5)).on([[41, 37], [45, 35], [49, 37], [46, 42], [42, 41]], mix(S[2], PAL.pink[2], 0.45));
  f.ink(S[0]);
  head.add(f);
  // slicked hair, parted in the middle with a ruler
  const h = new Art();
  h.blob([[15, 30, 1], [14.5, 20], [18, 10], [27, 5.5], [32, 7], [38, 5.5], [46, 10], [49.5, 20], [49, 30, 1], [47, 29, 1], [46, 22], [42, 15], [35, 12], [32, 9, 1], [29, 12], [22, 15], [18, 22], [17, 29, 1]], H[1]);
  h.on([[17, 18], [21, 10], [28, 7], [24, 11], [19, 20]], H[3]).on([[34, 9], [40, 8], [45, 13], [40, 11]], H[2]).curve([[18, 16], [22, 10], [27, 8]], H[4], true).curve([[36, 9], [41, 10], [45, 15]], H[3], true).curve([[17, 24], [20, 16], [26, 11]], H[0], true).curve([[47, 24], [44, 15], [38, 11]], H[0], true);
  h.ink(H[0]);
  head.add(h);
  const iris = [PAL.wood[0], PAL.wood[1], PAL.wood[3]];
  if (glad) { eyeHappy(head, 20, 27, 7, S); eyeHappy(head, 37, 27, 7, S); }
  else { eye(head, 20, 27, { S, side: -1, iris, h: oro ? 4 : 3, look: oro ? 0 : 0.6 }); eye(head, 37, 27, { S, side: 1, iris, h: oro ? 4 : 3, look: oro ? 0 : 0.6 }); }
  if (oro) { brow(head, [[19, 23], [23, 22], [27, 19]], H[0], H[2]); brow(head, [[37, 19], [41, 22], [45, 23]], H[0], H[2]); }
  else if (glad) { brow(head, [[19, 22], [23, 20], [27, 21]], H[0], H[2]); brow(head, [[37, 21], [41, 20], [45, 22]], H[0], H[2]); }
  else { brow(head, [[19, 23], [23, 22], [27, 24]], H[0], H[2]); brow(head, [[37, 21], [41, 18], [45, 21]], H[0], H[2]); }
  // potato nose
  const N = mix(S[3], PAL.red[4], 0.3), no = new Art();
  no.blob([[29, 30], [27, 34], [29, 37], [33, 38], [37, 37], [38, 34], [36, 31], [34, 27], [31, 27]], N).on([[33, 38], [36, 34], [35, 29], [40, 32], [39, 39]], mix(S[2], PAL.red[3], 0.3)).on([[29, 31], [32, 30], [32, 33], [29, 34]], S[4]);
  no.curve([[27, 34], [29, 37], [33, 38], [37, 37], [38, 34]], S[1]);
  head.add(no);
  // the moustache: waxed every morning
  const m = new Art(), u = oro ? 3 : glad ? -1 : 0;
  m.blob([[32, 38], [28, 37], [23, 39], [18, 42 + u], [12, 42 + u], [10, 38 + u, 1], [11, 41 + u, 1], [13, 45 + u], [20, 45 + u * 0.5], [27, 43], [32, 41], [37, 43], [45, 45 + u * 0.5], [51, 45 + u], [54, 41 + u, 1], [55, 38 + u, 1], [52, 42 + u], [46, 42 + u], [41, 39], [36, 37]], H[1]);
  m.on([[16, 44 + u], [22, 41], [27, 38], [31, 40], [24, 43], [18, 45 + u]], H[3]).on([[36, 39], [41, 40], [47, 43 + u], [40, 42]], H[2]);
  // the waxed curls
  m.curve([[11, 41 + u], [9, 38 + u], [10, 34 + u], [13, 34 + u], [14, 36 + u], [13, 37 + u]], H[1]).curve([[53, 41 + u], [55, 38 + u], [54, 34 + u], [51, 34 + u], [50, 36 + u], [51, 37 + u]], H[1]);
  m.dots(H[4], 21, 42, 22, 42, 23, 41, 24, 40, 25, 40, 10, 36 + u);
  m.ink(H[0]);
  if (glad) head.text(25, 42, ['.kkkkkkkkkkkkk.', '.kwwwwwwwwwwwk.', '..kwwwwwwwwwk..', '...kpppppppk...', '....kkkkkkk....'], { k: S[0], w: W[5], p: PAL.pink[1] });
  else if (oro) head.text(28, 44, ['.kkkkkk..', 'k......k.', '..ssss...'], { k: S[0], s: S[1] });
  else head.text(27, 44, ['..rrrrrrr.k', '..kkkkkkkk.', '...ssss....'], { k: S[0], r: mix(S[2], PAL.pink[1], 0.4), s: S[1] });
  head.add(m);
  bg.add(head, 0, oro ? 1 : 0);
  const R = PAL.red;
  const bt = new Art();
  bt.poly([[22, 51], [31, 54], [31, 57], [22, 60]], R[2]).poly([[43, 51], [34, 54], [34, 57], [43, 60]], R[1]).rect(30, 53, 5, 5, R[2]).dots(R[3], 23, 53, 24, 53, 25, 54, 26, 54, 31, 54, 32, 54, 36, 55, 37, 54).dots(R[1], 26, 57, 27, 56, 33, 56, 34, 56).ink(R[0]);
  bg.add(bt);
  return bg;
};

CAST.skolkocken = (mood) => {
  const glad = mood === 'glad', oro = mood === 'orolig';
  const S = SKIN.oliv, H = ['#33202f', PAL.wood[1], PAL.wood[2], PAL.wood[3], PAL.wood[4]];
  const bg = backdrop(['#6fa39a', '#86b5a8', '#a0c6b6', '#bcd6c4'], 26, 18);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (y % 13 === 12 || (x + (Math.floor(y / 13) % 2) * 7) % 14 === 0) bg.set(x, y, mix('#5d948c', '#a0c6b6', y < 30 && x < 40 ? 0.7 : 0.35));
  const W = PAL.white;
  // broad back, white jacket with rolled sleeves
  const body = new Art();
  body.blob([[4, 66, 1], [3, 52], [9, 44], [20, 41], [43, 41], [54, 44], [60, 52], [59, 66, 1]], W[4]);
  body.on([[44, 40], [62, 44], [62, 66], [49, 66], [51, 52]], W[2]).on([[14, 48], [19, 52], [18, 66], [12, 66]], W[3]).on([[22, 44], [40, 42], [34, 54], [30, 54]], W[3]).ink(W[0]);
  body.dots(W[0], 28, 50, 28, 54, 36, 50, 36, 54).dots(W[1], 27, 49, 35, 49);
  bg.add(body);
  const head = new Art();
  head.blob([[23, 34], [42, 34], [44, 43], [33, 50], [21, 43]], S[2]).on([[23, 37], [43, 34], [45, 43], [33, 46]], S[1]);
  body.curve([[20, 42], [32, 50], [44, 42]], W[1]);
  // square jaw
  const f = new Art();
  f.blob([[20, 17], [18.5, 25], [19, 33], [22, 39], [28, 43], [34, 43.5], [40, 40], [44, 34], [45.5, 26], [44.5, 17], [37, 9], [26, 9]], S[3]);
  f.on([[37, 45], [42, 35], [43, 25], [41, 12], [49, 14], [49, 38]], S[2]).on([[22, 38], [29, 41], [36, 41], [43, 35], [39, 46], [25, 46]], S[2]).on([[29, 41], [32, 39], [36, 40], [34, 42]], S[3]);
  f.on([[24, 18], [30, 14], [37, 16], [33, 20], [26, 21]], S[4]).on([[21, 30], [24, 29], [27, 31], [25, 33], [22, 33]], S[4]);
  f.on([[20, 34], [24, 32], [27, 34], [25, 37], [22, 37]], mix(S[3], PAL.pink[2], 0.38)).on([[40, 33], [44, 31], [44, 35], [41, 36]], mix(S[2], PAL.pink[2], 0.35)).ink(S[0]);
  head.add(f);
  // hair tucked into a net
  const h = new Art();
  h.blob([[17, 22], [15.5, 14], [19, 6], [28, 1.5], [39, 2], [47, 8], [49, 16], [47, 23], [44, 17], [38, 13], [29, 12.5], [22, 16]], H[2]);
  h.on([[40, 1], [51, 8], [49, 24], [45, 20], [43, 12]], H[1]).on([[18, 14], [22, 7], [30, 4], [26, 9], [20, 16]], H[3]).curve([[19, 13], [23, 7], [29, 4]], H[4], true);
  for (let y = 0; y < 25; y++) for (let x = 14; x < 51; x++) if (h.has(x, y) && ((x + y) % 7 === 0 || (x - y + 70) % 7 === 0)) h.set(x, y, x < 40 ? mix(H[3], W[4], 0.45) : mix(H[2], W[2], 0.4));
  h.ink(H[0]);
  h.curve([[17, 22], [22, 17], [29, 13], [38, 14], [44, 18], [47, 23]], W[4]).curve([[17, 23], [22, 18], [29, 14], [38, 15], [44, 19], [47, 24]], W[2]);
  head.add(h);
  const iris = [PAL.wood[0], PAL.wood[1], PAL.wood[3]];
  if (glad) { eyeHappy(head, 21, 25, 7, S); eyeHappy(head, 36, 25, 7, S); }
  else { eye(head, 21, 24, { S, side: -1, iris, h: oro ? 4 : 3, look: 0.6 }); eye(head, 36, 24, { S, side: 1, iris, h: oro ? 4 : 3 }); head.dots(INK, 20, 24, 43, 24); }
  if (oro) { brow(head, [[21, 22], [24, 21], [28, 19]], H[0], H[1]); brow(head, [[36, 19], [40, 21], [43, 22]], H[0], H[1]); }
  else { brow(head, [[20, 22], [24, 20], [29, 21]], H[0], H[1]); brow(head, [[36, 22], [40, 20], [44, 22]], H[0], H[1]); }
  // broken-once nose
  head.dots(S[4], 32, 25, 32, 26, 31, 27, 31, 28, 32, 29, 32, 30, 33, 31, 32, 31).dots(S[2], 34, 26, 33, 27, 34, 28, 34, 29, 35, 30, 29, 32).dots(S[1], 29, 31, 30, 33, 32, 33, 34, 33, 35, 33, 36, 32, 36, 31).dots(S[0], 31, 33, 33, 33);
  const L = mix(S[2], PAL.pink[1], 0.35);
  if (glad) head.text(25, 35, ['k............k', '.kkkkkkkkkkkk.', '..kwwwwwwwwk..', '...kpppppkk...', '....kkkkk.....'], { k: S[0], w: W[5], p: PAL.pink[1] });
  else if (oro) head.text(28, 36, ['..kkkkk.', '.k.....k', '..rrrr..'], { k: S[0], r: L });
  else head.text(26, 35, ['...........k', '.k........k.', '..kkkkkkkk..', '...rrrrr....'], { k: S[0], r: L });
  head.dots(PAL.gold[2], 18, 34, 46, 34).dots(PAL.gold[0], 18, 35, 46, 35);
  bg.add(head, 0, oro ? 1 : 0);
  // arms like loaves of bread, folded; the ladle is always within reach
  const M = PAL.metal, la = new Art();
  la.line(52, 26, 46, 54, M[4]).line(53, 26, 47, 54, M[3]).line(54, 26, 48, 54, M[1]);
  la.blob([[47, 14], [54, 13], [61, 16], [61, 21], [57, 26], [51, 25], [47, 20]], M[3]).on([[55, 12], [62, 15], [62, 22], [56, 27], [57, 19]], M[2]).on([[48, 15], [54, 14], [60, 16], [54, 18]], M[1]).dots(M[5], 49, 20, 50, 21, 50, 22, 51, 23).ink(M[0]);
  bg.add(la);
  const a1 = new Art();                                                       // far arm, tucked under
  a1.blob([[62, 46], [64, 53], [62, 60], [56, 64], [44, 63], [30, 60], [28, 55], [38, 55], [48, 55], [50, 47]], S[3]);
  a1.on([[61, 44], [67, 54], [62, 66], [36, 66], [40, 60], [54, 60], [58, 54]], S[2]).on([[51, 48], [55, 47], [57, 52], [53, 56], [50, 54]], S[4]).curve([[50, 49], [49, 54], [44, 56]], S[1], true).ink(S[0]);
  bg.add(a1);
  const a2 = new Art();                                                       // near arm across, hand on the biceps
  a2.blob([[3, 46], [-1, 53], [0, 61], [7, 66], [22, 66], [36, 63], [46, 59], [48, 54], [44, 52], [32, 55], [20, 57], [15, 54], [15, 47]], S[3]);
  a2.on([[-2, 58], [6, 62], [22, 62], [38, 58], [48, 54], [48, 61], [34, 67], [0, 68]], S[2]).on([[2, 49], [7, 46], [12, 49], [12, 55], [6, 57], [1, 54]], S[4]).on([[20, 59], [32, 57], [42, 54], [36, 58], [22, 61]], S[4]);
  a2.curve([[15, 49], [15, 54], [19, 57]], S[1], true).curve([[12, 57], [14, 59], [18, 60]], S[1], true).ink(S[0]);
  // tattoo: a carrot
  a2.text(4, 49, ['..g.g', '.gGg.', 'ooG..', 'Ooo..', '.Oo..', '..O..'], { g: PAL.leaf[3], G: PAL.leaf[2], o: PAL.orange[2], O: PAL.orange[1] });
  bg.add(a2);
  fingers(bg, S, [[44, 50, 8], [45, 53, 9], [45, 56, 8], [44, 59, 6]], null);
  // rolled sleeves
  const sl = new Art();
  sl.blob([[1, 47], [2, 42], [8, 40], [16, 43], [17, 49], [9, 50]], W[4]).on([[2, 46], [9, 48], [17, 46], [17, 52], [1, 52]], W[2]).ink(W[0]);
  const s2 = new Art();
  s2.blob([[48, 48], [48, 43], [56, 40], [62, 43], [63, 48], [56, 51]], W[3]).on([[47, 47], [55, 49], [64, 46], [64, 52], [48, 52]], W[1]).ink(W[0]);
  bg.add(sl).add(s2);
  return bg;
};

CAST.prasten = (mood) => {
  const glad = mood === 'glad', oro = mood === 'orolig';
  const S = SKIN.rosig, H = [PAL.white[1], PAL.white[2], PAL.white[3], PAL.white[4], PAL.white[5]];
  const bg = backdrop(['#5b4f7c', '#756895', '#9384ab', '#b8a5bf'], 28, 18);
  // a church window behind
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const arch = y < 14 ? Math.hypot(x - 50, (y - 14)) < 11 : Math.abs(x - 50) < 11;
    if (!arch || y > 44) continue;
    const lead = (x - 50) % 6 === 0 || (y % 9 === 0);
    bg.set(x, y, lead ? '#5b4f7c' : [PAL.gold[3], '#d9a9b0', '#a9cfc4', '#f0d9a0'][(Math.floor((x - 38) / 6) + Math.floor(y / 9) * 3) % 4]);
  }
  bg.map((x, y) => (y < 45 && Math.abs(x - 50) < 11 ? undefined : undefined));
  const C = ['#17121f', '#2b2636', '#3f3a4e', '#5b566c', '#7d7a8c'], body = new Art();
  body.blob([[8, 65, 1], [9, 59], [16, 54], [25, 51], [40, 51], [49, 54], [55, 59], [57, 65, 1]], C[1]).on([[5, 66], [9, 57], [18, 53], [23, 52], [17, 60], [15, 66]], C[2]).curve([[10, 60], [15, 56], [21, 54]], C[3], true).ink(C[0]);
  bg.add(body);
  const head = new Art();
  head.blob([[26, 42], [39, 42], [38, 54], [27, 54]], S[2]).on([[25, 44], [40, 42], [39, 52], [31, 53]], S[1]);
  // big ears that listen
  const e1 = new Art();
  e1.blob([[20, 25], [15, 23], [13, 28], [14, 35], [18, 39], [21, 37]], S[3]).on([[15, 26], [18, 25], [18, 32], [16, 33]], mix(S[3], PAL.pink[2], 0.45)).dots(S[1], 18, 27, 17, 26, 18, 33, 17, 34, 18, 35, 16, 28).ink(S[0]);
  const e2 = new Art();
  e2.blob([[44, 25], [48, 23], [50, 28], [49, 35], [46, 38], [43, 36]], S[2]).dots(S[1], 46, 27, 47, 28, 47, 33, 46, 34).ink(S[0]);
  head.add(e1).add(e2);
  // long narrow face
  const f = new Art();
  f.blob([[21, 14], [19.5, 24], [20.5, 33], [22, 41], [26, 48], [32, 51.5], [37, 49], [41, 42], [44, 33], [44.5, 24], [43, 14], [37, 6], [27, 6]], S[3]);
  f.on([[36, 52], [40, 42], [41, 32], [40, 16], [48, 16], [48, 42]], S[2]).on([[24, 45], [32, 49], [39, 45], [36, 54], [27, 53]], S[2]);
  f.on([[23, 17], [27, 9], [35, 9], [36, 17], [29, 20]], S[4]).on([[22, 34], [25, 33], [27, 35], [25, 37], [23, 37]], S[4]).dots(PAL.white[5], 27, 11, 28, 10, 28, 11);
  f.on([[21, 38], [25, 36], [26, 40], [24, 43]], mix(S[3], PAL.pink[2], 0.4)).on([[39, 37], [42, 36], [42, 40], [39, 42]], mix(S[2], PAL.pink[2], 0.35)).ink(S[0]);
  f.curve([[27, 18], [32, 17], [37, 18]], S[2]).curve([[28, 15], [33, 14], [37, 15]], S[2]);
  head.add(f);
  // tufts of white over the ears, one brave lock on top
  const h = new Art();
  h.blob([[20, 28], [16, 27], [12, 23], [13, 16], [18, 12], [22, 13], [21.5, 20]], H[3]).on([[19, 28], [16, 26], [20, 18], [23, 14], [22, 26]], H[1]).curve([[14, 21], [16, 16], [20, 14]], H[4], true).curve([[16, 24], [18, 18]], H[1], true);
  h.blob([[44, 27], [48, 26], [51, 22], [50, 15], [46, 12], [42, 13], [43, 20]], H[2]).on([[45, 28], [52, 24], [52, 14], [48, 13], [48, 21]], H[1]).curve([[49, 20], [47, 15], [44, 14]], H[3], true);
  h.blob([[29, 8], [31, 4], [36, 3], [39, 5], [35, 6], [32, 9]], H[3]).dots(H[4], 32, 5, 33, 4, 34, 4);
  h.ink(PAL.white[0]);
  head.add(h);
  const iris = [PAL.blue[1], PAL.blue[2], PAL.blue[4]];
  if (glad) { eyeHappy(head, 22, 29, 7, S); eyeHappy(head, 35, 29, 7, S); }
  else { eye(head, 22, 28, { S, side: -1, iris, h: oro ? 4 : 3 }); eye(head, 35, 28, { S, side: 1, iris, h: oro ? 4 : 3 }); }
  head.dots(S[1], 21, 31, 21, 33).curve([[23, 34], [26, 35], [28, 34]], S[2]).curve([[35, 34], [38, 35], [41, 34]], S[1]);
  const br = (a) => { head.curve(a, H[4], false, 1).curve(a.map(([x, y]) => [x, y + 2]), H[0]); };
  if (oro) { br([[22, 24], [25, 22], [29, 20]]); br([[35, 20], [39, 22], [42, 24]]); } else { br([[21, 24], [25, 21], [29, 23]]); br([[35, 23], [39, 21], [43, 24]]); }
  // long nose
  head.dots(S[4], 31, 27, 31, 28, 31, 29, 31, 30, 31, 31, 31, 32, 31, 33, 31, 34, 31, 35, 31, 36, 32, 37, 31, 37).dots(S[2], 33, 29, 33, 30, 33, 31, 33, 32, 34, 33, 34, 34, 34, 35).dots(S[1], 34, 36, 35, 37, 35, 38, 34, 39, 32, 39, 31, 39, 30, 39, 29, 38, 29, 37);
  head.curve([[27, 39], [25, 42], [25, 45]], S[1]).curve([[37, 39], [39, 42], [38, 45]], S[1]);
  if (glad) head.text(26, 42, ['k..........k', '.kkkkkkkkkk.', '..kwwwwwwk..', '...kppppk...', '....kkkk....'], { k: S[0], w: PAL.white[5], p: PAL.pink[1] });
  else if (oro) head.text(28, 43, ['..kkkk..', '.k....k.', '..rrr...'], { k: S[0], r: S[1] });
  else head.text(27, 42, ['k.........', '.k......kk', '..kkkkkk..', '...rrrr...'], { k: S[0], r: mix(S[2], PAL.pink[1], 0.35) });
  bg.add(head, 0, oro ? 1 : 0);
  // collar and cross
  const co = new Art();
  co.blob([[24, 51], [28, 53], [37, 53], [41, 51], [41, 56], [33, 58], [24, 56]], C[2]).on([[34, 52], [42, 50], [42, 57], [34, 59]], C[1]).rect(29, 53, 7, 5, PAL.white[5]).rect(34, 53, 2, 5, PAL.white[3]).rect(29, 57, 7, 1, PAL.white[2]).ink(C[0]);
  bg.add(co);
  bg.curve([[20, 55], [26, 61], [32, 63]], PAL.gold[1]).curve([[45, 55], [40, 61], [33, 63]], PAL.gold[0]);
  return bg;
};

CAST.torghandlaren = (mood) => {
  const glad = mood === 'glad', oro = mood === 'orolig';
  const S = SKIN.solig, H = [PAL.wood[0], PAL.wood[1], PAL.wood[2], PAL.wood[4], PAL.wood[5]];
  const bg = new Art(), T = ['#c9705a', '#efdcb8'];
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const s = Math.floor((x + 3) / 9) % 2, scallop = 13 + Math.round(3 * Math.sin(((x + 3) % 9) / 9 * Math.PI));
    const d = Math.hypot((x - 24) / 46, (y - 26) / 46), sky = d > 0.92 ? '#7f9fb0' : d > 0.62 ? '#98b6c0' : '#b5cdcc';
    bg.set(x, y, y < scallop ? (s ? T[1] : T[0]) : y === scallop ? '#6f7f94' : y < scallop + 2 ? '#86a2b2' : sky);
  }
  // blue work dress, apron
  const B = PAL.blue, body = new Art();
  body.blob([[1, 65, 1], [2, 57], [10, 51], [22, 47], [43, 47], [54, 51], [62, 57], [63, 65, 1]], B[2]).on([[-1, 66], [2, 55], [12, 49], [21, 48], [13, 57], [9, 66]], B[3]).on([[46, 46], [64, 51], [64, 66], [50, 66], [51, 56]], B[1]).ink(B[0]);
  body.poly([[17, 56], [47, 56], [49, 66], [15, 66]], PAL.cream[2]).poly([[40, 56], [47, 56], [49, 66], [43, 66]], PAL.cream[1]).poly([[18, 48], [21, 48], [22, 56], [19, 56]], PAL.cream[2]).poly([[43, 48], [46, 48], [45, 56], [42, 56]], PAL.cream[1]).line(17, 56, 47, 56, PAL.cream[0]);
  bg.add(body);
  const head = new Art();
  // broad weather-beaten face
  const f = new Art();
  f.blob([[18, 22], [16, 31], [17, 39], [22, 46], [30, 49.5], [36, 49], [43, 45], [47.5, 38], [48, 30], [46, 22], [38, 14], [26, 14]], S[3]);
  f.on([[39, 50], [44, 40], [45, 28], [42, 18], [50, 20], [51, 42]], S[2]).on([[21, 44], [30, 47], [38, 46], [45, 40], [39, 53], [24, 52]], S[2]);
  f.on([[24, 24], [30, 20], [37, 21], [33, 25], [26, 26]], S[4]).on([[18, 34], [22, 32], [26, 34], [24, 37], [19, 37]], S[4]);
  const bl = mix(S[3], PAL.red[4], 0.45);
  f.on([[17, 39], [21, 36], [25, 38], [24, 43], [20, 43]], bl).on([[40, 38], [44, 36], [47, 38], [45, 43], [41, 42]], mix(S[2], PAL.red[3], 0.4)).ink(S[0]);
  head.add(f);
  // sandy fringe
  const fr = new Art();
  fr.blob([[19, 27], [18, 20], [25, 15], [36, 14], [44, 18], [45, 25], [40, 22], [36, 18], [31, 21], [25, 21], [21, 24]], H[3]).curve([[21, 23], [25, 18], [32, 16]], H[4], true).curve([[36, 17], [41, 19], [43, 23]], H[2], true).curve([[24, 21], [28, 18], [33, 17]], H[2], true).ink(H[1]);
  head.add(fr);
  const iris = [PAL.blue[1], PAL.blue[2], PAL.blue[4]];
  if (glad) { eyeHappy(head, 20, 30, 7, S); eyeHappy(head, 36, 30, 7, S); }
  else { eye(head, 20, 29, { S, side: -1, iris, h: oro ? 4 : 3, look: 0.6 }); eye(head, 36, 29, { S, side: 1, iris, h: oro ? 4 : 3 }); }
  head.dots(S[1], 18, 31, 18, 33, 45, 31, 45, 33);
  if (oro) { brow(head, [[20, 26], [24, 25], [27, 23]], H[1], H[2]); brow(head, [[36, 23], [40, 25], [43, 26]], H[1], H[2]); }
  else { brow(head, [[19, 26], [23, 25], [27, 27]], H[1], H[2]); brow(head, [[36, 25], [40, 23], [44, 25]], H[1], H[2]); }
  // button nose, sunburnt
  const N = mix(S[3], PAL.red[4], 0.5);
  head.ellipse(32, 36.5, 3.6, 2.8, N).dots(S[4], 30, 35, 31, 35, 31, 34, 32, 31, 32, 32, 32, 33).dots(S[1], 29, 38, 30, 39, 31, 39, 32, 39, 33, 39, 34, 39, 35, 38, 36, 37).dots(S[2], 34, 32, 34, 33);
  if (oro) head.text(27, 42, ['..kkkkkk.', '.k......k', '..rrrr...'], { k: S[0], r: S[1] });
  else head.text(23, 41, glad
    ? ['k................k', '.kkkkkkkkkkkkkkkk.', '..kwwwwwkkwwwwwk..', '...kwwwwkkwwwwk...', '....kkppppppkk....', '......kkkkkk......']
    : ['k................k', '.kk............kk.', '...kkkkkkkkkkkk...', '....kwwwkkwwwk....', '.....kkkkkkkk.....', '......rrrrr.......'], { k: S[0], w: PAL.white[5], p: PAL.pink[1], r: S[1] });
  // flowered headscarf knotted under the chin
  const Y = PAL.yellow, k = new Art();
  k.blob([[15, 42], [12.5, 30], [14, 17], [21, 8], [32, 5], [43, 8], [50, 17], [52, 30], [49.5, 42], [44, 48], [46, 38], [47, 27], [42, 18], [33, 14.5], [24, 17], [18.5, 26], [18, 37], [21, 48]], Y[2]);
  k.on([[42, 6], [54, 18], [53, 44], [44, 50], [47, 36], [48, 24]], Y[1]).on([[14, 32], [16, 18], [23, 10], [32, 7], [24, 13], [18, 24], [17, 36]], Y[3]);
  k.curve([[19, 25], [24, 16], [33, 13], [42, 17], [48, 27]], Y[4], true).curve([[15, 40], [18, 44], [21, 47]], Y[1], true).curve([[49, 40], [47, 44], [44, 48]], Y[0], true);
  for (const [x, y] of [[17, 22], [24, 12], [34, 9], [43, 14], [49, 24], [15, 31], [50, 34], [17, 40], [38, 13], [28, 9]]) k.on([[x - 1.6, y], [x, y - 1.6], [x + 1.6, y], [x, y + 1.6]], PAL.red[x > 42 ? 2 : 3]) && k.has(x, y) && k.set(x, y, PAL.white[5]);
  for (const [x, y] of [[20, 17], [30, 12], [40, 10], [46, 19], [15, 26], [50, 29], [16, 36]]) if (k.has(x, y) && k.has(x + 1, y)) k.dots(PAL.leaf[2], x, y, x + 1, y);
  k.ink(Y[0]);
  head.add(k);
  const kn = new Art();
  kn.blob([[20, 46], [27, 49], [32, 49], [38, 49], [45, 46], [40, 52], [33, 54], [25, 52]], Y[2]).on([[34, 50], [45, 46], [40, 53], [34, 55]], Y[1]);
  kn.blob([[29, 52], [24, 58], [21, 63], [27, 63], [32, 55]], Y[2]).blob([[34, 52], [40, 57], [44, 61], [38, 63], [33, 56]], Y[1]).ellipse(32, 51.5, 3, 2.6, Y[3]).dots(Y[4], 31, 50, 32, 50).dots(PAL.red[3], 25, 60, 26, 60, 25, 61, 40, 60, 39, 59).ink(Y[0]);
  head.add(kn);
  bg.add(head, 0, oro ? 1 : 0);
  // a bunch of carrots, held like a bouquet
  const c = new Art(), O = PAL.orange, L = PAL.leaf;
  for (const [x, y, x2, y2, l] of [[51, 50, 47, 40, 2], [54, 50, 55, 38, 3], [57, 50, 61, 41, 2], [53, 50, 51, 38, 4]]) c.line(x, y, x2, y2, L[l]).line(x + 1, y, x2 + 1, y2, L[l]);
  for (const [x, y] of [[46, 41], [50, 38], [48, 44], [55, 36], [53, 40], [58, 39], [62, 41], [60, 44], [51, 35], [59, 35]]) c.blob([[x - 2, y + 2], [x - 1, y - 2], [x + 2, y - 1], [x + 2, y + 3]], L[3]).dots(L[4], x, y, x - 1, y - 1, x + 1, y).dots(L[2], x + 1, y + 2, x - 1, y + 2);
  c.ink(L[0]);
  bg.add(c);
  for (const [x, t] of [[45, 2], [57, 1], [51, 3]]) {
    const ca = new Art();
    ca.blob([[x, 52], [x + 1, 48], [x + 4, 47], [x + 7, 49], [x + 7, 54], [x + 6, 60], [x + 4, 68], [x + 2, 60]], O[t]).on([[x + 5, 46], [x + 9, 48], [x + 8, 62], [x + 4, 68]], O[t - 1]);
    ca.dots(O[1], x + 3, 51, x + 4, 51, x + 2, 55, x + 3, 55, x + 4, 57).dots(O[4], x + 2, 49, x + 1, 50, x + 1, 51).ink(O[0]);
    bg.add(ca);
  }
  fingers(bg, S, [[47, 58, 13], [48, 61, 13], [49, 64, 12]], null);
  return bg;
};

CAST.bryggaren = (mood) => {
  const glad = mood === 'glad', oro = mood === 'orolig';
  const S = PAL.skin, H = [PAL.tile[0], '#7a3230', '#a04a34', '#c96a3f', '#e39457', '#f3bd80'];
  const bg = backdrop(['#4a3a42', '#66504c', '#866a57', '#ab8b66'], 24, 18);
  // copper kettle shining in the back
  bg.on([[42, 20], [48, 12], [66, 10], [66, 50], [44, 50]], mix(PAL.tile[2], '#66504c', 0.35)).on([[47, 20], [52, 15], [66, 13], [66, 17], [54, 21], [50, 30]], mix(PAL.tile[4], '#866a57', 0.3)).curve([[43, 24], [54, 26], [66, 25]], PAL.tile[1]);
  const G = PAL.leaf, body = new Art();
  // flannel shirt
  body.blob([[1, 65, 1], [2, 57], [10, 51], [23, 47], [42, 47], [54, 51], [62, 57], [63, 65, 1]], (x, y) => { const v = (x + 60) % 8 < 3, h = y % 7 < 3, d = x > 48 ? 1 : 0; return v && h ? PAL.red[1 - d] : v || h ? PAL.red[2 - d] : PAL.red[3 - d]; }).ink(PAL.red[0]);
  const A = PAL.wood, ap = new Art();
  ap.poly([[16, 57], [48, 57], [50, 66], [14, 66]], A[2]).poly([[41, 57], [48, 57], [50, 66], [43, 66]], A[1]).line(16, 57, 48, 57, A[3]).poly([[16, 48], [20, 47], [21, 57], [17, 57]], A[2]).poly([[45, 47], [49, 48], [47, 57], [43, 57]], A[1]).ink(A[0]);
  body.add(ap).dots(PAL.gold[2], 18, 59, 45, 59);
  bg.add(body);
  const head = new Art();
  for (const d of [1, -1]) { const e = new Art(), x = d > 0 ? 17 : 47; e.ellipse(x, 29, 3, 4.5, d > 0 ? S[3] : S[2]).dots(S[1], x, 28, x, 29, x - d, 30).ink(S[0]); head.add(e); }
  head.dots(PAL.metal[4], 15, 33, 15, 34).dots(PAL.metal[1], 16, 34);
  // a head as smooth as an egg
  const f = new Art();
  f.blob([[19.5, 16], [18, 25], [18.5, 34], [23, 42], [41, 42], [45.5, 34], [46.5, 25], [45, 15], [38, 6], [30, 4], [23, 8]], S[3]);
  f.on([[39, 44], [43, 32], [43, 20], [38, 5], [49, 10], [50, 40]], S[2]).on([[22, 17], [25, 9], [32, 6], [36, 9], [30, 16], [24, 21]], S[4]).dots(PAL.white[5], 26, 10, 27, 9, 28, 8, 26, 11, 27, 10, 25, 12);
  f.on([[20, 32], [23, 31], [27, 33], [24, 36], [20, 35]], mix(S[3], PAL.pink[2], 0.4)).on([[40, 32], [44, 31], [44, 35], [41, 35]], mix(S[2], PAL.pink[2], 0.35)).ink(S[0]);
  f.curve([[27, 17], [32, 16], [37, 17]], S[2]);
  head.add(f);
  const iris = [PAL.leaf[1], PAL.leaf[2], PAL.leaf[4]];
  if (glad) { eyeHappy(head, 21, 26, 7, S); eyeHappy(head, 36, 26, 7, S); }
  else { eye(head, 21, 25, { S, side: -1, iris, h: oro ? 4 : 3 }); eye(head, 36, 25, { S, side: 1, iris, h: oro ? 4 : 3 }); }
  const br = (a) => brow(head, a, H[1], H[3], 2);
  if (oro) { br([[20, 22], [24, 20], [28, 18]]); br([[36, 18], [40, 20], [44, 22]]); } else if (glad) { br([[20, 21], [24, 18], [28, 20]]); br([[36, 20], [40, 18], [44, 21]]); } else { br([[20, 20], [24, 20], [29, 22]]); br([[36, 21], [40, 18], [44, 20]]); }
  head.dots(S[4], 32, 26, 32, 27, 32, 28, 31, 30, 31, 31, 32, 31, 32, 30).dots(S[2], 34, 28, 34, 29, 29, 32).dots(S[1], 35, 30, 35, 31, 36, 32, 35, 33, 33, 33, 31, 33, 30, 33, 29, 31);
  // the beard, his pride, with a plait at the end
  const b = new Art();
  b.blob([[17, 28, 1], [16, 37], [17, 46], [22, 53], [28, 57], [33, 62], [38, 57], [44, 53], [48, 45], [48.5, 36], [47.5, 28, 1], [45, 33], [41, 37], [36, 35], [32, 37], [28, 35], [23, 37], [20, 33]], H[2]);
  b.on([[42, 38], [49, 28], [51, 44], [44, 56], [36, 60], [40, 50]], H[1]).on([[18, 34], [22, 39], [22, 48], [26, 54], [19, 50], [16, 42]], H[3]);
  for (const [x, x2] of [[20, 24], [25, 28], [29, 31], [35, 34], [39, 37], [43, 41]]) b.curve([[x, 38], [x - (x < 32 ? 1 : -1), 46], [x2, 55]], x < 32 ? H[1] : H[0], true);
  b.curve([[19, 37], [18, 43], [21, 50]], H[4], true).curve([[23, 39], [22, 46], [25, 52]], H[4], true).curve([[27, 41], [27, 48], [29, 54]], H[3], true).curve([[37, 40], [38, 47], [35, 55]], H[3], true).curve([[45, 38], [45, 45], [41, 52]], H[2], true);
  b.ink(H[0]);
  if (glad) b.text(25, 39, ['.kkkkkkkkkkkkk.', 'kwwwwwwwwwwwwwk', '.kwwwwwwwwwwwk.', '..kpppppppppk..', '...kkkkkkkkk...'], { k: S[0], w: PAL.white[5], p: PAL.pink[1] });
  else if (oro) b.text(28, 41, ['..kkkkk..', '.kppppk..', '..rrr....'], { k: S[0], p: PAL.pink[1], r: S[2] });
  else b.text(27, 40, ['.kkkkkkkkk.', '..kwwwwwk..', '...rrrrr...', '....rrr....'], { k: S[0], w: PAL.white[4], r: mix(S[2], PAL.pink[2], 0.35) });
  // moustache on top of it
  const m = new Art();
  m.blob([[32, 36], [27, 34], [21, 37], [18, 42], [23, 41], [28, 40], [32, 39], [37, 40], [42, 41], [47, 42], [44, 37], [38, 34]], H[3]).on([[36, 36], [44, 38], [47, 43], [38, 41]], H[2]).curve([[21, 39], [25, 36], [30, 37]], H[5], true).curve([[35, 37], [40, 37], [44, 40]], H[4], true).ink(H[1]);
  b.add(m, 0, glad ? -1 : 0);
  b.rect(30, 57, 6, 2, PAL.leaf[3]).rect(30, 58, 6, 1, PAL.leaf[1]);
  head.add(b);
  bg.add(head, 0, oro ? 1 : 0);
  // hop cones in the bib pocket
  const hp = new Art();
  hp.blob([[40, 52], [44, 50], [47, 53], [46, 58], [43, 61], [40, 57]], G[4]).blob([[46, 54], [50, 53], [52, 57], [50, 62], [47, 60]], G[3]).dots(G[5], 42, 52, 43, 52, 41, 54, 48, 55).dots(G[2], 42, 54, 44, 53, 43, 56, 45, 56, 41, 57, 44, 58, 49, 56, 48, 58, 50, 58).ink(G[1]);
  bg.add(hp);
  return bg;
};

CAST.redaktoren = (mood) => {
  const glad = mood === 'glad', oro = mood === 'orolig';
  const S = PAL.skin, H = ['#2f2430', '#4b3a44', '#6e5a5c', '#968079', '#bda99a'];
  const bg = backdrop(['#9a9384', '#b3ab98', '#cbc2ab', '#e2d8bd'], 26, 20);
  // columns of newsprint
  for (let c = 0; c < 4; c++) for (let y = 3; y < 60; y += 2) { const x = 1 + c * 16, w = 9 + ((y * 7 + c * 5) % 5); if ((y + c * 11) % 23 < 4) { if ((y + c * 11) % 23 < 2) bg.rect(x, y, 12, 2, mix('#7d7566', '#9a9384', 0.2)); } else bg.rect(x, y, w, 1, mix('#8b8473', '#cbc2ab', 0.35)); }
  const W = PAL.white, body = new Art();
  body.blob([[7, 65, 1], [8, 58], [15, 53], [25, 49], [40, 49], [50, 53], [57, 58], [58, 65, 1]], W[4]).on([[45, 49], [60, 54], [60, 66], [49, 66], [50, 58]], W[2]).ink(W[0]);
  const V = ['#33203a', '#54395a', '#745079', '#94709a'], v = new Art();
  v.blob([[14, 66, 1], [14, 57], [18, 51], [24, 50], [28, 57], [32, 64], [36, 57], [41, 50], [47, 51], [51, 57], [51, 66, 1]], V[1]).on([[13, 66], [14, 55], [20, 50], [23, 51], [19, 59], [18, 66]], V[2]).ink(V[0]);
  v.dots(PAL.gold[2], 32, 65);
  body.add(v);
  // sleeve garters
  body.poly([[7, 60], [13, 58], [13, 60], [7, 62]], PAL.red[2]).poly([[52, 58], [58, 60], [58, 62], [52, 60]], PAL.red[1]);
  bg.add(body);
  const head = new Art();
  head.blob([[25, 40], [37, 40], [37, 52], [26, 52]], S[2]).on([[25, 43], [38, 40], [37, 50], [30, 51]], S[1]);
  // thin and sharp, looking right; the nose arrives first
  const ear = new Art();
  ear.blob([[20, 25], [16, 24], [14.5, 28], [16, 34], [20, 35]], S[3]).dots(S[1], 17, 27, 16, 28, 17, 30, 18, 32).ink(S[0]);
  head.add(ear);
  const f = new Art();
  f.blob([[20, 18], [19.5, 27], [21, 35], [24, 42], [30, 48.5], [35, 50], [38.5, 46], [41, 39], [43, 33], [42, 28], [43.5, 22], [40, 12], [25, 11]], S[3]);
  f.on([[35, 51], [38, 42], [40, 34], [39, 26], [40, 14], [47, 16], [46, 40]], S[2]).on([[23, 39], [28, 42], [31, 48], [26, 48]], S[2]).on([[23, 35], [27, 37], [29, 42], [25, 40]], S[2]);
  f.on([[22, 32], [25, 31], [28, 33], [25, 35], [22, 34]], S[4]).ink(S[0]);
  head.add(f);
  // green shade over the forehead
  head.on([[18, 20], [30, 19], [46, 20], [46, 27], [34, 26], [20, 27]], mix(S[2], PAL.leaf[4], 0.35));
  const iris = [PAL.wood[0], PAL.wood[2], PAL.wood[4]];
  if (glad) { eyeHappy(head, 22, 29, 7, S); eyeHappy(head, 36, 29, 6, S); }
  else { eye(head, 22, 28, { S, side: -1, iris, h: oro ? 4 : 3, look: 0.8 }); eye(head, 36, 28, { S, w: 6, side: 1, iris, h: oro ? 4 : 3, look: 0.4 }); }
  if (oro) { brow(head, [[21, 26], [25, 25], [29, 22]], H[0], H[2]); brow(head, [[36, 22], [39, 24], [42, 26]], H[0], H[2]); }
  else { brow(head, [[21, 25], [25, 22], [29, 24]], H[0], H[2]); brow(head, [[35, 26], [38, 25], [42, 25]], H[0], H[2]); }
  const no = new Art();
  no.blob([[31, 26], [33, 26], [36, 31], [41, 36], [40.5, 39], [36, 39.5], [32, 38], [31, 33]], S[3]).on([[32, 27], [35, 31], [39, 36], [35, 35], [32, 31]], S[4]).on([[31, 38], [36, 38], [42, 36], [41, 41], [32, 41]], S[1]);
  no.curve([[34, 27], [37, 31], [41, 36], [40, 39], [36, 39], [32, 38]], S[0]);
  head.add(no);
  // ink on the cheek, pencil moustache of stubble
  head.dots('#5b5470', 25, 37, 26, 37, 26, 38, 27, 38).dots('#7d7488', 24, 37, 27, 37);
  if (glad) head.text(28, 41, ['k.........', '.kkkkkkkkk', '.kwwwwwwk.', '..kpppkk..', '...kkk....'], { k: S[0], w: W[5], p: PAL.pink[1] });
  else if (oro) head.text(30, 42, ['.kkkkk..', 'k.....k.', '.rrr....'], { k: S[0], r: S[1] });
  else head.text(28, 42, ['.........k', 'k......kk.', '.kkkkkk...', '..rrrr....'], { k: S[0], r: S[1] });
  // goatee
  const gt = new Art();
  gt.blob([[31, 46], [35, 45], [38, 46], [37, 50], [35, 53], [32, 49]], H[2]).dots(H[3], 33, 47, 33, 48, 34, 47).dots(H[1], 36, 49, 36, 50, 35, 52).ink(H[0]);
  head.add(gt);
  // hair: receding, combed over
  const h = new Art();
  h.blob([[19, 32, 1], [16.5, 25], [16, 16], [20, 8], [29, 4], [39, 6], [44, 13], [44, 20], [36, 16], [24, 17], [21, 24], [20.5, 31, 1]], H[2]).on([[17, 30], [17, 20], [21, 20], [21, 32]], H[1]).curve([[19, 15], [24, 8], [32, 6]], H[4], true).curve([[21, 17], [27, 10], [37, 8]], H[3], true).curve([[24, 16], [32, 11], [42, 12]], H[1], true).ink(H[0]);
  head.add(h);
  // the green eyeshade
  const K = PAL.green, g = new Art();
  g.blob([[16, 18], [28, 15], [44, 15], [45, 18], [30, 18], [17, 21]], K[1]);
  g.blob([[20, 18], [30, 16], [44, 16], [51, 20], [52, 24], [42, 23], [30, 24], [21, 24]], K[3]).on([[40, 15], [54, 20], [53, 25], [42, 24]], K[2]).on([[21, 19], [30, 17], [40, 17], [30, 20], [22, 21]], K[4]).ink(K[0]);
  g.line(17, 19, 28, 16, K[2]);
  head.add(g);
  // pencil behind the ear
  const pn = new Art();
  pn.line(5, 32, 20, 24, PAL.yellow[3]).line(5, 33, 20, 25, PAL.yellow[2]).line(6, 33, 20, 26, PAL.yellow[1]).dots(PAL.pink[2], 4, 32, 4, 33, 5, 32, 5, 33, 5, 34).dots(PAL.metal[4], 6, 32, 7, 32, 6, 33).dots(PAL.skin[4], 20, 24, 21, 24, 20, 25, 21, 25).dots(INK, 22, 23, 23, 23).ink(PAL.yellow[0]);
  head.add(pn);
  bg.add(head, 0, oro ? 1 : 0);
  // bow tie, a little crooked
  const bt = new Art(), R = PAL.gold;
  bt.poly([[23, 51], [31, 55], [30, 58], [22, 58]], R[1]).poly([[42, 54], [34, 55], [34, 58], [41, 61]], R[0]).rect(30, 54, 5, 5, R[2]).dots(PAL.falu[2], 25, 54, 27, 56, 25, 57, 38, 56, 40, 58, 37, 58).dots(R[3], 31, 55, 32, 55).ink(A0);
  bg.add(bt);
  return bg;
};

CAST.radio = (mood) => {
  const glad = mood === 'glad', oro = mood === 'orolig';
  const W = PAL.wood, G = PAL.gold;
  const bg = backdrop(oro ? ['#3f4a66', '#51607d', '#677a94', '#8397a8'] : ['#6d7f63', '#88986f', '#a6b07f', '#c8cb95'], 28, 16);
  // window sill with a crocheted cloth
  bg.rect(0, 53, 64, 11, PAL.cream[1]).rect(0, 53, 64, 1, PAL.cream[3]).rect(0, 57, 64, 7, W[4]).rect(0, 57, 64, 1, W[2]).rect(0, 61, 64, 1, W[3]);
  for (let x = 0; x < 64; x += 6) bg.poly([[x, 56], [x + 6, 56], [x + 3, 61]], PAL.cream[2]).dots(PAL.cream[0], x + 3, 57, x + 2, 56, x + 4, 56).dots(PAL.cream[0], x + 3, 60);
  bg.rect(6, 54, 56, 3, '#8a744f55');
  for (let x = 8; x < 61; x++) bg.set(x, 54, PAL.cream[0]).set(x, 55, PAL.cream[0]);
  // antenna, a bit bent
  bg.curve([[46, 14], [52, 6], [58, -1]], PAL.metal[1], false, 1).curve([[46, 13], [52, 5], [58, -2]], PAL.metal[4]);
  // the box: rounded walnut, slightly turned
  const r = new Art();
  r.blob([[5, 52, 1], [4.5, 26], [8, 16], [17, 11], [44, 11], [52, 16], [55, 26], [55, 52, 1]], W[3]);
  r.blob([[54, 53, 1], [54, 24], [51, 15], [45, 11.5], [50, 11], [57, 16], [60, 25], [60, 51, 1]], W[1]);
  r.on([[6, 30], [9, 18], [18, 13], [40, 13], [18, 16], [10, 24]], W[5]);
  for (const [y, c] of [[22, W[2]], [35, W[2]], [43, W[2]]]) r.curve([[4, y + 2], [16, y], [32, y + 1], [54, y]], c, true);
  r.on([[4, 48], [55, 48], [55, 54], [4, 54]], W[2]).curve([[56, 22], [58, 30], [58, 50]], W[2], true);
  r.ink(W[0]);
  bg.add(r);
  bg.rect(9, 53, 6, 2, W[0]).rect(45, 53, 6, 2, W[0]);
  // speaker cloth behind an arch
  const sp = new Art();
  sp.blob([[10, 47, 1], [10, 28], [14, 20], [22, 17], [30, 20], [34, 28], [34, 47, 1]], (x, y) => (x + y) % 2 ? PAL.thatch[3] : (x - y + 64) % 4 < 2 ? PAL.thatch[2] : PAL.straw[3]);
  sp.on([[9, 26], [15, 18], [24, 16], [35, 24], [30, 23], [22, 20], [15, 23], [12, 30], [11, 48], [8, 48]], PAL.thatch[1]);
  sp.ink(W[0]);
  for (const x of [17, 22, 27]) { sp.rect(x, 19 + Math.abs(22 - x) / 2.5, 1, 28, W[2]).rect(x + 1, 19 + Math.abs(22 - x) / 2.5, 1, 28, W[0]); }
  sp.curve([[9, 46], [9, 28], [13, 19], [22, 15]], W[5]);
  bg.add(sp);
  // glowing dial with a needle, two knobs: it nearly has a face
  const d = new Art();
  d.blob([[37, 33, 1], [37, 24], [40, 19], [44, 17.5], [48, 19], [51, 24], [51, 33, 1]], oro ? PAL.orange[3] : PAL.yellow[4]);
  d.on([[37, 34], [38, 28], [51, 28], [51, 34]], oro ? PAL.orange[2] : PAL.yellow[3]);
  for (const [x, y] of [[39, 25], [41, 22], [44, 20], [47, 22], [49, 25]]) d.dots(W[1], x, y);
  d.line(44, 32, glad ? 48 : oro ? 40 : 45, glad ? 23 : oro ? 23 : 21, PAL.red[2]).dots(W[1], 43, 32, 44, 32, 45, 32, 44, 31);
  d.rect(37, 33, 15, 1, W[0]).ink(G[0]).outline(W[0]);
  d.dots(PAL.white[5], 40, 21, 39, 22, 39, 23);
  bg.add(d);
  for (const [x, a] of [[40, glad ? 1 : oro ? -1 : 0], [48, oro ? 1 : 0]]) {
    const k = new Art();
    k.ellipse(x, 41, 3.6, 3.6, (dx, dy) => dx + dy < -0.7 ? G[3] : dx + dy > 0.6 ? G[0] : dx * dx + dy * dy > 0.45 ? G[1] : G[2]).ink(W[0]);
    k.line(x, 41, x + a * 2, 39, W[0]);
    bg.add(k);
  }
  bg.rect(37, 47, 15, 1, W[0]).rect(39, 47, 3, 1, PAL.red[3]).rect(43, 47, 3, 1, PAL.cream[2]).rect(47, 47, 3, 1, PAL.cream[2]);
  // what is on the air: music, calm waves, or crackle
  const N = PAL.cream[3];
  if (glad) {
    bg.text(4, 4, ['..nnnn', '..n..n', '..n..n', 'nnn.nn', 'nn..nn'], { n: N }).text(30, 2, ['.nn', '.n.n', '.n.', 'nn.', 'nn.'], { n: N }).text(18, 1, ['.n', '.n', 'nn'], { n: PAL.straw[4] });
  } else if (oro) {
    bg.poly([[10, 1], [15, 1], [12, 6], [15, 6], [8, 14], [10, 8], [7, 8]], PAL.yellow[3]).curve([[24, 6], [27, 3], [30, 7], [33, 3], [36, 7]], N).curve([[26, 0], [29, 1], [33, -1]], N);
    for (const [x, y] of [[3, 12], [20, 4], [41, 5], [61, 16]]) bg.line(x, y, x - 1, y + 3, '#b9cad4');
  } else { bg.curve([[46, 7], [44, 3], [47, 0]], N).curve([[42, 7], [40, 2], [42, -1]], N).curve([[57, 10], [61, 9], [62, 5]], N); }
  return bg;
};

CAST.hund = (mood) => {                                                        // Danish-Swedish farmdog: small, white, patched, always on duty
  const glad = mood === 'glad', oro = mood === 'orolig';
  const W = [PAL.white[1], PAL.white[2], PAL.white[3], PAL.white[4], PAL.white[5]], B = [PAL.ink, '#4a2c30', '#7a4a38', '#a96f45', '#cf9a60'];
  const bg = backdrop(['#6d8f56', '#86a862', '#a4c072', '#c9d98f'], 26, 18);
  bg.rect(0, 50, 64, 14, '#6d8f56').rect(0, 50, 64, 1, '#86a862');
  for (const [x, h] of [[2, 6], [7, 4], [12, 7], [54, 6], [58, 8], [62, 5]]) bg.line(x, 52, x + (x % 3) - 1, 52 - h, '#5b7d4c').line(x + 1, 52, x + 2, 52 - h + 2, '#86a862');
  const body = new Art();
  body.blob([[17, 66, 1], [16, 56], [20, 46], [30, 42], [41, 44], [48, 52], [50, 66, 1]], W[3]).on([[38, 44], [50, 50], [52, 66], [43, 66], [44, 54]], W[2]).on([[20, 60], [21, 48], [27, 45], [25, 56]], W[4]);
  body.blob([[42, 48], [50, 54], [52, 66, 1], [44, 66, 1], [45, 56]], B[2]).ink(W[0]);
  // red collar with a drop-shaped tag
  body.on([[19, 47], [31, 53], [46, 47], [46, 52], [32, 58], [18, 52]], PAL.red[2]).on([[19, 47], [31, 53], [46, 47], [45, 49], [32, 55], [19, 49]], PAL.red[3]);
  body.text(29, 56, ['.kkk.', 'kgGgk', 'kwggk', 'kggdk', '.kdk.', '..k..'], { k: A0, g: PAL.gold[2], G: PAL.gold[1], w: PAL.gold[3], d: PAL.gold[1] });
  bg.add(body);
  const head = new Art();
  // ears: one hangs, the other never quite decided
  const e1 = new Art();
  e1.blob([[25, 10], [17, 9], [10, 14], [7, 22], [8, 31], [12, 34], [16, 29], [18, 22], [22, 16]], B[2]).on([[20, 10], [13, 12], [8, 20], [9, 28], [13, 24], [15, 16]], B[3]).on([[12, 35], [15, 27], [17, 20], [23, 12], [25, 14], [18, 25], [15, 33]], B[1]).curve([[18, 11], [12, 14], [9, 20]], B[4], true).ink(B[0]);
  const e2 = new Art();
  if (oro) e2.blob([[38, 10], [46, 10], [53, 16], [57, 24], [56, 32], [52, 34], [48, 27], [45, 20]], INK).on([[43, 12], [49, 14], [54, 22], [54, 28], [50, 21]], '#51404f').ink(INK);
  else e2.blob([[39, 13], [44, 7], [52, 2], [60, 5, 1], [60, 13], [55, 19], [47, 21]], INK).on([[46, 9], [52, 4], [54, 8], [50, 15], [47, 17]], '#51404f').on([[54, 4], [60, 5], [60, 14], [54, 18], [56, 11]], '#7c5560').ink(INK);
  // skull and muzzle
  const f = new Art();
  f.blob([[17, 18], [15.5, 27], [18, 35], [22, 41], [25, 47], [32, 50], [39, 47], [42, 41], [46, 35], [48.5, 27], [46, 17], [38, 11], [26, 11]], W[4]);
  f.on([[41, 48], [44, 36], [46, 26], [43, 14], [51, 18], [51, 40]], W[2]).on([[24, 44], [32, 47], [40, 43], [36, 53], [26, 51]], W[2]);
  f.on([[14, 28], [15, 16], [25, 10], [29, 13], [28, 21], [27, 29], [22, 34], [17, 34]], B[2]).on([[16, 26], [18, 17], [25, 12], [26, 17], [21, 22], [19, 31]], B[3]).curve([[20, 17], [23, 14], [26, 13]], B[4], true);
  f.on([[36, 12], [44, 13], [50, 20], [49, 32], [43, 34], [38, 28], [37, 20]], INK).on([[39, 14], [43, 16], [45, 21], [41, 20]], '#4b3a4c');
  f.ink(W[0]);
  head.add(f);
  head.curve([[17, 18], [15, 25], [17, 33]], B[0]).curve([[46, 16], [48, 24], [47, 32]], INK);
  head.add(e1).add(e2);
  // cheeks and muzzle
  const mz = new Art();
  mz.blob([[24, 39], [23, 44], [27, 48], [32, 49], [37, 48], [41, 44], [40, 39], [36, 34], [32, 33], [28, 34]], W[4]).on([[36, 34], [41, 38], [42, 45], [36, 50], [37, 42]], W[2]);
  head.add(mz);
  const eyeD = (x, y, light) => {
    head.ellipse(x, y, 3.2, 3.4, '#2a1a22').ellipse(x, y + 0.4, 2.3, 2.5, PAL.wood[2]).ellipse(x, y, 1.6, 1.9, INK).dots(PAL.white[5], x - 2, y - 2, x - 1, y - 2, x - 2, y - 1).dots(PAL.wood[4], x + 1, y + 2, x, y + 2);
    head.curve([[x - 4, y - 1], [x - 1, y - 4], [x + 3, y - 3]], light);
  };
  if (glad) { head.curve([[20, 28], [23, 25], [27, 28]], INK, false, 1).curve([[38, 28], [41, 25], [45, 28]], '#8c7488', false, 1); }
  else { eyeD(24, 27, B[1]); eyeD(41, 27, '#6b5468'); }
  // eyebrow dots do most of the talking
  if (oro) head.rect(23, 20, 4, 2, B[4]).dots(B[4], 22, 22).rect(38, 20, 4, 2, B[3]).dots(B[3], 42, 22); else head.rect(21, 21, 4, 2, B[4]).rect(40, 19, 4, 2, B[3]);
  // nose
  const no = new Art();
  no.blob([[27, 35], [29, 33], [35, 33], [37, 35], [35, 39], [32, 40], [29, 39]], INK).on([[29, 34], [32, 33], [34, 35], [30, 36]], '#6a5568').dots(PAL.white[5], 30, 34, 31, 34).dots('#120b16', 29, 38, 34, 38);
  head.add(no);
  head.line(32, 40, 32, 42, W[0]);
  if (oro) head.curve([[25, 45], [28, 43], [32, 42], [36, 43], [39, 45]], INK);
  else {
    head.curve([[24, 41], [27, 44], [31, 43], [32, 42]], INK).curve([[32, 42], [34, 43], [38, 44], [41, 41]], INK);
    if (glad) {
      const t = new Art();
      t.blob([[26, 44], [32, 43], [38, 44], [36, 49], [32, 51], [28, 49]], PAL.red[0]).blob([[29, 45], [36, 45], [38, 51], [36, 56], [32, 56], [30, 51]], PAL.pink[2]).on([[34, 45], [38, 48], [37, 57], [34, 56]], PAL.pink[1]).line(33, 46, 33, 52, PAL.pink[1]).dots(PAL.pink[4], 31, 48, 31, 49).ink(PAL.red[0]);
      head.add(t);
    } else head.curve([[29, 45], [32, 46], [35, 45]], W[0]);
  }
  head.dots(W[1], 26, 40, 27, 42, 25, 43, 38, 40, 37, 42, 40, 42);
  bg.add(head, 0, oro ? 1 : 0);
  return bg;
};

CAST.katt = (mood) => {                                                        // ginger barn cat, owns the place
  const glad = mood === 'glad', oro = mood === 'orolig';
  const O = ['#6b2a2c', '#a8452c', '#d0702f', '#ec9a48', '#f8c077', '#fde0ae'], W = PAL.white;
  const bg = backdrop(['#4f5f7e', '#68799a', '#8a99b2', '#b3bcc6'], 26, 18);
  // a warm wall to sit against
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (y > 46) bg.set(x, y, y === 47 ? PAL.path[4] : (y + (x >> 4)) % 6 === 0 || (x + (Math.floor((y + (x >> 4)) / 6) % 2) * 6) % 12 === 0 ? PAL.path[1] : x > 44 ? PAL.path[2] : PAL.path[3]);
  // tail round the paws
  const body = new Art();
  body.blob([[14, 66, 1], [14, 56], [19, 46], [30, 41], [42, 44], [50, 53], [53, 66, 1]], O[3]).on([[40, 43], [51, 50], [55, 66], [46, 66], [46, 54]], O[2]).on([[27, 47], [32, 44], [38, 47], [38, 57], [33, 63], [28, 57]], W[4]).on([[34, 46], [38, 47], [38, 58], [34, 63], [36, 55]], W[3]);
  for (const [a, b, c] of [[[14, 54], [18, 53], [22, 55]], [[13, 60], [18, 58], [23, 60]], [[52, 55], [47, 53], [43, 55]], [[54, 61], [48, 59], [43, 61]]]) body.curve([a, b, c], O[1], true, 1);
  body.ink(O[0]);
  bg.add(body);
  const head = new Art(), low = oro ? 1 : 0;
  const ear = (pts, inn, c) => { const e = new Art(); e.blob(pts, c).blob(inn, mix(PAL.pink[3], O[3], 0.4)).ink(O[0]); head.add(e); };
  if (oro) { ear([[14, 23], [6, 14, 1], [22, 12]], [[14, 20], [9, 15, 1], [18, 14]], O[3]); ear([[49, 23], [58, 14, 1], [41, 12]], [[49, 20], [54, 15, 1], [45, 14]], O[2]); }
  else { ear([[13, 23], [11, 4, 1], [25, 12]], [[15, 19], [13, 8, 1], [21, 13]], O[3]); ear([[40, 12], [53, 3, 1], [51, 23]], [[43, 13], [51, 7, 1], [49, 19]], O[2]); }
  const f = new Art();
  f.blob([[14, 20], [11, 29], [12, 37], [18, 44], [26, 47], [32, 48], [38, 47], [46, 44], [52, 37], [53, 29], [50, 20], [41, 13], [32, 12], [23, 13]], O[3]);
  f.on([[43, 47], [49, 38], [50, 28], [46, 16], [56, 20], [56, 44]], O[2]).on([[16, 40], [24, 45], [32, 46], [42, 45], [40, 51], [22, 50]], O[2]).on([[16, 26], [18, 19], [25, 15], [24, 20], [19, 26]], O[4]);
  // tabby M and cheek stripes
  f.curve([[32, 11], [32, 18]], O[1], true, 1).curve([[26, 12], [28, 16], [28, 21]], O[1], true).curve([[27, 12], [29, 16]], O[1], true).curve([[38, 12], [36, 16], [36, 21]], O[1], true).curve([[37, 12], [35, 16]], O[1], true).curve([[21, 13], [24, 17]], O[1], true).curve([[43, 13], [40, 17]], O[1], true);
  for (const [y, k] of [[30, 6], [34, 7], [38, 6]]) f.curve([[10, y - 1], [13, y], [10 + k, y]], O[1], true).curve([[54, y - 1], [51, y], [54 - k, y]], O[1], true);
  // white muzzle and blaze
  f.on([[32, 21], [30, 29], [24, 34], [21, 40], [25, 46], [32, 48], [39, 46], [43, 40], [40, 34], [34, 29]], W[5]).on([[37, 34], [43, 37], [44, 43], [36, 49], [38, 42]], W[3]).on([[24, 44], [32, 46], [40, 44], [36, 50], [27, 50]], W[3]);
  f.ink(O[0]);
  head.add(f);
  const G = PAL.leaf;
  if (glad) { head.curve([[17, 31], [19, 28], [22, 27], [25, 28], [27, 31]], INK, false, 1).curve([[37, 31], [39, 28], [42, 27], [45, 28], [47, 31]], INK, false, 1); }
  else {
    for (const [x, d] of [[22, 1], [42, -1]]) {
      const e = new Art();
      e.blob([[x - 5 * d, 26 - low], [x, 24 - low], [x + 4 * d, 28], [x + 3 * d, 31], [x - 1 * d, 32], [x - 4 * d, 30]], G[4]).on([[x - 6, 22], [x + 6, 22], [x + 6, 27], [x - 6, 27]], G[3]).dots(G[5], x + 1, 30, x + 2, 30, x - 2, 30);
      if (oro) e.ellipse(x, 28, 2.2, 3, INK); else e.rect(x - 1, 25, 2, 6, INK);
      e.dots(W[5], x - 2, 26, x - 2, 27);
      head.add(e);
      if (!oro) head.curve([[x - 5 * d, 27], [x - 1 * d, 24], [x + 4 * d, 27]], INK, false, 1); else head.curve([[x - 5 * d, 26], [x, 22], [x + 4 * d, 27]], INK);
      head.curve([[x - 4 * d, 30], [x, 32], [x + 4 * d, 31]], O[0]);
    }
    if (!oro) head.on([[16, 24], [22, 22], [28, 25], [28, 26], [22, 24], [16, 27]], O[2]).on([[48, 24], [42, 22], [36, 25], [36, 26], [42, 24], [48, 27]], O[1]);
  }
  // nose, mouth, whiskers
  head.text(29, 34, ['.ppppp.', 'pPppppr', '.ppppr.', '..prr..', '...k...'], { p: PAL.pink[2], P: PAL.pink[4], r: PAL.pink[1], k: O[0] });
  if (oro) head.text(27, 39, ['.....k.....', '..kkk.kkk..', '.k.......k.'], { k: O[0] });
  else if (glad) head.text(26, 39, ['......k......', 'k....kkk....k', '.kkkk.p.kkkk.', '.....kpk.....', '......k......'], { k: O[0], p: PAL.pink[1] });
  else head.text(26, 39, ['......k......', '.....k.k....k', 'k...k...k..k.', '.kkk.....kk..'], { k: O[0] });
  for (const [x, y, x2, y2] of [[20, 38, 8, 36], [20, 40, 7, 41], [21, 42, 10, 46], [44, 38, 57, 36], [44, 40, 58, 41], [43, 42, 55, 46]]) head.line(x, y, x2, y2 + low * 2, x < 32 ? W[5] : W[4]);
  head.dots(O[2], 24, 39, 25, 41, 39, 41, 40, 39);
  bg.add(head, 0, low);
  return bg;
};

CAST.epa = (mood) => {                                                         // drives at thirty, says about as much
  const glad = mood === 'glad', oro = mood === 'orolig';
  const S = PAL.skin, H = [PAL.straw[0], '#8a6230', PAL.straw[1], PAL.straw[2], PAL.straw[3], PAL.straw[4]];
  const bg = backdrop(['#3b3557', '#564468', '#7d5877', '#b0717d'], 22, 40);
  // the slow-vehicle triangle, his coat of arms
  const t = new Art();
  t.poly([[50, 3], [66, 32], [34, 32]], PAL.red[2]).poly([[50, 11], [59, 28], [41, 28]], PAL.orange[2]).poly([[50, 11], [52, 14], [44, 28], [41, 28]], PAL.orange[3]).ink('#3b2340');
  bg.add(t);
  // hoodie
  const C = ['#17141f', '#262433', '#383749', '#4f5066', '#6d7086'], body = new Art();
  body.blob([[4, 65, 1], [5, 58], [12, 52], [23, 48], [42, 48], [52, 52], [59, 58], [61, 65, 1]], C[2]).on([[1, 66], [5, 56], [14, 50], [22, 49], [14, 57], [11, 66]], C[3]).on([[46, 49], [62, 53], [62, 66], [49, 66], [50, 57]], C[1]);
  body.blob([[15, 51], [18, 45], [27, 46], [32, 52], [38, 46], [47, 45], [50, 51], [44, 58], [32, 62], [21, 58]], C[3]).on([[36, 62], [41, 53], [43, 45], [52, 45], [50, 56]], C[2]).on([[19, 56], [32, 60], [46, 56], [38, 64], [26, 64]], C[1]).ink(C[0]);
  body.curve([[26, 57], [25, 61], [26, 66]], PAL.pink[3]).curve([[39, 57], [40, 61], [39, 66]], PAL.pink[2]);
  bg.add(body);
  const head = new Art();
  // the mullet: business in front
  const bk = new Art();
  bk.blob([[18, 18], [13, 28], [11, 40], [8, 47], [13, 51], [21, 51], [27, 46], [28, 28]], H[2]).on([[20, 30], [28, 30], [27, 48], [18, 52], [20, 42]], H[1]).curve([[15, 26], [13, 38], [10, 47]], H[4], true).curve([[17, 28], [16, 40], [13, 50]], H[3], true).curve([[19, 34], [18, 44], [17, 51]], H[0], true).ink(H[0]);
  head.add(bk);
  const b2 = new Art();
  b2.blob([[44, 30], [47, 40], [51, 47], [46, 50], [40, 47], [40, 34]], H[1]).curve([[45, 34], [47, 43], [49, 48]], H[2], true).ink(H[0]);
  head.add(b2);
  head.blob([[25, 40], [39, 40], [39, 50], [32, 54], [26, 50]], S[2]).on([[24, 43], [41, 40], [40, 49], [31, 51]], S[1]);
  const ear = new Art();
  ear.blob([[20, 28], [16, 26], [14.5, 30], [16, 36], [20, 37]], S[3]).dots(S[1], 17, 28, 16, 30, 17, 32, 18, 34).ink(S[0]).dots(PAL.metal[5], 15, 35).dots(PAL.metal[3], 15, 36);
  head.add(ear);
  const f = new Art();
  f.blob([[20, 20], [19.5, 29], [20.5, 37], [25, 44], [32, 48], [38, 46], [43, 40], [45, 33], [43.5, 28], [44.5, 20], [38, 12], [24, 12]], S[3]);
  f.on([[36, 49], [42, 41], [43, 32], [41, 18], [49, 18], [49, 44]], S[2]).on([[24, 43], [32, 46], [40, 43], [36, 51], [26, 50]], S[2]).on([[22, 34], [25, 33], [28, 35], [26, 38], [22, 37]], S[4]);
  f.on([[21, 38], [24, 37], [27, 39], [24, 42]], mix(S[3], PAL.pink[2], 0.35)).on([[39, 37], [43, 36], [43, 39], [40, 41]], mix(S[2], PAL.pink[2], 0.35)).ink(S[0]);
  head.add(f);
  head.on([[19, 20], [32, 18], [46, 20], [46, 25], [34, 24], [20, 26]], S[2]);
  head.dots(PAL.pink[2], 27, 26, 40, 41).dots(S[2], 38, 25);                    // seventeen shows
  const iris = [PAL.blue[1], PAL.blue[2], PAL.blue[4]];
  if (glad) { eyeHappy(head, 22, 29, 7, S); eyeHappy(head, 36, 29, 6, S); }
  else {
    eye(head, 22, oro ? 28 : 29, { S, side: -1, iris, look: 0.6, h: oro ? 4 : 3 }); eye(head, 36, oro ? 28 : 29, { S, w: 6, side: 1, iris, look: 0.4, h: oro ? 4 : 3 });
    if (!oro) head.rect(23, 30, 5, 1, INK).rect(37, 30, 4, 1, INK).rect(22, 28, 6, 1, S[2]).rect(36, 28, 6, 1, S[1]);                    // lids at half mast
  }
  if (oro) { brow(head, [[21, 25], [25, 23], [28, 22]], H[1], H[2]); brow(head, [[36, 22], [39, 23], [43, 25]], H[1], H[2]); }
  else { brow(head, [[21, 25], [25, 24], [29, 25]], H[1], H[2]); brow(head, [[36, 25], [39, 23], [43, 24]], H[1], H[2]); }
  head.dots(S[4], 32, 30, 32, 31, 32, 32, 32, 33, 33, 34, 33, 35, 32, 35).dots(S[2], 34, 33, 34, 34, 30, 36).dots(S[1], 35, 35, 35, 36, 34, 37, 32, 37, 31, 36);
  head.dots(mix(S[2], H[1], 0.4), 29, 39, 31, 39, 33, 39, 35, 39, 37, 39, 30, 38, 36, 38);                 // a moustache is on its way
  if (glad) head.text(28, 40, ['k.........', '.kkkkkkkkk', '.kwwwwwwk.', '..kkkkkk..'], { k: S[0], w: PAL.white[5] });
  else if (oro) head.text(29, 42, ['..kkkk..', '.k....k.', '..rr....'], { k: S[0], r: S[1] });
  else head.text(28, 42, ['kkkkkkkkk', '..rrrr...'], { k: S[0], r: S[1] });
  if (!oro) { head.line(37, 42, 47, 46, PAL.cream[3]).line(38, 43, 47, 47, PAL.cream[0]); const l = new Art(); l.ellipse(50, 47.5, 3.6, 3.6, (dx, dy) => dx + dy < -0.5 ? PAL.pink[4] : dx + dy > 0.6 ? PAL.pink[1] : PAL.pink[2]).dots(PAL.white[5], 48, 46).ink(PAL.pink[0]); head.add(l); }
  // cap pushed back, peak pointing at the sky
  const c = new Art(), K = PAL.pink;
  c.blob([[18, 22], [17, 14], [22, 7], [32, 4], [41, 6], [46, 13], [46.5, 21], [38, 18], [28, 18]], INK).on([[19, 16], [23, 9], [30, 6], [27, 11], [23, 17]], C[3]).curve([[32, 5], [34, 11], [34, 18]], C[0], true);
  c.ink('#120e18');
  const pk = new Art();
  pk.blob([[24, 17], [30, 13], [42, 12], [50, 14], [52, 18], [44, 20], [32, 20], [25, 21]], K[1]).on([[25, 17], [31, 14], [42, 13], [47, 14], [36, 16], [28, 19]], K[3]).on([[28, 19], [42, 18], [52, 16], [53, 20], [42, 22], [27, 22]], K[0]).ink('#2f1530');
  c.add(pk);
  head.add(c, 0, -1);
  bg.add(head, 0, oro ? 1 : 0);
  return bg;
};

const MOODS = ['lugn', 'glad', 'orolig'];
export const PEOPLE = Object.keys(CAST);

/** The four of them in one frame, like strips from a photo booth. */
CAST.studenter = (mood) => {
  const p = new Art();
  [['student1', 15, 17], ['student2', 16, 17], ['student3', 17, 18], ['student4', 17, 16]].forEach(([who, sx, sy], i) => {
    const src = CAST[who](mood), X = (i % 2) * 32, Y = (i >> 1) * 32;
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) p.set(X + x, Y + y, src.get(sx + x, sy + y));
  });
  return p.rect(31, 0, 2, 64, PAL.cream[3]).rect(0, 31, 64, 2, PAL.cream[3]);
};

// names the texts use for the same faces
const ALIAS = { bengtake: 'bengt', valdemar: 'krogaren', kocken: 'skolkocken', torg: 'torghandlaren' };
const memoP = new Map();
/** 64x64 dialogue bust. mood: 'lugn' | 'glad' | 'orolig'. */
export function portrait(who, mood = 'lugn') {
  const w = ALIAS[who] || who, m = MOODS.includes(mood) ? mood : 'lugn', k = w + m;
  if (!memoP.has(k)) memoP.set(k, (CAST[w] || CAST.garda)(m).toCanvas());
  return memoP.get(k);
}

/* ------------------------------------------------------------------ *
 *  World actors. Everything is drawn once facing right (toward the camera, or away
 *  from it), flipped if needed, and only then lit: so the light stays upper left.
 * ------------------------------------------------------------------ */

/** Little material buffer: every pixel knows its part, ramp and step. (0, 0) = ground anchor, y up is negative. */
class Mat {
  constructor(w, h, ox, oy) { Object.assign(this, { w, h, ox, oy, id: 0, part: new Uint8Array(w * h), ramp: new Array(w * h), step: new Int8Array(w * h), fix: new Array(w * h), loose: [] }); }
  /** Start a new part. Parts get their own light and shade. */
  on() { this.id++; return this; }
  at(x, y) { x += this.ox; y += this.oy; return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : y * this.w + x; }
  set(x, y, r, i) { const k = this.at(x, y); if (k >= 0) { this.part[k] = this.id; this.ramp[k] = r; this.step[k] = i; this.fix[k] = undefined; } return this; }
  /** Fixed colour that ignores the light: eyes, buttons, flowers. */
  dot(c, ...xy) { for (let i = 0; i < xy.length; i += 2) { const k = this.at(xy[i], xy[i + 1]); if (k >= 0) { if (!this.part[k]) { this.part[k] = this.id; } this.fix[k] = c; } } return this; }
  wipe(...xy) { for (let i = 0; i < xy.length; i += 2) { const k = this.at(xy[i], xy[i + 1]); if (k >= 0) { this.part[k] = 0; this.fix[k] = undefined; } } return this; }
  rect(x, y, w, h, r, i) { for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) this.set(x + a, y + b, r, i); return this; }
  /** Rows of [x, width], from y downward. */
  rows(y, list, r, i) { list.forEach(([x, w], j) => this.rect(x, y + j, w, 1, r, i)); return this; }
  ell(cx, cy, rx, ry, r, i) { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) this.set(x, y, r, i); return this; }
  blob(pts, r, i) { return this.stamp((p) => p.poly(smooth(pts.map(([x, y, c]) => [x + this.ox, y + this.oy, c])), INK), r, i); }
  line(x0, y0, x1, y1, r, i) { return this.stamp((p) => p.line(x0 + this.ox, y0 + this.oy, x1 + this.ox, y1 + this.oy, INK), r, i); }
  stamp(fn, r, i) { const p = new Px(this.w, this.h); fn(p); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (p.has(x, y)) this.set(x - this.ox, y - this.oy, r, i); return this; }
  /** Recolour the parts already there, inside a shape drawn by fn(px). */
  paint(pts, r, i) { const p = new Px(this.w, this.h).poly(smooth(pts.map(([x, y, c]) => [x + this.ox, y + this.oy, c])), INK); for (let k = 0; k < p.d.length; k++) if (p.d[k] && this.part[k]) { this.ramp[k] = r; this.step[k] = i; } return this; }
  /** Loose pixels outside the outline: ripples, drops, light. */
  late(c, ...xy) { for (let i = 0; i < xy.length; i += 2) this.loose.push([xy[i] + this.ox, xy[i + 1] + this.oy, c]); return this; }
  /** Hand-placed pixels: rows of letters, colours from a legend. (x, y) = where the first letter goes. */
  art(x, y, rows, legend) { this.on(); rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (legend[r[i]]) this.dot(legend[r[i]], x + i, y + j); }); return this; }
  dim(x, y, w, h, d = -1) { for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) { const k = this.at(x + a, y + b); if (k >= 0) this.step[k] += d; } return this; }
  /** Slide columns up or down so a side view follows the isometric ground. */
  shear(k) {
    if (!k) return this;
    const n = new Mat(this.w, this.h, this.ox, this.oy);
    for (let x = 0; x < this.w; x++) { const d = Math.round((x - this.ox) * k); for (let y = 0; y < this.h; y++) { const t = y + d; if (t < 0 || t >= this.h) continue; const a = y * this.w + x, b = t * this.w + x; n.part[b] = this.part[a]; n.ramp[b] = this.ramp[a]; n.step[b] = this.step[a]; n.fix[b] = this.fix[a]; } }
    n.loose = this.loose;
    return n;
  }
  /** Flip, light, outline. */
  sprite(flip, shadow, line = INK) {
    const { w, h } = this, px = new Px(w, h);
    const src = (x, y) => y * w + (flip ? w - 1 - x : x);
    const P = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : this.part[src(x, y)]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const id = P(x, y);
      if (!id) continue;
      const k = src(x, y);
      if (this.fix[k]) { px.set(x, y, this.fix[k]); continue; }
      const r = this.ramp[k];
      if (typeof r === 'string') { px.set(x, y, r); continue; }
      let i = this.step[k];
      const right = P(x + 1, y) !== id, right2 = P(x + 2, y) !== id, left = P(x - 1, y) !== id, top = P(x, y - 1) !== id, low = P(x, y + 1) !== id;
      const wide = P(x - 1, y) === id && P(x - 2, y) === id && P(x - 3, y) === id;
      if (right && !left) i--; else if (right2 && wide && P(x - 4, y) === id) i--;
      if (low && !top && !(right && !left)) i--;
      if (!right && !low && ((left && !(top && P(x, y + 1) !== id)) || (top && !right2))) i++;
      px.set(x, y, r[Math.max(0, Math.min(r.length - 1, i))]);
    }
    px.outline(line);
    for (const [x, y, c] of this.loose) { const X = flip ? w - 1 - x : x; if (!px.has(X, y)) px.set(X, y, c); }
    const s = px.sprite(flip ? w - this.ox : this.ox, this.oy);
    s.shadow = shadow ? blob(...shadow) : null;
    return s;
  }
}
const shadowMemo = new Map();
const blob = (rx, ry, a = 0x4d) => { const k = `${rx},${ry},${a}`; if (!shadowMemo.has(k)) { const s = blobShadow(rx, ry, a); s.ox -= 1; shadowMemo.set(k, s); } return shadowMemo.get(k); };

// ---- people ---------------------------------------------------------------------
const HAIR = {
  gra: [PAL.stone[0], PAL.stone[1], PAL.stone[2], PAL.stone[3], PAL.metal[4], PAL.white[5]],
  brun: [PAL.wood[0], PAL.wood[0], PAL.wood[1], PAL.wood[2], PAL.wood[3]],
  svart: ['#1f1424', '#2f2238', '#43324c', '#5d4a66'],
  bla: ['#1b1430', PAL.purple[0], '#3d3566', '#5c5490'],
  rod: [PAL.tile[0], PAL.tile[1], PAL.tile[2], PAL.tile[3], PAL.tile[4]],
  ingefara: ['#8f3c30', PAL.tile[2], PAL.orange[2], PAL.orange[3], PAL.orange[4]],
  blond: [PAL.straw[0], PAL.straw[1], PAL.straw[2], PAL.straw[3], PAL.straw[4]],
};
const DARK = ['#1f1a2c', '#2b2636', '#3a3650', '#525070'];

// who wears what. Everything not given falls back to VANLIG. About 15 px tall with a 7 px head: doors are 13, tractors 20.
const VANLIG = { S: PAL.skin, hair: HAIR.brun, style: 'kort', top: [PAL.blue, 2], legs: [DARK, 1], shoe: [PAL.wood, 0], hh: 7, hw: 7, th: 4, lh: 3, tw: 6 };
const LOOK = {
  spelare: { top: [PAL.red, 3], legs: [PAL.blue, 2], bib: [PAL.blue, 2], shoe: [PAL.wood, 1], hat: 'stra' },
  garda: { S: SKIN.rosig, hair: HAIR.gra, style: 'knut', top: [PAL.falu, 2], legs: [PAL.limna, 3], skirt: 1, glasses: 1, shoe: [PAL.wood, 1] },
  bengt: { S: SKIN.solig, hair: HAIR.gra, top: [PAL.blue, 3], legs: [PAL.mud, 2], braces: 1, hat: 'keps', stache: 1, tw: 7, shoe: [DARK, 1] },
  monika: { style: 'page', top: [PAL.yellow, 2], legs: [DARK, 2], coat: 1, folder: 1, shoe: [PAL.limna, 3] },
  yvonne: { S: SKIN.rosig, hair: HAIR.rod, style: 'lockar', top: [PAL.orange, 2], sleeve: [PAL.blue, 1], legs: [PAL.blue, 1], vest: 1 },
  student1: { S: SKIN.mork, hair: HAIR.svart, style: 'tuff', top: [PAL.orange, 2], sleeve: [PAL.blue, 2], legs: [PAL.blue, 1], lifevest: 1, shoe: [PAL.white, 3], lh: 4 },
  student2: { S: SKIN.oliv, hair: HAIR.bla, style: 'rufs', top: [['#3a4258', '#566079', '#76829a', '#98a4b5', '#bcc6cd'], 2], legs: [DARK, 1], cables: 1, goggles: 1, shoe: [PAL.red, 2] },
  student3: { S: SKIN.brun, hair: ['#2b2a55', '#3d4580', '#5668a6', '#7a92c4', '#a8bfdf'], style: 'slojan', top: [PAL.limna, 3], legs: [PAL.limna, 2], skirt: 2, notebook: 1 },
  student4: { S: SKIN.rosig, hair: HAIR.ingefara, style: 'lugg', top: [PAL.leaf, 2], legs: [PAL.mud, 1], bun: 1, lh: 4, shoe: [PAL.wood, 2] },
  barn1: { S: SKIN.rosig, hair: HAIR.blond, style: 'tofsar', top: [PAL.pink, 2], legs: [PAL.blue, 3], hh: 5, hw: 6, th: 3, lh: 2, tw: 4, shoe: [PAL.red, 3] },
  barn2: { S: SKIN.brun, hair: HAIR.svart, top: [PAL.yellow, 2], legs: [PAL.leaf, 2], hat: 'keps2', bag: 1, hh: 5, hw: 6, th: 3, lh: 2, tw: 4, shoe: [PAL.white, 3] },
  dansare1: { S: SKIN.rosig, hair: HAIR.blond, style: 'flata', top: [PAL.white, 4], legs: [PAL.red, 2], skirt: 1, bodice: [PAL.green, 1], apron: 1, wreath: 1 },
  dansare2: { top: [PAL.white, 4], legs: [PAL.yellow, 2], breeches: 1, bodice: [PAL.red, 2], hat: 'svart', shoe: [DARK, 0] },
  dansare3: { S: SKIN.mork, hair: HAIR.svart, style: 'flata', top: [PAL.white, 4], legs: [PAL.blue, 2], skirt: 1, bodice: [PAL.falu, 1], apron: 1, wreath: 2 },
  dansare4: { hair: HAIR.ingefara, top: [PAL.white, 4], legs: [PAL.yellow, 2], breeches: 1, bodice: [PAL.blue, 1], beard: 1, wreath: 3, shoe: [DARK, 0], lh: 4 },
};
const FLOWERS = [PAL.white[5], PAL.pink[3], PAL.yellow[3], PAL.blue[4], PAL.red[3]];

function person(kind, back, pose, f) {
  const L = { ...VANLIG, ...LOOK[kind] }, m = new Mat(28, 30, 13, 25), S = L.S;
  const walk = pose === 'ga', dance = pose === 'dansa', sit = pose === 'sitta', wave = pose === 'vinka';
  const stride = walk || dance ? [1, 0, -1, 0][f] : 0, pass = (walk || dance) && f % 2;      // which leg is in front; legs together
  const V = back ? -1 : 1;                                                    // forward is down-right, or up-right
  const { lh, th, hh, hw, tw } = L, x0 = -(tw >> 1), kid = hh < 7;
  const hip = -lh - (pass ? 1 : 0) + (sit ? -1 : 0), neck = hip - th + (pose === 'sta' && f === 1 ? 1 : 0);
  const [LR, LI] = L.legs, [SR, SI] = L.shoe, [TR, TI] = L.top, [AR, AI] = L.sleeve || L.top;

  // legs: d = 1 forward, -1 back
  const leg = (x, w, d, lift, dark) => {
    const end = -1 + d * V - lift, n = Math.max(1, end - hip);
    m.on();
    for (let y = hip; y < end; y++) { const t = (y - hip) / n, bare = L.breeches && t > 0.3; m.rect(x + Math.round(d * 1.6 * t), y, w, 1, bare ? PAL.white : LR, (bare ? 4 : LI) - dark); }
    m.on().rect(x + d * 2, end, w, 1, SR, SI).rect(x + d * 2 + w, end, d >= 0 && !kid ? 1 : 0, 1, SR, SI);
  };
  if (sit) {                                                                  // thighs forward, shins down
    if (back) m.on().rect(0, hip - 1, 4, 2, LR, LI - 1).on().rect(3, hip + 1, 3, 1, SR, SI);
  } else if (L.skirt) {
    m.on().rect(-2 + stride, -1 + (stride * V > 0 ? 1 : 0), 2, 1, SR, SI).on().rect(1 - stride, -1 + (stride * V < 0 ? 1 : 0), 2, 1, SR, SI);
    m.on();
    const len = lh + (L.skirt > 1 ? 1 : 0);
    for (let j = 0; j < len; j++) { const w = tw + (dance ? j * 2 : j), sw = dance ? Math.round(stride * j / 2) : 0; m.rect(-((w + 1) >> 1) + sw, hip - 1 + j, w, 1, LR, LI); }
    if (L.apron && !back) m.on().rows(hip - 1, Array.from({ length: len - 1 }, (_, j) => [-1 + (dance ? Math.round(stride * j / 2) : 0), 3 + (j >> 1)]), PAL.white, 4);
  } else {
    const w = kid ? 2 : 2, a = [x0 + (tw > 5 ? 1 : 0), w, stride, pass && f === 3 ? 1 : 0, 0], b = [x0 + (tw > 5 ? 3 : 2) + (tw > 6 ? 1 : 0), w, -stride, pass && f === 1 ? 1 : 0, 1];
    if (back) { leg(...a); leg(...b); } else { leg(...b); leg(...a); }
  }

  // arms are one pixel wide with a pixel for the hand
  const arm = (x, d, raise, side, dark) => {
    m.on();
    if (raise === 2) return m.set(x, neck, AR, AI).set(x + side, neck - (f % 2), AR, AI).dot(S[3], x + side * 2, neck - 1 - (f % 2));
    if (raise === 1) return m.set(x, neck, AR, AI).set(x + side, neck, AR, AI).set(x + side * 2, neck - 1, AR, AI).set(x + side * 2, neck - 2, AR, AI).dot(S[3], x + side * (2 + f), neck - 3, x + side * (2 + f), neck - 4);
    const l = th - 1;
    for (let j = 0; j < l; j++) m.set(x + (j > 0 && d ? d * (j > 1 ? 1 : 0) : 0), neck + j, AR, AI - dark);
    m.dot(S[dark ? 2 : 3], x + d, neck + l);
  };
  const aL = x0 - 1, aR = x0 + tw, holds = !back && (L.folder || L.notebook || L.bun) && !dance, up = dance ? 2 : 0;
  arm(aR, holds ? 0 : stride, wave ? 1 : up, 1, 1);
  // body
  m.on().rect(x0, neck, tw, th, TR, TI);
  if (L.coat) m.on().rect(x0 - 1, hip - 1, tw + 2, 2, TR, TI - 1);
  if (L.bodice) { m.on().rect(x0 + 1, neck, tw - 2, th - 1, ...L.bodice); if (!back) m.dot(PAL.white[4], 0, neck, 0, neck + 1).dot(PAL.gold[2], 0, neck + 2); }
  if (L.bib) { m.on().rect(x0 + 1, neck + (back ? 2 : 1), tw - 2, th - (back ? 2 : 1), ...L.bib); m.dot(PAL.blue[3], x0 + 1, neck, x0 + tw - 2, neck); if (!back) m.dot(PAL.gold[2], x0 + 1, neck + 1, x0 + tw - 2, neck + 1); }
  if (L.braces) { for (let j = 0; j < th - 1; j++) m.dot(PAL.red[2], x0 + 1 + (back ? j >> 1 : 0), neck + j).dot(PAL.red[1], x0 + tw - 2 - (back ? j >> 1 : 0), neck + j); m.on().rect(x0, hip - 1, tw, 1, LR, LI); }
  if (L.vest) { for (let i = 0; i < tw; i++) m.dot(i < 4 ? PAL.yellow[4] : PAL.yellow[3], x0 + i, neck + 2); m.dot(PAL.metal[5], x0 + 1, neck, x0 + 1, neck + 1, x0 + tw - 2, neck, x0 + tw - 2, neck + 1); }
  if (L.lifevest) { for (let i = 0; i < tw; i++) m.dot(INK, x0 + i, neck + 2); if (!back) m.dot(PAL.orange[0], 0, neck, 0, neck + 1).dot(PAL.metal[4], 0, neck + 2); m.dot(PAL.orange[4], x0 + 1, neck); }
  if (L.bag) { if (back) m.on().rect(x0, neck, tw, th, PAL.red, 2).dot(PAL.red[4], x0 + 1, neck + 1); else m.dot(PAL.red[2], x0, neck, x0, neck + 1, x0 + tw - 1, neck, x0 + tw - 1, neck + 1); }
  if (sit && !back) {
    if (L.skirt) m.on().rect(-2, hip - 1, 6, 2, LR, LI).rect(1, hip + 1, 4, 1, LR, LI - 1); else m.on().rect(-2, hip - 1, 5, 2, LR, LI).on().rect(2, hip, 2, 2, LR, LI - 1);
    m.on().rect(2, hip + 2, 1, 1, L.skirt ? S : LR, L.skirt ? 3 : LI).rect(4, hip + 2, 1, 1, L.skirt ? S : LR, L.skirt ? 2 : LI - 1).on().rect(2, hip + 3, 2, 1, SR, SI).rect(4, hip + 3, 2, 1, SR, SI);
  }
  arm(aL, holds ? 0 : -stride, up, -1, 0);

  // things in the hands
  if (!back) {
    if (L.folder && !dance) m.on().rect(0, neck + 1, 4, 3, PAL.blue, 3).dot(PAL.cream[3], 1, neck + 1, 2, neck + 1, 3, neck + 1, 1, neck + 2).dot(S[3], 0, neck + 3);
    if (L.notebook && !dance) m.on().rect(0, neck + 1, 4, 2, PAL.gold, 2).dot(PAL.cream[3], 0, neck, 1, neck, 2, neck, 3, neck).dot(S[3], 1, neck + 3, 2, neck + 3);
    if (L.bun && !dance) m.on().rows(neck - 1, [[2, 2], [1, 4], [2, 2]], PAL.wood, 4).dot(PAL.white[5], 2, neck - 1, 3, neck).dot(PAL.wood[2], 2, neck).dot(S[3], 3, neck + 2);
    if (L.cables) m.dot(PAL.red[3], -2, neck, -1, neck + 1, 0, neck + 1).dot(PAL.yellow[3], 1, neck + 1, 2, neck, 1, neck + 2, 1, neck + 3);
  } else if (L.cables) m.dot(PAL.red[3], -1, neck, 0, neck).dot(PAL.yellow[3], 1, neck);

  // head: 7 x 7, the hair does the likeness
  const hx = -3 + (dance ? stride : 0) + (kid ? 1 : 0) - (kid ? 1 : 0), hy = neck - hh, H = L.hair, st = L.style, e = kid ? 2 : 3;
  const R = (y, list, r, i) => m.rows(hy + y, list.map(([x, w]) => [hx + x, w]), r, i);
  const D = (c, ...xy) => m.dot(c, ...xy.map((v, i) => (i % 2 ? hy + v : hx + v)));
  const skull = Array.from({ length: hh }, (_, j) => (j === 0 || j === hh - 1 ? [1, hw - 2] : [0, hw]));
  if (st === 'knut') { m.on(); R(-2, [[1, 3], [0, 4]], H, 3); D(PAL.yellow[3], 4, -2, 5, -3); D(PAL.pink[2], -1, 0); }
  if (st === 'tofsar') for (const x of [-2, hw]) { m.on(); R(1, [[x, 2], [x, 2], [x + (x < 0 ? 0 : 1), 1]], H, 3); }
  if (st === 'lockar') { m.on(); R(-1, [[1, 5], [-1, 9], [-1, 9], [-2, 11], [-2, 11], [-2, 11], [-1, 9], [-1, 9]], H, 2); }
  if (st === 'page') { m.on(); R(1, [[-1, 9], [-1, 9], [-1, 9], [-1, 9], [-1, 9], [-1, 9]], H, 1); }
  if (back) {
    m.on(); R(0, skull, H, 2);
    if (st === 'page') { m.on(); R(0, [[1, 5], [-1, 9], [-1, 9], [-1, 9], [-1, 9], [-1, 9], [-1, 9]], H, 2); D(H[3], 1, 2, 1, 3, 3, 1); D(PAL.stone[2], 4, 1, 4, 2); }
    else if (st === 'slojan') { m.on(); R(0, [[1, 5], [0, 7], [-1, 9], [-1, 9], [-1, 9], [-1, 9], [-1, 9], [0, 7]], H, 2); D(H[1], 4, 3, 4, 4, 5, 5, 2, 6); }
    else if (st === 'lockar') { m.on(); R(-1, [[1, 5], [-1, 9], [-1, 9], [-2, 11], [-2, 11], [-2, 11], [-1, 9], [-1, 9]], H, 2); }
    else if (st === 'flata') { m.on(); R(hh - 1, [[2, 2], [2, 2], [2, 2], [2, 1]], H, 2); D(PAL.red[3], 2, hh + 2); D(H[1], 3, hh); }
    if (st !== 'lockar' && st !== 'slojan' && st !== 'page') D(S[2], hw - 1, e, hw - 1, e + 1);              // a cheek peeks out
  } else {
    m.on(); R(0, skull, S, 3);
    if (st === 'slojan') { m.on(); R(0, [[1, 5], [0, 7], [-1, 9], [-1, 3], [-1, 3], [-1, 3], [-1, 9], [0, 7]], H, 2); m.on(); R(3, [[7, 1], [7, 1], [7, 1]], H, 1); D(H[3], 1, 1, 2, 1, 0, 3); }
    else {
      m.on(); R(0, kid ? [[1, 4], [0, 5], [0, 1]] : [[1, 5], [0, 7], st === 'page' || st === 'lugg' ? [0, 7] : [0, 5], [0, 2], [0, 1]], H, 2);
      if (st === 'page') { m.on(); R(3, [[-1, 3], [-1, 2], [-1, 2], [-1, 2]], H, 2); D(PAL.stone[2], 4, 0, 5, 1); }
      if (st === 'rufs') { R(3, [[0, 2], [0, 2], [0, 1]], H, 2); D(PAL.water[3], 2, 3, 4, 3, 0, 5); }
      if (st === 'flata') { m.on(); R(5, [[0, 1], [-1, 2], [-1, 2], [-1, 1]], H, 2); D(PAL.red[3], -1, 8); }
    }
    if (st === 'lockar') { m.on(); R(-1, [[1, 5], [-1, 9], [-1, 9], [-1, 3]], H, 3); }
    // face: two dark eyes and a warm cheek do nearly everything at this size
    const shut = wave || dance, ex = kid ? [2, 4] : [2, 5];
    if (shut) for (const x of ex) D(INK, x, e + 1); else for (const x of ex) D(INK, x, e, x, e + 1);
    D(mix(S[3], PAL.pink[2], 0.55), kid ? 1 : 1, e + 2, ex[1] + (kid ? 1 : 1), e + 2);
    if (L.stache) { D(HAIR.gra[4], 2, e + 2, 3, e + 2, 4, e + 2, 5, e + 2, 6, e + 2, 2, e + 3); D(HAIR.gra[2], 5, e + 3); D(mix(S[2], PAL.red[4], 0.6), 4, e + 1, 3, e + 1); }
    else if (L.beard) { m.on(); R(e + 2, [[1, 6], [1, 5]], H, 2); D(S[1], 4, e + 2); }
    else if (!kid && st !== 'slojan') D(shut || kind === 'yvonne' ? S[0] : S[2], 3, e + 3, 4, e + 3 - (shut ? 0 : 0));
    if (kind === 'yvonne') D(PAL.white[5], 3, e + 2, 4, e + 2);
    if (L.glasses) D(PAL.gold[1], 3, e, 4, e, 6, e, 1, e);
  }
  if (st === 'lockar') D(H[4], 1, 0, 4, -1, -1, 3).dot(H[1], ...[[2, 1], [5, 0], [0, 3], [7, 2], [-1, 5], [7, 5], [0, 6]].flatMap(([x, y]) => [hx + x, hy + y]));
  if (st === 'tuff') { m.on(); R(-1, [[1, 5], [0, 7], [0, 7]], H, 2); D(H[3], 1, 0, 3, -1, 5, 0, 2, 1); D(H[0], 2, 0, 4, 0, 6, 1); }
  if (st === 'lugg') { m.on(); R(-1, back ? [[2, 4], [1, 6]] : [[3, 4], [1, 7]], H, 3); D(H[4], 3, 0, 4, -1); }
  if (L.goggles) { D(PAL.metal[1], ...Array.from({ length: hw }, (_, i) => [i, 1]).flat()); if (!back) { D(PAL.orange[2], 2, 1, 4, 1, 6, 1); D(PAL.water[4], 3, 1, 5, 1); } }
  // headgear
  if (L.hat === 'stra') {
    const T = PAL.straw;
    m.on(); R(1, back ? [[-2, 11], [-1, 9]] : [[-1, 10], [-2, 12]], T, 3);
    m.on(); R(-2, [[2, 4], [1, 6], [1, 6]], T, 3); D(PAL.red[2], 1, 1, 2, 1, 3, 1, 4, 1, 5, 1, 6, 1); D(PAL.red[3], 1, 1, 2, 1);
  } else if (L.hat === 'keps') {
    m.on(); R(-1, [[1, 5], [0, 7], [0, 7]], PAL.green, 2);
    if (!back) { D(PAL.cream[3], 4, 0, 5, 0, 4, 1); m.on(); R(2, [[3, 7]], PAL.green, 3); } else { m.on(); R(1, [[7, 1]], PAL.green, 3); }
  } else if (L.hat === 'keps2') {
    m.on(); R(-1, [[1, 4], [0, 6], [0, 6]], PAL.red, 2); if (!back) { m.on(); R(1, [[3, 5]], PAL.red, 3); }
  } else if (L.hat === 'svart') {
    m.on(); R(1, [[-1, 9]], DARK, 1); m.on(); R(-2, [[1, 5], [1, 5], [1, 5]], DARK, 1); D(PAL.gold[2], 1, 0, 2, 0, 3, 0, 4, 0); D(PAL.gold[1], 5, 0);
  }
  if (L.wreath) {
    m.on(); R(0, [[1, 5], [0, 7]], PAL.leaf, 3);
    [[1, 0], [3, 0], [5, 0], [0, 1], [2, 1], [4, 1], [6, 1]].forEach(([x, y], i) => D(FLOWERS[(i * 2 + L.wreath) % 5], x, y));
  }
  return m;
}

const PEOPLE_FRAMES = { sta: 2, ga: 4, vinka: 2, dansa: 4, sitta: 2 };
const FOLK = Object.fromEntries(Object.keys(LOOK).map((k) => {
  const kid = k.startsWith('barn');
  return [k, { frames: PEOPLE_FRAMES, speed: k === 'spelare' ? 2.6 : k === 'garda' ? 0.9 : k === 'bengt' ? 1 : kid ? 1.8 : 1.4, h: kid ? 12 : 16,
    draw: (back, pose, f) => [person(k, back, pose, f), kid ? [4, 2] : [5, 2]] }];
}));

// ---- animals ----------------------------------------------------------------------
// Side views facing right, then slid along the isometric slope (shear). (0, 0) is the ground under the belly.
const slope = (back, k = 0.25) => (back ? -k : k);
const step4 = (f) => [[1, -1], [0, 0], [-1, 1], [0, 0]][f];                    // front and back pair, a walk in four
/** Four legs. xs = [back, front], w = width, l = length, s = stride in px, far legs are darker. */
function legs(m, [xb, xf], w, l, [a, b], r, i, foot, s = 2, lift = 0) {
  for (const [x, d, far] of [[xb + w, b, 1], [xf + w, a, 1], [xb, a, 0], [xf, b, 0]]) {
    m.on();
    for (let y = 0; y < l; y++) m.rect(Math.round(x + d * s * y / l), -l + y - (far ? 1 : 0), w, 1, r, i - far);
    m.rect(x + d * s, -1 - (far ? 1 : 0), w, 1, foot[0], foot[1]);
  }
}

const HIDE = { svart: ['#17121f', '#241c2e', '#3a3047', '#54475f'], vit: [PAL.white[1], PAL.white[2], PAL.white[3], PAL.white[4], PAL.white[5]], brun: [PAL.tile[0], '#6d3029', '#96452f', '#b9623c', '#d68a55'] };
function cow(red) {
  return (back, pose, f) => {
    const m = new Mat(48, 40, 22, 32), base = red ? HIDE.brun : HIDE.vit, bi = 3, spot = red ? HIDE.vit : HIDE.svart, si = red ? 3 : 1;
    const walk = pose === 'ga', eat = pose === 'sta' && f < 6, chew = f % 2;
    // tail
    const sw = [0, 1, 2, 1, 0, 0, -1, 0][f % 8];
    m.on().line(-12, -17, -13 - (sw > 0 ? 1 : 0), -9, base, bi - 1).on().rect(-14 - sw, -9, 2, 3, HIDE.svart, 2);
    legs(m, [-10, 5], 3, 7, walk ? step4(f) : [0, 0], base, bi, [HIDE.svart, 1]);
    if (!back) m.on().rect(-6, -7, 4, 2, PAL.pink, 3).dot(PAL.pink[2], -5, -5, -3, -5);
    // body: a crate with rounded corners, hip bones showing
    m.on().blob([[-12, -17], [-9, -19, 1], [2, -18], [9, -19], [11, -14], [9, -8], [2, -6], [-6, -6], [-11, -8]], base, bi);
    m.paint([[-9, -20], [-3, -20], [-2, -14], [-5, -10], [-10, -12]], spot, si).paint([[2, -20], [7, -20], [9, -14], [5, -11], [2, -14]], spot, si).paint([[-1, -10], [2, -9], [1, -5], [-2, -5]], spot, si);
    // neck and head
    const hx = eat ? 13 : 12, hy = eat ? -7 + (f > 3 && chew ? -1 : 0) : -20;
    m.on().blob(eat ? [[6, -19], [11, -17], [15, -9], [12, -6], [8, -9], [5, -12]] : [[6, -18], [10, -22], [14, -18], [11, -11], [7, -10]], red ? base : spot, red ? bi : si);
    if (back) {
      m.on().blob([[hx - 4, hy - 1], [hx, hy - 3], [hx + 4, hy - 1], [hx + 4, hy + 3], [hx, hy + 5], [hx - 3, hy + 3]], red ? base : spot, red ? bi : si);
      m.on().rect(hx - 6, hy - 1, 3, 2, base, bi - 1).on().rect(hx + 4, hy - 2, 3, 2, base, bi - 1).dot(PAL.cream[1], hx - 2, hy - 4, hx + 2, hy - 4);
      if (!eat) m.on().rect(hx + 3, hy + 2, 2, 3, PAL.pink, 3);
    } else {
      m.on().blob([[hx - 4, hy - 1], [hx - 1, hy - 3], [hx + 3, hy - 2], [hx + 5, hy + 2], [hx + 5, hy + 5], [hx + 1, hy + 6], [hx - 3, hy + 3]], red ? base : spot, red ? bi : si);
      m.paint([[hx, hy - 3], [hx + 2, hy - 3], [hx + 4, hy + 4], [hx + 1, hy + 4]], HIDE.vit, 4);
      m.on().rows(hy + 4, [[hx + 1, 5], [hx + (chew ? 2 : 1), 5], [hx + 2, 3]], PAL.pink, 3).dot(PAL.pink[1], hx + 2, hy + 4, hx + 5, hy + 4);
      m.on().rect(hx - 6, hy - 2, 3, 2, base, bi - 1).on().rect(hx + 3, hy - 4, 3, 2, base, bi - 1).dot(PAL.cream[1], hx - 2, hy - 4, hx + 1, hy - 4, hx + 1, hy - 5);
      m.dot(INK, hx - 1, hy, hx - 1, hy + 1, hx + 3, hy, hx + 3, hy + 1).dot(PAL.yellow[2], hx - 5, hy, hx - 5, hy - 1);
    }
    return [m.shear(slope(back, 0.22)), [14, 6]];
  };
}

const HEN = { vit: [HIDE.vit, 3, HIDE.vit, 2], brun: [PAL.tile, 2, HIDE.brun, 1], spracklig: [PAL.stone, 2, PAL.stone, 1] };
function hen(c, cock) {
  return (back, pose, f) => {
    const m = new Mat(24, 24, 11, 19), [r, i, wr, wi] = HEN[c], peck = pose === 'sta' && (f === 2 || f === 3), w = pose === 'ga' ? step4(f)[0] : 0;
    m.on().dot(PAL.orange[2], -1 - w, -2, -1 - w, -1, -w, -1, 1 + w, -2, 1 + w, -1, 2 + w, -1);
    if (cock) { m.on().blob([[-3, -7], [-6, -13], [-9, -11], [-9, -5], [-7, -4], [-5, -6]], PAL.green, 1).dot(PAL.green[3], -7, -12, -8, -10).dot(PAL.blue[2], -6, -11, -7, -8); } else m.on().rows(-9, [[-6, 2], [-6, 3], [-5, 3]], r, i - 1);
    m.on().rows(-8, [[-4, 3], [-5, 9], [-5, 9], [-5, 9], [-4, 7], [-3, 5]], r, i);
    m.on().rows(-6, [[-3, 5], [-4, 5], [-3, 3]], wr, wi);
    const hx = peck ? 4 : 2, hy = peck ? (f === 2 ? -5 : -4) : -12 - (cock ? 2 : 0);
    m.on().rows(peck ? -8 : hy + 2, peck ? [[2, 4], [3, 4], [4, 3]] : Array.from({ length: cock ? 6 : 4 }, () => [1, 4]), cock ? PAL.orange : r, cock ? 3 : i);
    m.on().rows(hy, [[hx, 3], [hx, 4], [hx, 4], [hx, 3]], cock ? PAL.orange : r, cock ? 3 : i);
    m.dot(PAL.red[3], hx, hy - 1, hx + 1, hy - 1, hx + 2, hy - 1, hx + 1, hy - 2).dot(PAL.red[2], hx + 3, hy + 3);
    if (cock) m.dot(PAL.red[3], hx, hy - 2, hx + 2, hy - 2).dot(PAL.red[2], hx + 3, hy + 4);
    if (!back) m.dot(INK, hx + 2, hy + 1).dot(PAL.orange[3], hx + 4, hy + 1, hx + 4, hy + 2).dot(PAL.orange[2], hx + 5, hy + 2);
    else m.dot(PAL.orange[2], hx + 4, hy + 1);
    return [m, [5, 2]];
  };
}

const CAT = ['#6b2a2c', '#a8452c', '#d0702f', '#ec9a48', '#f8c077'];
function cat(back, pose, f) {
  const m = new Mat(30, 26, 14, 20);
  if (pose === 'sova') {                                                       // a warm bun with ears, breathing
    m.on().blob([[-7, -3], [-5, -7 - f], [0, -8 - f], [5, -6], [7, -3], [5, 0], [-5, 0]], CAT, 3);
    m.dot(CAT[1], -3, -7 - f, -3, -6, -1, -8 - f, -1, -7, 1, -7, 1, -6 - f);
    m.on().rows(-3, [[-6, 3], [-7, 9], [-6, 9]], CAT, 2).dot(PAL.white[5], 2, -1, 1, -2);
    if (back) m.on().rows(-8, [[3, 5], [2, 7], [2, 6], [3, 4]], CAT, 3).dot(CAT[2], 3, -9, 7, -9);
    else { m.on().rows(-6, [[2, 6], [1, 8], [1, 8], [2, 6]], CAT, 3).dot(CAT[3], 2, -7, 7, -7).dot(PAL.pink[3], 2, -6).dot(INK, 2, -4, 3, -4, 6, -4, 7, -4).dot(PAL.pink[2], 5, -3).dot(PAL.white[5], 4, -3, 4, -2, 5, -2, 6, -2); }
    return [m, [7, 3]];
  }
  if (pose === 'ga') {
    const w = step4(f);
    m.on().line(-6, -7, -9, -10, CAT, 2).line(-9, -10, -9 + (f % 2), -13, CAT, 2);
    legs(m, [-6, 2], 2, 3, w, CAT, 3, [PAL.white, 4], 2);
    m.on().rows(-8, [[-6, 10], [-7, 12], [-7, 12], [-6, 10]], CAT, 3).dot(CAT[1], -5, -8, -5, -7, -3, -8, -3, -7, -1, -8, -1, -7);
    head(3, -13);
    return [m.shear(slope(back, 0.18)), [7, 3]];
  }
  // sitting up, tail round the paws
  m.on().line(-5, -2, -8, -3 - (f === 1 ? 2 : 0), CAT, 2).on().rows(-9, [[-3, 5], [-4, 7], [-4, 7], [-5, 8], [-5, 8], [-5, 8], [-5, 8], [-4, 8]], CAT, 3);
  if (!back) m.dot(PAL.white[5], 1, -7, 1, -6, 2, -6, 1, -5, 2, -5, 1, -1, 2, -1, 3, -1); 
  m.dot(CAT[1], -4, -6, -3, -6, -4, -4, -3, -4);
  head(-2, -16);
  return [m, [6, 3]];
  function head(x, y) {
    m.on().rows(y, [[x, 1], [x, 2]], CAT, 3).on().rows(y, [[x + 6, 1], [x + 5, 2]], CAT, 2);
    m.on().rows(y + 2, [[x, 7], [x - 1, 9], [x - 1, 9], [x, 8], [x + 1, 5]], CAT, 3).dot(CAT[1], x + 2, y + 2, x + 4, y + 2);
    if (back) { m.dot(CAT[1], x + 2, y + 3, x + 4, y + 3); return; }
    const blink = pose === 'sta' && f === 3;
    m.dot(INK, x + 2, y + 4, x + 6, y + 4); if (!blink) m.dot(PAL.leaf[4], x + 2, y + 3, x + 6, y + 3);
    m.dot(PAL.white[5], x + 3, y + 5, x + 4, y + 5, x + 5, y + 5, x + 3, y + 6, x + 4, y + 6).dot(PAL.pink[2], x + 4, y + 4).dot(PAL.pink[3], x, y + 1);
  }
}

function hound(back, pose, f) {                                                // Danish-Swedish farmdog
  const W = HIDE.vit, B = HIDE.brun, m = new Mat(32, 28, 15, 22);
  const wag = pose === 'vifta' ? [2, 0, -2, 0][f] : pose === 'ga' ? [1, 0, -1, 0][f] : f === 1 ? 1 : 0, bob = pose === 'vifta' && f % 2 ? 1 : 0;
  m.on().line(-6, -8, -8 - (wag > 0 ? 1 : 0), -12, W, 3).line(-8 - (wag > 0 ? 1 : 0), -12, -8 + wag, -14, W, 3);
  legs(m, [-6, 3], 2, 4, pose === 'ga' ? step4(f) : [0, 0], W, 3, [W, 2], 3);
  m.on().rows(-10, [[-6, 8], [-7, 12], [-7, 13], [-7, 13], [-6, 11], [-4, 4]], W, 3);
  m.paint([[-6, -11], [-1, -11], [0, -8], [-4, -6], [-7, -7]], B, 2);
  const x = 2, y = -17 + bob;
  m.on().rows(y + 6, [[2, 5], [2, 5]], W, 3).dot(PAL.red[2], 2, y + 7, 3, y + 8, 4, y + 8, 5, y + 8, 6, y + 7);
  m.on().rows(y, [[x + 1, 6], [x, 8], [x, 8], [x, 8], [x, 8], [x + 1, 7], [x + 2, 5]], W, 4);
  m.paint([[x - 1, y - 1], [x + 3, y - 1], [x + 3, y + 5], [x - 1, y + 5]], B, 2).paint([[x + 5, y - 1], [x + 9, y - 1], [x + 9, y + 4], [x + 6, y + 4]], HIDE.svart, 1);
  m.on().rows(y - 1, [[x - 1, 3], [x - 2, 3], [x - 2, 3], [x - 2, 2], [x - 2, 2]], B, 1).on().rows(y - 2, [[x + 6, 2], [x + 7, 2], [x + 8, 2]], HIDE.svart, 1);
  if (back) return [m.shear(slope(back, 0.15)), [8, 3]];
  m.on().rows(y + 3, [[x + 4, 5], [x + 3, 7], [x + 4, 5]], W, 4).dot(INK, x + 2, y + 2, x + 2, y + 3, x + 6, y + 2, x + 8, y + 3, x + 9, y + 3, x + 9, y + 4).dot(PAL.white[5], x + 6, y + 3);
  if (pose === 'vifta' || (pose === 'ga' && f % 2)) m.dot(PAL.pink[2], x + 6, y + 6, x + 6, y + 7, x + 7, y + 6);
  return [m.shear(slope(back, 0.15)), [8, 3]];
}

/** Ducks and swans. Without a ground shadow on water: a pale ring does the job. */
function swimmer({ body, bi, head, hi, neck, size, bill, mask }) {
  return (back, pose, f) => {
    const m = new Mat(36, 34, 16, 28), k = size, dry = pose === 'ga';
    if (dry) { m.on().dot(PAL.orange[2], -1 + step4(f)[0], -1, step4(f)[0], -1, 2 - step4(f)[0], -1, 3 - step4(f)[0], -1); }
    const up = dry ? 2 : f % 2 && pose === 'sta' ? 0 : 0, y = -up;
    m.on().blob([[-6 * k, -4 * k + y], [-7.6 * k, -6.4 * k + y, 1], [-4 * k, -5.4 * k + y], [1 * k, -5.6 * k + y], [5 * k, -4 * k + y], [4.6 * k, -1 + y], [0, y + 1], [-5 * k, -0.6 + y]], body, bi);
    m.on().blob([[-5 * k, -4.4 * k + y], [0, -5 * k + y], [2.4 * k, -3.4 * k + y], [0, -1.6 * k + y], [-4.6 * k, -2.6 * k + y]], body, bi - 1);
    const dip = pose === 'sta' && f === 1 ? 1 : 0, hx = Math.round(4 * k), hy = Math.round(-5 * k - neck) + dip + y;
    m.on();
    if (neck > 4) m.blob([[2.6 * k, -3 * k + y], [2 * k, -6 * k + y], [hx, hy + 3], [hx + 1, hy + 1], [hx + 3, hy + 2], [hx + 1.5, -6 * k + y], [5 * k, -3 * k + y]], head, hi);
    else m.rect(hx - 1, hy + 3, 3, neck + 1, head, hi);
    m.on().rows(hy, [[hx - 1, 3], [hx - 1, 4], [hx - 1, 4], [hx, 3]], head, hi);
    if (mask) m.dot(PAL.white[4], hx - 1, hy + 4, hx, hy + 4, hx + 1, hy + 4);
    if (!back) m.dot(INK, hx + 1, hy + 1).dot(bill[0], hx + 3, hy + 1, hx + 3, hy + 2, hx + 4, hy + 2).dot(bill[1], hx + 5, hy + 3 - (neck > 4 ? 0 : 1)); else m.dot(bill[1], hx + 3, hy + 1);
    if (neck > 4 && !back) m.dot(INK, hx + 2, hy + 1);
    if (!dry && pose === 'sta') { const c = '#c6efe099', r = Math.round(6 * k) + (f ? 1 : 0); m.on().dot(c, -r, 2, -r + 1, 2, -r + 2, 3, r - 2, 3, r - 1, 2, -2, 3, 0, 3, 2, 3, 3, 3); }
    return [m, dry ? [Math.round(5 * k), 2] : null, INK];
  };
}

const RABBIT = [PAL.mud[0], PAL.mud[1], PAL.mud[2], PAL.mud[3], PAL.mud[4]];
function hare(back, pose, f) {
  const R = RABBIT, m = new Mat(30, 30, 14, 23), hop = pose === 'ga';
  if (hop && f === 1) {                                                        // stretched out, all four off the ground
    m.on().rows(-4, [[-9, 4], [-9, 3]], R, 2).on().rows(-4, [[5, 4], [6, 3]], R, 2);
    m.on().rows(-9, [[-5, 8], [-6, 11], [-7, 12], [-7, 12], [-6, 10]], R, 3).on().rows(-8, [[-8, 2], [-8, 2]], HIDE.vit, 4);
    ears(4, -14, 1);
  } else if (hop) {
    const l = f === 2;
    m.on().rect(-6 + (l ? 2 : 0), -2, 5, 2, R, 2).on().rect(3 - (l ? 1 : 0), -4, 2, 4, R, 2);
    m.on().rows(-9 - (l ? 1 : 0), [[-4, 5], [-6, 9], [-6, 10], [-6, 10], [-6, 10], [-5, 8], [-4, 4]], R, 3).on().rows(-6, [[-7, 2], [-7, 2]], HIDE.vit, 4);
    ears(2, l ? -15 : -14, l ? 0 : 1);
  } else {                                                                     // sitting up, listening
    m.on().rect(-4, -2, 6, 2, R, 2).on().rect(2, -5, 2, 5, R, 2);
    m.on().rows(-10, [[-1, 4], [-2, 6], [-4, 8], [-5, 9], [-5, 9], [-5, 9], [-5, 8], [-4, 7], [-3, 5]], R, 3).on().rows(-4, [[-6, 2], [-6, 2]], HIDE.vit, 4);
    ears(1, -15, f === 1 ? 2 : 0);
  }
  function ears(x, y, lay) {
    if (lay === 1) { m.on().rows(y - 1, [[x - 4, 4], [x - 5, 5]], R, 2).on().rows(y, [[x - 3, 4], [x - 3, 4]], R, 3).dot(INK, x - 5, y, x - 4, y - 1); }
    else { m.on().rows(y - 5, [[x, 1], [x - 1, 2], [x - 1, 2], [x, 2], [x, 2], [x, 2]], R, 2).on().rows(y - 5 + (lay === 2 ? 2 : 0), [[x + 3, 1], [x + 2, 2], [x + 2, 2], [x + 2, 2], [x + 2, 2]], R, 3).dot(INK, x, y - 5, x + 3, y - 5 + (lay === 2 ? 2 : 0)).dot(PAL.pink[3], x + 2, y - 2, x + 2, y - 1); }
    m.on().rows(y, [[x - 1, 5], [x - 1, 6], [x - 1, 7], [x - 1, 7], [x, 5]], R, 3);
    if (!back) m.dot(INK, x + 2, y + 1, x + 2, y + 2).dot(PAL.pink[1], x + 6, y + 2).dot(PAL.mud[4], x + 4, y + 3, x + 5, y + 3, x + 3, y + 3);
  }
  return [m, [6, 2]];
}

function deer(back, pose, f) {
  const R = HIDE.brun, m = new Mat(38, 40, 17, 32), walk = pose === 'ga', eat = pose === 'sta' && f > 1;
  legs(m, [-7, 4], 2, 9, walk ? step4(f) : [0, 0], R, 2, [HIDE.svart, 1], 3);
  m.on().blob([[-8, -15], [-4, -17], [4, -16], [7, -15], [7, -10], [2, -8], [-5, -8], [-9, -10]], R, 3);
  m.on().rows(-15, [[-10, 3], [-10, 3], [-10, 3], [-9, 2]], HIDE.vit, 4);      // the white mirror
  if (!back) m.dot(PAL.cream[1], -3, -9, -2, -9, -1, -9, 0, -9);
  const x = eat ? 11 : 8, y = eat ? -5 + (f === 3 ? 1 : 0) : -26 + (walk && f % 2 ? 1 : 0);
  m.on().blob(eat ? [[4, -16], [8, -15], [13, -6], [10, -4], [5, -11]] : [[4, -14], [6, -20], [8, -24], [11, -22], [9, -15], [7, -12]], R, 3);
  m.on().rows(y - 2, [[x - 3, 2], [x - 3, 3]], R, 2).on().rows(y - 3, [[x + 3, 2], [x + 2, 3], [x + 2, 2]], R, 3);
  if (!eat) m.on().dot(HIDE.svart[2], x, y - 1, x, y - 2, x, y - 3, x - 1, y - 4, x + 2, y - 2, x + 2, y - 3, x + 3, y - 4, x + 2, y - 4);
  m.on().rows(y, [[x - 1, 4], [x - 1, 6], [x - 1, 7], [x, 6], [x + 1, 4]], R, 3);
  if (!back) m.dot(INK, x + 1, y + 1, x + 1, y + 2, x + 5, y + 2, x + 5, y + 3).dot(PAL.white[4], x + 3, y + 4, x + 2, y + 4);
  return [m.shear(slope(back, 0.2)), [9, 4]];
}

function boar(back, pose, f) {
  const R = ['#241c26', '#3a2d33', '#544240', '#705a4e', '#8f7763'], m = new Mat(36, 30, 17, 23), walk = pose === 'ga';
  m.on().line(-10, -10, -12, -7 - (f % 2), R, 2);
  legs(m, [-8, 3], 3, 4, walk ? step4(f) : [0, 0], R, 1, [HIDE.svart, 0], 2);
  m.on().blob([[-10, -8], [-8, -13], [-2, -15], [4, -16], [9, -12], [9, -6], [3, -3], [-6, -3], [-10, -5]], R, 2);
  for (let i = -6; i < 6; i += 2) m.dot(R[3], i, -12 - (i > -3 ? 1 : 0), i + 1, -9).dot(R[4], i + 1, -14 + (i < -3 ? 1 : 0));
  const d = pose === 'sta' && f ? 2 : 0;
  m.on().blob([[6, -13 + d], [10, -13 + d], [14, -8 + d], [16, -5 + d], [15, -3 + d], [11, -3 + d], [6, -5 + d]], R, 2);
  m.on().rows(-16 + d, [[7, 2], [6, 3], [7, 3]], R, 1).on().rows(-15 + d, [[11, 2], [11, 2]], R, 1);
  if (!back) m.on().rows(-6 + d, [[15, 2], [15, 2], [15, 2]], PAL.pink, 1).dot(INK, 11, -9 + d).dot(PAL.cream[2], 13, -4 + d, 13, -5 + d);
  return [m.shear(slope(back, 0.16)), [10, 4]];
}

function stork(back, pose, f) {
  const W = HIDE.vit, K = HIDE.svart, O = PAL.red;
  if (pose === 'flyga') {
    const m = new Mat(48, 40, 23, 24), u = [-7, -2, 4, -2][f];
    m.on().line(-6, 0, -14, 2, O, 3).line(-6, 1, -13, 3, O, 2);
    // far wing, body, near wing
    m.on().blob([[-2, -1], [3, -1], [7, u - 2], [6, u - 5], [0, u - 3]], W, 2).blob([[1, u - 2], [7, u - 2], [6, u - 6], [2, u - 5]], K, 1);
    m.on().blob([[-8, 0], [-3, -2], [4, -2], [8, -2], [7, 1], [0, 3], [-6, 2]], W, 3);
    m.on().line(7, -1, 12, -3, W, 3).line(7, 0, 12, -2, W, 3).on().rows(-5, [[11, 3], [11, 4], [11, 3]], W, 4).on().line(14, -3, 20, -2, O, 3);
    if (!back) m.dot(INK, 13, -4);
    m.on().blob([[-4, -1], [2, -1], [0, u * 0.6], [-4, u - 1], [-9, u - 1], [-8, u * 0.5]], W, 4).blob([[-9, u + 1], [-3, u + 1], [-5, u - 3], [-10, u - 4]], K, 1);
    return [m.shear(slope(back, 0.2)), null];
  }
  const m = new Mat(36, 40, 15, 34), walk = pose === 'ga', w = walk ? step4(f)[0] : 0, clap = pose === 'sta' && (f === 2 || f === 3);
  if (walk) { m.on().line(-1, -9, -1 + w * 2, -1, O, 3).on().line(1, -9, 1 - w * 2, -1, O, 2).dot(O[3], w * 2, 0 - 1, 2 - w * 2, -1); }
  else { m.on().line(0, -9, 0, -1, O, 3).dot(O[3], 1, -1, -1, -1).on().line(2, -9, 4, -6, O, 2).line(4, -6, 1, -5, O, 2); }     // one leg is plenty
  m.on().blob([[-8, -11], [-5, -16], [1, -18], [5, -15], [4, -11], [0, -8], [-5, -8]], W, 3);
  m.on().blob([[-10, -9], [-7, -13], [-1, -13], [1, -11], [-3, -8], [-8, -7]], K, 1);
  if (clap) { m.on().blob([[2, -14], [1, -20], [3, -24], [6, -23], [4, -19], [5, -13]], W, 3).on().rows(-25, [[2, 4], [1, 5], [2, 4]], W, 4).on().line(1, -24, -5 + (f & 1), -29, O, 3).line(1, -23, -6, -27, O, 2); if (!back) m.dot(INK, 3, -24); }
  else { m.on().blob([[2, -14], [3, -19], [3, -24], [6, -24], [6, -19], [5, -13]], W, 3).on().rows(-26, [[3, 4], [3, 5], [3, 4]], W, 4).on().line(8, -24, 13, -22 + (f === 1 ? 1 : 0), O, 3).line(7, -23, 11, -22, O, 2); if (!back) m.dot(INK, 6, -25); }
  return [m, [6, 3]];
}

const bird = (c) => (back, pose, f) => {                                       // small birds: sparrow and swallow
  const m = new Mat(22, 20, 10, 14), [r, i, br, bi] = c === 'svala' ? [['#1b2036', '#29345c', '#3b4f88', '#5b77b5'], 1, PAL.cream, 2] : [PAL.wood, 2, PAL.path, 3];
  if (pose === 'flyga') {
    const u = f ? 3 : -4;
    if (c === 'svala') m.on().dot(r[1], -5, 0, -6, -1, -7, -2, -8, -2, -6, 1, -7, 2, -8, 2); else m.on().rect(-6, 0, 3, 1, r, i);
    m.on().rows(-1, [[-3, 6], [-4, 9], [-3, 6]], r, i).dot(br[bi], 0, 1, 1, 1, 2, 1, -1, 1, 3, 0);
    m.on().blob([[-2, 0], [2, 0], [0, u * 0.7], [-4, u * 1.4], [-3, u * 0.6]], r, i).on().blob([[0, 0], [3, 0], [4, u * 0.8], [2, u * 0.9]], r, i - 1);
    if (c === 'svala') m.dot(PAL.tile[2], 4, 0); else m.dot(PAL.straw[2], 5, 0);
    return [m, null];
  }
  const peck = f === 1, y = peck ? 1 : 0;
  m.on().dot(PAL.wood[1], -1, -1, 1, -1);
  m.on().rows(-3, [[-6, 2], [-6, 2]], r, i - 1).on().rows(-5, [[-2, 4], [-4, 7], [-3, 6], [-2, 4]], r, i).dot(br[bi], 1, -2, 0, -2, 2, -3, 1, -3);
  m.on().rows(-7 + y * 2, [[1 + y, 3], [1 + y, 4], [1 + y, 3]], r, i + 1);
  if (!back) m.dot(INK, 3 + y, -6 + y * 2).dot(PAL.straw[2], 5 + y, -6 + y * 3);
  return [m, [3, 1]];
};

function butterfly(back, pose, f, d) {                                         // dir picks the colour: there is no up or down for a butterfly
  const m = new Mat(12, 12, 6, 8), C = [[PAL.yellow, 3], [PAL.white, 4], [PAL.orange, 2], [PAL.blue, 3]][d];
  if (f % 2 === 0) m.on().rows(-6, [[-4, 3], [-4, 4], [-3, 3], [-3, 2]], ...C).on().rows(-6, [[2, 3], [1, 4], [1, 3], [2, 2]], ...C).dot(C[0][C[1] - 1], -4, -6, 4, -6).dot(INK, 0, -6, 0, -5, 0, -4, 0, -3, -1, -7, 1, -7);
  else m.on().rows(-7, [[-2, 2], [-2, 2], [-1, 1], [-1, 1]], ...C).on().rows(-7, [[1, 2], [1, 2], [1, 1], [1, 1]], ...C).dot(INK, 0, -6, 0, -5, 0, -4, 0, -3);
  return [m, null, `${INK}66`];
}

function frog(back, pose, f) {
  const G = PAL.leaf, m = new Mat(22, 18, 10, 13);
  if (pose === 'hopp') {
    m.on().line(-3, -4, -7, -1 + f, G, 3).line(-3, -5, -7, -2 + f, G, 3).dot(G[4], -8, -1 + f, -9, -1 + f);
    m.on().rows(-8, [[-1, 5], [-3, 8], [-4, 9], [-3, 7]], G, 3).dot(G[5], 2, -5, 3, -5, 1, -5).on().rect(3, -4, 2, 2, G, 2);
    m.on().rect(1, -9, 2, 1, G, 4).rect(4, -9, 1, 1, G, 4); if (!back) m.dot(INK, 2, -9, 4, -9);
    return [m, null];
  }
  const puff = f === 1;
  m.on().rows(-3, [[-5, 3], [-5, 4], [-5, 5]], G, 2).on().rows(-3, [[3, 3], [3, 2], [2, 4]], G, 2);
  m.on().rows(-6, [[-2, 5], [-3, 8], [-4, 9], [-4, 9], [-3, 7]], G, 3);
  m.on().rows(-7, [[-1, 2], [-1, 2]], G, 4).on().rows(-7, [[3, 2], [3, 2]], G, 4);
  if (!back) { m.dot(INK, 0, -7, 4, -7).dot(PAL.yellow[4], -1, -7, 3, -7).dot(G[1], 1, -4, 2, -4, 3, -4, 4, -5); m.dot(G[5], 0, -3, 1, -3, 2, -3, 1, -2, 2, -2); if (puff) m.dot(PAL.cream[3], 1, -3, 2, -3, 3, -3, 3, -2, 2, -2); }
  return [m, [5, 2]];
}

function hedgehog(back, pose, f) {
  const R = ['#33262b', PAL.mud[0], PAL.mud[1], PAL.mud[2], PAL.mud[3]], m = new Mat(22, 16, 10, 11), w = pose === 'ga' ? step4(f)[0] : 0;
  m.on().dot(PAL.mud[1], -3 + w, -1, -2 + w, -1, 2 - w, -1, 3 - w, -1);
  m.on().rows(-4, [[3, 3], [2, 5], [3, 5]], PAL.mud, 4).dot(INK, 7, -2);
  if (!back) m.dot(INK, 4, -3);
  m.on().rows(-8, [[-2, 3], [-4, 7], [-5, 9], [-6, 10], [-6, 10], [-6, 9], [-5, 8]], R, 2).dot(R[4], -3, -7, 0, -7, -5, -5, -2, -5, 1, -5, -4, -3, -1, -3, 2, -6).dot(R[0], -2, -6, 1, -6, -4, -4, 0, -4, 2, -4, -3, -2);
  return [m, [6, 2]];
}

function trout(back, pose, f) {                                                // up, over, down
  const m = new Mat(26, 26, 13, 15), a = [-0.8, 0, 0.8][f] * (back ? 0.8 : 1), c = Math.cos(a), s = Math.sin(a);
  const T = [PAL.water[1], '#3f5f58', '#6c8468', '#a3a878', '#d9cfa0'], p = (x, y) => [x * c - y * s, x * s + y * c], bend = f === 1 ? 1.5 : 0.6;
  m.on().blob([p(-6, bend), p(-10, -2.6 + bend, 1), p(-9, bend + 0.3), p(-10, 3 + bend)].map(([x, y]) => [x, y, 1]), T, 1);
  m.on().blob([p(-7, bend), p(-3, -2.4), p(3, -2.6), p(8, 0.2), p(3, 2.6), p(-3, 2 + bend * 0.4)], T, 2);
  m.paint([p(-6, 1.2 + bend), p(0, 0.9), p(7, 0.9), p(4, 3.4), p(-3, 3.2)], T, 4);
  const q = (x, y) => p(x, y).map(Math.floor);
  m.dot(PAL.red[3], ...q(-3, 0.2), ...q(0.2, 0.2), ...q(3, 0.2)).dot(INK, ...q(5.6, -0.4)).dot(T[1], ...q(0, -3), ...q(-1, -3));
  if (f === 0) m.on().dot(PAL.water[5], -6, 9, -3, 8, -8, 6, 0, 9);
  return [m, null];
}

const glow = (back, pose, f) => {                                              // a glow-worm: one bright pixel and a breath of light
  const m = new Mat(6, 6, 3, 3);
  m.on(); if (f % 2 === 0) m.dot('#f9d55255', -1, 0, 1, 0, 0, -1, 0, 1); m.dot(f % 2 ? PAL.algae[4] : PAL.yellow[4], 0, 0);
  return [m, null, '#00000000'];
};

const DUCK = { body: PAL.stone, bi: 3, head: PAL.green, hi: 2, neck: 3, size: 1, bill: [PAL.yellow[3], PAL.yellow[2]], mask: 1 };
const BEASTS = {
  ko: { frames: { sta: 8, ga: 4 }, speed: 0.4, h: 20, draw: cow(false) },
  ko2: { frames: { sta: 8, ga: 4 }, speed: 0.4, h: 20, draw: cow(true) },
  hona: { frames: { sta: 4, ga: 4 }, speed: 0.9, h: 11, draw: hen('vit') },
  hona2: { frames: { sta: 4, ga: 4 }, speed: 0.9, h: 11, draw: hen('brun') },
  hona3: { frames: { sta: 4, ga: 4 }, speed: 0.9, h: 11, draw: hen('spracklig') },
  tupp: { frames: { sta: 4, ga: 4 }, speed: 0.9, h: 15, draw: hen('brun', true) },
  katt: { frames: { sta: 4, ga: 4, sova: 2 }, speed: 1.1, h: 13, draw: cat },
  hund: { frames: { sta: 2, ga: 4, vifta: 4 }, speed: 2, h: 15, draw: hound },
  and: { frames: { sta: 2, ga: 4, sitta: 1 }, speed: 0.6, h: 10, draw: swimmer(DUCK) },
  and2: { frames: { sta: 2, ga: 4, sitta: 1 }, speed: 0.6, h: 10, draw: swimmer({ ...DUCK, body: PAL.wood, head: PAL.wood, hi: 3, mask: 0, bill: [PAL.orange[2], PAL.orange[1]] }) },
  andunge: { frames: { sta: 2, ga: 4 }, speed: 0.6, h: 7, draw: swimmer({ ...DUCK, body: PAL.yellow, head: PAL.yellow, hi: 3, mask: 0, neck: 2, size: 0.62, bill: [PAL.orange[2], PAL.orange[1]] }) },
  svan: { frames: { sta: 2, ga: 4 }, speed: 0.5, h: 20, draw: swimmer({ body: HIDE.vit, bi: 4, head: HIDE.vit, hi: 4, neck: 9, size: 1.5, bill: [PAL.orange[2], PAL.orange[1]] }) },
  hare: { frames: { sta: 2, ga: 3 }, speed: 2.4, h: 18, draw: hare },
  radjur: { frames: { sta: 4, ga: 4 }, speed: 1, h: 28, draw: deer },
  vildsvin: { frames: { sta: 2, ga: 4 }, speed: 1.7, h: 16, draw: boar },
  stork: { frames: { sta: 4, ga: 4, flyga: 4 }, speed: 0.6, h: 27, draw: stork },
  svala: { frames: { sta: 2, flyga: 2 }, speed: 4, h: 6, draw: bird('svala') },
  fagel: { frames: { sta: 2, flyga: 2 }, speed: 2, h: 6, draw: bird('sparv') },
  fjaril: { frames: { sta: 2, flyga: 2 }, speed: 0.6, h: 6, draw: butterfly, perDir: true },
  groda: { frames: { sta: 2, hopp: 2 }, speed: 1, h: 8, draw: frog },
  igelkott: { frames: { sta: 1, ga: 4 }, speed: 0.4, h: 8, draw: hedgehog },
  oring: { frames: { sta: 3 }, speed: 1, h: 8, draw: trout },
  lysmask: { frames: { sta: 2 }, speed: 0.2, h: 3, draw: glow },
};
const KINDS = { ...FOLK, ...BEASTS };

const memo = new Map();
const EMPTY = { ox: 0, oy: 0, shadow: null };
/**
 * World sprite. dir 0 = down-right, 1 = down-left, 2 = up-left, 3 = up-right. Any frame number works (it wraps),
 * a pose the kind does not have falls back to 'sta'.
 */
export function actor(kind, { dir = 0, frame = 0, pose = 'sta' } = {}) {
  const K = KINDS[kind] || KINDS.spelare, P = K.frames[pose] ? pose : 'sta';
  const f = ((Math.floor(frame) % K.frames[P]) + K.frames[P]) % K.frames[P], d = ((dir % 4) + 4) % 4;
  const key = `${kind}|${P}|${f}|${d}`;
  let s = memo.get(key);
  if (!s) {
    const [m, shadow, line] = K.draw(d >= 2, P, f, d);
    s = m.sprite(!K.perDir && (d === 1 || d === 2), P === 'flyga' ? null : shadow, line);
    memo.set(key, s);
  }
  return s;
}

/** { frames: { pose: count }, speed (tiles per second when walking), h (px, for bubbles and lamps) } */
export function actorInfo(kind) {
  const K = KINDS[kind] || KINDS.spelare;
  return { frames: { ...K.frames }, speed: K.speed, h: K.h };
}
export const ACTORS = Object.keys(KINDS);

/** Everything, portraits first. Names: "garda glad", "ko sta 2 dir0". */
export function catalog() {
  const out = [];
  for (const who of Object.keys(CAST)) for (const m of MOODS) out.push({ name: `${who} ${m}`, sprite: { img: portrait(who, m), ox: 32, oy: 64 } });
  for (const k of ACTORS) for (const [pose, n] of Object.entries(KINDS[k].frames)) for (const dir of [0, 3, 1, 2]) for (let f = 0; f < n; f++) out.push({ name: `figur ${k} ${pose} ${f} dir${dir}`, sprite: actor(k, { dir, pose, frame: f }) });
  return out;
}
