// Everything that grows: crop tiles, stubble, produce and harvest crates.
//
// cropSprite(crop, stage, { dry, v, sway }) covers ONE tile (32 x 16 diamond) and is
// anchored at the tile centre. Draw field tiles back to front (rising x + y).
//   crop   korn | morot | potatis | sallad | beta | raps
//   stage  0 sown, 1 sprout, 2 young, 3 mid, 4 sensitive period, 5 ripe
//   dry    0 fresh, 1 drooping, 2 wilted
//   v      0..3, pick per tile with a hash so the field does not repeat
//   sway   0 rest, 1 tops one pixel to the right, 2 tops one pixel to the left.
//          Wind blowing right: alternate 0 and 1. Blowing left: 0 and 2.
//
// Every tile holds two rows along the x axis, at y = .25 and .75, so rows run
// unbroken across the field. The sprite brings its own soft contact shadow but
// no soil: the ground under it is terrain.js's business.

import { Px, box, iso, makeCanvas, drawSprite, blobShadow, rng, noise2 } from './px.js';
import { PAL, mix } from './palette.js';

export const CROPS = ['korn', 'morot', 'potatis', 'sallad', 'beta', 'raps'];

const W = 52, H = 46, OX = 26, OY = 34;
const SHADE = '#1a183850', SHADE2 = '#1a183830';

// ---- colour ----------------------------------------------------------------
// Six tones per crop, dark to light. Stamps below refer to them as 0..5 and to
// the second ramp (flower, ear, root) as a..e.
const { leaf, grass, green, dry: dryR, straw, wood, yellow, orange, cream, path, purple, white } = PAL;
const GREEN = {
  korn:    [leaf[1], leaf[2], grass[2], grass[3], grass[4], grass[5]],
  morot:   [leaf[1], leaf[2], grass[2], grass[3], leaf[4], leaf[5]],
  potatis: [leaf[0], leaf[1], leaf[2], leaf[3], leaf[4], leaf[5]],
  sallad:  [leaf[1], leaf[2], grass[2], grass[3], grass[4], grass[5]],
  beta:    [green[0], green[1], green[2], green[3], green[4], leaf[5]],
  raps:    [leaf[0], leaf[1], leaf[2], leaf[3], leaf[4], leaf[5]],
};
const WILT = [wood[0], dryR[0], dryR[1], dryR[2], dryR[3], dryR[4]];
const greens = (crop, dry) => dry === 2 ? WILT.map((c, i) => mix(c, GREEN[crop][i], 0.12))
  : dry === 1 ? GREEN[crop].map((c, i) => mix(c, WILT[i], 0.42)) : GREEN[crop];

// ---- drawing helpers -------------------------------------------------------
const T = (A, k) => A[Math.max(0, Math.min(5, Math.round(k)))];
/**
 * Stamp ASCII art with (x, y) = bottom centre. Digits pick from A, letters a..f from B.
 * bend shifts the upper part. edge = colour drawn round the stamp, but only where it
 * lands on something already painted: that is what keeps overlapping leaves apart.
 */
function stamp(px, rows, x, y, A, B, { bend = 0, tone = 0, split = 0.45, edge = null } = {}) {
  const h = rows.length, w = rows[0].length, x0 = x - (w >> 1), y0 = y - h + 1;
  const at = (i, j) => { const c = rows[j]?.[i]; return c && c !== '.' ? c : null; };
  for (let j = -1; j <= h; j++) {
    const k = j < h * split ? bend : 0;
    for (let i = -1; i <= w; i++) {
      const c = at(i, j);
      if (c) px.set(x0 + i + k, y0 + j, c <= '5' ? T(A, +c + tone) : B[c.charCodeAt(0) - 97]);
      else if (edge && (at(i - 1, j) || at(i + 1, j) || at(i, j - 1) || at(i, j + 1)) && (px.get(x0 + i + k, y0 + j) >>> 24) === 255) px.set(x0 + i + k, y0 + j, edge);
    }
  }
}
/** Pixels along a curve from (x, y), rising h and ending dx to the side. arch > 1 lets the tip hang below the top of the curve. */
function curve(x, y, dx, h, arch) {
  const pts = [], n = 40, cx = x + dx * 0.15, cy = y - h * arch;
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), c = t * t;
    const X = Math.round(a * x + b * cx + c * (x + dx)), Y = Math.round(a * y + b * cy + c * (y - h));
    const p = pts[pts.length - 1];
    if (!p || p[0] !== X || p[1] !== Y) {
      const q = pts[pts.length - 2];                      // no elbows: a 1 px line, not a staircase
      if (q && Math.abs(q[0] - X) <= 1 && Math.abs(q[1] - Y) <= 1) pts.pop();
      pts.push([X, Y]);
    }
  }
  return pts;
}
/** Draw one plant on its own layer, line it in its own dark tone, then put it in the tile. */
function plant(px, line, draw) {
  const t = new Px(W, H);
  draw(t);
  if (line) t.outline(line);
  px.blit(t, 0, 0);
}
/**
 * A row of dense growth, drawn column by column. tones run from the tip down, so the
 * top of the row is lit and its foot is dark: that gap is what makes rows readable.
 */
function hedge(px, v, h, A, tones, seed, { jag = 2, bend = 0 } = {}) {
  for (let i = 0; i < 16; i++) {
    const sx = OX - 8 - v * 16 + i, sy = OY + ((i + 0.5) >> 1) - 4 + v * 8;
    const n = noise2(i, v * 8, seed), top = h + Math.floor(n * (jag + 1)) - (i % 3 === 2 ? 1 : 0);
    const cool = noise2(i >> 1, v * 8 + 3, seed) > 0.6 ? 1 : 0;           // some clumps lean away from the light
    for (let k = 0; k < top; k++) {
      const d = top - 1 - k;
      px.set(sx + (k > h * 0.55 ? bend : 0), sy - k, T(A, tones[Math.min(d, tones.length - 1)] - (d > 0 && d < 5 ? cool : 0)));
    }
  }
}
/**
 * A row of feathery domes, one per 8 px: carrot tops. Same column idea as hedge(), but the
 * height swells over each plant and fine slanted strokes fan out from its middle.
 */
function plumes(px, v, lo, hi, A, seed, { lift = 0, bend = 0, dry = 0 } = {}) {
  for (let i = 0; i < 16; i++) {
    const sx = OX - 8 - v * 16 + i, sy = OY + ((i + 0.5) >> 1) - 4 + v * 8 - lift;
    const c = (i + 2) % 8, left = c < 4, n = noise2(i >> 3, v * 8, seed);
    const top = Math.round(lo + (hi - lo + (n > 0.5 ? 1 : 0)) * Math.sin(((c + 0.5) / 8) * Math.PI)) + (i % 2 ? 1 : 0);
    for (let k = 0; k < top; k++) {
      const d = top - 1 - k, stroke = (left ? i + (k >> 1) : i - (k >> 1) + 32) % 3 === 0;
      let t = [5, 4, 4, 3, 3, 2, 1, 1, 0][Math.min(d + (d ? 0 : i % 2 ? 0 : 1), 8)];
      if (k < 2) t = Math.min(t, 1 + k);
      if (d && stroke) t -= 1;
      if (!left && d < 5) t -= 1;
      if (dry && d < 2 && c % 4 === 0) continue;                         // ragged when thirsty
      px.set(sx + (k > top * 0.5 ? bend : 0), sy - k, T(A, t));
    }
  }
}
function groundShade(px, x, y, w) {
  for (let i = -(w >> 1); i <= (w >> 1) + 2; i++) { px.set(x + i, y + 1, SHADE); if (i > -(w >> 1) + 1) px.set(x + i + 1, y + 2, SHADE2); }
  for (let i = -(w >> 1) + 1; i <= (w >> 1) + 2; i++) px.set(x + i, y, SHADE);
}

/** Plant spots in a tile as [x, y, row], back to front. DENSE = 8 plants (4 px apart), WIDE = 4 plants (8 px apart). */
const spotsAt = (us) => [-0.25, 0.25].flatMap((v) => us.map((u) => [(u - v) * 16, (u + v) * 8, v]));
const DENSE = spotsAt([-0.375, -0.125, 0.125, 0.375]), WIDE = spotsAt([-0.25, 0.25]);

// ---- stamps ----------------------------------------------------------------
const SPROUT = {
  korn: [['4..', '.45', '.3.'], ['..5', '34.', '.3.'], ['4.5', '34.', '.2.']],
  morot: [['5.4', '.4.', '.3.'], ['.5.', '43.', '.2.'], ['4..', '345', '.2.']],
  potatis: [['.54.', '4332', '.21.'], ['.44.', '3543', '.12.'], ['54..', '3343', '.21.']],
  sallad: [['.55.', '5443', '.32.'], ['55..', '4454', '.23.'], ['.5.5', '4443', '.32.']],
  beta: [['5..4', '4543', '.a2.'], ['.55.', '43.4', '.a3.'], ['4..5', '3454', '.2a.']],
  raps: [['44.5', '.343', '.2..'], ['.54.', '43.3', '.2..'], ['5.4.', '3443', '..2.']],
};
const LEAFLET = [
  ['.4443.', '444433', '343332', '.33222', '..22..'],
  ['..444.', '.45433', '444332', '333322', '.2222.'],
  ['.444..', '44433.', '434332', '333222', '..222.'],
];
const RAPLEAF = [['.443.', '44332', '33322', '.222.'], ['.54..', '44332', '.3322', '..22.'], ['..44.', '45433', '33322', '.222.']];
const FERN = {
  low: [['.4..43.', '444.443', '.444333', '3.3433.', '..32...'], ['..4.44.', '.444434', '44433..', '.3433.3', '..32...']],
  hang: [['..444..', '.443433', '44.4.33', '3.....3'], ['.4444..', '443343.', '4..4.33', '3...3..']],
};
// Big glossy leaves with a pale midrib.
const BEET = {
  up: [['..4..', '.453.', '44533', '44533', '44532', '43532', '.352.', '..5..', '..5..'],
       ['.44..', '4453.', '44533', '44532', '43532', '.3532', '..5..', '..5..'],
       ['..44.', '.4533', '44533', '44532', '43532', '4352.', '..5..', '..5..']],
  left: [['.44...', '44533.', '445533', '.44533', '..3453', '...335', '....25', '.....5']],
  right: [['...443', '.44553', '444533', '44533.', '3533..', '53....', '5.....', '5.....']],
  big: [['.444...443.', '44433144333', '44453144533', '34445345333', '.3444544332', '..34455332.', '...335532..', '....2532...', '....252....'],
        ['....444....', '.3314453133', '33314453332', '33314453322', '.3324553321', '.3332553221', '..33255322.', '...32552...', '....252....'],
        ['.....443...', '.443.44533.', '44433145333', '34453145332', '.3445345322', '.3344553322', '..33455332.', '...335532..', '....252....']],
  fan: [['.44...43.', '4453.4533', '4445.5333', '.34453332', '..345532.', '...353...'],
        ['.4.44.33.', '445454533', '4.4453.33', '.34453532', '..345532.', '...353...']],
  droop: [['...4443..', '.4455533.', '44.454.33', '4.4353.32', '...22..2.'], ['..44443..', '.4555443.', '443.4533.', '34..353.3', '....2..22']],
  flat: [['..4443...', '.45554433', '443.343.3', '3......2.'], ['...4443..', '444555543', '3.343.433', '.2......3']],
};
// Ruffled leaves round a pale heart (f).
const LETTUCE = {
  2: [['..45...', '.454.54', '4543453', '.443443', '..3232.'], ['...45..', '54.454.', '4543454', '3443433', '.23232.']],
  3: [['..45.45..', '.45444554', '454343543', '544333445', '.43433433', '..323322.'], ['...455...', '554434454', '454333543', '.54343445', '344334332', '..223322.']],
  4: [['..4554.4..', '.45.45545.', '4544554354', '3455f54453', '4454545343', '.343453432', '..322332..'],
      ['.45.4554..', '.544555454', '4435f55344', '5445545453', '3453454434', '.33434332.', '..223322..']],
  5: [['..455.554.', '.4545ff545', '455ffff535', '354ff5f543', '45f5f55434', '4455454353', '3543445432', '.33443332.', '..223322..'],
      ['.45.455...', '.5545ff545.', '453ffff554', '45ff55f453', '3545ff5534', '4535545543', '.443543332', '.33344332.', '..222322..']],
  slack: [['...444...', '.4443443.', '443333343', '432332234', '4.32.23.3', '3.......2'], ['..4444...', '44334343.', '333433334', '34232.233', '3.3...2.3', '.......3.']],
};
const POTATO_FLOWER = [['.dd.', 'ddcd', '.dd.'], ['.ed.', 'dcdd', '.db.'], ['.be.', 'ecee', '.eb.']];
const EAR_GREEN = [
  ['..5.5', '..5.5', '.5.5.', '.5f4.', '.554.', '.f43.', '.543.', '.443.'],
  ['...5.', '..5.5', '.5.5.', '.5f5.', '.f54.', '.543.', '.f43.', '.433.'],
  ['..5..', '.5.5.', '.5f5.', '.554.', '.f43.', '.543.', '.443.', '..3..'],
];
const EAR_RIPE = [
  ['..dd..', '.cede.', '.ddcdb', '.c.edb', '...dcb', '...edb', '...cb.', '..c.b.'],
  ['.dd...', 'ceed..', 'cdcdb.', '..edb.', '..dcb.', '..edb.', '..cb..', '.c.b..'],
  ['...d..', '..eed.', '..ddcb', '..edb.', '..dcb.', '..ecb.', '..cb..', '..c...'],
  ['..de..', '.cdedb', '.d.ddb', '...ecb', '...ddb', '...cb.', '..c...', '......'],
];
const RAPS_BUD = [['.de..', 'dcdd.', '.4c43', '..43.'], ['..de.', '.dddc', '34c4.', '.34..'], ['.ed.', 'ddcd', '4d43', '.33.']];
const RAPS_BLOOM = [
  ['..ee...', '.eeddd.', 'eddedcd', 'ddcddcc', '.cbdcb.', '..3b4..'],
  ['...ee..', '.deedd.', 'dedddcd', 'cddcddc', '.bcdbc.', '..4b3..'],
  ['.ee.ee.', 'eddeddd', 'dddcddc', '.dcddcb', '..bcb4.', '...3...'],
];
const ROOTS = {
  carrot: [['.dcb.', 'edccb', 'dcccb', '.cba.'], ['.ddc.', 'edccb', 'dccba', '.cba.']],
  beet: [['..edd..', '.eeddc.', 'eddddcb', 'cdddccb', '.cccb..'], ['..edd..', '.eeddc.', 'edddccb', 'ddddccb', '..ccb..']],
  tuber: [['.ddc.', 'dedcb', 'cdcba', '.bba.'], ['.dd..', 'dedcb', 'dccbb', '.bba.']],
};
const ROOT_TONES = {
  morot: [orange[0], orange[1], orange[2], orange[3], orange[4]],
  beta: [path[0], path[2], path[3], path[4], cream[3]],
  potatis: [wood[2], wood[3], wood[4], path[3], path[4]],
};

// ---- the plants ------------------------------------------------------------
// GROW[crop][stage](px, x, y, s), (x, y) on the ground, s = { A, B, dry, bend, r }.
const pick = (r, a) => a[(r() * a.length) | 0];
const rnd = (r, lo, hi) => lo + ((r() * (hi - lo + 1)) | 0);

/** Bush of rounded leaflets. spots = [dx, height, tone], back to front. */
function bush(px, x, y, { A, dry, bend, r }, spots, art = LEAFLET) {
  const k = [1, 0.85, 0.6][dry];
  for (const [dx, dy, t] of spots) {
    const hang = dry ? Math.round(Math.abs(dx) * 0.2 * dry) : 0;
    stamp(px, pick(r, art), x + dx + (dy > 4 ? bend : 0), y - Math.max(0, Math.round(dy * k) - hang), A, null, { tone: t, edge: A[1] });
  }
}
const GROW = {
  korn: {
    4(px, x, y, { A, dry, bend, r }) {
      const h = [6, 4, 2][dry] + rnd(r, 0, 1);
      stamp(px, pick(r, EAR_GREEN), x + (dry ? 1 : 0), y - h, A, TIPS, { bend, split: 0.6, edge: A[2] });
    },
    5(px, x, y, { A, B, dry, bend, r }) {
      const h = [4, 3, 2][dry] + rnd(r, 0, 1);
      stamp(px, dry === 2 ? EAR_RIPE[3] : pick(r, EAR_RIPE), x + 1, y - h, A, B, { bend, split: 0.6, edge: B[1] });
    },
  },
  morot: {
    2(px, x, y, s) { plant(px, s.A[1], (t) => stamp(t, pick(s.r, FERN[s.dry ? 'hang' : 'low']), x, y, s.A, null, { bend: s.bend })); },
  },
  potatis: {
    2(px, x, y, s) { plant(px, s.A[1], (t) => bush(t, x, y, s, [[2, 1, -1], [-2, 1, 0], [0, 3, 1]], RAPLEAF)); },
    3(px, x, y, s) { bush(px, x, y, s, [[3, 3, -1], [-3, 3, -1], [2, 0, -1], [-1, 5, 0]]); },
    4(px, x, y, s) { bush(px, x, y, s, [[4, 3, -1], [-4, 4, -1], [1, 1, -1], [3, 6, 0], [-1, 5, 0]]); },
    5(px, x, y, s) { bush(px, x, y, s, [[3, 3, -1], [-2, 3 + rnd(s.r, 0, 1), 0]]); },
  },
  sallad: {
    2(px, x, y, s) { this.head(px, x, y, s, 2); },
    3(px, x, y, s) { this.head(px, x, y, s, 3); },
    4(px, x, y, s) { this.head(px, x, y, s, 4); },
    5(px, x, y, s) { this.head(px, x, y, s, 5); },
    head(px, x, y, { A, dry, r }, n) {
      const rows = pick(r, dry === 2 && n > 2 ? LETTUCE.slack : LETTUCE[n]);
      plant(px, A[1], (t) => stamp(t, rows, x, y, A, HEART));
    },
  },
  beta: {
    2(px, x, y, { A, dry }) {
      const art = [[['.44..43.', '4453.453', '.4453453', '..35353.', '...353..'], ['..44.44.', '44534533', '.453453.', '.353353.', '...35...']], [['.444443.', '44.53.43', '4..53..3']], [['.454443.', '43..3.43']]][dry];
      plant(px, A[1], (t) => stamp(t, art[(x + y) % art.length], x, y, A));
    },
    3(px, x, y, s) { plant(px, s.A[1], (t) => {
      if (s.dry) stamp(t, pick(s.r, s.dry === 2 ? BEET.flat : BEET.droop), x, y, s.A, null);
      else stamp(t, pick(s.r, BEET.fan), x, y, s.A, null, { bend: s.bend });
    }); },
    4(px, x, y, s) { plant(px, s.A[1], (t) => stamp(t, s.dry ? pick(s.r, s.dry === 2 ? BEET.flat : BEET.droop) : pick(s.r, BEET.big), x, y - (s.dry === 1 ? 2 : 0), s.A, null, { bend: s.bend })); },
    5(px, x, y, s) { plant(px, s.A[1], (t) => {
      stamp(t, s.dry ? pick(s.r, s.dry === 2 ? BEET.flat : BEET.droop) : pick(s.r, BEET.fan), x, y - 2, s.A, null, { bend: s.bend });
      stamp(t, pick(s.r, ROOTS.beet), x, y + 1, s.A, s.B, { edge: s.A[1] });
    }); },
  },
  raps: {
    2(px, x, y, s) { plant(px, s.A[1], (t) => bush(t, x, y, s, [[2, 1, -1], [-1, 3, 0]], RAPLEAF)); },
    3(px, x, y, s) { bush(px, x, y, s, [[2, 3, 0], [-1, 5 + rnd(s.r, 0, 1), 0]], RAPLEAF); },
    4(px, x, y, { A, B, dry, bend, r }) { stamp(px, pick(r, RAPS_BUD), x + bend, y - [8, 6, 4][dry] - rnd(r, 0, 1), A, B, { edge: A[2] }); },
    5(px, x, y, { A, B, dry, bend, r }) { stamp(px, pick(r, RAPS_BLOOM), x + bend, y - [7, 5, 3][dry] - rnd(r, 0, 2), A, B, { edge: B[2] }); },
  },
};

const SECOND = { korn: straw, morot: ROOT_TONES.morot, potatis: ROOT_TONES.potatis, beta: ROOT_TONES.beta, sallad: null, raps: yellow };
const seconds = (B, dry) => (B && dry ? B.map((c, i) => mix(c, DULL[i], dry * 0.2)) : B);
const DULL = [wood[0], wood[1], wood[2], dryR[2], dryR[3]];
const FLOWER = [purple[2], purple[3], yellow[3], white[5], purple[4]];
const GOLDEN = [wood[2], straw[0], straw[1], straw[1], straw[2], straw[3]];
const HEART = [, , , , , straw[4]], TIPS = [, , , , , straw[4]];
// Undergrowth per row: height and tones from the tip down.
const HEDGE = {
  korn: { 2: [3, [5, 4, 3, 2, 1]], 3: [7, [5, 4, 4, 3, 3, 2, 1, 1, 0]], 4: [7, [2, 2, 2, 1, 1, 1, 0]], 5: [7, [4, 4, 3, 2, 1, 1, 1, 0]] },
  potatis: { 3: [5, [3, 2, 1, 1, 0]], 4: [6, [3, 2, 1, 1, 0]], 5: [4, [2, 1, 1, 0]] },
  beta: { 3: [3, [2, 1, 0]], 4: [5, [2, 1, 1, 0]] },
  raps: { 3: [7, [3, 3, 2, 2, 1, 1, 0]], 4: [8, [4, 3, 3, 2, 2, 1, 1, 0]], 5: [7, [3, 2, 2, 1, 1, 0]] },
};
// Carrot tops per row: lowest and highest point of the swell, and how far the root lifts them.
const PLUMES = { 3: [3, 6, 0], 4: [6, 9, 0], 5: [2, 5, 3] };
const SHADOW_W = { 1: 2, 2: 5, 3: 8, 4: 9, 5: 9 };
const isDense = (crop, stage) => crop === 'korn' || crop === 'raps' || (crop === 'morot' && stage === 1);

function seedRows(px, crop, r) {
  const seed = { korn: straw[3], morot: straw[2], potatis: path[2], sallad: cream[1], beta: path[3], raps: wood[1] }[crop];
  for (const v of [-0.25, 0.25]) for (let i = 0; i < 16; i++) {
    const x = OX - 8 - v * 16 + i, y = OY + ((i + 0.5) >> 1) - 4 + v * 8;
    px.set(x, y - 1, '#fcebaa38'); px.set(x, y, SHADE2);
    if (i % 4 === 1) { px.set(x, y, SHADE); px.set(x + 1, y, SHADE); px.set(x + ((r() * 2) | 0), y - 1, seed); }
  }
}

/** What sits on top of the finished row: flowers, tubers, carrot shoulders. */
function extras(px, crop, stage, row, { A, B, dry, bend, r }) {
  const at = (u) => [OX + (u - row) * 16, OY + (u + row) * 8].map(Math.round);
  if (crop === 'potatis' && stage === 4 && dry < 2) {
    const u = pick(r, [-0.35, -0.1, 0.15, 0.35]);
    for (const du of r() < 0.6 ? [u] : [u, u > 0 ? u - 0.45 : u + 0.45]) {
      const [x, y] = at(du);
      stamp(px, pick(r, POTATO_FLOWER), x + bend, y - rnd(r, 6, 8) + dry * 2, A, B, { edge: A[1] });
    }
  }
  if (crop === 'potatis' && stage === 5) for (const u of [-0.3, 0.2]) if (r() < 0.85) {
    const [x, y] = at(u + r() * 0.15);
    stamp(px, pick(r, ROOTS.tuber), x, y + 1, A, B, { edge: A[0] });
  }
  if (crop === 'morot' && stage === 5) for (const u of [-0.375, -0.04, 0.29]) {
    const [x, y] = at(u);
    stamp(px, pick(r, ROOTS.carrot), x, y + 1, A, B, { edge: A[0] });
  }
}

const memo = new Map();
export function cropSprite(crop, stage, { dry = 0, v = 0, sway = 0 } = {}) {
  if (stage < 1) dry = 0;
  if (stage < 2) sway = 0;
  const id = `${crop}|${stage}|${dry}|${v}|${sway}`;
  let s = memo.get(id);
  if (s) return s;
  const px = new Px(W, H), r = rng(`${crop}${stage}${v}`), bend = [0, 1, -1][sway];
  let A = greens(crop, dry);
  if (crop === 'potatis' && stage === 5) A = A.map((c, i) => mix(c, WILT[i], dry ? 0.3 : 0.45));     // the tops die back when the tubers are ready
  if (stage === 0) seedRows(px, crop, r);
  else {
    const dense = isDense(crop, stage), spots = dense ? DENSE : WIDE, hd = HEDGE[crop]?.[stage];
    const B = seconds(crop === 'potatis' && stage === 4 ? FLOWER : SECOND[crop], dry);
    const under = crop === 'korn' && stage === 5 ? (dry ? GOLDEN.map((c, i) => mix(c, WILT[i], dry * 0.25)) : GOLDEN) : A;
    // a one pixel nudge along the row, so plants do not sit on a perfect grid
    const at = spots.map(([x, y, row]) => { const n = stage > 1 ? rnd(r, -1, 1) : 0; return [OX + x + n, OY + y + (n > 0 && y % 2 ? 1 : 0), row]; });
    for (const [x, y] of at) groundShade(px, x, y, dense ? 3 : SHADOW_W[stage]);
    for (const row of [-0.25, 0.25]) {
      if (hd) hedge(px, row, Math.max(2, hd[0] - dry * (hd[0] > 5 ? 2 : 1)), under, hd[1], v * 7 + row * 4 + stage, { jag: stage < 4 ? 2 : 1, bend: hd[0] > 5 || stage === 2 ? bend : 0 });
      if (crop === 'morot' && PLUMES[stage]) {
        const [lo, hi, lift] = PLUMES[stage];
        plumes(px, row, Math.max(2, lo - dry), Math.max(3, hi - dry * 1.5), A, v * 7 + row * 4, { lift, bend, dry });
      }
      const mine = at.filter((p) => p[2] === row), st = { A, B, dry, bend, r };
      for (const [x, y] of mine) {
        if (stage === 1) stamp(px, pick(r, SPROUT[crop]), x, y, A, [PAL.pink[2]]);
        else GROW[crop][stage]?.(px, x, y, st);
      }
      extras(px, crop, stage, row, st);
    }
  }
  s = px.sprite(OX, OY);
  memo.set(id, s);
  return s;
}

// ---- after the harvest -----------------------------------------------------
/** Stubble and leftovers on one tile. v 0..3. */
export function harvestedSprite(crop, v = 0) {
  const id = `skord|${crop}|${v}`;
  if (memo.has(id)) return memo.get(id);
  const px = new Px(W, H), r = rng(id), A = greens(crop, 1);
  const at = (u, row) => [OX + Math.round((u - row) * 16), OY + Math.round((u + row) * 8)];
  for (const row of [-0.25, 0.25]) {
    if (crop === 'korn' || crop === 'raps') {
      const S = crop === 'korn' ? [straw[0], straw[1], straw[2], straw[3]] : [wood[1], dryR[1], dryR[2], leaf[4]];
      for (let i = 0; i < 16; i++) {
        const [x, y] = at((i + 0.5) / 16 - 0.5, row);
        px.set(x, y + 1, SHADE); px.set(x + 1, y + 1, SHADE2);
        if (i % 4 === 3 || r() < (crop === 'korn' ? 0.12 : 0.4)) continue;
        const h = rnd(r, 2, crop === 'korn' ? 3 : 4);
        for (let k = 0; k < h; k++) px.set(x, y - k, S[k === h - 1 ? 3 : k === 0 ? 0 : i % 2 ? 1 : 2]);
      }
      if (r() < 0.7) { const [x, y] = at(r() * 0.7 - 0.35, row + 0.2); px.line(x - 2, y, x + 2, y - 1, S[2]); px.set(x + 2, y - 1, S[3]); }
    } else {
      for (const u of [-0.25, 0.25]) {
        const [x0, y] = at(u, row), x = x0 + rnd(r, -1, 1);
        if (crop === 'sallad') {
          groundShade(px, x, y, 4);
          stamp(px, pick(r, [['4.55.3', '.4dd43', '.3cc3.'], ['.455..', '4ddc43', '..cc3.']]), x, y, A, [0, 0, cream[1], cream[3]]);
          continue;
        }
        // an open hole where the root was lifted, with the earth thrown up beside it
        px.text(x - 3, y - 1, ['.ss..l', 'ssssl.', '.sssl.'], { s: '#1a183870', l: '#fcebaa40' });
        const k = r();
        if (k < 0.55) stamp(px, pick(r, [['.44.3', '4334.'], ['4.43.', '.334.'], ['..443', '433..']]), x + rnd(r, -3, 4), y + rnd(r, 0, 2), A);
        else if (k < 0.7) stamp(px, [['.dc', 'dcb']][0], x + 3, y + 1, A, SECOND[crop]);
      }
    }
  }
  const s = px.sprite(OX, OY);
  memo.set(id, s);
  return s;
}

// ---- produce ---------------------------------------------------------------
const PRODUCE = {
  korn: ['.e....e....e..', '.d.e.ed..e.d..', '.ed.e.e.e.de..', '.dcd.ede.dcd..', '.edc.dcd.cde..', '..dcdedcdcd...', '..cdcdcdcdc...', '...cdccdcc....', '....bcbcb.....', '....53331.....', '....bcbcb.....', '...bcb.bcb....', '..bc.b.b.cb...'],
  morot: ['........44.4..', '.....4.454.54.', '......4454454.', '.......434543.', '.....ddc3433..', '....ddddc334..', '...eedddcc....', '..eedddcdc....', '..ddbddccb....', '.dddddbcb.....', '.ddcdccb......', '.dcbccb.......', 'ddccb.........', 'cb............'],
  potatis: ['....ccdd......', '..cdeedddc....', '.cdeedddddc...', '.deeddddbdcb..', 'cdedddddddcb..', 'cddddbdddccb..', 'cdddddddccbb..', 'cddbddddcbddc.', '.cddddccbdeddc', '.bccddccdedddc', '..bbccbcddbdcb', '....bbbcdddccb', '.......bcccbb.', '........bbb...'],
  sallad: ['.....5455.....', '...54455445...', '..5445ff5445..', '.5445ffff5444.', '.445fff5f5345.', '5454ff5ff54354', '4545f55f545345', '5354ff5ff5354.', '.4534555443543', '.54433443344..', '..5443333443..', '...43322334...', '.....2222.....'],
  beta: ['...44..44.4...', '..4453.45454..', '..34534544533.', '...345345333..', '....345354....', '.....ddcd.....', '...eedddddc...', '..eedddddddc..', '..edddddddcc..', '..ddddcddccb..', '...ddddddcb...', '....cdddcb....', '.....dccb.....', '......cb......'],
  raps: ['....ee..ee....', '...eddeeddd...', '...ddcddcdc...', '.eeedddcddcee.', 'eddddcc.dceddd', 'ddcdddeedddcdc', '.dddcedddcdcc.', '..cc.ddcdc.c..', '.....cdcc3....', '......44.3....', '..44..33433...', '.44433334.....', '...2333.......', '.....3........'],
};
/** Fresh, saturated tones for things that have left the ground. */
const produceTones = (crop) => {
  const A = crop === 'korn' ? PAL.red.concat(PAL.red[4]) : GREEN[crop].slice(), B = (SECOND[crop] || HEART).slice();
  if (crop !== 'korn' && crop !== 'raps') B[5] = straw[4];
  if (crop === 'beta') B[1] = path[1];
  return [A, B];
};
/** One picked item, 16 x 16 with outline: pops out of the ground at harvest and is the crop's icon. */
export function producePx(crop) {
  const px = new Px(16, 16), rows = PRODUCE[crop], [A, B] = produceTones(crop);
  stamp(px, rows, 8, rows.length > 13 ? 14 : 14, A, B);
  return px.outline();
}
export function cropIconSprite(crop) {
  const id = `ikon|${crop}`;
  if (!memo.has(id)) memo.set(id, producePx(crop).sprite(8, 15));
  return memo.get(id);
}

const HEAP = {
  morot: [['.44.4..', '4454543', '.34543.', '..ddc..', '.edddcb', '.ddccb.', '..dcb..'], ['..4.44.', '.454544', '..3433.', '.eddc..', '.dddccb', '..dccb.', '...cb..']],
  morotBar: [['..ddd..', '.edddcb', 'eddccb.', 'ddcb...'], ['.ddd...', 'edddcb.', '.dddccb', '..dccb.']],
  betaBar: [['..ddd..', '.eeddc.', 'eddddcb', 'ddddccb', '.cdcb..'], ['..eed..', '.eeddc.', 'edddccb', 'dddcccb', '..ccb..']],
  potatis: [['.cddc.', 'ceeddb', 'deddcb', 'cddccb', '.bbbb.'], ['.cdd..', 'cedddc', 'cddddb', '.cdcbb', '..bb..']],
  sallad: [['..4554..', '.45ff544', '45fff553', '4f5ff544', '45455433', '.344332.'], ['..4554..', '4455ff54', '45ff5f43', '345fff54', '44545543', '.334332.']],
  beta: [['4.44.43', '3453453', '..353..', '.eeddc.', 'eddddcb', 'ddddccb', '.cdcb..'], ['.44.44.', '.354353', '..353..', '.eeddc.', 'edddccb', 'dddcccb', '..ccb..']],
};
/** Harvest standing in the yard: a crate for roots and salad, a sack for grain and rape seed. About 24 px. */
export function yieldPile(crop) {
  const id = `hog|${crop}`;
  if (memo.has(id)) return memo.get(id);
  const px = new Px(34, 36), r = rng(id), [A, B] = produceTones(crop);
  let s;
  if (HEAP[crop]) {
    const ox = 17, oy = 16, w = 0.72, h = 8, x0 = -w / 2;
    const plank = (hi, lo) => (u, k) => (u < 2 || u > 9 ? wood[hi] : k % 4 === 3 ? wood[0] : k % 4 === 0 ? wood[hi] : wood[lo]);
    box(px, ox, oy + 6, x0, x0, 0, w, w, h, { top: wood[0], left: plank(4, 3), right: plank(3, 2) });
    const load = new Px(34, 36), top = oy + 6 - h;
    const place = (dx, dy) => stamp(load, pick(r, (dy > -2 && HEAP[`${crop}Bar`]) || HEAP[crop]), ox + dx, top + dy, A, B, { edge: crop === 'sallad' ? GREEN.sallad[1] : crop === 'beta' ? GREEN.beta[1] : crop === 'morot' ? orange[0] : wood[1] });
    for (const [dx, dy] of [[0, -2], [-5, 0], [5, 0], [-7, 2], [7, 2], [0, 1], [-1, -4], [-4, 4], [4, 4], [0, 6]]) place(dx, dy);
    // the near rim of the crate covers the bottom of the load
    load.map((x, y) => (y > top + 5 - Math.abs(x + 0.5 - ox) / 2 + 0.5 ? 0 : undefined));
    px.blit(load, 0, 0);
    px.outline();
    s = px.sprite(ox, oy + 6);
  } else {
    const cx = 16, base = 31, C = [wood[1], wood[2], path[1], path[2], path[3], path[4]];
    // a jute sack: slumped body, rolled rim, heap of seed
    px.poly([[cx - 8, base - 17], [cx + 8, base - 17], [cx + 10, base - 8], [cx + 10, base - 2], [cx + 7, base], [cx - 7, base], [cx - 10, base - 2], [cx - 10, base - 8]], (x, y) => {
      const l = (cx - x) / 10 * 0.8 + (base - 10 - y) / 14 * 0.6, fold = (x + (y >> 2)) % 6 === 0 && y < base - 7;
      return C[Math.max(1, Math.min(5, Math.round(3.4 + l * 1.7) - (fold ? 1 : 0)))];
    });
    const seed = crop === 'korn' ? [straw[1], straw[2], straw[3], straw[4]] : [PAL.ink, wood[0], wood[1], PAL.stone[1]];
    px.ellipse(cx, base - 17, 8.5, 4.5, C[1]);
    px.ellipse(cx, base - 18, 7.5, 5, (a, b, x, y) => seed[b < -0.2 - a * 0.3 ? ((x * 2 + y) % 5 ? 2 : 3) : (x + y * 2) % 4 ? 1 : crop === 'korn' ? 0 : 2]);
    for (let x = cx - 9; x <= cx + 8; x++) {                                  // front of the rolled rim
      const a = (x + 0.5 - cx) / 9, y = Math.round(base - 17 + Math.sqrt(Math.max(0, 1 - a * a)) * 4);
      px.set(x, y, C[a < 0.2 ? 5 : 4]); px.set(x, y + 1, C[a < 0.4 ? 4 : 3]); px.set(x, y + 2, C[1]);
    }
    if (crop === 'korn') { stamp(px, EAR_RIPE[0], cx - 1, base - 3, A, B); stamp(px, EAR_RIPE[1], cx + 3, base - 4, A, B); }
    else stamp(px, RAPS_BLOOM[2], cx, base - 4, leaf, B, { edge: yellow[1] });
    px.outline();
    s = px.sprite(cx, base - 4);
  }
  s.shadow = blobShadow(13, 6);
  memo.set(id, s);
  return s;
}

/** Marker for an empty field: a stake with a seed packet, standing in a newly raked patch. */
export function sowMarkSprite() {
  if (memo.has('sa')) return memo.get('sa');
  const px = new Px(20, 28);
  const L = { a: wood[2], b: wood[3], c: wood[4], w: cream[2], W: cream[3], v: cream[1], u: cream[0], g: leaf[3], h: leaf[4], k: leaf[5], d: leaf[2], y: yellow[3], o: orange[2], s: PAL.soilWet[3], S: PAL.soilWet[4], t: PAL.soilWet[2] };
  px.text(3, 1, [
    '.WWWWWWWWWWWv.', '.WooooooooooV.'.replace('V', 'v'), '.WwwwwwwwwwwvU'.replace('U', '.'), '.Wwhkw.wkhwwv.'.replace('w.w', 'www'), '.Wwghkwkhgwwv.', '.Wwwghkhgwwwv.',
    '.WwwwwdgwwwwV.'.replace('V', 'v'), '.WwwwwdwwwwwV.'.replace('V', 'v'), '.WwtsSdsSstwv.', '.WwwttttttwwV.'.replace('V', 'v'), '.vvvvvvvvvvvu.',
    '.....cba......', '.....cba......', '.....cba......', '.....cba......', '.....cba......', '...SScbaSs....', '..SSsssssstt..', '...tssssttt...'], L);
  px.outline();
  const s = px.sprite(10, 18);
  s.shadow = blobShadow(8, 3);
  memo.set('sa', s);
  return s;
}

// ---- contact sheet ---------------------------------------------------------
/** A 6 x 5 tile field on bare soil. get(v) -> sprite. */
function fieldSample(get, wet = 1) {
  const nx = 6, ny = 5, w = (nx + ny) * 16 + 8, h = (nx + ny) * 8 + 34, c = makeCanvas(w, h), g = c.getContext('2d');
  const soil = wet ? PAL.soilWet : PAL.soilDry, px = new Px(w, h), ox = ny * 16 + 4, oy = 26;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sx = x + 0.5 - ox, sy = y + 0.5 - oy, tx = sx / 32 + sy / 16, ty = sy / 16 - sx / 32;
    if (tx < 0 || ty < 0 || tx >= nx || ty >= ny) continue;
    const f = (ty * 2) % 1;
    px.set(x, y, soil[f < 0.12 || f > 0.9 ? 1 : f < 0.5 ? 3 : 2]);
  }
  g.drawImage(px.toCanvas(), 0, 0);
  for (let d = 0; d < nx + ny; d++) for (let y = 0; y < ny; y++) {
    const x = d - y;
    if (x < 0 || x >= nx) continue;
    const p = iso(x + 0.5, y + 0.5);
    drawSprite(g, get((noise2(x, y, 5) * 4) | 0), ox + p.x, oy + p.y);
  }
  return { img: c, ox, oy };
}
export function catalog() {
  const out = [];
  for (const c of CROPS) out.push({ name: `sak ${c}`, sprite: cropIconSprite(c) }, { name: `låda ${c}`, sprite: yieldPile(c) });
  out.push({ name: 'såmärke', sprite: sowMarkSprite() });
  for (const c of CROPS) {
    for (let s = 0; s < 6; s++) out.push({ name: `falt ${c} ${s}`, sprite: fieldSample((v) => cropSprite(c, s, { v })) });
    out.push({ name: `falt ${c} stubb`, sprite: fieldSample((v) => harvestedSprite(c, v), 0) });
    for (const s of [2, 4, 5]) for (const dry of [1, 2]) out.push({ name: `falt ${c} ${s} torr${dry}`, sprite: fieldSample((v) => cropSprite(c, s, { v, dry }), 0) });
    for (let s = 0; s < 6; s++) out.push({ name: `planta ${c} ${s}`, sprite: cropSprite(c, s) });
  }
  return out;
}
