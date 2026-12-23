// The title: a hand-drawn logotype over the living farm, and a wooden sign with
// the ways in. The dot over the i in "Sista" is the last drop. It swells, runs
// down the i, falls and lands in "droppen", whose letters are vessels with a
// little water left in them.

import { Px, noise2 } from '../gfx/px.js';
import { PAL } from '../gfx/palette.js';
import { h, ikon, knapp, dialog, setVal, om, ljud } from './screens.js';

/* ==== the logotype ======================================================== */

const GLYPH = {
  S: ['..#########..', '.###########.', '#############', '#############', '#####...#####', '####.....####', '#####........', '##########...', '############.', '.############', '...##########', '........#####', '####.....####', '#####...#####', '#############', '#############', '.###########.', '..#########..'],
  i: ['#####', '#####', '#####', '#####', '#####', '#####', '#####', '#####', '#####', '#####', '#####', '#####', '#####'],
  s: ['.##########.', '############', '############', '####....####', '####........', '##########..', '############', '..##########', '........####', '####....####', '############', '############', '.##########.'],
  t: ['.#####...', '.#####...', '.#####...', '.#####...', '.#####...', '#########', '#########', '#########', '.#####...', '.#####...', '.#####...', '.#####...', '.#####...', '.#####.##', '.########', '.########', '..######.'],
  a: ['.##########..', '############.', '############.', '####...#####.', '.......#####.', '.###########.', '############.', '############.', '####...#####.', '####...#####.', '#############', '#############', '.######.#####'],
  d: ['.......#####', '.......#####', '.......#####', '.......#####', '.......#####', '.......#####', '.###########', '############', '############', '#####..#####', '####....####', '####....####', '####....####', '####....####', '####....####', '#####..#####', '############', '############', '.###########'],
  r: ['####.####.', '##########', '##########', '######.###', '#####.....', '#####.....', '#####.....', '#####.....', '#####.....', '#####.....', '#####.....', '#####.....', '#####.....'],
  o: ['..#########..', '.###########.', '#############', '#####...#####', '####.....####', '####.....####', '####.....####', '####.....####', '####.....####', '#####...#####', '#############', '.###########.', '..#########..'],
  p: ['###########.', '############', '############', '#####..#####', '####....####', '####....####', '####....####', '####....####', '####....####', '#####..#####', '############', '############', '###########.', '#####.......', '#####.......', '#####.......', '#####.......', '#####.......'],
  e: ['..########..', '.##########.', '############', '#####..#####', '####....####', '############', '############', '############', '####........', '#####...####', '############', '.##########.', '..########..'],
  n: ['####.######.', '############', '############', '#####..#####', '#####..#####', '#####..#####', '#####..#####', '#####..#####', '#####..#####', '#####..#####', '#####..#####', '#####..#####', '#####..#####'],
};

export const LOGO_W = 108, LOGO_H = 59;
const X1 = 20, Y1 = 9, X2 = 6, Y2 = 34;                    // top of the x-height box of each line
const PUT = { S: -5, t: -4, d: -6 };                       // letters that start above the x-height

function word(text, x, y) {
  const m = new Px(LOGO_W, LOGO_H), at = [];
  for (const ch of text) {
    const g = GLYPH[ch];
    g.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') m.set(x + i, y + (PUT[ch] || 0) + j, PAL.ink); });
    at.push({ x, w: g[0].length });
    x += g[0].length + 2;
  }
  return { m, at };
}

/** Letters stand 3 px proud of the ground: a dark side below, then one ink line around everything. */
function raised(mask, side) {
  const o = new Px(LOGO_W, LOGO_H);
  for (let y = 0; y < LOGO_H; y++) for (let x = 0; x < LOGO_W; x++) if (mask.has(x, y)) for (let d = 1; d <= 3; d++) o.set(x, y + d, side);
  for (let y = 0; y < LOGO_H; y++) for (let x = 0; x < LOGO_W; x++) if (mask.has(x, y)) o.set(x, y, side);
  return o.outline(PAL.ink);
}

function buildLogo() {
  const sista = word('Sista', X1, Y1 + 5), drop = word('droppen', X2, Y2 + 2);
  const base = new Px(LOGO_W, LOGO_H);
  base.blit(raised(drop.m, PAL.limna[1]), 0, 0);
  base.blit(raised(sista.m, PAL.wood[1]), 0, 0);
  // "Sista": old planks, lit from the upper left, with grain, a crack and two nails per letter
  const W = PAL.wood;
  sista.m.map((x, y) => {
    const top = !sista.m.has(x, y - 1), left = !sista.m.has(x - 1, y), low = !sista.m.has(x, y + 1), right = !sista.m.has(x + 1, y);
    const plank = Math.floor((y - Y1) / 5), grain = noise2(x >> 2, y, plank * 7 + 3);
    let c = plank % 2 ? 4 : 5;
    if ((y - Y1) % 5 === 4) c -= 2; else if (grain > 0.78) c -= 1;
    if (top || left) c = 5;
    if (low || right) c = Math.min(c, 3);
    base.set(x, y, W[Math.max(2, c)]);
  });
  for (const { x, w } of sista.at) { base.set(x + 2, Y1 + 15, W[1]); if (w > 6) base.set(x + w - 3, Y1 + 15, W[1]); }
  // One bright line on top of the glass letters; the water itself is painted every frame.
  const glass = drop.m;
  const i = sista.at[1], o = drop.at[2];
  return { base: base.toCanvas(), glass, dropX: i.x + (i.w >> 1), dotY: Y1 + 1, feetY: Y1 + 19, landY: Y2 + 1, oX: o.x + (o.w >> 1), oW: o.w };
}

const DROP = [
  ['.k.', 'kwk', 'kbk', '.k.'],
  ['..k..', '.kwk.', 'kwbbk', 'kbbdk', '.kkk.'],
  ['...k...', '..kwk..', '.kwbbk.', 'kwwbbbk', 'kwbbbdk', 'kbbbddk', '.kbddk.', '..kkk..'],
];
const DROP_INK = { k: PAL.ink, w: PAL.water[5], b: PAL.water[4], d: PAL.water[3] };
const drawDrop = (px, x, y, size) => { const r = DROP[size]; px.text(x - (r[0].length >> 1), y - r.length + 1, r, DROP_INK); };

const CYCLE = 5.2;                                        // seconds from one drop to the next
const FALL = 2.9, LAND = 3.25;

/** Paints the logotype at time t. still = one good frame for reduced motion. */
function paintLogo(ctx, L, t, still) {
  const s = still ? 1.9 : t % CYCLE;
  const px = new Px(LOGO_W, LOGO_H);
  const since = s >= LAND ? s - LAND : s + CYCLE - LAND;  // time since the last splash
  const calm = Math.exp(-since * 1.3);
  const W = PAL.water, bottom = Y2 + 20;
  // The level jumps when the drop lands and then slowly sinks: there is never quite enough.
  const level = Y2 + 8.4 - 2.4 * Math.exp(-since * 0.7);
  L.glass.map((x, y) => {
    const d = Math.abs(x - L.oX);
    const wave = Math.sin(x * 0.42 + t * 2.1) * 0.55 + (still ? 0 : Math.sin(d * 0.55 - since * 11) * 2.2 * calm * Math.exp(-d * 0.03) * Math.min(1, since * 6));
    const surf = level + wave, g = L.glass;
    const lit = !g.has(x, y - 1) || !g.has(x - 1, y), dark = !g.has(x, y + 1) || !g.has(x + 1, y);
    let c;
    if (y < surf - 0.5) c = lit ? PAL.white[5] : dark ? PAL.cream[0] : PAL.cream[2];
    else if (y < surf + 0.6) c = W[5];
    else { const f = (y - level) / (bottom - level); c = lit ? W[4] : dark ? W[2] : f < 0.42 ? W[4] : f < 0.5 && (x + y) % 2 ? W[4] : W[3]; }
    px.set(x, y, c);
    return undefined;
  });
  // the drop: swells as the dot of the i, runs down the letter, falls
  const X = L.dropX;
  if (s < 0.5 && !still) drawDrop(px, X, L.dotY, 0);
  else if (s < 1.0 && !still) drawDrop(px, X, L.dotY + 1, 1);
  else if (s < 2.1) drawDrop(px, X, L.dotY + 2, 2);
  else if (s < FALL) drawDrop(px, X, L.dotY + 2 + Math.round(((s - 2.1) / (FALL - 2.1)) ** 2 * (L.feetY - L.dotY)), 2);
  else if (s < LAND) drawDrop(px, X, L.feetY + 2 + Math.round(((s - FALL) / (LAND - FALL)) ** 2 * (L.landY - L.feetY)), 1);
  if (!still && since < 0.55) {
    for (const [vx, vy] of [[-15, -30], [-8, -40], [8, -42], [15, -28], [-22, -16], [22, -18]]) {
      const x = L.oX + vx * since, y = L.landY + vy * since + 95 * since * since;
      px.set(x, y, W[5]).set(x, y + 1, W[4]).set(x - 1, y, PAL.ink).set(x + 1, y, PAL.ink).set(x, y - 1, PAL.ink).set(x, y + 2, PAL.ink);
    }
  }
  ctx.clearRect(0, 0, LOGO_W, LOGO_H);
  ctx.drawImage(L.base, 0, 0);
  ctx.drawImage(px.toCanvas(), 0, 0);
}

let logo = null;
/** The animated logotype as a canvas element. stop() ends its loop. */
export function logotype(reduced = () => false) {
  logo ||= buildLogo();
  const c = h('canvas.logga', { width: LOGO_W, height: LOGO_H, role: 'img', 'aria-label': 'Sista droppen' });
  const ctx = c.getContext('2d');
  let on = true, last = 0;
  const t0 = performance.now();
  const loop = (now) => {
    if (!on) return;
    requestAnimationFrame(loop);
    if (now - last < 66) return;                          // 15 frames a second is plenty for pixels
    last = now;
    if (reduced() && c.dataset.still) return;
    paintLogo(ctx, logo, (now - t0) / 1000, reduced());
    c.dataset.still = reduced() ? '1' : '';
  };
  paintLogo(ctx, logo, 0.9, true);
  requestAnimationFrame(loop);
  return { el: c, stop() { on = false; } };
}

/* ==== the screen ========================================================== */

export function mount(root, game) {
  let el = null, mark = null;
  let before = { ljud: 0.8, musik: 0.6 };                 // what "sound on" goes back to

  const soundOff = () => !(game.settings?.ljud || game.settings?.musik);
  function soundButton() {
    const b = knapp('', () => {
      if (soundOff()) { setVal('ljud', before.ljud); setVal('musik', before.musik); ljud('klick'); }
      else { before = { ljud: game.settings.ljud, musik: game.settings.musik }; setVal('ljud', 0); setVal('musik', 0); }
      draw();
    }, { cls: 'pf-knapp-liten' });
    const draw = () => { b.replaceChildren(ikon(soundOff() ? 'ljud-av' : 'ljud', 'pf-ikon-2'), h('span', 'Ljud')); b.setAttribute('aria-pressed', String(!soundOff())); };
    draw();
    return b;
  }

  /** A new farm replaces the saved one, so ask first when there is one. */
  function fresh(save) {
    if (!save) return game.start('kampanj');
    const panel = h('article.fraga.pf-papper',
      h('h2', { id: 'ny-h' }, 'Börja från år 1?'),
      h('p', `Gården du har nu är på år ${save.year}. Den försvinner om du börjar om.`),
      h('div.pf-dialog-fot', knapp('Behåll gården', () => d.close(), { gron: true }), knapp('Börja om', () => { d.close(); game.forget?.(); game.start('kampanj'); })));
    const d = dialog({ name: 'fraga', label: 'ny-h', panel, esc: (x) => x.close() });
  }

  function show() {
    hide();
    const save = game.hasSave || null, best = game.dailyBest?.();
    mark = logotype(() => game.reduced || !!game.settings?.mindreRorelse);
    const main = save
      ? [knapp2('Fortsätt', save.year ? `År ${save.year}, ${save.month}` : 'Där du slutade', () => game.resume(), 'droppe', true),
        knapp2('Ny gård', 'Börja från år 1', () => fresh(save), 'hus')]
      : [knapp2('Börja', 'Ta över farmors gård', () => game.start('kampanj'), 'droppe', true)];
    el = h('section.titel.in', { 'aria-label': 'Startskärm' },
      h('div.titel-logga', mark.el, h('p.titel-av.pf-chip', 'Ett spel från Limna')),
      h('div.titel-bord.pf-tra',
        h('div.titel-val', main, knapp2('Dagens torka', best ? `Bäst i dag: ${best.score} %` : 'En vecka, samma för alla', () => game.start('dagens'), 'sol')),
        h('div.titel-rad', soundButton(), knapp('Om spelet', om, { cls: 'pf-knapp-liten' }), h('a.pf-knapp.pf-knapp-liten', { href: '../', 'aria-label': 'Till limna.se' }, h('span', 'limna.se')))));
    root.append(el);
  }
  const knapp2 = (label, sub, onclick, ic, gron = false) =>
    h('button.pf-knapp.titel-knapp' + (gron ? '.pf-knapp-gron' : ''), { type: 'button', onclick: () => { ljud('klick'); onclick(); } },
      ikon(ic, 'pf-ikon-2'), h('span', h('b', label), h('small', sub)));
  function hide() { mark?.stop(); el?.remove(); el = mark = null; }

  game.on('titel', show);
  game.on('start', hide);
  return { refresh() { if (el) show(); } };
}
