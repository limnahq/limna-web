// The studio: context, mixing desk, sample cache and the two ways of making a
// sound (a note on an instrument, a shot of a prerendered buffer).
//
//   decks (music) ──┐
//   ambience ───────┼─> master ─> limiter ─> soft clip ─> out
//   effects ────────┘        room = one shared reverb
import { SR, room } from './dsp.js';
import { INSTRUMENTS, HITS, sampleFor, renderNote, levelOf } from './instruments.js';

const db = (x) => 10 ** (x / 20);

export function createEngine(ctx, { log = null } = {}) {
  const gain = (v, ...to) => { const g = ctx.createGain(); g.gain.value = v; to.forEach((n) => g.connect(n)); return g; };

  // master: gentle limiter. The compressor adds its own make-up gain, which we take back.
  const clip = ctx.createWaveShaper(), curve = new Float32Array(2049);
  for (let i = 0; i < curve.length; i++) {
    const x = i / 1024 - 1, a = Math.abs(x), y = a < 0.7 ? a : 0.7 + 0.26 * Math.tanh((a - 0.7) / 0.26);
    curve[i] = Math.sign(x) * y;
  }
  clip.curve = curve; clip.connect(ctx.destination);
  const TH = -8, RATIO = 12, makeup = -0.6 * (TH - TH / RATIO) - 0.7;   // dB the compressor adds, measured
  const post = gain(db(-makeup), clip);
  const lim = ctx.createDynamicsCompressor();
  lim.threshold.value = TH; lim.ratio.value = RATIO; lim.knee.value = 4; lim.attack.value = 0.003; lim.release.value = 0.2;
  lim.connect(post);
  const master = gain(1, lim);

  // trim: with both sliders at full the band peaks around -9 dBFS and leaves room for effects
  const music = gain(1, master), duck = gain(1, gain(0.74, music));      // duck steps back for fanfares
  const sound = gain(1, master), nature = gain(1, sound), fx = gain(1, sound);
  const conv = ctx.createConvolver(), ir = room(ctx.sampleRate, 1.5), irb = ctx.createBuffer(2, ir[0].length, ctx.sampleRate);
  irb.copyToChannel(ir[0], 0); irb.copyToChannel(ir[1], 1);
  conv.buffer = irb;
  // two returns, so that the volume sliders also rule over the echo
  const conv2 = ctx.createConvolver(); conv2.buffer = irb;
  conv.connect(gain(0.85, duck)); conv2.connect(gain(0.85, sound));
  const roomMusic = gain(1, conv), roomSound = gain(1, conv2);

  // ---- samples ----
  const cache = new Map(), rates = new Map(), recipes = new Map(Object.entries(HITS));
  function buffer(key, make) {
    let b = cache.get(key);
    if (b) return b;
    const f = make || recipes.get(key);
    if (!f) return null;
    const t = f();
    b = ctx.createBuffer(1, t.d.length, SR);
    b.copyToChannel(t.d, 0);
    cache.set(key, b); rates.set(key, t.rate || 1);
    return b;
  }
  const noteBuffer = (name, midi) => { const s = sampleFor(name, midi); return { ...s, buf: buffer(s.key, () => renderNote(name, s.n)) }; };

  // ---- voices ----
  let live = 0;
  function source(buf, t, rate, loop) {
    const src = ctx.createBufferSource();
    src.buffer = buf; src.playbackRate.value = rate; src.loop = !!loop;
    const g = ctx.createGain();
    src.connect(g); live++;
    src.onended = () => { live--; src.disconnect(); g.disconnect(); };
    src.start(Math.max(0, t));
    return { src, g };
  }

  const E = {
    ctx, music, duck, sound, nature, fx, roomMusic, roomSound, log, gain, buffer, recipes, rates,
    get now() { return ctx.currentTime; },
    noteBuffer,
    get live() { return live; },

    /** One note. dur = seconds it is held; plucked strings ring on a little by themselves. */
    note(name, midi, t, dur, vel, out, tag) {
      const ins = INSTRUMENTS[name];
      if (!ins || vel < 0.02) return null;
      const { key, base, buf } = noteBuffer(name, midi);
      const rate = 2 ** ((midi - base) / 12) / (rates.get(key) || 1), { src, g } = source(buf, t, rate, ins.loop);
      const v = vel * levelOf(name, midi);
      if (ins.loop) {
        const a = Math.min(ins.att, dur * 0.4);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(v, t + a);
        if (dur > 0.9) g.gain.linearRampToValueAtTime(v * 0.82, t + dur);
        g.gain.setTargetAtTime(0, t + dur, ins.rel);
        src.stop(t + dur + ins.rel * 7);
      } else {
        g.gain.setValueAtTime(v, t);
        g.gain.setTargetAtTime(0, t + dur, ins.rel);
        src.stop(t + dur + ins.rel * 7);
      }
      g.connect(out);
      if (log) log.push({ t, midi, dur, vel, ins: name, tag });
      return { src, g };
    },

    /** One prerendered sound. room 0..1 = how much of it is heard as echo. */
    shot(key, { t = ctx.currentTime, vel = 1, rate = 1, pan = 0, out = fx, room: wet = 0 } = {}) {
      const buf = buffer(key);
      if (!buf || vel < 0.004) return null;
      const { src, g } = source(buf, t, rate, false);
      g.gain.setValueAtTime(vel, t);
      let end = g;
      if (pan && ctx.createStereoPanner) { end = ctx.createStereoPanner(); end.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(end); }
      end.connect(out);
      if (wet > 0) { const w = gain(wet, out === duck ? roomMusic : roomSound); end.connect(w); const done = src.onended; src.onended = () => { done(); w.disconnect(); end.disconnect(); }; }
      return { src, g };
    },

    /** A loop that keeps running with a level we can move. */
    loop(key, out = nature) {
      const buf = buffer(key), src = ctx.createBufferSource(), g = gain(0), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : gain(1);
      src.buffer = buf; src.loop = true;
      src.connect(g); g.connect(pan); pan.connect(out);
      src.start(ctx.currentTime, Math.random() * buf.duration);
      return {
        src, g, pan,
        stop(t) { try { src.stop(t); } catch { /* already gone */ } src.onended = () => { src.disconnect(); g.disconnect(); pan.disconnect(); }; },
      };
    },

    /** Music steps back for a moment. */
    dip(t, depth = 0.45, sec = 1.2) {
      const p = duck.gain;
      p.cancelScheduledValues(t);
      p.setTargetAtTime(depth, t, 0.05);
      p.setTargetAtTime(1, t + sec, 0.35);
    },
  };
  return E;
}
