// Dagens torka: one week, the same for everyone who plays the same day. The fields
// are met in the middle of their season, and what counts is how much of the harvest
// you save, measured between doing nothing and the best plan we can find.
import { CROP, DAILY, FIELD_IDS, GIVA } from '../data/balance.js';
import { DAGENS } from '../data/texts.js';
import { copy, dryAt, holdOf, paid, step } from './core.js';
import { climate } from './weather.js';
import { rng } from './rng.js';
import { search } from './planner.js';
import { emptyPlan, newField, truth } from './game.js';

const AGE = { korn: [1, 6], morot: [0, 4], potatis: [3, 11], beta: [7, 15] };   // days since sowing on Monday: always with a sensitive week ahead for some
const pick = (r, list) => list.splice(Math.floor(r() * list.length), 1)[0];

export function dailyFields(s, R) {
  const r = rng(s.seed * 7 + 11), n = DAILY.fields[0] + (r() < 0.5 ? 0 : 1), east = ['stor', 'backe', 'sand'], west = ['hem', 'pil', 'norr', 'mosse'];
  // Two clusters with a long road between them, so the order of the nights is the puzzle.
  const ids = [pick(r, east), pick(r, west), pick(r, east), pick(r, west)];
  const rest = [...east, ...west, 'soder'];
  while (ids.length < n) ids.push(pick(r, rest));
  const crops = ['potatis', 'potatis', 'morot', 'korn', 'beta', 'morot'];
  s.p.fields = FIELD_IDS.filter((id) => ids.includes(id)).map((id) => {
    const f = newField(id), crop = pick(r, crops), [a, b] = AGE[crop];
    f.crop = crop; f.sown = -Math.floor(a + r() * (b - a + 1)) * 24;
    const edge = dryAt(f);
    f.m = Math.round(edge * (0.95 + r() * 0.75) + (holdOf(id) - edge) * 0.08 * r());
    return f;
  });
  s.p.pond = Math.round((DAILY.pond[0] + r() * (DAILY.pond[1] - DAILY.pond[0])) * 2) / 2 * GIVA;
  s.p.led.start = s.p.pond;
  s.p.machines[0].at = ids[Math.floor(r() * ids.length)];
  s.p.closed = r() < 0.35;
  s.p.dryStream = s.p.closed;
  s.dailyStart = copy(s.p);
}

/** What stands on the fields on the last morning, in kronor of future harvest. */
export const standing = (p) => p.fields.reduce((a, f) => a + (f.crop ? CROP[f.crop].kr * paid(f.P) : 0), 0);
const memo = new Map();
/** The two ends of the scale: a week without a drop, and the best week found with the true weather. */
export function scale(s, R) {
  const key = s.seed;
  if (!memo.has(key)) {
    const run = (plan) => { const p = copy(s.dailyStart), env = climate(truth(s)); while (p.H < 168) step(p, R, env, plan, null); return standing(p); };
    const none = run(emptyPlan());
    let best = none;
    for (let i = 0; i < 3; i++) best = Math.max(best, run(search({ p: s.dailyStart, R, S: truth(s), week: 0, exact: true, seed: i + 1, ms: 0, iter: 9000, keep: 0, last: true })));
    memo.set(key, { none, best });
  }
  return memo.get(key);
}
export function seeDaily(s, R) {
  const { none, best } = scale(s, R), now = standing(s.p), score = Math.max(0, Math.min(100, Math.round((now - none) / Math.max(1, best - none) * 100)));
  const drops = score >= 90 ? 3 : score >= 70 ? 2 : score >= 40 ? 1 : 0, left = Math.round(s.p.pond / GIVA);
  const day = String(s.seed), known = /^20\d{6}$/.test(day), months = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'];
  const date = known ? `${+day.slice(6)} ${months[+day.slice(4, 6) - 1]}` : 'övning', dots = DAGENS.tecken.full.repeat(drops) + DAGENS.tecken.tom.repeat(3 - drops);
  return { score, drops, line: DAGENS.resultat[drops === 3 ? 'lysande' : drops === 2 || score >= 55 ? 'bra' : 'dalig'], share: DAGENS.dela.replace('{datum}', date).replace('{droppar}', dots).replace('{procent}', score).replace('{kvar}', left).replace('1 givor', '1 giva') };
}
