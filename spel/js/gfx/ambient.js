// Everyone who lives here and everything that has no job: hens, the dog, the
// frog on the buoy, farmor on her bench. Nothing in this file affects the game.
//
// Creatures live in real time. Hours race by while a week is played, so the
// clock only opens doors ("it is dawn, a hare may come"); once someone has
// turned up they stay long enough to be noticed.
//
// Hit ids match PRATBUBBLOR in data/texts.js where a line exists.

import * as P from './people.js';
import * as V from './vehicles.js';
import { BUOY_SPOT, JETTY, NEIGHBOUR_FIELD, POND, RIVER, SPOTS, inYard, pondBed, roadAt, route } from '../data/map.js';

const TAU = Math.PI * 2;
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const pick = (l) => l[(Math.random() * l.length) | 0];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const between = (h, a, b) => (a <= b ? h >= a && h < b : h >= a || h < b);
const dirOf = (dx, dy, was = 0) => (Math.abs(dx) + Math.abs(dy) < 1e-4 ? was : Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3);

export const BENCH = { x: 24.6, y: 29.25 };
const DOOR = { x: 23.4, y: 29.3 };
const BENGT = { x: 46.35, y: 33.4 };
const GRAZE = { x0: 58.6, y0: 17.6, x1: 63.4, y1: 21.4 };      // Törstarp has no cows. The neighbour does.
const STORK = [{ x: 19.6, y: 9.4 }, { x: 35.6, y: 8.3 }, { x: 30.4, y: 24.8 }, { x: 47, y: 18.6 }, { x: 20.4, y: 8 }];
const DEER = [{ x: 22, y: 35.6 }, { x: 30, y: 38 }, { x: 5.4, y: 29 }, { x: 30.5, y: 25 }];
const POLE = SPOTS.majstang;

// ---- sprites, tolerant of anything not drawn yet ------------------------------
const FPS = { ga: 8, sta: 1.6, vinka: 5, dansa: 5, sova: 0.8, sitta: 1, vifta: 7, flyga: 9 };
const dead = new Set(), infos = new Map();
export function actorSprite(kind, dir, pose, clock) {
  const k = kind + pose;
  if (dead.has(k)) return null;
  if (P.ACTORS && !P.ACTORS.includes(kind)) { dead.add(k); return null; }     // better nobody than somebody else
  try { return P.actor(kind, { dir, pose, frame: Math.floor(clock) }); } catch { dead.add(k); return null; }
}
export function actorInfo(kind) {
  let i = infos.get(kind);
  if (!i) { try { i = P.actorInfo?.(kind) || {}; } catch { i = {}; } infos.set(kind, i); }
  return i;
}

// ---- finding the way ----------------------------------------------------------
function nearRoad(x, y) {
  const tx = Math.floor(x), ty = Math.floor(y);
  for (let r = 0; r < 9; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
    if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
    const X = tx + i, Y = ty + j;
    if (roadAt(X, Y) || (inYard(X, Y) && !(X >= 28 && Y < 31))) return { x: X, y: Y };
  }
  return null;
}
/** Walk by road when it is far, cut across the grass when it is not. */
function wayTo(ax, ay, bx, by) {
  const far = Math.hypot(ax - bx, ay - by);
  if (far > 3.5) {
    const a = nearRoad(ax, ay), b = nearRoad(bx, by), r = a && b && route(a, b);
    if (r && r.length < far * 2.4 + 6) {
      const pts = r.map((p) => ({ x: p.x + 0.5, y: p.y + 0.5 }));
      while (pts.length > 1 && Math.hypot(pts[1].x - ax, pts[1].y - ay) < Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) + 0.5) pts.shift();
      if (Math.hypot(ax - pts[0].x, ay - pts[0].y) > far) return [{ x: bx, y: by }];
      while (pts.length > 1 && Math.hypot(pts[pts.length - 2].x - bx, pts[pts.length - 2].y - by) < 1.2) pts.pop();
      return [...pts, { x: bx, y: by }];
    }
  }
  return [{ x: bx, y: by }];
}

export function createAmbient({ flowers = [], reduced = false, sound = () => {}, buoySpot = BUOY_SPOT } = {}) {
  const all = [];
  let ctx = null;                                            // the frame we are in

  class Actor {
    constructor(id, kind, x, y, o = {}) {
      Object.assign(this, { id, kind, x, y, z: 0, dir: 1, pose: 'sta', rest: 'sta', path: [], speed: actorInfo(kind).speed || 1.2, clock: rnd(9), hidden: false, wait: rnd(2), hop: 0, hopH: 0, busy: 0, h: 16 }, o);
      this.h = actorInfo(kind).h || this.h;
      all.push(this);
    }
    go(x, y, speed) { this.path = wayTo(this.x, this.y, x, y); if (speed) this.speed = speed; return this; }
    step(dt) {
      if (this.busy > 0) { this.busy -= dt; if (this.busy <= 0) this.pose = this.rest; }
      let left = this.speed * dt, moved = false;
      while (this.path.length && left > 0) {
        const p = this.path[0], dx = p.x - this.x, dy = p.y - this.y, d = Math.hypot(dx, dy);
        if (d > 0.02) this.dir = dirOf(dx, dy, this.dir);
        if (d <= left) { this.x = p.x; this.y = p.y; left -= d; this.path.shift(); } else { this.x += (dx / d) * left; this.y += (dy / d) * left; left = 0; }
        moved = true;
      }
      if (moved) this.pose = 'ga'; else if (this.busy <= 0) this.pose = this.rest;
      this.clock += dt * (FPS[this.pose] || 4) * (this.pose === 'ga' ? clamp(this.speed / 1.3, 0.7, 2.2) : 1);
      if (this.hop > 0) { this.hop = Math.max(0, this.hop - dt * 2.4); this.hopH = Math.sin((1 - this.hop) * Math.PI) * 7; } else this.hopH = 0;
      return moved;
    }
    act(pose, s) { this.pose = pose; this.busy = s; }
    jump() { this.hop = 1; }
  }
  const emit = (...a) => ctx?.fx.emit?.(...a);

  // ---- the household ------------------------------------------------------------
  const me = new Actor('spelare', 'spelare', 25.4, 31.2, { speed: 2.6, h: 22 });
  const dog = new Actor('hund', 'hund', 24.1, 31.6, { h: 10 });
  const cat = new Actor('katt', 'katt', 22.6, 29.5, { rest: 'sova', hidden: true, h: 8 });
  const garda = new Actor('garda', 'garda', BENCH.x, BENCH.y, { rest: 'sitta', hidden: true, h: 18 });
  const bengt = new Actor('bengtake', 'bengt', BENGT.x, BENGT.y, { h: 22 });
  const hens = [];
  const cows = [0, 1, 2].map((i) => new Actor('ko', i === 1 ? 'ko2' : 'ko', rnd(GRAZE.x0, GRAZE.x1), rnd(GRAZE.y0, GRAZE.y1), { speed: 0.35, dir: pick([0, 1, 2]), h: 16, wait: 2 + i * 3 }));
  const stork = new Actor('stork', 'stork', STORK[0].x, STORK[0].y, { speed: 0.6, spot: 0, h: 20, wait: 6 });
  const ducks = ['and2', 'andunge', 'andunge', 'andunge', 'and'].map((kind, i) => new Actor('and', kind, POND.cx - 2 + i * 0.7, POND.cy + 1 + (i % 2) * 0.5, { v: i, a: 2.4 - i * 0.34, h: 7 }));
  const frog = new Actor('groda', 'groda', JETTY.x + 0.4, JETTY.y + 0.2, { state: 'vila', wait: 4, h: 6 });
  const birds = [0, 1, 2, 3, 4].map(() => new Actor('fagel', 'fagel', 29.5 + rnd(-2, 2), 33 + rnd(-0.7, 0.7), { speed: 1, h: 5 }));
  const swallows = [0, 1, 2, 3, 4].map((i) => ({ i, a: rnd(TAU), r: rnd(3, 6), cx: i < 3 ? 29.5 : POND.cx, cy: i < 3 ? 29 : POND.cy, k: rnd(0.7, 1.15) * (i % 2 ? 1 : -1), z: rnd(34, 60), on: 0 }));
  const flies = [];
  const guests = new Map();                                  // hare, deer, boar, hedgehog, visitors
  const dancers = [];
  let crew = null;                                           // the students' trip with the buoy
  const boat = { x: JETTY.x - 1.2, y: JETTY.y - 0.4, dir: 0, variant: 1, bob: 0 };
  let trout = null, troutT = 3, ringT = 0, pingT = 3, hogT = 14, wild = 0, hadBuoy = null;

  const waterAt = (x, y, level) => pondBed(x, y) > 1 - level + 0.12;

  // ---- each one's little life -----------------------------------------------------
  function farmer(dt) {
    const tr = ctx.tractors[0];
    if (tr && tr.moving) {                                   // someone has to drive
      if (Math.hypot(tr.x - me.x, tr.y - me.y) < 3 || me.driving) { me.driving = true; me.hidden = true; me.x = tr.x; me.y = tr.y; me.path = []; return; }
      if (!me.path.length || rnd() < dt) me.go(tr.x, tr.y, 4);
    } else if (me.driving) {
      me.driving = false;
      const across = tr && tr.dir % 2;
      me.x += across ? 0.75 : 0.1; me.y += across ? 0.1 : 0.75;
      const m = ctx.world.machines.find((q) => q.field && Math.hypot(q.x - me.x, q.y - me.y) < 5);
      if (m) me.go(m.x + 0.7, m.y + 0.8, 2.2); else me.dir = 1;
      me.wait = 6;
    }
    me.hidden = false;
    if (!me.step(dt)) {
      me.wait -= dt;
      if (me.wait <= 0) {
        me.wait = rnd(7, 16);
        const p = pick([{ x: 25.4, y: 31.2 }, { x: 27.5, y: 33.3 }, { x: 23.2, y: 31 }, { x: 26.6, y: 34.6 }, null]);
        if (!p) me.act('vinka', 1.2);
        else if (inYard(Math.floor(me.x), Math.floor(me.y)) || Math.hypot(p.x - me.x, p.y - me.y) > 9) me.go(p.x, p.y, 1.8);
      }
    }
  }

  function hound(dt) {
    const tr = ctx.tractors.find((t) => t.moving);
    const hare = guests.get('hare');
    if (tr && Math.hypot(tr.x - dog.x, tr.y - dog.y) < 18) {
      const b = tr.behind(2.6), d = Math.hypot(b.x - dog.x, b.y - dog.y);
      dog.speed = clamp(d * 2.2, 1.6, 6.5);
      if (d <= 0.3) dog.path = [];
      else if (d <= 4) dog.path = [b];
      else if (dog.path.length < 2) dog.path = wayTo(dog.x, dog.y, b.x, b.y);
      dog.wait = 3;
    } else if (hare && !hare.gone && !hare.seen && Math.hypot(hare.x - dog.x, hare.y - dog.y) < 9) {
      hare.seen = true; flee(hare, dog); dog.go(hare.x, hare.y, 4.2); dog.wait = 4;
      ctx.shout(dog.x, dog.y, 14, 'Voff!'); sound('hund', dog.x);
    } else if (!dog.path.length) {
      dog.wait -= dt;
      if (dog.wait <= 0) {
        dog.wait = rnd(4, 9);
        const far = Math.hypot(me.x - dog.x, me.y - dog.y), r = rnd();
        if (far > 3 && !me.hidden) dog.go(me.x + rnd(-1, 1), me.y + rnd(0.6, 1.2), far > 8 ? 4 : 2.4);
        else if (r < 0.3 && hens.length) { const h = pick(hens); dog.go(h.x, h.y, 2.6); }
        else if (r < 0.6) dog.act('vifta', 2.5);
        else dog.go(me.x + rnd(-2, 2), me.y + rnd(-0.4, 1.6), 1.7);
      }
    }
    dog.step(dt);
  }

  // The cat's rule: the warmest place available.
  function pus(dt) {
    cat.hidden = !ctx.owned('katt');
    if (cat.hidden) return;
    const tr = ctx.tractors.find((t) => !t.moving && inYard(Math.floor(t.x), Math.floor(t.y)));
    if (cat.on) {
      const t = cat.on;
      if (t.moving) {
        cat.on = null; cat.z = 0; cat.x += 0.7; cat.y += 0.6; cat.jump(); cat.rest = 'sta';
        cat.go(DOOR.x + 0.6, DOOR.y + 0.25, 2.6); sound('katt', cat.x);
      } else {
        const f = [[0.32, 0], [0, 0.32], [-0.32, 0], [0, -0.32]][t.dir];
        cat.x = t.x + f[0]; cat.y = t.y + f[1]; cat.z = 12; cat.dir = t.dir; cat.rest = 'sova';
      }
    } else if (!cat.path.length) {
      cat.wait -= dt;
      if (cat.wait <= 0) {
        cat.wait = rnd(5, 10);
        if (cat.aim && !cat.aim.moving && Math.hypot(cat.aim.x - cat.x, cat.aim.y - cat.y) < 1.4) { cat.on = cat.aim; cat.aim = null; cat.jump(); }
        else if (tr) { cat.aim = tr; cat.go(tr.x + 0.7, tr.y + 0.5, 1.1); cat.wait = 0.4; } else cat.rest = cat.rest === 'sova' ? 'sta' : 'sova';
      }
    }
    cat.step(dt);
  }

  function poultry(dt) {
    const want = ctx.owned('hons') ? 4 : 0, c = SPOTS.hons;
    while (hens.length < want) hens.push(new Actor('hona', ['hona', 'hona2', 'hona3', 'tupp'][hens.length], c.x + rnd(0.4, 1.6), c.y + rnd(0, 1.2), { speed: 0.9, h: 9 }));
    for (const h of hens) {
      const near = ctx.tractors.find((t) => t.moving && Math.hypot(t.x - h.x, t.y - h.y) < 1.6) || (dog.path.length && Math.hypot(dog.x - h.x, dog.y - h.y) < 0.8 ? dog : null);
      if (near && !h.hop) shoo(h, near);
      if (!h.step(dt)) {
        h.wait -= dt;
        if (h.wait <= 0) { h.wait = rnd(1.2, 5); h.speed = 0.8; h.path = [{ x: clamp(h.x + rnd(-1, 1), c.x + 0.2, c.x + 3.2), y: clamp(h.y + rnd(-1, 1), c.y - 0.6, c.y + 1.7) }]; }
      }
    }
  }
  function shoo(h, from) {
    const a = Math.atan2(h.y - from.y, h.x - from.x) + rnd(-0.5, 0.5);
    h.speed = 3.4; h.path = [{ x: h.x + Math.cos(a) * 1.5, y: h.y + Math.sin(a) * 1.5 }]; h.jump(); h.wait = 1;
    emit('blad', h.x, h.y, 6, { n: 2 });
  }

  function cattle(dt) {
    for (const c of cows) {
      if (c.step(dt)) continue;
      c.wait -= dt;
      if (c.wait <= 0) { c.wait = rnd(5, 16); c.path = [{ x: clamp(c.x + rnd(-1.4, 1.4), GRAZE.x0, GRAZE.x1), y: clamp(c.y + rnd(-1.2, 1.2), GRAZE.y0, GRAZE.y1) }]; }
    }
  }

  function storkLife(dt) {
    stork.hidden = ctx.winter;
    if (stork.fly) {                                          // a wide turn over the farm, then down
      const f = stork.fly;
      f.t += dt / f.s;
      const t = Math.min(1, f.t), k = t * t * (3 - 2 * t), bow = Math.sin(t * Math.PI);
      const nx = f.x0 + (f.x1 - f.x0) * k - f.ny * bow * 5, ny = f.y0 + (f.y1 - f.y0) * k + f.nx * bow * 5;
      stork.dir = dirOf(nx - stork.x, ny - stork.y, stork.dir);
      stork.x = nx; stork.y = ny; stork.z = Math.min(1, bow * 1.6) * 54;
      stork.pose = 'flyga'; stork.clock += dt * (bow > 0.8 ? 4 : 8);
      if (t >= 1) { stork.fly = null; stork.z = 0; stork.wait = rnd(14, 34); stork.pose = 'sta'; }
      return;
    }
    if (!stork.step(dt)) {
      stork.wait -= dt;
      if (stork.wait <= 0) takeOff();
      else if (rnd() < dt * 0.25) { const s = STORK[stork.spot]; stork.path = [{ x: s.x + rnd(-0.8, 0.8), y: s.y + rnd(-0.7, 0.7) }]; }
    }
  }
  function takeOff() {
    const spot = (stork.spot + 1 + ((rnd() * (STORK.length - 1)) | 0)) % STORK.length, s = STORK[spot];
    const dx = s.x - stork.x, dy = s.y - stork.y, d = Math.hypot(dx, dy) || 1;
    stork.spot = spot; stork.path = [];
    stork.fly = { t: 0, s: 3 + d / 5, x0: stork.x, y0: stork.y, x1: s.x, y1: s.y, nx: dx / d, ny: dy / d };
  }

  function pondLife(dt) {
    const w = ctx.world, level = w.pond.level;
    ducks.forEach((d, i) => {
      d.hidden = ctx.winter;
      d.clock += dt * 3; d.pose = 'sta';
      if (level < 0.16) { d.pose = 'sitta'; return; }          // they wait on the mud, unimpressed
      const lead = i ? ducks[i - 1] : null;
      let tx, ty;
      if (!lead) {
        d.a += dt * 0.13 * (d.back ? -1 : 1);
        const r = 0.35 + 0.45 * Math.min(1, level);
        tx = POND.cx + Math.cos(d.a) * POND.rx * r * (0.75 + 0.2 * Math.sin(d.a * 3)); ty = POND.cy + Math.sin(d.a) * POND.ry * r;
        if (!waterAt(tx, ty, level)) { tx = (tx + POND.cx) / 2; ty = (ty + POND.cy) / 2; }
      } else { tx = lead.x; ty = lead.y; if (Math.hypot(tx - d.x, ty - d.y) < (lead.kind === 'andunge' ? 0.45 : 0.62)) return; }
      const dx = tx - d.x, dy = ty - d.y, L = Math.hypot(dx, dy);
      const v = Math.min(L * 1.5, d.fright > 0 ? 2.4 : 0.55);
      d.fright = Math.max(0, (d.fright || 0) - dt);
      if (L > 0.05) { d.x += (dx / L) * v * dt; d.y += (dy / L) * v * dt; d.dir = dirOf(dx, dy, d.dir); }
      for (const o of ducks) {                                  // room for the tail
        const ex = d.x - o.x, ey = d.y - o.y, e = Math.hypot(ex, ey);
        if (o !== d && e < 0.42 && e > 0) { d.x += (ex / e) * (0.42 - e) * dt * 2; d.y += (ey / e) * (0.42 - e) * dt * 2; }
      }
    });

    // A frog that takes measurements personally: every ping, it leaves.
    const seat = w.buoy && !(crew && crew.stage < 1) ? { x: buoySpot.x, y: buoySpot.y, z: 9 } : { x: JETTY.x + 0.5, y: JETTY.y - 0.3, z: 4 };
    frog.hidden = ctx.winter || level < 0.12;
    pingT -= dt;
    let ping = false;
    if (w.buoy && pingT <= 0) {
      ping = true; pingT = 7;
      emit('damm-ring', buoySpot.x, buoySpot.y, 0); sound('ping', buoySpot.x);
      ctx.ping?.();
    }
    frog.wait -= dt;
    if (frog.state === 'vila') {
      Object.assign(frog, seat); frog.clock += dt * 0.8; frog.pose = 'sta';
      if (ping || (!w.buoy && frog.wait < -14)) leap();
    } else if (frog.state === 'hopp') {
      frog.t += dt * 1.7; frog.pose = 'hopp'; frog.clock = frog.t < 0.5 ? 0 : 1;
      frog.x = seat.x + 1.05 * frog.t; frog.y = seat.y + 0.75 * frog.t; frog.z = Math.max(0, seat.z * (1 - frog.t) + Math.sin(Math.min(1, frog.t) * Math.PI) * 13);
      if (frog.t >= 1) { frog.state = 'borta'; frog.wait = 3.2; frog.hidden = true; emit('plask', frog.x, frog.y, 0); emit('damm-ring', frog.x, frog.y, 0); }
    } else { frog.hidden = true; if (frog.wait <= 0) { frog.state = 'vila'; frog.wait = 0; frog.jump(); } }
    frog.hopH = frog.hop > 0 ? Math.sin((1 - (frog.hop = Math.max(0, frog.hop - dt * 3))) * Math.PI) * 5 : 0;

    // Trout, in what is left of the river
    troutT -= dt;
    if (trout) {
      trout.t += dt / 0.95;
      if (trout.t >= 1) { emit('plask', trout.x + trout.vx, trout.y + trout.vy, 0); trout = null; troutT = rnd(3.5, 8); }
    } else if (troutT <= 0 && w.river > 0.22 && !ctx.winter) {
      const i = 1 + ((rnd() * (RIVER.pts.length - 3)) | 0), t = rnd(), a = RIVER.pts[i], b = RIVER.pts[i + 1], up = rnd() < 0.6 ? -1 : 1;
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      trout = { t: 0, x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, vx: ((b[0] - a[0]) / L) * 1.1 * up, vy: ((b[1] - a[1]) / L) * 1.1 * up };
      emit('plask', trout.x, trout.y, 0);
    }
  }
  function leap() { frog.state = 'hopp'; frog.t = 0; frog.dir = 0; sound('plopp', frog.x); }

  function smallBirds(dt) {
    for (const b of birds) {
      if (b.fly) {
        b.fly.t += dt; b.x += b.fly.vx * dt; b.y += b.fly.vy * dt; b.z += (b.fly.t < 2.4 ? 26 : -26) * dt; b.pose = 'flyga'; b.clock += dt * 12;
        if (b.fly.t > 2.4) { b.fly.vx *= 1 - dt; b.fly.vy *= 1 - dt; }
        if (b.z <= 0 && b.fly.t > 1) { b.z = 0; b.fly = null; b.pose = 'sta'; b.wait = 1; b.x = clamp(b.x, 22, 31.5); b.y = 33.4 + rnd(-1.6, 1.2); }
        continue;
      }
      const scare = ctx.tractors.find((t) => t.moving && Math.hypot(t.x - b.x, t.y - b.y) < 2.2) || [dog, me, cat].find((q) => !q.hidden && q.path.length && Math.hypot(q.x - b.x, q.y - b.y) < 1.2);
      if (scare) { flush(b, scare); continue; }
      if (!b.step(dt)) { b.wait -= dt; if (b.wait <= 0) { b.wait = rnd(0.5, 3); b.hop = 0.6; b.path = [{ x: b.x + rnd(-0.5, 0.5), y: b.y + rnd(-0.5, 0.5) }]; } }
    }
  }
  function flush(b, from) {
    const a = Math.atan2(b.y - from.y, b.x - from.x) + rnd(-0.6, 0.6);
    b.fly = { t: 0, vx: Math.cos(a) * 2.6, vy: Math.sin(a) * 2.6 }; b.path = []; b.dir = dirOf(b.fly.vx, b.fly.vy);
  }

  function skies(dt) {
    const day = between(ctx.world.hour, 4.4, 21.3) && ctx.rain < 0.25 && !ctx.winter;
    for (const s of swallows) {
      s.on = clamp(s.on + (day ? dt : -dt) * 0.8, 0, 1);
      if (!s.on) continue;
      s.a += dt * s.k * (1.1 + 0.5 * Math.sin(s.a * 2.3 + s.i));
      const x = s.cx + Math.cos(s.a) * s.r * 1.1 + Math.sin(s.a * 0.37 + s.i) * 2.5, y = s.cy + Math.sin(s.a * 1.3) * s.r * 0.7;
      s.dir = dirOf(x - (s.x ?? x), y - (s.y ?? y), s.dir || 0); s.x = x; s.y = y;
      s.h = s.z + Math.sin(s.a * 1.7) * 14 + (1 - s.on) * 60;
    }
    const v = ctx.view;
    const sun = between(ctx.world.hour, 5.5, 20.5) && ctx.rain < 0.1 && ctx.world.weather.wind < 9 && !ctx.winter;
    const max = reduced ? 4 : 12;
    if (sun && flies.length < max && flowers.length && rnd() < dt * 4) {
      const f = pick(flowers);
      if (v.near(f.x, f.y)) flies.push({ kind: 'fjaril', home: f, x: f.x + rnd(-1, 1), y: f.y + rnd(-1, 1), z: 30, a: rnd(TAU), v: (rnd() * 4) | 0, clock: rnd(4), t: 0, life: rnd(10, 26) });
    }
    for (let i = flies.length - 1; i >= 0; i--) {
      const f = flies[i];
      f.t += dt; f.clock += dt * 10; f.a += dt * rnd(-5, 5);
      const pull = Math.atan2(f.home.y - f.y, f.home.x - f.x);
      f.x += (Math.cos(f.a) * 0.6 + Math.cos(pull) * 0.35) * dt; f.y += (Math.sin(f.a) * 0.6 + Math.sin(pull) * 0.35) * dt;
      const up = f.t > f.life || !sun;
      f.z += up ? 30 * dt : (5 + 5 * Math.sin(f.t * 2.2 + f.v) - f.z) * dt * 1.6;
      if (f.z > 60 || !v.near(f.x, f.y)) flies.splice(i, 1);
    }
  }

  // ---- guests: turn up at their hour, linger, leave --------------------------------
  function guest(key, kind, x, y, o = {}) { const a = new Actor(o.id || key, kind, x, y, { h: 12, life: 14, ...o }); guests.set(key, a); return a; }
  function flee(a, from) {
    const u = Math.atan2(a.y - from.y, a.x - from.x);
    a.path = [{ x: a.x + Math.cos(u) * 9, y: a.y + Math.sin(u) * 9 }]; a.speed = 5.4; a.life = 1.6; a.gone = true;
  }
  const leave = (a) => { const i = all.indexOf(a); if (i >= 0) all.splice(i, 1); };
  function visitors(dt) {
    const h = ctx.world.hour, dawn = between(h, 3.4, 6.6), dusk = between(h, 20, 23), night = between(h, 21.5, 4.5);
    wild -= dt;
    if (wild <= 0 && !ctx.winter) {
      wild = 5;
      if (dawn && !guests.has('hare')) guest('hare', 'hare', pick([29, 31, 22.5]) + rnd(-1, 1), 36 + rnd(-1, 1), { speed: 2.2, life: 26, skips: true });
      if ((dawn || dusk) && !guests.has('radjur') && rnd() < 0.7) {
        const s = pick(DEER);
        guest('radjur', 'radjur', s.x, s.y, { speed: 0.8, life: 22, h: 18 });
        guest('radjur2', 'radjur', s.x + 0.9, s.y + 0.6, { id: 'radjur', speed: 0.8, life: 22, h: 18 });
      }
      if (night && !guests.has('vildsvin') && rnd() < 0.3) {
        for (let i = 0; i < 3; i++) guest(i ? 'vildsvin' + i : 'vildsvin', 'vildsvin', 3 - i * 0.9, 18.4 + (i % 2) * 0.4, { id: 'vildsvin', speed: 1.9, life: 12, once: true, path: [{ x: 6, y: 17.9 }, { x: 19, y: 16.2 + i * 0.3 }, { x: 22, y: 19 }, { x: 34, y: 18.4 }] });
      }
    }
    hogT -= dt;
    if (hogT <= 0 && (night || dawn || dusk) && !guests.has('igelkott') && !ctx.winter) {
      hogT = rnd(35, 70);
      const x = 21 + rnd(12), down = rnd() < 0.5;                 // it crosses the road, and the whole county waits
      guest('igelkott', 'igelkott', x, down ? 41.4 : 45.6, { speed: 0.42, life: 40, h: 6, once: true, path: [{ x: x + rnd(-0.4, 0.4), y: down ? 45.8 : 41.2 }] });
    }
    for (const [key, a] of guests) {
      const moving = a.step(dt);
      a.life -= dt;
      if (a.stay) {
        if (a.life < 0 && !a.leaving) { a.leaving = true; a.go(26.5, 43.2, 1.6); } else if (a.leaving && !moving) { guests.delete(key); leave(a); }
        continue;
      }
      if (!moving && !a.gone && !a.once) {
        a.wait -= dt;
        if (a.wait <= 0) { a.wait = rnd(1, 4); a.path = [{ x: a.x + rnd(-1.6, 1.6), y: a.y + rnd(-1.2, 1.2) }]; if (a.skips) a.jump(); }
      }
      const scare = !a.gone && a.kind !== 'igelkott' && !/^barn/.test(a.kind) && ctx.tractors.find((t) => t.moving && Math.hypot(t.x - a.x, t.y - a.y) < 3.4);
      if (scare) flee(a, scare);
      if ((a.life < 0 && !ctx.view.near(a.x, a.y)) || ((a.gone || a.once) && !moving && a.busy <= 0) || a.life < -30) { guests.delete(key); leave(a); }
      else if (a.life < 0 && !a.gone && !a.once) flee(a, { x: a.x - rnd(-1, 1), y: a.y + 1 });
    }
  }

  // ---- the neighbours, and parties ---------------------------------------------------
  function folk(dt) {
    const w = ctx.world, h = w.hour, talking = (a) => a.talk > 0;
    for (const a of [garda, bengt]) a.talk = Math.max(0, (a.talk || 0) - dt);
    const sunday = ctx.day === 6 && between(h, 7, 21), coffee = ctx.day === 0 && between(h, 4.5, 7.5), party = w.dance;
    garda.hidden = !talking(garda) && (!(sunday || coffee || party) || ctx.rain > 0.4 || ctx.winter);
    if (party) { garda.rest = 'sta'; garda.x = POLE.x + 2.6; garda.y = POLE.y + 1.2; garda.dir = 2; } else { garda.rest = 'sitta'; garda.x = BENCH.x; garda.y = BENCH.y; garda.dir = 1; }
    garda.step(dt);
    const awake = between(h, 4.5, 22) || w.neighbour.spraying;
    bengt.hidden = !talking(bengt) && ((!awake && !party) || ctx.winter);
    if (party && !bengt.party) { bengt.party = true; bengt.path = []; bengt.x = POLE.x + 1.6; bengt.y = POLE.y + 2.4; bengt.dir = 3; }
    if (!party && bengt.party) { bengt.party = false; bengt.x = BENGT.x; bengt.y = BENGT.y; }
    if (!bengt.step(dt) && !bengt.party) {
      bengt.wait -= dt;
      if (bengt.wait <= 0) {
        bengt.wait = rnd(6, 14);
        if (rnd() < 0.25) bengt.act('vinka', 1.6);
        else if (w.neighbour.spraying && rnd() < 0.6) bengt.path = [{ x: BENGT.x, y: NEIGHBOUR_FIELD.reel.y + 0.6 }];
        else bengt.path = [{ x: BENGT.x + rnd(-0.15, 0.2), y: BENGT.y + rnd(-3, 3) }];
      } else if (bengt.wait < 3 && bengt.busy <= 0) bengt.dir = 0;
    }

    if (party && !dancers.length) for (let i = 0; i < 9; i++) dancers.push(new Actor('dans', i < 8 ? 'dansare' + (1 + (i % 4)) : 'barn1', POLE.x, POLE.y, { a: (i / 8) * TAU, h: 20 }));
    if (!party && dancers.length) dancers.splice(0).forEach(leave);
    if (party) {
      ringT += dt * 0.62;
      dancers.forEach((d, i) => {
        const kid = i === 8, r = kid ? 2.9 : 1.75, a = kid ? -ringT * 1.7 : d.a + ringT;
        const x = POLE.x + Math.cos(a) * r, y = POLE.y + Math.sin(a) * r;
        d.dir = dirOf(x - d.x, y - d.y, d.dir); d.x = x; d.y = y; d.pose = kid ? 'ga' : 'dansa'; d.clock += dt * 5;
        d.z = kid ? 0 : Math.abs(Math.sin(ringT * 6 + i * 0.4)) * 2;
      });
      if (rnd() < dt * 2.4) emit('not', POLE.x + rnd(-2, 2), POLE.y + rnd(-2, 2), 26);
      if (rnd() < dt * 1.2) emit('konfetti', POLE.x + rnd(-1, 1), POLE.y + rnd(-1, 1), 44, { n: 2 });
    }
  }

  /** Four students, one boat, one buoy. Out, plop, back. */
  function startCrew() { crew = { stage: 0, t: 0 }; boat.variant = 0; }
  function students(dt) {
    const w = ctx.world, bay = { x: JETTY.x - 0.2, y: JETTY.y - 1.7 };
    if (hadBuoy === false && w.buoy && !crew) startCrew();
    hadBuoy = !!w.buoy;
    boat.bob += dt;
    if (!crew) { boat.x = JETTY.x - 1; boat.y = JETTY.y - 0.9; boat.dir = 0; return; }
    crew.t += dt;
    const out = { x: buoySpot.x - 0.9, y: buoySpot.y + 0.7 };
    if (crew.stage === 0 || crew.stage === 2) {
      const [a, b] = crew.stage === 0 ? [bay, out] : [out, bay], t = Math.min(1, crew.t / 4.6), k = t * t * (3 - 2 * t);
      const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k + Math.sin(k * Math.PI) * 0.35;
      boat.dir = dirOf(b.x - a.x, b.y - a.y, boat.dir); boat.x = x; boat.y = y;
      if (rnd() < dt * 3) emit('plask', x - 0.4, y + 0.3, 0, { n: 1 });
      if (t >= 1) {
        crew.stage++; crew.t = 0;
        if (crew.stage === 1) { emit('plask', buoySpot.x, buoySpot.y, 4, { n: 14 }); emit('damm-ring', buoySpot.x, buoySpot.y, 0); sound('plask', buoySpot.x); pingT = 2.2; }
      }
    } else if (crew.stage === 1) {
      if (crew.t > 0.6 && !crew.cheer) { crew.cheer = true; emit('stjarna', buoySpot.x, buoySpot.y, 14); ctx.shout(boat.x, boat.y, 22, 'Den flyter!'); }
      if (crew.t > 2.6) { crew.stage = 2; crew.t = 0; }
    } else {
      boat.variant = 1; crew = null;
      for (let i = 0; i < 4; i++) {
        const [gx, gy] = [[22.9, 15.6], [22.1, 15.9], [23.2, 16.5], [22.3, 16.9]][i];
        const g = guest('student' + (i + 1), 'student' + (i + 1), gx, gy, { id: 'studenter', life: 26, h: 21, dir: 3, stay: true });
        g.act('vinka', 2);
      }
    }
  }

  // ---- public --------------------------------------------------------------------------
  const find = (id) => {
    if (id === 'bengt') id = 'bengtake';
    if (id === 'studenter') return all.find((a) => a.id === id) || { x: boat.x, y: boat.y, z: 0, h: 18 };
    return all.find((a) => a.id === id && !a.hidden) || all.find((a) => a.id === id) || null;
  };
  return {
    all, find, boat, startCrew,
    /** True until the students have dropped it in: do not draw the buoy yet. */
    get buoyHeld() { return !!crew && crew.stage === 0; },
    /** Where critters block the road, for the traffic. */
    onRoad: () => [...guests.values()].filter((a) => a.y > 42.4 && a.y < 44.6),
    /** c = { world, day, tractors, fx, shout, ping, view: { near(x, y) }, owned(id), rain, winter } */
    update(dt, c) {
      ctx = c;
      for (const f of [farmer, hound, pus, poultry, cattle, storkLife, pondLife, smallBirds, skies, visitors, folk, students]) f(dt);
    },
    /** Someone is about to speak: make sure they are there. */
    summon(id, seconds = 6) {
      const a = find(id);
      if (a) { if (a.talk !== undefined || a.id === 'garda' || a.id === 'bengtake') { a.talk = Math.max(a.talk || 0, seconds); a.hidden = false; } return a; }
      if (!/^(monika|yvonne|student|barn)/.test(id)) return null;
      return guest(id, id, 26.5, 34.8, { life: seconds + 8, h: 22, dir: 3, stay: true }).go(24.8, 31.6, 1.8);
    },
    passenger(x, y) {
      if (guests.has('barn')) return;
      guest('barn', pick(['barn1', 'barn2']), x, y, { life: 30, h: 16, speed: 1.7, once: true, path: [{ x: 27.2, y: 44.5 }, { x: 26.6, y: 42.2 }, { x: 26.5, y: 34 }, { x: 24, y: 31 }, { ...DOOR }] });
    },
    visit(x, y) { if (!me.driving) { me.go(x, y, 3); me.wait = 9; } },
    /** A tap on somebody. Returns true if they reacted. */
    poke(id, a) {
      if (!ctx) return false;
      if (id === 'boj') { emit('damm-ring', buoySpot.x, buoySpot.y, 0); if (frog.state === 'vila') leap(); pingT = Math.min(pingT, 1.4); return true; }
      if (!a || a.x === undefined) return false;
      const z = (a.z || 0) + (a.h || 14);
      switch (/^(hona|ko|and|tupp)/.test(a.kind) ? a.kind.replace(/\d$|unge$/, '') : a.kind) {
        case 'katt': a.jump(); if (!a.on) { a.act('sta', 2); a.rest = 'sta'; } emit('hjarta', a.x, a.y, z); sound('katt', a.x); break;
        case 'hund': a.path = []; a.jump(); a.act('vifta', 2.4); emit('hjarta', a.x, a.y, z); sound('hund', a.x); break;
        case 'hona': case 'tupp': for (const h of hens) if (Math.hypot(h.x - a.x, h.y - a.y) < 1.4) shoo(h, { x: a.x + rnd(-0.1, 0.1), y: a.y + 0.1 }); sound('hona', a.x); break;
        case 'ko': a.jump(); ctx.shout(a.x, a.y, 20, 'Mu.'); sound('ko', a.x); break;
        case 'stork': if (!a.fly) takeOff(); break;
        case 'and': for (const d of ducks) d.fright = 1.6; ducks[0].back = !ducks[0].back; emit('plask', a.x, a.y, 2); sound('and', a.x); break;
        case 'groda': if (frog.state === 'vila') leap(); break;
        case 'fagel': for (const b of birds) if (!b.fly && Math.hypot(b.x - a.x, b.y - a.y) < 2.5) flush(b, { x: a.x, y: a.y + 0.2 }); break;
        case 'hare': case 'radjur': case 'vildsvin': for (const g of guests.values()) if (g.kind === a.kind) flee(g, { x: a.x + rnd(-1, 1), y: a.y + 1 }); break;
        case 'igelkott': emit('utrop', a.x, a.y, 10); break;
        case 'fjaril': a.life = 0; break;
        case 'spelare': case 'garda': case 'bengt': case 'monika': case 'yvonne': a.act('vinka', 1.6); break;
        default: if (/^(student|dansare|barn)/.test(a.kind)) { a.jump(); a.act('vinka', 1.4); } else return false;
      }
      return true;
    },
    /** put(sprite, x, y, z, id, ref) for depth-sorted things, air(...) for those above everything. */
    draw(put, air, lamp, { night }) {
      for (const a of all) {
        if (a.hidden) continue;
        const s = actorSprite(a.kind, a.dir, a.pose, a.clock);
        if (s) (a.z > 40 ? air : put)(s, a.x, a.y, a.z + a.hopH, a.id, a);
      }
      for (const s of swallows) {
        if (!s.on || s.x === undefined) continue;
        const sp = actorSprite('svala', s.dir, 'flyga', s.a * 5) || actorSprite('svala', s.dir, 'sta', s.a * 5);
        if (sp) air(sp, s.x, s.y, s.h, 'svala', null);
      }
      for (const f of flies) {
        const sp = actorSprite('fjaril', f.v, 'flyga', f.clock) || actorSprite('fjaril', f.v, 'sta', f.clock);
        if (sp) put(sp, f.x, f.y, Math.max(2, f.z), 'fjaril', f);
      }
      if (trout) {
        const t = trout.t, sp = actorSprite('oring', dirOf(trout.vx, trout.vy), 'sta', t * 3);
        if (sp) put(sp, trout.x + trout.vx * t, trout.y + trout.vy * t, Math.sin(t * Math.PI) * 13, 'oring', null);
      }
      if (ctx && !ctx.winter) {
        const frame = crew && crew.stage !== 1 ? Math.floor(crew.t * 3) : 0;
        try {
          const s = V.vehicle('eka', boat.dir, { frame, variant: boat.variant });
          if (s) put(s, boat.x, boat.y, Math.sin(boat.bob * 1.7) > 0 ? 1 : 0, crew ? 'studenter' : 'eka', null);
        } catch { /* not drawn yet */ }
      }
      if (night > 0.35 && !me.hidden) lamp(me.x, me.y, 12, 24, '#f9d552', 'lampa', 0.55);
    },
  };
}
