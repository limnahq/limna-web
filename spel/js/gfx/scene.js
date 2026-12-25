// The stage. Takes the world object from the simulation (or tests/mockworld.js)
// and shows it: terrain, fields, everything that stands or moves, water, light,
// and on top the plan route, markers and speech bubbles.
//
// Two canvases. `buf` holds the visible world at art resolution, one pixel per
// art pixel. It is blown up onto the page canvas by nearest neighbour, shifted
// by whole device pixels, which gives smooth panning without a blurry pixel
// anywhere. Overlays are drawn after that, so the night never dims them.
//
// Positions in world.* are tiles with fractions: the middle of tile (3, 4) is
// (3.5, 4.5). See _verktyg/spel/KONTRAKT.md for the API.

import { drawSprite, iso, makeCanvas, noise2, Px, unIso } from './px.js';
import { PAL } from './palette.js';
import { createTerrain } from './terrain.js';
import { createFx, grade } from './fx.js';
import * as Crops from './crops.js';
import * as Bld from './buildings.js';
import * as Veh from './vehicles.js';
import * as Nat from './nature.js';
import { icon } from './icons.js';
import { attachGestures, createCamera } from './camera.js';
import { carInfo, createTraffic, LANE, ROAD_Y } from './traffic.js';
import { BENCH, createAmbient } from './ambient.js';
import { BUILDINGS, BUOY_SPOT, FIELDS, JETTY, NEIGHBOUR_FIELD, POND, SPOTS, YARD, fieldAt, fieldById, groundAt, pondBed, roadAt, route } from '../data/map.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const near = (a, b, k) => a + (b - a) * k;
const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
const PULL = { 'x+': 0, 'y+': 1, 'x-': 2, 'y-': 3 };

// Things that always stand on the farm: [kind, x, y, hit id]. (x, y) = middle of the footprint.
const PROPS = [
  ['brygga', JETTY.x, JETTY.y, 'matsticka'],
  ['skylt', 22.3, 41.6, 'skylt'],
  ['postlada', 25.55, 42.15, 'postlada'],
  ['bank', BENCH.x, BENCH.y - 0.12, 'bank'],
  ['vattenpost', 27.35, 30.5, 'vattenpost'],
];
const CROWN = { bok: 1.5, ek: 1.7, lind: 1.4, bjork: 0.9, gran: 0.9, tall: 0.8, pil: 1.1, hagtorn: 1, syren: 0.8, appletrad: 1 };   // tiles of shade
const OWNED = { butik: 'butik', bikupor: 'bikupor', hons: 'honshus', flagga: 'flagga', majstang: 'majstang', brunn: 'brunn', skjul: 'skjul' };

// ---- sprites that may not exist yet ---------------------------------------------
const missing = new Set();
function veh(kind, dir, opt) {
  if (missing.has(kind)) return null;
  try { return Veh.vehicle(kind, dir, opt); } catch { missing.add(kind); return null; }
}
function bld(kind, opt) {
  if (missing.has(kind)) return null;
  try { return Bld.building(kind, opt); } catch { missing.add(kind); return null; }
}

// ---- pixel letters ------------------------------------------------------------------
// Rows top to bottom, bottom row on the baseline; a leading digit = rows below it.
const GLYPHS = {
  a: '.##. ...# .### #..# .###', b: '#... #... ###. #..# #..# #..# ###.', c: '.### #... #... #... .###', d: '...# ...# .### #..# #..# #..# .###',
  e: '.##. #..# #### #... .###', f: '.## #.. ### #.. #.. #.. #..', g: '2.### #..# #..# #..# .### ...# ###.', h: '#... #... ###. #..# #..# #..# #..#',
  i: '# . # # # # #', j: '2.# .. .# .# .# .# .# .# #.', k: '#... #... #..# #.#. ##.. #.#. #..#', l: '# # # # # # #',
  m: '####. #.#.# #.#.# #.#.# #.#.#', n: '###. #..# #..# #..# #..#', o: '.##. #..# #..# #..# .##.', p: '2###. #..# #..# #..# ###. #... #...',
  q: '2.### #..# #..# #..# .### ...# ...#', r: '#.# ##. #.. #.. #..', s: '.### #... .##. ...# ###.', t: '.#. .#. ### .#. .#. .#. .##', u: '#..# #..# #..# #..# .###',
  v: '#.# #.# #.# #.# .#.', w: '#.#.# #.#.# #.#.# #.#.# .#.#.', x: '#.# #.# .#. #.# #.#', y: '2#..# #..# #..# #..# .### ...# ###.', z: '#### ...# .##. #... ####',
  å: '.##. .##. .... .##. ...# .### #..# .###', ä: '#..# .... .##. ...# .### #..# .###', ö: '#..# .... .##. #..# #..# #..# .##.', é: '..#. .#.. .... .##. #..# #### #... .###', ü: '#..# .... #..# #..# #..# #..# .###',
  A: '.##. #..# #..# #### #..# #..# #..#', B: '###. #..# #..# ###. #..# #..# ###.', C: '.### #... #... #... #... #... .###', D: '###. #..# #..# #..# #..# #..# ###.',
  E: '#### #... #... ###. #... #... ####', F: '#### #... #... ###. #... #... #...', G: '.### #... #... #.## #..# #..# .###', H: '#..# #..# #..# #### #..# #..# #..#',
  I: '### .#. .#. .#. .#. .#. ###', J: '..## ...# ...# ...# ...# #..# .##.', K: '#..# #..# #.#. ##.. #.#. #..# #..#', L: '#... #... #... #... #... #... ####',
  M: '#...# ##.## #.#.# #.#.# #...# #...# #...#', N: '#...# ##..# ##..# #.#.# #..## #..## #...#', O: '.##. #..# #..# #..# #..# #..# .##.', P: '###. #..# #..# ###. #... #... #...',
  Q: '.##. #..# #..# #..# #..# #.#. .#.#', R: '###. #..# #..# ###. #.#. #..# #..#', S: '.### #... #... .##. ...# ...# ###.', T: '##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..',
  U: '#..# #..# #..# #..# #..# #..# .##.', V: '#...# #...# #...# .#.#. .#.#. .#.#. ..#..', W: '#...# #...# #...# #.#.# #.#.# ##.## #...#', X: '#..# #..# .##. .##. .##. #..# #..#',
  Y: '#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..', Z: '#### ...# ..#. ..#. .#.. #... ####', Å: '.##. .... .##. #..# #..# #### #..# #..# #..#', Ä: '#..# .... .##. #..# #..# #### #..# #..# #..#', Ö: '#..# .... .##. #..# #..# #..# #..# #..# .##.',
  0: '.##. #..# #..# #..# #..# #..# .##.', 1: '.#. ##. .#. .#. .#. .#. ###', 2: '.##. #..# ...# ..#. .#.. #... ####', 3: '###. ...# ...# .##. ...# ...# ###.', 4: '#..# #..# #..# #### ...# ...# ...#',
  5: '#### #... ###. ...# ...# #..# .##.', 6: '.##. #... #... ###. #..# #..# .##.', 7: '#### ...# ..#. ..#. .#.. .#.. .#..', 8: '.##. #..# #..# .##. #..# #..# .##.', 9: '.##. #..# #..# .### ...# ...# .##.',
  '.': '#', ',': '1# #', '!': '# # # # # . #', '?': '.##. #..# ...# ..#. .#.. .... .#..', '-': '### ... ...', '–': '##### ..... .....', ':': '# . . #', ';': '1# . . # #', '+': '..#.. ..#.. ##### ..#.. ..#.. .....',
  '%': '#..# ...# ..#. ..#. .#.. #... #..#', '/': '..# ..# .#. .#. .#. #.. #..', '(': '.# #. #. #. #. #. .#', ')': '#. .# .# .# .# .# #.', '"': '#.# #.# ... ... ... ... ...', "'": '# # . . . . .',
  '…': '#.#.#', '°': '.#. #.# .#. ... ... ... ...', '×': '#.# .#. #.# ...', '=': '### ... ### ...', '&': '.#.. #.#. .#.. #.#. #..# #..# .##.',
};
const SAME = { '”': '"', '“': '"', '’': "'", '‘': "'", '—': '–', '−': '–', '\u00a0': ' ', x: 'x' };
const glyph = new Map();
for (const [c, src] of Object.entries(GLYPHS)) {
  const down = /\d/.test(src[0]) ? +src[0] : 0, rows = (down ? src.slice(1) : src).split(' ');
  glyph.set(c, { rows, w: rows[0].length, top: 9 + down - rows.length });
}
const LINE = 12;                                           // two rows of accents, seven of letter, two below, one of air
const getGlyph = (c) => glyph.get(SAME[c] || c) || (c === ' ' ? null : glyph.get('?'));
const textWidth = (s, air = 1) => { let w = 0; for (const c of s) w += c === ' ' ? 3 : getGlyph(c).w + air; return Math.max(0, w - air); };
function putText(px, s, x, y, colour, air = 1) {
  for (const c of s) {
    if (c === ' ') { x += 3; continue; }
    const q = getGlyph(c);
    q.rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') px.set(x + i, y + q.top + j, typeof colour === 'function' ? colour(q.top + j) : colour); });
    x += q.w + air;
  }
}
const textMemo = new Map();
/** Outlined text with a small drop shadow, as a canvas. */
function label(s, colour = PAL.cream[3], ink = PAL.ink) {
  const id = `${s}|${typeof colour === 'function' ? colour.id : colour}`;
  let c = textMemo.get(id);
  if (!c) {
    if (textMemo.size > 200) textMemo.clear();
    const w = textWidth(s, 2), a = new Px(w + 2, LINE + 3);
    putText(a, s, 1, 1, colour, 2);
    a.outline(ink);
    for (let y = a.h - 1; y > 0; y--) for (let x = 0; x < a.w; x++) if (!a.has(x, y) && a.has(x, y - 1)) a.set(x, y, '#1a183866');
    c = a.toCanvas();
    textMemo.set(id, c);
  }
  return c;
}
const GOLD = (y) => (y < 5 ? PAL.gold[3] : y < 7 ? PAL.yellow[3] : PAL.yellow[2]); GOLD.id = 'gold';
const RISE = [PAL.cream[3], PAL.yellow[4], PAL.yellow[3], PAL.orange[3], PAL.orange[2], PAL.red[3]];

function wrap(text, max) {
  const lines = [];
  let line = '';
  for (const word of String(text).split(/\s+/)) {
    const next = line ? line + ' ' + word : word;
    if (line && textWidth(next) > max) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}
/** Paper bubble without its tail. */
function bubble(text, max) {
  let lines = wrap(text, max);
  for (let m = max - 6; lines.length > 1 && m > 50; m -= 6) { const l = wrap(text, m); if (l.length > lines.length) break; lines = l; }   // even lines, no lonely last word
  const w = Math.max(...lines.map((l) => textWidth(l))) + 15, h = lines.length * LINE + 9;
  const px = new Px(w + 2, h + 3), P = PAL.cream;
  px.rect(3, 0, w - 6, h, PAL.ink).rect(1, 1, w - 2, h - 2, PAL.ink).rect(0, 3, w, h - 6, PAL.ink);
  px.rect(3, 1, w - 6, h - 2, P[3]).rect(2, 2, w - 4, h - 4, P[3]).rect(1, 3, w - 2, h - 6, P[3]);
  px.rect(3, h - 3, w - 6, 2, P[1]).rect(2, h - 4, 1, 2, P[1]).rect(w - 3, 4, 1, h - 7, P[2]).rect(w - 2, 3, 1, h - 6, P[1]);
  for (let y = px.h - 1; y > 1; y--) for (let x = px.w - 1; x > 1; x--) if (!px.has(x, y) && px.has(x - 1, y - 2)) px.set(x, y, '#1a183844');
  lines.forEach((l, i) => putText(px, l, 8, 4 + i * LINE, PAL.wood[0]));
  return { img: px.toCanvas(), w, h };
}
const tail = (() => { const p = new Px(9, 7); p.poly([[0, 0], [9, 0], [4.5, 7]], PAL.ink).poly([[1.5, 0], [7.5, 0], [4.5, 5]], PAL.cream[1]).rect(2, 0, 5, 1, PAL.cream[3]); return p.toCanvas(); });
let tailImg = null;

const flagMemo = new Map();
/** Number flag for the plan route, pole at (2, 25). */
function flag(n) {
  if (!flagMemo.has(n)) {
    const s = String(n), w = Math.max(15, textWidth(s) + 11), p = new Px(w + 4, 28);
    p.rect(3, 3, w - 3, 13, PAL.limna[3]).rect(3, 3, w - 3, 2, PAL.limna[4]).rect(3, 13, w - 3, 3, PAL.limna[2]);
    p.clear(w - 1, 3).clear(w - 1, 15).rect(2, 1, 1, 24, PAL.wood[4]).rect(1, 1, 1, 24, PAL.wood[5]);
    putText(p, s, 3 + Math.round((w - 3 - textWidth(s)) / 2), 3, PAL.cream[3]);
    p.outline();
    flagMemo.set(n, p.toCanvas());
  }
  return flagMemo.get(n);
}
const plates = new Map();
/** Icon on a small round paper plate with a pointer. */
function plate(name) {
  if (!plates.has(name)) {
    const p = new Px(26, 30);
    p.ellipse(13, 12.5, 12, 11.5, PAL.ink).poly([[8, 22], [18, 22], [13, 29]], PAL.ink);
    p.ellipse(13, 12.5, 11, 10.5, PAL.cream[1]).ellipse(12.5, 12, 10.5, 9.8, PAL.cream[3]).poly([[10, 21], [16, 21], [13, 26]], PAL.cream[1]);
    const c = p.toCanvas();
    c.getContext('2d').drawImage(icon(name), 5, 4);
    plates.set(name, c);
  }
  return plates.get(name);
}

const frames = new Map();
/** Dashed corner frame around a w x h tile field, in art px. step 0..2 opens it a little. */
function outlineOf(w, h, step) {
  const id = `${w}|${h}|${step}`;
  if (!frames.has(id)) {
    const m = 6, p = new Px((w + h) * 16 + m * 2, (w + h) * 8 + m * 2 + 2), ox = h * 16 + m, oy = m, e = 0.06 + step * 0.07;
    const P = (x, y) => [ox + (x - y) * 16, oy + (x + y) * 8];
    const c = [[-e, -e], [w + e, -e], [w + e, h + e], [-e, h + e]];
    for (const [dy, col] of [[1, PAL.ink], [0, PAL.cream[3]]]) c.forEach((a, i) => {
      const b = c[(i + 1) % 4], [ax, ay] = P(...a), [bx, by] = P(...b), n = Math.abs(bx - ax) / 2;
      for (let k = 0; k <= n; k++) {
        const end = Math.min(k, n - k) < 13, x = Math.round(ax + ((bx - ax) * k) / n), y = Math.round(ay + ((by - ay) * k) / n);
        if (end || k % 8 < 4) p.rect(x - 1, y + dy, 2, end ? 2 : 1, end && !dy ? PAL.gold[2] : col);
      }
    });
    frames.set(id, { img: p.toCanvas(), ox, oy });
  }
  return frames.get(id);
}

// =====================================================================================
export function createScene(canvas, { onTap = () => {}, onSweep = () => {}, onSweepEnd = () => {}, onSound = null, reduced = false } = {}) {
  const out = canvas.getContext('2d', { alpha: false });
  const terrain = createTerrain({ reduced });
  const fx = createFx({ reduced });
  const cam = createCamera(terrain.bounds, { reduced });
  const buf = makeCanvas(2, 2), g = buf.getContext('2d', { alpha: false });
  const sound = (name, x = 26, n = 1) => onSound?.(name, clamp((iso(x, 30).x - cam.x) / 400, -1, 1), n);
  const traffic = createTraffic({ sound });

  let world = null, T = 0, view = { x: 0, y: 0, w: 1, h: 1, z: 1, dx: 0, dy: 0 }, day = 0, night = 0;
  let selected = null, selT = 0, planRoute = null, markers = [];
  const stats = { ms: 0, avg: 0, worst: 0, items: 0, parts: {} };

  // ---- drawing ahead of time ----------------------------------------------------------
  // Every sprite is painted by code the first time it is asked for. A few at a time
  // behind the loading screen, the rest in quiet moments, so nobody notices.
  const urgent = [], idle = [];
  let urgentN = 1;
  function work(jobs, ms) {
    const until = performance.now() + ms;
    while (jobs.length && performance.now() < until) { try { jobs.shift()(); } catch { /* the drawing falls back by itself */ } }
    return !jobs.length;
  }
  let loaded = false, waited = 0, veil = 1, shown = null, tellReady;
  const whenReady = new Promise((ok) => { tellReady = ok; });
  /** One step of getting the first view (or a new season) ready. Sprites first, they decide where the ground is shaded. */
  function prepare(ms) {
    const until = performance.now() + ms;
    if (!setStage(ms)) return 0.4 * (1 - urgent.length / urgentN);
    g.setTransform(1, 0, 0, 1, -view.x, -view.y);
    terrain.draw(g, view, world, T);
    const left = Math.max(1, until - performance.now()), part = terrain.preload?.(left) ?? terrain.warm?.(left) ?? 1, done = shown ? part >= 1 : part > 0 && (terrain.ready?.(view) ?? true);   // a new season repaints everything, or summer shows through
    if (done || ++waited > 600) { loaded = true; waited = 0; shown = world.season; tellReady(); return 1; }
    return 0.45 + 0.53 * Math.min(1, Math.max(part * 2, 1 - Math.pow(0.8, waited)));
  }

  // ---- size -----------------------------------------------------------------------
  let devW = 0, devH = 0, dirty = true;
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver((list) => {
    const b = list[0].devicePixelContentBoxSize?.[0];
    if (b) { devW = b.inlineSize; devH = b.blockSize; }
    dirty = true;
  }) : null;
  if (ro) { try { ro.observe(canvas, { box: 'device-pixel-content-box' }); } catch { ro.observe(canvas); } }
  let lastDpr = 0;
  function size() {
    const dpr = window.devicePixelRatio || 1;
    if (!dirty && dpr === lastDpr) return;
    const cw = canvas.clientWidth || innerWidth, ch = canvas.clientHeight || innerHeight;
    let w = Math.round(cw * dpr), h = Math.round(ch * dpr);
    if (Math.abs(devW - w) <= 2 && Math.abs(devH - h) <= 2) { w = devW; h = devH; }     // the browser knows the exact pixels
    lastDpr = dpr; dirty = false;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    cam.resize(w, h, dpr);
  }
  const onWin = () => { dirty = true; };
  window.addEventListener('resize', onWin);

  // ---- fields: tiles, what is cut, what is sown -------------------------------------
  const plots = [...FIELDS, NEIGHBOUR_FIELD].map((f) => {
    const { x, y, w, h } = f.rect, tiles = [];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const p = iso(x + i + 0.5, y + j + 0.5);
      tiles.push({ x: x + i + 0.5, y: y + j + 0.5, i, j, v: Math.floor(noise2(x + i, y + j, 7) * 4), wx: p.x, wy: p.y, k: x + y + i + j + 1, phase: noise2(x + i, y + j, 3), cut: false, bare: false });
    }
    tiles.sort((a, b) => a.k - b.k);
    return { id: f.id, f, tiles, was: null, stubble: null, cutN: 0, job: null, ended: false };
  });
  const plotById = Object.fromEntries(plots.map((p) => [p.id, p]));
  const resetCut = (p) => { for (const t of p.tiles) t.cut = false; p.cutN = 0; p.ended = false; };
  const stateOf = (id) => world.fields.find((f) => f.id === id);
  const ready = (id) => { const f = world && stateOf(id); return f && f.owned && f.ripe && f.crop && plotById[id].cutN < plotById[id].tiles.length && !plotById[id].job; };

  /** Another farm than a moment ago (new game, title screen, a loaded save): show it as it is, act out nothing. */
  let ownedN = 0;
  function jumped() {
    let changes = 0;
    for (const p of plots) if (p.was && p.id !== 'granne' && (stateOf(p.id)?.crop || null) !== (p.was.crop || null)) changes++;
    const less = world.owned.length < ownedN;
    ownedN = world.owned.length;
    if (!less && changes < 3) return;
    for (const p of plots) { p.was = p.job = p.stubble = null; resetCut(p); for (const t of p.tiles) t.bare = false; }
    rigs.clear(); carts.clear(); crates.length = 0; words.length = 0; says.clear();
    traffic.clear(true);
  }
  function followFields(dt) {
    for (const p of plots) {
      const s = p.id === 'granne' ? { crop: world.neighbour.crop, stage: world.neighbour.stage, dry: world.neighbour.dry } : stateOf(p.id);
      if (!s) continue;
      const was = p.was;
      if (was) {
        if (s.crop && s.crop !== was.crop) {                                 // something new in the ground
          if (!p.job) { resetCut(p); p.stubble = null; if (!was.crop && s.stage === 0 && p.id !== 'granne' && !cold) startJob(p, 'sa', s.crop); }
        } else if (!s.crop && was.crop && !p.job) {                          // harvested
          if (p.cutN > p.tiles.length / 2) {                                 // the finger did most of it
            for (const t of p.tiles) if (!t.cut) { t.cut = true; p.cutN++; pop(p, t, was.crop, p.cutN % 2 === 0); }
            p.stubble = was.crop;
          } else if (was.ripe && !cold) startJob(p, 'skorda', was.crop, was);
          else { p.stubble = was.ripe ? was.crop : null; if (!was.ripe) resetCut(p); }
        } else if (s.crop && !s.ripe && was.ripe) resetCut(p);
        if (s.crop && s.ripe && s.cut > 0 && !sweep && s.cut - p.cutN / p.tiles.length > 0.02) {   // cut by somebody else
          const want = Math.round(s.cut * p.tiles.length);
          for (const t of p.tiles) { if (p.cutN >= want) break; if (!t.cut) { t.cut = true; p.cutN++; } }
        }
      }
      if (!p.was) p.was = {};
      Object.assign(p.was, { crop: s.crop, stage: s.stage, dry: s.dry, ripe: s.ripe });
      if (p.job) runJob(p, dt);
    }
  }

  // ---- a machine working its way up and down the rows --------------------------------
  // The simulation says what was done; this shows somebody doing it.
  function startJob(p, kind, crop, was) {
    const { x, y, w, h } = p.f.rect, path = [], strips = Math.ceil(h / 2), gate = p.f.gate, fromLeft = gate.x < x + w / 2;
    for (let i = 0; i < strips; i++) {
      const yy = y + Math.min(h - 0.5, i * 2 + 1), ltr = (i % 2 === 0) === fromLeft;
      path.push([ltr ? x - 0.4 : x + w + 0.4, yy], [ltr ? x + w + 0.4 : x - 0.4, yy]);
    }
    let len = 0;
    const acc = [0];
    for (let i = 1; i < path.length; i++) acc.push(len += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    const boss = world.tractors.find((t) => t.job === (kind === 'sa' ? 'sa' : 'skorda'));
    p.job = { kind, crop, path, acc, len, s: 0, v: reduced ? len : len / (kind === 'sa' ? 3.2 : 3.6), stage: was?.stage ?? 0, dry: was?.dry ?? 0, boss: boss?.id, pop: 0 };
    if (kind === 'sa') { resetCut(p); for (const t of p.tiles) t.bare = true; }
    const [gx, gy] = path[0];
    for (let i = 0; i < 3; i++) fx.emit('damm', gx, gy, 0, { n: 3 });
    sound('traktor', gx);
  }
  const jobAt = (j, s) => {
    let i = 1;
    while (i < j.acc.length - 1 && j.acc[i] < s) i++;
    const a = j.path[i - 1], b = j.path[i], t = clamp((s - j.acc[i - 1]) / (j.acc[i] - j.acc[i - 1] || 1), -1, 1);
    const dx = b[0] - a[0], dy = b[1] - a[1];
    return { x: a[0] + dx * t, y: a[1] + dy * t, dir: Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3 };
  };
  function runJob(p, dt) {
    const j = p.job;
    j.s += j.v * dt;
    const at = jobAt(j, Math.min(j.len, j.s)), along = at.dir === 0 || at.dir === 2;
    j.at = at;
    for (const t of p.tiles) {
      if (along ? Math.abs(t.y - at.y) > 1.1 || (at.dir === 0 ? t.x > at.x : t.x < at.x) : Math.hypot(t.x - at.x, t.y - at.y) > 1) continue;
      if (j.kind === 'sa') t.bare = false;
      else if (!t.cut) { t.cut = true; p.cutN++; pop(p, t, j.crop, (j.pop++) % 2 === 0); }
    }
    j.dust = (j.dust || 0) - dt;
    if (j.dust <= 0) { j.dust = 0.09; fx.emit('damm', at.x - DX[at.dir] * 0.9, at.y - DY[at.dir] * 0.9, 0, { n: 1, soil: j.kind === 'sa' }); }
    if (j.s < j.len + 0.01) return;
    for (const t of p.tiles) { t.bare = false; if (j.kind !== 'sa' && !t.cut) { t.cut = true; p.cutN++; } }
    if (j.kind !== 'sa') p.stubble = j.crop;
    fx.emit('damm', at.x, at.y, 0, { n: 5 });
    p.job = null;
  }
  function drawJob(p) {
    const j = p.job, a = j.at;
    if (!a) return;
    const f = Math.floor(j.s * 5), back = (d) => jobAt(j, Math.max(-0.99, j.s - d));
    const combine = j.kind === 'skorda' && (j.crop === 'korn' || j.crop === 'raps') && veh('troska', a.dir, { frame: f });
    if (combine) { put(combine, a.x, a.y, 0, 'traktor', null); return; }
    const kind = j.kind === 'sa' ? 'saningsmaskin' : 'vagn', i = carInfo('traktor'), k = carInfo(kind);
    const q = back(i.hitch + k.tow), s = veh(kind, q.dir, { frame: f, variant: j.kind === 'sa' ? 0 : j.crop });
    if (s) put(s, q.x, q.y, 0, 'traktor', null);
    const tr = veh('traktor', a.dir, { frame: f });
    if (tr) put(tr, a.x, a.y, 0, 'traktor', null);
  }

  // ---- harvest by hand ----------------------------------------------------------------
  let sweep = null, combo = 0, comboT = 0;
  const cropIcon = (crop) => { try { return Crops.cropIconSprite?.(crop)?.img || icon(crop); } catch { return icon(crop); } };
  /** The money counter, in art px of the view: wherever the HUD has put it. */
  let purse = null;
  function purseAt() {
    const el = purse?.getBoundingClientRect ? purse : purse ? null : document.querySelector('.hud-smatt');
    let x, y;
    if (el) { const r = el.getBoundingClientRect(), c = canvas.getBoundingClientRect(); if (r.width) { x = r.left - c.left + Math.min(18, r.width / 2); y = r.top - c.top + r.height / 2; } } else if (purse) ({ x, y } = purse);
    if (x === undefined) { x = cam.w / cam.dpr / 2; y = 12; }
    return { x: Math.round((x * cam.dpr - view.dx) / view.z), y: Math.round((y * cam.dpr - view.dy) / view.z) };
  }
  function pop(p, t, crop, withIcon = true) {
    fx.emit('skord', t.x, t.y, 6, { to: withIcon ? purseAt() : null, crop, icon: withIcon ? cropIcon(crop) : null, n: withIcon ? 9 : 5, dust: false });
  }
  function cutNear(x, y) {
    const f = fieldAt(x, y);
    const p = f && plotById[f.id];
    if (!p || !ready(p.id)) return;
    const crop = stateOf(p.id).crop, before = p.cutN;
    for (const t of p.tiles) {
      if (t.cut || Math.hypot(t.x - x, t.y - y) > 0.92) continue;
      t.cut = true; p.cutN++; combo++; comboT = 1.1;
      pop(p, t, crop);
      sound('skord', t.x, combo);
    }
    if (p.cutN === before) return;
    sweep.fields.add(p.id);
    if (p.cutN >= p.tiles.length * 0.93) {                                   // the last corners come along by themselves
      for (const t of p.tiles) if (!t.cut) { t.cut = true; p.cutN++; combo++; pop(p, t, crop); }
      onSweep(p.id, 1);
      endSweep(p);
    } else onSweep(p.id, p.cutN / p.tiles.length);
  }
  function endSweep(p) { if (sweep?.fields.delete(p.id)) { p.ended = true; onSweepEnd(p.id); } }

  // ---- tractors ------------------------------------------------------------------------
  // The visible tractor runs along the trail of simulated positions a moment behind,
  // so jumps become driving and whatever it pulls can follow the same track.
  class Rig {
    constructor(t) { this.id = t.id; this.reset(t); this.dist = 0; this.smoke = 0; this.lat = 0; }
    reset(t) {
      const bx = DX[t.dir], by = DY[t.dir];
      this.pts = [{ x: t.x - bx * 5, y: t.y - by * 5, s: 0 }, { x: t.x, y: t.y, s: 5 }];
      this.s = this.head = 5; this.v = 0; this.x = t.x; this.y = t.y; this.dir = t.dir; this.moving = false;
    }
    push(x, y) {
      const l = this.pts[this.pts.length - 1], d = Math.hypot(x - l.x, y - l.y);
      if (d < 0.015) return;
      this.head += d;
      this.pts.push({ x, y, s: this.head });
    }
    follow(t, dt) {
      const l = this.pts[this.pts.length - 1], d = Math.hypot(t.x - l.x, t.y - l.y);
      if (d > 1.3) {                                                         // skipped ahead: drive there by road
        const r = route({ x: Math.floor(l.x), y: Math.floor(l.y) }, { x: Math.floor(t.x), y: Math.floor(t.y) });
        if (!r || (!t.moving && d > 6 && this.v < 0.1 && dt > 0 && T < 1)) { this.reset(t); return; }
        for (const p of r.slice(1, -1)) this.push(p.x + 0.5, p.y + 0.5);
      }
      this.push(t.x, t.y);
      const lag = this.head - this.s, was = this.s;
      this.s += Math.min(lag, Math.max(0, lag * (1 - Math.exp(-dt * 5)) + (lag > 0.02 ? 0.25 * dt : lag)));
      this.v = dt > 0 ? (this.s - was) / dt : 0;
      this.dist += this.s - was;
      this.moving = this.v > 0.12;
      while (this.pts.length > 3 && this.pts[1].s < this.s - 7) this.pts.shift();
      const p = this.at(this.s);
      if (this.moving) this.dir = p.dir; else if (lag < 0.03) this.dir = this.lastMove === this.head ? this.dir : t.dir;
      this.x = p.x; this.y = p.y;
      if (this.moving) this.lastMove = this.head;
    }
    raw(s) {
      const a = this.pts;
      let i = a.length - 1;
      while (i > 1 && a[i - 1].s > s) i--;
      const p = a[i - 1], q = a[i], t = q.s > p.s ? clamp((s - p.s) / (q.s - p.s), 0, 1) : 1;
      return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t, dx: q.x - p.x, dy: q.y - p.y };
    }
    /** Point on the trail with rounded corners and the right hand lane on asphalt. */
    at(s) {
      const r = clamp(this.head - s, 0.05, 0.95), a = this.raw(s - r), b = this.raw(Math.min(this.head, s + r)), m = this.raw(s);   // wide enough to iron out a one tile jog
      const dx = b.x - a.x, dy = b.y - a.y, still = Math.abs(dx) + Math.abs(dy) < 1e-3;
      const dir = still ? this.dir : Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3;
      const x = (a.x + b.x + m.x * 2) / 4, y = (a.y + b.y + m.y * 2) / 4;
      const lane = roadAt(Math.floor(x), Math.floor(y)) === 'asfalt' && dir % 2 === 0 ? (dir === 0 ? LANE : -LANE) : 0;
      return { x, y: y + lane, dir };
    }
    behind(d) { return this.at(this.s - d); }
  }
  const rigs = new Map();
  const carts = new Map();                                                   // smoothed `out` per machine
  /** Gate and reel are neighbours on the map, so a tractor that has let go rolls on until it stands clear. */
  function parked(t, r) {
    const near = (o, y, d) => Math.abs(o.x - t.x) < 1.7 && Math.abs(o.y - y) < d;
    if (t.moving || t.tow || !world.machines.some((m) => !m.towed && near(m, t.y, 1.5))) { r.bay = null; return t; }
    const key = t.x + ',' + t.y + world.machines.map((m) => m.field).join();
    if (r.bay?.key !== key) {
      const on = r.dir === 3 ? -1 : 1;
      const y = [on, -on].flatMap((k) => [1.8, 2.8, 3.8].map((d) => t.y + k * d)).sort((p, q) => Math.abs(p - t.y) - Math.abs(q - t.y))
        .find((y) => roadAt(Math.floor(t.x), Math.floor(y)) && !world.machines.some((m) => near(m, y, 1.7)) && ![...rigs.values()].some((o) => o !== r && near(o, y, 2.3)));
      r.bay = { key, y: y ?? t.y };
    }
    return { ...t, y: r.bay.y };
  }
  function followMachines(dt) {
    for (let t of world.tractors) {
      let r = rigs.get(t.id);
      if (!r) rigs.set(t.id, r = new Rig(t));
      t = parked(t, r);
      r.follow(t, dt);
      r.tow = t.tow; r.job = t.job;
      if (r.moving) {
        r.smoke -= dt * Math.min(3, r.v);
        if (r.smoke <= 0) {
          r.smoke = 0.35;
          const e = carInfo('traktor').exhaust?.[r.dir];
          const p = iso(r.x, r.y), q = e ? unIso(p.x + e.x, p.y + e.y + 14) : r;
          fx.emit('rok', q.x, q.y, 14, { dark: true, small: true });
          if (world.weather.rain < 0.1 && roadAt(Math.floor(r.x), Math.floor(r.y)) !== 'asfalt') { const b = r.behind(0.6); fx.emit('damm', b.x, b.y, 0, { n: r.v > 4 ? 3 : 1 }); }
        }
      }
    }
    for (const id of rigs.keys()) if (!world.tractors.some((t) => t.id === id)) rigs.delete(id);
    const all = [...world.machines, { id: 'granne', kind: 'kanon', field: 'granne', out: world.neighbour.out, spraying: world.neighbour.spraying }];
    for (const m of all) {
      let c = carts.get(m.id);
      if (!c) carts.set(m.id, c = { out: m.out || 0, turn: 0, on: 0 });
      const d = (m.out || 0) - c.out;
      c.out += clamp(d, -Math.max(0.35, Math.abs(d) * 6) * dt, Math.max(1.3, d * 5) * dt);   // out goes briskly, back at the pace of the pump
      if (d < -0.0005) c.turn += dt * 7;
      c.on = clamp(c.on + (m.spraying ? dt * 1.4 : -dt * 2.5), 0, 1);
      if (!m.towed && m.field) {
        placeCart(m, c);
        if (c.at !== m.field && !cold && c.rx) for (let i = 0; i < 3; i++) fx.emit('damm', c.rx, c.ry, 0, { n: 3 });   // set down with a thud
        c.at = m.field;
      } else c.at = null;
    }
  }
  /** Where the reel stands, where the cart is, and the water. */
  function placeCart(m, c) {
    const f = m.field === 'granne' ? NEIGHBOUR_FIELD : fieldById[m.field];
    if (!f) return;
    const dir = PULL[f.pull], along = dir % 2 === 0, len = (along ? f.rect.w : f.rect.h) - 0.6;
    c.rx = f.reel.x + 0.5; c.ry = f.reel.y + 0.5; c.dir = dir;
    if (m.kind === 'ramp') { if (along) c.ry = f.rect.y + f.rect.h / 2; else c.rx = f.rect.x + f.rect.w / 2; }
    const reach = 1.05 + c.out * (len - 0.55);
    c.x = c.rx + DX[dir] * reach; c.y = c.ry + DY[dir] * reach;
    if (m.spraying || c.on > 0) {
      const ramp = m.kind === 'ramp', n = !ramp && Veh.nozzle ? safeNozzle(dir) : null, q = n ? iso(c.x, c.y) : null, at = n ? unIso(q.x + n.x, q.y + (n.y || 0) + (n.z || 0)) : { x: c.x, y: c.y };
      const near = ramp ? null : { x: at.x, y: at.y };
      fx.jet(m.id, { kind: ramp ? 'ramp' : 'kanon', x: near ? near.x : c.x, y: near ? near.y : c.y, z: n?.z ?? (ramp ? 10 : 11), dir, power: c.on, active: m.spraying, width: along ? f.rect.h - 0.4 : f.rect.w - 0.4, range: m.field === 'granne' ? 4.3 : 3.6 });
    }
  }
  function safeNozzle(dir) { try { return Veh.nozzle(dir); } catch { return null; } }

  /** Is the neighbour's jet on the road right now? */
  let forced = 0;
  function sprayOnRoad(dt) {
    forced = Math.max(0, forced - dt);
    const c = carts.get('granne');
    if (!world.neighbour.spraying || !c || c.x === undefined) return forced > 0 ? { x: 49.5, y: ROAD_Y, r: 1.6 } : null;
    const a = fx.jetAngle?.('granne') ?? Math.PI / 2 + Math.sin(T) * 1.3;
    const x = c.x + Math.cos(a) * 3.9, y = c.y + Math.sin(a) * 3.9;
    return Math.abs(y - ROAD_Y) < 1.2 ? { x, y, r: 1.5 } : forced > 0 ? { x: 49.5, y: ROAD_Y, r: 1.6 } : null;
  }

  // ---- what stands still -----------------------------------------------------------------
  let still = [], groundThings = [], lilies = [], flowers = [], stillKey = '', shadeKey = '', lastDry = false;
  const scatter = (() => { try { return Nat.scatter?.() || []; } catch { return []; } })();
  const buffers = (() => { try { return Nat.bufferTrees?.() || {}; } catch { return {}; } })();
  for (const p of scatter) if (/vallmo|blom|klint|prast|smor|klover|ang|lupin|flower|ros/.test(p.kind)) flowers.push({ x: p.x, y: p.y });
  const ambient = createAmbient({ flowers, reduced, sound });
  const chunks = new Map(), CHUNK = 256;

  /** In front of a house or behind it? Middle points alone get long houses wrong. */
  const houses = BUILDINGS.map((b) => ({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.d, k: b.x + b.y + (b.w + b.d) / 2 }));
  function depth(x, y) {
    const k = x + y;
    for (const h of houses) {
      if (x < h.x0 - 3 || y < h.y0 - 3 || x > h.x1 + 3 || y > h.y1 + 3) continue;
      const front = x >= h.x1 - 0.05 || y >= h.y1 - 0.05, behind = x <= h.x0 + 0.05 || y <= h.y0 + 0.05;
      if (front && !behind && k < h.k) return h.k + 0.02 + (k - h.k) * 1e-3 + 0.02;
      if (behind && !front && k > h.k) return h.k - 0.02;
    }
    return k;
  }

  const asked = new Set(), made = new Set();                                   // which plants are painted: kind|v|season|dry|frame
  const propKey = (p, dry) => `${p.kind}|${p.v || 0}|${world.season}|${dry}|`;
  let nextKey = '';
  /** Every house that stands here now: { kind, x, y, id, k?, opt }. */
  function houseList(winter) {
    const own = (id) => world.owned.includes(id), out = [];
    const add = (kind, x, y, id, w, d, k) => out.push({ kind, x, y, id, k, opt: { winter, w, d } });
    for (const b of BUILDINGS) add(b.kind, b.x + b.w / 2, b.y + b.d / 2, b.id === 'granlada' ? 'raps' : b.id, b.w, b.d, b.x + b.y + (b.w + b.d) / 2);
    for (const [kind, x, y, id] of PROPS) add(kind, x, y, id);
    for (const [id, kind] of Object.entries(OWNED)) if (own(id) || (id === 'majstang' && world.dance)) add(kind, SPOTS[id].x, SPOTS[id].y, id);
    if (world.gauge) add('pegel', JETTY.x + 1.2, JETTY.y - 1.1, 'pegel');
    return out;
  }
  /** Brings what stands here up to date, painting for at most ms. Returns true when it is. */
  function setStage(ms = 3) {
    const winter = world.season === 'vinter', dry = world.dryness > (lastDry ? 0.45 : 0.55);
    const key = `${world.season}|${dry}|${world.owned.join()}|${world.gauge}|${world.dance}`;
    if (key === stillKey) return true;
    const props = [...scatter, ...(world.owned.includes('tradrida') ? buffers.tradrida || [] : []), ...(world.owned.includes('kantzon') ? buffers.kantzon || [] : [])];
    if (key !== nextKey) {                                                     // paint the new costumes first, change the scene when all are ready
      nextKey = key; urgent.length = 0;
      for (const p of props) { const id = propKey(p, dry) + 0; if (!made.has(id)) { made.add(id); const o = { v: p.v || 0, season: world.season, frame: 0, dry }; urgent.push(() => Nat.prop(p.kind, o)); } }
      for (const h of houseList(winter)) { const o = { ...h.opt, lit: night > 0.3 }; urgent.push(() => bld(h.kind, o)); }
      if (!loaded) for (const k of ['traktor', 'kanon', 'vinda', 'kanonvagn', 'volvo']) for (const d of [0, 1, 2, 3]) urgent.push(() => veh(k, d, {}));
      urgentN = Math.max(1, urgent.length);
    }
    if (!work(urgent, ms)) return false;
    stillKey = key; lastDry = dry;
    still = []; groundThings = []; lilies = []; chunks.clear();
    const shade = [];
    const tree = (p) => {
      const q = iso(p.x, p.y), set = [];
      const id = propKey(p, dry), season = world.season;
      const it = { k: depth(p.x, p.y), x: p.x, y: p.y, wx: q.x, wy: q.y, id: null, sway: noise2(Math.round(p.x * 8), Math.round(p.y * 8), 5),
        get: (f) => set[f] || (!f || made.has(id + f) ? (set[f] = Nat.prop(p.kind, { v: p.v || 0, season, frame: f, dry })) : set[0]) };
      if (p.layer !== 'ground') for (const f of [1, 2]) if (!asked.has(id + f)) { asked.add(id + f); idle.push(() => { Nat.prop(p.kind, { v: p.v || 0, season, frame: f, dry }); made.add(id + f); }); }
      try { it.get(0); } catch { return; }
      if (CROWN[p.kind]) shade.push({ x: p.x, y: p.y, r: CROWN[p.kind] });
      it.level = p.level;
      (p.level !== undefined ? lilies : p.layer === 'ground' ? groundThings : still).push(it);
    };
    props.forEach(tree);
    for (const h of houseList(winter)) {
      const q = iso(h.x, h.y);
      still.push({ k: h.k ?? depth(h.x, h.y), x: h.x, y: h.y, wx: q.x, wy: q.y, id: h.id, house: { kind: h.kind, opt: h.opt } });
      idle.unshift(() => bld(h.kind, { ...h.opt, lit: true }), () => bld(h.kind, { ...h.opt, lit: false }));                    // the windows of the evening
    }
    still.sort((a, b) => a.k - b.k);
    const forest = shade.length + '|' + world.owned.includes('tradrida');
    if (forest !== shadeKey) { shadeKey = forest; terrain.setTrees?.(shade); }   // repaints the ground, so only when a tree has come
    return true;
  }
  /** Flowers, stones and tufts that lie flat are painted once into chunks. */
  let budget = 0;
  function drawGroundThings(v) {
    budget = 3;
    if (!(world.season === 'vinter')) for (const t of lilies) if (world.pond.level >= t.level) { const s = t.get(0); if (seen(s, t.wx, t.wy)) drawSprite(g, s, t.wx, t.wy); }
    for (let cy = Math.floor(v.y / CHUNK); cy * CHUNK < v.y + v.h; cy++) for (let cx = Math.floor(v.x / CHUNK); cx * CHUNK < v.x + v.w; cx++) {
      const id = cx * 1000 + cy;
      let c = chunks.get(id);
      if (c === undefined) {
        if (budget-- <= 0 && T > 1) continue;
        const x0 = cx * CHUNK, y0 = cy * CHUNK;
        c = null;
        for (const t of groundThings) {
          const s = t.get(0);
          if (t.wx - s.ox > x0 + CHUNK || t.wx - s.ox + s.img.width < x0 || t.wy - s.oy > y0 + CHUNK || t.wy - s.oy + s.img.height < y0) continue;
          c ||= makeCanvas(CHUNK, CHUNK);
          drawSprite(c.getContext('2d'), s, t.wx - x0, t.wy - y0);
        }
        chunks.set(id, c);
      }
      if (c) g.drawImage(c, cx * CHUNK, cy * CHUNK);
    }
  }

  // ---- the draw list ------------------------------------------------------------------------
  const list = [], pool = [], airList = [], lights = [];
  let used = 0;
  function entry() { if (used === pool.length) pool.push({}); const e = pool[used++]; e.fn = null; return e; }
  /** Something that draws itself, at a depth. */
  function putFn(k, fn) { const e = entry(); e.k = k; e.fn = fn; e.s = null; e.id = null; e.after = null; e.crop = false; e.house = false; list.push(e); }
  /** Anything on the ground, sorted by depth. x, y in tiles, z in px. */
  function put(s, x, y, z, id, ref, after) {
    const wx = Math.round((x - y) * 16), wy = Math.round((x + y) * 8 - z);
    if (!seen(s, wx, wy)) return null;
    const e = entry();
    e.k = depth(x, y); e.s = s; e.wx = wx; e.wy = wy; e.z = z; e.id = id; e.ref = ref; e.after = after; e.crop = false; e.house = false;
    list.push(e);
    return e;
  }
  function air(s, x, y, z, id, ref) {
    const e = entry();
    e.s = s; e.wx = Math.round((x - y) * 16); e.wy = Math.round((x + y) * 8 - z); e.z = z; e.id = id; e.ref = ref; e.after = null; e.crop = false; e.house = false;
    airList.push(e);
  }
  /** World px light. z = px from the lamp down to the ground. */
  function lamp(wx, wy, r, c, kind, z = 0, dir = 0, i = 1) {
    if (wx < view.x - 90 || wy < view.y - 90 || wx > view.x + view.w + 90 || wy > view.y + view.h + 90) return;
    lights.push({ x: wx - view.x, y: wy - view.y, r, c, kind, dir, z, i });
  }
  const seen = (s, wx, wy) => !(wx - s.ox > view.x + view.w || wx - s.ox + s.img.width < view.x || wy - s.oy > view.y + view.h || wy - s.oy + s.img.height < view.y);

  // Sprites for one crop in one state, painted when they are first needed
  const cropSets = new Map();
  function cropSet(crop, stage, dry) {
    const id = `${crop}${stage}${dry}`;
    let s = cropSets.get(id);
    if (!s) cropSets.set(id, s = { crop, stage, dry, art: [] });
    return s;
  }
  const cropArt = (s, v, sway) => s.art[v * 3 + sway] || (s.art[v * 3 + sway] = Crops.cropSprite(s.crop, s.stage, { dry: s.dry, v, sway }));
  function listCrops() {
    const wind = world.weather.wind || 0, wd = world.weather.windDir < 0 ? -1 : 1, lean = wd > 0 ? 1 : 2;
    const speed = 1.3 + wind * 0.22, level = reduced ? 9 : clamp(0.95 - wind * 0.16, -0.35, 0.9);
    for (const p of plots) {
      const { x, y, w, h } = p.f.rect, a = iso(x, y + h), b = iso(x + w, y), top = iso(x, y), low = iso(x + w, y + h);
      if (b.x < view.x || a.x > view.x + view.w || low.y < view.y || top.y - 40 > view.y + view.h) continue;
      const j = p.job, s = p.was;
      const crop = j ? j.crop : s?.crop, stage = j ? j.stage : s?.stage || 0, dry = j ? j.dry : s?.dry || 0;
      const set = crop ? cropSet(crop, stage, dry) : null;
      const left = p.stubble || (j && j.kind !== 'sa' ? j.crop : crop);
      if (!set && !p.stubble) continue;
      for (const t of p.tiles) {
        if (t.bare || t.wx + 26 < view.x || t.wx - 26 > view.x + view.w || t.wy + 14 < view.y || t.wy - 36 > view.y + view.h) continue;
        let q;
        if (t.cut || !set) q = Crops.harvestedSprite?.(left, t.v);
        else {
          const wave = Math.sin(T * speed - (t.x - t.y) * 0.42 * wd - (t.x + t.y) * 0.13 + t.phase * 1.1);
          q = cropArt(set, t.v, stage > 1 && wave > level ? lean : 0);
        }
        if (!q) continue;
        const e = entry();
        e.k = t.k; e.s = q; e.wx = t.wx; e.wy = t.wy; e.crop = true; e.after = null; e.id = null; e.house = false;
        list.push(e);
      }
    }
  }
  function listStill() {
    const wind = world.weather.wind || 0;
    for (const t of still) {
      if (t.wx < view.x - 130 || t.wx > view.x + view.w + 130 || t.wy < view.y - 30 || t.wy > view.y + view.h + 200) continue;
      let s, after = null;
      if (t.house) {
        const h = t.house, lit = night > 0.3;
        const frame = h.kind === 'flagga' ? Math.floor(T * (2 + wind * 0.7)) : h.kind === 'kvarn' ? (creak > 0 ? Math.floor((1.6 - creak) * 5) : 0) : h.kind === 'majstang' ? Math.floor(T * 3) : 0;
        const b = bld(h.kind, { winter: h.opt.winter, w: h.opt.w, d: h.opt.d, frame, lit });
        if (!b) continue;
        s = b.sprite;
        if (b.lights && night > 0.05) for (const l of b.lights) lamp(t.wx + l.x, t.wy + l.y, l.r || 22, l.c || '#ffb45c', l.kind || 'fonster', l.z || 0);
        if (b.smoke && t.id === 'boning') chimney(t, b.smoke);
      } else {
        let f = 0;
        if (!reduced) {
          const gust = Math.sin(T * 0.55 - (t.x - t.y) * 0.16 + t.sway) * 0.5 + 0.5;
          if (gust * wind > 1.4) f = [0, 1, 2, 1][Math.floor(T * (1.6 + wind * 0.25) + t.sway * 4) & 3];
          if (f === 2 && wind < 5) f = 1;
        }
        s = t.get(f);
      }
      if (!seen(s, t.wx, t.wy)) continue;
      const e = entry();
      e.k = t.k; e.s = s; e.wx = t.wx; e.wy = t.wy; e.crop = false; e.after = after; e.id = t.id; e.ref = t; e.house = true; e.z = 0;
      list.push(e);
    }
  }
  let smokeT = 0;
  function chimney(t, at) {
    if (smokeT > 0) return;
    const h = world.hour, cosy = h < 8 || h > 17 || world.season === 'vinter' || world.weather.rain > 0.3;
    smokeT = cosy ? 0.55 : 1.8;
    fx.emit('rok', t.x, t.y, -at.y, { small: !cosy });
  }

  // The hose lies between the rows: pieces of a quarter tile, each just in front of its own tile.
  const hoseArt = [0, 1].map((axis) => [0, 1].map((band) => {
    const p = new Px(4, 5), c = band ? PAL.limna[5] : PAL.limna[3];
    for (let i = 0; i < 4; i++) { const y = axis ? 1 - (i >> 1) : i >> 1; p.set(i, y, c).set(i, y + 1, band ? PAL.limna[4] : PAL.limna[2]).set(i, y + 2, PAL.ink); }
    return p.sprite(2, 2);
  }));
  function drawHose(c) {
    const along = c.dir % 2 === 0, from = 0.5, to = Math.hypot(c.x - c.rx, c.y - c.ry) - 0.3;
    for (let d = from, i = 0; d < to; d += 0.25, i++) {
      const x = c.rx + DX[c.dir] * d, y = c.ry + DY[c.dir] * d, e = put(hoseArt[along ? 0 : 1][i % 6 === 3 ? 1 : 0], x, y, 0, null, null);
      if (e) e.k = Math.floor(x) + Math.floor(y) + 1.02;
    }
  }
  function listMachines() {
    const granne = { id: 'granne', kind: 'kanon', field: 'granne', out: world.neighbour.out, spraying: world.neighbour.spraying };
    const all = [...world.machines, granne];
    const taken = new Set();
    for (const m of all) {
      const c = carts.get(m.id), folded = m.kind === 'ramp' ? 'ramp' : 'kanon';
      if (m.towed) {
        const r = [...rigs.values()].find((q) => q.tow === m.kind && !taken.has(q.id));
        if (r) {
          taken.add(r.id);
          const q = r.behind(carInfo('traktor').hitch + carInfo(folded).tow), s = veh(folded, q.dir, { frame: Math.floor(r.dist * 5) });
          if (s) put(s, q.x, q.y, 0, 'kanon', m);
          continue;
        }
      }
      if (m.towed || !m.field) { const s = veh(folded, m.dir || 0, {}); if (s) put(s, m.x, m.y, 0, 'kanon', m); continue; }
      const reel = veh('vinda', c.dir, { frame: Math.floor(c.turn), variant: c.out > 0.66 ? 0 : c.out > 0.2 ? 1 : 2 });
      if (reel) put(reel, c.rx, c.ry, 0, 'kanon', m);
      if (c.out > 0.02) drawHose(c);
      const cart = veh(m.kind === 'ramp' ? 'rampvagn' : 'kanonvagn', c.dir, { frame: Math.floor(T * 8) });
      const e = cart && put(cart, c.x, c.y, 0, 'kanon', m);
      if (e) e.k += 1.05;                                                     // its wheels have flattened the row in front
      // The water comes after its own field and before the barn beyond it.
      const r = (m.field === 'granne' ? NEIGHBOUR_FIELD : fieldById[m.field])?.rect;
      if (r && fx.drawJet) putFn(m.field === 'granne' ? c.x + c.y + 9 : Math.min(c.x + c.y + 5, r.x + r.y + r.w + r.h + 0.6), () => fx.drawJet(g, m.id, view));
      if (m.spraying) { const p = iso(c.rx, c.ry); lamp(p.x, p.y - 12, 16, PAL.limna[5], 'lampa', 12); }
    }
    for (const r of rigs.values()) {
      if (plots.some((p) => p.job && p.job.boss === r.id)) continue;
      const shake = r.moving && Math.floor(r.dist * 4) % 2 ? 1 : 0;
      const s = veh('traktor', r.dir, { frame: Math.floor(r.dist * 6), variant: Math.max(0, world.tractors.findIndex((t) => t.id === r.id)) });
      if (!s) continue;
      put(s, r.x, r.y, roadAt(Math.floor(r.x), Math.floor(r.y)) === 'asfalt' ? 0 : shake, 'traktor', r);
      if (r.moving && night > 0.1) headlights(r);
    }
  }
  function headlights(r) {
    const p = iso(r.x, r.y);
    for (const l of (carInfo('traktor').lights?.[r.dir] || [{ x: 0, y: -10 }]).slice(0, 2)) lamp(p.x + l.x, p.y + l.y + 9, 64, PAL.yellow[4], 'stralkastare', 9, r.dir);
  }

  function listWater() {
    if (world.season === 'vinter') return;
    if (world.buoy && !ambient.buoyHeld) {
      const blink = (T - pingAt) % 3.5 < 0.25, s = veh('boj', 0, { frame: Math.floor(T * 3), variant: blink ? 1 : 0 });
      if (s) put(s, BUOY_SPOT.x, BUOY_SPOT.y, 0, 'boj', null);
      if (blink) { const p = iso(BUOY_SPOT.x, BUOY_SPOT.y); lamp(p.x, p.y - 14, 26, PAL.limna[5], 'lampa', 14); }
    }
    for (const f of world.finds || []) { const q = FIND[f], s = q && veh(f, 0, {}); if (s) put(s, q.x, q.y, 0, f, null); }
    if (world.owned.includes('luftare')) { const s = veh('luftare', 0, { frame: Math.floor(T * 7) }); if (s) put(s, SPOTS.luftare.x, SPOTS.luftare.y, 0, 'luftare', null); if (Math.random() < 0.08) fx.emit('bubblor', SPOTS.luftare.x, SPOTS.luftare.y, 0, {}); }
  }

  // ---- frame -----------------------------------------------------------------------------------
  let cold = true, creak = 0, pingAt = 0;
  const ctxAmb = {
    fx, shout: (x, y, z, s) => shout(x, y, z, s), ping: () => { pingAt = T; },
    owned: (id) => world.owned.includes(id),
    view: { near: (x, y) => { const p = iso(x, y); return p.x > view.x - 60 && p.x < view.x + view.w + 60 && p.y > view.y - 60 && p.y < view.y + view.h + 60; } },
  };

  function frame(dtReal, w) {
    const t0 = performance.now();
    const dt = clamp(dtReal || 0, 0, 0.1);
    world = w; T += dt;
    night = grade(w.hour, w)?.night ?? 0;
    day = w.time != null ? clamp(Math.floor((w.time + 5) / 24), 0, 6) : w.night;
    size();
    keys.update(dt);
    if (sweep) edgePan(dt);
    if (cold && !homed) home();
    cam.update(dt);
    view = cam.view();
    if (buf.width !== view.w || buf.height !== view.h) { buf.width = view.w; buf.height = view.h; g.imageSmoothingEnabled = false; }

    if (loaded && w.season !== shown) loaded = false;                           // summer to winter: everything changes clothes behind a veil
    if (!loaded) {
      prepare(shown ? 26 : 12);
      if (!loaded) {
        veil = Math.min(1, veil + dt * 4);
        out.setTransform(1, 0, 0, 1, 0, 0); out.globalCompositeOperation = 'source-over';
        out.globalAlpha = veil >= 1 ? 1 : Math.min(1, dt * 9); out.fillStyle = terrain.haze?.(w) || PAL.leaf[1]; out.fillRect(0, 0, cam.w, cam.h); out.globalAlpha = 1;
        return;
      }
    }

    // life goes on
    setStage();
    jumped();
    smokeT -= dt; creak = Math.max(0, creak - dt);
    followMachines(dt);
    followFields(dt);
    const tractors = [...rigs.values()];
    Object.assign(ctxAmb, { world: w, day, tractors, rain: w.weather.rain, winter: w.season === 'vinter' });
    ambient.update(dt, ctxAmb);
    traffic.update(dt, { world: w, day, tractors: tractors.map(asCar), critters: ambient.onRoad(), spray: sprayOnRoad(dt), fx, shout: ctxAmb.shout, passenger: ambient.passenger });
    for (const f of w.fields) if (f.drip && f.water) { const r = fieldById[f.id].rect; fx.jet('dropp-' + f.id, { kind: 'dropp', x: r.x, y: r.y, w: r.w, h: r.h, active: true }); }
    fx.update(dt, w, view);
    comboT -= dt; if (comboT <= 0) combo = 0;
    const t1 = performance.now();

    // paint the world
    lights.length = 0; list.length = 0; airList.length = 0; used = 0;
    g.setTransform(1, 0, 0, 1, -view.x, -view.y);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    const b = terrain.bounds;
    if (view.x < b.x || view.y < b.y || view.x + view.w > b.x + b.w || view.y + view.h > b.y + b.h) { g.fillStyle = terrain.haze?.(w) || PAL.leaf[1]; g.fillRect(view.x, view.y, view.w, view.h); }
    terrain.draw(g, view, w, T);
    terrain.drawFields?.(g, view, w, T);
    drawGroundThings(view);
    fx.drawGround(g, view, w);
    if (selected) { const o = selection(); g.drawImage(o.img, o.x, o.y); }
    const t2 = performance.now();
    listMachines();
    listStill();
    listCrops();
    listWater();
    for (const p of plots) if (p.job) drawJob(p);
    for (const c of crates) put(c.s, c.x, c.y, c.z, 'skord', null);
    traffic.draw(put, lamp, { night, rain: w.weather.rain, t: T });
    ambient.draw(put, air, (x, y, z, r, c, kind, i) => { const p = iso(x, y, z); lamp(p.x, p.y, r, c, kind, z, 0, i); }, { night });
    list.sort(byDepth);
    for (let i = 0; i < list.length; i++) {
      const e = list[i], s = e.s;
      if (e.fn) { e.fn(); continue; }
      if (s.shadow) g.drawImage(s.shadow.img, e.wx - s.shadow.ox, e.wy + (e.crop ? 0 : e.z) - s.shadow.oy);
      g.drawImage(s.img, e.wx - s.ox, e.wy - s.oy);
      if (e.after) e.after(g, e.wx, e.wy);
    }
    fx.drawAir(g, view, w);
    for (const e of airList) g.drawImage(e.s.img, e.wx - e.s.ox, e.wy - e.s.oy);
    const t3 = performance.now();
    g.setTransform(1, 0, 0, 1, -view.x, -view.y);
    fx.drawScreen(g, view.w, view.h, w, lights);

    // and blow it up
    out.setTransform(1, 0, 0, 1, 0, 0);
    out.imageSmoothingEnabled = false;
    out.globalAlpha = 1; out.globalCompositeOperation = 'source-over';
    out.drawImage(buf, 0, 0, view.w, view.h, view.dx, view.dy, view.w * view.z, view.h * view.z);
    overlays(dt);
    cold = false;
    if (veil > 0) { out.globalAlpha = veil; out.fillStyle = terrain.haze?.(w) || PAL.leaf[1]; out.fillRect(0, 0, cam.w, cam.h); out.globalAlpha = 1; veil = Math.max(0, veil - dt * 2.5); }
    if (!sweep && !cam.busy()) { if (work(idle, 2)) terrain.warm?.(1); }

    const t4 = performance.now();
    stats.ms = t4 - t0; stats.avg = stats.avg ? near(stats.avg, stats.ms, 0.05) : stats.ms; stats.worst = Math.max(stats.worst * 0.995, stats.ms); stats.items = list.length;
    const s = stats.parts;
    s.life = near(s.life || 0, t1 - t0, 0.05); s.ground = near(s.ground || 0, t2 - t1, 0.05); s.things = near(s.things || 0, t3 - t2, 0.05); s.light = near(s.light || 0, t4 - t3, 0.05);
  }
  const byDepth = (a, b) => a.k - b.k;
  const asCar = (r) => ({ x: r.x, y: r.y, dir: r.dir, v: r.v, back: r.tow ? 2.6 : 0.9 });

  // ---- overlays: route, markers, frames, words ----------------------------------------------------
  const words = [];                                                         // short shouts and sums that float up
  const says = new Map();
  const crates = [];
  function shout(x, y, z, s, o = {}) { if (words.length < 24) words.push({ x, y, z, s, t: 0, life: 1.2, ...o }); }
  /** Whole device px per letter px: about 1.3 css px on a phone, never less than readable. */
  const uiScale = () => Math.max(1, Math.round(cam.dpr * (cam.w / cam.dpr < 700 ? 1.34 : 1.6)));

  function overlays(dt) {
    const z = view.z, ui = uiScale();
    const X = (wx) => Math.round((wx - view.x) * z + view.dx), Y = (wy) => Math.round((wy - view.y) * z + view.dy);
    const img = (c, x, y, k) => out.drawImage(c, x, y, c.width * k, c.height * k);
    if (planRoute) drawRoute(X, Y, z, ui, img);
    if (selected) {                                                          // it lies on the ground; at night a copy glows on top
      const o = selection();
      selT += dt;
      out.globalAlpha = 0.18 + night * 0.6;
      img(o.img, X(o.x), Y(o.y), z);
      out.globalAlpha = 1;
    }
    for (const m of markers) {
      const f = fieldById[m.field], c = f && plate(m.icon);
      if (!c) continue;
      const p = iso(f.rect.x + f.rect.w / 2, f.rect.y + f.rect.h / 2, 14);
      const hop = m.bounce && !reduced ? Math.abs(Math.sin(T * 3.2 + f.rect.x)) * 5 : Math.sin(T * 1.6 + f.rect.x) > 0 ? 1 : 0;
      m.box = { x: X(p.x) - 13 * ui, y: Y(p.y) - (30 + Math.round(hop)) * ui, w: 26 * ui, h: 30 * ui };
      img(c, m.box.x, m.box.y, ui);
    }
    if (sweep && combo > 2) {
      const step = clamp(Math.floor(combo / 9), 0, 5), k = ui * (combo > 24 ? 2 : 1) + (comboT > 1 ? 1 : 0), c = label('×' + combo, RISE[step]);
      const q = gest.pointer;
      if (q) img(c, clamp(Math.round(q.x * cam.dpr - (c.width * k) / 2), 4, cam.w - c.width * k - 4), Math.max(4, Math.round(q.y * cam.dpr - 62 * cam.dpr)), k);
    }
    for (let i = words.length - 1; i >= 0; i--) {
      const s = words[i];
      s.t += dt;
      if (s.t > s.life) { words.splice(i, 1); continue; }
      if (s.t < 0) continue;
      const p = iso(s.x, s.y, s.z), c = label(s.s, s.colour || PAL.cream[3]), k = ui * (s.big || 1), up = Math.round((1 - Math.pow(1 - Math.min(1, s.t / s.life), 3)) * (s.rise || 12)) * ui;
      out.globalAlpha = s.t > s.life - 0.25 ? Math.max(0, (s.life - s.t) / 0.25) : 1;
      img(c, clamp(X(p.x) - Math.round((c.width * k) / 2), 2, cam.w - c.width * k - 2), Y(p.y) - c.height * k - up - (s.lift || 0) * ui, k);
      out.globalAlpha = 1;
    }
    for (let i = crates.length - 1; i >= 0; i--) { const c = crates[i]; c.t += dt; c.z = c.t < 0.35 ? Math.sin((c.t / 0.35) * Math.PI) * 10 : 0; if (c.t > 9) crates.splice(i, 1); }
    drawSays(dt, X, Y, ui, img);
  }

  function selection() {
    const f = selected === 'granne' ? NEIGHBOUR_FIELD : fieldById[selected], p = iso(f.rect.x, f.rect.y);
    const o = outlineOf(f.rect.w, f.rect.h, reduced ? 1 : [0, 1, 2, 1][Math.floor(selT * 4) % 4]);
    return { img: o.img, x: p.x - o.ox, y: p.y - o.oy };
  }

  function drawSays(dt, X, Y, ui, img) {
    const z0 = view.z;
    tailImg ||= tail();
    const i = cam.insets, d = cam.dpr, L = (i.left + 6) * d, R = cam.w - (i.right + 6) * d, top = (i.top + 6) * d;
    const placed = [];
    for (const [id, s] of says) {
      s.t += dt;
      if (s.t > s.life) { says.delete(id); continue; }
      const max = Math.floor(Math.min(190, (R - L) / ui - 24));
      if (s.max !== max) { s.max = max; s.b = bubble(s.text, max); }
      const a = s.who || s.at, p = iso(a.x, a.y, (a.z || 0) + (a.hopH || 0) + (a.h ?? 20));
      const w = s.b.w * ui, h = s.b.h * ui, px = X(p.x), grow = reduced ? 1 : Math.min(1, s.t / 0.12);
      const x = Math.round(clamp(px - w / 2, L, Math.max(L, R - w)));
      let y = Math.round(Math.max(top, Y(p.y) - h - 6 * ui + (1 - grow) * 8 * ui));
      for (const q of placed) if (x < q.x + q.w && x + w > q.x && y < q.y + q.h + 6 * ui && y + h + 6 * ui > q.y) y = q.y - h - 7 * ui;   // stacked, not on top of each other
      if (y < top) y = top;
      s.box = { x, y, w, h };
      placed.push(s.box);
      out.globalAlpha = Math.min(grow, s.t > s.life - 0.2 ? (s.life - s.t) / 0.2 : 1);
      img(s.b.img, x, y, ui);
      const under = Y(p.y) > y + h - 4 * ui && Y(p.y) < y + h + 16 * ui && Math.abs(px - clamp(px, L, R)) < 20 * z0, tx = Math.round(clamp(px - 4 * ui, x + 5 * ui, x + w - 14 * ui));
      if (under) img(tailImg, tx, y + h - ui, ui);
      out.globalAlpha = 1;
    }
  }

  function drawRoute(X, Y, z, ui, img) {
    const r = planRoute;
    if (!r.pts) buildRoute(r);
    const shift = reduced ? 0 : Math.floor(T * 7) % 9;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < r.dots.length; i++) {
      if ((i - shift + 900) % 9 > 4) continue;
      const q = r.dots[i], x = X(q.x), y = Y(q.y);
      if (x < -20 || y < -20 || x > cam.w + 20 || y > cam.h + 20) continue;
      if (!pass) { out.fillStyle = PAL.limna[1]; out.fillRect(x - 2 * z, y - z, 4 * z, 4 * z); } else { out.fillStyle = PAL.cream[3]; out.fillRect(x - z, y, 2 * z, 2 * z); }
    }
    for (const s of r.stops) {
      const c = flag(s.label), p = iso(s.x, s.y);
      img(c, X(p.x) - 2 * ui, Y(p.y) - 25 * ui, ui);
    }
  }
  function buildRoute(r) {
    const m = world.machines.find((q) => q.id === r.machine) || world.machines[0] || world.tractors[0];
    let at = m ? { x: Math.floor(m.x), y: Math.floor(m.y) } : { x: 26, y: 32 };
    if (m && m.field && fieldById[m.field]) at = { ...fieldById[m.field].gate };
    r.dots = []; r.stops = []; r.pts = [];
    const stops = new Map();
    for (const s of r.list) {
      const f = fieldById[s.field];
      if (!f) continue;
      const way = route(at, f.gate) || (drivableNear(at) && route(drivableNear(at), f.gate));
      if (way) r.pts.push(...way.map((p) => ({ x: p.x + 0.5, y: p.y + 0.5 })));
      at = f.gate;
      const old = stops.get(s.field);
      if (old) old.label += '·' + s.n;
      else {
        // towards the gate, so a marker in the middle of the field stays readable
        const e = { label: String(s.n), x: near(f.rect.x + f.rect.w / 2, clamp(f.gate.x + 0.5, f.rect.x + 1, f.rect.x + f.rect.w - 1), 0.6), y: near(f.rect.y + f.rect.h / 2, clamp(f.gate.y + 0.5, f.rect.y + 1, f.rect.y + f.rect.h - 1), 0.6) };
        stops.set(s.field, e); r.stops.push(e);
      }
    }
    for (const e of r.stops) e.label = e.label.replaceAll('·', ',');
    let left = 0;
    for (let i = 1; i < r.pts.length; i++) {
      const a = iso(r.pts[i - 1].x, r.pts[i - 1].y), b = iso(r.pts[i].x, r.pts[i].y), d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d < 0.1) continue;
      for (; left < d; left += 2.236) r.dots.push({ x: Math.round(near(a.x, b.x, left / d)), y: Math.round(near(a.y, b.y, left / d)) });
      left -= d;
    }
  }
  function drivableNear(p) {
    for (let r = 1; r < 5; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (roadAt(p.x + i, p.y + j)) return { x: p.x + i, y: p.y + j };
    return null;
  }

  // ---- where things turn up when the pond sinks ------------------------------------------------
  const FIND = {};
  for (const [id, ang, lvl] of [['cykel', 1.2, 0.42], ['kanna', 0.9, 0.27], ['sten', 1.75, 0.12]]) {
    let r = 0;
    while (r < 1 && pondBed(POND.cx + Math.cos(ang) * POND.rx * r, POND.cy + Math.sin(ang) * POND.ry * r) > 1 - lvl - 0.1) r += 0.01;
    FIND[id] = { x: POND.cx + Math.cos(ang) * POND.rx * r, y: POND.cy + Math.sin(ang) * POND.ry * r };
  }

  // ---- touch --------------------------------------------------------------------------------------
  const probe = document.createElement('canvas');
  probe.width = probe.height = 1;
  const pg = probe.getContext('2d', { willReadFrequently: true });
  const solid = (s, x, y) => {
    if (x < 0 || y < 0 || x >= s.img.width || y >= s.img.height) return false;
    pg.clearRect(0, 0, 1, 1); pg.drawImage(s.img, -Math.floor(x), -Math.floor(y));
    return pg.getImageData(0, 0, 1, 1).data[3] > 0;
  };
  const TINY = /^(fjaril|svala|fagel|oring)$/;
  const HOUSE_HIT = { boning: 'garda-hus', lada: 'lada', granne: 'bengt-hus', pump: 'pump' };
  const inside = (b, x, y) => b && x >= b.x && y >= b.y && x < b.x + b.w && y < b.y + b.h;

  /** What is under a css px point? cheap = skip the exact pixel test (for hover). */
  function hitAt(p) {
    if (!world) return null;
    const dx = p.x * cam.dpr, dy = p.y * cam.dpr, w = cam.toWorld(dx, dy), css = cam.dpr / cam.z;       // art px per css px
    for (const m of markers) if (inside(m.box, dx, dy)) return { type: 'falt', id: m.field };
    let best = null, bestD = 1e9;
    for (const l of [airList, list]) for (const e of l) {
      if (!e.id || e.house || e.crop) continue;
      const s = e.s, cx = e.wx - s.ox + s.img.width / 2, cy = e.wy - s.oy + s.img.height / 2;
      const slop = (TINY.test(e.id) ? 7 : 11) * css, hw = Math.max(s.img.width / 2 - 2, slop), hh = Math.max(s.img.height / 2 - 2, slop);
      const u = Math.abs(w.x - cx) / hw, v = Math.abs(w.y - cy) / hh;
      if (u > 1 || v > 1) continue;
      const d = Math.hypot(u, v) - e.k * 1e-4;
      if (d < bestD) { bestD = d; best = e; }
    }
    if (best) return { type: 'sak', id: best.id, ref: best.ref, x: best.wx, y: best.wy };
    for (let i = list.length - 1; i >= 0; i--) {
      const e = list[i];
      if (e.house && e.id && solid(e.s, w.x - (e.wx - e.s.ox), w.y - (e.wy - e.s.oy))) return { type: 'sak', id: HOUSE_HIT[e.id] || e.id, ref: e.ref };
    }
    const t = unIso(w.x, w.y), f = fieldAt(t.x, t.y), r = NEIGHBOUR_FIELD.rect;
    if (f) return { type: 'falt', id: f.id };
    if (t.x >= r.x && t.y >= r.y && t.x < r.x + r.w && t.y < r.y + r.h) return { type: 'granne' };
    const what = groundAt(Math.floor(t.x), Math.floor(t.y));
    if (what === 'damm' || what === 'strand') return { type: 'damm', x: t.x, y: t.y };
    return { type: 'mark', x: t.x, y: t.y };
  }
  function tap(p) {
    for (const [id, s] of says) if (inside(s.box, p.x * cam.dpr, p.y * cam.dpr)) { says.delete(id); return; }
    const h = hitAt(p);
    if (!h) return;
    if (h.type === 'sak') react(h);
    else if (h.type === 'falt') { const f = fieldById[h.id]; ambient.visit(f.gate.x + 0.5, f.gate.y + 0.5); }
    else if (h.type === 'damm') { fx.emit('plask', h.x, h.y, 0, { n: 6 }); fx.emit('damm-ring', h.x, h.y, 0, {}); sound('plask', h.x); }
    else if (h.type === 'mark') ambient.visit(h.x, h.y);
    const { ref, ...clean } = h;
    onTap(clean);
  }
  /** Everything answers when it is touched. */
  function react(h) {
    const r = h.ref;
    if (ambient.poke(h.id, r)) return;
    if (r && r.k && r.v0 !== undefined) { traffic.honk(r, { shout }); return; }                         // a car
    if (h.id === 'traktor' && r) { fx.emit('rok', r.x, r.y, 16, { dark: true, n: 3 }); shout(r.x, r.y, 24, 'Dunk dunk'); sound('traktor', r.x); return; }
    if (h.id === 'kanon') { const c = r && carts.get(r.id); if (c?.x !== undefined) { fx.emit('plask', c.x, c.y, 8, { n: 6 }); shout(c.x, c.y, 18, 'Tick tick'); } return; }
    if (!r || r.wx === undefined) return;
    if (h.id === 'kvarn') { creak = 1.6; shout(r.x, r.y, 60, 'Knak'); sound('knak', r.x); }
    else if (h.id === 'kyrka') { for (let i = 0; i < 4; i++) fx.emit('not', r.x + i * 0.3, r.y, 60, {}); sound('klocka', r.x); }
    else if (h.id === 'lada' || h.id === 'silo') { fx.emit('damm', r.x, r.y + 2, 6, { n: 4 }); sound('klonk', r.x); }
    else if (h.id === 'bikupor') { for (let i = 0; i < 3; i++) fx.emit('utrop', r.x, r.y, 12, {}); sound('bi', r.x); }
    else if (h.id === 'majstang' || h.id === 'flagga') fx.emit('blad', r.x, r.y, 40, { n: 4 });
    else fx.emit('stjarna', r.x, r.y, 20, { n: 3 });
  }

  const gest = attachGestures(canvas, cam, {
    sweepAt(p) { if (!world) return false; const w = cam.toWorld(p.x * cam.dpr, p.y * cam.dpr), t = unIso(w.x, w.y), f = fieldAt(t.x, t.y); return !!f && ready(f.id); },
    sweepMove(p) {
      const w = cam.toWorld(p.x * cam.dpr, p.y * cam.dpr), t = unIso(w.x, w.y);
      if (!sweep) { sweep = { fields: new Set(), last: t }; combo = 0; }
      const a = sweep.last, n = Math.max(1, Math.ceil(Math.hypot(t.x - a.x, t.y - a.y) / 0.4));
      for (let i = 1; i <= n; i++) cutNear(a.x + ((t.x - a.x) * i) / n, a.y + ((t.y - a.y) * i) / n);
      sweep.last = t;
    },
    sweepEnd() { if (!sweep) return; for (const id of [...sweep.fields]) endSweep(plotById[id]); sweep = null; },
    tap,
    hover(p) { const h = hitAt(p); return h && h.type !== 'mark' ? 'pointer' : 'grab'; },
  });
  const keys = gest;
  function edgePan(dt) {                                                      // a field larger than the screen comes to the finger
    const p = gest.pointer;
    if (!p) return;
    const w = cam.w / cam.dpr, h = cam.h / cam.dpr, m = 34;
    const x = p.x < m ? 1 : p.x > w - m ? -1 : 0, y = p.y < m ? 1 : p.y > h - m ? -1 : 0;
    if (x || y) cam.drag(x * 220 * dt * cam.dpr, y * 220 * dt * cam.dpr);
  }

  // ---- camera for others ----------------------------------------------------------------------------
  let homed = false;
  function home() {
    homed = true;
    const wide = cam.w / cam.zHome > 480;                                       // room for the pond as well?
    const p = wide ? iso(27.4, 23.6) : iso(26.6, 28.6);
    cam.glide(p.x, p.y, { z: cam.zHome, ms: 0 });
  }
  function focus(t, { zoom, ms } = {}) {
    size();
    homed = true;
    let x, y, w = 0, h = 0;
    if (t.field === 'granne' || (t.field && fieldById[t.field])) {
      const r = (t.field === 'granne' ? NEIGHBOUR_FIELD : fieldById[t.field]).rect;
      x = r.x + r.w / 2; y = r.y + r.h / 2; w = (r.w + r.h) * 16 + 20; h = (r.w + r.h) * 8 + 50;
    } else if (t.pond) { x = POND.cx; y = POND.cy; w = 250; h = 150; } else if (t.x !== undefined) { x = t.x; y = t.y; } else { home(); return; }
    let z = zoom ? cam.zHome * zoom : null;
    if (z === null && w) {                                                      // step back if it does not fit
      const f = cam.free();
      const fit = Math.floor(Math.min(f.w / w, f.h / h));
      z = Math.max(cam.zMin, Math.min(cam.z < cam.zHome ? cam.zHome : Math.round(cam.z), fit || cam.zMin));
    }
    const p = iso(x, y);
    cam.glide(p.x, p.y, { z, ms });
  }

  // ---- small stories for simulation events ------------------------------------------------------------
  const middle = (id) => { const r = (id === 'granne' ? NEIGHBOUR_FIELD : fieldById[id])?.rect; return r ? { x: r.x + r.w / 2, y: r.y + r.h / 2 } : { x: 26, y: 31 }; };
  function event(ev) {
    const m = ev.field ? middle(ev.field) : null, me = ambient.find('spelare') || { x: 26, y: 31 };
    switch (ev.type) {
      case 'skordad': {
        const f = fieldById[ev.field];
        shout(m.x, m.y, 26, `+${ev.kr} kr`, { colour: GOLD, big: 2, life: 2.4, rise: 34, t: -0.25 });
        fx.emit('mynt', m.x, m.y, 10, { to: purseAt(), onHit: () => sound('mynt', m.x), n: clamp(Math.round((ev.kr || 0) / 60), 5, 14) });
        if (ev.top) { shout(m.x, m.y, 26, 'Toppskörd!', { colour: PAL.yellow[4], life: 2.4, rise: 34, t: -0.25, lift: 2 * LINE + 4 }); for (let i = 0; i < 4; i++) fx.emit('stjarna', m.x + (i - 1.5) * 1.6, m.y, 20, {}); }
        if (ev.order) fx.emit('hjarta', m.x, m.y, 30, {});
        try {
          const s = Crops.yieldPile?.(ev.crop);
          if (s && f) for (let i = 0; i < 3; i++) crates.push({ s, x: near(f.gate.x + 0.5, m.x, 0.24) + (i - 1) * 0.55 * (f.pull[0] === 'x' ? 0.2 : 1), y: near(f.gate.y + 0.5, m.y, 0.12) + (i - 1) * 0.75, z: 0, t: -i * 0.12 });
        } catch { /* no crates yet */ }
        break;
      }
      case 'mogen': for (let i = 0; i < 5; i++) fx.emit('stjarna', m.x + (i - 2) * 1.4, m.y + ((i * 7) % 3) - 1, 16, { n: 2 }); break;
      case 'torr': fx.emit('utrop', m.x, m.y, 20, {}); break;
      case 'vatten-start': shout(m.x, m.y, 20, `${ev.mm || 20} mm`, { colour: PAL.water[5], life: 1.6 }); sound('klonk', m.x); break;
      case 'kaffe': shout(me.x, me.y, 26, 'Slurp', { life: 1.4 }); fx.emit('rok', me.x, me.y, 20, { small: true }); break;
      case 'lacka': for (let i = 0; i < 4; i++) fx.emit('bubblor', POND.cx + i - 1.5, POND.cy + 1, 0, {}); break;
      case 'alger': fx.emit('bubblor', POND.cx, POND.cy, 0, {}); break;
      case 'fynd': { const q = FIND[ev.id]; if (q) { fx.emit('stjarna', q.x, q.y, 10, {}); fx.emit('utrop', q.x, q.y, 16, {}); } break; }
      case 'bestallning': if (ev.ok) { fx.emit('konfetti', 26, 31, 30, {}); fx.emit('hjarta', 24.5, 29.5, 24, {}); } break;
      case 'bil-blot': forced = 5; if (!traffic.cars.some((c) => c.dir === 2 ? c.x > 50 && c.x < 57 : c.x < 48.5 && c.x > 41)) traffic.add(Math.random() < 0.4 ? 'cyklist' : 'volvo', 2, 55); break;
      case 'aska': cam.jolt = 0.4; break;
      default:
    }
  }

  // ---- API --------------------------------------------------------------------------------------------
  return {
    /**
     * Paint ahead for about ms (sprites and ground of the first view) and return how far it has come, 0..1.
     * Calling frame() does the same in smaller steps, so either works behind a loading screen.
     */
    warm(ms = 12, w = null) {
      if (loaded) return 1;
      world = w || world || { season: 'sommar', dryness: 0, owned: [], gauge: false, dance: false, hour: 12, week: 0, weather: { rain: 0, wind: 2, windDir: 1 }, pond: { level: 1 }, river: 1, fields: [], machines: [], tractors: [], neighbour: {} };
      size();
      if (!homed) home();
      view = cam.view();
      if (buf.width !== view.w || buf.height !== view.h) { buf.width = view.w; buf.height = view.h; g.imageSmoothingEnabled = false; }
      const done = prepare(ms);
      if (done >= 1 && w) {                                                    // the first picture paints crops, people and lights: take that hitch here
        frame(0, w);
        Object.assign(stats, { ms: 0, avg: 0, worst: 0, parts: {} });
      }
      return done;
    },
    /** A promise for the same thing. */
    ready: whenReady,
    get loaded() { return loaded; },
    /** Where coins fly: an element, or { x, y } in css px on the canvas. Without it the HUD's own counter is looked up. */
    setPurse(p) { purse = p || null; },
    frame, event, focus, stats, cam, fx, traffic, ambient,
    select(id) { if (id !== selected) { selected = id && (fieldById[id] || id === 'granne') ? id : null; selT = 0; } },
    setPlanRoute(l, machine) { planRoute = l && l.length ? { list: l, machine } : null; },
    setMarkers(l) { markers = (l || []).map((m) => ({ ...m })); },
    setInsets(i) { Object.assign(cam.insets, { top: 0, right: 0, bottom: 0, left: 0 }, i); },
    toScreen(x, y, z = 0) { const p = iso(x, y, z), d = cam.toDevice(p.x, p.y); return { x: d.x / cam.dpr, y: d.y / cam.dpr }; },
    say(target, text, ms) {
      if (!text) { says.clear(); return; }
      const life = ms ? ms / 1000 : 1.8 + String(text).length * 0.06;
      const who = typeof target === 'string' ? ambient.summon(target, life) || spot(target) : null;
      if (says.size > 2) says.delete(says.keys().next().value);
      says.set(typeof target === 'string' ? target : 'plats', { who, at: who ? null : target, text: String(text), t: 0, life });
    },
    zoomBy(f) { cam.stepZoom(f > 1 ? 1 : -1); },
    panBy(dx, dy) { cam.drag(-dx * cam.dpr, -dy * cam.dpr); },
    hitAt,
    destroy() { gest.destroy(); ro?.disconnect(); window.removeEventListener('resize', onWin); },
  };
  /** Things that can speak without being alive: signs, the mill, the tractor. */
  function spot(id) {
    if (id === 'traktor') { const r = [...rigs.values()][0]; if (r) return { get x() { return r.x; }, get y() { return r.y; }, h: 24 }; }
    if (id === 'boj') return { ...BUOY_SPOT, h: 20 };
    if (id === 'raps' || id === 'granne') return { ...middle('granne'), h: 10 };
    if (id === 'kanon') { const c = [...carts.entries()].find(([k, q]) => k !== 'granne' && q.x !== undefined)?.[1]; if (c) return { get x() { return c.x; }, get y() { return c.y; }, h: 18 }; }
    const car = traffic.cars.find((c) => c.k.id === id && ctxAmb.view.near(c.x, ROAD_Y));
    if (car) return { get x() { return car.x; }, y: ROAD_Y, h: 22 };
    const s = still.find((t) => t.id === id);
    if (s) { const b = s.house && bld(s.house.kind, s.house.opt); return { x: s.x, y: s.y, h: Math.min(70, (b?.sprite.oy || 30) - 4) }; }
    return { x: YARD.x + 5, y: YARD.y + 2, h: 20 };
  }
}
