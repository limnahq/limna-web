// The course of the game: phases, weeks, commands. The rules of nature are in core.js.
import { COFFEE, CROP, CROP_RULES, DAILY, FIELD, FIELD_IDS, GIVA, POND, PRICE_BONUS, START_FIELDS, START_KR, YEAR, YEAR1_OPENS } from '../data/balance.js';
import { SEASON_H, copy, driveHours, isRipe, holdOf, ledger, ripeAt, rulesFor, step, valueOf } from './core.js';
import { climate, season } from './weather.js';
import { hash, rng } from './rng.js';
import { offerOrders, orderHarvest, orderReport, takeOrder } from './orders.js';
import { checkEvent, chooseEvent, sideEvents } from './events.js';
import { closeYear } from './year.js';
import { pickNews } from './paper.js';
import { dailyFields } from './daily.js';

export const WEEK_H = 168;
export const emptyPlan = () => Array.from({ length: 7 }, () => ({}));
export const rules = (s) => rulesFor(s);
export const truth = (s) => season(s.seed, s.year, s.mode === 'dagens');
export const weekStart = (s) => s.week * WEEK_H;
export const dayNow = (s) => Math.min(s.week * 7 + 6, Math.floor(s.p.H / 24 + 1e-9));
/** Index in the week of the first night that can still be changed. */
export const openNight = (s) => { const d = dayNow(s), late = s.p.H - d * 24 > 15; return d - s.week * 7 + (late ? 1 : 0); };
const fieldOf = (s, id) => s.p.fields.find((f) => f.id === id);
const no = (reason) => ({ ok: false, reason });
const touch = (s) => { s.rev++; };

export const newField = (id, m = holdOf(id) * CROP_RULES.start) => ({ id, m, crop: null, sown: 0, P: 100, dryH: 0, q: 1, cut: 0, thirsty: false, told: false });

export function newGame({ mode = 'kampanj', seed = 1, year = 1 } = {}) {
  const s = {
    v: 2, mode, seed: seed >>> 0, year: Math.max(1, Math.min(5, Math.floor(year) || 1)), week: 0, phase: 'plan', now: 0, rev: 0,
    kr: START_KR, owned: [], bought: {}, dropsPerYear: {}, years: [], joy: 0, flags: {}, best: 0,
    plan: emptyPlan(), locks: {}, past: [], queue: [], harvests: [], sold: {}, orders: { open: [], active: [] }, event: null, eventWeek: -1, seenEvents: [],
    machines: null, p: null,
  };
  if (mode === 'dagens') s.year = 3;
  else if (s.year > 1) { s.kr = 9000 + s.year * 1500; s.owned = headStart(s.year); }
  startYear(s);
  return s;
}
/** What a farm usually has when a later year is opened directly (?ar=3, tests). */
export const headStart = (year) => [[], [], ['norr', 'sensorer'], ['norr', 'sensorer', 'tradrida', 'sand', 'foresla'], ['norr', 'sensorer', 'tradrida', 'sand', 'foresla', 'kanon2', 'soder'], ['norr', 'sensorer', 'tradrida', 'sand', 'foresla', 'kanon2', 'soder', 'djupdamm', 'mosse']][year];

export function startYear(s) {
  const R = rules(s), daily = s.mode === 'dagens';
  const ids = daily ? [] : FIELD_IDS.filter((id) => (START_FIELDS.includes(id) || s.owned.includes(id)) && (s.year > 1 || YEAR1_OPENS[id] === 0));
  const left = s.p ? s.p.pond : 0, half = R.cap * POND.minSpring;
  const pond = daily ? 0 : s.year === 1 ? POND.start * GIVA : s.year === 4 ? R.cap : Math.min(R.cap, Math.max(half, left + POND.winter * GIVA));
  s.week = 0; s.now = 0; s.phase = 'plan'; s.plan = emptyPlan(); s.locks = {}; s.past = []; s.queue = []; s.harvests = []; s.sold = {}; s.event = null; s.eventWeek = -1; s.orders = { open: [], active: [] };
  s.flags = { ...s.flags, foggy: false };
  const kind = s.owned.includes('ramp') ? 'ramp' : 'kanon';
  s.p = {
    H: 0, pond, coffee: R.coffee, algae: daily ? 0 : YEAR[s.year].algae, bloom: false, clog: false, clean: false, leak: 0, rest: false, closed: false, free: false, empty: false, dryStream: false, flow: 0,
    fields: ids.map((id) => newField(id)),
    machines: [{ id: 'm1', kind, at: null, busy: 0 }, ...(s.owned.includes('kanon2') ? [{ id: 'm2', kind: 'kanon', at: null, busy: 0 }] : [])],
    segs: [], led: ledger(pond),
  };
  if (daily) dailyFields(s, R);
  else if (s.year === 1) {
    // Gärda has already sown. One field is about to get thirsty, so the first giva is an easy choice.
    plant(fieldOf(s, 'hem'), 'korn', 0); fieldOf(s, 'hem').m = 27;
    plant(fieldOf(s, 'stor'), 'korn', 0); fieldOf(s, 'stor').m = 42;
  } else offerOrders(s, 0);
  s.pondStart = s.p.pond; s.fieldStart = Object.fromEntries(s.p.fields.map((f) => [f.id, f.m]));
  s.sowings = s.p.fields.filter((f) => f.crop).map((f) => ({ field: f.id, crop: f.crop, H: f.sown }));
  s.seen = seenForecast(s);
  s.news = pickNews(s);
  touch(s);
}
/** Remembered so that Bengt-Åke can grow the same things, see rival.js. */
const logSowing = (s, field, crop, H) => { (s.sowings ||= []).push({ field, crop, H }); };
export function plant(f, crop, H) { Object.assign(f, { crop, sown: H, P: 100, dryH: 0, q: 1, cut: 0, thirsty: false, told: false }); }

/** Which days show rain right now; compared later to say "Ny prognos". */
export function seenForecast(s) { const S = truth(s), d0 = dayNow(s), b = rules(s).better; return Array.from({ length: 7 }, (_, i) => { const d = s.week * 7 + i; return d < d0 ? null : S.forecast(d0, d, b, s.flags.exact).p >= 0.5; }); }

// ---- time ------------------------------------------------------------------------------
export function advance(s, dt) {
  const out = [];
  if (s.phase !== 'spel' || !(dt > 0)) return out;
  const R = rules(s), env = climate(truth(s)), end = weekStart(s) + WEEK_H, target = Math.min(end, s.now + dt);
  const emit = (type, data = {}, at = s.p.H) => {
    if (type === 'natt') { s.tonight = { day: Math.floor(s.p.H / 24), rows: data.rows }; return; }
    s.queue.push({ at, ev: { type, ...data } });
  };
  while (s.phase === 'spel' && s.now < target - 1e-9) {
    if (s.now >= s.p.H - 1e-9) {
      if (checkEvent(s, R, emit)) { flush(s, out); out.push({ type: 'handelse', id: s.event.id }); break; }
      const H = s.p.H, h = H % 24, day = Math.floor(H / 24);
      if (h === 0) { emit('gryning'); if (H > weekStart(s)) emit('prognos'); }
      if (h === 16) emit('skymning');
      if (h === 14 && day % 7 === 6) for (const f of s.p.fields) if (isRipe(f, H) && H - ripeAt(f) > 60) { const r = reap(s, f, emit); emit('skordad', { field: f.id, auto: true, ...r }); }
      step(s.p, R, env, s.plan, emit);
      sideEvents(s, R, emit);
      if (s.p.H % 24 === 0) keepNight(s, R);
      s.rev++;
    }
    s.now = Math.min(target, s.p.H);
    flush(s, out);
  }
  if (s.phase === 'spel' && s.now >= end - 1e-9) endWeek(s, R, out);
  return out;
}
function flush(s, out) {
  if (!s.queue.length) return;
  s.queue.sort((a, b) => a.at - b.at);
  while (s.queue.length && s.queue[0].at <= s.now + 1e-9) out.push(s.queue.shift().ev);
}
/** What the plan shows for a night that has been. */
function keepNight(s, R) {
  const i = Math.round(s.p.H / 24) - 1 - s.week * 7, cells = {};
  for (const f of s.p.fields) cells[f.id] = { m: Math.round(f.m * 10) / 10, crop: f.crop };
  s.past[i] = { rows: s.tonight?.rows || [], cells, pond: s.p.pond, rest: s.p.rest, plan: s.plan[i], filled: s.p.rest && !s.p.dryStream };
}

function endWeek(s, R, out) {
  for (const q of s.queue) out.push(q.ev);
  s.queue = [];
  const emit = (type, data = {}) => out.push({ type, ...data });
  if (s.mode === 'dagens') { s.phase = 'dagensklar'; emit('vecka-slut'); s.rev++; return; }
  s.week++;
  s.weekLog = null;
  if (s.week >= 4) {
    s.week = 3;
    for (const f of s.p.fields) if (f.crop && s.p.H >= ripeAt(f)) { const r = reap(s, f, emit); emit('skordad', { field: f.id, auto: true, ...r }); }
    orderReport(s, emit, true);
    closeYear(s, R);
    s.phase = 'rapport';
    emit('sasong-slut');
    s.rev++;
    return;
  }
  orderReport(s, emit, false);
  s.plan = emptyPlan(); s.locks = {}; s.past = []; s.tonight = null; s.flags.foggy = false; s.p.free = false;
  if (s.year === 1) {
    for (const [id, w] of Object.entries(YEAR1_OPENS)) if (w === s.week) s.p.fields.push(newField(id));
    s.p.fields.sort((a, b) => FIELD_IDS.indexOf(a.id) - FIELD_IDS.indexOf(b.id));
    // The stick says seven to thirteen and it turns out to be eight. Nobody could know how much there
    // was in spring, so it is the starting amount that is corrected, and the books still balance.
    if (s.week === 2) { const d = 8 * GIVA - s.p.pond; s.p.pond += d; s.p.led.start += d; }
  }
  if (s.week === 2) offerOrders(s, 2);
  s.phase = 'plan';
  s.seen = seenForecast(s);
  s.news = pickNews(s);
  emit('vecka-slut');
  s.rev++;
}

/** Take in a field. Returns the result shown to the player. */
export function reap(s, f, emit, share = 1) {
  const deal = orderHarvest(s, f), r = valueOf(f, s.sold[f.crop] || 0, (s.owned.includes('butik') ? PRICE_BONUS : 1) * (1 + Math.min(5, s.joy) / 100), !!deal);
  if (share < 1) { r.kr = Math.round(r.kr * share / 10) * 10; r.ton = Math.round(r.ton * share * 10) / 10; r.pct = Math.round(r.pct * share); r.top = false; }
  if (!deal) s.sold[f.crop] = (s.sold[f.crop] || 0) + 1;
  r.order = !!deal;
  s.kr += r.kr;
  s.harvests.push({ field: f.id, ...r, week: s.week });
  Object.assign(f, { crop: null, cut: 0, P: 100, dryH: 0, q: 1, thirsty: false, told: false });
  for (let i = openNight(s); i < 7; i++) dropJob(s, f.id, i);
  if (deal?.done && emit) emit('bestallning', { id: deal.id, ok: true, kr: deal.kr });
  if (deal?.done && !emit) s.queue.push({ at: s.now, ev: { type: 'bestallning', id: deal.id, ok: true, kr: deal.kr } });
  s.rev++;
  return r;
}

// ---- commands ---------------------------------------------------------------------------
const whyNot = (s, night) => {
  if (s.phase !== 'plan' && s.phase !== 'spel') return 'Det går inte just nu.';
  if (!(night >= 0 && night < 7)) return 'Den natten finns inte.';
  const o = openNight(s);
  if (night < o) return night === o - 1 && dayNow(s) - s.week * 7 === night ? 'Natten är redan i gång.' : 'Den natten har varit.';
  if (s.locks[night] === 'midsommar') return 'Midsommar. Då vattnar ingen.';
  if (s.locks[night]) return 'Den natten är upptagen.';
  return null;
};
export function dropJob(s, field, night) { const n = s.plan[night]; for (const m in n) { n[m] = n[m].filter((j) => j.field !== field); if (!n[m].length) delete n[m]; } }
const findJob = (s, field, night) => { for (const [m, jobs] of Object.entries(s.plan[night])) { const i = jobs.findIndex((j) => j.field === field); if (i >= 0) return { m, i, job: jobs[i] }; } return null; };
/** Where a machine will stand when the given night begins, if the plan is followed. */
function standsAt(s, m, night) { for (let k = night - 1; k >= openNight(s); k--) { const j = s.plan[k][m.id]; if (j?.length) return j[j.length - 1].field; } const last = s.p.segs.filter((x) => x.machine === m.id && x.type === 'vatten').pop(); return last ? last.field : m.at; }

export const cmd = {
  setCell(s, field, night, mm, machine) {
    const why = whyNot(s, night), f = fieldOf(s, field);
    if (why) return no(why);
    if (!f) return no('Det är inte ditt fält.');
    if (![0, 10, 20, 30].includes(mm)) return no('Välj 0, 10, 20 eller 30 mm.');
    const cur = findJob(s, field, night);
    if (mm === 0) { dropJob(s, field, night); touch(s); return { ok: true }; }
    if (!f.crop) return no('Så något först.');
    if (isRipe(f, s.p.H)) return no('Den är mogen. Skörda i stället.');
    if (s.flags.dryRaw && CROP[f.crop].raw && s.week * 7 + night < s.flags.dryRaw) return no('Vänta på provsvaret.');
    const drip = s.owned.includes('dropp:' + field), ids = s.p.machines.map((m) => m.id);
    let m = drip ? 'dropp' : ids.includes(machine) ? machine : cur ? cur.m : null;
    if (!m) {                                                            // the machine that gets there with the least driving and waiting
      let best = Infinity;
      for (const x of s.p.machines) { const j = s.plan[night][x.id] || [], at = j.length ? j[j.length - 1].field : standsAt(s, x, night), t = driveHours(at, field) + j.reduce((a, y) => a + y.mm / 5 + 0.8, 0); if (t < best) { best = t; m = x.id; } }
    }
    if (cur && cur.m === m) cur.job.mm = mm;
    else { dropJob(s, field, night); (s.plan[night][m] ||= []).push({ field, mm }); }
    touch(s);
    return { ok: true };
  },
  setOrder(s, night, machine, ids) {
    const why = whyNot(s, night), jobs = s.plan[night]?.[machine];
    if (why) return no(why);
    if (!jobs) return no('Ingen vattning den natten.');
    const next = ids.map((id) => jobs.find((j) => j.field === id)).filter(Boolean);
    if (next.length !== jobs.length || new Set(ids).size !== ids.length) return no('Alla fält måste vara med.');
    s.plan[night][machine] = next;
    touch(s);
    return { ok: true };
  },
  clearPlan(s) { for (let n = openNight(s); n < 7; n++) if (!s.locks[n]) s.plan[n] = {}; touch(s); return { ok: true }; },
  applyPlan(s, plan) {
    if (!Array.isArray(plan)) return no('Inget förslag.');
    for (let n = openNight(s); n < 7; n++) {
      if (s.locks[n] || !plan[n]) continue;
      s.plan[n] = {};
      for (const [m, jobs] of Object.entries(plan[n])) for (const j of jobs) cmd.setCell(s, j.field, n, j.mm, m);
    }
    touch(s);
    return { ok: true };
  },
  sow(s, field, crop) {
    if (s.phase !== 'plan' && s.phase !== 'spel') return no('Det går inte just nu.');
    const f = fieldOf(s, field), why = f && cannotSow(s, f, crop);
    if (!f) return no('Det är inte ditt fält.');
    if (why) return no(why + '.');
    s.kr -= CROP[crop].seed;
    plant(f, crop, s.p.H);
    logSowing(s, field, crop, s.p.H);
    s.show = { job: 'sa', field, until: s.p.H + 6 };
    touch(s);
    return { ok: true };
  },
  harvest(s, field) {
    if (s.phase !== 'plan' && s.phase !== 'spel') return no('Det går inte just nu.');
    const f = fieldOf(s, field);
    if (!f || !isRipe(f, s.p.H)) return no('Det är inte moget än.');
    s.show = { job: 'skorda', field, until: s.p.H + 6 };
    return { ok: true, result: reap(s, f, null) };
  },
  setCut(s, field, cut) { const f = fieldOf(s, field); if (!f || !isRipe(f, s.p.H)) return no('Det är inte moget än.'); f.cut = Math.max(f.cut, Math.min(1, +cut || 0)); return { ok: true }; },
  startWeek(s) { if (s.phase !== 'plan') return no('Veckan är redan i gång.'); s.orders.open = []; s.phase = 'spel'; s.seen = seenForecast(s); touch(s); return { ok: true }; },
  chooseOrder(s, id) { const r = takeOrder(s, id); touch(s); return r; },
  choose(s, i) { if (s.phase !== 'handelse' || !s.event) return { text: '', effects: [] }; const r = chooseEvent(s, i ? 1 : 0, rules(s)); s.phase = 'spel'; touch(s); return r; },
};
export function cannotSow(s, f, crop) {
  const c = CROP[crop];
  if (!c || !cropsNow(s).includes(crop)) return 'Finns inte än';
  if (f.crop) return 'Här växer det redan';
  if (s.mode === 'dagens') return 'Inte den här veckan';
  if (s.p.H + (c.weeks * 7 - 1) * 24 > SEASON_H - 24 + 1e-9) return 'Hinner inte bli klar';
  if (s.kr < c.seed) return 'Pengarna räcker inte';
  return null;
}
/** Seeds in the shed. Salad comes in week three the first year, one new thing at a time. */
export const cropsNow = (s) => YEAR[s.year].crops.filter((c) => !(s.year === 1 && c === 'sallad' && s.week < 2));
