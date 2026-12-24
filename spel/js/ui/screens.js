// Full-screen dialogs: letter, year card, newspaper, orders, events, report,
// ending, daily result, menu. title.js and shop.js are mounted from here.
//
// Every dialog is a native <dialog>: the browser then keeps focus inside, gives
// it back afterwards and makes the rest of the page inert, which is easy to get
// subtly wrong by hand. Time stands still as long as one of them is open.
//
// Between UI modules there is one event, 'visa': 'veckoplan' is emitted here
// when the Monday screens are done; 'meny', 'tidning', 'bestallningar' and
// 'om' open the matching screen.

import { icon, frame, ICONS } from '../gfx/icons.js';
import { portrait, PEOPLE } from '../gfx/people.js';
import { Px, bayer, noise2 } from '../gfx/px.js';
import { PAL, mix } from '../gfx/palette.js';
import { setInset } from './hud.js';
import * as title from './title.js';
import * as shop from './shop.js';

/* ==== small tools, also used by title.js, shop.js and plan.js ============= */

const FRAMES = ['papper', 'tra', 'knapp', 'knapp-ned', 'knapp-gron', 'chip', 'ruta'];

/** Put the frame images on :root as --ram-*. Safe to call more than once. */
export function applyFrames(root = document.documentElement) {
  for (const name of FRAMES) {
    const url = frame(name);
    if (url && url !== 'none') document.documentElement.style.setProperty(`--ram-${name}`, `url(${url})`);
  }
  return root;
}

const UNIT = /(?<=\d) (?=(?:%|kr|ton|mm|kg|m³|givor|\d{3})(?![a-zåäö]))/g;     // "70 %" never breaks in two
/** h('div.a.b', { onclick }, child, 'text', [more]) -> element. Text is always text, never HTML. */
export function h(sel, attrs, ...kids) {
  if (attrs == null || typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs)) { kids.unshift(attrs); attrs = null; }
  const [tag, ...cls] = sel.split('.');
  const el = document.createElement(tag || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(9)) if (kid != null && kid !== false) el.append(typeof kid === 'string' ? kid.replace(UNIT, '\u00a0') : kid);
  return el;
}

const copy = (src) => {
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  c.getContext('2d').drawImage(src, 0, 0);
  return c;
};

/** A ready <span class="pf-ikon">. Icon canvases are shared, so each use gets its own copy. */
export const ikon = (name, cls = '') => h('span.pf-ikon' + (cls ? '.' + cls : ''), { 'aria-hidden': 'true' }, copy(icon(ICONS.includes(name) ? name : 'stjarna')));

/** Any pixel canvas shown at a whole multiple of its size. scale: css length of one art pixel. */
export const bild = (canvas, scale = 'var(--px)', cls = '') => {
  const c = copy(canvas);
  c.setAttribute('aria-hidden', 'true');
  c.className = 'pf-bild' + (cls ? ' ' + cls : '');
  c.style.width = `calc(${c.width} * ${scale})`;
  c.style.height = `calc(${c.height} * ${scale})`;
  return c;
};

// The texts and the portraits were written apart and name some people differently.
const FACE = { bengtake: 'bengt', valdemar: 'krogaren', skolkoket: 'skolkocken', torget: 'torghandlaren', bryggeriet: 'bryggaren', studenter: 'student1' };
const NAME = { bengt: 'bengtake', krogaren: 'valdemar', student1: 'studenter', student2: 'studenter', student3: 'studenter', student4: 'studenter' };
const ALSO = { redaktoren: 'Byahornet', radio: 'Köksradion' };
const faceOf = (who) => { const k = FACE[who] || who; return PEOPLE.includes(k) ? k : null; };
/** The four students take turns, but the same line always comes from the same one. */
const student = (text) => 'student' + (1 + (text.length % 4));
const nameOf = (who) => G.texts.PERSONER?.[who]?.namn || G.texts.PERSONER?.[NAME[who]]?.namn || ALSO[who] || '';
export const face = (who, mood = 'lugn', cls = '') => h('span.pf-portratt' + (cls ? '.' + cls : ''), { 'aria-hidden': 'true' }, copy(portrait(faceOf(who) || 'garda', mood)));

export const tal = (n, d = 0) => Number(n || 0).toLocaleString('sv-SE', { minimumFractionDigits: d, maximumFractionDigits: d });
export const kr = (n) => tal(Math.round(n)) + '\u00a0kr';
/** Tons are only worth a decimal when they are small. */
export const ton = (n) => tal(n, n < 10 && n % 1 ? 1 : 0);
export const fyll = (text, map) => String(text).replace(/\{(\w+)\}/g, (m, k) => (map[k] ?? m));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** One of the wooden/teal buttons. The label sits in a span so it can follow the key down. */
export const knapp = (label, onclick, { gron = false, ikon: ic = null, cls = '', attrs = {} } = {}) =>
  h('button.pf-knapp' + (gron ? '.pf-knapp-gron' : '') + (cls ? '.' + cls : ''), { type: 'button', onclick, 'data-primar': gron, ...attrs },
    ic && ikon(ic, 'pf-ikon-2'), h('span', label));

let G = null;                                             // the game controller, set by mount()
let ROOT = null;
const open = new Set();

export const ljud = (name, opt) => { try { G?.audio?.play?.(name, opt); } catch { /* a missing sound must never stop the game */ } };

/**
 * Open a modal dialog. Returns { el, panel, saj(text), close(value), done }.
 *   name    css class sk-<name>
 *   label   id of the heading inside panel
 *   panel   the element that is the box
 *   esc     called on Escape or the back gesture; without it they do nothing
 *   ljus    no dark tint over the farm
 *   vid     { x, y } tile to show in the part of the farm the box leaves free
 */
export function dialog({ name, label, panel, esc = null, ljus = false, vid = null }) {
  const live = h('p.pf-dold', { 'aria-live': 'polite' });
  panel.classList.add('pf-dialog');
  panel.tabIndex = -1;
  const el = h(`dialog.pf-skarm.in.sk-${name}` + (ljus ? '.ljus' : ''), { 'aria-labelledby': label }, panel, live);
  let finish, closed = false;
  const done = new Promise((r) => { finish = r; });
  const api = {
    el, panel, done,
    saj(text) { live.textContent = ''; requestAnimationFrame(() => { live.textContent = text; }); },
    close(value) {
      if (closed) return;
      closed = true;
      open.delete(api);
      el.close();
      el.remove();
      if (vid) setInset(G, 'skarm', null);
      if (!open.size) G.release('skarm');
      finish(value);
    },
  };
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); esc?.(api); }
    // Focus starts on the box itself so it is read from the top. Enter then means "the main button".
    if (e.key === 'Enter' && (e.target === panel || e.target === el)) { e.preventDefault(); panel.querySelector('[data-primar]:not(:disabled)')?.click(); }
    if (e.key !== 'Tab') e.stopPropagation();             // the farm's shortcuts must not react behind a dialog
  });
  el.addEventListener('cancel', (e) => { e.preventDefault(); esc?.(api); });
  // Some browsers close anyway on a second back gesture. Never leave the game held with nothing on screen.
  el.addEventListener('close', () => { if (!closed && el.isConnected) { if (esc) esc(api); if (!closed) el.showModal(); } });
  ROOT.append(el);
  open.add(api);
  G.hold('skarm');
  el.showModal();
  panel.focus({ preventScroll: true });
  if (vid) {
    const r = panel.getBoundingClientRect(), side = r.width < innerWidth * 0.75;
    setInset(G, 'skarm', side ? { right: innerWidth - r.left } : { bottom: innerHeight - r.top });
    G.scene?.focus?.(vid, { ms: G.reduced ? 0 : 900 });
  }
  return api;
}

/** Runs steps with pauses; skip() makes the rest happen at once. Reduced motion = skipped from the start. */
export function steg(instant) {
  let fast = instant, wake = null;
  return {
    get fast() { return fast; },
    async paus(ms) {
      if (fast) return;
      await Promise.race([wait(ms), new Promise((r) => { wake = r; })]);
    },
    /** Count from 0 to n, calling show(value) every frame. */
    async rakna(n, ms, show) {
      const t0 = performance.now();
      while (!fast) {
        const t = Math.min(1, (performance.now() - t0) / ms);
        show(n * (1 - (1 - t) ** 3));
        if (t >= 1) break;
        await new Promise(requestAnimationFrame);
      }
      show(n);
    },
    skip() { fast = true; wake?.(); },
  };
}

/** The sound side names people after texts.js, the pictures after their portraits. */
const VOICE = { bengt: 'bengtake', krogaren: 'valdemar' };
const voice = (who) => VOICE[who] || (/^student/.test(who) ? 'studenter' : who);

/**
 * Typewriter. The whole text is laid out from the start with the rest hidden,
 * so lines never jump, and screen readers get it in one piece.
 */
export function skrivmaskin(el, text, who = null) {
  const shown = document.createTextNode(''), rest = h('span', { style: { visibility: 'hidden' } });
  const show = (i) => { shown.data = text.slice(0, i); rest.textContent = text.slice(i); };
  el.replaceChildren(h('span.pf-dold', text), h('span', { 'aria-hidden': 'true' }, shown, rest));
  let i = 0, over = false, finish;
  const done = new Promise((r) => { finish = r; });
  const end = () => { if (over) return; over = true; if (i < text.length) ljud('tyst'); show(text.length); finish(); };
  show(0);
  if (who) ljud('sag', { who: voice(who), text });                  // the whole line is murmured once, a tap hushes it
  if (G.reduced) { i = text.length; end(); }
  else (async () => {
    while (!over && i < text.length) {
      i++;
      show(i);
      await wait(/[.?]/.test(text[i - 1]) && text[i] === ' ' ? 240 : text[i - 1] === ',' ? 110 : 20);
    }
    end();
  })();
  return { done, end, get over() { return over; } };
}

/* ==== where are we ======================================================== */

const see = (what) => G.sim.see[what](G.state);
const where = () => { const w = see('world'); return { year: w.year, week: w.week }; };
const isDaily = () => G.state?.mode === 'dagens';
const vecka = (year, week) => G.texts.AR?.[year]?.veckor?.[week];
/** Lines for a week. nar: 'plan' | 'spel' | 'efter'. */
const prat = (year, week, nar) => (isDaily() ? [] : (vecka(year, week)?.prat || []).filter((p) => (p.nar || 'plan') === nar));
const tokens = () => {
  const p = see('hud').pond;
  return { givor: p.exact ? tal(p.givor) : `${p.lo} till ${p.hi}` };
};

/* ==== letter and year card ================================================ */

function brev() {
  const B = G.texts.BREV;
  const [hello, ...lines] = B.text;
  const panel = h('article.brev',
    h('div.brev-ark.pf-papper',
      h('div.pf-dialog-kropp.brev-text', { tabindex: '-1' },
        h('div.brev-foto', face('garda', 'glad'), h('span', 'Törstarp')),
        h('h2', { id: 'brev-h' }, hello),
        lines.map((t, i) => h('p' + (i === 2 ? '.brev-nyckel' : ''), t)),
        h('p.brev-namn', B.signatur)),
      bild(ringPicture(), 'var(--px)', 'brev-ring')),
    h('div.pf-dialog-fot', knapp(B.knapp, () => d.close(), { gron: true })));
  const d = dialog({ name: 'brev', label: 'brev-h', panel });
  ljud('papper');
  return d.done;
}

function arskort(year) {
  const A = G.texts.AR[year];
  const panel = h('article.arskort.pf-tra',
    h('div.arskort-ark.pf-dialog-kropp',
      h('p.arskort-ar', `År ${year}`),
      h('h2', { id: 'ar-h' }, A.namn),
      h('p.arskort-text', A.start)),
    h('div.pf-dialog-fot', knapp('Till måndag', () => d.close(), { gron: true })));
  const d = dialog({ name: 'ar', label: 'ar-h', panel });
  return d.done;
}

function dagensKort() {
  const D = G.texts.DAGENS, best = G.dailyBest?.();
  const panel = h('article.arskort.pf-tra',
    h('div.arskort-ark.pf-dialog-kropp',
      h('p.arskort-ar', dagensDatum()),
      h('h2', { id: 'dag-h' }, D.titel),
      h('p.arskort-text', D.intro),
      best && h('p.arskort-text', `Bäst hittills i dag: ${best.score} %. Försök gärna igen.`)),
    h('div.pf-dialog-fot', knapp('Planera sju nätter', () => d.close(), { gron: true })));
  const d = dialog({ name: 'ar', label: 'dag-h', panel });
  return d.done;
}
const dagensDatum = () => {
  const day = G.daily?.day ? new Date(G.daily.day + 'T12:00:00') : new Date();
  return new Intl.DateTimeFormat('sv-SE', { day: 'numeric', month: 'long' }).format(day);
};

/* ==== Byahornet =========================================================== */

const SKY = { sol: 'sol', moln: 'moln', regn: 'regn', aska: 'aska' };
const SKY_WORD = { sol: 'sol', moln: 'moln', regn: 'regn', aska: 'åska' };

/** Seven days. Solid bar = rain that will come, dithered = might come. Later days fade with certainty. */
export function prognos(nights) {
  const top = Math.max(8, ...nights.map((n) => n.rainMm?.[1] || 0));
  return h('ol.prognos', nights.map((n) => {
    const [lo, hi] = n.rainMm || [0, 0];
    const mm = hi === 0 ? '0' : lo === hi ? tal(hi) : `${tal(lo)}–${tal(hi)}`;
    return h('li' + (n.past ? '.forbi' : ''), { style: { '--saker': String(n.sure ?? 1) } },
      h('span.pf-dold', `${n.label}: ${SKY_WORD[n.sky]}, ${Math.round(n.temp)} grader, ${hi === 0 ? 'inget regn' : `${mm} millimeter regn, ${n.rainP} procents chans`}${n.windy ? ', blåsigt' : ''}.`),
      h('div', { 'aria-hidden': 'true' },
        h('b', n.label),
        ikon(SKY[n.sky] || 'sol', 'pf-ikon-2'),
        h('span.prognos-temp', `${Math.round(n.temp)}°`),
        h('span.prognos-stapel', h('i.kan', { style: { height: `${(hi / top) * 100}%` } }), h('i.vet', { style: { height: `${(lo / top) * 100}%` } })),
        h('span.prognos-mm', mm, hi > 0 && h('small', ' mm')),
        h('span.prognos-vind', n.windy ? [ikon('vind', 'pf-ikon-1'), 'blåst'] : '\u00a0')));
  }));
}

function tidning({ again = false } = {}) {
  const T = G.texts.TIDNING, p = see('paper'), hud = see('hud'), w = see('world');
  const first = p.forecast[0] || {};
  const date = /\d/.test(first.date || '') ? first.date : `${first.date || ''} ${hud.month}`;
  const r = p.rival;
  const max = r ? Math.max(r.you, r.him, 1) : 1;
  const lead = r ? r.you - r.him : 0;
  const body = h('div.pf-dialog-kropp.tidning-kropp', { tabindex: '0', role: 'group', 'aria-label': 'Tidningens första sida' },
    h('header.tidning-huvud',
      h('p.tidning-ora', `Måndag ${date}`),
      h('p.tidning-namn', bild(hornPicture(), 'var(--px)', 'tidning-horn'), T?.namn || 'Byahornet'),
      h('p.tidning-ora.hoger', `År ${hud.year}, vecka ${w.week + 1}`)),
    h('section.tidning-topp',
      h('div.tidning-bild', bild(newsPicture(w, first), 'var(--nyhets)')),
      h('div', h('h2', { id: 'tid-h' }, p.title), h('p', p.lead))),
    h('section.tidning-vader', h('h3', 'Vädret', h('small', 'mm regn, prickigt = kanske')), prognos(p.forecast)),
    h('section.tidning-notiser', p.items.slice(0, 2).map((it) => h('div', h('h3', it.head), h('p', it.body)))),
    r && h('section.tidning-tavling',
      h('h3', 'Skörden i byn'),
      h('div.sackar',
        [['Du', r.you, 'du'], ['Bengt-Åke', r.him, 'han']].map(([who, v, tone]) => h('div.sack',
          bild(sackPicture(v / max, tone), '2px'),
          h('span', h('b.pf-siffra', ton(v) + ' ton'), h('span', who))))),
      h('p', max <= 1 && !r.you && !r.him ? 'Inget är skördat än. Ingen leder, alla är trevliga.'
        : lead > 0 ? `Du leder med ${ton(lead)} ton.` : lead < 0 ? `Bengt-Åke leder med ${ton(-lead)} ton. Han nämner det gärna.` : 'Exakt lika. Det blir en lång söndag.')),
    p.tip && h('section.tidning-tips', h('h3', 'Läsarnas råd'), h('p', p.tip)));
  const panel = h('article.tidning', body,
    h('div.pf-dialog-fot', knapp(again ? 'Lägg undan tidningen' : 'Till veckoplanen', () => d.close(), { gron: true })));
  const d = dialog({ name: 'tidning', label: 'tid-h', panel, esc: (x) => x.close() });
  ljud('papper');
  return d.done;
}

/* ==== orders ============================================================== */

const NOTE = ['gul', 'gradde', 'bla'];
/** A face when we have one, always with the crop, since that is what the order is about. */
const sender = (o) => h('span.lapp-vem' + (faceOf(o.id) ? '' : '.utan'), faceOf(o.id) && face(o.id), ikon(o.crop, 'pf-ikon-2'));

function valjBestallning(list) {
  const pick = async (o, note, btn) => {
    const res = G.do('chooseOrder', o.id);
    if (res && res.ok === false) { d.saj(res.reason || 'Det gick inte.'); return; }
    ljud('bestallning-klar');
    panel.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    note.classList.add('vald');
    panel.classList.add('klar');
    btn.replaceChildren(ikon('bock', 'pf-ikon-2'), h('span', 'Lovat'));
    d.saj(`Du har lovat ${o.sender}: ${o.need}.`);
    await wait(G.reduced ? 700 : 1100);
    d.close(o.id);
  };
  const panel = h('article.tavla.pf-tra',
    h('header', h('h2', { id: 'best-h' }, `${['', 'En', 'Två', 'Tre'][list.length] || 'Flera'} vill ha din skörd`), h('p', list.length > 1 ? 'Du hinner med en. Läs vad de behöver och när.' : 'Läs vad som behövs och när.')),
    h('div.pf-dialog-kropp.lappar', list.map((o, i) => {
      const btn = knapp('Lova den här', () => pick(o, note, btn), { attrs: { 'aria-describedby': `lapp-${i}` } });
      const note = h(`section.lapp.${NOTE[i % 3]}`, { id: `lapp-${i}`, 'aria-label': `Beställning från ${o.sender}` },
        bild(pinPicture(i), 'var(--px)', 'lapp-nal'),
        h('div.lapp-topp', sender(o), h('h3', o.sender)),
        h('p.lapp-text', o.text),
        h('dl', h('div', h('dt', 'Vill ha'), h('dd', o.need)), h('div', h('dt', 'Senast'), h('dd', o.by)), h('div', h('dt', 'Betalar'), h('dd.pf-siffra', kr(o.kr)))),
        btn);
      return note;
    })));
  const d = dialog({ name: 'best', label: 'best-h', panel });
  ljud('bestallning-ny');
  return d.done;
}

function visaBestallningar() {
  const { active } = see('orders');
  const panel = h('article.tavla.aktiva.pf-tra',
    h('header', h('h2', { id: 'akt-h' }, 'Det du har lovat'), !active.length && h('p', 'Inget än. Nya lappar brukar komma i början av säsongen och i vecka tre.')),
    h('div.pf-dialog-kropp.lappar', active.map((o, i) => h(`section.lapp.${NOTE[i % 3]}` + (o.status === 'klar' ? '.fardig' : ''),
      bild(pinPicture(i), 'var(--px)', 'lapp-nal'),
      h('div.lapp-topp', ikon(o.crop, 'lapp-ikon'), h('h3', o.sender)),
      h('dl', h('div', h('dt', 'Vill ha'), h('dd', o.need)), h('div', h('dt', 'Senast'), h('dd', o.by)), h('div', h('dt', 'Betalar'), h('dd.pf-siffra', kr(o.kr)))),
      h('p.lapp-lage', ikon(o.status === 'klar' ? 'bock' : 'lapp', 'pf-ikon-1'), [o.progress, o.status].filter(Boolean).join(', '))))),
    h('div.pf-dialog-fot', knapp('Stäng', () => d.close(), { gron: true })));
  const d = dialog({ name: 'best', label: 'akt-h', panel, esc: (x) => x.close() });
  return d.done;
}

/* ==== talking heads: events and dialogue ================================== */

const MOOD = { lacka: 'orolig', alg: 'orolig', varmebolja: 'orolig', slangbrott: 'orolig', granneVatten: 'orolig', midsommar: 'glad', skolklass: 'glad', krogaren: 'orolig', stopp: 'orolig', bild: 'glad' };
// Who shows up when the event itself does not say.
const WHO = { lacka: 'student2', midsommar: 'garda', skyfall: 'radio', varmebolja: 'radio', granneVatten: 'bengt', vattenprov: 'student3', krogaren: 'krogaren', majfrost: 'radio', stopp: 'monika', egenkontroll: 'monika', bild: 'redaktoren', and: 'student4' };

function samtalsruta({ who, mood, titel = null }) {
  const pic = faceOf(who), name = nameOf(who);
  const text = h('p.samtal-text');
  const under = h('div.samtal-under');
  const panel = h('article.samtal' + (pic ? '' : '.utan'),
    pic && h('div.samtal-bild.pf-tra', face(pic, mood)),
    h('div.samtal-ruta.pf-papper',
      h('h2.samtal-namn', { id: 'sam-h' }, titel || name || 'På gården'),
      titel && name && h('p.samtal-vem', name),
      h('div.samtal-kropp.pf-dialog-kropp', text), under));
  return { panel, text, under };
}

/** One or more lines, tapped forward one by one. */
async function samtal(lines) {
  if (!lines.length) return;
  const tok = tokens();
  let d = null;
  for (const [i, line] of lines.entries()) {
    const who = line.vem === 'studenter' ? student(line.text) : line.vem;
    const { panel, text, under } = samtalsruta({ who });
    const next = h('button.samtal-vidare', { type: 'button', 'aria-label': 'Vidare' }, ikon(i === lines.length - 1 ? 'bock' : 'ner', 'pf-ikon-2'));
    under.append(next);
    const tw = {};
    const fresh = dialog({ name: 'samtal' + (i ? ' tyst' : ''), label: 'sam-h', panel, ljus: true, esc: () => tap() });
    d?.close();                                           // after the new one is up, so time is held without a gap
    d = fresh;
    const tap = () => { if (!tw.t.over) tw.t.end(); else tw.go(); };
    const go = new Promise((r) => { tw.go = r; });
    tw.t = skrivmaskin(text, fyll(line.text, tok), faceOf(who));
    fresh.el.addEventListener('click', tap);
    next.focus({ preventScroll: true });
    await go;
    ljud('klick');
  }
  d.close();
}

async function handelse() {
  const e = see('event');
  if (!e) return;
  const who = (e.who === 'studenter' ? 'student1' : e.who) || WHO[e.id];
  const { panel, text, under } = samtalsruta({ who, titel: e.title, mood: MOOD[e.id] });
  let shown = Infinity, chosen;
  const answer = new Promise((r) => { chosen = r; });
  let done = false;
  const choose = (i) => {
    if (done || performance.now() - shown < 250) return;          // the tap that hurried the text must not also decide
    done = true;
    ljud('klick');
    chosen({ i, res: G.do('choose', i) });
  };
  const buttons = e.options.map((o, i) => h('button.pf-knapp.val', { type: 'button', onclick: (ev) => { ev.stopPropagation(); choose(i); } },
    h('span', h('b', o.label), o.hint && h('small', o.hint))));
  const box = h('div.samtal-val', { hidden: true }, buttons);
  under.append(box);
  const d = dialog({ name: 'samtal', label: 'sam-h', panel, ljus: true });
  ljud('oppna');
  let tw = skrivmaskin(text, e.text, faceOf(who));
  let tap = () => tw.end();
  d.el.addEventListener('click', () => tap());
  // Enter on the box completes the text, just like a tap does.
  d.el.addEventListener('keydown', (ev) => { if ((ev.target === panel || ev.target === d.el) && (ev.key === 'Enter' || ev.key === ' ')) tap(); });
  await tw.done;
  box.hidden = false;
  shown = performance.now();
  if (panel === document.activeElement) buttons[0].focus({ preventScroll: true });

  const { i, res } = await answer;
  const go = knapp('Tillbaka till gården', (ev) => { ev.stopPropagation(); d.close(); }, { gron: true });
  panel.classList.add('utfall');
  under.replaceChildren(
    h('p.samtal-valde', ikon('hoger', 'pf-ikon-1'), e.options[i].label),
    effekter(res?.effects),
    h('div.samtal-klar', go));
  tw = skrivmaskin(text, res?.text || '');
  d.saj(res?.text || '');
  go.focus({ preventScroll: true });
  return d.done;
}

/** Effects come as short strings, or as { icon, text, good }. */
function effekter(list) {
  if (!Array.isArray(list) || !list.length) return null;
  return h('ul.effekter', list.map((x) => (typeof x === 'string' ? { text: x } : x)).filter((x) => x.text)
    .map((x) => h('li.pf-chip', x.icon && ikon(x.icon, 'pf-ikon-1'), x.text)));
}

/* ==== talk while the week runs =========================================== */

let queue = [], showing = null;
const SPOKEN = h('p.pf-dold', { 'aria-live': 'polite' });

/** A small note at the edge of the screen. Never blocks the farm, never takes focus. */
export function notis({ who = null, icon: ic = null, head = null, text }) {
  queue.push({ who, ic, head, text });
  if (!showing) nextNote();
}
async function nextNote() {
  const n = queue.shift();
  if (!n) { showing = null; return; }
  const name = n.head || nameOf(n.who);
  const el = h('div.notis.pf-papper', { role: 'status', onclick: () => { hurry(); } },
    faceOf(n.who) ? face(n.who, 'lugn', 'liten') : n.ic && ikon(n.ic, 'pf-ikon-2'),
    h('p', name && h('b', name), n.text));
  showing = el;
  ROOT.append(el);
  let hurry;
  await Promise.race([wait(2600 + n.text.length * 45), new Promise((r) => { hurry = r; })]);
  el.classList.add('bort');
  await wait(G.reduced ? 0 : 160);
  el.remove();
  nextNote();
}
function clearNotes() { queue = []; }

let lines = [];                                           // [{ at: hours into the week, line }]
function planTalk(year, week) {
  const list = prat(year, week, 'spel');
  if (year === 1 && week === 0) list.unshift(...prat(1, 0, 'plan').slice(1));   // see monday()
  lines = list.map((line, i) => ({ at: 10 + (i * 130) / Math.max(1, list.length), line }));
}
// These can be found (or turn up) on the farm and say it themselves. The rest get a note.
const IN_SCENE = { garda: 'garda', bengtake: 'bengt', epa: 'epa', yvonne: 'yvonne', monika: 'monika', studenter: 'student1' };
function talkTick(world) {
  while (lines.length && world.time >= lines[0].at) {
    const { line } = lines.shift();
    const text = fyll(line.text, tokens());
    if (IN_SCENE[line.vem] && G.scene?.say) {
      G.scene.say(IN_SCENE[line.vem], text);
      SPOKEN.textContent = `${nameOf(line.vem)}: ${text}`;   // speech bubbles are painted on the canvas, so repeat them for screen readers
    } else notis({ who: line.vem, text });
  }
}

function gardsnytt(ev) {
  if (ev.type === 'fynd') {
    const f = G.texts.FYND?.[ev.id] || G.texts.FYND?.[{ kanna: 'mjolkkanna' }[ev.id]];
    if (f) notis({ icon: 'damm', head: `${f.namn} i dammen`, text: f.rad });
  }
  if (ev.type === 'bestallning') {
    const b = G.texts.BESTALLNINGAR?.find((x) => x.id === ev.id);
    if (b) notis({ icon: ev.ok ? 'hjarta' : 'lapp', head: b.avsandare, text: ev.ok ? b.tack : b.besviken });
  }
}

/* ==== season report ======================================================= */

const droppar = (n, cls = '') => h('div.droppar' + (cls ? '.' + cls : ''), { role: 'img', 'aria-label': `${n} av 3 droppar` },
  [0, 1, 2].map((i) => h('span.dropp' + (i < n ? '.full' : ''), ikon('droppe-tom'), i < n && ikon('droppe'))));

/** Fill the drops one at a time. */
async function fyllDroppar(el, run) {
  for (const x of el.querySelectorAll('.dropp.full')) {
    await run.paus(420);
    x.classList.add('i');
    if (!run.fast) ljud('plask');
  }
}

async function rapport() {
  const r = see('report'), names = Object.fromEntries(see('fields').map((f) => [f.id, f.name]));
  const { year } = where();
  const unit = [1, 2, 5, 10, 20, 50].find((u) => (r.harvests || []).every((x) => x.ton / u <= 10)) || 100;
  const rows = (r.harvests || []).map((x) => {
    const sacks = Math.max(x.ton > 0 ? 1 : 0, Math.round(x.ton / unit));
    return {
      x, sacks,
      el: h('li.skord' + (x.top ? '.topp' : ''),
        ikon(x.crop, 'pf-ikon-2'),
        h('span.skord-namn', h('b', x.fieldName || names[x.field] || x.field), h('small', x.top ? 'Toppskörd' : `${Math.round(x.pct)} % av full skörd`)),
        h('span.skord-sackar', { 'aria-hidden': 'true' }, Array.from({ length: sacks }, () => bild(sackPicture(1, x.crop, true), '2px'))),
        h('span.skord-tal.pf-siffra', h('b', ton(x.ton) + ' ton'), h('small', kr(x.kr)))),
    };
  });
  const sum = (label, value, unitText, cls = '') => {
    const v = h('b.pf-siffra', '0');
    return { value, v, unitText, el: h('div' + (cls ? '.' + cls : ''), h('dt', label), h('dd', v, h('small', ' ' + unitText))) };
  };
  const sums = [sum('Skörd', r.ton, 'ton'), sum('Intäkter', r.kr, 'kr'), sum('Vatten', r.m3, 'm³'), sum('Per kubikmeter', r.kgPerM3, 'kg', 'viktig')];
  if (!r.m3) {                                            // nothing pumped, so there is nothing to divide by
    sums.pop().el.classList.add('utan');
    sums.push({ el: h('div.viktig.utan', h('dt', 'Per kubikmeter'), h('dd', 'Går inte att räkna ut. Du pumpade aldrig.')) });
  }
  const drops = droppar(r.drops);
  const rv = typeof r.rival === 'object' && r.rival ? r.rival : { you: r.ton, him: r.rival };
  const max = Math.max(rv.you || 0, rv.him || 0, 1);
  const grade = h('section.rapport-betyg', drops, h('ul', (r.goals || []).map((g) => h('li' + (g.done ? '.klart' : ''), ikon(g.done ? 'bock' : 'droppe-tom', 'pf-ikon-1'), h('span', g.text, h('span.pf-dold', g.done ? ', klart' : ', inte klart'))))));
  const rival = rv.him != null && h('section.rapport-granne', h('h3', 'Skörden i byn'),
      [['Du', rv.you, 'du'], ['Bengt-Åke', rv.him, 'han']].map(([who, v, t]) => h('div.matt', h('span', who), h('span.matt-spar', h('i.' + t, { style: { '--del': String(v / max) } })), h('b.pf-siffra', ton(v) + ' ton'))));
  const words = r.closing && h('p.rapport-ord', r.closing);
  const late = [grade, rival, words].filter(Boolean);
  const run = steg(G.reduced);
  const go = knapp(year >= 5 ? 'Till skördefesten' : 'Vintern kommer', () => d.close(), { gron: true });
  const skip = knapp('Räkna klart', () => run.skip());
  const foot = h('div.pf-dialog-fot', skip);
  const panel = h('article.rapport.pf-papper',
    h('header', h('p', `År ${year}`, r.yearName ? `, ${r.yearName}` : ''), h('h2', { id: 'rap-h' }, 'Sista lasset är inne')),
    h('div.pf-dialog-kropp.rapport-kropp', { tabindex: '0', role: 'group', 'aria-label': 'Årets skörd' },
      h('div.rapport-sida',
        h('div.rapport-lista', h('ol', rows.map((x) => x.el)), h(rows.length ? 'p.rapport-enhet' : 'p.rapport-tom', rows.length ? `En säck är ${unit} ton.` : 'Inget hann skördas i år. Säckarna ligger kvar i sin hög.')),
        rival),
      h('div.rapport-sida', h('dl.rapport-summa', sums.map((s) => s.el)), grade),
      words),
    foot);
  const d = dialog({ name: 'rapport', label: 'rap-h', panel, esc: () => run.skip() });

  (async () => {
    await run.paus(350);
    let t = 0, k = 0, k0 = 0;
    for (const { x, el } of rows) {
      el.classList.add('i');
      if (!run.fast) el.scrollIntoView({ block: 'nearest' });
      for (const s of el.querySelectorAll('.skord-sackar > *')) {
        s.classList.add('i');
        if (!run.fast) ljud('skord', { step: k0++ });
        await run.paus(70);
      }
      t += x.ton; k += x.kr;
      sums[0].v.textContent = ton(t);
      sums[1].v.textContent = tal(k);
      await run.paus(x.top ? 480 : 260);
    }
    for (const s of sums) {
      if (!s.v) continue;
      const dec = s === sums[3] ? 1 : 0;
      const from = s === sums[0] || s === sums[1];
      if (from) s.v.textContent = s === sums[0] ? ton(s.value) : tal(s.value);
      else await run.rakna(s.value, 700, (n) => { s.v.textContent = tal(n, dec); });
    }
    late.forEach((x) => x.classList.add('i'));
    if (!run.fast) late[0].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    await fyllDroppar(drops, run);
    foot.replaceChildren(go);
    if (!panel.contains(document.activeElement) || document.activeElement === document.body) panel.focus({ preventScroll: true });
    d.saj(`${ton(r.ton)} ton, ${tal(r.kr)} kronor, ${tal(r.m3)} kubikmeter vatten${r.m3 ? `, ${tal(r.kgPerM3, 1)} kilo per kubikmeter` : ''}. ${r.drops} av 3 droppar.`);
  })();
  await d.done;
  if (G.state?.phase === 'rapport') G.do('endReport');
}

/* ==== the end ============================================================= */

const FEST = {                                            // the better it went, the more people stayed
  dalig: ['bengt', 'garda', 'katt'],
  okej: ['bengt', 'garda', 'yvonne', 'student2', 'hund'],
  lysande: ['bengt', 'garda', 'monika', 'student1', 'yvonne', 'krogaren', 'student3', 'hund'],
};

function slut() {
  const e = see('ending'), S = G.texts.SLUT || {}, T = e.total || {};
  const t = S[e.tier] || {};
  const facts = [
    ['Skörd på fem år', T.ton != null && ton(T.ton) + ' ton'],
    ['Vatten', T.m3 != null && tal(T.m3) + ' m³'],
    ['Per kubikmeter', T.m3 > 0 && T.kgPerM3 != null && tal(T.kgPerM3, 1) + ' kg'],
    ['Droppar', T.drops != null && `${T.drops} av ${T.maxDrops || 15}`],
  ].filter(([, v]) => v);
  const panel = h('article.slut.pf-papper',
    h('div.pf-dialog-kropp', { tabindex: '0', role: 'group', 'aria-label': 'Skördefesten' },
      h('div.slut-foto', { 'aria-hidden': 'true' }, (FEST[e.tier] || FEST.okej).map((w) => face(w, 'glad'))),
      h('h2', { id: 'slut-h' }, t.titel || 'Skördefest'),
      h('p', e.text || t.text),
      e.extra && h('p', e.extra),
      facts.length > 0 && h('dl.slut-tal', facts.map(([k, v]) => h('div', h('dt', k), h('dd.pf-siffra', v)))),
      h('section.slut-limna',
        h('p', h('b', S.lankrad || 'Dammen i spelet är påhittad. Din är det kanske inte.')),
        h('p', 'Bojen är under utveckling på riktigt. Appen kan du prova redan nu, med en påhittad damm.'),
        h('div.slut-lankar',
          h('a.pf-knapp', { href: '../app/' }, h('span', 'Testa demo-appen')),
          h('a.pf-knapp', { href: '../#var-med' }, h('span', 'Var med'))))),
    h('div.pf-dialog-fot', knapp('Till startskärmen', () => { d.close(); G.quit(); }, { gron: true })));
  const d = dialog({ name: 'slut', label: 'slut-h', panel, ljus: true, vid: { x: 24, y: 34 } });
  ljud('topp');
  return d.done;
}

/* ==== the daily drought =================================================== */

async function dagens() {
  const r = see('daily'), D = G.texts.DAGENS;
  const share = r.share || '';
  const msg = h('p.dagens-kvitto', { 'aria-live': 'polite' });
  const btn = knapp(D.delaKnapp || 'Dela resultatet', async () => {
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text: share }); return; }
      await navigator.clipboard.writeText(share);
      msg.textContent = D.kopierat || 'Kopierat.';
    } catch (err) {
      if (err?.name === 'AbortError') return;             // closed the share sheet, not a failure
      const ta = h('textarea.dagens-text', { readonly: true, rows: 4, 'aria-label': 'Resultat att kopiera' });
      ta.value = share;
      msg.replaceChildren('Markera och kopiera själv:', ta);
      ta.select();
    }
  }, { gron: true });
  const drops = droppar(r.drops, 'stora');
  const num = h('span', '0');
  const best = G.dailyBest?.();
  const panel = h('article.dagens.pf-papper',
    h('div.pf-dialog-kropp',
      h('p.dagens-dag', dagensDatum()),
      h('h2', { id: 'dt-h' }, D.titel),
      drops,
      h('p.dagens-poang', h('b.pf-siffra', num, ' %'), h('span', 'av skörden räddad')),
      h('p.dagens-rad', r.line),
      best && best.score > r.score && h('p.dagens-bast', `Ditt bästa i dag är ${best.score} %.`)),
    h('div.pf-dialog-fot', btn,
      knapp('Försök igen', () => { d.close(); G.start('dagens'); }),
      knapp('Spela kampanjen', () => { d.close(); if (G.hasSave) G.resume(); else G.start('kampanj'); }),
      msg, h('button.pf-knapp-lank', { type: 'button', onclick: () => { d.close(); G.quit(); } }, 'Till startskärmen')));
  const d = dialog({ name: 'dagens', label: 'dt-h', panel });
  const run = steg(G.reduced);
  await run.rakna(r.score, 900, (n) => { num.textContent = tal(n); });
  await fyllDroppar(drops, run);
  d.saj(`${r.score} procent av skörden räddad. ${r.drops} av 3 droppar.`);
  return d.done;
}

/* ==== menu and about ====================================================== */

const settings = () => G.settings || (G.settings = { ljud: 0.8, musik: 0.6, mindreRorelse: false });
export function setVal(key, value) { settings()[key] = value; G.emit('settings', settings()); }

function reglage(id, label, ic, key) {
  const input = h('input.pf-reglage', { type: 'range', id, min: '0', max: '100', step: '5' });
  const out = h('output.pf-siffra', { for: id });
  const show = () => { input.style.setProperty('--v', input.value + '%'); out.textContent = +input.value ? input.value : 'av'; input.setAttribute('aria-valuetext', +input.value ? `${input.value} procent` : 'av'); };
  input.value = Math.round(Number(settings()[key]) * 100);
  input.addEventListener('input', () => { show(); setVal(key, input.value / 100); });
  input.addEventListener('change', () => ljud('klick'));
  show();
  return h('div.meny-rad', h('label', { for: id }, ikon(ic, 'pf-ikon-2'), label), input, out);
}

export function meny() {
  if ([...open].some((d) => d.el.classList.contains('sk-meny'))) return null;
  const inGame = !!G.state;
  const motion = h('input.pf-brytare', { type: 'checkbox', id: 'm-ror', role: 'switch' });
  motion.checked = !!settings().mindreRorelse;
  motion.addEventListener('change', () => setVal('mindreRorelse', motion.checked));
  const restart = h('div.meny-om');
  const ask = () => {
    restart.replaceChildren(h('p', isDaily() ? 'Börja om med dagens torka? Veckan nollställs.' : 'Börja om från år 1? Gården du har nu försvinner.'),
      h('div', knapp('Ja, börja om', () => { const m = G.state?.mode || 'kampanj'; if (m === 'kampanj') G.forget?.(); d.close(); G.start(m); }), knapp('Nej, behåll', () => { idle(); restart.querySelector('button').focus(); })));
    restart.querySelectorAll('button')[1].focus();        // the safe answer
  };
  const idle = () => restart.replaceChildren(knapp('Börja om', ask, { cls: 'bred' }));
  idle();
  const panel = h('article.meny.pf-tra',
    h('h2', { id: 'meny-h' }, inGame ? 'Paus' : 'Inställningar'),
    h('div.pf-dialog-kropp',
      knapp(inGame ? 'Fortsätt' : 'Klar', () => d.close(), { gron: true, cls: 'bred' }),
      h('div.meny-val',
        reglage('m-ljud', 'Ljud', 'ljud', 'ljud'),
        reglage('m-musik', 'Musik', 'musik', 'musik'),
        h('div.meny-rad', h('label', { for: 'm-ror' }, ikon('spela', 'pf-ikon-2'), 'Mindre rörelse'), motion)),
      inGame && restart,
      h('div.meny-lankar',
        inGame && h('button.pf-knapp-lank', { type: 'button', onclick: () => { d.close(); G.quit(); } }, 'Till startskärmen'),
        h('button.pf-knapp-lank', { type: 'button', onclick: om }, 'Om spelet'),
        h('a.pf-knapp-lank', { href: '../' }, 'Till limna.se'))));
  const d = dialog({ name: 'meny', label: 'meny-h', panel, esc: (x) => x.close() });
  return d.done;
}

export function om() {
  const O = G.texts.OM;
  // The text is one paragraph in texts.js; a few sentences at a time reads better on a phone.
  const s = O.text.split(/(?<=\.) (?=[A-ZÅÄÖ])/);
  const parts = [s.slice(0, 1), s.slice(1, 3), s.slice(3)].map((x) => x.join(' ')).filter(Boolean);
  const panel = h('article.om.pf-papper',
    h('h2', { id: 'om-h' }, O.titel),
    h('div.pf-dialog-kropp', parts.map((p) => h('p', p)),
      h('p.om-lankar', h('a.pf-knapp-lank', { href: '../app/' }, 'Testa demo-appen'), h('a.pf-knapp-lank', { href: '../#var-med' }, 'Var med'))),
    h('div.pf-dialog-fot', knapp('Stäng', () => d.close(), { gron: true })));
  const d = dialog({ name: 'om', label: 'om-h', panel, esc: (x) => x.close() });
  return d.done;
}

/* ==== the running order =================================================== */

let pass = 0;                                             // bumped whenever the player leaves, so old sequences stop
function closeAll() { pass++; for (const d of [...open]) d.close(); }

/** Everything that happens before the week plan opens. */
async function monday({ fresh }) {
  const mine = ++pass;
  const { year, week } = where();
  const steps = [];
  if (isDaily()) { if (fresh) steps.push(dagensKort); } else {
    const first = year === 1 && week === 0;
    if (first && fresh) steps.push(brev);
    if (!first && fresh) {
      if (week > 0) steps.push(() => samtal(prat(year, week - 1, 'efter')));
      else steps.push(() => arskort(year));
    }
    // The first watering should come within half a minute, so the paper starts in week two.
    if (!first) steps.push(() => tidning());
    steps.push(() => { const o = see('orders').open; return o?.length ? valjBestallning(o) : null; });
    // In the very first week one line is enough. The rest are said while the week runs.
    if (fresh) steps.push(() => samtal(prat(year, week, 'plan').slice(0, first ? 1 : 9)));
  }
  for (const s of steps) {
    await s();
    if (mine !== pass) return;
  }
  G.emit('visa', 'veckoplan');
}

async function onPhase(to, from) {
  if (!G.state) return;
  if (to === 'plan') return monday({ fresh: from !== null || startedNew });
  if (to === 'spel') { const { year, week } = where(); if (from === 'plan') planTalk(year, week); return; }
  if (to === 'handelse') return handelse();
  clearNotes();
  if (to === 'rapport') {
    const mine = ++pass, { year } = where();
    await samtal(prat(year, 3, 'efter'));
    if (mine === pass) return rapport();
  }
  if (to === 'slut') return slut();
  if (to === 'dagensklar') return dagens();
}

let startedNew = true;

export function mount(root, game) {
  G = game;
  ROOT = root;
  applyFrames();
  root.append(SPOKEN);
  const parts = [title.mount(root, game), shop.mount(root, game)];
  game.on('start', (e) => { closeAll(); clearNotes(); lines = []; startedNew = e?.isNew !== false; });
  game.on('titel', () => { closeAll(); clearNotes(); lines = []; });
  game.on('phase', (p) => {
    const to = p?.to ?? game.state?.phase;
    document.documentElement.dataset.fas = to || '';      // lets the stylesheet hide the clock in winter
    return onPhase(to, p?.from ?? null);
  });
  game.on('tick', (w) => { if (lines.length && game.state?.phase === 'spel') talkTick(w); });
  game.on('event', (ev) => gardsnytt(ev));
  game.on('visa', (name) => {
    if (name === 'meny') meny();
    if (name === 'om') om();
    if (name === 'tidning' && game.state) tidning({ again: true });
    if (name === 'bestallningar' && game.state) visaBestallningar();
  });
  return { refresh() { for (const p of parts) p?.refresh?.(); } };
}

/* ==== printed pictures ==================================================== */
// Small one-off drawings that only exist on paper: the news photo, sacks, pins.

const NEWS_W = 160, NEWS_H = 72;
const PRINT = [PAL.ink, mix(PAL.ink, PAL.cream[1], 0.36), mix(PAL.ink, PAL.cream[1], 0.7), PAL.cream[2]];

/**
 * The front-page photo: this week's sky over this farm, with the pond at its
 * real level. Drawn in grey (0 dark .. 1 light) and printed in four inks with
 * an ordered raster, which is what makes it look like newsprint.
 */
function newsPicture(world, night) {
  const W = NEWS_W, H = NEWS_H, a = new Float32Array(W * H).fill(1);
  const put = (x, y, v) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < W && y < H) a[y * W + x] = v; };
  const rect = (x, y, w, hh, v) => { for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) put(x + i, y + j, typeof v === 'function' ? v(i, j) : v); };
  const disc = (cx, cy, rx, ry, v) => { for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry; if (dx * dx + dy * dy <= 1) put(x, y, typeof v === 'function' ? v(dx, dy, x, y) : v); } };
  const sky = night.sky || 'sol', wet = sky === 'regn' || sky === 'aska';
  const horizon = 35;

  for (let y = 0; y < horizon; y++) for (let x = 0; x < W; x++) put(x, y, (wet ? 0.62 : sky === 'moln' ? 0.8 : 0.9) + (y / horizon) * 0.14);
  if (!wet) {
    disc(128, 13, 13, 13, (dx, dy) => (Math.hypot(dx, dy) > 0.62 ? 0.93 : 1.1));
    for (let k = 0; k < 12; k++) { const t = (k / 12) * Math.PI * 2; for (let d = 11; d < 15; d++) put(128 + Math.cos(t) * d, 13 + Math.sin(t) * d, 0.5); }
  }
  const cloud = (cx, cy, s, v) => { for (const [ox, oy, r] of [[-9, 2, 6], [-2, -2, 8], [7, 0, 7], [14, 3, 5]]) disc(cx + ox * s, cy + oy * s, r * s, r * 0.72 * s, (dx, dy) => v - (dy > 0.2 ? 0.28 : 0)); };
  if (sky === 'sol') cloud(40, 11, 0.6, 1.05);
  if (sky === 'moln') { cloud(112, 14, 1, 1.02); cloud(38, 10, 0.9, 1); cloud(74, 17, 0.6, 1.02); }
  if (wet) { cloud(24, 9, 1.2, 0.5); cloud(66, 6, 1.3, 0.42); cloud(108, 10, 1.3, 0.5); cloud(146, 6, 1.1, 0.42); }

  // far line of trees and hills
  for (let x = 0; x < W; x++) { const t = horizon - 3 - Math.round(2.4 * Math.sin(x / 17) + 1.6 * Math.sin(x / 6.3 + 2)); for (let y = t; y < horizon + 2; y++) put(x, y, 0.52); }
  // ground
  for (let y = horizon; y < H; y++) for (let x = 0; x < W; x++) put(x, y, 0.72 + (noise2(x >> 1, y, 4) - 0.5) * 0.12 + (world.dryness || 0) * 0.14);
  // the church: white tower with a stepped gable
  rect(17, 17, 10, 19, 1); rect(26, 17, 2, 19, 0.45); rect(27, 27, 15, 9, 0.98);
  for (let i = 0; i < 3; i++) rect(18 + i, 14 - i, 8 - i * 2, 1, 1); rect(17, 15, 10, 2, 1); rect(21, 9, 2, 3, 0.1);
  for (let j = 0; j < 6; j++) rect(26 + j, 27 - 6 + j, 16 - j, 1, 0.2);
  rect(26, 26, 17, 1, 0.1); rect(21, 20, 2, 4, 0.1); rect(31, 30, 2, 4, 0.2); rect(36, 30, 2, 4, 0.2);
  // the mill
  for (let j = 0; j < 14; j++) rect(141 - Math.floor(j / 4), 23 + j, 7 + Math.floor(j / 4) * 2, 1, 0.28);
  disc(144.5, 22, 4.5, 3.5, 0.08);
  for (const [dx, dy] of [[1, 0.55], [-0.55, 1], [-1, -0.55], [0.55, -1]]) for (let d = 2; d < 12; d++) { put(144 + dx * d, 21 + dy * d, 0.05); if (d > 4) put(144 + dx * d - dy, 21 + dy * d + dx, 0.75); }
  // farmhouse: whitewash, timber, thatch
  rect(58, 34, 44, 11, (i, j) => (i % 7 === 0 || j === 0 ? 0.08 : 1.1)); rect(102, 34, 2, 11, 0.4);
  for (let j = 0; j < 11; j++) rect(55 + (10 - j) * 0.5, 24 + j, 51 - (10 - j), 1, (i) => 0.5 + (((i * 7 + j * 3) % 5) ? 0 : -0.2) + (j < 2 ? -0.2 : 0));
  rect(55, 35, 51, 1, 0); rect(89, 18, 4, 7, 0.35); rect(88, 17, 6, 1, 0);
  for (const x of [63, 74, 94]) rect(x, 37, 4, 4, 0.12); rect(84, 37, 5, 8, 0.15);
  // red barn, dark in print
  rect(112, 31, 22, 14, (i) => (i % 3 === 0 ? 0.12 : 0.26)); for (let j = 0; j < 7; j++) rect(110 + (6 - j), 24 + j, 26 - (6 - j) * 2, 1, 0.5); rect(110, 31, 26, 1, 0);
  rect(119, 36, 8, 9, 1); rect(122, 36, 1, 9, 0.1);
  disc(50, 34, 7, 8, (dx, dy) => (dx + dy > 0.2 ? 0.12 : 0.36)); rect(49, 41, 2, 5, 0.05);

  // field rows on the right, thinner and broken when it is dry
  for (let k = -3; k < 16; k++) for (let y = 48; y < H; y++) { const x = 104 + k * 5 + (y - 48) * (k - 5) * 0.16; if ((world.dryness || 0) < 0.55 || noise2(x | 0, y, 7) > 0.35) { put(x, y, 0.18); if (y > 58) put(x + 1, y, 0.3); } }
  // the pond, with the bank showing when the level is low
  const lv = Math.max(0, Math.min(1, world.pond?.level ?? 1)), k = 0.45 + 0.55 * lv;
  disc(48, 59, 41, 11, (dx, dy) => (Math.hypot(dx, dy) > 0.95 ? 0.08 : 0.5 + (dy > 0 ? 0.2 : 0)));
  disc(48, 60, 38 * k, 9 * k, (dx, dy, x, y) => ((y % 3 === 0 && noise2(x >> 3, y, 9) > 0.5) ? 1.05 : Math.hypot(dx, dy) > 0.94 ? 0.05 : 0.2 + (y - 52) * 0.012));
  if (lv < 0.45) { for (const cx of [76, 82]) for (let t = 0; t < 16; t++) put(cx + Math.cos(t / 2.5) * 2.6, 57 + Math.sin(t / 2.5) * 2.6, 0); rect(76, 54, 6, 1, 0); rect(81, 51, 1, 4, 0); rect(80, 51, 3, 1, 0); }
  if (world.buoy) { disc(44, 57, 4, 2.6, 1.1); rect(40, 58, 8, 1, 0); rect(44, 49, 1, 7, 0); disc(44.5, 49, 1.6, 1.6, 0); }
  if (wet) for (let n = 0; n < 90; n++) { const x = noise2(n, 1, 3) * W, y = 14 + noise2(n, 2, 3) * 56; for (let d = 0; d < 4; d++) put(x - d * 0.5, y + d, 0.06); }
  if (sky === 'aska') for (const [x, y, w] of [[92, 14, 3], [90, 17, 3], [88, 20, 5], [90, 22, 3], [88, 25, 2], [87, 27, 1]]) rect(x, y, w, 3, 1.2);

  const px = new Px(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const f = Math.max(0, Math.min(3, a[y * W + x] * 3)), i = Math.floor(f);
    px.set(x, y, PRINT[Math.min(3, f - i > bayer(x, y) ? i + 1 : i)]);
  }
  return px.toCanvas();
}

const CONTENT = {
  du: PAL.limna, han: PAL.falu, korn: PAL.straw.slice(1), morot: PAL.orange, potatis: PAL.thatch, sallad: PAL.leaf.slice(1), beta: PAL.pink, raps: PAL.yellow,
};
/** A burlap sack. Big ones grow with `share` (0..1) and carry a coloured band, small ones show the crop on top. */
function sackPicture(share, tone, small = false) {
  const C = CONTENT[tone] || PAL.thatch, B = [PAL.thatch[0], PAL.thatch[1], PAL.straw[1], PAL.thatch[3], PAL.thatch[4], PAL.cream[1]];
  if (small) {
    return new Px(11, 12).text(0, 0, [
      '...kkkkk...',
      '..kccdckk..',
      '.kcdcccdck.',
      '.klllllmmk.',
      '..kmmmmdk..',
      '.kllmmmmdk.',
      'kllmmmmmddk',
      'klmmmmmmddk',
      'klmmmmmmddk',
      'klmmmmmdddk',
      '.kmmmmdddk.',
      '..kkkkkkk..'], { k: PAL.ink, c: C[3], d: C[2], l: B[5], m: B[4] }).toCanvas();
  }
  const W = 40, H = 42, px = new Px(W, H), k = Math.max(0, Math.min(1, share));
  const hh = Math.round(14 + 19 * k), w = 20 + 14 * k, top = H - 2 - hh, mid = W / 2;
  // Narrow at the string, quickly round, heaviest low down, and it sags a little where it stands.
  const half = (t) => (w / 2) * (t < 0.3 ? 0.42 + 0.5 * Math.sqrt(t / 0.3) : 0.92 + 0.08 * Math.sin((t - 0.3) * 2.6) - (t > 0.9 ? 0.05 : 0));
  for (let y = 0; y < hh; y++) {
    const t = y / (hh - 1), r = half(t);
    for (let x = Math.round(mid - r); x < Math.round(mid + r); x++) {
      const u = (x + 0.5 - mid) / r, weave = (x + y) % 3 === 0 && (x - y) % 2 === 0 ? 0.4 : 0;
      const fold = t < 0.34 && Math.abs(u * 5 % 2) < 0.5 ? 0.7 : 0;
      px.set(x, top + y, B[Math.max(1, Math.min(5, Math.round(4.1 - Math.max(0, u + 0.25) * 2 - t * 0.7 - weave - fold)))]);
    }
  }
  // the tuft above the string, with two ears
  px.text(mid - 6, top - 6, ['.l.......l..', 'lml.ll..lmd.', '.lmllmllmd..', '..lmmlmmd...', '...lmmmd....', '...rrrrs....'], { l: B[5], m: B[4], d: B[2], r: PAL.falu[2], s: PAL.falu[1] });
  // a sewn-on label in the owner's colour
  const ly = Math.round(top + hh * 0.46), lh = Math.max(5, Math.round(hh * 0.3)), lw = Math.round(w * 0.46);
  px.rect(mid - (lw >> 1), ly, lw, lh, (i, j) => ((i === 0 || j === 0 || i === lw - 1 || j === lh - 1) ? ((i + j) % 2 ? C[1] : C[3]) : C[2]));
  px.outline();
  return px.toCanvas();
}

/** The horn in the masthead. */
function hornPicture() {
  const I = PAL.ink, B = PAL.gold[1], L = PAL.gold[2], D = PAL.gold[0];
  return new Px(26, 16).text(0, 0, [
    '......kkkkkkkk........kk..',
    '....kkbbbbbbbbkk.....kbk..',
    '...kbbkkkkkkkkbbk...kbbk..',
    '..kbkk........kkbkkkbbbk..',
    '..kbk...........kllbbbbk..',
    '.kbk...........klllbbbdk..',
    '.kbk........kkkllllbbbdk..',
    '.kbk......kklllllbbbbddk..',
    'kkkkkkkkkkllllbbbbbbbddk..',
    'klllllllllbbbbbbbkkkbddk..',
    'kkkkkkkkkkkkkkkkkbk.kddk..',
    '..kbk...........kbk..kdk..',
    '..kbkk........kkbk....kk..',
    '...kbbkkkkkkkkbbk.........',
    '....kkbbbbbbbbkk..........',
    '......kkkkkkkk............'], { k: I, b: B, l: L, d: D }).toCanvas();
}

/** Somebody put a cup down on the letter. */
function ringPicture() {
  const px = new Px(44, 40), c = PAL.wood[3];
  for (let y = 0; y < 40; y++) for (let x = 0; x < 44; x++) {
    const d = Math.hypot((x - 21) / 1.05, y - 19), t = Math.atan2(y - 19, x - 21), edge = 16.4 + Math.sin(t * 3) * 0.6;
    if (Math.abs(d - edge) < 1.2 && noise2(Math.round(t * 9), 0, 2) > 0.18) px.set(x, y, c + '88');
    else if (Math.abs(d - edge + 2) < 1 && noise2(x, y, 5) > 0.55) px.set(x, y, c + '44');
  }
  px.set(40, 33, c + '66').set(41, 33, c + '66').set(41, 34, c + '66').set(38, 37, c + '44');
  return px.toCanvas();
}

function pinPicture(i) {
  const C = [PAL.red, PAL.blue, PAL.green][i % 3];
  return new Px(9, 11).text(0, 0, ['..kkkkk..', '.kwllmdk.', '.klllmdk.', '.kllmmdk.', '.kmmmddk.', '..kkkkk..', '...kmk...', '....k....', '....s....', '...ss....', '..ss.....'],
    { k: PAL.ink, w: PAL.white[5], l: C[3], m: C[2], d: C[1], s: PAL.ink + '55' }).toCanvas();
}
