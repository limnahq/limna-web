// Orders: one of three, at the start of the season and in week three. They pay a
// fixed sum on top of the ordinary price, and only if you deliver.
import { CROP, CROP_IDS, ORDER, YEAR } from '../data/balance.js';
import { BESTALLNINGAR } from '../data/texts.js';
import { rng } from './rng.js';
import { isRipe, ripeAt, SEASON_H, valueOf } from './core.js';

const WORD = { korn: ['skörd korn', 'skördar korn'], morot: ['skörd morötter', 'skördar morötter'], potatis: ['skörd potatis', 'skördar potatis'], sallad: ['skörd sallad', 'skördar sallad'], beta: ['skörd betor', 'skördar betor'] };
const textOf = Object.fromEntries(BESTALLNINGAR.map((b) => [b.id, b]));

/** How many more harvests of a crop the farm can still bring in this season. */
function room(s, crop, week) {
  const c = CROP[crop]; let n = 0;
  for (const f of s.p.fields) {
    let free = week * 168;
    if (f.crop) { free = Math.ceil((ripeAt(f) + 24) / 168) * 168; if (f.crop === crop && !isRipe(f, s.p.H)) n++; }
    if (free + (c.weeks * 7 - 1) * 24 <= SEASON_H - 24) n++;
  }
  return n;
}

export function offerOrders(s, week) {
  const r = rng(s.seed + s.year * 101 + week * 13 + 7), used = [...s.orders.active.map((o) => o.id)];
  const crops = CROP_IDS.filter((c) => YEAR[s.year].crops.includes(c) && room(s, c, week) > 0).sort(() => r() - 0.5);
  const levels = [0, 1, 2].sort(() => r() - 0.5);
  s.orders.open = crops.slice(0, 3).map((crop, i) => {
    const pool = BESTALLNINGAR.filter((b) => b.groda === crop && !used.includes(b.id)), b = pool[Math.floor(r() * pool.length)];
    let L = ORDER.levels[levels[i]];
    // Year one is asked for one harvest only, and nobody asks for more than the farm can grow.
    if (L.harvests > Math.max(1, room(s, crop, week) - 1) || s.year === 1) L = { ...L, harvests: 1, share: L.share * 0.8 };
    return { id: b.id, crop, harvests: L.harvests, pct: L.pct, due: 4, kr: Math.round(CROP[crop].kr * L.share * L.harvests / 50) * 50, got: 0, status: 'på väg', from: s.p.H };
  }).sort((a, b) => a.kr - b.kr);
}
export function takeOrder(s, id) {
  const o = s.orders.open.find((x) => x.id === id);
  if (!o) return { ok: false, reason: 'Den beställningen finns inte längre.' };
  s.orders.active.push({ ...o });
  s.orders.open = [];
  return { ok: true };
}
/** Called when a field is taken in. What was already ripe when the order came does not count. Returns { id, done, kr } if the harvest went to an order. */
export function orderHarvest(s, f) {
  const pct = valueOf(f, 0).pct, o = s.orders.active.find((x) => x.crop === f.crop && x.got < x.harvests && x.status === 'på väg' && pct >= x.pct && ripeAt(f) > x.from);
  if (!o) return null;
  o.got++;
  const done = o.got >= o.harvests;
  if (done) { o.status = 'klar'; s.kr += o.kr; s.orderKr = (s.orderKr || 0) + o.kr; }
  return { id: o.id, done, kr: done ? o.kr : 0 };
}
export function orderReport(s, emit, final) {
  if (!final) return;
  for (const o of s.orders.active) if (o.status === 'på väg') { o.status = 'missad'; emit('bestallning', { id: o.id, ok: false }); }
}
const view = (o) => {
  const b = textOf[o.id];
  return { id: o.id, sender: b.avsandare, who: o.id, text: b.begaran, crop: o.crop, need: `${o.harvests} ${WORD[o.crop][o.harvests > 1 ? 1 : 0]}, minst ${o.pct} %`, by: `vecka ${o.due}`, kr: o.kr };
};
export const seeOrders = (s) => ({ open: s.orders.open.map(view), active: s.orders.active.map((o) => ({ ...view(o), progress: `${o.got} av ${o.harvests}`, status: o.status })) });
/** The order a growing field is meant for, if any. */
export function orderFor(s, f) {
  const o = f.crop && s.orders.active.find((x) => x.crop === f.crop && x.status === 'på väg' && x.got < x.harvests && ripeAt(f) > x.from);
  return o ? { id: o.id, sender: textOf[o.id].avsandare } : null;
}
