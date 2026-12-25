// The end of a season, the winter catalogue and the end of the game.
import { FIELD_IDS, GOALS, SHOP } from '../data/balance.js';
import { AR, SLUT } from '../data/texts.js';
import { rivalNow } from './rival.js';
import { startYear } from './game.js';

const kr = (n) => `${String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ' ')} kr`;

/** Settles the year once, when the last night is over. */
export function closeYear(s, R) {
  const G = GOALS[s.year], sum = (k) => s.harvests.reduce((a, h) => a + h[k], 0);
  const earned = sum('kr') + (s.orderKr || 0), ton = Math.round(sum('ton')), m3 = Math.round(s.p.led.pumped), n = s.orders.active.length;
  const kept = n > 0 && s.orders.active.every((o) => o.status === 'klar');
  const goals = [
    { text: `Sälj för minst ${kr(G.low)}`, done: earned >= G.low },
    { text: `Sälj för minst ${kr(G.high)}`, done: earned >= G.high },
    { text: n === 1 || s.year === 1 ? 'Leverera beställningen' : 'Leverera alla beställningar', done: kept },
  ];
  const old = Math.max(0, ...s.years.map((y) => y.earned));
  s.report = { year: s.year, ton, kr: earned, m3, kgPerM3: m3 ? Math.round(ton * 10000 / m3) / 10 : 0, drops: goals.filter((g) => g.done).length, goals, rival: rivalNow(s), best: old, left: s.p.pond / R.cap };
  s.orderKr = 0;
  s.years.push({ year: s.year, earned, ton, m3, drops: s.report.drops, left: s.report.left });
}
export function seeReport(s) {
  const r = s.report;
  if (!r) return null;
  return { yearName: AR[r.year].namn, closing: AR[r.year].slut, ton: r.ton, kr: r.kr, m3: r.m3, kgPerM3: r.kgPerM3, drops: r.drops, goals: r.goals.map((g) => ({ ...g })),
    harvests: s.harvests.map((h) => ({ field: h.field, crop: h.crop, ton: h.ton, pct: h.pct, kr: h.kr, top: h.top, order: h.order })), rival: r.rival, best: r.best };
}
export const dropsOf = (s) => s.years.reduce((a, y) => a + y.drops, 0);

export function endReport(s) {
  if (s.phase !== 'rapport') return { ok: false, reason: 'Året är inte slut än.' };
  s.phase = s.year >= 5 ? 'slut' : 'vinter';
  s.bought = {};
  return { ok: true };
}
export function nextYear(s) {
  if (s.phase !== 'vinter') return { ok: false, reason: 'Det är inte vinter.' };
  s.year++; s.bought = {}; s.report = null;
  startYear(s);
  return { ok: true };
}

// ---- the shop ---------------------------------------------------------------------------
const items = Object.values(SHOP).flatMap((t) => Object.entries(t.items).map(([id, x]) => ({ id, ...x })));
const itemOf = (id) => items.find((x) => x.id === id);
const myFields = (s) => FIELD_IDS.filter((id) => ['hem', 'stor', 'backe', 'pil'].includes(id) || s.owned.includes(id));
const lockOf = (s, x) => (x.from && s.year < x.from ? `Kommer år ${x.from + 1}` : null);

export function buy(s, id, field) {
  const x = itemOf(id);
  if (s.phase !== 'vinter') return { ok: false, reason: 'Katalogen kommer i vinter.' };
  if (!x || lockOf(s, x)) return { ok: false, reason: 'Finns inte än.' };
  const key = x.perField ? `${id}:${field}` : id;
  if (x.perField && !myFields(s).includes(field)) return { ok: false, reason: 'Välj ett av dina fält.' };
  if (s.owned.includes(key)) return { ok: false, reason: 'Det har du redan.' };
  if (s.kr < x.kr) return { ok: false, reason: 'Pengarna räcker inte.' };
  s.kr -= x.kr; s.owned.push(key); (s.bought[id] ||= []).push({ key, kr: x.kr }); s.rev++;
  return { ok: true };
}
export function undoBuy(s, id) {
  const list = s.bought[id];
  if (s.phase !== 'vinter' || !list?.length) return { ok: false, reason: 'Det finns inget att ångra.' };
  const b = list.pop();
  if (!list.length) delete s.bought[id];
  s.kr += b.kr; s.owned = s.owned.filter((k) => k !== b.key);
  // Hoses on a field that was handed back go back too.
  if (!myFields(s).includes(id) && s.owned.includes('dropp:' + id)) { s.owned = s.owned.filter((k) => k !== 'dropp:' + id); s.kr += itemOf('dropp').kr; s.bought.dropp = (s.bought.dropp || []).filter((y) => y.key !== 'dropp:' + id); if (!s.bought.dropp.length) delete s.bought.dropp; }
  s.rev++;
  return { ok: true };
}
export function seeShop(s) {
  return { kr: s.kr, tabs: Object.entries(SHOP).map(([id, t]) => ({
    id, name: t.name, items: Object.entries(t.items).filter(([, x]) => !(x.noBuoy && s.year >= 2) && !(x.drops && dropsOf(s) < x.drops)).map(([k, x]) => {
      const free = x.perField ? myFields(s).filter((f) => !s.owned.includes(`${k}:${f}`)) : null, bought = !!s.bought[k]?.length, owned = !bought && (x.perField ? !free.length : s.owned.includes(k));
      return { id: k, name: x.name, desc: x.desc, kr: x.kr, owned, bought, locked: lockOf(s, x), short: !owned && !bought && s.kr < x.kr ? x.kr - s.kr : null, perField: free, effect: x.effect };
    }) })) };
}

export function seeEnding(s) {
  const drops = dropsOf(s), last = s.years[s.years.length - 1], sum = (k) => s.years.reduce((a, y) => a + y[k], 0), m3 = sum('m3'), ton = sum('ton');
  const full = s.years.length >= 5, share = drops / (3 * Math.max(1, s.years.length));
  const tier = share >= 0.7 && (!full || last.drops >= 2) ? 'lysande' : share >= 0.4 ? 'okej' : 'dalig';
  return { tier, text: SLUT[tier].text, extra: s.flags.shared ? SLUT.delade : null, total: { ton, kr: sum('earned'), m3, kgPerM3: m3 ? Math.round(ton * 10000 / m3) / 10 : 0, drops, maxDrops: 3 * s.years.length } };
}
