// What the farmer has entered, kept in the browser for the demo.
// In production this is the farm's rows in the backend database.

import { DEFAULT_CONFIG, DEFAULT_DEMO, SCENARIOS } from './defaults.js';
import { normalizeSoil } from './soil.js';
import { EMBEDDED } from './util.js';

const KEY = 'limna.demo.v1';
const clone = (x) => JSON.parse(JSON.stringify(x));
const near = (a, b) => a && b && Math.abs(a.lat - b.lat) < 0.01 && Math.abs(a.lon - b.lon) < 0.01;
/** Still the made-up demo farm, not one the farmer has put in with the guide. */
const isDemoFarm = (config) => config.farm?.name === DEFAULT_CONFIG.farm.name && near(config.farm?.location, DEFAULT_CONFIG.farm.location);

// Soil used to be a class name; now it is an object that says where it came from (soil.js).
const withSoil = (fields) => fields.map((f) => ({ ...f, soil: normalizeSoil(f.soil) }));

export function freshState() {
  const config = clone(DEFAULT_CONFIG);
  config.fields = withSoil(config.fields);
  return { config, log: [], demo: clone(DEFAULT_DEMO) };
}

export function loadState() {
  if (EMBEDDED) return freshState(); // the phone on the front page always shows the made-up farm
  try {
    return fromSaved(JSON.parse(localStorage.getItem(KEY) || 'null'));
  } catch {
    // Private browsing or a broken entry: start from the demo farm.
    return freshState();
  }
}

/** A saved state (from this browser or the server) with everything a later version added. */
export function fromSaved(saved) {
  const state = freshState();
  try {
    if (saved && saved.config && Array.isArray(saved.config.fields)) {
      // Settings added in a later version get their default value.
      for (const key of ['farm', 'pond', 'pump', 'prices', 'thresholds']) {
        state.config[key] = { ...state.config[key], ...saved.config[key] };
      }
      // Boundaries came after the first version: a saved demo field keeps the default's outline.
      state.config.fields = saved.config.fields.map((f) => {
        const d = DEFAULT_CONFIG.fields.find((x) => x.id === f.id);
        return f.polygon || !d?.polygon ? f : { ...f, polygon: d.polygon };
      });
      state.config.fields = withSoil(state.config.fields);
      // Wells came later. A saved farm without them keeps the demo's wells only if it is still
      // the demo farm, where they belong; a farm put in with the guide has none until the guide asks.
      if (Array.isArray(saved.config.wells)) state.config.wells = saved.config.wells;
      else if (!isDemoFarm(saved.config)) state.config.wells = [];
      state.log = Array.isArray(saved.log) ? saved.log : [];
      state.demo = { ...state.demo, ...saved.demo };
      if (!SCENARIOS[state.demo.scenario]) state.demo.scenario = DEFAULT_DEMO.scenario;
      if (saved.account) state.account = saved.account;
    }
  } catch {
    // Private browsing or a broken entry: start from the demo farm.
  }
  return state;
}

export function saveState(state) {
  if (EMBEDDED) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // The app still works for this visit.
  }
}
