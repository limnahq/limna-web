// The conductor: owns the clock, the save file and the wiring between the
// simulation (sim/), the picture (gfx/), the sound (audio/) and the dialogs (ui/).
// Rules live in sim/, never here.

import * as sim from './sim/index.js';
import { createScene } from './gfx/scene.js';
import { createAudio } from './audio/audio.js';
import * as texts from './data/texts.js';
import * as screens from './ui/screens.js';
import * as hud from './ui/hud.js';
import * as plan from './ui/plan.js';
import * as field from './ui/field.js';
import * as tutorial from './ui/tutorial.js';

const SAVE = 'sista-droppen';
const SETTINGS = 'sista-droppen-val';
const DAILY = 'sista-droppen-dagens';

// Real seconds per game hour at 1x. Days hurry past, nights are the show.
const DAY_HOURS_PER_SECOND = 15 / 3.2;
const NIGHT_HOURS_PER_SECOND = 9 / 6.8;

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode: play on without a save */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* same */ } },
};
const readJson = (k, fallback) => { try { return JSON.parse(store.get(k)) || fallback; } catch { return fallback; } };

const params = new URLSearchParams(location.search);
const systemReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const settings = { ljud: 0.8, musik: 0.6, mindreRorelse: systemReduced, ...readJson(SETTINGS, {}) };

/** Same puzzle for everyone on the same calendar day, in Swedish time. */
export function dailySeed(date = new Date()) {
  const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', dateStyle: 'short' }).format(date);
  return { day, seed: Number(day.replaceAll('-', '')) };
}

const listeners = new Map();
const holds = new Set();
const canvas = document.getElementById('duk');
const root = document.getElementById('ui');
const audio = createAudio();

const game = {
  state: null,                         // null on the title screen; the farm behind it is only for show (demo)
  sim, audio, texts, settings,
  reduced: settings.mindreRorelse,
  speed: 1,
  daily: dailySeed(),

  get paused() { return holds.size > 0 || game.speed === 0; },
  get active() { return !!game.state; },
  /** { year, month, ... } of the saved campaign for the title button, or false. */
  get hasSave() { return game.peekSave() || false; },
  peekSave() {
    const s = sim.save.load(store.get(SAVE) || '');
    return s ? sim.see.hud(s) : null;
  },
  dailyBest() { const d = readJson(DAILY, null); return d && d.day === game.daily.day ? d : null; },

  setSpeed(n) { game.speed = n; game.emit('fart', n); },
  hold(reason) { holds.add(reason); game.emit('fart', game.speed); },
  release(reason) { holds.delete(reason); game.emit('fart', game.speed); },
  held(reason) { return holds.has(reason); },

  on(type, fn) {
    if (!listeners.has(type)) listeners.set(type, new Set());
    listeners.get(type).add(fn);
    return () => listeners.get(type).delete(fn);
  },
  emit(type, data) { for (const fn of listeners.get(type) || []) fn(data); },

  /** Every change to the simulation goes through here, so nothing forgets to save or redraw. */
  do(name, ...args) {
    if (!game.state) return { ok: false, reason: 'Inget spel igång' };
    const before = game.state.phase;
    const result = sim.cmd[name](game.state, ...args);
    if (name !== 'setCut') { persist(); game.emit('change', { name, args, result }); }
    if (game.state.phase !== before) game.emit('phase', { from: before, to: game.state.phase });
    return result;
  },

  start(mode = 'kampanj') {
    game.daily = dailySeed();
    const seed = mode === 'dagens' ? game.daily.seed : (Date.now() ^ (Math.random() * 1e9)) >>> 0;
    enter(sim.newGame({ mode, seed: params.has('seed') ? +params.get('seed') : seed, year: +(params.get('ar') || 1) }), true);
  },
  resume() {
    const s = sim.save.load(store.get(SAVE) || '');
    if (s) enter(s, false); else game.start('kampanj');
  },
  quit() {
    persist();
    game.state = null;
    holds.clear();
    attract();
    game.emit('titel');
    game.emit('phase', { from: null, to: 'titel' });
  },
  forget() { store.del(SAVE); },

  applySettings() {
    game.reduced = settings.mindreRorelse;
    document.documentElement.classList.toggle('mindre-rorelse', game.reduced);
    audio.setVolume({ ljud: settings.ljud, musik: settings.musik });
    store.set(SETTINGS, JSON.stringify(settings));
  },
};

function persist() {
  if (!game.state) return;
  if (game.state.mode === 'kampanj') store.set(SAVE, sim.save.dump(game.state));
  else if (game.state.phase === 'dagensklar') {
    const d = sim.see.daily(game.state), old = game.dailyBest();
    if (!old || d.score > old.score) store.set(DAILY, JSON.stringify({ day: game.daily.day, score: d.score, drops: d.drops }));
  }
}

function enter(state, isNew) {
  game.state = state;
  game.speed = 1;
  holds.clear();
  persist();
  game.emit('start', { isNew });
  game.emit('phase', { from: null, to: state.phase });
}

/** Behind the title the farm plays itself, with the game's own suggested plan. */
let demo = null;
function attract() {
  const s = sim.newGame({ mode: 'dagens', seed: game.daily.seed });
  try {
    sim.cmd.applyPlan(s, sim.see.suggest(s));
    sim.cmd.startWeek(s);
  } catch (e) { console.warn('attract', e); }
  demo = s;
}

const scene = createScene(canvas, {
  reduced: game.reduced,
  onTap(hit) { if (game.active) game.emit('tap', hit); else game.emit('titel-tap', hit); },
  onSweep(id, cut) {
    if (!game.active) return;
    if (cut >= 0.9) finishHarvest(id); else game.do('setCut', id, cut);
  },
  onSweepEnd() { /* a half cut field just stays half cut until the next sweep */ },
});
game.scene = scene;

function finishHarvest(id) {
  const r = game.do('harvest', id);
  if (r && r.ok) handle([{ type: 'skordad', field: id, ...r.result }]);
}
game.harvest = finishHarvest;

function handle(events) {
  for (const ev of events) {
    scene.event(ev);
    audio.event?.(ev);
    game.emit('event', ev);
  }
}

/** One mood per part of the game; the week follows the clock and the drought by itself. */
function mood(world) {
  if (!game.active) return 'titel';
  if (world.dance || game.state.phase === 'final') return 'fest';
  return { plan: 'plan', spel: 'vecka', handelse: 'vecka', rapport: 'vinter', vinter: 'vinter' }[game.state.phase] || 'plan';
}

const rate = (hour) => (hour >= 5 && hour < 20 ? DAY_HOURS_PER_SECOND : NIGHT_HOURS_PER_SECOND);

let last = performance.now();
let sinceSave = 0, sinceSound = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const s = game.state || demo;
  let world = sim.see.world(s);
  const running = s.phase === 'spel' && (!game.active || !game.paused);
  if (running) {
    const before = s.phase;
    const events = sim.advance(s, dt * rate(world.hour) * (game.active ? game.speed : 0.6));
    if (events.length) handle(events);
    if (s.phase !== before) {
      persist();
      game.emit('phase', { from: before, to: s.phase });
      if (!game.active) (s.phase === 'handelse' ? sim.cmd.choose(s, 0) : attract());
    }
    world = sim.see.world(game.state || demo);
    sinceSave += dt;
    if (sinceSave > 4) { sinceSave = 0; persist(); }
    game.emit('tick', world);
  }
  scene.frame(dt, world);
  sinceSound += dt;
  if (sinceSound > 0.2) { sinceSound = 0; audio.music(mood(world)); audio.scene(world, scene.cam); }
}

addEventListener('visibilitychange', () => {
  if (document.hidden) { persist(); game.hold('flik'); audio.suspend?.(); }
  else { last = performance.now(); game.release('flik'); audio.resume?.(); }
});
addEventListener('pagehide', persist);
addEventListener('pointerdown', () => audio.unlock(), { capture: true });
addEventListener('keydown', () => audio.unlock(), { capture: true });

screens.applyFrames?.(document.documentElement);
game.applySettings();
game.on('settings', game.applySettings);
// The planner and the dialogs were written apart and name the same doors differently.
game.on('visa', (what) => { if (what === 'veckoplan') game.emit('plan-oppna'); });
game.on('meny', () => game.emit('visa', 'meny'));
attract();
game.ui = Object.fromEntries(Object.entries({ hud, plan, field, tutorial, screens })
  .map(([name, mod]) => [name, mod.mount(root, game)]));
game.emit('titel');
if (params.has('debug')) window.game = game;

/** Paint the farm in small bites behind the loading screen, then open the gate. */
const LINES = ['Pumpen startar.', 'Slangen rullas ut.', 'Hunden letar upp sin pinne.', 'Bojen piper till.'];
const loadingText = document.getElementById('laddtext');
(function load() {
  const done = scene.warm(24, sim.see.world(demo));
  loadingText.textContent = LINES[Math.min(LINES.length - 1, Math.floor(done * LINES.length))];
  if (done < 1) { setTimeout(load, 0); return; }
  document.documentElement.classList.add('redo');
  last = performance.now();
  requestAnimationFrame(frame);
  if (params.get('start')) game.start(params.get('start'));
})();
