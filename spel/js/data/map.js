// The farm. Pure data plus helpers, no DOM: the simulation measures driving
// distance on the same roads that the renderer draws.
//
// Tiles: x runs down-right on screen, y down-left (see gfx/px.js). Tile (x, y)
// covers x..x+1, y..y+1; its centre is (x + .5, y + .5).

export const MAP_W = 56;
export const MAP_H = 48;

// ---- roads -----------------------------------------------------------------
// kind 'grus' = gravel, 'asfalt' = the country road (faster, but has traffic).
const line = (kind, ...pts) => ({ kind, pts });
export const ROAD_LINES = [
  line('asfalt', [-6, 43], [62, 43]),                         // landsvägen
  line('grus', [26, 42], [26, 34]),                           // infarten
  line('grus', [8, 33], [32, 33]),                            // gårdsvägen
  line('grus', [8, 42], [8, 25], [7, 25], [7, 17]),           // västra vägen
  line('grus', [32, 33], [32, 26], [33, 26], [33, 17]),       // mittvägen upp mot dammen
  line('grus', [7, 17], [18, 17], [18, 18], [27, 18], [27, 17], [45, 17]),  // dammvägen
  line('grus', [33, 26], [45, 26]),                           // östra tvärvägen
  line('grus', [45, 17], [45, 42]),                           // gränsvägen mot Bengt-Åke
  line('grus', [8, 25], [20, 25], [20, 33]),                  // korsvägen bakom ladan
  line('grus', [18, 17], [18, 12]),                           // stigen till mossen
  line('grus', [37, 17], [37, 13]),                           // stigen till sandlyckan
  line('grus', [45, 24], [49, 24]),                           // Bengt-Åkes infart
];

const key = (x, y) => (y + 64) * 256 + (x + 64);
const roads = new Map();
for (const { kind, pts } of ROAD_LINES) {
  for (let i = 0; i + 1 < pts.length; i++) {
    let [x, y] = pts[i];
    const [x1, y1] = pts[i + 1];
    const dx = Math.sign(x1 - x), dy = Math.sign(y1 - y);
    for (;;) {
      if (roads.get(key(x, y)) !== 'asfalt') roads.set(key(x, y), kind);
      if (x === x1 && y === y1) break;
      x += dx; y += dy;
    }
  }
}
/** 'grus' | 'asfalt' | undefined */
export const roadAt = (x, y) => roads.get(key(x, y));

/** The gravelled farmyard. */
export const YARD = { x: 21, y: 29, w: 11, h: 5 };
export const inYard = (x, y) => x >= YARD.x && y >= YARD.y && x < YARD.x + YARD.w && y < YARD.y + YARD.h;

// ---- fields ----------------------------------------------------------------
// rect in tiles. gate = road tile where the tractor turns in. reel = tile on the
// headland where the hose reel (slangvinda) stands. pull = the way the cannon
// cart is dragged out from the reel; it is reeled back in while it waters.
// Every field is 2 ha, so one giva (20 mm) is always 400 m3. Soil, unlock year and
// names are in balance.js, keyed by id.
export const FIELDS = [
  { id: 'hem',   rect: { x: 10, y: 26, w: 9, h: 6 }, gate: { x: 14, y: 33 }, reel: { x: 9, y: 29 },  pull: 'x+' },
  { id: 'stor',  rect: { x: 21, y: 19, w: 11, h: 5 }, gate: { x: 33, y: 21 }, reel: { x: 32, y: 21 }, pull: 'x-' },
  { id: 'backe', rect: { x: 35, y: 19, w: 9, h: 6 }, gate: { x: 33, y: 22 }, reel: { x: 34, y: 22 }, pull: 'x+' },
  { id: 'pil',   rect: { x: 10, y: 35, w: 9, h: 6 }, gate: { x: 8, y: 37 }, reel: { x: 9, y: 37 },  pull: 'x+' },
  { id: 'norr',  rect: { x: 9, y: 19, w: 11, h: 5 }, gate: { x: 7, y: 21 }, reel: { x: 8, y: 21 },  pull: 'x+' },
  { id: 'soder', rect: { x: 34, y: 35, w: 9, h: 6 }, gate: { x: 45, y: 37 }, reel: { x: 43, y: 37 }, pull: 'x-' },
  { id: 'mosse', rect: { x: 8, y: 10, w: 9, h: 6 }, gate: { x: 18, y: 13 }, reel: { x: 17, y: 13 }, pull: 'x-' },
  { id: 'sand',  rect: { x: 39, y: 10, w: 9, h: 6 }, gate: { x: 37, y: 13 }, reel: { x: 38, y: 13 }, pull: 'x+' },
];
export const NEIGHBOUR_FIELD = { id: 'granne', rect: { x: 47, y: 28, w: 8, h: 12 }, reel: { x: 47, y: 27 }, pull: 'y+' };
export const fieldById = Object.fromEntries(FIELDS.map((f) => [f.id, f]));
const inRect = (r, x, y) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
export const fieldAt = (x, y) => FIELDS.find((f) => inRect(f.rect, Math.floor(x), Math.floor(y))) || null;

// ---- water -----------------------------------------------------------------
export const RIVER = { width: 1.5, pts: [[-6, 8.5], [2, 7.5], [9, 5.5], [16, 5], [23, 3.4], [31, 4], [38, 5.5], [46, 4.6], [52, 6.5], [62, 6]] };
function distToRiver(x, y) {
  let best = 1e9;
  for (let i = 0; i + 1 < RIVER.pts.length; i++) {
    const [ax, ay] = RIVER.pts[i], [bx, by] = RIVER.pts[i + 1];
    const vx = bx - ax, vy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy)));
    best = Math.min(best, Math.hypot(x - ax - vx * t, y - ay - vy * t));
  }
  return best;
}
/** > 0 inside the river, 1 in the middle. */
export const riverAt = (x, y) => 1 - distToRiver(x, y) / RIVER.width;

export const POND = { cx: 27.5, cy: 11.3, rx: 6.6, ry: 4.1 };
/**
 * Bed depth of the pond at a point, 0 at the full shoreline to 1 at the deepest
 * spot, negative on land. The water covers every point where bed > 1 - level.
 */
export function pondBed(x, y, grow = 1) {
  const dx = (x - POND.cx) / (POND.rx * grow), dy = (y - POND.cy) / (POND.ry * grow);
  const a = Math.atan2(dy, dx);
  const wob = 1 + 0.07 * Math.sin(3 * a + 0.6) + 0.05 * Math.sin(5 * a + 2);
  const r = Math.hypot(dx, dy) / wob;
  return r >= 1 ? 1 - r : Math.pow(1 - r * r, 0.75);
}
export const BUOY_SPOT = { x: 28.4, y: 11.6 };
export const JETTY = { x: 24, y: 14.4 };                       // bryggan, mätstickan står här
export const PUMP = { x: 21, y: 14 };                          // pumphuset
export const INTAKE = { x: 24, y: 5.4 };                       // intaget i ån

// ---- buildings and landmarks -------------------------------------------------
// kind = sprite name in gfx/buildings.js. (x, y) is the back corner of the footprint w x d tiles.
export const BUILDINGS = [
  { id: 'boning', kind: 'langa',     x: 21, y: 26.4, w: 5, d: 2.4 },     // farmor Gärdas länga
  { id: 'lada',   kind: 'lada',      x: 28, y: 26.6, w: 3.4, d: 4 },
  { id: 'silo',   kind: 'silo',      x: 26.6, y: 26.9, w: 1.2, d: 1.2 },
  { id: 'pump',   kind: 'pumphus',   x: 20.6, y: 13.6, w: 1.4, d: 1.2 },
  { id: 'kvarn',  kind: 'kvarn',     x: 50.5, y: 10.5, w: 2, d: 2 },
  { id: 'granne', kind: 'grannhus',  x: 49, y: 20, w: 4.2, d: 2.4 },
  { id: 'granlada', kind: 'grannlada', x: 50, y: 24.4, w: 3, d: 2.4 },
  { id: 'kyrka',  kind: 'kyrka',     x: 4, y: 0.5, w: 3.6, d: 2 },
  { id: 'busskur', kind: 'busskur',  x: 30, y: 44.4, w: 1.4, d: 0.8 },
  { id: 'torp',   kind: 'torp',      x: 12, y: 45, w: 2.6, d: 1.8 },
];
// Places the player can buy a thing onto (gfx draws them when owned). See upgrades in balance.js.
export const SPOTS = {
  butik: { x: 27.6, y: 40.6 }, bikupor: { x: 23, y: 36.5 }, hons: { x: 21.2, y: 31.6 }, flagga: { x: 23.4, y: 30.4 },
  majstang: { x: 22, y: 38.6 }, brunn: { x: 34.6, y: 15.4 }, luftare: { x: 25, y: 10 }, skjul: { x: 21.4, y: 29.4 },
  traktor1: { x: 27, y: 32 }, traktor2: { x: 29, y: 32 }, kanon1: { x: 24, y: 32 }, kanon2: { x: 22, y: 32 },
};

// ---- free ground, for trees and wandering animals ----------------------------
/** What the ground is: 'asfalt' 'grus' 'gard' 'falt' 'damm' 'strand' 'a' 'hus' 'gras' */
export function groundAt(x, y) {
  const cx = x + 0.5, cy = y + 0.5;
  const r = roadAt(x, y);
  if (r) return r;
  if (inYard(x, y)) return 'gard';
  if (FIELDS.some((f) => inRect(f.rect, x, y)) || inRect(NEIGHBOUR_FIELD.rect, x, y)) return 'falt';
  const b = pondBed(cx, cy);
  if (b > 0) return 'damm';
  if (b > -0.22) return 'strand';
  if (riverAt(cx, cy) > -0.35) return 'a';
  for (const h of BUILDINGS) if (x + 1 > h.x - 0.4 && y + 1 > h.y - 0.4 && x < h.x + h.w + 0.4 && y < h.y + h.d + 0.4) return 'hus';
  return 'gras';
}

// ---- driving -----------------------------------------------------------------
const drivable = (x, y) => roadAt(x, y) || inYard(x, y);
const cost = (x, y) => (roadAt(x, y) === 'asfalt' ? 0.6 : 1);

const memo = new Map();
/**
 * Shortest drive between two drivable tiles, as [{x, y}, ...] including both
 * ends (tile corners, add .5 for centres), with .len = length weighted by road
 * type. Memoised, treat the result as read only. null if there is no way.
 */
export function route(a, b) {
  const id = `${a.x},${a.y}>${b.x},${b.y}`;
  if (memo.has(id)) return memo.get(id);
  const start = key(a.x, a.y), goal = key(b.x, b.y);
  const best = new Map([[start, 0]]), from = new Map(), open = [[0, a.x, a.y]];
  let out = null;
  while (open.length) {
    let m = 0;
    for (let i = 1; i < open.length; i++) if (open[i][0] < open[m][0]) m = i;
    const [d, x, y] = open.splice(m, 1)[0];
    if (key(x, y) === goal) {
      const path = [];
      for (let k = goal, p = { x, y }; p; p = from.get(k), k = p && key(p.x, p.y)) path.push(p);
      out = path.reverse();
      out.len = d;
      break;
    }
    if (d > best.get(key(x, y))) continue;
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!drivable(nx, ny) || nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
      const nd = d + cost(nx, ny), k = key(nx, ny);
      if (nd < (best.get(k) ?? Infinity)) { best.set(k, nd); from.set(k, { x, y }); open.push([nd, nx, ny]); }
    }
  }
  memo.set(id, out);
  return out;
}

/** Drivable parking tile in the yard. */
export const HOME = { x: 26, y: 32 };
/** Landsvägen, for the traffic: lanes at these y values, driving on the right. */
export const COUNTRY_ROAD = { y: 43, x0: -6, x1: 62, busStop: 30 };
