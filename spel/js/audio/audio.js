// All sound in Sista droppen. Everything is synthesised here, no files, no network.
//
//   const audio = createAudio()
//   audio.unlock()                      call from the first tap or key press (safe to call again)
//   audio.play(name, opts?)             opts: vel 0..1, pan -1..1, at {x, y} (tile, sets pan and level from the view),
//                                       delay s; skord: step 0..n; tuta: variant 'epa' | 'bil'; sag: who, char | text
//   audio.music(mood | null)            titel plan vecka-dag vecka-natt torka vinter fest,
//                                       or 'vecka': follows the clock and the drought of the last scene() by itself
//   audio.scene(world | null, view?)    ~5 times a second. view = scene.cam, or { x, y (tile in the middle), zoom (1..4), r? (tiles to the edge) };
//                                       jets, tractors, rain, wind, night in view win over what the world says. null = silence
//   audio.event(simEvent)               optional: plays what belongs to a sim event
//   audio.setVolume({ ljud, musik })    0..1 each
//   audio.setMuted(bool), audio.muted, audio.suspend(), audio.resume()
//
// Nothing here throws: without Web Audio, or before unlock(), every call is a no-op
// and the last wanted mood starts as soon as sound is allowed.
import { createEngine } from './engine.js';
import { Music } from './music.js';
import { Ambience, LOOPS, CALLS } from './ambience.js';
import { TAPES, ACTS } from './sfx.js';
import { INSTRUMENTS, sampleFor } from './instruments.js';

const LOOKAHEAD = 0.28, BEAT = 70;                 // seconds planned ahead, ms between plans
const taper = (v) => Math.max(0, Math.min(1, v)) ** 1.6;      // a slider that feels even to the ear

/** The whole band on a given context. Used by createAudio and by the offline tests. */
export function createBand(ctx, opts = {}) {
  const E = createEngine(ctx, opts);
  for (const set of [TAPES, LOOPS, CALLS]) for (const [k, f] of Object.entries(set)) E.recipes.set(k, f);
  // effects that play on instruments share one small strip with a bit of room
  E.near = E.gain(0.72, E.fx); E.near.connect(E.gain(0.22, E.roomSound));
  const amb = new Ambience(E);
  const mus = new Music(E, { seed: opts.seed ?? Math.floor(Math.random() * 1e6), ticker: (t, w, back, turn) => amb.tick(t, w, back, turn), look: () => amb.look() });
  Object.defineProperty(E, 'key', { get: () => mus.key });
  return { E, amb, mus, step(now, until) { mus.schedule(now, until); amb.step(now, until, mus.playing > 0 && mus.family === 'vecka' && amb.look().night > 0.3); } };
}

const EVENTS = {
  flytt: ['traktor-start', { vel: 0.7 }], 'vatten-start': ['kanon-start'], kaffe: ['kaffe'], mogen: ['boj-ping', { vel: 0.7 }], torr: ['fel', { vel: 0.6 }],
  aska: ['aska'], lacka: ['lacka'], alger: ['lacka', { vel: 0.6 }], 'an-stangd': ['bestallning-miss'], 'an-oppen': ['plask'], fynd: ['stjarna-1'],
  prognos: ['papper'], handelse: ['oppna'], 'bil-blot': ['torkare'],
};

export function createAudio() {
  const Ctx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  let ctx = null, band = null, timer = 0, muted = false, away = false, mood = null, last = null;
  const vol = { ljud: 1, musik: 1 }, seen = new Map();

  const safe = (fn) => { try { return fn(); } catch (e) { if (!safe.told) { safe.told = true; console.warn('Ljudet hakade upp sig:', e); } } };
  const ready = () => band && ctx.state === 'running' && !muted;

  function levels(now = false) {
    if (!band) return;
    const t = ctx.currentTime, set = (p, v) => (now ? p.setValueAtTime(v, t) : p.setTargetAtTime(v, t, 0.06));
    set(band.E.music.gain, muted ? 0 : taper(vol.musik));
    set(band.E.sound.gain, muted ? 0 : taper(vol.ljud));
  }
  function beat() {
    if (!band || ctx.state !== 'running') return;
    safe(() => band.step(ctx.currentTime, ctx.currentTime + LOOKAHEAD));
  }
  function run(on) {
    if (on && !timer) timer = setInterval(beat, BEAT);
    if (!on && timer) { clearInterval(timer); timer = 0; }
  }
  // Paint the most needed samples in small bites, so that the first tap is not late.
  function warm() {
    const E = band.E, todo = ['klick', 'droppe', 'sug', 'svep', 'borste-1', 'borste-2', 'skaka', 'stamp', 'tra', 'papper', 'kanon-tick-1', 'kanon-tick-2', 'kanon-tick-3', 'skar', 'mynt', 'kaffe', 'plask', 'traktor-start', 'vind', 'porl', 'koltrast-0', 'koltrast-1', 'syrsor'].map((k) => () => E.buffer(k));
    for (const [name, from, to] of [['kalimba', 66, 90], ['piano', 50, 80], ['harpa', 50, 80], ['bas', 38, 52]]) for (let m = from; m <= to; m += INSTRUMENTS[name].step) todo.push(() => E.noteBuffer(name, sampleFor(name, m).base));
    const bite = () => { const f = todo.shift(); if (!f) return; safe(f); setTimeout(bite, 24); };
    setTimeout(bite, 60);
  }

  const api = {
    unlock() {
      safe(() => {
        if (!Ctx) return;
        if (!ctx) {
          // on a phone, play along with whatever the player is listening to already
          try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* only Safari has it */ }
          ctx = new Ctx({ latencyHint: 'balanced' });
          band = createBand(ctx);
          levels(true);
          if (last) band.amb.scene(...last);
          if (mood) band.mus.set(mood, ctx.currentTime);
          warm();
        }
        if (away || muted) return;
        const go = () => run(true);
        if (ctx.state === 'running') go(); else ctx.resume()?.then(go, () => {});
      });
    },
    play(name, opts = {}) {
      safe(() => {
        const act = ACTS[name];
        if (!act || !ready() || band.E.live > 70) return;
        const t = ctx.currentTime, gap = name === 'skord' ? 0.028 : name === 'sag' || name === 'prat' ? 0 : 0.045;
        if (t - (seen.get(name) ?? -1) < gap) return;                 // the same thing twice at once is only louder
        seen.set(name, t);
        const o = { vel: 1, pan: 0, ...opts };
        if (o.at && band.amb.view) { const p = band.amb.hear(o.at, 1.3); o.pan = p.pan; o.vel *= p.level; }
        act(band.E, t + 0.004 + (o.delay || 0), o);
      });
    },
    scene(world, view) { last = world || view ? [world, view] : null; if (band && ctx.state === 'running') safe(() => band.amb.scene(world, view)); },
    music(m) { mood = m || null; if (band) safe(() => band.mus.set(mood, ctx.currentTime)); },
    event(ev) {
      if (!ev) return;
      if (ev.type === 'bestallning') return api.play(ev.ok ? 'bestallning-klar' : 'bestallning-miss');
      if (ev.type === 'skordad') return api.play(ev.top ? 'topp' : 'skord-klar');
      const e = EVENTS[ev.type];
      if (e) api.play(e[0], { ...e[1] });
    },
    setVolume(v = {}) { for (const k of ['ljud', 'musik']) if (Number.isFinite(v[k])) vol[k] = v[k]; safe(levels); },
    get volume() { return { ...vol }; },
    get muted() { return muted; },
    setMuted(on) {
      muted = !!on;
      safe(() => {
        levels();
        if (!ctx) return;
        if (muted) { run(false); setTimeout(() => { if (muted && ctx.state === 'running') ctx.suspend(); }, 350); } else if (!away) api.unlock();
      });
    },
    suspend() { away = true; safe(() => { run(false); if (ctx && ctx.state === 'running') ctx.suspend(); }); },
    resume() { away = false; if (ctx) api.unlock(); },
    get unlocked() { return !!ctx && ctx.state === 'running'; },
    get names() { return Object.keys(ACTS); },
    get moods() { return ['titel', 'plan', 'vecka-dag', 'vecka-natt', 'torka', 'vinter', 'fest']; },
    /** For the test page. */
    get debug() { return band && { live: band.E.live, piece: band.mus.piece?.theme.name ?? null, key: band.mus.key, layers: [...band.amb.layers.keys()] }; },
  };
  return api;
}
