// Bengt-Åke grows the same crops as you, in the same weeks, from a pond just like
// yours. The only difference is that he goes by feel. So the comparison is about
// water and nothing else.
import { GIVA, YEAR } from '../data/balance.js';
import { isRipe, dryAt, holdOf, ledger, rulesFor, step, valueOf } from './core.js';
import { climate } from './weather.js';
import { newField, plant, truth } from './game.js';

let memo = { key: '', val: null };
/** Harvest so far, in tons: { you, him }. */
export function rivalNow(s) {
  const you = s.harvests.reduce((a, h) => a + h.ton, 0);
  const key = `${s.seed}|${s.year}|${s.sowings?.length}|${Math.floor(s.p.H / 24)}|${s.harvests.length}`;
  if (memo.key !== key) memo = { key, val: ghost(s) };
  return { you: Math.round(you), him: Math.round(memo.val) };
}
function ghost(s) {
  if (!s.harvests.length || !s.sowings) return 0;
  const R = { ...rulesFor({ year: s.year, owned: [], mode: 'kampanj' }) }, env = climate(truth(s)), end = s.p.H;
  const p = { H: 0, pond: s.pondStart, coffee: 9, algae: YEAR[s.year].algae, bloom: false, clog: false, clean: false, leak: 0, rest: false, closed: false, free: true, empty: false, dryStream: true, flow: 0,
    fields: [...new Set(s.sowings.map((x) => x.field))].map((id) => newField(id, s.fieldStart?.[id])), machines: [{ id: 'm1', kind: 'kanon', at: null, busy: 0 }], segs: [], led: ledger(s.pondStart) };
  const jobs = s.sowings.map((x) => ({ ...x })), plan = Array.from({ length: 7 }, () => ({}));
  // Take his harvest when you took yours, so the two columns always count the same loads.
  const loads = {}; for (const h of s.harvests) loads[h.field] = (loads[h.field] || 0) + 1;
  let ton = 0;
  while (p.H < end) {
    const h = p.H % 24, day = Math.floor(p.H / 24);
    for (const j of jobs) if (!j.done && j.H <= p.H) { const f = p.fields.find((x) => x.id === j.field); if (f.crop) take(f); plant(f, j.crop, j.H); j.done = true; }
    if (h === 14.5) {
      // By feel: the driest looking field, a big dose, whatever the wind says. He learns a little every year.
      const thirsty = p.fields.filter((f) => f.crop && !isRipe(f, p.H)).sort((a, b) => a.m / holdOf(a.id) - b.m / holdOf(b.id)).filter((f) => f.m < dryAt(f) * 1.5).slice(0, 2);
      plan[day % 7] = thirsty.length && p.pond > GIVA / 2 ? { m1: thirsty.map((f) => ({ field: f.id, mm: 20 })) } : {};
    }
    step(p, R, env, plan, null);
  }
  for (const f of p.fields) if (f.crop && isRipe(f, p.H)) take(f);
  function take(f) { if (loads[f.id] > 0) { loads[f.id]--; ton += valueOf(f, 0).ton; } }
  return ton * (0.9 + 0.02 * s.year);
}
