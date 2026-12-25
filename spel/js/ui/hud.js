// The signs over the farm: pond gauge, clock, speed. Also the small toolbox that
// the plan, the field panel and the tutorial share (DOM helpers, soil textures,
// pond drawings, map insets), so all four draw water and soil the same way.

import { icon } from '../gfx/icons.js';
import { PAL } from '../gfx/palette.js';
import { Px, bayer, makeCanvas, noise2 } from '../gfx/px.js';

// ---- DOM helpers ---------------------------------------------------------------

/** el('button.pf-knapp.x', { onclick, 'aria-label': '…' }, ...children) */
export function el(tag, props = {}, ...kids) {
  const [name, ...cls] = tag.split('.');
  const e = document.createElement(name || 'div');
  if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat().filter((k) => k != null && k !== false));
  return e;
}
// Writes only when something changed: the HUD runs several times a second.
export const text = (e, s) => { s = String(s); if (e.textContent !== s) e.textContent = s; };
export const attr = (e, k, v) => { if (v == null || v === false) { if (e.hasAttribute(k)) e.removeAttribute(k); } else if (e.getAttribute(k) !== String(v)) e.setAttribute(k, v); };
export const show = (e, on) => { if (e.hidden === !!on) e.hidden = !on; };

/** An icon in its own canvas (icon() hands out one shared canvas per name). sure < 1 thins it out. */
export function ic(name, scale = 0, cls = '') {
  const c = makeCanvas(16, 16);
  c.setAttribute('aria-hidden', 'true');
  const s = el('span.pf-ikon' + (scale ? `.pf-ikon-${scale}` : '') + (cls ? '.' + cls : ''), {}, c);
  setIc(s, name);
  return s;
}
export function setIc(span, name, sure = 1) {
  const key = name + '|' + Math.round(sure * 8);
  if (span.dataset.ikon === key) return span;
  span.dataset.ikon = key;
  const g = span.firstChild.getContext('2d');
  g.clearRect(0, 0, 16, 16);
  g.drawImage(icon(name), 0, 0);
  // An uncertain forecast is drawn with missing pixels. That is the whole idea of a forecast.
  if (sure < 0.95) for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (bayer(x, y) > 0.3 + sure * 0.7) g.clearRect(x, y, 1, 1);
  return span;
}

export const komma = (n) => String(Math.round(n * 10) / 10).replace('.', ',');
export const kr = (n) => Math.round(n).toLocaleString('sv-SE').replace(/\s/g, ' ') + ' kr';
export const givor = (p) => (p.exact ?? p.givor != null) ? komma(p.givor) : p.lo === p.hi ? String(p.lo) : `${p.lo}–${p.hi}`;
export const DAGAR = ['Måndag', 'Tisdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lördag', 'Söndag'];
export const klocka = (h) => { const m = Math.round((h % 24) * 12) * 5 % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
export const lugn = (game) => !!(game.reduced || game.settings?.mindreRorelse || matchMedia('(prefers-reduced-motion: reduce)').matches);
export const play = (game, name) => { try { game.audio?.play(name); } catch { /* sound is never worth a crash */ } };

// Every panel reports what it covers; the map gets the sum of it.
const covered = new Map();
let sent = '';
export function setInset(game, who, box) {
  if (box) covered.set(who, box); else covered.delete(who);
  const sum = { top: 0, right: 0, bottom: 0, left: 0 };
  for (const b of covered.values()) for (const k in sum) sum[k] = Math.max(sum[k], Math.round(b[k] || 0));
  const key = JSON.stringify(sum);
  if (key !== sent) { sent = key; game.scene?.setInsets?.(sum); }
}

// ---- pixel art shared by the planning UI ------------------------------------------

// 20 x 20 px, tiles seamlessly. Four steps of brightness, so the state also reads
// without colour, plus a sign of its own for the extremes: cracks and puddles.
// Dry clay breaks into plates: the borders between points strewn on a torus, so
// the tile (twice as wide as the others) still meets itself.
function cracks(p, size, colour) {
  const n = 4, step = size / n, pts = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) pts.push([(i + 0.5 * (j % 2) + 0.1 + noise2(i, j, 31) * 0.7) * step, (j + 0.1 + noise2(i, j, 57) * 0.7) * step]);
  const wrap = (d) => Math.abs(((d % size) + size * 1.5) % size - size / 2);
  const owner = (x, y) => { let best = 1e9, at = 0; pts.forEach(([a, b], i) => { const d = Math.hypot(wrap(x - a), wrap(y - b)); if (d < best) { best = d; at = i; } }); return at; };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (owner(x, y) !== owner(x + 1, y) || owner(x, y) !== owner(x, y + 1)) p.set(x, y, colour);
}
function soilTile(kind) {
  const size = kind === 'torr' ? 40 : 20, p = new Px(size, size);
  const D = PAL.soilDry, W = PAL.soilWet, S = PAL.straw;
  const [hi, base, lo] = { torr: [PAL.path[4], D[4], D[3]], grans: [D[3], D[2], D[1]], bra: [W[4], W[3], W[2]], blot: [W[2], W[1], W[0]], mogen: [S[4], S[3], S[2]] }[kind];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const f = y % 5, n = noise2(x, y, 7);
    p.set(x, y, f === 0 && n > 0.25 ? hi : f === 4 || (f === 3 && n > 0.7) ? lo : base);
  }
  if (kind === 'torr') cracks(p, size, D[1]);
  if (kind === 'blot') for (const [cx, cy, rx] of [[5, 7, 4], [15, 16, 4]]) p.ellipse(cx, cy, rx, 2, (dx, dy) => (dy < -0.3 ? PAL.water[3] : PAL.water[1]));   // darker than the drops, which lie on top
  if (kind === 'mogen') for (const [x, y] of [[2, 2], [7, 4], [12, 1], [17, 5], [4, 10], [10, 11], [15, 12], [1, 16], [8, 17], [13, 18]]) for (let i = 0; i < 5; i++) p.set((x + (i > 3 ? 1 : 0)) % 20, (y + i) % 20, i < 2 ? S[4] : S[1]);
  return p;
}
const DROP = ['...oo...', '..obbo..', '..obbo..', '.obbbbo.', '.oblbbo.', 'oblbbbbo', 'oblbbbdo', 'obbbbddo', '.obbddo.', '..oooo..'];
const dropArt = () => new Px(8, 10).text(0, 0, DROP, { o: PAL.ink, b: PAL.water[4], l: PAL.water[5], d: PAL.water[3] });
function flowerArt() {
  return new Px(7, 7).text(0, 0, ['..ooo..', '.owwwo.', 'owwgwwo', 'owgggwo', 'owwgwwo', '.owwwo.', '..ooo..'], { o: PAL.ink, w: PAL.pink[4], g: PAL.gold[2] });
}
// Water that the soil would not take: a stream along the bottom edge. Seamless
// sideways, so the stylesheet can let it run off.
function runoffArt() {
  const p = new Px(20, 6), W = PAL.water, top = [2, 1, 1, 0, 0, 1, 1, 2, 2, 2, 1, 1, 0, 0, 0, 1, 2, 2, 2, 2];
  for (let x = 0; x < 20; x++) for (let y = top[x]; y < 6; y++) p.set(x, y, y === top[x] ? PAL.ink : y === top[x] + 1 ? W[5] : (x + y * 3) % 9 < 2 ? W[5] : W[4]);
  return p;
}
// Three frames side by side: drops flying outward.
function splashArt() {
  const p = new Px(60, 20), w = PAL.water;
  [[[10, 12], 4], [[10, 11], 7], [[10, 12], 9]].forEach(([[cx, cy], r], f) => {
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * (1.08 + i * 0.168), x = Math.round(cx + Math.cos(a) * r) + f * 20, y = Math.round(cy + Math.sin(a) * r * 0.9 + f * f);
      p.set(x, y, w[5]); if (f < 2) p.set(x, y + 1, w[4]);
    }
  });
  return p;
}
const HAND = ['....oo........', '...owwo.......', '...owwo.......', '...owwo.......', '...owwooo.....', '...owwowwooo..', '...owwowwowwo.', '.ooowwowwowwoo', 'owwowwwwwwwowo', 'owwowwwwwwwwwo', '.owwwwwwwwwwwo', '..owwwwwwwwwso', '..owwwwwwwwso.', '...owwwwwwsso.', '...osssssssso.', '...rrrrrrrrrr.', '...rrrrrrrrrr.'];
export function handArt(down) {
  const rows = down ? [...HAND].reverse() : HAND;
  return new Px(14, HAND.length).text(0, 0, rows, { o: PAL.ink, w: PAL.skin[3], s: PAL.skin[2], r: PAL.limna[3] }).toCanvas();
}
let artDone = false;
/** Puts the textures on :root as --jord-* etc. Built once, about 2 ms. */
export function planArt() {
  if (artDone) return;
  artDone = true;
  const url = (p) => `url(${p.toCanvas().toDataURL()})`, s = document.documentElement.style;
  for (const k of ['torr', 'grans', 'bra', 'blot', 'mogen']) s.setProperty('--jord-' + k, url(soilTile(k)));
  s.setProperty('--droppe', url(dropArt()));
  s.setProperty('--blomma', url(flowerArt()));
  s.setProperty('--rinner', url(runoffArt()));
  s.setProperty('--plask', url(splashArt()));
  const fog = new Px(4, 4);                                       // thin checker for "not sure"
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2 === 0) fog.set(x, y, PAL.cream[0]);
  s.setProperty('--oviss', url(fog));
}

/** Is there water at this pixel? lo/hi = the span of possible surfaces. Dithered in between, never a clean lie. */
// (the thresholds keep some dots at the top and some holes at the bottom of the band)
const wet = (x, y, yLo, yHi, shift) => y >= yLo || (y >= yHi && bayer(x + shift, y) < 0.12 + 0.76 * ((y - yHi) / Math.max(1, yLo - yHi)));

/** The pond in cross-section, for the wooden sign. */
function drawPond(c, { exact, level01, lo01, hi01 }, tick) {
  const { width: w, height: h } = c, p = new Px(w, h), rim = 3, deep = h - rim - 2, W = PAL.water, M = PAL.mud;
  const at = (l) => rim + Math.round((1 - Math.max(0, Math.min(1, l))) * deep);
  const yLo = at(exact ? level01 : lo01), yHi = at(exact ? level01 : hi01);
  for (let x = 0; x < w; x++) {
    const d = (x + 0.5 - w / 2) / (w / 2 - 1.5), bed = Math.abs(d) >= 1 ? 0 : rim + Math.round(deep * Math.pow(1 - d * d, 0.45));
    for (let y = 0; y < h; y++) {
      if (y >= bed) { if (y >= rim - 1) p.set(x, y, y === rim - 1 ? PAL.grass[4] : y === rim ? PAL.grass[2] : y === bed ? M[3] : noise2(x, y, 3) > 0.85 ? M[2] : M[1]); continue; }
      if (y < rim) continue;
      if (!wet(x, y, yLo, yHi, tick)) { p.set(x, y, PAL.ink); continue; }
      const k = (y - yHi) / (h - yHi);
      p.set(x, y, exact && y === yHi ? W[5] : k < 0.25 ? W[4] : k < 0.6 ? W[3] : W[2]);
    }
  }
  if (exact) p.text(Math.round(w / 2) - 2, yHi - 3, ['.yy.', '.yy.', 'wwww', '.tt.'], { y: PAL.gold[2], w: PAL.white[5], t: PAL.limna[3] });
  const g = c.getContext('2d');
  g.clearRect(0, 0, w, h);
  g.drawImage(p.toCanvas(), 0, 0);
}

/**
 * The week's water line: seven steps, one per night. nights = see.plan().nights.
 * Fuzzy without a buoy, crisp with one, brick red where it runs short.
 */
export function drawWeekPond(c, nights, cap, artW, artH, tick = 0) {
  if (c.width !== artW || c.height !== artH) { c.width = artW; c.height = artH; }
  const p = new Px(artW, artH), W = PAL.water, A = PAL.alarm, top = 2, deep = artH - top - 2;
  const at = (l) => top + Math.round((1 - Math.max(0, Math.min(1, l))) * deep);
  const col = (x) => Math.min(6, Math.floor((x + 0.5) / artW * 7));
  const lv = nights.map((n) => { const a = n.pondAfter, ex = a.givor != null; return { ex, lo: at(ex ? a.level01 : a.lo / cap), hi: at(ex ? a.level01 : a.hi / cap), short: a.short, past: n.past }; });
  for (let x = 0; x < artW; x++) {
    const i = col(x), l = lv[i], prev = lv[i - 1], edge = i > 0 && col(x - 1) !== i;
    for (let y = 0; y < artH; y++) {
      const bed = y >= artH - 2;
      if (bed) { p.set(x, y, y === artH - 2 ? PAL.mud[2] : PAL.mud[1]); continue; }
      if (wet(x, y, l.lo, l.hi, tick)) {
        const k = (y - l.hi) / Math.max(4, artH - l.hi);
        p.set(x, y, l.short ? A[y - l.lo < 2 ? 1 : 0] : k < 0.3 ? W[3] : W[2]);
      } else p.set(x, y, l.short ? (bayer(x, y) < 0.25 + 0.75 * (y / artH) ? A[0] : PAL.falu[0]) : PAL.soilWet[1]);
      if (l.ex && y === l.lo) p.set(x, y, l.short ? A[2] : W[5]);
      // riser of the step, only where the level is known
      if (edge && l.ex && prev.ex && y > Math.min(l.lo, prev.lo) && y < Math.max(l.lo, prev.lo)) p.set(x, y, l.short ? A[2] : W[5]);
    }
    if (l.short) for (let y = Math.min(l.lo, artH - 4); y < Math.min(l.lo, artH - 4) + 2; y++) p.set(x, y, A[2]);
  }
  const g = c.getContext('2d');
  g.clearRect(0, 0, artW, artH);
  g.drawImage(p.toCanvas(), 0, 0);
}

// ---- the signs -------------------------------------------------------------------

export function mount(root, game) {
  planArt();
  const see = () => game.sim.see;

  // left sign: the pond
  const pondArt = makeCanvas(32, 19), pondNum = el('b.pf-siffra'), pondUnit = el('span.hud-enhet', {}, 'givor'), trend = ic('ner', 1, 'hud-trend');
  const pond = el('button.hud-skylt.hud-damm', { type: 'button', 'data-tips': 'damm', onclick: () => { play(game, 'klick'); game.scene.focus({ pond: true }); } },
    pondArt, el('span.hud-damm-tal', {}, el('span.hud-damm-rad', {}, pondNum, trend), pondUnit));

  // middle sign: time, wind, coffee
  const day = el('span.hud-dag'), clock = el('b.pf-siffra'), month = el('span.hud-manad');
  const windIc = ic('vind', 1), wind = el('span.pf-siffra'), windBox = el('span.hud-vind', {}, windIc, wind), cups = el('span.hud-kaffe', { role: 'img' });
  const time = el('div.hud-skylt.hud-tid', {}, el('div.hud-rad', {}, day, clock, month), el('div.hud-rad', {}, windBox, cups));

  const menu = el('button.hud-skylt.hud-meny', { type: 'button', 'aria-label': 'Meny', onclick: () => { play(game, 'klick'); game.emit('visa', 'meny'); } }, ic('meny', 2));

  const moneyT = el('span.pf-siffra'), dropsT = el('span.pf-siffra');
  const purse = el('div.hud-smatt', {}, el('span.hud-lapp', { title: 'Pengar' }, ic('kr', 1), moneyT), el('span.hud-lapp', { title: 'Droppar' }, ic('droppe', 1), dropsT));

  // Alarm from the buoy. One at a time, and it goes away when you have read it.
  const alarmT = el('span'), read = new Set();
  let alarmId = null;
  const alarm = el('button.hud-larm', { type: 'button', onclick: () => { read.add(alarmId); game.scene.focus({ pond: true }); refresh(); } }, ic('varning', 1), alarmT, ic('kryss', 1));
  const alarmBox = el('div.hud-larmrad', { role: 'status' }, alarm);

  // bottom: what is happening, speed, plan
  const now = el('p.hud-nu');
  const speeds = [[0, 'paus', 'Paus'], [1, 'fart1', 'Vanlig fart'], [2, 'fart2', 'Dubbel fart'], [4, 'fart4', 'Fyrdubbel fart']].map(([n, i, label]) => {
    const b = el('button.pf-knapp.pf-knapp-liten', { type: 'button', 'aria-label': label, 'data-fart': n, onclick: () => { play(game, 'klick'); game.setSpeed(n === 0 && game.speed === 0 ? last || 1 : n); refresh(); } }, ic(i, 2));
    return b;
  });
  let last = 1;
  const planBtn = el('button.pf-knapp.pf-knapp-gron.hud-plan', { type: 'button', 'data-tips': 'planknapp', onclick: () => { play(game, 'oppna'); game.emit('visa', 'veckoplan'); } }, ic('plan', 2), el('span', {}, 'Planen'), el('span.hud-nytt', { hidden: true }, 'Ny prognos'));
  const bottom = el('div.hud-nere', {}, now, el('div.hud-knappar', {}, el('div.hud-fart', { role: 'group', 'aria-label': 'Tidens fart' }, speeds), planBtn));

  const top = el('div.hud', { role: 'group', 'aria-label': 'Läget på gården' }, pond, time, menu, purse, alarmBox);
  root.append(top, bottom);

  let cupKey = '', pondKey = '', beat = 0;
  function refresh() {
    const st = game.state;
    const h = st ? see().hud(st) : null;
    show(top, !!h);
    show(bottom, !!h && h.phase === 'spel');
    if (!h) { setInset(game, 'hud', null); return; }

    const p = h.pond;
    text(pondNum, givor(p));
    show(trend, p.exact && p.trend);
    if (p.trend) setIc(trend, p.trend > 0 ? 'upp' : 'ner');
    attr(pond, 'aria-label', (p.exact ? `Dammen: ${komma(p.givor)} givor. ` : `Dammen: mellan ${p.lo} och ${p.hi} givor, ${p.word}. `) + 'Visa den på gården.');
    const shift = p.exact || lugn(game) ? 0 : Math.floor(beat / 6) % 4, k = [p.exact, p.level01?.toFixed(2), p.lo01?.toFixed(2), p.hi01?.toFixed(2), shift].join();
    if (k !== pondKey) { pondKey = k; drawPond(pondArt, p, shift); }

    text(day, h.dayName[0].toUpperCase() + h.dayName.slice(1));
    text(clock, h.clock);
    text(month, h.month);
    setIc(windIc, h.rain ? 'regn' : 'vind');
    text(wind, `${Math.round(h.wind.now)} m/s`);
    attr(windBox, 'data-blaser', h.wind.windy);
    attr(windBox, 'title', h.wind.windy ? 'Det blåser. Vattnet hamnar ojämnt.' : 'Lugnt nog att vattna.');
    const ck = h.coffee.left + '/' + h.coffee.max;
    if (ck !== cupKey) {
      cupKey = ck;
      cups.replaceChildren(...Array.from({ length: h.coffee.max }, (_, i) => ic(i < h.coffee.left ? 'kaffe' : 'kaffe-tom', 1)));
      attr(cups, 'aria-label', `Kaffe: ${h.coffee.left} av ${h.coffee.max} koppar kvar`);
    }
    text(moneyT, kr(h.kr));
    text(dropsT, h.drops);

    let a = (p.alarms || []).find((x) => !read.has(x.id));
    if (['rapport', 'vinter', 'slut'].includes(p.phase || game.state?.phase)) a = null;   // nothing left to do about it this year
    show(alarmBox, !!a);
    if (a) { alarmId = a.id; text(alarmT, a.text); }

    if (game.speed) last = game.speed;
    for (const b of speeds) { const on = +b.dataset.fart === game.speed; attr(b, 'aria-pressed', on); b.classList.toggle('nere', on); }
    setIc(speeds[0].firstChild, game.speed === 0 ? 'spela' : 'paus');
    attr(speeds[0], 'aria-label', game.speed === 0 ? 'Fortsätt' : 'Paus');
    show(now, !!h.now);
    if (h.now) text(now, h.now);
    show(planBtn.lastChild, h.forecastChanged);
    layout();
  }
  // Small signs over the fields that want something. Not more than one per field.
  let marks = '';
  function mark() {
    const on = ['plan', 'spel'].includes(game.state && see().hud(game.state).phase);
    const list = on ? see().fields(game.state).filter((f) => f.owned).flatMap((f) => (f.ripe ? [{ field: f.id, icon: 'lie', bounce: true }]
      : !f.crop && f.canSow.some((c) => !c.disabled) ? [{ field: f.id, icon: 'fro', bounce: false }] : f.crop && f.dry === 2 ? [{ field: f.id, icon: 'droppe-tom', bounce: false }] : [])) : [];
    const k = JSON.stringify(list);
    if (k !== marks) { marks = k; game.scene.setMarkers(list); }
  }
  function layout() {
    const r = time.getBoundingClientRect();
    setInset(game, 'hud', { top: r.bottom + 4 });
  }
  for (const t of ['change', 'phase', 'fart']) game.on(t, refresh);
  for (const t of ['change', 'phase']) game.on(t, mark);
  setInterval(() => { beat++; if (!document.hidden && game.state) { refresh(); if (beat % 8 === 0) mark(); } }, 120);
  refresh();
  return { refresh };
}
