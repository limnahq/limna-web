// Byahornet: which headlines fit the week. The words are in texts.js.
import { FYND, TIDNING, TIPS } from '../data/texts.js';
import { rulesFor } from './core.js';
import { hash } from './rng.js';
import { rivalNow } from './rival.js';
import { truth } from './game.js';

const byId = Object.fromEntries(TIDNING.rubriker.map((r) => [r.id, r]));

/** Three headlines for the week that starts now, most newsworthy first. */
export function pickNews(s) {
  if (s.mode === 'dagens') return null;
  const S = truth(s), R = rulesFor(s), d0 = s.week * 7, w = s.week, level = s.p.pond / R.cap, r = rivalNow(s), f = s.flags, y = s.year;
  const days = Array.from({ length: 7 }, (_, i) => S.forecast(d0, d0 + i, R.better)), rainAhead = days.some((q) => q.p > 0.5), windy = days.filter((q) => q.windN > 3).length;
  let fell = 0, burst = false;
  for (let d = d0 - 7; d < d0; d++) if (d >= 0) { fell += S.rain[d]; burst ||= S.rain[d] >= 25; }
  const last = s.harvests.filter((h) => h.week === w - 1), seen = s.eventWeek === w - 1 ? s.seenEvents[s.seenEvents.length - 1] : null, lead = r.him > 0 && r.you > r.him;
  const rules = [
    ['boj', y === 2 && w === 0], ['stopp', y >= 3 && y !== 4 && w === 1], ['lacka', y === 2 && w === 2], ['epa', y === 1 && w === 1], ['fest', y === 5 && w === 3],
    ['sten', level < FYND.sten.niva && w > 0], ['dammLag', (f.finds || []).includes('cykel') && !f.toldBike && level < 0.5], ['alger', s.p.bloom],
    ['skyfall', burst], ['alg', seen === 'alg'], ['frost', seen === 'majfrost'],
    ['duLeder', lead && !f.led], ['baLeder', r.him > r.you && r.you > 0], ['knolar', last.some((h) => h.crop === 'potatis' && h.pct < 75)], ['jamn', last.some((h) => h.crop === 'potatis' && h.top)], ['kort', last.some((h) => h.crop === 'korn' && h.pct < 65)],
    ['baNatt', y >= 3 && w === 2], ['dammHalv', w === 2 && Math.abs(level - 0.5) < 0.1], ['dammFull', level > 0.85], ['regn', fell > 0 && fell < 12],
    ['blast', windy >= 4], ['torrt', !rainAhead],
  ];
  const old = f.news || [], hits = rules.filter(([, ok]) => ok).map(([id]) => id);
  const ids = [...hits.filter((id) => !old.includes(id)), ...hits.filter((id) => old.includes(id))].slice(0, 3);
  for (const id of ['blast', 'dammFull', 'torrt', 'regn']) if (ids.length < 2 && !ids.includes(id) && (id !== 'torrt' || !rainAhead) && (id !== 'regn' || fell > 0) && (id !== 'dammFull' || level > 0.7) && (id !== 'blast' || windy > 1)) ids.push(id);
  if (ids.includes('duLeder')) f.led = true;
  if (ids.includes('dammLag')) f.toldBike = true;
  f.news = [...old, ...ids].slice(-14);
  return ids;
}
export function seePaper(s, forecast) {
  const list = (s.news || []).map((id) => byId[id]).filter(Boolean), top = list[0] || byId.torrt;
  const r = rivalNow(s);
  return { title: top.rubrik, lead: top.rad, items: list.slice(1).map((x) => ({ head: x.rubrik, body: x.rad })), forecast, rival: r.you || r.him ? r : null, tip: TIPS[Math.floor(hash(s.seed, 5) * TIPS.length + (s.year - 1) * 4 + s.week) % TIPS.length] };
}
