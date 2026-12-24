// The rules of water, soil, crops and night work. One half-hour at a time, for the
// real farm and for every look into the future alike: a preview is this same code
// run on a copy with the forecast as weather. That is why the plan never lies.
//
// `p` (physics) is a plain JSON object:
// { H, pond, coffee, algae, bloom, clog, clean, leak, rest, closed, free, fields: [...], machines: [...], segs: [...], led }
//   H      hours since the first Monday 05:00 of the season
//   pond   m3, algae 0..100
//   segs   the work of the current night: moves and runs with exact clock times
//   led    ledger in m3, so that every drop can be accounted for
import { ALGAE, COFFEE, CROP, CROP_RULES, DAYS, EFFICIENCY, FIELD, GIVA, M3_PER_MM, MOVE, NIGHT, POND, SOIL, WELL, WINDY, YEAR } from '../data/balance.js';
import { HOME, fieldById, route } from '../data/map.js';

export const DT = 0.5;
export const SEASON_H = DAYS * 24;

// ---- what this farm is, from year and purchases ----------------------------------
const rulesMemo = new Map();
export function rulesFor({ year, owned, mode }) {
  const key = `${year}|${mode}|${owned.join()}`;
  if (rulesMemo.has(key)) return rulesMemo.get(key);
  const has = (x) => owned.includes(x);
  const R = {
    year, has, daily: mode === 'dagens',
    cap: (mode === 'dagens' ? 12 : has('djupdamm') ? POND.deepCap : POND.cap) * GIVA,
    coffee: COFFEE + (has('termos') ? 1 : 0),
    evap: has('tradrida') ? POND.shelter : 1,
    grow: has('kantzon') ? ALGAE.edge : 1, aerator: has('luftare') ? ALGAE.aerator : 0,
    well: has('brunn') ? WELL * GIVA / 24 : 0,
    streamDay: mode === 'dagens' ? 99 : YEAR[year].stream,
    fill: Math.min(POND.fillMax, POND.fill * GIVA) / (NIGHT.end - NIGHT.start),
    better: has('prognos'), sensors: has('sensorer'), buoy: mode === 'dagens' || year >= 2, gauge: has('pegel'),
  };
  rulesMemo.set(key, R);
  return R;
}

// ---- driving ------------------------------------------------------------------------
const gateOf = (id) => (id ? fieldById[id].gate : HOME);
const drive = new Map();
/** Hours on the road between two places (field id, or null for the yard). */
export function driveHours(a, b) {
  const key = `${a}>${b}`;
  if (!drive.has(key)) drive.set(key, a === b ? 0 : (route(gateOf(a), gateOf(b))?.len ?? 40) / MOVE.speed);
  return drive.get(key);
}
export const pathBetween = (a, b) => route(gateOf(a), gateOf(b));
/** A whole move: hitch, drive, set up. */
export const moveHours = (a, b, kind) => (a === b ? 0 : MOVE.hitch + driveHours(a, b) + MOVE.setUp + (kind === 'ramp' ? MOVE.rampExtra : 0));

/** mm that reach the roots of a run of `mm`, on a calm night with the cannon. */
export function roots(soil, mm) {
  const a = SOIL[soil].roots, x = mm / 10, i = Math.min(2, Math.floor(x));
  return a[i] + (a[i + 1] - a[i]) * (x - i);
}
const HOLD = Object.fromEntries(Object.entries(FIELD).map(([id, f]) => [id, SOIL[f.soil].hold]));
export const holdOf = (id) => HOLD[id];
export const dryAt = (f) => CROP[f.crop].dry * HOLD[f.id];
export const ripeAt = (f) => f.sown + (CROP[f.crop].weeks * 7 - 1) * 24;
export const isRipe = (f, H) => !!f.crop && H >= ripeAt(f) - 1e-9;
export const cropDay = (f, H) => (H - f.sown) / 24;
export const inWindow = (f, H) => { const c = CROP[f.crop], d = cropDay(f, H); return d >= c.window[0] && d < c.window[1] && !isRipe(f, H); };

// ---- the evening's order of work -------------------------------------------------------
/**
 * Turns one night of the plan into moves and runs with clock times.
 * night = { [machineId]: [{ field, mm }] }. Returns { rows: [{ machine, jobs, hours, over }], cups }.
 */
export function schedule(p, R, night, day) {
  const E = day * 24 + NIGHT.start, stop = day * 24 + NIGHT.stop, dawn = day * 24 + NIGHT.end, rows = [];
  const rate = p.clog && !p.clean ? NIGHT.cloggedMmPerH : NIGHT.mmPerH;
  let cups = 0;
  const crews = p.machines.map((m) => ({ m, at: m.at, t: Math.max(E, m.busy || 0), first: true, jobs: (night?.[m.id] || []).slice(), out: [] }));
  for (;;) {
    // whoever is free first takes its next job, so cups go to the moves in the order they happen
    let c = null;
    for (const x of crews) if (x.jobs.length && (!c || x.t < c.t)) c = x;
    if (!c) break;
    const j = c.jobs.shift(), d = moveHours(c.at, j.field, c.m.kind);
    let s = c.t, coffee = false, waited = false;
    if (d > 0) {
      if (c.first) s = Math.max(c.t, E - (NIGHT.start - NIGHT.leave) + d);
      else {
        let go = c.t;
        if (go >= day * 24 + NIGHT.coffeeFrom && go < dawn && !p.free) {
          coffee = true;
          if (cups < p.coffee) cups++; else { cups++; go = dawn; waited = true; }      // no coffee: the farmer sleeps till five
        }
        s = go + d;
      }
    }
    const end = Math.min(stop, s + j.mm / rate), lost = s >= stop;
    c.out.push({ field: j.field, mm: j.mm, from: c.at, move: d, start: s, end: lost ? s : end, want: s + j.mm / rate, coffee, waited, lost, late: s + j.mm / rate > dawn + 0.01, rate });
    if (!lost) { c.at = j.field; c.t = end; }
    c.first = false;
  }
  for (const c of crews) rows.push({ machine: c.m.id, kind: c.m.kind, jobs: c.out });
  const drip = night?.dropp || [];
  if (drip.length) rows.push({ machine: 'dropp', kind: 'dropp', jobs: drip.map((j) => ({ field: j.field, mm: j.mm, from: j.field, move: 0, start: E, end: E + j.mm / rate, want: E + j.mm / rate, coffee: false, waited: false, lost: false, late: j.mm / rate > 8.01, rate })) });
  for (const r of rows) {
    const last = r.jobs[r.jobs.length - 1];
    r.hours = r.machine === 'dropp' ? Math.max(0, ...r.jobs.map((j) => j.end - E)) : last ? Math.max(0, last.want - E) : 0;
    r.over = r.jobs.some((j) => j.late);
  }
  return { rows, cups };
}
function startNight(p, R, night, day) {
  const { rows } = schedule(p, R, night, day);
  p.segs = p.segs.filter((s) => s.end > p.H);
  for (const r of rows) for (const j of r.jobs) {
    if (j.lost) continue;
    if (j.move > 0) p.segs.push({ type: 'flytt', machine: r.machine, kind: r.kind, field: j.field, from: j.from, start: j.start - j.move, end: j.start, cup: j.coffee && !j.waited });
    p.segs.push({ type: 'vatten', machine: r.machine, kind: r.kind, field: j.field, mm: j.mm, start: j.start, end: j.end, rate: j.rate, done: 0, over: 0 });
  }
  p.rest = !p.segs.some((s) => s.type === 'vatten');
  return rows;
}
/** Drop what has not begun tonight. Used when an event stops the pump. */
export function stopTonight(p, all = false) {
  for (const s of p.segs) if (s.start <= p.H && s.end > p.H && (all || s.type === 'vatten')) s.end = p.H;
  p.segs = p.segs.filter((s) => s.start < p.H);
}

// ---- half an hour ---------------------------------------------------------------------------
const SUN = (() => { let sum = 0; const a = Array.from({ length: 48 }, (_, i) => { const h = i / 2, v = h < 16 ? Math.sin((h + 0.25) / 16 * Math.PI) : 0; sum += v; return v; }); return a.map((v) => v / sum); })();
export const streamOpen = (p, R, day) => !p.closed && day < R.streamDay;

/** Moves p forward half an hour. `out(type, data)` hears about what happens, or is null in previews. */
export function step(p, R, env, plan, out) {
  const H = p.H, day = Math.floor(H / 24 + 1e-9), h = H - day * 24, to = H + DT, W = env.day(day), L = p.led;
  const night = h >= NIGHT.start, sun = SUN[Math.round(h * 2)];

  if (h === 0) {
    if (day % 7 === 0) p.coffee = R.coffee;
    p.rest = false;
    dawn(p, R, W, out);
    if (!streamOpen(p, R, day) && !p.dryStream) { p.dryStream = true; out?.('an-stangd'); }
  }
  if (h === NIGHT.leave) { const rows = startNight(p, R, plan[day % 7], day); out?.('natt', { day, rows }); }

  // machines
  p.flow = 0;
  for (const s of p.segs) {
    const m = s.machine === 'dropp' ? null : p.machines.find((x) => x.id === s.machine);
    if (s.start >= H && s.start < to) {
      if (s.type === 'flytt') { out?.('flytt', { field: s.field }, s.start); if (s.cup) { p.coffee = Math.max(0, p.coffee - 1); out?.('kaffe', { left: p.coffee }, s.start); } } else out?.('vatten-start', { field: s.field, mm: s.mm }, s.start);
    }
    if (s.type === 'vatten' && s.start < to && s.end > H) {
      const hours = Math.min(s.end, to) - Math.max(s.start, H), f = p.fields.find((x) => x.id === s.field), soil = FIELD[f.id].soil;
      let mm = hours * s.rate;
      if (mm * M3_PER_MM > p.pond) { mm = Math.max(0, p.pond / M3_PER_MM); if (!p.empty) { p.empty = true; out?.('damm-tom', { field: s.field }); } }
      const e = EFFICIENCY[s.kind], dark = night;
      let eff = (dark ? e[0] : e[1]) - ((dark ? W.windN : W.windD) > WINDY ? e[2] : 0);
      if (s.kind === 'dropp' && p.bloom) eff *= ALGAE.drip;
      const got = s.kind === 'dropp' ? mm * eff : (roots(soil, s.done + mm) - roots(soil, s.done)) / 0.88 * eff;
      s.done += mm; p.pond = Math.max(0, p.pond - mm * M3_PER_MM);     // two machines emptying it at once must not leave -1e-16
      p.flow -= mm * M3_PER_MM / DT; L.pumped += mm * M3_PER_MM;
      const room = HOLD[f.id] - f.m, in_ = Math.min(room, got);
      f.m += in_; L.toFields += in_ * M3_PER_MM; L.lost += (mm - in_) * M3_PER_MM; s.over += got - in_;
      if (mm > 0 && p.bloom && f.crop && CROP[f.crop].raw && !s.green) { s.green = true; f.q *= 1 - ALGAE.rawLoss; }
    }
    if (s.end > H && s.end <= to) {
      if (s.type === 'flytt') { if (m) m.at = s.field; } else { if (m) m.busy = s.end; out?.('vatten-slut', { field: s.field, over: s.over }, s.end); }
    }
  }

  // the pond
  if (night && p.rest && streamOpen(p, R, day)) flowIn(p, R.fill * DT, 'stream');
  if (R.well) flowIn(p, R.well * DT, 'well');
  if (W.rain && h >= W.at && h < W.at + W.len) {
    if (h === W.at) out?.(W.rain >= 18 ? 'aska' : 'regn-start', { mm: W.rain });
    flowIn(p, W.rain * POND.rainPerMm * DT / W.len, 'rain');
  }
  if (W.rain && h === W.at + W.len) out?.('regn-slut');
  if (sun) flowOut(p, (POND.evap * W.et + (W.T >= 24 ? POND.evapHot : 0)) * R.evap * sun, 'evap');
  if (p.leak) flowOut(p, p.leak * DT, 'leak');
  function flowIn(q, m3, name) { const x = Math.min(m3, R.cap - q.pond); q.pond += x; q.flow += x / DT; L[name] += x; }
  function flowOut(q, m3, name) { const x = Math.min(m3, q.pond); q.pond -= x; q.flow -= x / DT; L[name] += x; }

  // the fields
  const wet = W.rain && h >= W.at && h < W.at + W.len ? W.rain * DT / W.len : 0;
  for (const f of p.fields) {
    const hold = HOLD[f.id];
    if (wet) f.m = Math.min(hold, f.m + wet);
    if (!f.crop || isRipe(f, H)) { if (sun) f.m = Math.max(0, f.m - CROP_RULES.bare * W.et * sun); if (f.crop && !f.told) { f.told = true; out?.('mogen', { field: f.id }); } continue; }
    const c = CROP[f.crop], edge = c.dry * hold;
    if (sun) f.m = Math.max(0, f.m - c.thirst * W.et * sun * (f.m < edge ? 0.4 + 0.6 * f.m / edge : 1));
    if (f.m < edge) {
      f.P = Math.max(CROP_RULES.floor, f.P - c.sens * (CROP_RULES.mild + (1 - CROP_RULES.mild) * (1 - f.m / edge)) * (inWindow(f, H) ? CROP_RULES.window : 1) * DT / 24);
      f.dryH += DT;
      if (!f.thirsty) { f.thirsty = true; out?.('torr', { field: f.id }); }
    } else if (f.thirsty && f.m > edge * 1.1) f.thirsty = false;
  }
  p.H = to;
  if (p.pond > 40) p.empty = false;
}

/** Algae grow in warmth, faster the lower the pond stands. Settled once a day. */
function dawn(p, R, W, out) {
  const level = p.pond / R.cap;
  p.algae = Math.max(0, Math.min(100, p.algae + ALGAE.grow * R.grow * Math.max(0, W.T - ALGAE.from) / ALGAE.per * (ALGAE.base - level) - ALGAE.fade - R.aerator - (W.rain ? ALGAE.rain : 0)));
  if (!p.bloom && p.algae >= ALGAE.bloom) { p.bloom = true; out?.('alger'); }
  if (p.bloom && p.algae < ALGAE.clear) { p.bloom = false; p.clean = false; p.clog = false; }
}

/** Independent copy, cheap enough to make hundreds of times a second. */
export const copy = (p) => ({ ...p, fields: p.fields.map((f) => ({ ...f })), machines: p.machines.map((m) => ({ ...m })), segs: p.segs.map((s) => ({ ...s })), led: { ...p.led } });
export const ledger = (start) => ({ start, stream: 0, well: 0, rain: 0, gift: 0, pumped: 0, evap: 0, leak: 0, given: 0, toFields: 0, lost: 0 });
/** What the pond should hold according to the books. */
export const balanceOf = (L) => L.start + L.stream + L.well + L.rain + L.gift - L.pumped - L.evap - L.leak - L.given;

/** Share of the full price for a harvest of `pct` percent. A thirsty crop is both smaller and worse. */
export const paid = (pct) => pct / 100 * (pct >= CROP_RULES.fine ? 1 : CROP_RULES.poor + (1 - CROP_RULES.poor) * Math.max(0, pct - CROP_RULES.floor) / (CROP_RULES.fine - CROP_RULES.floor));

/** What a finished crop is worth. `sold` = how many of the same crop have been sold this season. */
export function valueOf(f, sold, bonus = 1, ordered = false) {
  const c = CROP[f.crop], top = f.dryH < 6 && f.P > 97;
  const again = ordered ? 1 : CROP_RULES.again[Math.min(sold, CROP_RULES.again.length - 1)];
  return { crop: f.crop, pct: Math.round(f.P * (top ? CROP_RULES.top : 1)), top, ton: Math.round(c.ton * f.P / 100 * (top ? CROP_RULES.top : 1) * 10) / 10, kr: Math.round(c.kr * paid(f.P * (top ? CROP_RULES.top : 1)) * f.q * again * bonus / 10) * 10 };
}
