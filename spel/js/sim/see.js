// What the player is told. Everything the interface shows comes from here, and
// nothing here gives away more than the farm has instruments for: without the buoy
// the pond is a span, without probes the soil is a feeling, and the plan looks
// ahead through the forecast, never through the truth.
import { CROP, CROP_IDS, CROP_RULES, FIELD, GIVA, NIGHT, POND, SOIL, WINDY, YEAR } from '../data/balance.js';
import { copy, dryAt, holdOf, inWindow, isRipe, ripeAt, rulesFor, schedule, step, streamOpen, cropDay } from './core.js';
import { climate } from './weather.js';
import { hash } from './rng.js';
import { cannotSow, cropsNow, dayNow, openNight, seenForecast, truth, weekStart } from './game.js';
import { orderFor, seeOrders } from './orders.js';
import { seeEvent } from './events.js';
import { dropsOf, seeEnding, seeReport, seeShop } from './year.js';
import { seePaper } from './paper.js';
import { seeDaily } from './daily.js';
import { search } from './planner.js';
import { dryness, seeWorld, stageOf } from './world.js';

const DAY = ['mån', 'tis', 'ons', 'tor', 'fre', 'lör', 'sön'], MONTH = ['maj', 'juni', 'juli', 'augusti'];
const FIRST = [11, 15, 13, 10];                                          // the date of each Monday; midsummer Friday lands on 19 June
// The clock stands still between seasons, but the calendar in the corner should not say August.
const OFF_SEASON = { rapport: { month: 'september', dayName: 'höst', clock: '' }, vinter: { month: 'januari', dayName: 'vinter', clock: '' }, slut: { month: 'september', dayName: 'lör', hour: 18, clock: '18:00' } };
const r1 = (v) => Math.round(v * 10) / 10, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const FEEL = { torr: 'Känns torr', grans: 'Känns lite torr', bra: 'Känns lagom', blot: 'Känns blöt' };
const FEEL_EXACT = { torr: 'Torr', grans: 'Snart torr', bra: 'Lagom', blot: 'Blöt' };

const toneOf = (f, H) => (dryness(f, H) === 2 ? 'torr' : dryness(f, H) === 1 ? 'grans' : f.m > holdOf(f.id) * 0.9 ? 'blot' : 'bra');
const exactPond = (s, R) => R.buoy && !s.flags.foggy;

/** The pond as a span that always holds the truth, but not in the middle of it. */
export function pondSpan(s, R) {
  const g = s.p.pond / GIVA, cap = R.cap / GIVA, span = R.gauge || R.buoy ? POND.gaugeSpan : POND.span;
  // The stick is off by about as much all week. In the third week of year one it says seven to thirteen.
  const off = s.year === 1 && s.week === 2 && span === POND.span ? 1 : 0.6 + hash(s.seed, s.year, s.week, 17) * (span - 1.6);
  let lo = Math.floor(g - off), hi = lo + span;
  if (hi < g) hi = Math.ceil(g);
  if (lo > g) lo = Math.floor(g);
  lo = Math.max(0, lo); hi = Math.min(cap, Math.max(hi, lo + 1));
  return { lo, hi };
}
const wordOf = (x) => (x > 0.85 ? 'nästan full' : x > 0.62 ? 'mer än halvfull' : x > 0.4 ? 'ungefär halvfull' : x > 0.2 ? 'ganska låg' : 'nästan tom');

function seeHud(s) {
  const R = rulesFor(s), S = truth(s), p = s.p, day = dayNow(s), h = s.now - day * 24, exact = exactPond(s, R), cap = R.cap / GIVA, { lo, hi } = pondSpan(s, R), g = p.pond / GIVA, mid = (lo + hi) / 2;
  const clock = (s.now + 5) % 24, hh = Math.floor(clock + 1e-9), mm = Math.floor((clock - hh) * 12 + 1e-9) * 5, wind = (h >= NIGHT.start ? S.windN : S.windD)[day], rain = S.rain[day] > 0 && h >= S.rainAt[day] && h < S.rainAt[day] + S.rainH[day];
  const run = p.segs.find((x) => x.type === 'vatten' && x.start <= s.now && x.end > s.now), move = p.segs.find((x) => x.type === 'flytt' && x.start <= s.now && x.end > s.now);
  const alarms = [];
  if (exact && p.leak > 0) alarms.push({ id: `lacka-${s.year}-${s.week}`, text: p.rest ? 'Nivån sjunker fast pumpen står still.' : 'Dammen sjunker fortare än den borde.' });
  if (R.buoy && p.bloom) alarms.push({ id: `alger-${s.year}`, text: 'Bojen ser alger. Håll vattnet borta från salladen.' });
  if (exact && g < 1.5) alarms.push({ id: `tom-${s.year}`, text: 'Dammen är nästan tom.' });
  const S2 = s.phase === 'spel' ? seenForecast(s) : null;
  return {
    year: s.year, yearName: s.mode === 'dagens' ? 'Dagens torka' : YEAR[s.year].name, week: s.week, month: MONTH[s.week], dayName: DAY[day - s.week * 7], hour: clock, clock: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, ...OFF_SEASON[s.phase],
    phase: s.phase, kr: s.kr, drops: dropsOf(s),
    pond: { exact, givor: exact ? r1(g) : null, lo, hi, cap, word: wordOf(exact ? g / cap : mid / cap), m3Text: exact ? `${Math.round(p.pond / 10) * 10} m³`.replace(/(\d)(\d{3}) /, '$1 $2 ') : `${lo * GIVA} till ${hi * GIVA} m³`,
      trend: Math.abs(p.flow || 0) < 9 ? 0 : p.flow > 0 ? 1 : -1, level01: exact ? g / cap : mid / cap, lo01: lo / cap, hi01: hi / cap, alarms },
    coffee: { left: p.coffee, max: Math.max(R.coffee, p.coffee) }, wind: { now: r1(wind), windy: wind > WINDY }, rain, riverOpen: streamOpen(p, R, day),
    now: s.phase !== 'spel' ? null : run ? `Vattnar ${FIELD[run.field].name}, ${run.mm} mm` : move ? `Flyttar till ${FIELD[move.field].name}` : h >= NIGHT.start && p.rest && streamOpen(p, R, day) ? 'Ån fyller dammen' : null,
    forecastChanged: !!S2 && S2.some((v, i) => v !== null && s.seen?.[i] != null && v !== s.seen[i]),
  };
}

function seeFields(s) {
  const R = rulesFor(s), H = s.p.H, exact = R.sensors;
  return s.p.fields.map((f) => {
    const c = f.crop && CROP[f.crop], F = FIELD[f.id], soil = SOIL[F.soil], ripe = isRipe(f, H), tone = toneOf(f, H), age = c ? cropDay(f, H) : 0, left = c && !ripe ? Math.max(1, Math.ceil((ripeAt(f) - H) / 168)) : 0;
    return {
      id: f.id, name: F.name, soil: F.soil, soilName: soil.name, soilHint: soil.hint, owned: true, crop: f.crop, cropName: c ? c.name : null, weeksTotal: c ? c.weeks : 0, weeksLeft: left, stage: stageOf(f, H), ripe,
      sensitive: c && !ripe && age < c.window[1] ? { name: c.sensName, now: inWindow(f, H), inDays: Math.max(0, Math.ceil(c.window[0] - age)) } : null,
      exact, feel: (exact ? FEEL_EXACT : FEEL)[tone], pct: exact ? Math.round(f.m / holdOf(f.id) * 100) : null, hoursToDry: exact && c && !ripe ? Math.max(0, Math.round((f.m - dryAt(f)) / c.thirst * 24)) : null,
      dry: tone === 'torr' ? 2 : tone === 'grans' ? 1 : 0, potential: c ? (exact ? Math.round(f.P) : Math.round(f.P / 5) * 5) : null, drip: s.owned.includes('dropp:' + f.id), order: orderFor(s, f),
      canSow: f.crop || s.mode === 'dagens' ? [] : CROP_IDS.filter((id) => cropsNow(s).includes(id)).map((id) => {
        const k = CROP[id], why = cannotSow(s, f, id), again = CROP_RULES.again[Math.min(4, s.sold[id] || 0)];
        return { crop: id, name: k.name, weeks: k.weeks, kr: Math.round(k.kr * again / 10) * 10, seedKr: k.seed, thirst: k.level, note: again < 1 ? 'Du har redan sålt. Priset sjunker' : k.note, ...(why ? { disabled: why } : {}) };
      }),
    };
  });
}

// ---- the week plan and its look ahead ------------------------------------------------------
let planMemo = { key: null, val: null };
function seePlan(s) {
  const key = `${s.seed}|${s.mode}|${s.year}|${s.rev}|${s.phase}|${s.flags.foggy}`;
  if (planMemo.key !== key || planMemo.s !== s) planMemo = { key, s, val: makePlan(s) };
  return planMemo.val;
}
function nightWeather(s) {
  const S = truth(s), R = rulesFor(s), from = dayNow(s), t0 = weekStart(s) / 24;
  return Array.from({ length: 7 }, (_, i) => {
    const d = t0 + i, past = d < from, q = S.forecast(past ? d : from, d, R.better, s.flags.exact || past);
    const p = clamp(q.p), sky = p >= 0.5 ? (q.hi >= 24 ? 'aska' : 'regn') : p > 0.22 ? 'moln' : 'sol';
    return { sky, temp: Math.round(q.T), wind: r1(q.windN), windy: q.windN > WINDY, rainP: past || s.flags.exact ? Math.round(p * 100) : Math.round(p * 20) * 5, rainMm: [q.lo, q.hi], sure: past ? 1 : q.sure };
  });
}
const MONTH_DAYS = [31, 30, 31, 31];
const dateOf = (w, i) => { const d = FIRST[w] + i, m = d > MONTH_DAYS[w] ? w + 1 : w; return `${d > MONTH_DAYS[w] ? d - MONTH_DAYS[w] : d} ${['maj', 'juni', 'juli', 'augusti', 'september'][m]}`; };
const clockOf = (H, day) => Math.round((H - day * 24 + 5) * 100) / 100;

function makePlan(s) {
  const R = rulesFor(s), S = truth(s), t0 = weekStart(s) / 24, d0 = dayNow(s), exact = exactPond(s, R), open = openNight(s), sky = nightWeather(s), span = pondSpan(s, R);
  const p = copy(s.p), env = climate(S, { from: d0, better: R.better, exact: !!s.flags.exact }), lead = p.H % 24 > NIGHT.leave;
  if (!exact) p.pond = (span.lo + span.hi) / 2 * GIVA;                    // plan from what the stick says
  p.leak = exact || s.flags.leakUntil ? p.leak : 0;
  const rows = [], after = [], dawn = [], waste = {}, startCoffee = p.coffee;
  let short = -1, day = d0;
  if (lead) rows[d0 - t0] = s.tonight?.rows || [];
  const hear = (type, d) => {
    const i = day - t0;
    if (type === 'natt') rows[i] = d.rows;
    if (type === 'damm-tom' && short < 0) short = i;
    if (type === 'vatten-slut' && d.over > 2) waste[`${d.field}-${i}`] = true;
  };
  // A night is history once the rules have passed it, even if the clock on screen is a few minutes behind.
  const gone = (i) => (t0 + i + 1) * 24 <= s.p.H;
  while (p.H < (t0 + 7) * 24) {
    day = Math.floor(p.H / 24 + 1e-9);
    if (p.leak && s.flags.leakUntil && p.H >= s.flags.leakUntil) p.leak = 0;
    step(p, R, env, s.plan, hear);
    if (p.H % 24 === 0) { const i = p.H / 24 - 1 - t0; after[i] = { pond: p.pond, rest: p.rest }; dawn[i] = Object.fromEntries(p.fields.map((f) => [f.id, { m: f.m, crop: f.crop, tone: toneOf(f, p.H) }])); }
  }
  const cap = R.cap / GIVA, half = (span.hi - span.lo) / 2, warnings = [], playing = s.phase === 'spel';
  const warn = (id, text, night, field) => warnings.push({ id, text, ...(night !== undefined ? { night } : {}), ...(field ? { field } : {}) });
  let cups = 0;
  const nights = Array.from({ length: 7 }, (_, i) => {
    const past = gone(i), old = s.past[i], list = (past ? old?.rows : rows[i]) || schedule(copy(s.p), R, {}, t0 + i).rows, D = t0 + i, start = D * 24 + NIGHT.start;
    const view = s.p.machines.map((m) => ({ machine: m.id })).concat(s.owned.some((x) => x.startsWith('dropp:')) ? [{ machine: 'dropp' }] : []).map(({ machine }) => {
      const row = list.find((x) => x.machine === machine);
      return { machine, jobs: (row?.jobs || []).map((j) => ({ field: j.field, mm: j.mm, start: clockOf(j.start, D), end: clockOf(Math.max(j.end, j.want), D), moveH: Math.round(j.move * 10) / 10, coffee: j.coffee, late: j.late })), hours: row ? r1(Math.max(0, row.hours)) : 0, over: !!row?.over };
    });
    const jobs = view.flatMap((x) => x.jobs), rest = !jobs.length;
    cups += jobs.filter((j) => j.coffee).length;
    const a = past ? { pond: old?.pond ?? s.p.pond } : after[i], g = a.pond / GIVA, fill = rest && streamOpen(s.p, R, D) && !(past && !old?.filled) ? r1(Math.min(R.fill * (NIGHT.end - NIGHT.start), R.cap) / GIVA) : 0;
    const est = past && !exact ? (span.lo + span.hi) / 2 : g, grow = exact || past ? 0 : (i - Math.max(0, d0 - t0)) * 0.15;
    const pondAfter = exact ? { givor: r1(g), lo: Math.floor(g), hi: Math.ceil(g), level01: clamp(g / cap), short: !past && short === i }
      : { givor: null, lo: Math.max(0, Math.floor(est - half - grow)), hi: Math.min(cap, Math.max(1, Math.ceil(est + half + grow))), level01: clamp(est / cap), short: !past && !rest && est - half <= 0.2 };
    if (!past && i >= open) {
      for (const j of jobs) {
        const n = FIELD[j.field].name;
        if (j.start >= start - D * 24 + 5 + NIGHT.stop - NIGHT.start - 0.01) warn(`hinner-${i}-${j.field}`, `${n} hinns inte med alls. Natten är för kort.`, i, j.field);
        else if (j.late) warn(`sen-${i}-${j.field}`, `${n} blir inte klar före gryningen. Dagvatten når sämre.`, i, j.field);
      }
      const cannon = view.some((x) => x.machine !== 'dropp' && x.jobs.length && s.p.machines.find((m) => m.id === x.machine).kind === 'kanon');
      if (cannon && sky[i].windy) warn(`vind-${i}`, 'Det blåser. Vattnet hamnar ojämnt.', i);
      if (jobs.length && sky[i + 1] && sky[i + 1].rainP >= 60) warn(`regn-${i}`, 'Det ser ut att regna dagen efter.', i);
    }
    return { i, label: DAY[i], date: dateOf(s.week, i), past, now: !past && i === d0 - t0, ...sky[i], rows: view, rest, fillGivor: fill, pondAfter, locked: s.locks[i] === 'midsommar' ? 'midsommar' : null };
  });
  const cells = {};
  for (const f of s.p.fields) {
    cells[f.id] = nights.map((n, i) => {
      const past = n.past, kept = s.past[i]?.cells?.[f.id], at = (t0 + i) * 24 + NIGHT.start, crop = past ? kept?.crop : f.crop;
      let mm = 0, order = null, machine = null;
      for (const row of n.rows) { const k = row.jobs.findIndex((j) => j.field === f.id); if (k >= 0) { mm = row.jobs[k].mm; order = k + 1; machine = row.machine; } }
      const m = past ? kept?.m ?? f.m : dawn[i][f.id].m, soil = SOIL[FIELD[f.id].soil], tone = past ? toneOf({ ...f, m }, at) : dawn[i][f.id].tone, w = !past && mm > 0 && (mm > soil.best || !!waste[`${f.id}-${i}`]);
      if (w && i >= open) warn(`rinn-${i}-${f.id}`, `${FIELD[f.id].name} tar inte emot ${mm} mm. Resten rinner av.`, i, f.id);
      if (!past && i >= open && mm > 0 && s.p.bloom && f.crop && CROP[f.crop].raw) warn(`gron-${i}-${f.id}`, 'Grönt vatten på sallad drar ner priset.', i, f.id);
      return { mm, order, machine, tone, pct: R.sensors ? Math.round(m / holdOf(f.id) * 100) : null, waste: w, sensitive: !!f.crop && f.sown < at + 8 && inWindow(f, at + 4), ripe: !!f.crop && isRipe(f, at), empty: !crop };
    });
  }
  const ahead = nights.filter((n) => n.i >= open).reduce((a, n) => a + n.rows.reduce((b, x) => b + x.jobs.filter((j) => j.coffee).length, 0), 0), left = lead ? s.p.coffee - Math.max(0, (s.tonight?.rows || []).flatMap((x) => x.jobs).filter((j) => j.coffee && j.start - j.move > s.p.H).length) : startCoffee;
  if (ahead > left && !s.p.free) warnings.unshift({ id: 'kaffe', text: left > 0 ? `Kaffet räcker till ${left} ${left === 1 ? 'flytt' : 'flyttar'} till. Planen har ${ahead}.` : 'Kaffet är slut. Flyttar på natten får vänta till gryningen.' });
  const dryNight = nights.find((n) => n.pondAfter.short);
  if (dryNight) warnings.unshift({ id: 'kort', night: dryNight.i, text: exact ? `Dammen tar slut natten mot ${['tisdag', 'onsdag', 'torsdag', 'fredag', 'lördag', 'söndag', 'måndag'][dryNight.i]}.` : 'Dammen räcker kanske inte hela veckan.' });
  if ((playing || s.phase === 'plan') && s.mode !== 'dagens') {
    const list = (ids) => { const n = ids.map((f) => FIELD[f.id].name); return n.length > 1 ? `${n.slice(0, -1).join(', ')} och ${n[n.length - 1]}` : n[0]; };
    const ripe = s.p.fields.filter((f) => f.crop && isRipe(f, s.p.H)), bare = s.p.fields.filter((f) => !f.crop && cropsNow(s).some((c) => !cannotSow(s, f, c)));
    if (bare.length) warnings.unshift({ id: 'tomt-' + bare.map((f) => f.id).join('-'), field: bare[0].id, text: `${list(bare)} ${bare.length > 1 ? 'är tomma' : 'är tom'}. Så nu, så hinner det bli skörd.` });
    if (ripe.length) warnings.unshift({ id: 'mogen-' + ripe.map((f) => f.id).join('-'), field: ripe[0].id, text: `${list(ripe)} är ${ripe.length > 1 ? 'mogna' : 'mogen'}. Skörda, så blir det plats för nytt.` });
  }
  const max = Math.max(R.coffee, playing ? s.p.coffee : 0), used = s.p.free ? 0 : Math.max(0, max - left) + ahead;
  return { nights, cells, coffee: { used, max }, warnings, machines: s.p.machines.map((m, i) => ({ id: m.id, kind: m.kind, name: m.kind === 'ramp' ? 'Rampen' : i ? 'Kanon två' : 'Kanonen' })), canSuggest: R.has('foresla') };
}

/** What a giva saved for later is worth in kronor. More when nothing fills the pond. */
export function keepValue(s, R) {
  if (s.mode === 'dagens') return 0;
  const later = [1, 1, 0.8, 0][s.week], open = R.streamDay > s.week * 7 + 7;
  return later * (open ? 290 : 560);
}
/** The button plans whole givor from the forecast. It knows nothing about promises and saves little for later: that is the player's part. */
const BLUNT = (s) => ({ doses: [20], orders: [], keep: keepValue(s, rulesFor(s)) * 0.35 });
export function suggest(s, more = {}) {
  const R = rulesFor(s), p = copy(s.p), exact = exactPond(s, R), span = pondSpan(s, R);
  if (!exact) p.pond = (span.lo + span.hi) / 2 * GIVA;
  return search({ p, R, S: truth(s), week: s.week, plan: s.plan, locks: s.locks, orders: s.orders.active, sold: s.sold, exact: !!s.flags.exact, seed: s.seed + s.week, iter: 6000, ms: 0, keep: keepValue(s, R), last: s.mode === 'dagens' || s.week === 3, ...more });
}

export const see = {
  world: seeWorld, hud: seeHud, fields: seeFields, plan: seePlan, paper: (s) => seePaper(s, seePlan(s).nights), orders: seeOrders, event: seeEvent, report: seeReport, shop: seeShop, ending: seeEnding,
  daily: (s) => seeDaily(s, rulesFor(s)), suggest: (s) => suggest(s, s.mode === 'dagens' ? {} : BLUNT(s)),
};
