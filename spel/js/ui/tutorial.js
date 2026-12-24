// The hand that points. One hint at a time, never more than eight words, and it
// waits until you have done the thing. Always skippable.

import { fieldById } from '../data/map.js';
import { el, text, show, handArt, lugn, play } from './hud.js';

const KEY = 'sista-droppen-tips';
const load = () => { try { return { sett: [], av: false, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { sett: [], av: false }; } };

export function mount(root, game) {
  const mem = load(), save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* private mode: hints come back next time */ } };
  const see = () => game.sim.see;
  const $ = (tips) => [...root.querySelectorAll(`[data-tips="${tips}"]`)].find((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden') || null;

  // ---- what is true right now ----
  // Worked out on demand: a look at the plan is a small simulation, and most of
  // the time no hint needs it.
  function look() {
    const h = see().hud(game.state), got = {};
    const lazy = {
      p: () => see().plan(game.state),
      fields: () => see().fields(game.state).filter((f) => f.owned),
      tonight: () => c.p.nights.find((n) => n.now),
      dry: () => c.fields.filter((f) => f.crop && !f.ripe).sort((a, b) => b.dry - a.dry)[0],
      empty: () => c.fields.find((f) => !f.crop && f.canSow.some((x) => !x.disabled)),
      twin: () => c.p.nights.find((n) => !n.past && n.rows.some((r) => r.jobs.length > 1)),
      // the first night when two fields want water and one of them is still without
      pair: () => {
        const want = (f, i) => { const x = c.p.cells[f.id][i]; return !x.ripe && !x.empty && (x.mm > 0 || x.tone === 'torr' || x.tone === 'grans'); };
        for (const n of c.p.nights) if (!n.past && !n.locked) { const l = c.fields.filter((f) => want(f, n.i)), f = l.find((x) => !c.p.cells[x.id][n.i].mm); if (l.length > 1 && f) return `ruta-${f.id}-${n.i}`; }
        return null;
      },
    };
    const c = {
      h, open: root.dataset.falt || null, first: h.year === 1, w: h.week, plans: h.phase === 'plan', runs: h.phase === 'spel', night: h.hour >= 21 || h.hour < 5,
      jobs: (n) => (n ? n.rows.flatMap((r) => r.jobs) : []),
      mm: (id) => (c.tonight ? c.p.cells[id]?.[c.tonight.i]?.mm || 0 : 0),
    };
    for (const k in lazy) Object.defineProperty(c, k, { get: () => (k in got ? got[k] : (got[k] = lazy[k]())) });
    return c;
  }

  // ---- the hints, in order. `when` opens one, `done` closes it for good, `hold` = seconds a "just look" hint stays ----
  // `to` gives { field } or { el }. No target yet means: wait, show nothing.
  const HINTS = [
    // year 1, week 1: one field, one giva, one night
    { id: 'torr', when: (c) => c.first && c.w === 0 && c.plans && c.dry, to: (c) => ({ field: c.dry.id }), text: (c) => `${c.dry.name} är torr. Tryck på fältet.`, done: (c) => c.open === c.dry.id || c.mm(c.dry.id) > 0 },
    { id: 'tjugo', when: (c) => c.first && c.w === 0 && c.plans && c.dry, to: (c) => ({ el: $('dos-20') || (c.tonight && $(`ruta-${c.dry.id}-${c.tonight.i}`)) }), text: () => ($('dos-20') ? 'Ge 20 mm i natt.' : 'Tryck tills det står 20.'), done: (c) => c.mm(c.dry.id) >= 20 },
    { id: 'stang', when: (c) => c.first && c.w === 0 && c.plans && c.open && covered(), to: () => ({ el: $('falt-stang') }), text: () => 'Bra. Tillbaka till planen.', done: (c) => !c.open || !covered() },
    { id: 'kor', when: (c) => c.first && c.w === 0 && c.plans && !covered(), to: () => ({ el: $('kor') }), text: () => 'Kör veckan när du är nöjd.', done: (c) => c.runs },
    { id: 'morknar', when: (c) => c.first && c.w === 0 && c.runs && c.night && !!c.h.now && c.jobs(c.tonight).length > 0, to: (c) => ({ field: c.jobs(c.tonight)[0]?.field }), text: () => 'Jorden mörknar där vattnet landar.', hold: 2.8 },
    { id: 'sjunker', when: (c) => c.first && c.w === 0 && c.runs && mem.sett.includes('morknar'), to: () => ({ el: $('damm') }), text: () => 'Och dammen sjunker lika mycket.', hold: 4 },
    { id: 'morgon', when: (c) => c.first && c.w === 0 && c.runs && !c.night && c.tonight?.i > 0, to: () => ({ el: $('planknapp') }), text: () => 'Planen går alltid att ändra.', hold: 5 },
    // week 2: something new in the ground, and sand
    { id: 'tomt', when: (c) => c.first && c.w === 1 && c.plans && c.empty, to: (c) => ({ field: c.empty.id }), text: (c) => `${c.empty.name} är tom. Tryck för att så.`, done: (c) => !c.empty || c.open === c.empty.id },
    { id: 'potatis', when: (c) => c.first && c.w === 1 && c.empty && c.open === c.empty.id, to: () => ({ el: ['fro-potatis', 'fro-morot', 'fro-korn'].map($).find((e) => e && !e.hasAttribute('aria-disabled')) }), text: (c) => (c.empty.canSow.some((x) => x.crop === 'potatis' && !x.disabled) ? 'Potatis är törstig men betalar bra.' : 'Välj en påse.'), done: (c) => !c.empty || !!c.fields.find((f) => f.id === c.open)?.crop },
    { id: 'sand', when: (c) => c.first && c.w >= 1 && c.p.nights.some((n) => !n.past && c.fields.some((f) => c.p.cells[f.id][n.i].waste)), to: (c) => { const f = c.fields.find((x) => c.p.cells[x.id].some((y) => y.waste)); return { el: f && $(`ruta-${f.id}-${c.p.cells[f.id].findIndex((y) => y.waste)}`) }; }, text: () => 'Det rinner av. Prova en mindre giva.', done: (c) => !c.fields.some((f) => c.p.cells[f.id].some((y) => y.waste)) },
    // week 3: order and coffee
    { id: 'tva', when: (c) => c.first && c.w === 2 && c.plans && (c.pair || c.twin), to: (c) => ({ el: c.pair && $(c.pair) }), text: () => 'Prova två fält samma natt.', done: (c) => !!c.twin },
    { id: 'ordning', when: (c) => c.first && c.w === 2 && c.plans && c.twin, to: (c) => ({ el: $('natt-' + c.twin.i) }), text: () => 'Ordningen spelar roll. Öppna natten.', done: () => !!$('kopp') || !!root.querySelector('.pl-natt:not([hidden]) .pl-tur + .pl-tur') },
    { id: 'kaffe', when: (c) => c.first && c.w === 2 && c.plans && !!$('kopp'), to: () => ({ el: $('kopp') }), text: () => 'En flytt på natten kostar en kopp.', hold: 6 },
    // week 4: not enough for everyone
    { id: 'racker', when: (c) => c.first && c.w === 3 && c.plans, to: () => ({ el: root.querySelector('.pl-damm') }), text: () => 'Vattnet räcker inte till alla. Välj.', hold: 7 },
    // whenever it happens first
    { id: 'skorda', when: (c) => (c.plans || c.runs) && !c.open && c.fields.some((f) => f.ripe), to: (c) => ({ field: c.fields.find((f) => f.ripe).id }), text: () => 'Moget. Svep över fältet.', done: (c) => !c.fields.some((f) => f.ripe) },
  ];
  // On phones the field panel stands in front of the plan.
  const covered = () => { const b = root.querySelector('.pl:not([hidden])'); return !!b && getComputedStyle(b).visibility === 'hidden'; };

  // ---- drawing ----
  const hands = [handArt(false), handArt(true)];
  hands.forEach((c) => { c.setAttribute('aria-hidden', 'true'); c.className = 'ti-hand'; });
  const words = el('p.ti-ord', { role: 'status' });
  const skip = el('button.ti-hoppa', { type: 'button', onclick: () => { mem.av = true; save(); active = null; show(box, false); play(game, 'klick'); } }, 'Hoppa över');
  const bubble = el('div.ti-bubbla', {}, words, skip), box = el('div.ti', { hidden: true }, ...hands, bubble);
  root.append(box);

  let active = null, since = 0, ctx = null;
  function pick() {
    if (mem.av || mem.sett.length === HINTS.length || !game.state || game.state.mode === 'dagens' || document.querySelector('dialog[open]')) { active = null; return; }
    ctx = look();
    if (active) {
      const t = (performance.now() - since) / 1000;
      if ((active.done && active.done(ctx)) || (active.hold && t > active.hold)) { mem.sett.push(active.id); save(); active = null; } else if (!active.hold && !active.when(ctx)) active = null;
    }
    if (active) return;
    for (const h of HINTS) {
      if (mem.sett.includes(h.id)) continue;
      // things the player already did by themselves need no hint
      if (h.done && h.when(ctx) && h.done(ctx) && !['skorda'].includes(h.id)) { mem.sett.push(h.id); save(); continue; }
      if (!h.when(ctx)) continue;
      const to = h.to(ctx);
      if (!to || (!to.field && !to.el)) continue;
      active = h; since = performance.now();
      if (to.field && h.id !== 'morknar') game.scene.focus({ field: to.field }, { ms: 400 });
      break;
    }
  }

  function place() {
    if (!active) { show(box, false); return; }
    const to = active.to(ctx);
    let t = null;
    if (to?.el?.getClientRects().length) t = to.el.getBoundingClientRect();
    else if (to?.field) {
      const r = fieldById[to.field].rect, c = game.scene.toScreen(r.x + r.w / 2, r.y + r.h / 2, 0);
      t = { left: c.x - 14, right: c.x + 14, top: c.y - 6, bottom: c.y + 6, map: true };
    }
    if (!t) { show(box, false); return; }
    const cx = (t.left + t.right) / 2;
    text(words, active.text(ctx));
    show(box, true);
    const bw = bubble.offsetWidth, bh = bubble.offsetHeight, hw = 28, hh = 34, m = 8;
    const above = t.top > bh + hh + 70 || t.bottom + bh + hh + m > innerHeight, bob = lugn(game) ? 0 : (Math.floor(performance.now() / 260) % 2) * 4;
    const hx = Math.round(Math.max(m, Math.min(innerWidth - hw - m, cx - hw / 2 + 3)));
    const on = !t.map && t.bottom - t.top > 40 ? 10 : -2;                   // the tip rests on a button, and hides less above it
    const hy = Math.round(above ? t.top - hh + on - bob : t.bottom - on + bob);
    show(hands[0], !above); show(hands[1], above);
    for (const h of hands) h.style.transform = `translate(${hx}px, ${hy}px)`;
    const hud = root.querySelector('.hud-tid')?.getBoundingClientRect().bottom || 0;
    let bx = cx - bw / 2, by = above ? t.top - hh - bh - 6 : t.bottom + hh + 6;
    // Inside a panel only the hand goes in. The words wait outside, or they would
    // cover the very gauge they are about.
    const card = to.el?.closest('.pl, .fa')?.getBoundingClientRect();
    if (card && card.top > hud + bh + 12) by = card.top - bh - 6;
    else if (card && card.left > bw + 2 * m) { bx = card.left - bw - 6; by = (t.top + t.bottom - bh) / 2; }
    bx = Math.round(Math.max(m, Math.min(innerWidth - bw - m, bx))); by = Math.round(Math.max(t.map || card ? hud + 6 : m, Math.min(innerHeight - bh - m, by)));
    bubble.style.transform = `translate(${bx}px, ${by}px)`;
  }
  setInterval(() => { if (!document.hidden) pick(); }, 250);
  (function frame() { requestAnimationFrame(frame); if (!document.hidden && (active || !box.hidden)) place(); })();

  return {
    refresh() {},
    /** For the menu: show the hints again. */
    restart() { mem.sett = []; mem.av = false; save(); },
    get active() { return active?.id || null; },
  };
}
