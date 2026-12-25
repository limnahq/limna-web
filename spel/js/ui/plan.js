// The week plan: rows are fields, columns are nights, a cell is 0/10/20/30 mm.
// Everything shown comes from see.plan(state); this file only draws it and sends
// commands back through game.do().

import { fieldById } from '../data/map.js';
import { PAL } from '../gfx/palette.js';
import { Px, bayer, makeCanvas, noise2 } from '../gfx/px.js';
import { el, text, attr, show, ic, setIc, setInset, planArt, drawWeekPond, komma, givor, klocka, lugn, play, DAGAR } from './hud.js';

const NEXT = { 0: 10, 10: 20, 20: 30, 30: 0 };
const TONE = { torr: 'torrt', grans: 'börjar bli torrt', bra: 'lagom', blot: 'blött' };
const SKY = { sol: 'sol', moln: 'moln', regn: 'regn', aska: 'åska' };
// Swedish field names are compounds. Tell the browser where they may break.
export const mjuk = (s) => s.replace(/(backen|jorden|skiftet|lyckan|vång|marken|åkern|gärdet)$/i, '\u00AD$1');
const hours = (h) => `${komma(h)} ${h === 1 ? 'timme' : 'timmar'}`;
const T0 = 20, T1 = 30;                                             // the timeline runs 20 to 06
const pos = (h) => (Math.max(T0, Math.min(T1, h)) - T0) / (T1 - T0) * 100;

/** Lets the field panel set tonight's giva through the plan, so Ångra covers it too. */
export const planen = { satt: () => ({ ok: false }) };

export function mount(root, game) {
  planArt();
  const see = () => game.sim.see, wide = matchMedia('(min-width: 1000px) and (min-height: 700px)');

  // ---- state of the panel (never saved) ----
  let mode = 'stangd';                 // stangd | hopfalld | oppen
  let view = 'rutnat';                 // rutnat | natt (small screens show one at a time)
  let night = null, row = null;        // chosen night and field
  let cur = { r: 1, c: 1 };            // roving focus: row 0 = nights, 1.. = fields, last = foot. col 0 = names
  let undo = [], busy = false, p = null, fields = [], warnAt = 0, warnKey = '', beat = 0, drag = null, touched = null;

  // ---- skeleton ----
  const title = el('h2.pl-titel', { id: 'pl-titel' }), note = el('p.pl-not'), warnIc = ic('varning', 1), warnN = el('span.pl-varn-n.pf-siffra');
  const head = el('button.pl-rubrik', { type: 'button', onclick: onHead }, warnIc, el('span.pl-rubrik-text', {}, title, note), warnN);
  const fold = el('button.pf-knapp.pf-knapp-liten.pl-fall', { type: 'button', onclick: () => (mode === 'hopfalld' ? open() : fold_()) }, ic('ner', 1));
  const cups = el('span.pl-kaffe', { role: 'img' });
  const runSmall = el('button.pf-knapp.pf-knapp-gron.pl-kor-liten', { type: 'button', onclick: run }, el('span', {}, 'Kör veckan'));
  const topp = el('div.pl-topp', {}, fold, head, cups, runSmall);

  const headRow = el('div.pl-rad.pl-huvud', { role: 'row' }), body = el('div.pl-falt', { role: 'rowgroup' }), footRow = el('div.pl-rad.pl-fot', { role: 'row' });
  const pondCanvas = makeCanvas(2, 2);
  pondCanvas.className = 'pl-damm';
  pondCanvas.setAttribute('aria-hidden', 'true');
  const grid = el('div.pl-nat', { role: 'grid', 'aria-label': 'Veckoplan. Fält i rader, nätter i kolumner. Tryck 0 till 3 för givan.', onkeydown: onKey }, headRow, body, footRow);
  const detail = el('section.pl-natt', { 'aria-labelledby': 'pl-natt-titel', hidden: true });

  const suggest = el('button.pf-knapp.pf-knapp-liten', { type: 'button', onclick: doSuggest }, el('span', {}, 'Föreslå'));
  const undoB = el('button.pf-knapp.pf-knapp-liten', { type: 'button', onclick: doUndo }, el('span', {}, 'Ångra'));
  const clear = el('button.pf-knapp.pf-knapp-liten', { type: 'button', onclick: doClear }, el('span', {}, 'Rensa'));
  const runBig = el('button.pf-knapp.pf-knapp-gron.pl-kor', { type: 'button', 'data-tips': 'kor', onclick: run }, el('span', {}, 'Kör veckan'));
  const acts = el('div.pl-knappar', {}, suggest, undoB, clear, runBig);

  const live = el('div.pf-dold', { role: 'status', 'aria-live': 'polite' });
  const panel = el('section.pl', { 'aria-labelledby': 'pl-titel', hidden: true }, topp, grid, detail, acts, live);
  root.append(panel);
  panel.addEventListener('contextmenu', (e) => e.preventDefault());    // a long press does nothing

  const say = (s) => { live.textContent = ''; requestAnimationFrame(() => { live.textContent = s; }); };

  // ---- opening and closing ----
  const plays = () => see().hud(game.state).phase === 'spel';
  function setMode(m) {
    mode = m;
    root.dataset.plan = m;
    show(panel, m !== 'stangd');
    attr(panel, 'data-lage', m);
    if (m === 'stangd') { setInset(game, 'plan', null); game.scene.setPlanRoute(null); game.release('planen'); if (!root.dataset.falt) game.scene.select(null); }
    refresh();
    measure();
  }
  function open() {
    if (!game.state) return;
    if (plays()) game.hold('planen');
    if (mode === 'stangd') { view = 'rutnat'; row = null; const h = see().plan(game.state).nights; night = Math.max(0, h.findIndex((n) => n.now)); cur = { r: 1, c: night + 1 }; }
    const fresh = mode === 'stangd' && !plays();
    setMode('oppen');
    if (fresh) lookAt(p.nights[night], true);
  }
  // Bring a night's round into what is left of the map.
  function lookAt(n, orDry) {
    let ids = n.rows.flatMap((r) => r.jobs.map((j) => j.field));
    if (!ids.length && orDry) ids = fields.filter((f) => f.crop && !f.ripe).sort((a, b) => b.dry - a.dry).slice(0, 1).map((f) => f.id);
    if (ids.length === 1) { game.scene.focus({ field: ids[0] }, { ms: 400 }); return; }
    if (!ids.length) return;
    const at = ids.map((id) => fieldById[id].rect), mid = (k, l) => at.reduce((s, r) => s + r[k] + r[l] / 2, 0) / at.length;
    game.scene.focus({ x: mid('x', 'w'), y: mid('y', 'h') }, { ms: 400 });
  }
  function close() { if (mode !== 'stangd') setMode('stangd'); }
  function fold_() {
    play(game, 'stang');
    if (plays()) { close(); return; }
    setMode('hopfalld');
  }
  function run() {
    play(game, 'traktor-start');
    if (!plays()) game.do('startWeek');
    undo = [];
    close();
  }

  // ---- commands ----
  // Undo works by comparing two snapshots and replaying the difference, so it
  // covers cells, order, machine choice, Rensa and Föreslå in the same way.
  const snap = (q = p) => q.nights.map((n) => Object.fromEntries(n.rows.map((r) => [r.machine, r.jobs.map((j) => [j.field, j.mm])])));
  function remember() { undo.push(snap()); if (undo.length > 60) undo.shift(); }
  function doUndo() {
    const to = undo.pop();
    if (!to) return;
    play(game, 'angra');
    busy = true;
    to.forEach((want, i) => {
      if (p.nights[i].past || p.nights[i].locked) return;
      const is = {}, should = {};
      for (const r of p.nights[i].rows) for (const j of r.jobs) is[j.field] = [j.mm, r.machine];
      for (const [m, jobs] of Object.entries(want)) for (const [f, mm] of jobs) should[f] = [mm, m];
      for (const f in is) if (!should[f]) game.do('setCell', f, i, 0);
      for (const f in should) if (!is[f] || is[f][0] !== should[f][0] || is[f][1] !== should[f][1]) game.do('setCell', f, i, ...should[f]);
      for (const [m, jobs] of Object.entries(want)) if (jobs.length > 1) game.do('setOrder', i, m, jobs.map((j) => j[0]));
    });
    busy = false;
    refresh();
    say('Ångrat.');
  }
  function doSuggest() {
    remember();
    play(game, 'papper');
    panel.classList.add('pl-svep');                                 // drops land night by night
    game.do('applyPlan', see().suggest(game.state));
    setTimeout(() => panel.classList.remove('pl-svep'), 900);
    say('Ett förslag ligger i planen. Ändra det som känns fel.');
  }
  function doClear() { remember(); play(game, 'ruta-0'); game.do('clearPlan'); say('Planen är tom.'); }

  function setCell(f, i, mm, machine) {
    const c = p.cells[f.id][i], n = p.nights[i];
    chooseRow(f.id);
    night = i;
    if (n.past) return refuse(f, i, 'Den natten har varit.');
    if (n.locked) return refuse(f, i, 'Midsommar. Då vattnar ingen.');
    if (!f.crop) { game.emit('falt-oppna', { id: f.id }); return false; }
    if (c.mm === mm && !machine) { refresh(); return true; }
    remember();
    touched = { id: f.id, i };
    const r = game.do('setCell', f.id, i, mm, machine);
    touched = null;
    if (r && r.ok === false) { undo.pop(); return refuse(f, i, r.reason || 'Det går inte den natten.'); }
    play(game, 'ruta-' + mm);
    const now = (mode === 'stangd' ? see().plan(game.state) : p).cells[f.id][i];
    say(mm ? `${mm} millimeter${now.order > 1 ? `, nummer ${now.order}` : ''}.${now.waste ? ' En del rinner av.' : ''}` : 'Ingen vattning.');
    return true;
  }
  let refused = 0, whyNot = '';
  function refuse(f, i, why) {
    whyNot = why;
    play(game, 'fel');
    if (mode === 'stangd') return false;
    refresh();
    text(title, why); show(note, false);
    panel.classList.add('pl-nej');
    const c = cells.get(f.id)?.[i];
    if (c && !lugn(game)) c.box.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }], { duration: 160, easing: 'steps(4)' });
    say(why);
    clearTimeout(refused);
    refused = setTimeout(() => { panel.classList.remove('pl-nej'); refresh(); }, 2600);
    return false;
  }
  planen.satt = (id, i, mm) => {
    if (mode === 'stangd') { p = see().plan(game.state); fields = see().fields(game.state).filter((f) => f.owned); }
    const ok = setCell(byId(id), i, mm);
    return { ok, reason: ok ? null : whyNot };
  };
  function chooseRow(id, look = true) {
    if (row === id) return;
    row = id;
    game.scene.select(id);
    if (look && id) game.scene.focus({ field: id }, { ms: 300 });
  }

  // ---- the grid: built when the set of fields changes, patched otherwise ----
  let builtFor = '';
  const heads = [], feet = [], rows = new Map(), cells = new Map();
  function build() {
    const key = fields.map((f) => f.id).join() + '|' + p.machines.length;
    if (key === builtFor) return;
    builtFor = key;
    heads.length = feet.length = 0; rows.clear(); cells.clear();
    const corner = el('button.pl-horn', { type: 'button', tabindex: -1, 'aria-label': 'Läs Byahornet igen', title: 'Byahornet', onclick: () => game.emit('visa', 'tidning') }, ic('tidning', 2));
    headRow.replaceChildren(el('div', { role: 'columnheader' }, corner), ...p.nights.map((n, i) => {
      const d = el('span.pl-dag'), sky = ic(n.sky, 0, 'pl-sky'), wind = ic('vind', 1, 'pl-vind'), rain = el('span.pl-regn.pf-siffra');
      const b = el('button.pl-dagknapp', { type: 'button', tabindex: -1, 'data-tips': 'natt-' + i, onclick: () => pickNight(i, true) }, d, el('span.pl-vader', {}, sky, wind), rain);
      heads.push({ b, d, sky, wind, rain });
      return el('div', { role: 'columnheader' }, b);
    }));
    attr(panel, 'data-manga', fields.length > 5);
    body.replaceChildren(...fields.map((f) => {
      const crop = ic(f.crop || 'fro'), nm = el('span.pl-namn', { lang: 'sv' }), sub = el('span.pl-groda');
      const b = el('button.pl-faltknapp', { type: 'button', tabindex: -1, onclick: () => { chooseRow(f.id); game.emit('falt-oppna', { id: f.id }); } }, el('span.pl-jord', {}, crop), el('span.pl-namnbox', {}, nm, sub));
      const list = p.nights.map((_, i) => {
        const earth = el('span.pl-mark'), order = el('span.pl-ordning.pf-siffra'), mm = el('span.pl-mm.pf-siffra'), pct = el('span.pl-pct.pf-siffra');
        const box = el('button.pl-ruta', { type: 'button', tabindex: -1, 'data-tips': `ruta-${f.id}-${i}`, onclick: () => { cur = { r: fields.findIndex((x) => x.id === f.id) + 1, c: i + 1 }; setCell(byId(f.id), i, NEXT[p.cells[f.id][i].mm]); } },
          earth, el('i'), el('i'), el('i'), el('span.pl-rinner'), order, pct, mm);
        return { box, earth, order, mm, pct, tone: null };
      });
      cells.set(f.id, list);
      const r = el('div.pl-rad', { role: 'row' }, el('div', { role: 'rowheader' }, b), ...list.map((c) => el('div', { role: 'gridcell' }, c.box)));
      rows.set(f.id, { r, b, crop, nm, sub, jord: b.firstChild });
      return r;
    }));
    footRow.replaceChildren(el('div.pl-fothorn', { role: 'rowheader' }, el('span', {}, 'Timmar'), el('span', {}, 'Damm')), ...p.nights.map((_, i) => {
      const bars = el('span.pl-staplar'), info = el('span.pl-info'), lvl = el('span.pl-niva.pf-siffra');
      const b = el('button.pl-fotknapp', { type: 'button', tabindex: -1, onclick: () => pickNight(i, true, true) }, bars, info, lvl);
      feet.push({ b, bars, info, lvl, key: '' });
      return el('div', { role: 'gridcell' }, b);
    }), pondCanvas);
  }
  const byId = (id) => fields.find((f) => f.id === id);
  const jobAt = (id, i) => { for (const r of p.nights[i].rows) { const j = r.jobs.find((x) => x.field === id); if (j) return { ...j, machine: r.machine }; } return null; };
  const kind = (m) => p.machines.find((x) => x.id === m)?.kind || 'dropp';

  function refresh() {
    if (busy) return;
    if (!game.state) { if (mode !== 'stangd') close(); return; }
    if (mode === 'stangd') return;
    const h = see().hud(game.state);
    if (h.phase !== 'plan' && h.phase !== 'spel') { close(); return; }
    p = see().plan(game.state);
    fields = see().fields(game.state).filter((f) => f.owned);
    build();
    paintHead(h);
    paintGrid();
    paintFoot(h);
    paintNight();
    rove();
    // one dashed route at a time: the machine that takes the chosen field, else the busiest
    const lanes = p.nights[night]?.rows.filter((r) => r.jobs.length && kind(r.machine) !== 'dropp') || [];
    const way = lanes.find((r) => r.jobs.some((j) => j.field === row)) || lanes.sort((a, b) => b.jobs.length - a.jobs.length)[0];
    game.scene.setPlanRoute(way ? way.jobs.map((j, k) => ({ field: j.field, n: k + 1 })) : null, way?.machine);
  }

  function paintHead(h) {
    const running = h.phase === 'spel', watered = p.nights.filter((n) => !n.rest).length, w = warnings(), over = p.coffee.used > p.coffee.max;
    const k = w.map((x) => x.id).join();
    if (k !== warnKey) {
      const old = warnKey.split(','), fresh = w.find((x) => !old.includes(x.id));
      warnAt = fresh ? w.indexOf(fresh) : 0;
      if (fresh && mode === 'oppen') say(whole(fresh));
      warnKey = k;
    }
    const now = w[warnAt];
    attr(panel, 'data-varnar', !!now);
    show(warnIc, !!now);
    show(warnN, w.length > 1 && mode === 'oppen');
    text(warnN, `${warnAt + 1}/${w.length}`);
    if (!panel.classList.contains('pl-nej')) {
      if (now && mode === 'oppen') { text(title, whole(now)); show(note, false); } else {
        text(title, mode === 'hopfalld' ? 'Veckoplanen' : `Veckan i ${h.month}`);
        show(note, true);
        text(note, mode === 'hopfalld' ? (watered ? `${watered} ${watered === 1 ? 'natt' : 'nätter'} med vatten` : 'Ingen natt än') : !watered ? 'Tryck på en ruta. En droppe är 10 mm.' : `${watered} ${watered === 1 ? 'natt' : 'nätter'} med vatten, ${7 - watered} vilar`);
      }
    }
    const left = Math.max(0, p.coffee.max - p.coffee.used), ck = `${left}/${p.coffee.max}/${p.coffee.used}`;
    if (cups.dataset.k !== ck) {
      cups.dataset.k = ck;
      cups.replaceChildren(...Array.from({ length: p.coffee.max }, (_, i) => ic(i < left ? 'kaffe' : 'kaffe-tom', 1)));
      attr(cups, 'data-over', over);
      attr(cups, 'aria-label', `Kaffe: planen tar ${p.coffee.used} av ${p.coffee.max} koppar`);
      attr(cups, 'title', `${p.coffee.used} av ${p.coffee.max} koppar kaffe`);
    }
    setIc(fold.firstChild, mode === 'hopfalld' ? 'upp' : running ? 'kryss' : 'ner');
    attr(fold, 'aria-label', mode === 'hopfalld' ? 'Visa planen' : running ? 'Stäng planen' : 'Fäll ihop planen');
    attr(fold, 'aria-expanded', running ? null : String(mode === 'oppen'));
    text(runBig.firstChild, running ? 'Fortsätt' : 'Kör veckan');
    show(suggest, p.canSuggest);
    attr(undoB, 'aria-disabled', !undo.length);
    attr(clear, 'aria-disabled', !p.nights.some((n) => !n.past && !n.rest));
  }
  // On a small screen an open night only talks about itself.
  const alone = () => view === 'natt' && !wide.matches;
  const warnings = () => (alone() ? p.warnings.filter((x) => x.night == null || x.night === night) : p.warnings);
  const whole = (w) => (w.night != null && !alone() ? `${DAGAR[w.night]}. ` : '') + w.text;
  function onHead() {
    if (mode === 'hopfalld') { open(); return; }
    const w = warnings();
    if (!w.length) return;
    if (night === w[warnAt].night || w[warnAt].night == null) warnAt = (warnAt + 1) % w.length;
    if (w[warnAt].night != null) night = w[warnAt].night;
    if (w[warnAt].field) chooseRow(w[warnAt].field);
    refresh();
  }

  function paintGrid() {
    p.nights.forEach((n, i) => {
      const { b, d, sky, wind, rain } = heads[i];
      text(d, n.label[0].toUpperCase() + n.label.slice(1));
      setIc(sky, n.sky, n.past ? 1 : n.sure);
      show(wind, n.windy);
      text(rain, n.locked ? 'Fest' : `${n.rainP}%`);
      attr(b, 'data-oviss', !n.past && n.sure < 0.75 ? (n.sure < 0.45 ? 2 : 1) : null);
      attr(b, 'data-torrt', n.rainP < 15);
      const on = night === i;
      for (const x of [b, feet[i].b]) { attr(x, 'data-vald', on); attr(x, 'data-inatt', n.now); attr(x, 'data-forbi', n.past); }
      attr(b, 'aria-expanded', String(on && !detail.hidden));
      attr(b, 'aria-label', `${DAGAR[i]} natt${n.now ? ', nu i natt' : ''}${n.past ? ', har varit' : ''}. ${SKY[n.sky] || n.sky}, ${n.temp} grader, regnrisk ${n.rainP} procent, vind ${Math.round(n.wind)} meter per sekund${n.windy ? ', blåsigt' : ''}${n.sure < 0.5 ? '. Osäker prognos' : ''}${n.locked ? '. Midsommar, ingen vattning' : ''}. Visa natten.`);
    });
    for (const f of fields) {
      const { r, b, crop, nm, sub, jord } = rows.get(f.id);
      text(nm, mjuk(f.name));
      setIc(crop, f.ripe ? 'lie' : f.crop || 'fro');
      text(sub, f.ripe ? 'Mogen' : f.crop ? f.cropName : 'Så här');
      attr(r, 'data-vald', row === f.id);
      attr(r, 'data-tomt', !f.crop);
      attr(jord, 'data-ton', ['bra', 'grans', 'torr'][f.dry] || 'bra');
      attr(b, 'aria-label', `${f.name}. ${f.crop ? `${f.cropName}${f.ripe ? ', mogen' : ''}` : 'Tomt'}. ${f.exact ? `${f.pct} procent fukt` : f.feel}. Visa fältet.`);
      let wasSens = false;
      p.cells[f.id].forEach((c, i) => {
        const e = cells.get(f.id)[i], n = p.nights[i], several = n.rows.some((x) => x.jobs.length > 1) || p.machines.length > 1, x = e.box;
        const tone = c.ripe ? 'mogen' : c.tone;
        if (e.tone !== tone) recolour(e, tone, f.id, i);
        const had = +(x.dataset.n || 0), has = c.mm / 10;
        attr(x, 'data-n', has);
        if (touched && touched.id === f.id && touched.i === i && has > had && !lugn(game)) splash(x);
        attr(x, 'data-vald', night === i);
        attr(x, 'data-forbi', n.past);
        attr(x, 'data-last', !!n.locked);
        attr(x, 'data-tomt', c.empty);
        attr(x, 'data-kanslig', c.sensitive ? (wasSens ? 'mitt' : 'start') : null);
        attr(x, 'data-spill', c.waste);
        attr(x, 'data-maskin', c.mm ? kind(c.machine) : null);
        wasSens = c.sensitive;
        show(e.order, c.mm > 0 && several && c.order != null);
        text(e.order, c.order ?? '');
        text(e.mm, c.mm || '');
        text(e.pct, c.pct != null ? `${c.pct}%` : '');
        const late = c.mm && jobAt(f.id, i)?.late;
        attr(x, 'data-sen', !!late);
        attr(x, 'aria-disabled', n.past || !!n.locked);
        attr(x, 'aria-label', [f.name, `${DAGAR[i].toLowerCase()} natt`, c.mm ? `${c.mm} millimeter` : 'ingen vattning', c.mm && several && c.order ? `nummer ${c.order}` : '', c.empty ? 'tomt fält' : c.ripe ? 'mogen' : `morgonen efter ${TONE[c.tone]}${c.pct != null ? `, ${c.pct} procent` : ''}`, c.sensitive ? 'känslig period' : '', c.waste ? 'en del rinner av' : '', late ? 'blir inte klar i tid' : '', n.past ? 'har varit' : ''].filter(Boolean).join(', '));
      });
    }
  }
  // New soil colour spreads out from the drop, and rolls on to the nights after:
  // that is what a giva does, so the plan shows it.
  function recolour(e, tone, id, i) {
    const first = e.tone == null, old = e.tone;
    e.tone = tone;
    if (first || lugn(game) || mode !== 'oppen') { attr(e.box, 'data-ton', tone); attr(e.earth, 'data-ton', tone); return; }
    attr(e.box, 'data-ton', old);
    attr(e.earth, 'data-ton', tone);
    const delay = touched && touched.id === id ? Math.max(0, i - touched.i) * 55 : i * 40;
    const a = e.earth.animate([{ clipPath: 'circle(0% at 50% 55%)' }, { clipPath: 'circle(78% at 50% 55%)' }], { duration: 240, delay, easing: 'steps(5)', fill: 'backwards' });
    a.onfinish = () => attr(e.box, 'data-ton', e.tone);
  }
  function splash(box) {
    const s = el('span.pl-plask');
    box.append(s);
    s.animate([{ backgroundPositionX: '0px' }, { backgroundPositionX: '-120px' }], { duration: 270, delay: 90, easing: 'steps(3)', fill: 'backwards' }).onfinish = () => s.remove();
  }

  function paintFoot(h) {
    let short = false;
    p.nights.forEach((n, i) => {
      const { b, bars, info, lvl } = feet[i], used = Math.max(0, ...n.rows.map((r) => r.hours)), cupsN = n.rows.reduce((s, r) => s + r.jobs.filter((j) => j.coffee).length, 0), over = n.rows.some((r) => r.over);
      const k = JSON.stringify([n.rows, n.rest, n.fillGivor, n.locked]);
      if (k !== feet[i].key) {
        feet[i].key = k;
        bars.replaceChildren(...n.rows.map((r) => {
          const segs = [];
          for (const j of r.jobs) {
            const at = (x) => Math.max(0, Math.min(100, (x - 21) / 8 * 100));
            if (j.moveH > 0) segs.push(el('i.flytt', { style: `left:${at(j.start - j.moveH)}%;width:${at(j.start) - at(j.start - j.moveH)}%` }));
            segs.push(el('i.vatten', { 'data-sen': j.late, style: `left:${at(j.start)}%;width:${at(j.end) - at(j.start)}%` }));
          }
          return el('span.pl-stapel', { 'data-over': r.over, 'data-maskin': kind(r.machine) }, segs);
        }));
        info.replaceChildren(...(n.locked ? [el('span', {}, 'Fest')] : n.rest ? [el('span.pl-vila', {}, 'Vila'), ...(n.fillGivor > 0 ? [el('span.pl-plus.pf-siffra', {}, '+' + komma(n.fillGivor))] : [])]
          : [el('span.pf-siffra.pl-tim', { 'data-over': over }, `${Math.round(used)}${cupsN > 1 ? '' : 'h'}`), ...Array.from({ length: cupsN }, () => ic('kaffe', 1))]));
        attr(info, 'data-koppar', cupsN);
        attr(b, 'data-vila', n.rest || n.locked);
      }
      const a = n.pondAfter, first = a.short && !short;
      short ||= a.short;
      text(lvl, givor(a));
      // a known level is a sharp line: keep the number clear of it
      const up = a.givor != null ? Math.round(a.level01 * (pondCanvas.clientHeight - 8)) + 4 : 0;
      lvl.style.paddingBottom = a.givor == null ? '' : `${up > 22 ? up - 18 : up + 3}px`;
      attr(b, 'data-kort', a.short ? (first ? 'forst' : 'ja') : null);
      attr(b, 'aria-label', `${DAGAR[i]} natt: ${n.locked ? 'midsommar' : n.rest ? `vilonatt${n.fillGivor > 0 ? `, dammen fylls med ${komma(n.fillGivor)}` : ''}` : `${hours(used)} av 8${cupsN ? `, ${cupsN} ${cupsN === 1 ? 'kopp' : 'koppar'} kaffe` : ''}${over ? ', hinner inte klart' : ''}`}. Dammen efteråt ${a.givor != null ? komma(a.givor) : `${a.lo} till ${a.hi}`} givor${a.short ? ', räcker inte' : ''}. Visa natten.`);
    });
    paintPond(h.pond.cap);
  }
  let cap = 14;
  function paintPond(c = cap) {
    cap = c;
    const w = pondCanvas.clientWidth, hgt = pondCanvas.clientHeight;
    if (w && hgt) drawWeekPond(pondCanvas, p.nights, cap, Math.round(w / 2), Math.round(hgt / 2), p.nights[0].pondAfter.givor != null || lugn(game) ? 0 : beat % 4);
  }
  setInterval(() => { if (mode === 'oppen' && p && !document.hidden && p.nights[0].pondAfter.givor == null && !lugn(game)) { beat++; paintPond(); } }, 700);

  // ---- one night ----
  function pickNight(i, toggle, fromFoot) {
    play(game, 'klick');
    const same = night === i && view === 'natt';
    night = i;
    cur = { r: cur.r, c: i + 1 };
    view = toggle && same && !wide.matches ? 'rutnat' : 'natt';
    refresh();
    measure();
    lookAt(p.nights[i]);
    if (fromFoot && !wide.matches) detail.querySelector('h3')?.focus();
  }
  function backToGrid() { view = 'rutnat'; refresh(); measure(); heads[night]?.b.focus(); }

  const nt = {};                                                    // nodes of the detail, built once
  function buildNight() {
    nt.h = el('h3', { id: 'pl-natt-titel', tabindex: -1 });
    nt.sub = el('p.pl-natt-vader');
    nt.back = el('button.pf-knapp.pf-knapp-liten.pl-tillbaka', { type: 'button', onclick: backToGrid }, el('span', {}, 'Alla nätter'));
    nt.sky = makeCanvas(2, 2);
    nt.sky.className = 'pl-himmel';
    nt.lanes = el('div.pl-spar');
    nt.time = el('div.pl-tid', { 'aria-hidden': 'true' }, nt.sky, nt.lanes, el('div.pl-klockor.pf-siffra', {}, [20, 22, 0, 2, 4, 6].map((t) => el('span', {}, String(t).padStart(2, '0')))));
    nt.warn = el('p.pl-natt-varn', {}, ic('varning', 1), el('span'));
    nt.lists = el('div.pl-turer');
    nt.rest = el('p.pl-natt-vila');
    nt.add = el('div.pl-till');
    detail.append(el('div.pl-natt-topp', {}, el('div', {}, nt.h, nt.sub), nt.back), nt.time, nt.warn, nt.rest, nt.lists, nt.add);
  }
  buildNight();

  const items = new Map();                                          // field id -> li, kept so a drag survives repaint
  function item(id) {
    if (items.has(id)) return items.get(id);
    const legText = el('span'), leg = el('div.pl-etapp', {}, ic('traktor', 1), legText), num = el('span.pf-siffra'), nm = el('b'), when = el('span.pf-siffra.pl-nar'), dose = el('span.pl-dos.pf-siffra');
    const grip = el('span.pl-grepp', { 'aria-hidden': 'true' }, num, el('span.pl-rafflor'));
    const swap = el('button.pf-knapp.pf-knapp-liten.pl-byt', { type: 'button' }, ic('kanon', 1));
    const up = el('button.pf-knapp.pf-knapp-liten', { type: 'button', title: 'Tidigare' }, ic('upp', 1)), down = el('button.pf-knapp.pf-knapp-liten', { type: 'button', title: 'Senare' }, ic('ner', 1));
    const li = el('li.pl-tur', { 'data-falt': id }, leg, el('div.pl-tur-rad', {}, grip, el('div.pl-tur-text', {}, nm, el('span.pl-tur-under', {}, when, dose)), swap, up, down));
    const it = { li, leg, legText, num, nm, when, dose, grip, swap, up, down, id };
    up.onclick = () => move(id, -1);
    down.onclick = () => move(id, 1);
    swap.onclick = () => { const j = jobAt(id, night), ms = p.machines, to = ms[(ms.findIndex((m) => m.id === j.machine) + 1) % ms.length]; if (setCell(byId(id), night, j.mm, to.id)) { say(`${byId(id).name} tar ${to.name.toLowerCase()}.`); items.get(id)?.swap.focus(); } };
    grip.addEventListener('pointerdown', (e) => startDrag(e, it));
    items.set(id, it);
    return it;
  }
  const listFor = (id) => p.nights[night].rows.find((r) => r.jobs.some((j) => j.field === id));
  function reorder(id, to, quiet) {
    const r = listFor(id), ids = r.jobs.map((j) => j.field), from = ids.indexOf(id);
    if (to < 0 || to >= ids.length || to === from) return false;
    ids.splice(to, 0, ids.splice(from, 1)[0]);
    const before = new Map(ids.map((x) => [x, items.get(x).li.getBoundingClientRect().top]));
    if (!quiet) remember();
    game.do('setOrder', night, r.machine, ids);
    if (!lugn(game)) for (const [x, y] of before) {
      const li = items.get(x).li, d = y - li.getBoundingClientRect().top;
      if (d && drag?.it.id !== x) li.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 140, easing: 'steps(5)' });
    }
    play(game, 'tra');
    return true;
  }
  function move(id, by) {
    const r = listFor(id), at = r.jobs.findIndex((j) => j.field === id), btn = by < 0 ? 'up' : 'down';
    if (!reorder(id, at + by)) return;
    items.get(id)[btn].focus();
    const j = jobAt(id, night);
    say(`${byId(id).name} är nummer ${at + by + 1}. Klart ${klocka(j.end)}.`);
  }
  // The handle drags. The held row never leaves the DOM (that would drop the
  // finger), the others are moved around it.
  function startDrag(e, it) {
    if (e.button || listFor(it.id).jobs.length < 2 || p.nights[night].past) return;
    e.preventDefault();
    remember();
    drag = { it, y: e.clientY, top: detail.scrollTop, at: e.clientY, moved: false };
    it.li.classList.add('dras');
    const step = () => {
      const by = () => drag.at - drag.y + detail.scrollTop - drag.top, put = () => { it.li.style.transform = `translateY(${Math.round(by() / 2) * 2}px)`; };
      put();
      const r = listFor(it.id), at = r.jobs.findIndex((j) => j.field === it.id), me = it.li.getBoundingClientRect(), mid = me.top + me.height / 2;
      for (const d of [-1, 1]) {
        const other = r.jobs[at + d];
        if (!other) continue;
        const o = items.get(other.field).li.getBoundingClientRect();
        if (d < 0 ? mid < o.top + o.height / 2 : mid > o.top + o.height / 2) {
          const was = it.li.offsetTop;
          reorder(it.id, at + d, true);
          drag.moved = true;
          drag.y += it.li.offsetTop - was;
          put();
          break;
        }
      }
    };
    const mv = (ev) => { drag.at = ev.clientY; step(); ev.preventDefault(); };
    // a long list scrolls along when the finger nears its edge
    const roll = setInterval(() => {
      const b = detail.getBoundingClientRect(), was = detail.scrollTop;
      if (drag.at < b.top + 36) detail.scrollTop -= 6; else if (drag.at > b.bottom - 36) detail.scrollTop += 6;
      if (detail.scrollTop !== was) step();
    }, 30);
    const end = () => {
      clearInterval(roll);
      removeEventListener('pointermove', mv); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
      it.li.classList.remove('dras');
      it.li.style.transform = '';
      const done = drag.moved;
      drag = null;
      if (done) say(`${byId(it.id).name} är nummer ${listFor(it.id).jobs.findIndex((j) => j.field === it.id) + 1}.`); else undo.pop();
      refresh();
    };
    addEventListener('pointermove', mv, { passive: false }); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  }

  function paintNight() {
    const both = wide.matches, on = mode === 'oppen' && night != null && (both || view === 'natt');
    show(detail, on);
    attr(panel, 'data-vy', on && !both ? 'natt' : 'rutnat');
    show(body, both || !on);
    show(footRow, both || !on);
    show(nt.back, !both);
    if (!on) return;
    const n = p.nights[night], two = p.machines.length > 1, lanes = n.rows.filter((r) => r.jobs.length || p.machines.some((m) => m.id === r.machine));
    text(nt.h, `${DAGAR[night]} natt`);
    text(nt.sub, `${n.temp} grader. ${n.windy ? `Blåser ${Math.round(n.wind)} m/s. ` : ''}Regn ${n.rainP}%${n.rainMm[1] > 0 ? `, ${n.rainMm[0]} till ${n.rainMm[1]} mm` : ''}.`);
    nt.lanes.replaceChildren(...lanes.map((r) => {
      const lane = el('div.pl-fil', { 'data-maskin': kind(r.machine) }, two ? el('span.pl-fil-ikon', {}, ic(kind(r.machine), 1)) : null);
      r.jobs.forEach((j, k) => {
        if (j.moveH > 0) lane.append(el('span.pl-block.flytt', { style: `left:${pos(j.start - j.moveH)}%;width:${pos(j.start) - pos(j.start - j.moveH)}%` }));
        lane.append(el('span.pl-block.vatten', { 'data-sen': j.late, 'data-vald': row === j.field, style: `left:${pos(j.start)}%;width:${pos(j.end) - pos(j.start)}%` }, el('b.pf-siffra', {}, k + 1), j.mm >= 20 ? el('span.pf-siffra', {}, `${j.mm} mm`) : null));
      });
      return lane;
    }));
    const w = p.warnings.filter((x) => x.night === night);
    show(nt.warn, both && w.length > 0);
    if (w.length) text(nt.warn.lastChild, w.map((x) => x.text).join(' '));
    show(nt.rest, n.rest);
    show(nt.time, !n.rest);
    if (n.rest) text(nt.rest, n.locked ? 'Midsommarafton. Ingen kör traktor i kväll.' : `Vilonatt. ${n.fillGivor > 0 ? `Pumpen fyller dammen med ${komma(n.fillGivor)} ${n.fillGivor === 1 ? 'giva' : 'givor'} ur ån.` : 'Ån är stängd, så inget fylls på.'}`);

    // one list per machine; nodes are reused and the dragged one is never moved
    const busyRows = n.rows.filter((r) => r.jobs.length);
    const want = busyRows.map((r) => {
      let ul = nt.lists.querySelector(`[data-m="${r.machine}"]`);
      if (!ul) ul = el('div.pl-lista', { 'data-m': r.machine }, el('h4'), el('ol'));
      return [r, ul];
    });
    for (const c of [...nt.lists.children]) if (!want.some(([, u]) => u === c)) c.remove();
    want.forEach(([, u], k) => { if (nt.lists.children[k] !== u) nt.lists.insertBefore(u, nt.lists.children[k] || null); });
    for (const [r, u] of want) {
      const ol = u.lastChild, m = p.machines.find((x) => x.id === r.machine);
      show(u.firstChild, two);
      text(u.firstChild, `${m?.name || 'Dropp'}, ${komma(r.hours)} av 8 timmar`);
      const lis = r.jobs.map((j) => item(j.field).li);
      for (const c of [...ol.children]) if (!lis.includes(c)) c.remove();
      const held = drag && lis.indexOf(drag.it.li);
      lis.forEach((li, k) => {
        if (ol.children[k] === li) return;
        if (held != null && held >= 0 && k !== held) { if (k < held) ol.insertBefore(li, lis[held]); else ol.append(li); } else if (li !== drag?.it.li) ol.insertBefore(li, ol.children[k] || null);
      });
      r.jobs.forEach((j, k) => {
        const it = item(j.field), f = byId(j.field), last = r.jobs.length - 1;
        show(it.leg, j.moveH > 0);
        if (j.moveH > 0) {
          text(it.legText, `Flytt ${Math.round(j.moveH * 12) * 5} min`);
          const cup = it.leg.querySelector('.pl-kopp');
          if (j.coffee && !cup) it.leg.append(el('span.pl-kopp', { 'data-tips': 'kopp' }, ic('kaffe', 1), 'en kopp'));
          else if (!j.coffee && cup) cup.remove();
        } else it.leg.querySelector('.pl-kopp')?.remove();
        text(it.num, k + 1);
        text(it.nm, f?.name || j.field);
        text(it.when, `${klocka(j.start)}–${klocka(j.end)}`);
        text(it.dose, `${j.mm} mm`);
        attr(it.li, 'data-sen', j.late);
        attr(it.li, 'data-ensam', last === 0);
        show(it.swap, two && p.machines.some((x) => x.id === r.machine));
        setIc(it.swap.firstChild, kind(r.machine));
        attr(it.swap, 'aria-label', `${f?.name}: ${m?.name}. Byt maskin.`);
        attr(it.swap, 'title', 'Byt maskin');
        for (const [b, off, word] of [[it.up, k === 0, 'Tidigare'], [it.down, k === last, 'Senare']]) { show(b, last > 0); attr(b, 'aria-disabled', off || n.past); attr(b, 'aria-label', `${word}: ${f?.name}`); }
      });
    }
    // fields that are not in this night yet
    const free = n.past || n.locked ? [] : fields.filter((f) => f.crop && !f.ripe && !p.cells[f.id][night].mm);
    show(nt.add, free.length > 0);
    const fk = free.map((f) => f.id).join();
    if (nt.add.dataset.k !== fk) {
      nt.add.dataset.k = fk;
      nt.add.replaceChildren(el('span.pl-till-rubrik', {}, 'Lägg till'), ...free.map((f) => el('button.pf-knapp.pf-knapp-liten', { type: 'button', 'aria-label': `Lägg till ${f.name}, 20 millimeter`, onclick: () => { setCell(byId(f.id), night, 20); items.get(f.id)?.up.focus(); } }, el('span', {}, f.name))));
    }
    paintSky();
  }
  // Dusk, night and dawn as one dithered strip. It is only there to make 05:00 feel close.
  let skyKey = '';
  function paintSky() {
    const w = Math.round(nt.sky.clientWidth / 2), h = Math.round(nt.sky.clientHeight / 2);
    if (!w || !h || skyKey === w + 'x' + h) return;
    skyKey = w + 'x' + h;
    nt.sky.width = w; nt.sky.height = h;
    const px = new Px(w, h), R = [PAL.orange[3], PAL.pink[2], PAL.purple[1], PAL.purple[0], PAL.blue[0], PAL.blue[0], PAL.blue[0], PAL.blue[0], PAL.purple[0], PAL.purple[1], PAL.pink[2], PAL.orange[3], PAL.straw[3]];
    const stops = [20, 20.5, 21, 21.6, 22.4, 24, 26, 27.4, 28.2, 28.7, 29.1, 29.6, 30];
    for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
      const t = T0 + (x + 0.5) / w * (T1 - T0) + (y / h - 0.5) * 0.25;
      let k = 0;
      while (k < stops.length - 2 && t > stops[k + 1]) k++;
      const f = Math.max(0, Math.min(1, (t - stops[k]) / (stops[k + 1] - stops[k])));
      px.set(x, y, f > bayer(x, y) ? R[k + 1] : R[k]);
      if (t > 22 && t < 28 && noise2(x, y, 11) > 0.985) px.set(x, y, PAL.white[4]);
    }
    for (const t of [21, 29]) { const x = Math.round((t - T0) / (T1 - T0) * w); for (let y = 0; y < h; y += 2) px.set(x, y, PAL.gold[3]); }
    nt.sky.getContext('2d').drawImage(px.toCanvas(), 0, 0);
  }

  // ---- keyboard: one tab stop, arrows inside ----
  const lastRow = () => fields.length + 1;
  function nodeAt(r, c) {
    if (r === 0) return c ? heads[c - 1]?.b : headRow.firstChild.firstChild;
    if (r === lastRow()) return feet[Math.max(1, c) - 1]?.b;
    const f = fields[r - 1];
    return f && (c ? cells.get(f.id)[c - 1].box : rows.get(f.id).b);
  }
  function rove() {
    cur.r = Math.min(cur.r, lastRow());
    if (body.hidden && cur.r !== 0) cur = { r: 0, c: (night ?? 0) + 1 };
    const on = nodeAt(cur.r, cur.c);
    for (const b of grid.querySelectorAll('button')) attr(b, 'tabindex', b === on ? 0 : -1);
  }
  grid.addEventListener('focusin', (e) => {
    for (let r = 0; r <= lastRow(); r++) for (let c = 0; c < 8; c++) if (nodeAt(r, c) === e.target) { cur = { r, c }; rove(); return; }
  });
  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    let { r, c } = cur;
    const max = body.hidden ? 0 : lastRow();
    if (e.key === 'ArrowRight') c = Math.min(7, c + 1);
    else if (e.key === 'ArrowLeft') c = Math.max(r === lastRow() ? 1 : 0, c - 1);
    else if (e.key === 'ArrowDown') r = Math.min(max, r + 1);
    else if (e.key === 'ArrowUp') r = Math.max(0, r - 1);
    else if (e.key === 'Home') c = 1;
    else if (e.key === 'End') c = 7;
    else if (/^[0-3]$/.test(e.key) && r > 0 && r < lastRow() && c > 0) { e.preventDefault(); setCell(fields[r - 1], c - 1, +e.key * 10); return; } else return;
    e.preventDefault();
    if (r === lastRow() && c === 0) c = 1;
    cur = { r, c };
    if (c && night !== c - 1) { night = c - 1; refresh(); }
    if (r > 0 && r < lastRow()) chooseRow(fields[r - 1].id);
    rove();
    nodeAt(r, c)?.focus();
  }
  panel.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    if (view === 'natt' && !wide.matches) backToGrid(); else if (plays()) close();
  });

  // ---- how much of the farm is covered ----
  function measure() {
    if (mode === 'stangd') return;
    // on small screens the field panel takes the plan's place for a while
    if (getComputedStyle(panel).visibility === 'hidden') { setInset(game, 'plan', null); return; }
    const b = panel.getBoundingClientRect();
    if (!b.width) return;
    const side = b.left > innerWidth * 0.35 && b.height > innerHeight * 0.4;
    root.style.setProperty('--pl-hoger', side ? Math.round(innerWidth - b.left) + 'px' : '0px');
    setInset(game, 'plan', side ? { right: innerWidth - b.left } : { bottom: innerHeight - b.top });
    paintPond();
    skyKey = '';
    if (!detail.hidden) paintSky();
  }
  new ResizeObserver(measure).observe(panel);
  new MutationObserver(measure).observe(root, { attributeFilter: ['data-falt'] });
  addEventListener('resize', () => { if (mode !== 'stangd') { refresh(); measure(); } });
  wide.addEventListener?.('change', refresh);

  game.on('plan-oppna', open);
  game.on('change', refresh);
  game.on('phase', () => { undo = []; refresh(); });
  game.on('tap', (hit) => {
    if (mode !== 'oppen') return;
    if (hit?.type === 'falt' && cells.has(hit.id)) { chooseRow(hit.id, false); refresh(); rows.get(hit.id).r.scrollIntoView({ block: 'nearest' }); } else if (hit?.type === 'mark') { chooseRow(null, false); refresh(); }
  });

  root.dataset.plan = mode;
  return { refresh, open, close, get mode() { return mode; }, get night() { return night; }, get view() { return detail.hidden ? 'rutnat' : 'natt'; } };
}
