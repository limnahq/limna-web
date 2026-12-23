// The conductor. Takes a tune from themes.js, arranges it afresh every time
// (form, who leads, ornaments, second voice, answers in the pauses), and hands
// the notes to the engine bar by bar.
//
// The week is special: days last three seconds and nights six, so day, night
// and drought are not separate pieces. They are ways of playing the same one.
// The conductor keeps walking through the tune while the band changes clothes.
import { rng } from './dsp.js';
import { INSTRUMENTS } from './instruments.js';
import { THEMES, pitch } from './themes.js';

// How each mood is played. leads: who carries the tune in pass 0, 1, 2.
// sparse 0..1: how many of the unimportant notes are left out.
const DRESS = {
  titel: {
    leads: [{ harpa: 0.95 }, { harpa: 0.8, piano: 0.4 }, { klarinett: 0.62, harpa: 0.25 }], second: { harpa: 0.4 }, answer: { kalimba: 0.5 },
    chord: { piano: 0.4 }, bass: { bas: 0.72 }, pad: { dragspel: 0.34 }, borste: 0.22, sparse: 0.1, tempo: 1,
  },
  plan: {
    leads: [{ piano: 0.85 }, { kalimba: 0.7, piano: 0.25 }, { piano: 0.8 }], second: {}, answer: { kalimba: 0.42 },
    chord: { piano: 0.34 }, bass: { bas: 0.5 }, pad: { dragspel: 0.2 }, sparse: 0.45, tempo: 1,
  },
  dag: {
    leads: [{ harpa: 1 }, { harpa: 0.75, klarinett: 0.42 }, { harpa: 0.5, klarinett: 0.55 }], second: { harpa: 0.44 }, answer: { kalimba: 0.5 },
    chord: { harpa: 0.42 }, bass: { bas: 0.8 }, pad: {}, borste: 0.42, skaka: 0.22, stamp: 0.35, sparse: 0, tempo: 1,
  },
  natt: {
    leads: [{ piano: 0.66, harpa: 0.2 }, { kalimba: 0.55, piano: 0.2 }, { klarinett: 0.42, piano: 0.3 }], second: { piano: 0.22 }, answer: { kalimba: 0.38 },
    chord: { piano: 0.27 }, bass: { bas: 0.56 }, pad: { dragspel: 0.25 }, borste: 0.08, tick: 1, sparse: 0.35, tempo: 0.98,
  },
  torka: {
    leads: [{ piano: 0.7 }, { harpa: 0.62 }, { kalimba: 0.55, piano: 0.2 }], second: {}, answer: { kalimba: 0.32 },
    chord: { piano: 0.24 }, bass: { bas: 0.5 }, pad: { klarinett: 0.1 }, skaka: 0.12, tick: 1, sparse: 0.65, tempo: 0.92,
  },
  vinter: {
    leads: [{ speldosa: 0.9 }, { speldosa: 0.75, piano: 0.4 }, { piano: 0.7, speldosa: 0.3 }], second: { speldosa: 0.35 }, answer: { speldosa: 0.4 },
    chord: { piano: 0.32 }, bass: { bas: 0.4 }, pad: { dragspel: 0.18 }, sparse: 0.2, tempo: 1,
  },
  fest: {
    leads: [{ harpa: 1 }, { klarinett: 0.66, harpa: 0.55 }, { harpa: 0.9, kalimba: 0.35 }], second: { klarinett: 0.36 }, answer: { kalimba: 0.5 },
    chord: { dragspel: 0.5, harpa: 0.36 }, bass: { bas: 0.95 }, pad: {}, borste: 0.4, stamp: 0.7, tamburin: 0.34, sparse: 0, tempo: 1.04,
  },
};

// Which tunes belong where, how they are built, and how long the silence is in between.
// Passes: part, leader, extras. h = second voice, e = answers, o = ornaments, p = pad, c = comping style.
const FAMILY = {
  titel: { tunes: ['torstarp', 'vattenspegeln'], gap: [6, 10], intro: 2,
    form: [['A', 0, 'e', 'lugn'], ['A', 1, 'heo', 'bruten'], ['B', 2, 'pe', 'bruten'], ['A', 1, 'hop', 'takt']] },
  plan: { tunes: ['veckoplanen', 'kaffe', 'vattenspegeln', 'torstarp'], gap: [9, 17], intro: 1,
    form: [['A', 0, 'e', 'lugn'], ['B', 1, 'ep', 'lugn'], ['A', 2, 'eo', 'bruten']] },
  vecka: { tunes: ['grusvagen', 'nattvak', 'mjolkbilen', 'torstarp'], gap: [4, 8], intro: 1, lights: true,
    form: [['A', 0, 'e', 'takt'], ['A', 1, 'heo', 'takt'], ['B', 2, 'pe', 'bruten'], ['B', 0, 'ho', 'takt'], ['A', 1, 'heo', 'takt']] },
  vinter: { tunes: ['forstasnon', 'vattenspegeln', 'torstarp'], gap: [8, 14], intro: 2,
    form: [['A', 0, '', 'lugn'], ['A', 1, 'eo', 'bruten'], ['B', 2, 'pe', 'bruten'], ['A', 0, 'eh', 'lugn']] },
  fest: { tunes: ['skordefesten', 'midsommar', 'mjolkbilen'], gap: [2.5, 5], intro: 1,
    form: [['A', 0, '', 'takt'], ['A', 1, 'ho', 'takt'], ['B', 2, 'e', 'takt'], ['B', 1, 'ho', 'takt'], ['A', 0, 'heo', 'takt']] },
};
const MOODS = {
  titel: ['titel', 'titel'], plan: ['plan', 'plan'], vinter: ['vinter', 'vinter'], fest: ['fest', 'fest'],
  'vecka-dag': ['vecka', 'dag'], 'vecka-natt': ['vecka', 'natt'], torka: ['vecka', 'torka'], vecka: ['vecka', 'auto'],
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ------------------------------------------------------------------ *
 *  Arranging: tune -> list of events, positions in eighths
 * ------------------------------------------------------------------ */

const chordSteps = (c) => (c.sev ? [0, 2, 6] : [0, 2, 4]).map((s) => c.step + s);
const chordAt = (cs, u) => { let c = cs[0]; for (const x of cs) if (x.u <= u + 1e-6) c = x; return c; };
const inChord = (c, step) => chordSteps(c).some((s) => (s - step) % 7 === 0);

/** Decorates a repeat: passing notes, turns, broken long notes. The start of each phrase is left alone so you still know the tune. */
function ornament(notes, meter, r, amount) {
  const out = [];
  notes.forEach((n, i) => {
    const next = notes[i + 1], bar = Math.floor(n.u / meter), first = bar % 4 === 0, last = bar % 4 === 3;
    if (first || r() > amount) return out.push(n);
    const gap = next && Math.abs(next.u - n.u - n.d) < 0.01 ? next.step - n.step : 0;
    if (Math.abs(gap) === 2 && n.d >= 2) {                               // walk through the third
      out.push({ ...n, d: n.d - 1 }, { u: n.u + n.d - 1, d: 1, step: n.step + gap / 2, flat: 0 });
    } else if (n.d >= 3 && !last) {                                       // a turn on the way out
      out.push({ ...n, d: n.d - 1 }, { u: n.u + n.d - 1, d: 0.5, step: n.step + 1, flat: 0 }, { u: n.u + n.d - 0.5, d: 0.5, step: n.step, flat: n.flat });
    } else if (n.d === 2 && !last && n.u % 2 === 0) {                     // knock twice on the string
      out.push({ ...n, d: 1 }, { ...n, u: n.u + 1, d: 1, soft: 0.7 });
    } else out.push({ ...n, grace: n.d >= 1 });
  });
  return out;
}

/** A second voice under the tune: a third below when that fits, otherwise the nearest chord note. */
function secondVoice(notes, cs, meter) {
  return notes.filter((n) => n.d >= 1).map((n) => {
    const c = chordAt(cs, n.u), strong = n.u % (meter / 2) === 0 || n.d >= 2;
    let step = n.step - 2;
    if (strong && !inChord(c, step)) step = [3, 4, 5].map((k) => n.step - k).find((s) => inChord(c, s)) ?? step;
    return { ...n, step, flat: 0, grace: false };
  });
}

/** Answers in the pauses: "droppen", a short high chord note falling to a longer low one. */
function answers(notes, cs, meter, len, r) {
  const out = [];
  notes.forEach((n, i) => {
    const next = notes[i + 1], end = next ? next.u : len, free = end - n.u - Math.min(n.d, 3);
    const from = Math.ceil(n.u + Math.min(n.d, 3));
    if (free < 2 || (i && r() < 0.2)) return;
    const c = chordAt(cs, from), tones = [];
    for (let s = 7; s < 17; s++) if (inChord(c, s)) tones.push(s);
    const hi = tones.filter((s) => s > n.step + 3)[r() < 0.5 ? 1 : 0] ?? tones[tones.length - 1];
    const lo = [...tones].reverse().find((s) => s < hi && s >= hi - 5) ?? hi;
    out.push({ u: from, d: 1, step: hi, flat: 0 }, { u: from + 1, d: Math.min(4, free), step: lo, flat: 0 });
  });
  return out;
}

/** Chords laid out close to the previous one, tucked in under the tune. */
function voicings(theme, cs, notes) {
  let prev = null;
  return cs.map((c) => {
    const inBar = notes.filter((n) => n.u < c.u + c.d && n.u + n.d > c.u), top = Math.min(...inBar.map((n) => pitch(theme, n.step, n.flat)), 74);
    const base = chordSteps(c);
    let best = null, cost = 1e9;
    for (let inv = -4; inv <= 4; inv++) {
      const v = base.map((s, i) => { const k = i + inv; return base[((k % 3) + 3) % 3] + 7 * Math.floor(k / 3); }).sort((a, b) => a - b);
      const m = v.map((s) => pitch(theme, s));
      if (m[0] < 49 || m[2] > 72) continue;
      const over = Math.max(0, m[2] - top + 2);
      const move = prev ? prev.reduce((a, p, i) => a + Math.abs(p - m[i]), 0) : Math.abs(m[1] - 60);
      const k = move + over * 3 + Math.abs(m[1] - 59) * 0.4;
      if (k < cost) { cost = k; best = v; }
    }
    best = best || base.map((s) => s - 7);
    prev = best.map((s) => pitch(theme, s));
    return { ...c, v: best };
  });
}

function arrange(theme, fam, r) {
  const M = theme.meter, ev = [], add = (role, u, d, step, w, more) => ev.push({ role, u, d, step, flat: 0, w, imp: 1, ...more });
  const waltz = M === 6;
  let at0 = 0;

  // when = 'dag' | 'natt': this pattern is only heard in that light (see play)
  const comp = (style, cs, off, when) => {
    const from = ev.length;
    // cs = voiced chords, positions relative to off
    cs.forEach((c, i) => {
      const u = off + c.u, [a, b, d] = c.v, next = cs[i + 1] || cs[0], f = { flat: 0 }, half = c.d < M;
      const rootFlat = c.flat && theme.scale === 'dur', low = (s) => { let x = s; while (pitch(theme, x) > 52) x -= 7; while (pitch(theme, x) < 40) x += 7; return x; };
      // the lowered-seventh chord: its root is the only altered note
      const fl = (s) => ({ flat: rootFlat && (s - c.step) % 7 === 0 ? 1 : 0 });
      const root = low(c.step), fifth = low(c.step + 4), third = low(c.step + 2), ch = (at1, dd, w, tones, imp = 1, roll = 0.016) => tones.forEach((s, k) => add('chord', u + at1, dd, s, w * (1 - k * 0.05), { ...fl(s), lag: k * roll, imp }));
      if (style === 'lugn') {
        add('bass', u, c.d * 0.9, root, 0.9, fl(root));
        ch(0, c.d * 0.95, 0.85, [a, b, d], 1, 0.045);
        if (!half) add('chord', u + (waltz ? 4 : 4), 2, b + (r() < 0.5 ? 0 : 0), 0.55, { ...fl(b), imp: 0.5 });
      } else if (style === 'bruten') {
        const seq = waltz ? [a, b, d, b, d, b] : [a, b, d, b, a, b, d, b];
        for (let k = 0; k < c.d; k++) add('chord', u + k, 1.8, seq[k % seq.length], k % 2 ? 0.55 : k ? 0.68 : 0.85, { ...fl(seq[k % seq.length]), imp: k === 0 ? 1 : k % 2 ? 0.3 : 0.6 });
        add('bass', u, half ? c.d * 0.9 : waltz ? 3.8 : 3.8, root, 0.9, fl(root));
        if (!half) add('bass', u + 4, waltz ? 1.8 : 3.6, r() < 0.6 ? fifth : third, 0.7, { imp: 0.6 });
      } else if (waltz) {                                                  // polska: weight on one and three
        const polska = theme.feel === 'polska';
        add('bass', u, polska ? 3.6 : 1.9, root, 1, fl(root));
        ch(2, 1.3, 0.62, [b, d], 0.6);
        ch(4, 1.3, polska ? 0.85 : 0.6, polska ? [a, b, d] : [b, d], 0.7);
        if (polska) add('bass', u + 4, 1.7, fifth, 0.8, { imp: 0.8 });
      } else {                                                             // two-step: boom chick
        add('bass', u, 1.7, root, 1, fl(root));
        ch(2, theme.feel === 'marsch' ? 1.2 : 0.8, 0.8, [a, b, d], 0.7);
        if (!half) {
          add('bass', u + 4, 1.7, fifth, 0.82, { imp: 0.8 });
          ch(6, 0.8, 0.72, [a, b, d], 0.55);
          if (theme.feel === 'marsch') ch(5, 0.6, 0.4, [b, d], 0.25);
          const to = low(next.step), step = to > fifth ? to - 1 : to + 1;  // lead into the next root now and then
          if (next.step !== c.step && r() < 0.35 && i % 4 !== 3) add('bass', u + 7, 0.9, step, 0.6, { imp: 0.3 });
        }
      }
    });
    if (when) for (let i = from; i < ev.length; i++) ev[i].when = when;
  };
  // brushes, foot, shaker and the sprinkler: the bar's own small clockwork
  const clockwork = (off, len, level) => {
    for (let u = 0; u < len; u++) {
      const b = u % M, bar = Math.floor(u / M), U = off + u;
      const drum = (kind, w, imp = 1) => add(kind, U, 0.5, 0, w * level, { imp });
      if (waltz) {
        if (b === 0) drum('stamp', 0.8);
        if (b === 2) drum('borste', 0.55, 0.5);
        if (b === 4) { drum('borste', 0.9); drum('tamburin', 0.8); if (theme.feel === 'polska') drum('stamp', 0.5); }
      } else {
        if (b === 0 || b === 4) drum('stamp', b ? 0.7 : 0.9);
        if (b === 2 || b === 6) { drum('borste', b === 2 ? 0.85 : 1); drum('tamburin', b === 2 ? 0.8 : 1); }
        if (b === 7 && bar % 2) drum('borste', 0.35, 0.3);
      }
      drum('skaka', b % 2 ? 0.6 : 0.9, b % 2 ? 0.3 : 0.7);
      // the sprinkler: tick tick tick tick in eighths, and in every fourth bar the arm swings back in a rush.
      // turn = where the arm points, once around in four bars
      const back = bar % 4 === 3 && b >= M - 2, turn = (u % (4 * M)) / (4 * M);
      for (let k = 0; k < (back ? 4 : 2); k++) add('tick', U + k / (back ? 4 : 2), 0.25, 0, back ? 0.4 : k ? 0.16 : b % 2 ? 0.7 : 1, { back, turn });
    }
  };

  // intro: the band finds its place, the kalimba lets a drop fall
  const introCs = voicings(theme, theme.A.chords.filter((c) => c.u < fam.intro * M).map((c) => c), theme.A.notes);
  const both = (style, cs, off) => {
    if (!fam.lights) return comp(style, cs, off);
    comp(style, cs, off, 'dag');
    comp(style === 'takt' ? 'lugn' : style, cs, off, 'natt');
  };
  both(fam.form[0][3] === 'takt' ? 'takt' : 'lugn', introCs, 0);
  clockwork(0, fam.intro * M, 0.6);
  add('answer', fam.intro * M - 4, 1, 11, 0.8, {}); add('answer', fam.intro * M - 3, 3, 7, 0.9, {});
  at0 = fam.intro * M;

  fam.form.forEach(([part, lead, extra, style], p) => {
    const src = theme[part], len = src.bars * M, last = p === fam.form.length - 1;
    const has = (x) => extra.includes(x), tune = has('o') ? ornament(src.notes, M, r, 0.4) : src.notes;
    const cs = voicings(theme, src.chords, src.notes);
    for (const n of tune) {
      const b = n.u % M, phrase = (n.u % (4 * M)) / (4 * M);
      const accent = waltz ? [1, 0, 0.84, 0, 1, 0][b] || 0.76 : [1, 0, 0.84, 0, 0.94, 0, 0.84, 0][b] || 0.76;
      const w = accent * (0.86 + 0.16 * Math.sin(Math.PI * phrase)) * (n.soft || 1);
      add('tune', at0 + n.u, n.d, n.step, w, { flat: n.flat, lead, grace: n.grace, last: last && n.u + n.d > len - M });
    }
    if (has('h')) for (const n of secondVoice(tune, cs, M)) add('second', at0 + n.u, n.d, n.step, n.u % 2 ? 0.75 : 0.9, { imp: 0.7 });
    if (has('e')) for (const n of answers(tune, cs, M, len, r)) add('answer', at0 + n.u, n.d, n.step, 0.9, { imp: 0.8 });
    if (has('p')) for (const c of cs) for (const s of c.v.slice(0, 2)) add('pad', at0 + c.u, c.d * 0.97, s, 0.9, { flat: c.flat && theme.scale === 'dur' && (s - c.step) % 7 === 0 ? 1 : 0 });
    both(style, cs, at0);
    clockwork(at0, len, p === 0 ? 0.8 : 1);
    at0 += len;
  });

  // coda: one long chord, and the drop once more, an octave up
  const home = voicings(theme, [{ u: 0, d: M, step: 0, flat: 0 }], [])[0];
  home.v.forEach((s, k) => add('chord', at0, M * 1.4, s, 0.9, { lag: k * 0.07 }));
  let low = 0; while (pitch(theme, low) > 48) low -= 7;
  add('bass', at0, M * 1.2, low, 0.9);
  add('answer', at0 + 2, 1, 11, 0.8); add('answer', at0 + 3, 2, 7, 0.9); add('answer', at0 + 5, 4, 14, 0.5);
  at0 += M + 2;
  ev.sort((a, b) => a.u - b.u);
  return { theme, ev, len: at0, meter: M, ritAt: at0 - M * 2 - 2 };
}

/* ------------------------------------------------------------------ *
 *  Performing
 * ------------------------------------------------------------------ */

const PAN = { harpa: -0.18, piano: 0.12, kalimba: 0.38, speldosa: 0.05, bas: 0, klarinett: 0.24, dragspel: -0.32 };
const WET = { harpa: 0.2, piano: 0.24, kalimba: 0.4, speldosa: 0.42, bas: 0.05, klarinett: 0.34, dragspel: 0.3 };

/** One performance's own channel strips, so that a piece can fade as a whole. */
class Deck {
  constructor(E) {
    this.E = E; this.ch = new Map();
    this.dry = E.gain(1, E.duck); this.wet = E.gain(1, E.roomMusic);
  }
  strip(name) {
    let s = this.ch.get(name);
    if (!s) {
      const { ctx } = this.E, pan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
      if (pan.pan) pan.pan.value = PAN[name] ?? 0;
      pan.connect(this.dry); pan.connect(this.E.gain(WET[name] ?? 0.12, this.wet));
      this.ch.set(name, (s = pan));
    }
    return s;
  }
  fade(t, sec) {
    for (const g of [this.dry, this.wet]) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(1, t); g.gain.setTargetAtTime(0, t, sec / 3.5); }
    this.dead = t + sec * 2 + 2;
  }
  close() { this.dry.disconnect(); this.wet.disconnect(); this.ch.forEach((s) => s.disconnect()); this.ch.clear(); }
}

export class Music {
  /** ticker(t, weight, back, turn) plays the sprinkler; look() -> { night 0..1, dry 0..1 } for the mood 'vecka'. */
  constructor(E, { seed = 1, ticker = () => {}, look = () => ({ night: 0, dry: 0 }) } = {}) {
    Object.assign(this, { E, ticker, look, r: rng(seed), mood: null, family: null, dress: null, piece: null, old: [], nextAt: 0, turn: {}, night: 0 });
    this.key = { root: 67, minor: false };
  }

  /** Changes mood. null = fade to silence. Day, night and drought continue the same piece. */
  set(mood, now) {
    if (mood && !MOODS[mood]) mood = null;
    if (mood === this.mood) return;
    const [family, dress] = mood ? MOODS[mood] : [null, null];
    if (family && family === this.family) { this.mood = mood; this.dress = dress; return; }
    this.retire(now, mood ? 1.4 : 1.8);
    this.mood = mood; this.family = family; this.dress = dress;
    this.night = dress === 'natt' ? 1 : dress === 'auto' ? this.look().night : 0;
    this.nextAt = now + (this.old.length ? 1.1 : 0.25);
  }

  retire(now, sec) {
    if (!this.piece) return;
    this.piece.deck.fade(now, sec);
    this.piece.quitAt = now + sec;
    this.old.push(this.piece);
    this.piece = null;
  }

  /** Dressed for the moment: [[dress, share], ...] */
  wear() {
    if (this.family !== 'vecka') return [[DRESS[this.dress], 1]];
    const a = this.look(), dry = this.dry ? 1 : 0;
    const n = this.night, base = dry ? DRESS.torka : DRESS.dag;
    // a dry night is still a night, only thinner
    return this.dress === 'torka' || (this.dress === 'auto' && a.dry > 0.6 && dry) ? [[base, 1 - n * 0.4], [DRESS.natt, n * 0.4]] : [[DRESS.dag, 1 - n], [DRESS.natt, n]];
  }

  start(t) {
    const fam = FAMILY[this.family], i = this.turn[this.family] ?? 0;
    // walk through the tune book in order, so that nothing comes back too soon
    const theme = THEMES[fam.tunes[i % fam.tunes.length]];
    this.turn[this.family] = i + 1;
    this.dry = this.wantDry();
    const seed = Math.floor(this.r() * 1e6);
    this.piece = Object.assign(arrange(theme, fam, rng(seed)), { deck: new Deck(this.E), i: 0, u0: 0, t0: t, bar: 0, r: rng(seed + 1), lastT: t });
    this.tempo(this.piece);
    this.setKey(theme);
    if (this.E.log) this.E.log.push({ piece: theme.id, name: theme.name, t, mood: this.mood });
  }
  wantDry() { return this.dress === 'torka' || (this.dress === 'auto' && this.look().dry > 0.6); }
  setKey(theme) { this.key = { root: theme.root, minor: this.dry || theme.scale === 'dorisk' || theme.scale === 'moll' }; }

  tempo(p) {
    const w = this.wear(), f = w.reduce((a, [d, s]) => a + d.tempo * s, 0) / w.reduce((a, [, s]) => a + s, 0);
    const rit = p.u0 >= p.ritAt ? 1 - 0.14 * clamp((p.u0 - p.ritAt) / p.meter + 0.4, 0, 1.4) : 1;
    p.spu = 30 / (p.theme.bpm * f * rit);
  }
  /** Position in eighths to seconds, with the lilt of a schottis when the tune asks for it. */
  when(p, u) {
    const x = u - p.u0, beat = Math.floor(x / 2), f = x / 2 - beat, s = p.theme.swing;
    return p.t0 + (beat + (f < 0.5 ? f * 2 * s : s + (f - 0.5) * 2 * (1 - s))) * 2 * p.spu;
  }

  get playing() { return this.piece ? this.piece.spu : 0; }

  schedule(now, until) {
    this.old = this.old.filter((p) => {
      if (now < p.quitAt) this.run(p, Math.min(until, p.quitAt));
      if (now > p.deck.dead) { p.deck.close(); return false; }
      return true;
    });
    if (!this.family) return;
    for (let guard = 0; guard < 8; guard++) {
      if (!this.piece) {
        if (this.nextAt >= until) return;
        this.start(Math.max(this.nextAt, now + 0.05));
      }
      // after a stall (hidden tab, slow phone) move on from here instead of playing everything at once
      const p = this.piece, late = now - this.when(p, p.ev[p.i]?.u ?? p.len);
      if (late > 0.3) p.t0 += late + 0.06;
      if (!this.run(p, until)) return;
      const [a, b] = FAMILY[this.family].gap, end = this.when(p, p.len);
      p.deck.dead = end + 6; p.quitAt = end;
      this.old.push(p); this.piece = null;
      this.nextAt = end + a + this.r() * (b - a);
    }
  }

  /** Plays the piece up to a time. True when it is over. */
  run(p, until) {
    for (;;) {
      const e = p.ev[p.i], barEnd = p.u0 + p.meter;
      if ((!e || e.u >= barEnd - 1e-6)) {
        const t = this.when(p, barEnd);
        if (t > until) return false;
        if (!e && barEnd >= p.len) return true;
        p.u0 = barEnd; p.t0 = t;
        const dry = this.family === 'vecka' ? this.wantDry() : false;     // changes colour on the bar line
        if (dry !== this.dry && p === this.piece) { this.dry = dry; this.setKey(p.theme); }
        this.tempo(p);
        continue;
      }
      const t = this.when(p, e.u);
      if (t >= until) return false;
      p.i++;
      this.play(p, e, t);
    }
  }

  play(p, e, t) {
    const { E } = this, dt = Math.max(0, t - p.lastT);
    p.lastT = t;
    if (this.family === 'vecka') {
      const goal = this.dress === 'natt' ? 1 : this.dress === 'dag' ? 0 : this.look().night;
      this.night += (goal - this.night) * (1 - Math.exp(-dt / 0.9));
    }
    const r = p.r, theme = p.theme, scale = this.dry && this.family === 'vecka' ? 'dorisk' : theme.scale;
    let wear = this.wear();
    if (e.when) {                                                        // written for one light only: fades with it
      const n = this.dry || this.dress === 'torka' ? 1 : this.night, share = e.when === 'natt' ? n : 1 - n;
      if (share < 0.12) return;
      wear = wear.length > 1 && !this.dry ? [[e.when === 'natt' ? DRESS.natt : DRESS.dag, share]] : wear;
    }
    if (e.role === 'tick') {
      const s = wear.reduce((a, [d, v]) => a + (d.tick || 0) * v, 0);
      if (s > 0.05) this.ticker(t, e.w * Math.min(1, s * 1.2), e.back, e.turn);
      return;
    }
    const sparse = wear.reduce((a, [d, s]) => a + d.sparse * s, 0);
    if (e.imp < 1 && e.imp < sparse * (0.75 + 0.5 * r())) return;
    const hum = (r() - 0.5) * 0.012, tt = Math.max(E.now, t + hum + (e.lag || 0));
    if (e.role === 'stamp' || e.role === 'borste' || e.role === 'skaka' || e.role === 'tamburin') {
      const s = wear.reduce((a, [d, v]) => a + (d[e.role] || 0) * v, 0);
      if (s < 0.03) return;
      E.shot(e.role === 'borste' ? (r() < 0.75 ? 'borste-1' : 'borste-2') : e.role, { t: tt, vel: s * e.w * (0.85 + r() * 0.3) * 0.5, out: p.deck.strip(e.role), rate: 0.94 + r() * 0.12 });
      return;
    }
    const voices = {};
    for (const [d, share] of wear) {
      const who = e.role === 'tune' ? d.leads[e.lead] : e.role === 'pad' ? d.pad : d[e.role] || {};
      for (const [ins, v] of Object.entries(who)) voices[ins] = (voices[ins] || 0) + v * share;
    }
    const midi = pitch(theme, e.step, e.flat, scale), sec = this.when(p, e.u + e.d) - this.when(p, e.u);
    for (const [ins, v] of Object.entries(voices)) {
      if (v < 0.07) continue;
      let m = midi;
      const I = INSTRUMENTS[ins];
      while (m < I.lo - 3) m += 12;
      while (m > I.hi + 3) m -= 12;
      const vel = v * e.w * (0.94 + r() * 0.12), out = p.deck.strip(ins);
      // plucked notes may ring past their written length, wind and reeds breathe before the next one
      const hold = I.loop ? Math.max(0.12, sec * (e.role === 'chord' ? 0.55 : 0.93)) : e.role === 'chord' || e.role === 'bass' ? sec * 0.96 : sec * 1.2 + 0.05;
      if (e.grace && e.role === 'tune') E.note(ins, pitch(theme, e.step + 1, 0, scale), Math.max(E.now, tt - 0.07), 0.07, vel * 0.5, out, 'forslag');
      E.note(ins, m, tt, hold, vel, out, e.role);
    }
  }
}
