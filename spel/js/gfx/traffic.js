// Landsvägen: ambient traffic, all make-believe and only for the mood.
//
// It lives in real time (a car takes the seconds a car should take) while the
// farm's clock races; the clock only decides who is out driving. Everybody keeps
// to the right, keeps their distance, and queues politely behind a tractor for
// about four seconds. Then they honk, once, the Swedish way.

import * as V from './vehicles.js';
import { COUNTRY_ROAD } from '../data/map.js';
import { iso } from './px.js';

const { x0: X0, x1: X1, y: ROW, busStop: STOP } = COUNTRY_ROAD;
export const ROAD_Y = ROW + 0.5;
export const LANE = 0.36;                                 // lane centre, tiles from the middle of the road
const END0 = X0 - 14, END1 = X1 + 15;                    // out in the mist at the edge of the map

// v = cruising speed in tiles/s, a = how eager. tow = what it pulls.
const KIND = {
  volvo:       { v: 3.0, a: 2.6, id: 'bil' },
  brevbil:     { v: 2.5, a: 2.4, id: 'brevbil' },
  mjolkbil:    { v: 2.3, a: 1.2, id: 'mjolkbil' },
  buss:        { v: 2.4, a: 1.3, id: 'buss' },
  epa:         { v: 1.5, a: 1.4, id: 'epa' },
  husvagnsbil: { v: 2.1, a: 1.3, id: 'husvagn', tow: 'husvagn' },
  cyklist:     { v: 1.05, a: 1.6, id: 'cyklist', slim: true },
  moped:       { v: 1.7, a: 1.8, id: 'moped', slim: true },
  veteranbil:  { v: 1.8, a: 1.2, id: 'veteranbil' },
};
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const pick = (list) => {
  let sum = 0;
  for (const [, w] of list) sum += w;
  let r = Math.random() * sum;
  for (const [k, w] of list) if ((r -= w) <= 0) return k;
  return list[0][0];
};
const between = (h, a, b) => (a <= b ? h >= a && h < b : h >= a || h < b);

const missing = new Set();
function sprite(kind, dir, opt) {
  if (missing.has(kind)) return null;
  try { return V.vehicle(kind, dir, opt); } catch { missing.add(kind); return null; }
}
const infoMemo = new Map();
/** Size of a vehicle whatever the art module knows about it. */
export function carInfo(kind) {
  let i = infoMemo.get(kind);
  if (!i) {
    let raw = {};
    try { raw = V.vehicleInfo?.(kind) || {}; } catch { /* not drawn yet */ }
    const len = raw.len || 1.2, many = (v) => (Array.isArray(v) ? v.length : v || 1);
    i = { ...raw, len, hitch: raw.hitch ?? len / 2, tow: raw.tow ?? len / 2 + 0.2, frames: many(raw.frames), variants: many(raw.variants), lights: raw.lights || null, tails: raw.tail || raw.tails || null, exhaust: raw.exhaust || null };
    infoMemo.set(kind, i);
  }
  return i;
}

/** Who is on the road at this hour? Returns [[kind, weight], ...] and how many cars to keep around. */
function mood(w, day) {
  const h = w.hour, wk = w.week, weekend = day >= 5, night = between(h, 21.5, 4.5), sunny = (w.weather?.rain || 0) < 0.1;
  const list = [['volvo', night ? 3 : 7]];
  if (!weekend && between(h, 8, 15)) list.push(['brevbil', 1.6]);
  if (between(h, 4, 10)) list.push(['mjolkbil', 2.2]);
  if (!night) list.push(['mjolkbil', 0.25]);
  if (between(h, 7, 21)) list.push(['husvagnsbil', wk === 2 ? 3 : wk === 1 ? 1 : wk === 3 ? 0.6 : 0.2]);
  if ((day === 4 || day === 5) && between(h, 17, 3)) list.push(['epa', 7]);
  else if (between(h, 15, 22)) list.push(['epa', 0.7]);
  if (sunny && between(h, 7, 20)) list.push(['cyklist', weekend ? 4.5 : 0.8]);
  if (sunny && between(h, 16, 23)) list.push(['moped', 0.9]);
  if (day === 6 && sunny && between(h, 9, 19)) list.push(['veteranbil', 4]);
  const party = (day === 4 || day === 5) && between(h, 18, 2);
  const n = night ? (party ? 5 : 2.2) : between(h, 6, 9) || between(h, 15, 18) ? 9 : 7;
  return { list, n: w.season === 'vinter' ? n * 0.5 : n };
}

export function createTraffic({ sound = () => {} } = {}) {
  const cars = [];
  let serial = 0, lastTime = null, wait = 0, cold = true;

  function add(kind, dir, x, opt = {}) {
    const k = KIND[kind], i = carInfo(kind);
    const car = {
      n: ++serial, kind, dir, k, i, x, off: 0, v: k.v * 0.9, v0: k.v * rnd(0.92, 1.08), far: rnd(9),
      variant: opt.variant ?? Math.floor(rnd(i.variants)), trail: k.tow ? { kind: k.tow, i: carInfo(k.tow), variant: Math.floor(rnd(carInfo(k.tow).variants)) } : null,
      stuck: 0, honked: 0, brake: 0, wet: 0, soak: 0, stop: opt.stop ? 'to' : null, wait: 0, beat: rnd(1), jolt: 0, seen: false,
    };
    if (!car.trail && kind === 'volvo' && Math.random() < 0.12) car.trail = { kind: 'slapvagn', i: carInfo('slapvagn'), variant: Math.floor(rnd(carInfo('slapvagn').variants)) };
    if (car.trail) car.back = i.hitch + car.trail.i.tow + car.trail.i.len / 2; else car.back = i.len / 2;
    car.front = i.len / 2;
    cars.push(car);
    return car;
  }
  const s = (c) => (c.dir === 0 ? c.x : -c.x);                             // progress along its own lane
  const roomAt = (dir, x) => cars.every((c) => c.dir !== dir || Math.abs(c.x - x) > 4.2);
  function enter(kind, dir = Math.random() < 0.5 ? 0 : 2, opt) {
    const x = dir === 0 ? END0 : END1;
    if (!roomAt(dir, x)) return null;
    return add(kind, dir, x, opt);
  }

  // Things that happen at a clock time: [hour, test(day, week), make()]
  const timetable = [
    [5.3, (d) => d % 2 === 0 && d < 6, () => enter('mjolkbil', 0, {})],
    [6.4, (d, w) => d < 5 && w !== 2, () => enter('buss', 0, { stop: true })],
    [14.6, (d, w) => d < 5 && w !== 2, () => enter('buss', 0, { stop: true })],
    [10.2, (d) => d < 5, () => enter('brevbil', 2)],
    [20.5, (d) => d === 4 || d === 5, () => { enter('epa', 0); wait = 0.8; }],
    [11, (d) => d === 6, () => enter('veteranbil')],
  ];

  function timetableTick(w, day) {
    if (lastTime !== null && w.time > lastTime && w.time - lastTime < 6) {
      const h1 = w.hour, h0 = h1 - (w.time - lastTime);
      for (const [h, ok, make] of timetable) if (((h > h0 && h <= h1) || (h - 24 > h0 && h - 24 <= h1)) && ok(day, w.week)) make();
    }
    lastTime = w.time;
  }

  /**
   * ctx: { world, day, tractors: [{ x, y, dir, v, len }], critters: [{ x, y }], spray: { x, y, r } | null, fx, shout(x, y, z, text), passenger(x, y) }
   */
  function update(dt, ctx) {
    const { world: w, day, tractors, critters, spray, fx } = ctx;
    const m = mood(w, day);
    if (cold) {                                                           // open on a road that already has a life
      cold = false;
      for (let i = 0, n = Math.round(m.n * 0.8); i < n; i++) {
        const dir = i % 2 ? 0 : 2, x = 6 + (i + rnd(0.7)) * (46 / n);
        if (roomAt(dir, x)) add(pick(m.list), dir, x);
      }
    }
    timetableTick(w, day);
    wait -= dt;
    if (wait <= 0 && cars.length < Math.min(15, m.n)) {
      const kind = pick(m.list), dir = Math.random() < 0.5 ? 0 : 2;
      const c = enter(kind, dir);
      if (c && kind === 'cyklist' && Math.random() < 0.6) { c.v0 = 1; const b = add('cyklist', dir, c.x + (dir === 0 ? -1.1 : 1.1)); b.v0 = 1.02; }
      wait = rnd(0.7, 3.2);
    }

    const rain = w.weather?.rain || 0;
    for (const c of cars) {
      const me = s(c), fwd = c.dir === 0 ? 1 : -1;
      let v0 = c.v0 * (w.season === 'vinter' ? 0.75 : 1), gap = 99, dv = 0, slow = null, overtaking = false;
      const consider = (pos, back, v, who) => {
        const g = pos - back - (me + c.front);
        if (pos > me && g < gap) { gap = g; dv = c.v - v; slow = who; }
      };
      for (const o of cars) {
        if (o === c || o.dir !== c.dir) continue;
        if (o.k.slim && !c.k.slim) {
          // Pass a bicycle when nobody is coming, otherwise stay behind it
          const d = s(o) - me;
          if (d > -1.6 && d < 4.5) {
            const free = c.off > 0.12 || cars.every((q) => q.dir === c.dir || (q.x - c.x) * fwd < -1 || (q.x - c.x) * fwd > 9);
            if (free) { overtaking = true; continue; }
          }
        }
        consider(s(o), o.back, o.v, o);
      }
      for (const t of tractors) {
        if (Math.abs(t.y - ROAD_Y) > 1.1) continue;
        const along = t.dir === c.dir ? t.v : 0;
        const crossing = t.dir !== 0 && t.dir !== 2;
        if (!crossing && t.dir !== c.dir) continue;                          // it has its own lane
        consider(t.x * fwd, t.back ?? 1, along, t);
      }
      for (const a of critters) if (Math.abs(a.y - ROAD_Y) < 0.9) consider(a.x * fwd, 0.5, 0, a);

      // the bus calls at the shelter, just short of it so that it can be seen
      if (c.stop === 'to') consider(STOP - 1, 0, 0, null);
      if (c.stop === 'to' && c.v < 0.05 && Math.abs(me + c.front - (STOP - 1.6)) < 1.2) { c.stop = 'at'; c.wait = 2.6; ctx.passenger?.(c.x + c.front - 0.4, ROAD_Y + 0.8); }
      if (c.stop === 'at') { v0 = 0; c.wait -= dt; if (c.wait <= 0) c.stop = 'gone'; }

      // Bengt-Åke waters the road again
      if (spray && Math.abs(spray.y - ROAD_Y) < spray.r + 0.4) {
        const d = (spray.x - c.x) * fwd;
        if (Math.abs(d) < spray.r) {
          if (c.wet <= 0) { sound('plask', c.x); ctx.shout?.(c.x, ROAD_Y, 16, c.k.slim ? 'Brr!' : 'Oj!'); c.brake = 0.8; }
          c.wet = 5; c.soak -= dt; v0 *= 0.45;
          if (c.soak <= 0) { c.soak = 0.22; fx.emit?.('stank', c.x, ROAD_Y + (c.lane || 0), 8, { dir: -fwd, n: 16 }); }
        } else if (d > 0 && d < spray.r + 2) v0 *= 0.6;
      }
      c.wet = Math.max(0, c.wet - dt);

      // Intelligent driver model: smooth braking and queues for one line of maths
      const want = 0.55 + Math.max(0, c.v * 0.7 + (c.v * dv) / (2 * Math.sqrt(c.k.a * 3)));
      const free = v0 > 0.01 ? Math.pow(c.v / v0, 4) : 1;
      let acc = c.k.a * (1 - free - (gap < 40 ? Math.pow(want / Math.max(0.12, gap), 2) : 0));
      if (v0 === 0) acc = -4;
      acc = Math.max(-9, Math.min(c.k.a, acc));
      c.v = Math.max(0, c.v + acc * dt);
      if (gap < 0.1) c.v = Math.min(c.v, Math.max(0, c.v - dv));
      c.x += c.v * dt * fwd; c.far += c.v * dt;
      c.brake = acc < -0.7 || c.v < 0.05 ? 0.25 : Math.max(0, c.brake - dt);

      const lat = overtaking ? 0.42 : 0;                                     // out towards the middle and back
      c.off += (lat - c.off) * (1 - Math.exp(-dt * 4));
      c.lane = (LANE + (c.k.slim ? 0.13 : 0) - c.off) * fwd;

      if (slow && !c.k.slim && gap < 1.6 && c.v < c.v0 * 0.6) c.stuck += dt; else c.stuck = Math.max(0, c.stuck - dt * 0.5);
      const boss = slow && slow.kind === undefined;                          // the tractor, not another car
      if (boss && c.stuck > 4 && c.honked < 2) { c.honked++; c.stuck = -3 - rnd(4); honk(c, ctx); }

      if (c.kind === 'epa' && !w.quiet) {                                    // music at a hundred and twenty
        c.beat -= dt;
        if (c.beat <= 0) { c.beat = 0.62; c.jolt = 0.14; if (Math.random() < 0.7) fx.emit?.('not', c.x - 0.2 * fwd, ROAD_Y + c.lane, 16); }
      }
      c.jolt = Math.max(0, c.jolt - dt);
      if (rain > 0.3 && c.v > 1.5 && Math.random() < dt * 5) fx.emit?.('stank', c.x - 0.5 * fwd, ROAD_Y + c.lane, 0, { dir: -fwd, n: 2 });
    }
    for (let i = cars.length - 1; i >= 0; i--) { const c = cars[i]; if (c.x < END0 - 2 || c.x > END1 + 2) cars.splice(i, 1); }
  }

  function honk(c, ctx) {
    c.jolt = 0.2;
    ctx.shout?.(c.x, ROAD_Y + (c.lane || 0), 18, c.k.slim ? 'Pling!' : c.kind === 'veteranbil' ? 'Aoga!' : 'Tut!');
    sound(c.k.slim ? 'pling' : 'tut', c.x);
  }

  /** put(sprite, x, y, z, id, ref, after) adds a sorted thing; lamp({...}) adds a light. */
  function draw(put, lamp, { night, rain, t }) {
    const lit = night > 0.25 || rain > 0.35;
    for (const c of cars) {
      const y = ROAD_Y + (c.lane ?? 0), fwd = c.dir === 0 ? 1 : -1;
      const z = c.jolt > 0.07 ? 1 : 0;
      const wag = c.wet > 0 || rain > 0.25;
      const sp = sprite(c.kind, c.dir, { frame: Math.floor(c.far * 6) % c.i.frames, variant: c.variant });
      if (!sp) continue;
      put(sp, c.x, y, z, c.k.id, c, (g, wx, wy) => extras(g, wx, wy, c, lit, wag, t));
      if (c.trail) {
        const tx = c.x - fwd * (c.i.hitch + c.trail.i.tow);
        const ts = sprite(c.trail.kind, c.dir, { frame: Math.floor(c.far * 6) % c.trail.i.frames, variant: c.trail.variant });
        if (ts) put(ts, tx, y, 0, c.k.id, c, c.brake > 0 && c.dir === 2 ? (g, wx, wy) => glow(g, wx, wy, c.trail.i, 2, '#df5548') : null);
      }
      if (lit && !(c.k.slim && c.kind === 'cyklist' && night < 0.25)) {
        const p = iso(c.x, y), i = c.i, l = i.lights?.[c.dir] || [{ x: 8 * fwd, y: 2 * fwd - 6 }];
        const up = c.k.slim ? 8 : 6;                                           // px from lamp to road
        for (const q of l.slice(0, 2)) lamp(p.x + q.x, p.y + q.y + up, c.k.slim ? 34 : 70, '#fdf09a', 'stralkastare', up, c.dir);
      }
    }
  }
  const DOTS = [{ x: 7, y: -1 }];
  function glow(g, wx, wy, i, dir, c) {
    g.fillStyle = c;
    for (const q of i.tails?.[dir] || DOTS) { g.fillRect(wx + q.x - 1, wy + q.y - 1, 2, 2); }
  }
  function extras(g, wx, wy, c, lit, wag, t) {
    if (c.dir === 2 && !c.k.slim && (c.brake > 0 || lit)) glow(g, wx, wy, c.i, 2, c.brake > 0 ? '#ff7a5c' : '#b72f3c');
    if (wag && c.dir === 0 && !c.k.slim) {                                   // wipers on the pane that faces us
      const w = c.i.wiper || { x: Math.round(c.i.len * 4), y: -7 }, a = Math.floor(t * 7) % 4, d = [0, 1, 2, 1][a];
      g.fillStyle = '#2a1a2e';
      for (let k = 0; k < 4; k++) g.fillRect(wx + w.x + Math.round((k * (d - 1)) / 2), wy + w.y - k, 1, 1);
    }
  }

  return {
    cars, update, draw,
    honk: (c, ctx) => honk(c, ctx),
    /** Sweep the road, for tests and for the long table in the last autumn. */
    clear(fresh = false) { cars.length = 0; cold = fresh; lastTime = null; },
    add: (kind, dir, x) => add(kind, dir, x),
  };
}
