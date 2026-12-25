// Trees, bushes, reeds, flowers, stones and hay: everything that grows or lies
// about on the farm, and scatter(), the composed landscape of Törstarp.
//
//   prop(kind, { v, season, frame, dry }) -> Sprite (cached)
//     frame 0 = still, 1 = leaning a little to the right, 2 = a gust. Loop 0 1 2 1 for a breeze.
//     dry   = drought colours (leaves and grass go straw yellow).
//   scatter()      -> [{ kind, v, x, y, layer }], sorted by x + y, same every time
//   bufferTrees()  -> { tradrida: [...], kantzon: [...] } for the two upgrades
//
// How leaves are made: a crown is an ellipsoid of leaf clumps. Each clump gets its
// tone from where it faces (light from upper left) and is stamped with small leaf
// marks in four layers, dark underside first, so clumps read as volumes and the
// silhouette stays ragged. Nothing here uses Math.random.

import { PAL, pack, mix } from './palette.js';
import { Px, Vox, rng, noise2, vnoise } from './px.js';
import { groundAt, pondBed, riverAt, roadAt, POND, RIVER, SPOTS } from '../data/map.js';

// ---- colours -----------------------------------------------------------------
const P = PAL;
const blend = (a, b, t) => a.map((c, i) => mix(c, b[Math.min(i, b.length - 1)], t));
// six tones each, dark -> light
const RAMPS = {
  ek:    [P.leaf[0], P.leaf[1], mix(P.leaf[2], P.grass[1], 0.5), P.grass[2], mix(P.grass[3], P.grass[4], 0.3), mix(P.grass[4], P.grass[5], 0.5)],
  bok:   [P.leaf[0], P.leaf[1], P.leaf[2], P.leaf[3], P.leaf[4], P.leaf[5]],
  lind:  [P.leaf[0], P.grass[0], P.grass[1], mix(P.grass[2], P.leaf[3], 0.35), mix(P.grass[3], P.grass[4], 0.45), P.grass[5]],
  bjork: [P.leaf[1], P.leaf[2], P.leaf[3], mix(P.leaf[4], P.grass[3], 0.4), mix(P.leaf[4], P.leaf[5], 0.5), P.grass[5]],
  pil:   [P.leaf[0], P.leaf[1], mix(P.leaf[2], P.pine[2], 0.4), mix(P.leaf[3], P.pine[4], 0.45), mix(P.leaf[4], P.limna[5], 0.25), mix(P.leaf[5], P.limna[5], 0.25)],
  apple: [P.leaf[0], P.grass[0], P.leaf[2], mix(P.leaf[3], P.grass[2], 0.4), P.leaf[4], P.leaf[5]],
  busk:  [P.leaf[0], P.leaf[1], P.leaf[2], P.leaf[3], P.leaf[4], P.leaf[5]],
  gran:  [P.pine[0], P.pine[1], P.pine[2], mix(P.pine[2], P.pine[3], 0.6), mix(P.pine[3], P.pine[4], 0.4), mix(P.pine[4], P.leaf[4], 0.4)],
  tall:  [P.pine[0], P.pine[1], P.pine[2], mix(P.pine[3], P.leaf[3], 0.4), mix(P.pine[4], P.leaf[4], 0.4), mix(P.leaf[4], P.leaf[5], 0.4)],
  gras:  [P.grass[0], P.grass[1], P.grass[2], P.grass[3], P.grass[4], P.grass[5]],
  vass:  [P.leaf[1], P.leaf[2], P.leaf[3], P.leaf[4], P.leaf[5], P.grass[5]],
  bark:  [P.ink, P.wood[0], P.wood[1], P.wood[2], P.wood[3], P.wood[4]],
  gra:   [P.ink, P.wood[0], P.mud[1], P.mud[2], P.mud[3], P.mud[4]],              // grey-brown bark
  bokbark: [P.ink, P.stone[0], P.stone[1], P.stone[2], P.stone[3], P.stone[4]],
  never: [P.ink, P.white[0], P.white[1], P.white[3], P.white[4], P.white[5]],     // birch bark
  sno:   [P.white[0], P.white[1], P.white[2], P.white[3], P.white[4], P.white[5]],
  tallbark: [P.ink, P.wood[1], P.wood[2], mix(P.wood[3], P.orange[2], 0.35), P.wood[4], P.wood[5]],
};
const DRY = [P.dry[0], P.dry[0], P.dry[1], P.dry[2], P.dry[3], P.dry[4]];
const packed = new Map();
/** Packed ramp by name; dry leans every tone toward straw. */
function R(name, dry = false, t = 0.42) {
  const id = name + (dry ? t : '');
  if (!packed.has(id)) packed.set(id, (dry ? [RAMPS[name][0], ...blend(RAMPS[name], DRY, t).slice(1)] : RAMPS[name]).map(pack));
  return packed.get(id);
}
const at = (r, i) => r[i < 0 ? 0 : i > r.length - 1 ? r.length - 1 : Math.floor(i)];
const SHADOW = pack('#1a18384d'), SOFT = pack('#1a18382b');          // soft = under flowers and grass
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// ---- brushes -----------------------------------------------------------------
// leaf marks: [dx, dy] pixels
const LEAVES = {
  round: [[[0, 0], [1, 0], [0, 1], [-1, 1]], [[0, 0], [1, 0], [1, 1], [2, 1]], [[0, 0], [-1, 1], [0, 1]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[-1, 0], [0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0], [2, 0], [1, 1]]],
  small: [[[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0], [1, 1]], [[0, 0], [-1, 1]], [[0, 0]]],
  hang:  [[[0, 0], [0, 1]], [[0, 0], [0, 1], [0, 2]], [[0, 0], [1, 1]], [[0, 0], [0, 1], [1, 1]], [[0, 0]]],
  needle: [[[0, 0], [0, -1]], [[0, 0], [1, -1]], [[0, 0], [-1, -1]], [[0, 0], [0, -1], [0, -2]], [[0, 0], [1, -1], [1, -2]], [[0, 0], [-1, -1], [-1, -2]]],
};
function stamp(px, x, y, c, set, rnd) {
  x = Math.round(x); y = Math.round(y);
  const s = set[(rnd() * set.length) | 0];
  for (const [i, j] of s) px.set(x + i, y + j, c);
}
/** Ellipse with a leafy edge. */
function blob(px, cx, cy, rx, ry, c, set, rnd) {
  px.ellipse(cx, cy, Math.max(0.6, rx - 1), Math.max(0.6, ry - 1), c);
  const n = Math.round((rx + ry) * 1.7);
  for (let i = 0; i < n; i++) {
    const a = ((i + rnd() * 0.8) / n) * Math.PI * 2, r = 0.8 + rnd() * 0.24;
    stamp(px, cx + Math.cos(a) * rx * r - 0.5, cy + Math.sin(a) * ry * r - 0.5, c, set, rnd);
  }
}
/**
 * One lit leaf clump. t = base tone (about 1 dark side .. 3 lit side). Leaves are laid like
 * roof scales from the bottom up, each with a sliver of shade, so the texture stays crisp.
 */
function clump(px, x, y, rx, ry, t, r, set, rnd, gap = 2.7) {
  blob(px, x + rx * 0.05, y + ry * 0.12, rx, ry, at(r, Math.max(t - 1.35, 0.4)), set, rnd);
  blob(px, x - rx * 0.04, y - ry * 0.04, rx * 0.93, ry * 0.9, at(r, Math.max(t - 0.7, 1)), set, rnd);
  for (let b = 1; b > -1.05; b -= (gap * 0.8) / ry) {
    const w = Math.sqrt(Math.max(0, 1.08 - b * b));
    for (let a = -w + (rnd() * gap) / rx; a <= w; a += gap / rx) {
      const u = a + ((rnd() - 0.5) * 1.6) / rx, q = b + ((rnd() - 0.5) * 1.6) / ry, d = u * u + q * q;
      const f = t - 0.55 + (-0.62 * u - 0.74 * q + 0.42 * Math.sqrt(Math.max(0, 1 - d))) * 2.5 + (rnd() - 0.5) * 0.55;
      if (f < t - 0.6) continue;
      const lx = x + u * rx - 0.5, ly = y + q * ry - 0.5, s = set[(rnd() * set.length) | 0];
      if (rnd() < 0.4) put(px, lx + 1, ly + 1, at(r, Math.max(f - 1, 0.6)), s, true);
      put(px, lx, ly, at(r, Math.min(f, 5)), s);
    }
  }
}
function put(px, x, y, c, marks, inside) {
  x = Math.round(x); y = Math.round(y);
  for (const [i, j] of marks) if (!inside || px.has(x + i, y + j)) px.set(x + i, y + j, c);
}

/**
 * Limb or trunk: a tapered, curved, barrel-shaded stroke.
 * pts = [[x, y, width], ...] joined by straight segments. bark = streak contrast 0..1.
 */
function limb(px, pts, r, seed = 1, bark = 0.6) {
  let run = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay, aw] = pts[i], [bx, by, bw] = pts[i + 1];
    const vx = bx - ax, vy = by - ay, L = Math.hypot(vx, vy) || 1, m = Math.max(aw, bw) / 2 + 1;
    const nx = vy / L, ny = -vx / L;                                  // points right for an upward limb... flipped below
    const s = nx * -0.8 + ny * -0.6 > 0 ? 1 : -1;                     // side that faces the light
    for (let y = Math.floor(Math.min(ay, by) - m); y <= Math.max(ay, by) + m; y++) for (let x = Math.floor(Math.min(ax, bx) - m); x <= Math.max(ax, bx) + m; x++) {
      const qx = x + 0.5 - ax, qy = y + 0.5 - ay;
      const t = clamp((qx * vx + qy * vy) / (L * L), 0, 1), w = Math.max(0.5, (aw + (bw - aw) * t) / 2);
      const dx = qx - vx * t, dy = qy - vy * t;
      if (dx * dx + dy * dy > w * w) continue;
      const u = clamp((dx * nx + dy * ny) / w, -1, 1) * s;            // 1 = lit edge
      let f = w < 1 ? 2.4 : 2.7 + u * 1.5;
      if (w > 1.6 && bark) {
        const n = noise2(Math.round((u + 1) * w * 0.7), Math.floor((run + t * L) / 5 + noise2(Math.round((u + 1) * w * 0.7), 9, seed)), seed);
        f += n > 0.72 ? bark : n < 0.3 ? -bark * 1.3 : 0;
      }
      px.set(x, y, at(r, clamp(f, 1, 5)));
    }
    run += L;
  }
}

/** Bare branches, recursive. Limbs go to px, thin twigs to tw (drawn behind, without outline, or trees turn to scribble). */
function branches(px, tw, x, y, ang, len, w, depth, r, rnd, spec) {
  const bend = (rnd() - 0.5) * 0.4;
  const mx = x + Math.cos(ang) * len * 0.5, my = y + Math.sin(ang) * len * 0.5;
  const ex = mx + Math.cos(ang + bend) * len * 0.5, ey = my + Math.sin(ang + bend) * len * 0.5;
  if (w > 1.5) limb(px, [[x, y, w], [mx, my, w * 0.86], [ex, ey, w * 0.7]], r, 3, 0);
  else { const c = at(r, depth > 0 ? 1 : 2); tw.line(x, y, mx, my, c); tw.line(mx, my, ex, ey, c); }
  if (depth <= 0) return;
  const n = 2 + (rnd() < 0.4 ? 1 : 0);
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1;
    let a = ang + bend + side * (spec.spread * (0.55 + rnd() * 0.75));
    a += (spec.up || 0) * Math.sin(-Math.PI / 2 - a) * 0.5;
    if (spec.droop && depth < 3) a += Math.cos(a) * spec.droop * 0.45;                      // birch twigs hang
    const k = i < 1 ? 0.95 : 0.4 + rnd() * 0.5;                       // side shoots start lower on the limb
    branches(px, tw, x + (ex - x) * k, y + (ey - y) * k, a, len * (0.62 + rnd() * 0.22), w * 0.6, depth - 1, r, rnd, spec);
  }
}
/** Snow lying on upper edges of whatever is drawn. */
function snowOn(px, amount, seed, thick = 1) {
  const add = [];
  for (let y = 1; y < px.h; y++) for (let x = 0; x < px.w; x++) {
    if (!px.has(x, y) || px.has(x, y - 1)) continue;
    if (noise2(x >> 1, y >> 1, seed) < amount) add.push(x, y);
  }
  const s = R('sno');
  for (let i = 0; i < add.length; i += 2) for (let k = 0; k < thick; k++) px.set(add[i], add[i + 1] - k, s[k === thick - 1 ? 5 : 3]);
}

/** Outline that is soft where the light hits and ink dark below: leaf colours beside leaves, ink beside wood. */
function edge(px, dark, soft) {
  const o = [];
  for (let y = 0; y < px.h; y++) for (let x = 0; x < px.w; x++) {
    if (px.has(x, y)) continue;
    const up = px.has(x, y - 1), left = px.has(x - 1, y), down = px.has(x, y + 1), right = px.has(x + 1, y);
    if (up || left) o.push(x, y, dark); else if (down || right) o.push(x, y, soft);
  }
  for (let i = 0; i < o.length; i += 3) px.set(o[i], o[i + 1], o[i + 2]);
}

/** Ragged contact shadow, shifted to the lower right. */
function shade(rx, ry, seed = 1, dx = 0.18, dy = 0.12, tone = SHADOW) {
  const w = Math.ceil(rx * 2 + 6), h = Math.ceil(ry * 2 + 6), px = new Px(w, h), cx = w / 2, cy = h / 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = (x + 0.5 - cx) / rx, b = (y + 0.5 - cy) / ry, d = a * a + b * b;
    const an = Math.atan2(b, a);
    if (d < 1 - 0.13 * noise2(Math.floor(an * 5), 3, seed) + 0.08 * Math.sin(an * 5 + seed)) px.set(x, y, tone);
  }
  return { img: px.toCanvas(), ox: Math.round(cx - rx * dx), oy: Math.round(cy - ry * dy) };
}

function done(px, ax, ay, sh, dark = pack(P.leaf[0]), soft = pack(P.leaf[1])) {
  edge(px, dark, soft);
  const s = px.sprite(ax, ay);
  s.shadow = sh || null;
  return s;
}

// ---- crowns ------------------------------------------------------------------
const GOLD = Math.PI * (3 - Math.sqrt(5));
/**
 * Leaf clumps on an ellipsoid (cx, cy, RX, RY), back to front.
 * n clumps of radius r (fraction of the crown). lobes pushes some clumps out for an uneven silhouette.
 */
function crown(px, o, r, rnd, frame) {
  const { cx, cy, RX, RY, n, size, set = LEAVES.round, lobes = 0.16, base = 2.45, flat = 0.86, sway = 1, squash = 0 } = o;
  const list = [];
  for (let i = 0; i < n; i++) {
    const z = 1 - ((i + 0.5) / n) * 1.25;                             // 1 front .. -0.25 just behind the rim
    const q = Math.sqrt(Math.max(0, 1 - z * z)), a = i * GOLD + (o.turn || 0);
    const x = Math.cos(a) * q, y = Math.sin(a) * q, k = 0.78 + (rnd() - 0.4) * lobes * 2;
    const s = size * (0.82 + rnd() * 0.36) * (z > 0.6 ? 0.92 : 1);
    list.push({ x: x * k, y: y * k * (1 - squash * Math.max(0, y)), z, s, l: -0.62 * x - 0.68 * y + 0.42 * z, ph: rnd() });
  }
  if (o.extra) list.push(...o.extra.map((e) => ({ z: 0.2, s: size, ph: 0.5, l: -0.62 * e.x - 0.68 * e.y + 0.3, ...e })));
  list.sort((p, q) => (p.z + p.y * 0.55) - (q.z + q.y * 0.55));
  // dark core so no accidental holes show through
  if (!o.airy) px.ellipse(cx, cy, RX * 0.72, RY * 0.72, at(r, 1));
  for (const c of list) {
    const x = cx + c.x * RX + lean(frame, (cy + RY - (cy + c.y * RY)) / (2 * RY), c.ph) * sway;
    const y = cy + c.y * RY;
    clump(px, x, y, c.s * RX, c.s * RX * flat, clamp(base + c.l * 0.95, 1.5, 3.7), r, set, rnd);
  }
}
/** Pixels of sideways lean for a wind frame at height h01, with a little phase so clumps rustle. */
const lean = (frame, h01, ph) => (frame ? Math.round((frame === 1 ? 0.75 : 1.6) * (0.25 + h01) * (0.7 + ph * 0.6)) : 0);

/** Sky holes: ragged little windows in the lower, outer crown where the branches show. */
function holes(px, c, n, rnd) {
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1, a = 0.35 + rnd() * 0.7, d = 0.66 + rnd() * 0.24;
    const x = c.cx + side * Math.cos(a) * c.RX * d, y = c.cy + Math.sin(a) * c.RY * d , w = 1.8 + rnd() * 2.2, h = 1.2 + rnd() * 1.4;
    for (let j = Math.floor(y - h); j <= y + h; j++) for (let q = Math.floor(x - w); q <= x + w; q++) {
      if (((q - x) / w) ** 2 + ((j - y) / h) ** 2 < 0.75 + rnd() * 0.6) px.clear(q, j);
    }
  }
}
/** Lit silhouette edge toward the upper left. */
function rim(px, r, seed, from = 4) {
  const lift = [];
  for (let y = 1; y < px.h; y++) for (let x = 1; x < px.w; x++) {
    if (!px.has(x, y) || px.has(x - 1, y - 1) || px.has(x, y - 1)) continue;
    if (noise2(x >> 1, y >> 1, seed) > 0.45) lift.push(x, y);
  }
  for (let i = 0; i < lift.length; i += 2) {
    const k = r.indexOf(px.get(lift[i], lift[i + 1]));
    if (k >= from - 2 && k >= 0) px.set(lift[i], lift[i + 1], at(r, Math.min(5, k + 1)));
  }
}

// ---- trees -------------------------------------------------------------------
/** Generic broadleaf tree. s = spec, see below. */
function broadleaf(s, { v, winter, frame, dry }) {
  const rnd = rng(`${s.id}${v}`), W = s.W, H = s.H, ax = W >> 1, ay = H - 7;
  const o = s.variant(v, ax, ay, rnd), bark = R(s.bark);
  const wood = new Px(W, H);
  limb(wood, o.trunk, bark, v + 1, s.streak ?? 0.7);
  for (const f of o.roots || []) limb(wood, f, bark, v + 2, 0.4);
  if (s.barkFn) s.barkFn(wood, rnd, bark);
  if (winter) {
    const tw = new Px(W, H);
    for (const [a, l, w, k] of o.limbs) {
      const p = along(o.trunk, k);
      branches(wood, tw, p[0], p[1], a, l * (s.bare || 0.7), w, s.depth ?? 4, bark, rnd, s.fork);
    }
    snowOn(tw, 0.38, v + 5);
    snowOn(wood, 0.75, v + 5);
    edge(wood, pack(P.ink), pack(P.wood[0]));
    tw.blit(wood, 0, 0);
    snowPile(tw, ax, ay, s.foot || 9);
    const sp = tw.sprite(ax, ay);
    sp.shadow = shade(s.foot * 1.7, s.foot * 0.65, v);
    return sp;
  }
  for (const [a, l, w, k] of o.limbs) {
    const p = along(o.trunk, k);
    limb(wood, [[p[0], p[1], w], [p[0] + Math.cos(a) * l * 0.8, p[1] + Math.sin(a) * l * 0.8, w * 0.5]], bark, 4, 0);
  }
  const r = R(s.leaf, dry), fol = new Px(W, H);
  for (const c of o.crowns) crown(fol, c, r, rnd, frame);
  holes(fol, o.crowns[0], s.holes ?? 5, rnd);
  rim(fol, r, v + 7);
  if (s.after) s.after(fol, rnd, { v, frame, r, o });
  edge(fol, r[0], r[1]);
  // crown throws a shadow on the trunk
  const out = new Px(W, H);
  edge(wood, pack(P.ink), pack(P.wood[0]));
  out.blit(wood, 0, 0);
  const low = o.shadeTo;
  out.map((x, y, c) => { const k = bark.indexOf(c); return k > 1 && y < low - ((x + y) & 1) ? bark[Math.max(1, k - 1)] : undefined; });
  out.blit(fol, 0, 0);
  const sp = out.sprite(ax, ay);
  sp.shadow = shade(o.shadow[0], o.shadow[1], v + 1);
  return sp;
}
function along(pts, k) {
  const f = clamp(k, 0, 1) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), t = f - i;
  return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t];
}
/** A low drift around the foot, open at the back so the trunk still stands in it. */
function snowPile(px, ax, ay, w) {
  const s = R('sno');
  px.ellipse(ax + 1, ay + 2, w, w * 0.27, (dx, dy, x, y) => (dy < -0.35 + 0.5 * dx * dx && px.has(x, y) ? px.get(x, y) : s[dx + dy > 0.75 ? 2 : dx + dy > 0.35 ? 3 : dy < -0.1 ? 5 : 4]));
}
const up = -Math.PI / 2;

const EK = {
  id: 'ek', W: 122, H: 100, bark: 'gra', leaf: 'ek', foot: 13, depth: 4, fork: { spread: 0.62, up: 0.25 },
  variant(v, ax, ay) {
    const m = v % 2 ? -1 : 1;
    return {
      trunk: [[ax, ay - 4, 15], [ax + m, ay - 9, 11], [ax + 2 * m, ay - 16, 10], [ax + m, ay - 27, 10]],
      roots: [[[ax - 3, ay - 5, 6], [ax - 9, ay + 1, 3]], [[ax + 3, ay - 5, 6], [ax + 10, ay + 1, 3]], [[ax, ay - 4, 7], [ax + 1, ay + 3, 3]]],
      limbs: [[up - 1.05, 25, 6, 0.86], [up + 1.0, 25, 6, 0.8], [up - 0.35, 25, 6, 1], [up + 0.4, 24, 5.5, 1], [up - 1.5, 18, 4, 0.72], [up + 1.45, 17, 4, 0.92]],
      crowns: v === 2
        ? [{ cx: ax - 1, cy: ay - 46, RX: 36, RY: 27, n: 25, size: 0.28, lobes: 0.24, turn: 2.2, squash: 0.15 }]
        : [{ cx: ax + m, cy: ay - 47, RX: 40, RY: 29, n: 27, size: 0.27, lobes: 0.26, turn: v * 1.7 + 0.5, squash: 0.15 }],
      shadeTo: ay - 12, shadow: [34, 13],
    };
  },
};
const BOK = {
  id: 'bok', W: 96, H: 106, bark: 'bokbark', leaf: 'bok', foot: 9, depth: 3, bare: 0.85, streak: 0.25, fork: { spread: 0.52, up: 0.5 },
  variant(v, ax, ay) {
    const m = v % 2 ? -1 : 1;
    return {
      trunk: [[ax, ay - 2, 9], [ax, ay - 8, 7], [ax + m, ay - 24, 6], [ax + m, ay - 38, 5]],
      roots: [[[ax - 2, ay - 3, 4], [ax - 6, ay + 1, 2]], [[ax + 2, ay - 3, 4], [ax + 6, ay + 1, 2]]],
      limbs: [[up - 0.62, 27, 4, 0.66], [up + 0.6, 27, 4, 0.72], [up - 0.2, 27, 4, 1], [up + 0.25, 24, 3.5, 1], [up - 0.95, 20, 3, 0.55], [up + 0.95, 19, 3, 0.6]],
      crowns: [{ cx: ax, cy: ay - 50 + v * 2, RX: 27 - v, RY: 35 - v * 3, n: 24, size: 0.34, lobes: 0.14, flat: 0.68, turn: v * 2 + 1 }],
      shadeTo: ay - 9, shadow: [24, 9],
    };
  },
};
const LIND = {
  id: 'lind', W: 84, H: 100, bark: 'gra', leaf: 'lind', foot: 9, depth: 3, bare: 0.8, fork: { spread: 0.5, up: 0.5 },
  variant(v, ax, ay) {
    return {
      trunk: [[ax, ay - 2, 10], [ax, ay - 8, 7], [ax, ay - 20, 6], [ax + 1, ay - 36, 5]],
      roots: [[[ax - 2, ay - 3, 4], [ax - 6, ay + 1, 2]], [[ax + 2, ay - 3, 4], [ax + 6, ay + 1, 2]]],
      limbs: [[up - 0.5, 26, 4, 0.6], [up + 0.5, 26, 4, 0.65], [up, 28, 4, 1], [up - 0.85, 19, 3, 0.5], [up + 0.85, 19, 3, 0.55]],
      crowns: [
        { cx: ax, cy: ay - 38, RX: 27, RY: 23, n: 18, size: 0.32, lobes: 0.14, turn: v * 2, flat: 0.8 },
        { cx: ax - 1, cy: ay - 58, RX: 19, RY: 20, n: 13, size: 0.4, lobes: 0.14, turn: v * 3 + 1, flat: 0.8, base: 2.3 },
      ],
      shadeTo: ay - 9, shadow: [24, 9],
    };
  },
};
const BJORK = {
  id: 'bjork', W: 70, H: 96, bark: 'never', leaf: 'bjork', holes: 9, foot: 7, depth: 3, bare: 0.82, streak: 0.2, fork: { spread: 0.48, up: 0.1, droop: 1.1 },
  variant(v, ax, ay) {
    const m = v % 2 ? -1 : 1;
    return {
      trunk: [[ax, ay, 6], [ax + m, ay - 14, 4.4], [ax + 3 * m, ay - 34, 3.6], [ax + 2 * m, ay - 56, 2.4]],
      limbs: [[up - 0.55, 20, 2.2, 0.55], [up + 0.55, 20, 2.2, 0.62], [up - 0.4, 17, 2, 0.8], [up + 0.45, 17, 2, 0.88], [up, 17, 2, 1]],
      crowns: [
        { cx: ax + 2 * m, cy: ay - 38, RX: 18, RY: 17, n: 15, size: 0.34, lobes: 0.34, set: LEAVES.hang, turn: v * 2, flat: 1, airy: true },
        { cx: ax + 2 * m, cy: ay - 57, RX: 13, RY: 17, n: 11, size: 0.42, lobes: 0.24, set: LEAVES.hang, turn: v * 1.3 + 2, flat: 1, airy: true, base: 2.4, sway: 1.3 },
      ],
      shadeTo: ay - 20, shadow: [15, 6],
    };
  },
  barkFn(px, rnd, r) {                                                // black lens marks
    for (let y = 4; y < px.h - 4; y += 2 + ((rnd() * 4) | 0)) {
      let x0 = -1, x1 = -1;
      for (let x = 0; x < px.w; x++) if (px.has(x, y)) { if (x0 < 0) x0 = x; x1 = x; }
      if (x0 < 0) continue;
      const w = x1 - x0 + 1, a = rnd() < 0.5 ? x0 : x0 + Math.floor(w / 2);
      for (let i = 0; i < Math.max(1, Math.round(w * (0.3 + rnd() * 0.3))); i++) px.set(a + i, y, r[1]);
    }
    for (let y = px.h - 11; y < px.h - 3; y++) for (let x = 0; x < px.w; x++) if (px.has(x, y) && noise2(x, y >> 1, 4) > 0.5) px.set(x, y, pack(P.stone[0]));
  },
  // hanging twigs under the crown
  after(px, rnd, { r, frame }) {
    const low = [];
    for (let x = 0; x < px.w; x++) for (let y = px.h - 1; y > 0; y--) if (px.has(x, y)) { low.push([x, y]); break; }
    for (const [x, y] of low) if (rnd() < 0.4) {
      const n = 2 + rnd() * 5;
      for (let j = 0; j < n; j++) if (j % 3 !== 2) px.set(x + (frame === 2 && j > 2 ? 1 : 0), y + j, at(r, 2 + (rnd() < 0.4 ? 1 : 0)));
    }
  },
};
const APPLE = {
  id: 'appletrad', holes: 3, W: 68, H: 60, bark: 'gra', leaf: 'apple', foot: 8, depth: 3, fork: { spread: 0.6, up: 0.2 },
  variant(v, ax, ay) {
    const m = v % 2 ? -1 : 1;
    return {
      trunk: [[ax, ay - 1.5, 8], [ax - m, ay - 6, 6], [ax + m, ay - 13, 5.5], [ax + 2 * m, ay - 17, 5]],
      roots: [[[ax - 1, ay - 2, 3], [ax - 5, ay + 1, 2]], [[ax + 1, ay - 2, 3], [ax + 5, ay + 1, 2]]],
      limbs: [[up - 0.95, 15, 3.4, 0.85], [up + 0.9, 15, 3.4, 0.9], [up - 0.1, 15, 3.2, 1], [up - 1.35, 10, 2.5, 0.8], [up + 1.4, 10, 2.5, 0.8]],
      crowns: [{ cx: ax + m, cy: ay - 28, RX: 21, RY: 16.5, n: 17, size: 0.36, lobes: 0.15, turn: v * 1.9, flat: 0.82, squash: 0.1 }],
      shadeTo: ay - 6, shadow: [19, 8],
    };
  },
  after(px, rnd, { frame, o }) {                                      // apples: a 3 px ball with a glint
    const c = o.crowns[0], rd = P.red.map(pack);
    for (let i = 0; i < 26; i++) {
      const a = i * GOLD + o.crowns[0].turn, d = Math.sqrt((i + 1) / 26) * 0.92;
      const x = Math.round(c.cx + Math.cos(a) * d * c.RX + (frame ? 0 : 0)), y = Math.round(c.cy + 3 + Math.sin(a) * d * c.RY * 0.9);
      if (rnd() < 0.42 || !px.has(x - 1, y - 1) || !px.has(x + 2, y + 2)) continue;
      px.set(x, y, rd[4]); px.set(x + 1, y, rd[3]); px.set(x, y + 1, rd[3]); px.set(x + 1, y + 1, rd[2]);
      px.set(x + 2, y + 1, rd[1]); px.set(x + 1, y + 2, rd[1]); px.set(x, y + 2, rd[1]); px.set(x + 2, y, rd[2]);
    }
  },
};

/** Pollarded willow: a fat gnarled trunk with a fist on top and a ball of shoots. */
function pil({ v, winter, frame, dry }) {
  const W = 80, H = 90, ax = 39, ay = 81, rnd = rng(`pil${v}`), bark = R('gra');
  const m = v === 1 ? -1 : 1, hx = ax + (v === 1 ? -3 : v === 2 ? 2 : 1), hy = ay - (v === 2 ? 28 : 25);
  const wood = new Px(W, H);
  limb(wood, [[ax - 4, ay - 5, 8], [ax - 11, ay + 1, 3]], bark, 3, 0.5);
  limb(wood, [[ax + 4, ay - 5, 8], [ax + 11, ay + 1, 4]], bark, 4, 0.5);
  limb(wood, [[ax, ay - 5, 16], [ax + m, ay - 9, 13.5], [hx - m * 2, ay - 16, 13], [hx, hy + 3, 15]], bark, v + 1, 1);
  limb(wood, [[ax - 1, ay - 4, 6], [ax, ay + 3, 3]], bark, 5, 0.5);
  // the fist: knobs where shoots have been cut for a hundred years
  for (const [dx, dy, r] of [[-8, 1, 4.8], [8, 1, 4.6], [-3, -2, 5], [4, -2, 5], [0, 2, 6]]) {
    wood.ellipse(hx + dx, hy + dy, r, r * 0.85, (a, b, x, y) => at(bark, clamp(2.8 - (a + b) * 1.3 + (noise2(x, y, v) > 0.75 ? 1 : 0), 1, 5)));
  }
  // cracks twisting down the trunk
  for (let i = 0; i < 4; i++) {
    let x = hx - 5 + i * 3.4, y = hy + 6;
    while (y < ay - 2) { if (rnd() < 0.86 && wood.has(x, y)) wood.set(x, y, bark[1]); y++; if (rnd() < 0.3) x += rnd() < 0.5 - m * 0.15 ? 1 : -1; }
  }
  if (v === 1) { wood.ellipse(ax - 1, ay - 12, 3, 4.6, bark[5]); wood.ellipse(ax - 0.4, ay - 11.6, 2.4, 4, pack(P.ink)); wood.ellipse(ax + 0.6, ay - 10.6, 1.2, 2.4, bark[1]); }   // hollow
  if (v === 2) { wood.ellipse(ax + 2, ay - 15, 2.2, 2.6, bark[4]); wood.ellipse(ax + 2.5, ay - 14.6, 1.4, 1.8, bark[0]); }
  if (!winter) {                                                       // moss, thick at the foot and up one side
    const moss = [P.grass[0], P.grass[1], P.grass[2]].map(pack);
    wood.map((x, y) => {
      const n = vnoise(x, y, 4, v + 3), k = n * 9 + (x > ax ? 1.5 : -1) - (ay - y) - 2;
      return k > 1.5 ? moss[x > ax + 5 ? 0 : k < 3 && x < ax + 2 ? 2 : 1] : undefined;
    });
  }
  edge(wood, pack(P.ink), pack(P.wood[0]));

  // shoots leave the fist in every direction and arch up and out to the surface of a ball
  const RX = v === 2 ? 24 : 27, RY = v === 2 ? 27 : 23, by = hy - (v === 2 ? 19 : 15);
  const shoot = (s) => ({
    b: [hx + s.x * 9, hy + s.z * 1.5 - 1], q: [hx + s.x * RX * 0.62, by + s.y * RY * 0.35 - 3],
    e: [hx + s.x * RX * s.L, by + s.y * RY * s.L + Math.abs(s.x) * 3],
  });
  const bez = (c, t) => [0, 1].map((i) => c.b[i] * (1 - t) ** 2 + 2 * c.q[i] * t * (1 - t) + c.e[i] * t * t);
  const list = [], N = winter ? 120 : 78;
  for (let i = 0; i < N; i++) {
    const z = 1 - ((i + 0.5) / N) * 1.4, q = Math.sqrt(Math.max(0, 1 - z * z)), a = i * GOLD + v, x = Math.cos(a) * q, y = Math.sin(a) * q;
    if (y < 0.72) list.push({ x, y, z, L: 0.88 + rnd() * 0.24, ph: rnd(), w: 2 + rnd() * 0.9 });
  }
  list.sort((a, b) => (a.z + a.y * 0.45) - (b.z + b.y * 0.45));
  const fol = new Px(W, H);
  if (winter) {
    const tw = [P.wood[1], P.wood[2], P.wood[3], P.wood[4]].map(pack), sn = R('sno');
    for (const s of list) {
      const c = shoot(s), k = clamp(Math.round(1.3 - s.x * 1.1 + s.z * 0.5 + (rnd() - 0.5) * 0.8), 0, 3);
      let p = c.b;
      for (let i = 1; i <= 6; i++) { const n = bez(c, i / 6); fol.line(p[0], p[1], n[0], n[1], tw[i < 3 ? Math.max(0, k - 1) : k]); p = n; }
      if (rnd() < 0.35) fol.set(p[0], p[1] - 1, sn[5]);
    }
    fol.blit(wood, 0, 0);
    for (let x = hx - 12; x <= hx + 12; x++) {                         // snow cap on the fist
      let y = 0; while (y < H && !wood.has(x, y)) y++;
      if (y > hy + 6) continue;
      for (let k = 0; k < 3 + (noise2(x, 0, v) > 0.5 ? 1 : 0); k++) fol.set(x, y + k, sn[k === 0 ? 5 : x > hx + 4 ? 2 : 4]);
    }
    snowPile(fol, ax, ay, 14);
    const s = fol.sprite(ax, ay);
    s.shadow = shade(19, 7, v);
    return s;
  }
  const r = R('pil', dry);
  fol.ellipse(hx, by + 1, RX * 0.74, RY * 0.72, r[1]);
  for (const s of list) {                                              // one shoot = a feather of narrow leaves
    const c = shoot(s), sw = lean(frame, 0.5 - s.y * 0.5, s.ph), light = 2.35 + (-0.6 * s.x - 0.66 * s.y + 0.4 * s.z) * 1.3 + (s.ph - 0.5) * 0.9;
    const len = Math.hypot(c.e[0] - c.b[0], c.e[1] - c.b[1]), n = Math.max(6, Math.round(len * 1.1));
    let p = bez(c, 0.12);
    for (let i = 1; i <= n; i++) {
      const t = 0.12 + (i / n) * 0.88, o = bez(c, t), x = o[0] + sw * t * t, y = o[1];
      const dx = x - p[0], dy = y - p[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
      const w = s.w * Math.sin(Math.min(1, t * 1.02) ** 1.5 * Math.PI) ** 0.7 + 0.35;
      for (let q = -w; q <= w; q += 0.5) {
        const lit = (nx * q * -0.6 + ny * q * -0.8) / w;                // side of the feather toward the light
        fol.set(x + nx * q, y + ny * q, at(r, clamp(light + lit * 1.5 + (t - 0.76) * 2.6, 0.6, 5)));
      }
      if (i % 3 === 0 && t > 0.35) for (const q of [-1, 1]) fol.set(x + nx * q * (w + 0.9) + dx / l, y + ny * q * (w + 0.9) + dy / l, at(r, clamp(light + (q * (nx * -0.6 + ny * -0.8)) * 0.8 + (t - 0.6), 0.6, 5)));
      p = [x, y];
    }
  }
  edge(fol, r[0], r[1]);
  wood.map((x, y, c) => { const k = bark.indexOf(c); return k > 1 && y < hy + 5 - ((x + y) & 1) ? bark[k - 1] : undefined; });
  wood.blit(fol, 0, 0);
  const s = wood.sprite(ax, ay);
  s.shadow = shade(24, 9, v);
  return s;
}

/** Spruce: tiers of drooping boughs. */
function gran({ v, winter, frame, dry }) {
  const H = [86, 76, 64][v % 3], W = [54, 50, 44][v % 3], ax = W >> 1, ay = H - 8, rnd = rng(`gran${v}`);
  const px = new Px(W, H), r = R('gran', dry, 0.2), sn = R('sno');
  limb(px, [[ax, ay, 6], [ax, ay - 12, 4]], R('bark'), v, 0.5);
  const top = 7, bot = ay - 6, tiers = [9, 8, 7][v % 3], hw = W / 2 - 6;
  for (let i = tiers - 1; i >= 0; i--) {
    const f = (i + 1) / tiers, y0 = top + (bot - top) * (i / tiers) * 0.94, y1 = top + (bot - top) * f, w = 3 + hw * Math.pow(f, 0.86);
    const sw = lean(frame, 1 - f, rnd());
    const n = Math.round(w * 1.7);
    for (const pass of [0, 1, 2]) for (let k = 0; k < n; k++) {
      const u = ((k + rnd() * 0.8) / n) * 2 - 1;                       // -1 left .. 1 right
      const reach = Math.sqrt(1 - u * u * 0.55), x0 = ax + u * w * 0.12 + sw, yEnd = y1 + reach * 3.2 - 2 - Math.abs(u) * 1.5 + rnd() * 2.4;
      const x1 = ax + u * w + sw, l = pass === 0 ? 1 : pass === 1 ? 0.86 : 0.62;
      const tone = pass === 0 ? (u < 0.2 ? 1 : 0) : 2.7 - u * 1.4 + (pass === 2 ? 1.2 : 0) + (rnd() - 0.5) * 0.6;
      if (pass === 2 && (rnd() < 0.45 || u > 0.55)) continue;
      const steps = Math.ceil(Math.hypot(x1 - x0, yEnd - y0));
      for (let s = pass === 2 ? steps * 0.34 : 0; s < steps * l; s++) {
        const t = s / steps;                                          // boughs sag, then lift at the tip
        const x = x0 + (x1 - x0) * t, y = y0 + (yEnd - y0) * (t * 1.25 - t * t * 0.25);
        px.set(x, y + (pass === 0 ? 1 : 0), at(r, tone));
      }
      if (winter && pass === 2 && rnd() < 0.95) {
        for (let s = steps * 0.35; s < steps * 0.8; s++) { const t = s / steps; const x = x0 + (x1 - x0) * t, y = y0 + (yEnd - y0) * (t * 1.25 - t * t * 0.25); px.set(x, y, sn[u < 0.1 ? 5 : 3]); px.set(x, y - 1, sn[u < 0.1 ? 5 : 4]); }
      }
    }
  }
  px.line(ax + lean(frame, 1, 0.5), top - 2, ax + lean(frame, 1, 0.5), top + 4, winter ? sn[5] : r[4]);
  if (winter) snowPile(px, ax, ay, W * 0.26);
  return done(px, ax, ay, shade(W * 0.38, W * 0.15, v), r[0], r[1]);
}

/** Scots pine: tall bare orange trunk, flat clouds of needles on top. */
function tall({ v, winter, frame, dry }) {
  const W = 74, H = [101, 93, 85][v % 3], ax = 36, ay = H - 8, rnd = rng(`tall${v}`), m = v % 2 ? -1 : 1;
  const bark = R('tallbark'), wood = new Px(W, H), top = 19;
  const pts = [[ax, ay, 7], [ax + m, ay - 14, 5.5], [ax + 3 * m, ay - 38, 4.5], [ax + m, top + 10, 3]];
  limb(wood, pts, bark, v + 1, 0.9);
  wood.map((x, y, c) => { const k = bark.indexOf(c); return y > ay - 26 && k > 1 ? R('gra')[k - (noise2(x >> 1, y >> 2, 3) > 0.6 ? 1 : 0)] : undefined; });  // grey plates below, orange above
  const r = R('tall', dry, 0.2), fol = new Px(W, H);
  const pads = [[-13 * m, 39, 11, 0.5], [12 * m, 33, 12, 0.62], [-11 * m, 25, 13, 0.75], [9 * m, 18, 12, 0.86], [-2 * m, 13, 12, 0.98]];   // dx, y, radius, height 0..1
  for (const [dx, y] of pads) { const p = pts[2]; limb(wood, [[ax + 2 * m, clamp(y + 13, top + 8, p[1] + 8), 2.4], [ax + dx * 0.8, y + 5, 1.4]], bark, 2, 0); }
  for (const [dx, y, w, h] of pads) {
    const sw = lean(frame, h, 0.5);
    for (const [ox, oy, k] of [[-0.55, 0.1, 0.6], [0.55, 0.12, 0.6], [0, -0.1, 0.8]]) {
      const x = ax + dx + ox * w + sw, yy = y + oy * w * 0.6;
      clump(fol, x, yy, w * k, w * k * 0.52, 2.5 - ox * 0.7 + h * 0.4 - (dx > 4 ? 0.4 : 0), r, LEAVES.needle, rnd, 2.2);
    }
  }
  if (winter) { snowOn(fol, 0.8, v + 3, 2); snowPile(wood, ax, ay + 1, 9); }
  edge(fol, r[0], r[1]);
  edge(wood, pack(P.ink), pack(P.wood[0]));
  wood.blit(fol, 0, 0);
  const s = wood.sprite(ax, ay);
  s.shadow = shade(18, 7, v);
  return s;
}

// ---- bushes ------------------------------------------------------------------
function bush(kind, { v, winter, frame, dry }) {
  const big = kind === 'syren' ? 1.15 : kind === 'hagtorn' ? 1.05 : 0.82, k = big * [1, 0.86, 1.1][v % 3];
  const W = 68, H = 58, ax = 34, ay = 46, rnd = rng(`${kind}${v}`), bark = R('bark');
  const wood = new Px(W, H), twigs = new Px(W, H), RX = 17 * k, RY = 13 * k;
  for (let i = 0; i < 5; i++) {
    const a = up + (i - 2) * 0.42;
    if (winter) branches(wood, twigs, ax + (i - 2) * 1.5, ay, a, 9 * k, 2, 3, bark, rnd, { spread: 0.5, up: 0.2 });
    else limb(wood, [[ax + (i - 2) * 1.5, ay, 2.4], [ax + (i - 2) * 4, ay - 9, 1.6]], bark, i, 0);
  }
  if (winter) { snowOn(twigs, 0.5, v); snowOn(wood, 0.6, v); edge(wood, pack(P.ink), pack(P.wood[0])); twigs.blit(wood, 0, 0); snowPile(twigs, ax, ay, 11 * k); const s = twigs.sprite(ax, ay); s.shadow = shade(13 * k, 5 * k, v); return s; }
  const r = R('busk', dry), fol = new Px(W, H), o = { cx: ax, cy: ay - RY * 0.95 - 1, RX, RY, n: 13, size: 0.38, lobes: 0.24, turn: v * 2 + (kind === 'syren' ? 1 : 0), flat: 0.82 };
  crown(fol, o, r, rnd, frame);
  rim(fol, r, v);
  const bloom = (n, fn) => {                                          // evenly over the crown, fewer low down
    for (let i = 0; i < n; i++) {
      const a = i * GOLD + v, d = Math.sqrt((i + 0.5) / n) * 1.02, x = Math.round(o.cx + Math.cos(a) * d * RX + (rnd() - 0.5) * 3), y = Math.round(o.cy - 1 + Math.sin(a) * d * RY + (rnd() - 0.5) * 2);
      if (fol.has(x, y) && fol.has(x + 1, y + 1) && rnd() > Math.sin(a) * d * 0.5) fn(x, y, -Math.cos(a) * d - Math.sin(a) * d);
    }
  };
  if (kind === 'syren') {
    const p = (v % 3 === 1 ? [P.purple[2], P.purple[3], P.purple[4], P.white[4]] : [P.purple[1], P.purple[2], P.purple[3], P.purple[4]]).map(pack);
    bloom(26, (x, y, l) => {                                             // a cone of tiny florets
      const s = l > 0.1 ? 1 : 0;
      fol.text(x - 2, y - 4, ['..b..', '.cb..', '.cba.', 'cbba.', '.ba..'], { a: p[0], b: p[1 + s], c: p[2 + s] });
    });
  } else if (kind === 'hagtorn') {
    const p = [P.white[2], P.white[4], P.white[5], P.pink[4]].map(pack);
    bloom(64, (x, y, l) => { fol.set(x, y, p[l > -0.2 ? 2 : 1]); fol.set(x + 1, y, p[1]); fol.set(x, y + 1, p[l > 0.1 ? 1 : 0]); if (rnd() < 0.5) fol.set(x - 1, y, p[3]); if (rnd() < 0.4) fol.set(x + 1, y + 1, p[0]); });
  }
  edge(fol, r[0], r[1]);
  wood.blit(fol, 0, 0);
  const s = wood.sprite(ax, ay);
  s.shadow = shade(RX * 0.98, RY * 0.5, v);
  return s;
}

// ---- reeds, grass, flowers -----------------------------------------------------
/** A tuft of bending blades. */
function blades(px, ax, ay, n, h, w, r, rnd, frame, { curve = 0.4, tone = 2.4, spread = 0.7, thick = 0 } = {}) {
  const list = [];
  for (let i = 0; i < n; i++) list.push({ u: ((i + 0.5) / n) * 2 - 1 + (rnd() - 0.5) * 0.3, h: h * (0.62 + rnd() * 0.4), ph: rnd(), d: rnd() });
  list.sort((a, b) => a.d - b.d);
  const tips = [];
  for (const b of list) {
    const H = b.h * (1 - Math.abs(b.u) * 0.3), x0 = ax + b.u * w * 0.45, sw = lean(frame, 0.9, b.ph) * (h > 20 ? 1.4 : 1);
    let lx = 0, ly = 0;
    for (let j = 0; j <= H; j++) {
      const t = j / H, x = x0 + b.u * w * spread * t + b.u * curve * t * t * w * 0.6 + sw * t * t, y = ay - j + Math.abs(b.u) * -1 + b.d * 2;
      const c = at(r, tone - b.u * 0.7 + (t - 0.55) * 2.6 + (b.d - 0.5));
      if (j && Math.abs(Math.round(x) - lx) > 1) px.line(lx, ly, x, y, c); else px.set(Math.round(x), Math.round(y), c);
      if (thick && t < 0.55) px.set(Math.round(x) + 1, Math.round(y), at(r, tone - 1));
      lx = Math.round(x); ly = Math.round(y);
    }
    tips.push([lx, ly, b.d]);
  }
  return tips;
}
function reeds(cat, { v, winter, frame, dry }) {
  const W = 38, H = 48, ax = 18, ay = 41, rnd = rng(`vass${cat}${v}`), px = new Px(W, H);
  const r = winter ? [P.wood[0], P.thatch[0], P.thatch[1], P.thatch[2], P.thatch[3], P.thatch[4]].map(pack) : R('vass', dry, 0.5);
  const h = [30, 25, 20][v % 3] * (cat ? 0.92 : 1), tips = blades(px, ax, ay, [17, 14, 10][v % 3], h, [17, 14, 10][v % 3], r, rnd, frame, { curve: 0.25, spread: 0.35, tone: 2.8 });
  if (cat) {
    const b = [P.wood[0], P.wood[1], P.wood[2], P.wood[3]].map(pack), n = [4, 3, 2][v % 3];
    tips.sort((p, q) => p[1] - q[1]);
    for (const [x, y] of pickApart(tips, n, 4)) {
      px.line(x, y - 4, x, y + 6, at(r, 3));
      px.rect(x, y - 2, 3, 7, (i, j) => (j === 0 || j === 6 ? (i === 1 ? b[1] : null) : b[i === 0 ? 3 : i === 1 ? 2 : 1]));
      px.set(x + 1, y - 3, at(r, 4)); px.set(x + 1, y - 4, at(r, 4)); px.clear(x, y - 4); px.clear(x, y - 3);
    }
  } else {
    const p = [P.wood[2], P.thatch[2], P.thatch[3], P.thatch[4]].map(pack);   // brown plumes
    tips.sort((a, b) => a[1] - b[1]);
    for (const [x, y] of pickApart(tips, [7, 5, 4][v % 3], 2)) {
      for (let j = 0; j < 6; j++) { px.set(x + (j > 3 ? 0 : 0), y - 1 + j, p[j < 2 ? 3 : 2]); if (j > 0 && j < 5) px.set(x + 1, y - 1 + j, p[j < 3 ? 2 : 1]); if (j > 2) px.set(x - 1, y - 1 + j, p[1]); }
    }
  }
  if (winter) snowOn(px, 0.25, v);
  return done(px, ax, ay, shade(11, 4, v), pack(winter ? P.wood[0] : P.leaf[0]), pack(winter ? P.wood[1] : P.leaf[1]));
}
function pickApart(tips, n, d) {
  const out = [];
  for (const t of tips) { if (out.every((o) => Math.abs(o[0] - t[0]) >= d)) out.push(t); if (out.length === n) break; }
  return out;
}

// flower heads as tiny pixel stamps
const HEADS = {
  naskros:   { h: 5, n: [7, 5, 3], w: 9, rows: ['.a.', 'abc', '.c.'], pal: { a: P.yellow[4], b: P.yellow[3], c: P.yellow[2] } },
  vallmo:    { h: 11, n: [6, 4, 3], w: 10, rows: ['.aab.', 'abbbc', 'bbkcc', '.ccd.'], pal: { a: P.red[4], b: P.red[3], c: P.red[2], d: P.red[1], k: P.ink } },
  prastkrage: { h: 10, n: [6, 4, 3], w: 10, rows: ['.aaa.', 'aayab', 'aayyb', '.bbb.'], pal: { a: P.white[5], b: P.white[2], y: P.yellow[2] } },
  blaklint:  { h: 11, n: [7, 5, 3], w: 10, rows: ['a.a.b', '.aab.', 'abkbc', '.cbc.'], pal: { a: P.blue[4], b: P.blue[3], c: P.blue[2], k: P.purple[1] } },
  hundkex:   { h: 16, n: [6, 4, 3], w: 11, rows: ['..aaa..', 'aabaaab', '.b.aab.', '...b...'], pal: { a: P.white[5], b: P.white[2] } },
};
function flowers(kind, { v, winter, frame, dry }) {
  if (winter) return stalks(v);
  const f = HEADS[kind], W = 36, H = 30, ax = 17, ay = 24, rnd = rng(`${kind}${v}`), px = new Px(W, H), r = R('gras', dry, 0.6);
  const n = f.n[v % 3], w = f.w * (0.45 + n * 0.09);
  if (kind === 'naskros') for (let i = 0; i < 4 + n; i++) {            // flat rosettes
    const x = ax + (rnd() - 0.5) * w * 1.7, y = ay + (rnd() - 0.5) * 4, d = rnd() < 0.5 ? -1 : 1;
    px.line(x, y, x + d * 3, y - 1, at(r, 1)); px.line(x, y - 1, x + d * 2, y - 2, at(r, 4));
  } else for (let i = 0; i < n * 4; i++) {                             // loose leaves between the stems
    const x = ax + (rnd() + rnd() - 1) * w * 1.15, y = ay + (rnd() - 0.5) * 4, h = 2 + rnd() * f.h * 0.42, d = (x - ax) / w;
    px.line(x, y, x + d * 2 + lean(frame, 0.3, rnd()), y - h, at(r, 1.2 + rnd() * 1.4)); if (rnd() < 0.6) px.set(x + d * 2, y - h, at(r, 4));
  }
  const heads = [];
  for (let i = 0; i < n; i++) {                                        // sunflower-seed spacing keeps heads apart
    const a = i * GOLD + v * 2, d = Math.sqrt((i + 0.4) / n);
    heads.push({ x: ax + Math.cos(a) * d * w, y: ay - f.h * 0.86 + Math.sin(a) * d * (f.h * 0.28 + 1.5), ph: rnd() });
  }
  heads.sort((a, b) => a.y - b.y);
  const leg = Object.fromEntries(Object.entries(f.pal).map(([k, c]) => [k, dry ? mix(c, P.dry[2], 0.3) : c]));
  const cx = f.rows[0].length >> 1, cy = f.rows.length >> 1;
  for (const q of heads) {
    const x = Math.round(q.x + lean(frame, 0.7, q.ph)), y = Math.round(q.y);
    px.line(x, y + 1, Math.round(q.x * 0.85 + ax * 0.15), ay + (q.ph - 0.5) * 3, at(r, 1.4));
    if (kind === 'naskros' && q.ph > 0.72) px.text(x - 1, y - 1, ['.a.', 'aba', '.b.'], { a: P.white[5], b: P.white[3] });   // gone to seed
    else px.text(x - cx, y - cy, f.rows, leg);
  }
  const s = px.sprite(ax, ay);
  s.shadow = shade(w * 0.95, 3.2, v, 0.08, 0.05, SOFT);
  return s;
}
/** What is left of a flower in winter: a few straws with seed heads, some buried altogether. */
function stalks(v) {
  const W = 22, H = 18, ax = 10, ay = 14, rnd = rng(`stjalk${v}`), px = new Px(W, H), c = [P.wood[2], P.thatch[1], P.thatch[2], P.thatch[3]].map(pack), sn = R('sno');
  if (v % 3 !== 2) for (let i = 0; i < 6 - (v % 3) * 2; i++) {
    const x = ax + (rnd() - 0.5) * 13, y = ay + (rnd() - 0.5) * 3, h = 4 + rnd() * 6, d = (rnd() - 0.5) * 4;
    px.line(x, y, x + d, y - h, c[1 + ((rnd() * 2) | 0)]);
    if (h > 6) { px.set(x + d, y - h - 1, c[0]); px.set(x + d + 1, y - h - 1, c[0]); px.set(x + d, y - h - 2, sn[5]); }
    px.set(x - 1, y + 1, sn[4]); px.set(x, y + 1, sn[3]); px.set(x + 1, y + 1, sn[2]);
  }
  const s = px.sprite(ax, ay);
  s.shadow = null;
  return s;
}
function lupin({ v, winter, frame, dry }) {
  if (winter) return stalks(v);
  const W = 40, H = 37, ax = 19, ay = 30, rnd = rng(`lupin${v}`), px = new Px(W, H), r = R('gras', dry, 0.6);
  blades(px, ax, ay, 15, 9, 13, r, rnd, frame, { spread: 0.5, curve: 0.5, tone: 2 });
  const n = [6, 4, 5][v % 3];
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) / n) * 2 - 1, x = Math.round(ax + u * 9 + (rnd() - 0.5) * 2 + lean(frame, 0.8, rnd())), h = 9 + Math.round(rnd() * 3), y = Math.round(ay - 9 - h + Math.abs(u) * 3 + rnd() * 4);
    const c = ((i + v) % 3 === 0 ? P.pink : P.purple).map(pack), k = (i + v) % 3 === 0 ? 1 : 1;
    px.line(x, y + h, ax + u * 7, ay - 2, at(r, 2));
    for (let j = 0; j < h; j++) {
      const w = j < 2 ? 0 : 1;
      for (let q = -w; q <= w; q++) if (w === 0 || (j + q) % 3 || q === 0) px.set(x + q, y + j, c[clamp(k + 2 - q - (j > h * 0.7 ? 1 : 0) + (j % 2 ? 0 : -1), 0, 4)]);
    }
  }
  return done(px, ax, ay, shade(10, 4, v), r[0], r[1]);
}
function tuft({ v, winter, frame, dry }) {
  const W = 30, H = 27, ax = 14, ay = 21, rnd = rng(`gras${v}`), px = new Px(W, H);
  const r = winter ? [P.dry[0], P.dry[0], P.dry[1], P.dry[2], P.dry[3], P.dry[4]].map(pack) : R('gras', dry, 0.85);
  const tips = blades(px, ax, ay, [13, 10, 8][v % 3], [13, 10, 7][v % 3], [10, 8, 6][v % 3], r, rnd, frame, { spread: 0.55, curve: 0.7, tone: 2.4 });
  if (v % 3 === 0 && !winter) for (const [x, y] of pickApart(tips.sort((a, b) => a[1] - b[1]), 4, 2)) { px.set(x, y - 1, pack(P.straw[3])); px.set(x, y, pack(P.straw[2])); px.set(x, y - 2, pack(P.straw[2])); }
  if (winter) snowOn(px, 0.3, v);
  const s = px.sprite(ax, ay);
  s.shadow = shade(7, 2.6, v, 0.1, 0.05, SOFT);
  return s;
}

// ---- stones, wood, hay -----------------------------------------------------------
function sten({ v, winter }) {
  const [rx, ry, h] = [[12, 7, 12], [8, 5, 7], [5, 3, 4]][v % 3], W = rx * 2 + 10, H = ry * 2 + h + 10, ax = W >> 1, ay = H - ry - 5;
  const px = new Px(W, H), r = P.stone.map(pack), rnd = rng(`sten${v}`);
  // a boulder: silhouette from a few planes, each with its own tone
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const a = (x + 0.5 - ax) / rx, b = (y + 0.5 - (ay - h * 0.35)) / (ry * 0.6 + h * 0.65);
    const an = Math.atan2(b, a), k = 1 - 0.1 * Math.cos(an * 3 + v) - 0.06 * Math.cos(an * 5 + v * 2);
    if (a * a + b * b > k * k || y > ay + ry * 0.75) continue;
    const top = -b * 1.1 - a * 0.55 + (noise2(x >> 2, y >> 1, v) - 0.5) * 0.3;
    let t = top > 0.75 ? 4 : top > 0.2 ? 3 : top > -0.35 ? 2 : top > -0.85 ? 1 : 0;
    if (a + b * 0.4 > 0.55) t--;
    px.set(x, y, r[clamp(t, 0, 4)]);
  }
  if (v % 3 < 2) { let x = ax + 1, y = ay - h * 0.7; for (let i = 0; i < h * 0.7; i++) { if (px.has(x, y)) px.set(x, y, r[1]); y++; if (rnd() < 0.5) x++; } }
  if (winter) px.map((x, y) => { const b = (y + 0.5 - (ay - h * 0.35)) / (ry * 0.6 + h * 0.65), a = (x + 0.5 - ax) / rx, k = -b * 1.1 - a * 0.3 + (noise2(x >> 1, 1, v) - 0.5) * 0.3; return k > 0.25 ? R('sno')[a > 0.4 ? 3 : 5] : undefined; });
  else {
    const m = [P.grass[1], P.grass[2], P.straw[2]].map(pack);
    px.map((x, y) => (y > ay + ry * 0.75 - 3 - noise2(x, 2, v) * 3 && noise2(x >> 1, y, 5) > 0.45 ? m[noise2(x, y, 1) > 0.5 ? 1 : 0] : noise2(x >> 1, y >> 1, v + 20) > 0.965 ? m[2] : undefined));
  }
  return done(px, ax, ay, shade(rx * 1.05, ry * 0.95, v, 0.25, 0.1), pack(P.ink), pack(P.stone[0]));
}
function stubbe({ winter }) {
  const W = 30, H = 28, ax = 14, ay = 19, px = new Px(W, H), b = R('gra'), w = P.wood.map(pack);
  limb(px, [[ax - 3, ay - 2, 5], [ax - 9, ay + 2, 3]], b, 1, 0.4); limb(px, [[ax + 3, ay - 2, 5], [ax + 9, ay + 1, 3]], b, 2, 0.4);
  limb(px, [[ax, ay, 13], [ax, ay - 7, 12]], b, 3, 0.9);
  px.ellipse(ax, ay - 9, 6.5, 3.6, (dx, dy) => { const d = Math.hypot(dx, dy); return d > 0.84 ? b[2] : w[(d * 6 | 0) % 2 ? 4 : 5]; });
  px.set(ax, ay - 9, w[3]);
  if (winter) px.ellipse(ax, ay - 10, 6, 3, (dx, dy) => R('sno')[dx + dy > 0.6 ? 3 : 5]);
  else { const g = P.grass.map(pack); for (const [x, y, k] of [[-7, 1, 2], [-6, 0, 3], [7, 1, 1], [8, 1, 2], [-2, 2, 2], [3, 2, 2]]) px.line(ax + x, ay + y, ax + x, ay + y - 3, g[k]); }
  return done(px, ax, ay, shade(10, 4.5, 2), pack(P.ink), pack(P.wood[0]));
}
function vedtrave({ v, winter }) {
  const nx = 12, ny = 30, nz = 15, x = new Vox(nx, ny, nz + 3), rnd = rng(`ved${v}`);
  // logs lie along x, so the cut ends face down-right; pale discs with bark rims
  for (let k = 0; k < 4; k++) for (let j = 0; j < 7; j++) {
    const cy = 2 + j * 4 + (k % 2 ? 2 : 0), cz = 1.5 + k * 3.5, c = rnd();
    if (cy > ny - 2 || (k === 3 && (j === 0 || j === 6) && v % 2)) continue;
    for (let z = Math.floor(cz - 2); z <= cz + 2; z++) for (let y = cy - 2; y <= cy + 2; y++) {
      const d = Math.hypot(y - cy, z - cz); if (d > 2.1) continue;
      for (let i = 0; i < nx; i++) x.set(i, y, z, i === nx - 1 && d < 1.5 ? ['wood', c > 0.6 ? 6 : 5] : ['wood', c > 0.5 ? 2 : 1]);
    }
  }
  if (winter) for (let y = 0; y < ny; y++) for (let i = 0; i < nx; i++) x.set(i, y, nz, ['white', 4]);
  return x.render(0);
}
function halmbal(round, { v, winter }) {
  const r = 9;
  if (round) {
    const t = 17, m = new Vox(20, 20, 20), rnd = rng(`bal${v}`);
    // lying cylinder, axis along y so the rolled end faces down-left and is lit
    for (let y = 1; y < 1 + t; y++) for (let z = 0; z <= 19; z++) for (let x = 0; x < 20; x++) {
      const dx = x - 9.5, dz = z - 9, d = Math.hypot(dx, dz);
      if (d > r + 0.4) continue;
      const sp = (d * 0.75 + Math.atan2(dz, dx) / Math.PI / 2 * 2) % 2 < 1;
      const net = (y % 5 === 2);
      m.set(x, y, z, y === t ? ['straw', d < 1.4 ? 1 : sp ? 3 : 2] : ['straw', (net ? 1 : 2) + (noise2(Math.round(Math.atan2(dz, dx) * 9), y >> 1, v) > 0.7 ? 1 : 0)]);
    }
    if (winter) for (let y = 1; y < 1 + t; y++) for (let x = 5; x < 15; x++) m.set(x, y, 18 + (Math.abs(x - 9.5) < 3 ? 1 : 0), ['white', 4]);
    void rnd;
    return m.render(v % 2 ? 1 : 0);
  }
  const m = new Vox(24, 14, 12);
  m.box(0, 0, 0, 24, 14, 11, (i, j, k) => ['straw', i % 8 === 3 ? 0 : 2 + (noise2(i + (k % 3), j + k * 3, v) > 0.72 ? 1 : noise2(i, j + k, v + 2) < 0.18 ? -1 : 0)]);
  if (winter) m.box(0, 0, 11, 24, 14, 1, ['white', 4]);
  return m.render(v % 2 ? 1 : 0);
}
/** Old-fashioned haystack on a pole. */
function hostack({ v, winter }) {
  const W = 40, H = 46, ax = 19, ay = 38, px = new Px(W, H), r = [P.straw[0], P.straw[0], P.straw[1], P.straw[2], P.straw[3], P.straw[4]].map(pack), rnd = rng(`ho${v}`);
  px.rect(ax - 1, 3, 2, 9, (i) => pack(P.wood[i ? 1 : 3]));
  for (let y = 7; y < ay + 5; y++) {
    const t = (y - 7) / (ay - 2), w = 2.5 + 14 * Math.pow(Math.sin(Math.min(1, t * 1.05) * Math.PI * 0.5), 0.8) * (y > ay ? 1 - ((y - ay) / 5) ** 2 * 0.35 : 1);
    for (let x = Math.floor(ax - w); x <= ax + w; x++) {
      const u = (x + 0.5 - ax) / w;
      px.set(x, y, at(r, 3.2 - u * 1.5 - t * 0.7 + (noise2(x, (y + Math.abs(u) * 6) >> 2, v) - 0.5) * 1.8));
    }
  }
  for (let i = 0; i < 26; i++) { const u = rnd() * 2 - 1, y = 12 + rnd() * (ay - 10), x = ax + u * 11; if (px.has(x, y) && px.has(x, y + 4)) px.line(x, y, x + u * 2.5, y + 4, at(r, 4 - u * 1.4)); }
  if (winter) for (let y = 5; y < 20; y++) for (let x = 0; x < W; x++) if (px.has(x, y) && y < 13 + noise2(x, 0, 2) * 5) px.set(x, y, R('sno')[x > ax + 3 ? 3 : 5]);
  return done(px, ax, ay, shade(17, 7, v), pack(P.ink), pack(P.wood[1]));
}
function naeckros({ v, winter }) {
  const W = 30, H = 20, ax = 14, ay = 11, px = new Px(W, H), g = [P.leaf[1], P.leaf[2], P.leaf[3], P.leaf[4], P.leaf[5]].map(pack), rnd = rng(`nk${v}`);
  if (winter) return { img: new Px(1, 1).toCanvas(), ox: 0, oy: 0, shadow: null };
  const pads = [[-6, 0, 5.5], [4, 2.5, 6], [5, -3, 4], [-3, -4.5, 3.4], [-1, 5, 3.4]].slice(0, [5, 3, 4][v % 3]);
  for (const [dx, dy, r] of pads) {
    const cut = rnd() * 6.28;
    px.ellipse(ax + dx, ay + dy, r, r * 0.52, (a, b) => { const an = Math.atan2(b, a), d = Math.abs(((an - cut + 9.42) % 6.283) - 3.1416); return d > 2.85 && Math.hypot(a, b) > 0.15 ? null : g[a + b < -0.6 ? 4 : a + b < 0.35 ? 3 : 2]; });
  }
  const s0 = px, w = P.white.map(pack), y = pack(P.yellow[3]), pk = pack(P.pink[4]);
  for (const [fx, fy] of [[-5, -1], [5, 1]].slice(0, v % 3 === 1 ? 1 : 2)) s0.text(ax + fx - 3, ay + fy - 4, ['..a.a..', '.aabaa.', 'abyyyba', '.pbbbp.', '..ppp..'], { a: w[5], b: w[4], y, p: v % 3 === 2 ? pk : w[2] });
  return done(px, ax, ay, null, g[0], g[1]);
}
function svamp({ v, winter }) {
  const W = 22, H = 18, ax = 10, ay = 13, px = new Px(W, H), red = v % 3 !== 1;
  if (winter) return { img: new Px(1, 1).toCanvas(), ox: 0, oy: 0, shadow: null };
  const cap = (red ? [P.red[1], P.red[2], P.red[3], P.red[4]] : [P.wood[1], P.wood[2], P.wood[3], P.wood[4]]).map(pack), st = P.white.map(pack);
  for (const [dx, dy, k] of (v % 3 === 2 ? [[-4, -1, 3], [2, 1, 3.4]] : [[-3, 0, 4.4], [4, 1, 2.8]])) {
    const x = ax + dx, y = ay + dy;
    px.rect(x - 1, y - k * 1.2, 3, k * 1.2 + 1, (i) => st[i === 0 ? 5 : i === 1 ? 4 : 2]);
    px.ellipse(x + 0.5, y - k * 1.3, k, k * 0.72, (a, b) => (b > 0.62 ? st[2] : cap[a + b < -0.7 ? 3 : a + b < 0.3 ? 2 : 1]));
    if (red) { px.set(x - 1, y - k * 1.6, st[5]); px.set(x + 2, y - k * 1.5, st[5]); px.set(x, y - k * 1.1, st[5]); }
  }
  return done(px, ax, ay, shade(6, 2.4, v), pack(P.ink), pack(P.wood[0]));
}

// ---- the cached entry point ----------------------------------------------------
const KINDS = {
  pil, gran, tall,
  ek: (o) => broadleaf(EK, o), bok: (o) => broadleaf(BOK, o), lind: (o) => broadleaf(LIND, o),
  bjork: (o) => broadleaf(BJORK, o), appletrad: (o) => broadleaf(APPLE, o),
  buske: (o) => bush('buske', o), hagtorn: (o) => bush('hagtorn', o), syren: (o) => bush('syren', o),
  vass: (o) => reeds(0, o), kaveldun: (o) => reeds(1, o),
  naskros: (o) => flowers('naskros', o), vallmo: (o) => flowers('vallmo', o), prastkrage: (o) => flowers('prastkrage', o),
  blaklint: (o) => flowers('blaklint', o), hundkex: (o) => flowers('hundkex', o), lupin, gras: tuft,
  sten, stubbe, vedtrave, 'halmbal-rund': (o) => halmbal(true, o), 'halmbal-fyrkant': (o) => halmbal(false, o), hostack, naeckros, svamp,
};
const ALIAS = { vassruggar: 'vass', halmbal: 'halmbal-rund', maskros: 'naskros', buskage: 'buske' };
const STILL = new Set(['sten', 'stubbe', 'vedtrave', 'halmbal-rund', 'halmbal-fyrkant', 'hostack', 'naeckros', 'svamp']);
/** How many different drawings each kind has. */
export const VARIANTS = { 'halmbal-rund': 2, 'halmbal-fyrkant': 2, stubbe: 1, vedtrave: 2, hostack: 1 };

const memo = new Map();
export function prop(kind, { v = 0, season = 'sommar', frame = 0, dry = false } = {}) {
  kind = ALIAS[kind] || kind;
  if (!KINDS[kind]) kind = 'gras';
  v = Math.abs(v | 0) % (VARIANTS[kind] || 3);
  const winter = season === 'vinter', still = STILL.has(kind) || (winter && !['gran', 'tall', 'vass', 'kaveldun', 'gras'].includes(kind));
  if (still) frame = 0;
  if (STILL.has(kind) || winter) dry = false;
  const id = `${kind}|${v}|${winter ? 1 : 0}|${frame}|${dry ? 1 : 0}`;
  let s = memo.get(id);
  if (!s) memo.set(id, (s = KINDS[kind]({ v, winter, frame, dry })));
  return s;
}

// ---- the landscape ---------------------------------------------------------------
const TALL = new Set(['pil', 'ek', 'bok', 'lind', 'bjork', 'gran', 'tall', 'appletrad']);
const FLAT = new Set(['naskros', 'vallmo', 'prastkrage', 'blaklint', 'hundkex', 'lupin', 'gras', 'svamp', 'naeckros']);
const riverY = (x) => {
  const p = RIVER.pts;
  for (let i = 0; i + 1 < p.length; i++) if (x <= p[i + 1][0]) { const t = Math.max(0, (x - p[i][0]) / (p[i + 1][0] - p[i][0])); return p[i][1] + (p[i + 1][1] - p[i][1]) * t; }
  return p[p.length - 1][1];
};
const free = (x, y) => {
  const g = groundAt(Math.floor(x), Math.floor(y));
  return g === 'gras' || g === 'strand';
};
const KEEP = Object.entries(SPOTS).map(([k, s]) => ({ ...s, r: k === 'majstang' ? 2.6 : 1.1 }));     // room for things the player buys

// Trodden paths (drawn by terrain.js): church and footbridge, jetty, pump house, mill, cottage. Nothing stands on them.
const WALKS = [[7.4, 15], [7.35, 13], [7.35, 11.6], [7.2, 10], [7.1, 8.3], [7, 6], [7, 4], [6.6, 3], [24.8, 17.4], [24.8, 16.2], [24.4, 15], [21.7, 17.4], [21.7, 16.4], [21.4, 15.2],
  [47.4, 17], [48.8, 16.8], [50, 15.6], [50.7, 14.4], [51.3, 13], [13.4, 44.8], [13.5, 46]];
// Beyond x -2..58, y -3..47 the ground is other people's fields. Out there trees stand in the hedges, on the parcel borders.
const VALLEY = { x0: -2, y0: -3, x1: 58, y1: 47 };

let landscape = null;
export function scatter() {
  if (landscape) return landscape;
  const out = [], rnd = rng('torstarp');
  const near = (x, y, r) => out.some((o) => Math.hypot(o.x - x, o.y - y) < r);
  /** Place one thing if the ground is free. gap = distance to other sorted things. */
  const add = (kind, v, x, y, gap = 0.6, force = false) => {
    if (!force) {
      if (!free(x, y) || KEEP.some((k) => Math.hypot(k.x - x, k.y - y) < k.r) || WALKS.some(([a, b]) => Math.hypot(a - x, b - y) < (TALL.has(kind) ? 1 : 0.7))) return false;
      if (gap && near(x, y, gap)) return false;
    }
    out.push({ kind, v, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, layer: FLAT.has(kind) ? 'ground' : 'sorted' });
    return true;
  };
  const pick = (a) => a[(rnd() * a.length) | 0];
  const v3 = () => (rnd() * 3) | 0;

  // -- Willow rows. Planted by people, so the spacing is even and only the trees differ.
  const row = (x0, y0, x1, y1, step) => {
    const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / step);
    for (let i = 0; i <= n; i++) add('pil', (i * 2 + (i >> 2)) % 3, x0 + ((x1 - x0) * i) / n + (rnd() - 0.5) * 0.12, y0 + ((y1 - y0) * i) / n + (rnd() - 0.5) * 0.12, 1);
  };
  row(5.7, 18.4, 5.7, 23.4, 2.5);                                      // west road, upper part
  row(6.7, 26.2, 6.7, 41.2, 2.5);                                      // west road down to landsvägen
  row(44.4, 28.8, 44.4, 36.3, 2.5);                                    // boundary road, meadow side: Bengt-Åke walks along x 46.3
  row(-8.6, 42.2, 4.4, 42.2, 2.6);                                     // landsvägen, on the far verge so the traffic passes in front
  row(58.4, 42.2, 66.2, 42.2, 2.6);

  // -- Single trees that carry a place
  add('ek', 0, 39.6, 31.4);                                            // the oak in the meadow
  add('lind', 1, 53.2, 18.4); add('lind', 0, 55.2, 19.8);              // behind Bengt-Åke's house
  add('appletrad', 1, 55, 22.4); add('appletrad', 0, 54.8, 24.9);
  add('lind', 2, 2.4, -0.2); add('lind', 0, 3, 3.2); add('lind', 1, 9.6, -0.6); add('bjork', 0, 9.6, 1.6);   // churchyard
  add('ek', 1, 2.6, 13.8); add('hagtorn', 0, 4.4, 12.2);
  add('bjork', 1, 9.2, 46.8); add('appletrad', 2, 16.4, 46.3); add('syren', 0, 10.9, 45.2); add('syren', 1, 15.3, 45.4);   // the cottage garden
  for (const [x, y, v] of [[28.5, 37.7], [31, 37.6], [33.4, 37.4], [29.7, 40], [31.9, 40.2], [33.7, 39.9]].map((p, i) => [...p, (i * 2) % 3])) add('appletrad', v, x + (rnd() - 0.5) * 0.2, y + (rnd() - 0.5) * 0.2);   // orchard
  for (const [x, y, v] of [[35, 8.4, 0], [36.4, 9, 1], [37.7, 8.4, 2], [35.7, 10.2, 2], [37.4, 10.3, 0]]) add('bjork', v, x, y, 0.8);     // birch grove behind the pond

  // -- Hedges and bushes
  [21.7, 23.1, 24.5, 25.9].forEach((x, i) => add('syren', i % 3, x, 25.45 + (i % 2) * 0.08, 0.6, true));   // lilacs looking over the thatch
  // The strip below the yard (x 20..33, y 33.5..37) stays low: tractor, cannons, hens and people live right behind it.
  [[46.6, 39.2], [46.5, 40.7], [46.7, 42.2]].forEach(([x, y], i) => add('hagtorn', i, x, y));
  [[48.2, 19], [47.7, 20.4], [47.6, 21.9]].forEach(([x, y], i) => add('buske', i, x, y));
  [[1.6, 21.5], [2.8, 31], [3.6, 38.6], [4.2, 9.8], [15.6, 8], [50.2, 16.4], [54.4, 12], [34.6, 41.9], [56.8, 27.6], [57, 33.6], [56.6, 38.4]].forEach(([x, y], i) => add(i % 3 === 1 ? 'buske' : 'hagtorn', i % 3, x, y));

  // -- By the barn
  add('halmbal-rund', 0, 34, 27.9); add('halmbal-rund', 0, 35.3, 27.8); add('halmbal-rund', 1, 34, 29.4);
  add('halmbal-fyrkant', 0, 33.9, 31.3, 0.5);
  add('vedtrave', 0, 54.2, 27.2);
  add('hostack', 0, 10.8, 8.3); add('hostack', 0, 12.3, 8.8);

  // -- Forest. The edge toward the camera is mixed and bushy, spruce and pine stand behind.
  const wood = (x0, y0, x1, y1, depth) => {                            // depth(x, y) = tiles in from the edge, < 0 = outside
    for (let y = y0; y < y1; y += 1.8) for (let x = x0 + (Math.round(y / 1.8) & 1); x < x1; x += 2) {
      const px = x + (rnd() - 0.5) * 1.1, py = y + (rnd() - 0.5) * 1.1, d = depth(px, py) + (vnoise(px, py, 5, 7) - 0.5) * 2.6, r = rnd(), s = vnoise(px, py, 7, 3);
      if (d < 0) continue;
      if (d > 4 && r < 0.5) continue;                                  // hidden behind the front rows
      if (d < 1) { if (r < 0.45) add(pick(['hagtorn', 'buske', 'buske']), v3(), px, py, 1); else if (r < 0.8) add(pick(['bjork', 'gran', 'bjork']), 2, px, py, 1.1); continue; }
      const kind = s > 0.6 ? pick(['bok', 'bok', 'bok', 'gran']) : s > 0.36 ? pick(['gran', 'gran', 'gran', 'tall', 'bok']) : pick(['tall', 'tall', 'gran', 'bjork']);
      add(kind, d < 2.4 && kind === 'gran' ? 1 + ((rnd() * 2) | 0) : v3(), px, py, 1.3);
    }
  };
  // Two belts, three to five trees deep; the painted woods and fields of terrain.js take over behind them.
  wood(VALLEY.x0, VALLEY.y0, 58, 6, (x, y) => (x > 1 && x < 12.6 ? -1 : riverY(x) - 2.9 + (x > 50 ? (50 - x) * 0.12 : 0)) - y);
  wood(VALLEY.x0, 9.6, 5, 41.4, (x, y) => 1.7 - x - (y < 13 ? (13 - y) * 0.6 : 0));

  // -- Hedgerow trees farther out, few and far between, never on the painted fields
  for (const [kind, v, x, y] of [
    ['bok', 0, -2, 50.6], ['hagtorn', 1, -2, 52.4], ['lind', 1, 12.9, 51.2], ['hagtorn', 0, 13, 53.4], ['bok', 2, 28, 51], ['bok', 1, 27.9, 53.2], ['buske', 2, 28, 55],
    ['bjork', 1, 43, 50.8], ['bjork', 0, 43.1, 52.4], ['hagtorn', 2, 43, 54.2], ['ek', 2, 58, 51], ['gran', 1, 58.1, 54.4], ['gran', 0, 57.8, 56.2], ['bok', 1, 5, 57], ['lind', 0, 20, 57], ['ek', 1, 36, 57], ['bok', 0, 50, 57],
    ['bok', 0, 57.6, 14.6], ['bjork', 1, 57.3, 16.6], ['gran', 0, 57.9, 18.6], ['gran', 2, 57.2, 20], ['bok', 2, 57.8, 22], ['hagtorn', 0, 57.4, 24.4], ['bjork', 2, 57.7, 9.4], ['hagtorn', 1, 56.8, 11],
    ['bok', 1, 62, 31], ['hagtorn', 1, 64.4, 31], ['lind', 1, 68, 36], ['ek', 0, 68, 24], ['gran', 0, 63, 15], ['bjork', 0, 65, 15.1], ['bok', 2, 68, 47], ['buske', 0, 62, 47], ['bok', 0, 68, 6],
    ['bok', 1, -10, 20], ['ek', 2, -10, 31], ['gran', 0, -6, 15], ['bjork', 1, -7.6, 15], ['bjork', 2, -10, 37], ['hagtorn', 0, -6, 31], ['bok', 2, -10, 47.2], ['buske', 1, -5, 47], ['gran', 1, -10, 9], ['bok', 0, -4.6, -3],
  ]) add(kind, v, x, y, 1);

  // -- Water's edge. Tall reeds behind the pond, short and few on the near shore so the water stays open.
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), back = -(c * POND.rx + s * POND.ry) / 7;
    const n = vnoise(i, 0, 3.4, 11);
    if (n < (back > 0.15 ? 0.3 : 0.66)) continue;
    let k = 0.9; while (pondBed(POND.cx + c * POND.rx * k, POND.cy + s * POND.ry * k) > -0.05) k += 0.01;
    const x = POND.cx + c * POND.rx * (k + rnd() * 0.06), y = POND.cy + s * POND.ry * (k + rnd() * 0.06);
    if (Math.hypot(x - 24, y - 14.6) < 1.7 || Math.hypot(x - 21.3, y - 14.2) < 1.6) continue;                 // jetty, pump house
    add(rnd() < 0.42 ? 'kaveldun' : 'vass', back > 0.15 ? (n > 0.62 ? 0 : n > 0.5 ? 1 : 2) : 2, x, y, 0.42, pondBed(x, y) < -0.02 && pondBed(x, y) > -0.3);
  }
  for (let x = -1.6; x < 57.6; x += 0.58) for (const side of [-1, 1]) {
    const n = vnoise(x + side * 40, 0, 2.6, 21);                      // short stands with open bank between
    if (n < 0.62 || rnd() < 0.15) continue;
    const y = riverY(x) + side * (1.62 + rnd() * 0.25);
    if (Math.abs(x - 24) < 1.6 || Math.abs(x - 7) < 1.7 || roadAt(Math.floor(x), Math.floor(y))) continue;
    if (riverAt(x, y) < -0.02) add(rnd() < 0.3 ? 'kaveldun' : 'vass', side > 0 || n < 0.7 ? 1 + v3() % 2 : v3() % 2, x, y, 0.5, true);
  }
  // water lilies: level = lowest pond level where there is water under them
  for (const [x, y, v] of [[23, 10.4, 0], [23.9, 9.2, 1], [22.9, 12, 2], [31.8, 9.6, 1], [32.4, 11, 0], [30.6, 13.8, 2]]) { add('naeckros', v, x, y, 0, true); out[out.length - 1].level = Math.round((1 - pondBed(x, y) + 0.06) * 100) / 100; }

  // -- Stones, stumps, mushrooms
  [[42.2, 32.6, 0], [38, 33, 2], [3.6, 24.6, 1], [2.6, 25.2, 2], [4.1, 35.4, 0], [20.4, 16.2, 2], [35.2, 15.8, 2], [19.4, 7.2, 1], [33.6, 6.8, 1], [44.2, 8.4, 0], [44.9, 8.9, 2], [17.4, 9, 2], [48.8, 17.2, 1], [55.6, 41.6, 1], [23.6, 41.4, 2], [3.2, 40.8, 1], [57.2, 30.4, 0], [8.6, 45.2, 0], [37.8, 45.8, 1], [47.4, 46, 2], [9.4, 7.9, 1]].forEach(([x, y, v]) => add('sten', v, x, y, 0.5));
  add('stubbe', 0, 3.4, 17.4); add('stubbe', 0, 37.4, 11.8); add('vedtrave', 1, 17.4, 45.4);
  [[4, 18, 0], [3.2, 27.2, 1], [38.4, 31.9, 2], [36.4, 11.2, 1], [3, 35.8, 0]].forEach(([x, y, v]) => add('svamp', v, x, y, 0.3));

  // -- Flower drifts: one or two kinds each, dense in the middle, along verges and in the meadows
  const drift = (cx, cy, rx, ry, n, kinds) => {
    for (let i = 0; i < n; i++) {
      const a = i * GOLD + cx, d = Math.pow((i + 0.5) / n, 0.7), x = cx + Math.cos(a) * d * rx + (rnd() - 0.5) * 0.4, y = cy + Math.sin(a) * d * ry + (rnd() - 0.5) * 0.4;
      add(kinds[rnd() < 0.72 ? 0 : (1 + rnd() * (kinds.length - 1)) | 0] || kinds[0], d < 0.5 ? (rnd() * 2) | 0 : 1 + ((rnd() * 2) | 0), x, y, 0.55);
    }
  };
  drift(41.4, 28.2, 1.6, 0.9, 9, ['prastkrage', 'blaklint', 'gras']);   // the meadow
  drift(37, 33.8, 2, 0.5, 6, ['vallmo', 'gras']);
  drift(22.6, 41, 2, 0.8, 7, ['prastkrage', 'gras']);
  drift(29.6, 41.5, 2.4, 0.5, 7, ['prastkrage', 'naskros', 'gras']);
  drift(4.4, 28.4, 1, 2.2, 9, ['blaklint', 'prastkrage', 'gras']);
  drift(4, 21, 0.9, 1.6, 7, ['vallmo', 'blaklint']);
  drift(4, 40, 1.8, 1, 7, ['lupin', 'gras']);
  drift(13, 16.5, 3, 0.35, 7, ['hundkex', 'gras']);
  drift(30, 16.5, 3, 0.35, 7, ['prastkrage', 'gras']);
  drift(23.4, 16.6, 1.6, 0.35, 5, ['vallmo', 'gras']);
  drift(40, 16.4, 3, 0.35, 7, ['blaklint', 'vallmo']);
  drift(38.6, 25.5, 3.4, 0.3, 7, ['hundkex', 'gras']);
  drift(14, 24.5, 4, 0.3, 8, ['hundkex', 'gras']);
  drift(27, 24.5, 3, 0.3, 5, ['vallmo', 'prastkrage']);
  drift(14, 34.4, 3.6, 0.3, 7, ['prastkrage', 'hundkex']);
  drift(13.6, 41.9, 4, 0.5, 9, ['vallmo', 'gras', 'hundkex']);
  drift(39, 41.9, 4, 0.5, 9, ['blaklint', 'vallmo', 'gras']);
  drift(51, 41.6, 3, 0.6, 7, ['hundkex', 'gras']);
  drift(34, 44.7, 2.4, 0.5, 8, ['lupin', 'gras']);
  drift(43, 44.8, 2.6, 0.5, 8, ['lupin', 'hundkex']);
  drift(52, 14.6, 2, 1, 7, ['prastkrage', 'vallmo']);
  drift(7, 5.4, 2, 0.6, 5, ['naskros', 'prastkrage']);
  drift(30.8, 38.8, 2.4, 1.2, 8, ['naskros', 'gras']);                    // in the orchard grass
  drift(23.6, 35, 2, 0.6, 6, ['naskros', 'prastkrage']);
  drift(24, 45.8, 3, 0.6, 8, ['vallmo', 'prastkrage', 'gras']);
  drift(53, 45.6, 3, 0.6, 7, ['prastkrage', 'gras']);
  drift(4, 45.6, 3, 0.6, 7, ['lupin', 'gras']);
  // a few tufts to break up open grass, never in the middle of a calm meadow
  for (let i = 0; i < 46; i++) { const x = rnd() * 57, y = 7 + rnd() * 39; if (vnoise(x, y, 6, 31) > 0.52) add('gras', v3(), x, y, 1.6); }

  out.sort((a, b) => a.x + a.y - b.x - b.y);
  return (landscape = out);
}

/** Extra planting the player can buy. Same item shape as scatter(). */
export function bufferTrees() {
  const tradrida = [['hagtorn', 2, 19.5, 12.1], ['gran', 1, 19.4, 10.6], ['bjork', 0, 19.9, 9.1], ['gran', 2, 21, 8], ['hagtorn', 1, 22, 7.2], ['bjork', 2, 23, 6.6],
    ['gran', 2, 28.2, 6.4], ['bjork', 1, 29.8, 6.2], ['hagtorn', 0, 31.2, 6.4], ['gran', 1, 32.7, 6.9]]
    .map(([kind, v, x, y]) => ({ kind, v, x, y, layer: 'sorted' }));
  const kantzon = [], rnd = rng('kantzon');
  for (let i = 0; i < 58; i++) {
    const a = (i / 58) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), out = 0.2 + (i % 2) * 0.09 + rnd() * 0.05;
    let k = 0.9; while (pondBed(POND.cx + c * POND.rx * k, POND.cy + s * POND.ry * k) > -out) k += 0.01;
    const x = POND.cx + c * POND.rx * k, y = POND.cy + s * POND.ry * k, g = groundAt(Math.floor(x), Math.floor(y));
    if ((g !== 'gras' && g !== 'strand') || Math.hypot(x - 24, y - 15.2) < 1) continue;
    const m = vnoise(i, 1, 4, 5);
    kantzon.push({ kind: m > 0.62 ? 'prastkrage' : m > 0.46 ? 'blaklint' : m > 0.34 ? 'gras' : 'lupin', v: i % 3, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, layer: 'ground' });
  }
  return { tradrida, kantzon };
}

export function catalog() {
  const out = [];
  for (const k of Object.keys(KINDS)) for (let v = 0; v < (VARIANTS[k] || 3); v++) out.push({ name: `${k} ${v}`, sprite: prop(k, { v }) });
  for (const k of Object.keys(KINDS)) if (!['naeckros', 'svamp'].includes(k)) out.push({ name: `${k} vinter`, sprite: prop(k, { season: 'vinter' }) });
  for (const k of ['pil', 'ek', 'gras', 'vallmo', 'vass']) out.push({ name: `${k} torr`, sprite: prop(k, { dry: true }) });
  return out;
}
