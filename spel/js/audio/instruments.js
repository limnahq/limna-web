// The band. Each instrument is a set of prerendered notes, a few semitones
// apart; the notes between are made by playing the nearest one a little faster.
// render(f, i) -> Tape. loop = sustained: the sample is a seamless ring.
// tilt = [centre, dB per semitone, floor, ceiling] evens the loudness over the range
// (measured, A-weighted), so that a velocity means the same thing on every string.
import { Tape, string, ring, hz } from './dsp.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// A sustained tone whose every partial fits a whole number of times in the loop.
function reed(f, sec, amps, detune = [0], vib = 0) {
  const t = new Tape(sec, Math.round(f)), n = t.d.length, base = Math.round(f * sec), T = Math.PI * 2;
  for (const dt of detune) {
    const c = base + dt;
    for (let i = 0; i < n; i++) {
      const u = i / n, ph = T * (c * u + vib * Math.sin(T * 10 * u));      // 10 vibrato waves per loop, about 8 cents
      let v = 0;
      for (let k = 0; k < amps.length; k++) if (amps[k] && (k + 1) * f < 9000) v += amps[k] * Math.sin(ph * (k + 1));
      t.d[i] += v * (vib ? 1 + 0.05 * Math.sin(T * 10 * u + 1) : 1);
    }
  }
  t.rate = base / sec / f;           // rounding to whole waves moves the pitch a hair: the player corrects it
  return t.peak(0.7);
}

export const INSTRUMENTS = {
  // Two gut courses over a wooden box: somewhere between a guitar and a plucked nyckelharpa.
  harpa: {
    lo: 45, hi: 88, step: 4, gain: 0.6, rel: 0.12,
    render(f, i) {
      const t = new Tape(clamp(2.6 - f / 900, 1.3, 2.4), 100 + i), t60 = clamp(3.4 * (220 / f) ** 0.45, 1.2, 4);
      const damp = clamp(0.5 - f / 4200, 0.28, 0.5);
      string(t, { f: f * 0.9988, t60, soft: 0.62, damp, pos: 0.21, g: 0.6 });
      string(t, { t: 0.004, f: f * 1.0012, t60: t60 * 0.8, soft: 0.7, damp, pos: 0.31, g: 0.5 });
      t.noise({ d: 0.02, f: 900, q: 0.7, g: 0.12, k: 6 });
      return t.body(205, 1.6, 0.5).body(410, 2, 0.35).filter('hp', 80).filter('lp', 5200).squash().peak(0.8).ends(0.0015, 0.25);
    },
  },
  // Upright piano with a strip of felt over the strings.
  piano: {
    lo: 40, hi: 90, step: 4, gain: 0.76, rel: 0.22, tilt: [54, -0.3, -5, 3],
    render(f, i) {
      const t = new Tape(clamp(3.2 - f / 700, 1.6, 3), 200 + i), T = clamp(5.2 * (220 / f) ** 0.6, 1.1, 6), parts = [];
      for (let k = 1; k <= 9; k++) {
        const q = k * Math.sqrt(1 + 0.0004 * k * k), amp = Math.exp(-0.72 * (k - 1)) * (k === 7 ? 0.3 : 1);
        parts.push([q, amp * 0.62, T / (1.9 + 0.9 * (k - 1))], [q * 1.0006, amp * 0.38, T / (1 + 0.45 * (k - 1))]);
      }
      ring(t, { f, a: 0.007, parts });
      t.noise({ d: 0.05, f: 420, q: 0.8, type: 'lp', g: 0.5, k: 6 }).noise({ d: 0.03, f: 1500, q: 0.6, g: 0.06, k: 6 });
      return t.filter('hp', 50).squash().peak(0.8).ends(0.001, 0.35);
    },
  },
  kalimba: {
    lo: 60, hi: 98, step: 4, gain: 0.46, rel: 0.2,
    render(f, i) {
      const t = new Tape(1.7, 300 + i), T = clamp(1.9 * (440 / f) ** 0.5, 0.7, 2.4);
      ring(t, { f, a: 0.0025, parts: [[1, 1, T], [1.0015, 0.25, T * 1.3], [2.01, 0.07, T * 0.4], [5.42, 0.13, 0.13], [6.3, 0.05, 0.09]] });
      t.noise({ d: 0.014, f: 1300, q: 1, g: 0.28, k: 5 });
      return t.filter('hp', 120).squash(0.3).peak(0.8).ends(0.001, 0.2);
    },
  },
  speldosa: {
    lo: 69, hi: 103, step: 4, gain: 0.38, rel: 0.35,
    render(f, i) {
      const t = new Tape(2.6, 400 + i), T = clamp(3.4 * (700 / f) ** 0.5, 1.1, 4);
      ring(t, { f, a: 0.0015, parts: [[1, 1, T], [1.0022, 0.42, T * 0.9], [2.003, 0.1, T * 0.35], [3.01, 0.05, T * 0.25], [6.27, 0.12, 0.25]] });
      t.noise({ d: 0.006, f: 5200, q: 1.2, g: 0.16, k: 4 });
      return t.filter('hp', 200).squash(0.3).peak(0.8).ends(0.0008, 0.3);
    },
  },
  bas: {
    lo: 36, hi: 57, step: 3, gain: 0.54, rel: 0.09,
    render(f, i) {
      const t = new Tape(1.7, 500 + i);
      ring(t, { f, a: 0.008, parts: [[1, 1, 1.9], [2, 0.62, 1.3], [3.003, 0.3, 0.8], [4.01, 0.12, 0.45]] });   // the overtones carry it on a phone
      t.tone({ d: 0.09, f: [f * 1.25, f], g: 0.25, a: 0.004, k: 4 }).noise({ d: 0.03, f: 700, q: 0.8, g: 0.1, k: 5 });
      return t.filter('hp', 34).squash(0.3).peak(0.8).ends(0.001, 0.3);
    },
  },
  klarinett: {
    lo: 55, hi: 87, step: 4, gain: 0.36, loop: true, att: 0.07, rel: 0.09, tilt: [59, -0.25, -7, 1],
    render: (f) => {
      const high = clamp((f - 250) / 700, 0, 1);                             // the upper register is purer
      return reed(f, 2, [1, 0.03 + high * 0.05, 0.42 - high * 0.26, 0.03, 0.2 - high * 0.13, 0.02, 0.09 - high * 0.06, 0.01, 0.04], [0], f * 0.00015);
    },
  },
  dragspel: {
    lo: 48, hi: 76, step: 4, gain: 0.24, loop: true, att: 0.22, rel: 0.25, tilt: [62, -0.28, -4, 4],
    render: (f) => {                                                         // two reeds, eight cents apart, either side of the note
      const n = Math.max(1, Math.round(f * 2 * 0.0046));
      return reed(f, 2, [1, 0.55, 0.32, 0.18, 0.12, 0.07, 0.05, 0.03], [-Math.floor(n / 2), Math.ceil(n / 2)], 0);
    },
  },
};

/** Percussion and other one-hit samples used by the music. */
export const HITS = {
  'borste-1': () => new Tape(0.2, 11).noise({ d: 0.17, f: [3600, 5200], q: 0.7, a: 0.018, k: 5 }).filter('hp', 1200).peak(0.7).ends(),
  'borste-2': () => new Tape(0.34, 12).noise({ d: 0.32, f: [2600, 4600], q: 0.6, a: 0.12, k: 4 }).filter('hp', 1000).peak(0.5).ends(),
  skaka: () => new Tape(0.1, 13).noise({ d: 0.08, f: 7200, q: 0.9, a: 0.016, k: 5 }).peak(0.6).ends(),
  stamp: () => new Tape(0.24, 14).tone({ d: 0.22, f: [[0, 120], [0.3, 68], [1, 58]], a: 0.004, k: 6, h: [1, 0.3] }).noise({ d: 0.05, f: 340, type: 'lp', g: 0.5, k: 5 }).peak(0.8).ends(),
  tra: () => new Tape(0.12, 15).tone({ d: 0.09, f: 640, k: 7, a: 0.002, h: [[1, 1], [2.42, 0.35, 1.8]] }).noise({ d: 0.01, f: 2200, g: 0.2 }).peak(0.7).ends(),
  tamburin: () => {
    const t = new Tape(0.26, 16);
    for (let i = 0; i < 7; i++) t.tone({ t: 0.002 + i * 0.011, d: 0.2 - i * 0.012, f: 5200 + t.r() * 5200, g: 0.35, a: 0.002, k: 6 });
    return t.noise({ d: 0.09, f: 8200, q: 1, a: 0.004, g: 0.7 }).peak(0.6).ends();
  },
};

/** Which prerendered note to use for a pitch, and how fast to play it. */
export function sampleFor(name, midi) {
  const ins = INSTRUMENTS[name], n = Math.round((clamp(midi, ins.lo, ins.hi) - ins.lo) / ins.step);
  const base = ins.lo + n * ins.step;
  return { key: `${name}:${n}`, base, n };
}
export const renderNote = (name, n) => { const ins = INSTRUMENTS[name]; return ins.render(hz(ins.lo + n * ins.step), n); };
/** Playing gain for a pitch. */
export function levelOf(name, midi) {
  const { gain, tilt } = INSTRUMENTS[name];
  return tilt ? gain * 10 ** (clamp((midi - tilt[0]) * tilt[1], tilt[2], tilt[3]) / 20) : gain;
}
