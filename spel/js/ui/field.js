// The panel for one field: soil, crop, how wet it is, and what you can do with
// it right now (water tonight, sow, harvest).

import { PAL } from '../gfx/palette.js';
import { Px, bayer, makeCanvas, vnoise } from '../gfx/px.js';
import { el, text, attr, show, ic, setIc, setInset, planArt, komma, kr, play } from './hud.js';
import { planen } from './plan.js';

// Weeks before harvest: a sprout that gets taller.
function sprout(i) {
  const h = 4 + Math.min(3, i) * 3, p = new Px(16, 16), L = PAL.leaf;
  for (let y = 0; y < h; y++) p.set(8, 14 - y, L[2]);
  for (let k = 0; k <= Math.min(3, i); k++) { const y = 14 - h + 1 + k * 3; p.rect(9, y - 1, 3, 2, L[4]); p.rect(5, y, 3, 2, L[3]); p.set(12, y - 2, L[5]); p.set(4, y - 1, L[4]); }
  p.rect(3, 15, 11, 1, PAL.soilWet[2]);
  p.outline();
  const c = p.toCanvas();
  c.setAttribute('aria-hidden', 'true');
  return el('span.pf-ikon.pf-ikon-1', {}, c);
}
const stor = (s) => s[0].toUpperCase() + s.slice(1);
const antal = (n, ett, fler) => `${n} ${n === 1 ? ett : fler}`;

export function mount(root, game) {
  planArt();
  const see = () => game.sim.see;
  let id = null, from = null, result = null;

  const crop = ic('fro', 2), jord = el('span.fa-jord', {}, crop), name = el('h2', { id: 'fa-namn', tabindex: -1 }), soil = el('p.fa-jordart');
  const close = el('button.pf-knapp.pf-knapp-liten.fa-stang', { type: 'button', 'aria-label': 'Stäng fältet', 'data-tips': 'falt-stang', onclick: () => shut() }, ic('kryss', 1));
  const head = el('div.fa-topp', {}, jord, el('div.fa-rubrik', {}, name, soil), close);

  const order = el('button.fa-order', { type: 'button', onclick: () => game.emit('visa', 'bestallningar') }, ic('lapp', 1), el('span'));
  const weeks = el('div.fa-veckor', { role: 'img' }), grow = el('p'), sens = el('p.fa-kanslig');
  const growth = el('div.fa-del', {}, weeks, el('div.fa-text', {}, grow, sens));
  const bar = makeCanvas(120, 10), feel = el('b'), dry = el('span'), pot = el('p.fa-mal');
  bar.className = 'fa-fukt';
  bar.setAttribute('aria-hidden', 'true');
  const wet = el('div.fa-del.fa-matare', {}, el('div.fa-fuktrad', {}, feel, dry), bar, pot);

  const doses = [0, 10, 20, 30].map((mm) => el('button.pf-knapp.pf-knapp-liten.fa-dos', { type: 'button', 'data-mm': mm, 'data-tips': 'dos-' + mm, 'aria-label': mm ? `${mm} millimeter i natt` : 'Ingen vattning i natt', onclick: () => dose(mm) },
    el('span.fa-droppar', {}, Array.from({ length: mm / 10 }, () => el('i'))), el('span.pf-siffra', {}, mm ? `${mm} mm` : 'Inget')));
  const tonight = el('div.fa-del.fa-natt', { role: 'group', 'aria-label': 'Vattna i natt' }, el('h3', {}, 'I natt'), el('div.fa-doser', {}, doses));
  const reap = el('div.fa-del.fa-skord', {}, el('button.pf-knapp.pf-knapp-gron', { type: 'button', 'data-tips': 'skorda', onclick: harvest }, ic('lie', 1), el('span', {}, 'Skörda')), el('p', {}, 'Eller svep över fältet.'));
  const seeds = el('div.fa-frohylla', { role: 'group', 'aria-label': 'Välj vad du sår' }), sow = el('div.fa-del.fa-sa', {}, el('h3', {}, 'Vad ska växa här?'), seeds);
  const msg = el('p.fa-svar', { role: 'status' });
  const body = el('div.fa-kropp', {}, order, reap, growth, wet, tonight, sow);
  const panel = el('section.fa', { 'aria-labelledby': 'fa-namn', hidden: true }, head, msg, body);
  root.append(panel);

  function open(f) {
    if (!see().fields(game.state).some((x) => x.id === f)) return;
    if (panel.hidden) from = root.contains(document.activeElement) ? document.activeElement : null;
    if (id !== f) { result = null; body.scrollTop = 0; text(msg, ''); }
    id = f;
    root.dataset.falt = f;
    if (see().hud(game.state).phase === 'spel') game.hold('falt');
    game.scene.select(f);
    show(panel, true);
    refresh();
    measure();
    game.scene.focus({ field: f }, { ms: 300 });
    play(game, 'oppna');
    if (from) name.focus({ preventScroll: true });                 // came by keyboard or from the plan
  }
  function shut() {
    if (!id) return;
    id = null;
    delete root.dataset.falt;
    game.release('falt');
    show(panel, false);
    setInset(game, 'falt', null);
    if (root.dataset.plan === 'stangd') game.scene.select(null);
    play(game, 'stang');
    if (from?.isConnected) from.focus({ preventScroll: true });
    from = null;
  }

  const night = (p) => p.nights.find((n) => n.now);
  function dose(mm) {
    const n = night(see().plan(game.state));
    const r = n ? planen.satt(id, n.i, mm) : { ok: false, reason: 'Natten är redan i gång.' };
    text(msg, r.ok ? '' : r.reason);
    refresh();
  }
  function harvest() {
    result = null;
    game.harvest(id);                                              // same path as the sweep, answers with a 'skordad' event
    if (!result) { text(msg, 'Det går inte att skörda just nu.'); return; }
    seeds.querySelector('button')?.focus({ preventScroll: true });
  }
  game.on('event', (ev) => {
    if (ev.type !== 'skordad' || ev.field !== id) return;
    result = ev;
    text(msg, `${komma(ev.ton)} ton, ${kr(ev.kr)}.${ev.top ? ' Toppskörd.' : ''}`);
    refresh();
  });
  function plant(c) {
    if (c.disabled) { text(msg, `${c.name}: ${c.disabled.toLowerCase()}.`); play(game, 'fel'); return; }
    const r = game.do('sow', id, c.crop);
    if (r && r.ok === false) { text(msg, r.reason); play(game, 'fel'); return; }
    play(game, 'kop');
    text(msg, `${c.name} i jorden.`);
    refresh();
    name.focus({ preventScroll: true });
  }

  function refresh() {
    if (!id) return;
    if (!game.state) { shut(); return; }
    const f = see().fields(game.state).find((x) => x.id === id), phase = see().hud(game.state).phase;
    if (!f || (phase !== 'plan' && phase !== 'spel')) { shut(); return; }
    text(name, f.name);
    text(soil, `${stor(f.soilName)}. ${f.soilHint}`);
    setIc(crop, f.ripe ? 'lie' : f.crop || 'fro');
    attr(jord, 'data-ton', f.ripe ? 'mogen' : ['bra', 'grans', 'torr'][f.dry]);
    show(order, !!f.order);
    if (f.order) text(order.lastChild, `${f.order.sender} väntar på den här`);

    const mine = f.owned;
    show(growth, mine && !!f.crop);
    show(reap, mine && f.ripe);
    show(wet, mine);
    show(tonight, mine && !!f.crop && !f.ripe && !f.drip);
    show(sow, mine && !f.crop);
    if (!mine) { text(msg, 'Inte ditt fält än. Fråga om arrende i vinter.'); return; }

    if (f.crop) {
      const done = f.weeksTotal - f.weeksLeft, at = f.sensitive && !f.ripe ? done + Math.floor((f.sensitive.now ? 0 : f.sensitive.inDays) / 7) : -1;
      const k = [f.crop, f.weeksTotal, f.weeksLeft, at, f.ripe].join();
      if (weeks.dataset.k !== k) {
        weeks.dataset.k = k;
        weeks.replaceChildren(...Array.from({ length: f.weeksTotal }, (_, i) => el('span.fa-vecka', { 'data-lage': i < done || f.ripe ? 'klar' : i === done ? 'nu' : 'sen', 'data-kanslig': i === at }, i === f.weeksTotal - 1 ? ic(f.crop, 1) : sprout(i))));
      }
      const left = f.ripe ? 'Mogen. Skörda senast på söndag.' : `Skörd om ${antal(f.weeksLeft, 'vecka', 'veckor')}.`;
      attr(weeks, 'aria-label', `Vecka ${Math.min(done + 1, f.weeksTotal)} av ${f.weeksTotal}`);
      text(grow, `${f.cropName}. ${left}`);
      show(sens, !!f.sensitive && !f.ripe);
      if (f.sensitive) text(sens, f.sensitive.now ? `${stor(f.sensitive.name)} nu. Låt det inte bli torrt.` : f.sensitive.inDays != null ? `${stor(f.sensitive.name)} om ${antal(f.sensitive.inDays, 'dag', 'dagar')}. Då tål den ingen torka.` : stor(f.sensitive.name));
      attr(sens, 'data-nu', f.sensitive?.now);
    }
    text(feel, f.exact ? `${f.pct}% fukt` : f.feel);
    text(dry, f.exact && f.hoursToDry != null && f.crop && !f.ripe ? (f.hoursToDry <= 0 ? 'Torrt nu' : f.hoursToDry < 36 ? `Torrt om ${f.hoursToDry} timmar` : `Torrt om ${Math.round(f.hoursToDry / 24)} dygn`) : f.exact ? '' : 'Känt med handen');
    paintWet(f);
    show(pot, f.potential != null && !f.ripe);
    if (f.potential != null) text(pot, f.potential >= 100 ? 'Mår fint. Kan bli toppskörd.' : `Kan ge ${f.potential}% av full skörd.`);

    if (!tonight.hidden) {
      const p = see().plan(game.state), n = night(p), mm = n ? p.cells[id][n.i].mm : 0;
      for (const b of doses) { const on = +b.dataset.mm === mm; attr(b, 'aria-pressed', on); b.classList.toggle('nere', on); attr(b, 'aria-disabled', !n || !!n.locked); }
    }
    if (!sow.hidden) {
      const k = JSON.stringify(f.canSow);
      if (seeds.dataset.k !== k) {
        seeds.dataset.k = k;
        seeds.replaceChildren(...f.canSow.map((c) => el('button.fa-pase', { type: 'button', 'data-groda': c.crop, 'data-tips': 'fro-' + c.crop, 'aria-disabled': !!c.disabled || null, onclick: () => plant(c) },
          el('span.fa-pase-topp', {}, el('b', {}, c.name)),
          el('span.fa-pase-bild', {}, ic(c.crop, 2)),
          el('span.fa-pase-rad', {}, el('span', {}, antal(c.weeks, 'vecka', 'veckor')), el('span.fa-torst', { role: 'img', 'aria-label': ['', 'Lite törstig', 'Törstig', 'Mycket törstig'][c.thirst] || '' }, Array.from({ length: 3 }, (_, i) => el('i', { 'data-pa': i < c.thirst })))),
          el('span.fa-pase-varde.pf-siffra', {}, kr(c.kr)),
          el('span.fa-pase-not', {}, c.disabled || c.note || ''),
          el('span.fa-pase-pris', {}, `Frö ${kr(c.seedKr)}`))));
      }
    }
  }

  // Dry sand to the left, wet soil to the right. The mark is one pixel sharp with
  // a sensor and a smudge without one.
  let wetKey = '';
  function paintWet(f) {
    const key = f.exact ? 'p' + f.pct : 'k' + f.dry;
    if (key === wetKey) return;
    wetKey = key;
    const w = bar.width, h = bar.height, p = new Px(w, h), R = [PAL.path[4], PAL.soilDry[4], PAL.soilDry[3], PAL.soilDry[2], PAL.soilDry[1], PAL.soilWet[4], PAL.soilWet[3], PAL.soilWet[2], PAL.soilWet[1], PAL.water[2], PAL.water[3]];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const t = x / (w - 1) * (R.length - 1) + (vnoise(x, y, 5, 4) - 0.5) * 0.5, i = Math.max(0, Math.min(R.length - 2, Math.floor(t)));
      p.set(x, y, t - i > bayer(x, y) ? R[i + 1] : R[i]);
    }
    if (f.exact) {
      const x = Math.round(f.pct / 100 * (w - 5)) + 2;
      p.rect(x - 2, 0, 5, h, PAL.ink); p.rect(x - 1, 0, 3, h, PAL.cream[3]);
    } else {
      const x = [0.66, 0.4, 0.17][f.dry] * w;
      for (let y = 0; y < h; y++) for (let i = -13; i <= 13; i++) if (bayer(Math.round(x + i), y) < 0.95 - Math.abs(i) / 13) p.set(x + i, y, PAL.cream[3]);
    }
    const g = bar.getContext('2d');
    g.clearRect(0, 0, w, h);
    g.drawImage(p.toCanvas(), 0, 0);
  }

  function measure() {
    if (!id) return;
    const b = panel.getBoundingClientRect();
    if (!b.width) return;
    // docked left on big screens, right column on low ones, bottom sheet on phones
    setInset(game, 'falt', b.right < innerWidth * 0.6 ? (innerWidth >= 1000 ? { left: b.right } : null) : b.left > innerWidth * 0.35 ? { right: innerWidth - b.left } : { bottom: innerHeight - b.top });
  }
  new ResizeObserver(measure).observe(panel);
  addEventListener('resize', measure);
  panel.addEventListener('contextmenu', (e) => e.preventDefault());
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); shut(); } });

  game.on('tap', (hit) => { if (!game.state) return; if (hit?.type === 'falt') open(hit.id); else if (id && hit?.type === 'mark') shut(); });
  game.on('falt-oppna', ({ id: f }) => open(f));
  game.on('visa', (what) => { if (what === 'veckoplan') shut(); });
  game.on('change', refresh);
  // the week starts: step aside, the speed buttons live in this corner
  game.on('phase', (e) => { if (e?.to === 'spel') shut(); else refresh(); });

  return { refresh, open, close: shut, get field() { return id; } };
}
