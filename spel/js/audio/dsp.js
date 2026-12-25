// A tiny offline synthesiser. Everything we hear is painted into Float32Arrays
// once and then played back as AudioBuffers, so that a phone never runs more
// than a handful of nodes at a time. Pure JS: this file also runs in node.

export const SR = 32000;            // plenty for soft sounds, a third less memory than 48k
const TAU = Math.PI * 2;

export function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/**
 * Value of a control at x = 0..1. A number is constant, [a, b] glides (in log
 * scale, as ears do), [[x, v], ...] is a curve through points.
 */
export function at(c, x) {
  if (typeof c === 'number') return c;
  if (typeof c[0] === 'number') return c[0] * (c[1] / c[0]) ** x;
  if (x <= c[0][0]) return c[0][1];
  for (let i = 1; i < c.length; i++) {
    const [x1, v1] = c[i];
    if (x <= x1) {
      const [x0, v0] = c[i - 1], u = (x - x0) / (x1 - x0), s = u * u * (3 - 2 * u);
      return v0 > 0 && v1 > 0 ? v0 * (v1 / v0) ** s : v0 + (v1 - v0) * s;
    }
  }
  return c[c.length - 1][1];
}

// State variable filter (Simper): stays stable while the cutoff moves.
class Svf {
  constructor() { this.a = 0; this.b = 0; this.set(1000, 0.7); }
  set(f, q) {
    const g = Math.tan(Math.PI * Math.min(f, SR * 0.46) / SR);
    this.k = 1 / q; this.a1 = 1 / (1 + g * (g + this.k)); this.a2 = g * this.a1; this.a3 = g * this.a2;
  }
  run(x) {
    const v3 = x - this.b, v1 = this.a1 * this.a + this.a2 * v3, v2 = this.b + this.a2 * this.a + this.a3 * v3;
    this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b;
    this.lo = v2; this.bp = v1 * this.k; this.hi = x - this.k * v1 - v2;
  }
}

/** A strip of tape to paint on. Every method returns the tape itself. */
export class Tape {
  constructor(sec, seed = 7, wrap = false) {
    this.d = new Float32Array(Math.ceil(sec * SR));
    this.r = rng(seed);
    this.wrap = wrap;               // wrap = what runs over the end comes in at the start: seamless loops
  }

  /**
   * Amplitude shape: attack a seconds, then either a decay (k = how many e-folds
   * over the length) or, when r is given, a hold with a soft release of r seconds.
   */
  static env(s, d, a, k, r) {
    let e = s < a ? 0.5 - 0.5 * Math.cos(Math.PI * s / a) : 1;
    if (r) { if (s > d - r) e *= 0.5 + 0.5 * Math.cos(Math.PI * (s - d + r) / r); }
    else {
      if (s > a) e *= Math.exp(-k * (s - a) / (d - a));
      if (s > d - 0.012) e *= Math.max(0, (d - s) / 0.012);
    }
    return e;
  }

  each(t, d, fn) {
    const i0 = Math.round(t * SR), n = Math.floor(d * SR), L = this.d.length;
    for (let i = 0; i < n; i++) {
      let j = i0 + i;
      if (j >= L) { if (!this.wrap) return this; j %= L; }
      this.d[j] += fn(i / SR, i);
    }
    return this;
  }

  /** Pitched tone. h = harmonic amplitudes, or [[ratio, amp, k], ...] for bells and wood. */
  tone({ t = 0, d = 0.3, f = 440, g = 1, a = 0.004, k = 5, r = 0, h = [1], vib = 0, vibHz = 5, am = 0, amHz = 8 }) {
    const parts = typeof h[0] === 'number' ? h.map((amp, i) => [i + 1, amp, 1]) : h.map(([q, amp, kk = 1]) => [q, amp, kk]);
    let ph = 0, inc = 0, amps = parts.map((p) => p[1]);
    return this.each(t, d, (s, i) => {
      if (i % 16 === 0) {
        inc = at(f, s / d) * (1 + vib * Math.sin(TAU * vibHz * s)) / SR;
        amps = parts.map(([q, amp, kk]) => (q * inc > 0.47 ? 0 : amp * (kk === 1 ? 1 : Math.exp(-(kk - 1) * k * s / d))));
      }
      ph += inc;
      let v = 0;
      for (let j = 0; j < parts.length; j++) if (amps[j]) v += amps[j] * Math.sin(TAU * ph * parts[j][0]);
      return v * g * Tape.env(s, d, a, k, r) * (am ? 1 - am * (0.5 + 0.5 * Math.cos(TAU * amHz * s)) : 1);
    });
  }

  /** Filtered noise. f may move. type: 'bp' | 'lp' | 'hp' */
  noise({ t = 0, d = 0.2, f = 2000, q = 0.8, type = 'bp', g = 1, a = 0.004, k = 5, r = 0, am = 0, amHz = 8 }) {
    const s1 = new Svf(), rnd = this.r;
    return this.each(t, d, (s, i) => {
      if (i % 16 === 0) s1.set(at(f, s / d), q);
      s1.run(rnd() * 2 - 1);
      const v = type === 'bp' ? s1.bp : type === 'lp' ? s1.lo : s1.hi;
      return v * g * Tape.env(s, d, a, k, r) * (am ? 1 - am * (0.5 + 0.5 * Math.cos(TAU * amHz * s)) : 1);
    });
  }

  /** A throat: buzzing source through moving formants [[freq, q, gain], ...]. For animals and talk. */
  voice({ t = 0, d = 0.4, f = 200, g = 1, a = 0.02, k = 3, r = 0.05, form, breath = 0.05, rough = 0, roughHz = 30, open = 0.5 }) {
    const fs = form.map(() => new Svf()), rnd = this.r;
    let ph = 0, inc = 0, lp = 0;
    return this.each(t, d, (s, i) => {
      if (i % 16 === 0) {
        inc = at(f, s / d) / SR;
        form.forEach(([ff, q], j) => fs[j].set(at(ff, s / d), q));
      }
      ph += inc; if (ph >= 1) ph -= 1;
      // rounded glottal pulse, no sharp corner so nothing aliases audibly
      const u = ph / open, src = (u < 1 ? Math.sin(Math.PI * u) ** 2 : 0) - open / 2 + (rnd() * 2 - 1) * breath;
      lp += (src - lp) * 0.9;
      let v = 0;
      for (let j = 0; j < fs.length; j++) { fs[j].run(lp); v += fs[j].bp * form[j][2]; }
      return v * g * Tape.env(s, d, a, k, r) * (rough ? 1 - rough * (0.5 + 0.5 * Math.cos(TAU * roughHz * s)) : 1);
    });
  }

  /** Filters the whole tape. */
  filter(type, f, q = 0.7) {
    const s = new Svf(); s.set(f, q);
    if (this.wrap) for (let i = this.d.length - 4000; i < this.d.length; i++) s.run(this.d[i]);   // settle, so that the loop has no seam
    for (let i = 0; i < this.d.length; i++) { s.run(this.d[i]); this.d[i] = type === 'bp' ? s.bp : type === 'lp' ? s.lo : s.hi; }
    return this;
  }
  /** Bell curve boost, gain = linear amount of the band added back. */
  body(f, q, gain) {
    const s = new Svf(); s.set(f, q);
    for (let i = 0; i < this.d.length; i++) { s.run(this.d[i]); this.d[i] += s.bp * gain; }
    return this;
  }
  echo(time, fb = 0.3, mix = 0.4) {
    const n = Math.round(time * SR), w = new Float32Array(this.d.length);
    for (let i = n; i < w.length; i++) w[i] = this.d[i - n] + w[i - n] * fb;
    for (let i = 0; i < w.length; i++) this.d[i] += w[i] * mix;
    return this;
  }
  /** Removes the seam of a noise loop by cross-fading the last x seconds into the start; shortens the tape. */
  loop(x = 0.4) {
    const n = Math.round(x * SR), L = this.d.length - n, o = this.d.slice(0, L);
    for (let i = 0; i < n; i++) {
      const u = i / n;
      o[i] = this.d[i] * Math.sin(u * Math.PI / 2) + this.d[L + i] * Math.cos(u * Math.PI / 2);
    }
    this.d = o;
    return this;
  }
  /** Evens out a sharp attack against a quiet tail, like a slow tape machine: same loudness, lower peaks. */
  squash(th = 0.22, ratio = 2.6, rel = 0.14) {
    this.peak(1);
    const up = 1 - Math.exp(-1 / (0.0012 * SR)), down = 1 - Math.exp(-1 / (rel * SR)), look = Math.round(0.002 * SR), D = this.d, out = new Float32Array(D.length);
    let e = 0;
    for (let i = 0; i < D.length + look; i++) {
      const x = i < D.length ? Math.abs(D[i]) : 0;
      e += (x - e) * (x > e ? up : down);
      if (i >= look) out[i - look] = D[i - look] * (e > th ? (e / th) ** (1 / ratio - 1) : 1);
    }
    this.d = out;
    return this;
  }
  peak(p = 0.8) {
    let m = 1e-9, dc = 0;
    for (const v of this.d) dc += v;
    dc /= this.d.length;
    if (!this.wrap && Math.abs(dc) < 1e-4) dc = 0;
    for (const v of this.d) m = Math.max(m, Math.abs(v));
    for (let i = 0; i < this.d.length; i++) this.d[i] *= p / m;
    return this;
  }
  /** Soft ends, so that a sample can never click. */
  ends(a = 0.001, b = 0.02) {
    const n = Math.round(a * SR), m = Math.round(b * SR), L = this.d.length;
    for (let i = 0; i < n; i++) this.d[i] *= i / n;
    for (let i = 0; i < m; i++) this.d[L - 1 - i] *= i / m;
    return this;
  }
}

// ---- strings ----------------------------------------------------------------

/** Karplus-Strong string, added to the tape. soft 0..1 = how round the pick is. */
export function string(tape, { t = 0, f, g = 1, t60 = 2, soft = 0.5, damp = 0.5, pos = 0.18 }) {
  const P = SR / f, tot = P - damp, N = Math.floor(tot - 0.2), frac = tot - N;
  const c = (1 - frac) / (1 + frac), loss = 10 ** (-3 * P / SR / t60), line = new Float32Array(N);
  // the pick: noise, rounded off, with the comb that comes from where the finger sits
  let l1 = 0, l2 = 0, mean = 0;
  const s = 1 - soft * 0.86, raw = new Float32Array(N);
  for (let k = 0; k < 2; k++) for (let i = 0; i < N; i++) {
    if (k === 0 && i === 0) { l1 = l2 = 0; }
    const x = k === 0 ? (raw[i] = tape.r() * 2 - 1) : raw[i];
    l1 += (x - l1) * s; l2 += (l1 - l2) * s; line[i] = l2;
  }
  const off = Math.max(1, Math.round(N * pos)), comb = new Float32Array(N);
  for (let i = 0; i < N; i++) { comb[i] = line[i] - line[(i - off + N) % N]; mean += comb[i]; }
  mean /= N;
  let m = 1e-6;
  for (let i = 0; i < N; i++) { line[i] = comb[i] - mean; m = Math.max(m, Math.abs(line[i])); }
  for (let i = 0; i < N; i++) line[i] /= m;
  const i0 = Math.round(t * SR), D = tape.d;
  let p = 0, x1 = 0, ax = 0, ay = 0;
  for (let i = i0; i < D.length; i++) {
    const x = line[p], y = (x * (1 - damp) + x1 * damp) * loss;
    x1 = x;
    const z = c * y + ax - c * ay;     // allpass: tunes the fraction of a sample
    ax = y; ay = z;
    line[p] = z; if (++p >= N) p = 0;
    D[i] += x * g;
  }
  return tape;
}

/** Decaying partials with cheap recursive oscillators. parts = [[ratio, amp, t60], ...] */
export function ring(tape, { t = 0, f, g = 1, a = 0.003, parts }) {
  const i0 = Math.round(t * SR), D = tape.d, A = Math.max(1, Math.round(a * SR));
  for (const [q, amp, t60] of parts) {
    const w = TAU * f * q / SR;
    if (w > Math.PI * 0.92) continue;
    const dec = 10 ** (-3 / (t60 * SR)), c = 2 * Math.cos(w) * dec, c2 = dec * dec;
    let y1 = 0, y2 = -Math.sin(w) / dec * amp * g;      // starts at zero crossing
    for (let i = i0, n = 0; i < D.length; i++, n++) {
      const y = c * y1 - c2 * y2;
      y2 = y1; y1 = y;
      D[i] += n < A ? y * (0.5 - 0.5 * Math.cos(Math.PI * n / A)) : y;
    }
  }
  return tape;
}

/** Stereo impulse response of a small wooden hall. */
export function room(sr, sec = 1.5) {
  const n = Math.round(sr * sec), out = [new Float32Array(n), new Float32Array(n)];
  out.forEach((d, ch) => {
    const r = rng(31 + ch * 17);
    let lp = 0;
    for (let i = Math.round(sr * 0.012); i < n; i++) {
      const s = i / sr;
      lp += ((r() * 2 - 1) - lp) * (0.12 + 0.42 * Math.exp(-s * 3.2));      // the tail gets darker
      d[i] = lp * Math.exp(-6.2 * s / sec) * Math.min(1, (s - 0.012) / 0.02);
    }
    for (const [ms, g] of [[13, 0.5], [21, 0.4], [34, 0.32], [47, 0.24]]) d[Math.round(sr * (ms + ch * 2.7) / 1000)] += g;
    // no rumble
    let hp = 0;
    for (let i = 0; i < n; i++) { hp += (d[i] - hp) * 0.02; d[i] -= hp; }
  });
  return out;
}
