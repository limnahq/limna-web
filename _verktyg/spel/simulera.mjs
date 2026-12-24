// Lets different farmers play the real game, to see whether the choices matter.
//   node simulera.mjs [seeds=40] [years=1,2,3,4,5] [bots=alla]      one season each, with a typical farm for that year
//   node simulera.mjs kampanj [seeds=40]                             five years with shopping in between
//   node simulera.mjs dagens [days=30]                               Dagens torka
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { advance, cmd, newGame, see } from '../../spel/js/sim/index.js';
import { keepValue, suggest } from '../../spel/js/sim/see.js';
import { cannotSow, cropsNow, openNight } from '../../spel/js/sim/game.js';
import { isRipe, ripeAt, rulesFor } from '../../spel/js/sim/core.js';
import { CROP, CROP_RULES, FIELD, GIVA, SOIL } from '../../spel/js/data/balance.js';
import { rng } from '../../spel/js/sim/rng.js';

const CROPS = ['sallad', 'korn', 'morot', 'potatis', 'beta'];
const can = (s, f, c) => cropsNow(s).includes(c) && !cannotSow(s, f, c);
const promised = (s, c) => s.orders.active.filter((o) => o.crop === c && o.status === 'på väg').reduce((a, o) => a + o.harvests - o.got, 0) - s.p.fields.filter((f) => f.crop === c && !isRipe(f, s.p.H)).length;

// ---- what to grow ----
/** Counts money per week of field, the falling price, promises and the water it will drink. */
function cropWise(s, f, o) {
  const w = s.week, R = rulesFor(s), k = keepValue(s, R) * (o.kw ?? 1) || 60;
  let best = null, top = -1e9;
  for (const c of CROPS) {
    if (!can(s, f, c)) continue;
    const g = CROP[c], n = (s.sold[c] || 0) + s.p.fields.filter((x) => x.crop === c).length, due = !o.noOrder && promised(s, c) > 0, od = due && s.orders.active.find((x) => x.crop === c && x.status === 'på väg');
    const days = g.weeks * 7 - 1, v = g.kr * (due ? 1 : CROP_RULES.again[Math.min(4, n)]) * 1.02 + (due ? od.kr / od.harvests : 0) - g.seed + 620 * (4 - w - g.weeks) - k / 17 * Math.max(0, g.thirst * days - 0.55 * SOIL[FIELD[f.id].soil].hold - 1.6 * days);
    if (v > top) { top = v; best = c; }
  }
  return best;
}
const cropRandom = (s, f, r) => { const a = CROPS.filter((c) => can(s, f, c)); return a[Math.floor(r() * a.length)]; };
/** A sensible beginner: promises first, then something not already growing. */
const cropPlain = (s, f, r) => { const a = CROPS.filter((c) => can(s, f, c)), due = a.find((c) => promised(s, c) > 0); return due || a.filter((c) => !s.p.fields.some((x) => x.crop === c))[0] || a[Math.floor(r() * a.length)]; };

// ---- when to water ----
const growing = (s) => s.p.fields.filter((f) => f.crop && ripeAt(f) > s.p.H + 24);
/** Every evening: the driest field(s) by share of what the soil holds, 20 mm, whatever the weather. */
function driest(s) {
  const n = openNight(s); if (n > 6) return;
  const a = growing(s).sort((x, y) => x.m / SOIL[FIELD[x.id].soil].hold - y.m / SOIL[FIELD[y.id].soil].hold), hold = (f) => SOIL[FIELD[f.id].soil].hold;
  for (const f of a.slice(0, 2)) if (f.m < hold(f) * 0.6) cmd.setCell(s, f.id, n, 20);
}
/** Every evening: most kronor saved per cubic metre, seen one night at a time. */
function greedy(s) {
  const n = openNight(s); if (n > 6) return;
  const a = growing(s).map((f) => { const c = CROP[f.crop], hold = SOIL[FIELD[f.id].soil].hold, e = c.dry * hold, d = (s.p.H - f.sown) / 24, hot = d > c.window[0] - 2 && d < c.window[1]; return { f, v: Math.max(0, e + c.thirst * 1.5 - f.m) * c.sens * (hot ? 3 : 1) * c.kr }; }).filter((x) => x.v > 0).sort((x, y) => y.v - x.v);
  for (const { f } of a.slice(0, 2)) cmd.setCell(s, f.id, n, SOIL[FIELD[f.id].soil].best);
}
/** A guess on Monday: every field two or three times, 20 mm, spread over the week. */
function guess(s, r) {
  if (s.now % 168 > 1) return;
  const f = growing(s); f.forEach((x, i) => { const a = Math.floor(r() * 3) + (i % 2); for (let n = a; n < 7; n += 3) cmd.setCell(s, x.id, n, 20); });
}
/** A careful beginner: looks at the coloured squares, waters what turns dry the night before, avoids wind when it can wait. */
function careful(s) {
  for (let n = openNight(s); n < 7; n++) {
    for (let k = 0; k < 2; k++) {
      const p = see.plan(s), after = Math.min(6, n + 1);
      if (p.nights[n].rows.some((x) => x.hours > 5)) break;
      const f = growing(s).filter((x) => !p.cells[x.id][n].mm && ['torr', 'grans'].includes(p.cells[x.id][after].tone) && !(p.nights[n].windy && p.cells[x.id][n].tone !== 'torr')).sort((x, y) => (p.cells[y.id][after].tone === 'torr') - (p.cells[x.id][after].tone === 'torr') || p.cells[y.id][after].sensitive - p.cells[x.id][after].sensitive)[0];
      if (!f) break;
      cmd.setCell(s, f.id, n, SOIL[FIELD[f.id].soil].best);
    }
  }
}
const best = (o) => (s, r) => {
  const n = openNight(s); if (n > 6) return;
  const plan = suggest(s, { iter: o.iter || 9000, doses: o.doses, blind: o.blind, keep: keepValue(s, rulesFor(s)) * (o.kp ?? 1) });
  if (o.shuffle) for (const night of plan) for (const m in night) night[m].sort(() => r() - 0.5);
  if (o.oneStop) for (const night of plan) for (const m in night) night[m].length = 1;
  cmd.applyPlan(s, plan);
};

export const BOTS = {
  stark: { crop: cropWise, water: best({}), every: 2 },
  forslag: { crop: cropPlain, water: best({ iter: 6000 }), every: 7 },
  knappen: { crop: cropPlain, water: (s) => cmd.applyPlan(s, see.suggest(s)), every: 7 },   // what the shop's button gives
  girig: { crop: cropPlain, water: greedy, every: 1 },
  torrast: { crop: cropPlain, water: driest, every: 1 },
  nyborjare: { crop: cropPlain, water: careful, every: 3 },
  inget: { crop: () => null, water: () => {}, every: 7, noOrder: true },
  otorstig: { crop: cropPlain, water: () => {}, every: 7 },
  gissar: { crop: cropPlain, water: guess, every: 7 },
  '-vecka': { crop: cropWise, water: best({}), every: 7 },
  '-ordning': { crop: cropWise, water: best({ shuffle: true }), every: 2 },
  '-dos': { crop: cropWise, water: best({ doses: [20] }), every: 2 },
  '-prognos': { crop: cropWise, water: best({ blind: true }), every: 2 },
  '-order': { crop: (s, f) => cropWise(s, f, { noOrder: true }), water: best({}), every: 2, noOrder: true },
  '-vila': { crop: cropWise, water: best({}), every: 2, noRest: true },
  '-groda': { crop: cropRandom, water: best({}), every: 2 },
  torrastsmart: { crop: cropWise, water: driest, every: 1 },
  ...Object.fromEntries(CROPS.map((c) => ['bara-' + c, { crop: (s, f, r) => (can(s, f, c) ? c : null), water: best({}), every: 2 }])),
};

/** Presses in the week grid to get from one plan to the other: a square steps 0, 10, 20, 30. */
function tapsFor(a, b) {
  const mm = (p) => { const c = {}; p.forEach((n, i) => Object.values(n).flat().forEach((j) => { c[i + j.field] = j.mm; })); return c; }, x = mm(a), y = mm(b);
  let t = 0; for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) t += (((y[k] || 0) - (x[k] || 0)) / 10 + 4) % 4;
  return t;
}
export function playYear(s, bot, r) {
  const o = { ...bot }, start = s.kr, stat = { taps: 0, weeks: 0, night: 0, stops: 0, rest: 0, alg: 0, order: 0, orders: 0 };
  const farm = () => {
    for (const f of s.p.fields) if (isRipe(f, s.p.H)) cmd.harvest(s, f.id);
    for (const f of s.p.fields) if (!f.crop) { const c = bot.crop(s, f, r, o); if (c && cmd.sow(s, f.id, c).ok) stat.taps += 2; }
  };
  let next = 0;
  while (s.phase === 'plan' || s.phase === 'spel' || s.phase === 'handelse') {
    if (s.phase === 'plan') {
      const open = s.orders.open;
      if (open.length && !bot.noOrder) {
        // worth it = what it pays per harvest, less for the hard ones
        const v = (x) => x.kr * (x.pct > 80 ? 0.75 : x.pct > 60 ? 0.9 : 1) - (x.harvests * CROP[x.crop].weeks * 90); cmd.chooseOrder(s, [...open].sort((a, b) => v(b) - v(a))[0].id);
      }
      farm(); const was = JSON.stringify(s.plan); bot.water(s, r); stat.weeks++; stat.taps += tapsFor(JSON.parse(was), s.plan); cmd.startWeek(s); next = s.now + bot.every * 24; if (bot.noRest) s.p.closed = true;
    } else if (s.phase === 'handelse') cmd.choose(s, r() < 0.5 ? 0 : 1);
    else {
      const h = s.now % 24;
      for (const e of advance(s, Math.min(12, h < 12 ? 12 - h : 36 - h))) if (e.type === 'vatten-start') stat.stops++;
      if (s.phase !== 'spel') continue;
      if (s.now % 168 > 145) farm();
      if (s.now >= next + 11) { const was = JSON.parse(JSON.stringify(s.plan)); bot.water(s, r); stat.taps += tapsFor(was, s.plan); next += bot.every * 24; }
      if (s.p.bloom) stat.alg++;
    }
  }
  return { net: s.kr - start, ...s.report, stat, orders: s.orders.active.filter((x) => x.status === 'klar').length };
}

// ---- running ----
const LIST = ['djupdamm', 'sensorer', 'norr', 'tradrida', 'foresla', 'sand', 'kanon2', 'soder', 'mosse', 'termos', 'prognos', 'ramp', 'kantzon', 'butik', 'brunn', 'luftare'];
function job({ kind, bot, seed, year }) {
  const r = rng(seed * 977 + 13);
  if (kind === 'ar') { const s = newGame({ seed, year }), x = playYear(s, BOTS[bot], r); return { net: x.net, kr: x.kr, ton: x.ton, him: x.rival.him, m3: x.m3, drops: x.drops, goals: x.goals.map((g) => +g.done), stops: x.stat.stops, taps: x.stat.taps / 4, alg: x.stat.alg / 2, orders: x.orders }; }
  const s = newGame({ seed }), out = [];
  for (;;) {
    const x = playYear(s, BOTS[bot], r), purse = s.kr;
    cmd.endReport(s);
    if (s.phase === 'vinter') for (const id of LIST) cmd.buy(s, id);
    out.push({ kr: x.kr, purse, drops: x.drops, ton: x.ton, him: x.rival.him, owned: s.owned.length, fields: s.p.fields.length, goals: x.goals.map((g) => +g.done) });
    if (s.phase === 'slut') return { years: out, tier: see.ending(s).tier };
    cmd.nextYear(s);
  }
}
if (!isMainThread) { parentPort.on('message', (j) => parentPort.postMessage(j ? { j, x: job(j) } : process.exit(0))); }
else if (process.argv[1]?.endsWith('simulera.mjs')) main();

async function main() {
  const a = process.argv.slice(2), avg = (l) => l.reduce((x, y) => x + y, 0) / Math.max(1, l.length), pad = (x, n) => String(x).padStart(n);
  const all = async (jobs) => { const res = []; let i = 0; await Promise.all(Array.from({ length: Math.min(jobs.length, availableParallelism()) }, () => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url)); const feed = () => { if (i < jobs.length) w.postMessage(jobs[i++]); else { w.terminate(); ok(); } }; w.on('message', (m) => { res.push(m); feed(); }); w.on('error', no); feed(); }))); return res; };
  if (a[0] === 'kampanj') {
    const n = +(a[1] || 40), bots = (a[2] || 'stark,forslag,girig,torrast,gissar').split(',');
    const res = await all(bots.flatMap((bot) => Array.from({ length: n }, (_, k) => ({ kind: 'kampanj', bot, seed: 1000 + k }))));
    for (const b of bots) {
      const g = res.filter((x) => x.j.bot === b).map((x) => x.x);
      console.log(`${b.padEnd(10)} droppar ${avg(g.map((x) => x.years.reduce((p, y) => p + y.drops, 0))).toFixed(1)}  slut ${['dalig', 'okej', 'lysande'].map((t) => `${t} ${g.filter((x) => x.tier === t).length}`).join(' ')}`);
      for (let y = 0; y < 5; y++) { const q = g.map((x) => x.years[y]); console.log(`   år ${y + 1}: sålt ${pad(Math.round(avg(q.map((v) => v.kr))), 6)}  kassa ${pad(Math.round(avg(q.map((v) => v.purse))), 6)}  fält ${avg(q.map((v) => v.fields)).toFixed(1)}  köpt ${avg(q.map((v) => v.owned)).toFixed(1)}  droppar ${avg(q.map((v) => v.drops)).toFixed(1)}  mål ${[0, 1, 2].map((i) => Math.round(avg(q.map((v) => v.goals[i])) * 100)).join('/')} %  slår Bengt-Åke ${Math.round(avg(q.map((v) => +(v.ton > v.him))) * 100)} %`); }
    }
    return;
  }
  const n = +(a[0] || 40), years = (a[1] || '1,2,3,4,5').split(',').map(Number), bots = !a[2] || a[2] === 'alla' ? Object.keys(BOTS) : a[2].split(',');
  if (!bots.includes('stark')) bots.unshift('stark');
  const res = await all(bots.flatMap((bot) => years.flatMap((year) => Array.from({ length: n }, (_, k) => ({ kind: 'ar', bot, year, seed: 500 + k })))));
  const get = (b, y) => res.filter((x) => x.j.bot === b && x.j.year === y).sort((p, q) => p.j.seed - q.j.seed).map((x) => x.x), base = Object.fromEntries(years.map((y) => [y, avg(get('stark', y).map((x) => x.net))]));
  console.log('Procent av stark (netto per säsong), ' + n + ' väder per år\n' + 'bot'.padEnd(14) + years.map((y) => pad('år ' + y, 7)).join(''));
  for (const b of bots) console.log(b.padEnd(14) + years.map((y) => pad((avg(get(b, y).map((x) => x.net)) / base[y] * 100).toFixed(0), 7)).join(''));
  for (const b of bots.filter((x) => ['stark', 'forslag', 'nyborjare', 'girig', 'torrast', 'gissar', 'inget', 'otorstig'].includes(x))) for (const y of years) { const q = get(b, y), s = q.map((x) => x.kr).sort((p, z) => p - z), at = (f) => s[Math.floor(f * (s.length - 1))]; console.log(`${b.padEnd(8)} år ${y}: sålt p10 ${pad(at(0.1), 6)} p50 ${pad(at(0.5), 6)} p90 ${pad(at(0.9), 6)}  mål ${[0, 1, 2].map((i) => Math.round(avg(q.map((v) => v.goals[i])) * 100)).join('/')} %  droppar ${avg(q.map((x) => x.drops)).toFixed(1)} (3: ${q.filter((x) => x.drops === 3).length})  stopp ${avg(q.map((x) => x.stops)).toFixed(0)}  tryck/vecka ${avg(q.map((x) => x.taps)).toFixed(0)}  givor ${(avg(q.map((x) => x.m3)) / GIVA).toFixed(0)}  algdygn ${avg(q.map((x) => x.alg)).toFixed(0)}  ton ${avg(q.map((x) => x.ton)).toFixed(0)} mot ${avg(q.map((x) => x.him)).toFixed(0)}`); }
}
