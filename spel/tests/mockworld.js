// A stand-in for the simulation, so the scene can be looked at on its own.
//   mockWorld(preset) -> a world object (contract: _verktyg/spel/KONTRAKT.md)
//   createDemo(preset) -> { world, step(dtRealSeconds, speed) -> events[] }: whole days and nights with a
//   tractor that moves the reel from field to field, waters, sows and gets rid of a crop now and then.

import { FIELDS, HOME, fieldById, route } from '../js/data/map.js';

const DAY = 5;                                             // the farm day starts at 05:00
const crops = { hem: 'potatis', stor: 'korn', backe: 'morot', pil: 'beta', norr: 'sallad', soder: 'korn', mosse: 'morot', sand: 'potatis' };

function base() {
  const start = ['hem', 'stor', 'backe', 'pil'];
  return {
    mode: 'kampanj', year: 1, week: 1, night: 1, hour: 12, time: 7 + 24, season: 'sommar',
    weather: { rain: 0, wind: 2.5, windDir: 1, cloud: 0.2, temp: 21, storm: false, fog: 0 },
    dryness: 0.25, river: 0.7, riverOpen: true,
    pond: { level: 0.75, algae: 0.1, filling: false, leak: false },
    buoy: false, gauge: false, finds: [],
    fields: FIELDS.map((f) => ({ id: f.id, owned: start.includes(f.id), crop: start.includes(f.id) ? crops[f.id] : null, stage: 3, ripe: false, blooming: false, dry: 0, moisture: 0.6, water: null, drip: false, cut: 0 })),
    tractors: [{ id: 't1', x: HOME.x + 0.5, y: HOME.y + 0.5, dir: 2, moving: false, tow: null, job: null }],
    machines: [{ id: 'm1', kind: 'kanon', x: 24.5, y: 32.5, dir: 2, towed: false, field: null, out: 0, spraying: false }],
    neighbour: { crop: 'raps', stage: 4, dry: 0, spraying: false, out: 0 },
    owned: [], dance: false,
  };
}
const all = (w, fn) => w.fields.forEach(fn);
const setHour = (w, h) => { w.hour = h; w.time = w.night * 24 + ((h - DAY + 24) % 24); return w; };
const waterAt = (w, id, p) => {
  const f = fieldById[id], m = w.machines[0], s = w.fields.find((q) => q.id === id);
  Object.assign(m, { x: f.reel.x + 0.5, y: f.reel.y + 0.5, field: id, towed: false, out: 1 - p, spraying: true });
  s.water = { p };
  Object.assign(w.tractors[0], { x: f.gate.x + 0.5, y: f.gate.y + 0.5, dir: 3, tow: null, moving: false });
};

export const PRESETS = {
  sommar(w) { ['hem', 'stor', 'backe', 'pil'].forEach((id, i) => { w.fields.find((f) => f.id === id).stage = [3, 4, 2, 3][i]; }); },
  borjan(w) { w.week = 0; w.night = 0; all(w, (f) => { f.owned = f.id === 'hem' || f.id === 'stor'; f.crop = null; f.stage = 0; }); setHour(w, 5); },
  allt(w) {
    w.year = 5; w.week = 2;
    all(w, (f, i) => { f.owned = true; f.crop = crops[f.id]; f.stage = [4, 5, 3, 4, 3, 5, 2, 1][i]; f.ripe = f.stage === 5; });
    Object.assign(w, { buoy: true, gauge: true, owned: ['djupdamm', 'kantzon', 'tradrida', 'luftare', 'brunn', 'hons', 'bikupor', 'butik', 'flagga', 'majstang', 'katt', 'skjul'] });
    w.tractors.push({ id: 't2', x: 29.5, y: 32.5, dir: 1, moving: false, tow: null, job: null });
    w.machines.push({ id: 'm2', kind: 'ramp', x: 22.5, y: 32.5, dir: 2, towed: false, field: null, out: 0, spraying: false });
  },
  mogen(w) { all(w, (f, i) => { if (f.owned) { f.crop = ['potatis', 'korn', 'morot', 'sallad'][i % 4]; f.stage = 5; f.ripe = true; } }); },
  torka(w) {
    Object.assign(w, { week: 2, dryness: 0.95, river: 0.12, riverOpen: false, finds: ['cykel', 'kanna', 'sten'] });
    w.pond.level = 0.12; w.weather.temp = 32; w.weather.cloud = 0;
    all(w, (f, i) => { f.dry = i % 3; f.moisture = 0.1; f.stage = 3; });
    w.neighbour.dry = 1;
  },
  regn(w) { w.weather = { rain: 0.8, wind: 7, windDir: -1, cloud: 1, temp: 14, storm: false, fog: 0.1 }; },
  aska(w) { w.weather = { rain: 1, wind: 11, windDir: 1, cloud: 1, temp: 16, storm: true, fog: 0 }; setHour(w, 19); },
  dimma(w) { w.weather.fog = 0.8; w.weather.wind = 0.5; setHour(w, 5); },
  vattnar(w) { PRESETS.sommar(w); waterAt(w, 'hem', 0.45); w.neighbour.spraying = true; w.neighbour.out = 0.95; setHour(w, 21); },
  ramp(w) { PRESETS.allt(w); waterAt(w, 'stor', 0.5); w.machines[0].kind = 'ramp'; w.machines.length = 1; const f = w.fields.find((q) => q.id === 'norr'); f.drip = true; f.water = { p: 0.4 }; setHour(w, 20); },
  dans(w) { PRESETS.allt(w); w.week = 1; w.night = 4; w.dance = true; setHour(w, 20.6); },
  boj(w) { w.year = 2; },
  sondag(w) { PRESETS.sommar(w); w.night = 6; setHour(w, 13); },
  fredag(w) { PRESETS.sommar(w); w.night = 4; setHour(w, 21.6); },
  vinter(w) { w.season = 'vinter'; all(w, (f) => { f.crop = null; f.stage = 0; }); w.neighbour.crop = null; w.weather = { rain: 0.4, wind: 1.5, windDir: 1, cloud: 0.8, temp: -2, storm: false, fog: 0 }; w.dryness = 0; setHour(w, 14); },
};

export function mockWorld(preset = 'sommar', hour) {
  const w = base();
  (PRESETS[preset] || PRESETS.sommar)(w);
  if (hour !== undefined && !Number.isNaN(hour)) setHour(w, hour);
  return w;
}

/** The world with a pulse. One day takes about nine seconds at speed 1, as in the game. */
export function createDemo(preset = 'sommar', hour) {
  const w = mockWorld(preset, hour), tr = w.tractors[0], m = w.machines[0];
  const round = ['hem', 'stor', 'pil', 'backe'];
  let n = 0, trip = null, run = null, rest = 0.5;

  const go = (to, towing, then) => {
    const r = route({ x: Math.floor(tr.x), y: Math.floor(tr.y) }, to);
    if (!r || r.length < 2) { then(); return; }
    trip = { pts: r.map((p) => ({ x: p.x + 0.5, y: p.y + 0.5 })), s: 0, then };
    tr.moving = true; tr.tow = towing ? m.kind : null; tr.job = towing ? 'flytt' : null; m.towed = towing;
    if (towing) { m.field = null; m.spraying = false; }
  };
  function nextField(events) {
    const id = round[n++ % round.length], f = fieldById[id], s = w.fields.find((q) => q.id === id);
    events.push({ type: 'flytt', field: id });
    go(f.gate, true, () => {
      Object.assign(m, { field: id, towed: false, x: f.reel.x + 0.5, y: f.reel.y + 0.5, out: 1, spraying: true });
      tr.tow = null; tr.job = null;
      run = { id, s, p: 0 }; s.water = { p: 0 };
      events.push({ type: 'vatten-start', field: id, mm: 20 });
    });
  }

  function step(dtReal, speed = 1) {
    const events = [], night = w.hour >= 21 || w.hour < DAY;
    const dh = dtReal * speed * (night ? 8 / 6 : 16 / 3.2), before = w.hour;
    w.hour += dh; w.time += dh;
    if (w.hour >= 24) w.hour -= 24;
    if (before < DAY && w.hour >= DAY) {
      w.night++;
      if (w.night > 6) { w.night = 0; w.week = (w.week + 1) % 4; w.time = w.hour - DAY; }
      events.push({ type: 'gryning' });
      for (const f of w.fields) {
        if (!f.crop) { if (f.owned && w.night % 2) Object.assign(f, { crop: crops[f.id], stage: 0, ripe: false, cut: 0 }); continue; }
        if (f.ripe) {
          if (w.night % 3 === 0) { events.push({ type: 'skordad', field: f.id, crop: f.crop, ton: 60, kr: 640, pct: 92, top: true, order: false }); Object.assign(f, { crop: null, stage: 0, ripe: false, cut: 0 }); }
          continue;
        }
        f.stage = Math.min(5, f.stage + 1); f.ripe = f.stage === 5;
        if (f.ripe) events.push({ type: 'mogen', field: f.id });
      }
    }
    w.neighbour.spraying = w.hour > 19 || w.hour < 3;
    w.neighbour.out = w.neighbour.spraying ? 1 - ((w.hour - 19 + 24) % 24) / 8 : 0;

    if (trip) {
      trip.s += dtReal * Math.max(1, speed) * 7;                            // tiles per real second
      const i = Math.min(trip.pts.length - 2, Math.floor(trip.s)), t = Math.min(1, trip.s - i), a = trip.pts[i], b = trip.pts[i + 1];
      tr.x = a.x + (b.x - a.x) * t; tr.y = a.y + (b.y - a.y) * t;
      tr.dir = b.x > a.x ? 0 : b.x < a.x ? 2 : b.y > a.y ? 1 : 3;
      if (m.towed) { m.x = tr.x; m.y = tr.y; }
      if (trip.s >= trip.pts.length - 1) { const { then } = trip; trip = null; tr.moving = false; then(); }
    } else if (run) {
      run.p += dh / 4; m.out = Math.max(0, 1 - run.p); run.s.water = { p: Math.min(1, run.p) }; run.s.moisture = Math.min(1, run.s.moisture + dh * 0.08);
      w.pond.level = Math.max(0.1, w.pond.level - dh * 0.006);
      if (run.p >= 1) { run.s.water = null; m.spraying = false; events.push({ type: 'vatten-slut', field: run.id }); run = null; rest = 0.4; }
    } else {
      rest -= dtReal;
      if (rest <= 0 && (w.hour >= 20 || w.hour < 3)) nextField(events);
      else if (w.hour > 6 && w.hour < 19 && (Math.abs(tr.x - HOME.x) > 1 || Math.abs(tr.y - HOME.y) > 1)) go(HOME, false, () => { tr.job = null; });
    }
    if (!night && w.pond.level < 0.8) w.pond.level += dh * 0.002;
    return events;
  }
  return { world: w, step };
}
