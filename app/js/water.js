// The farm's water: the irrigation pond and its wells, each with a buoy of its own.
//
// The pond's figures come from model.js (buildPond). A well is simpler: the
// buoy hangs in it and measures how far down the water stands, the
// temperature and the conductivity. What matters to the farmer is how much
// water is left above the pump before it starts sucking air.
//
// Until wells have real buoys, their readings are simulated here, the same
// way the pond's are (seeded, so they never change between renders). Each
// well is placed on the farm: on a field, or near the nearest field's edge.

import { nearestOnEdge } from './edge.js';

const HOUR = 3600000;

// Below this much water over the pump intake, the well needs watching (m).
export const WELL_MARGIN_WARN = 2;
export const WELL_MARGIN_BAD = 1;
// A buoy that has not reported for this long is silent (minutes).
const SILENT_MIN = 180;

/** Is the point inside the ring? (ray casting on lat/lon, fine at farm scale) */
export function insideRing(point, ring) {
  const [y, x] = point;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [yi, xi] = ring[i];
    const [yj, xj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Where a water source lies in relation to the fields:
 *   { fieldId, inside: true }                  on the field
 *   { fieldId, inside: false, distanceM }      nearest field, by its edge
 *   null                                       no location or no fields with a boundary
 */
export function placeOnFarm(location, fields) {
  if (!Array.isArray(location)) return null;
  const shaped = (fields || []).filter((f) => Array.isArray(f.polygon) && f.polygon.length >= 3);
  const on = shaped.find((f) => insideRing(location, f.polygon));
  if (on) return { fieldId: on.id, inside: true };
  let best = null;
  for (const f of shaped) {
    const hit = nearestOnEdge(location, f.polygon);
    if (hit && (!best || hit.distanceM < best.distanceM)) best = { fieldId: f.id, inside: false, distanceM: hit.distanceM };
  }
  return best;
}

// --- Simulated well buoy ---------------------------------------------------

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
const unit = (seed) => (hash(seed) % 10000) / 10000; // 0–1, repeatable

/** Depth to water below the well's top, in metres, at time t. */
function depthToWater(well, t) {
  const base = well.restDepthM ?? 4;
  // Slow seasonal sink, and a drawdown in the night hours when the pump runs.
  const day = Math.floor(t / (24 * HOUR));
  const seasonal = 0.6 * Math.sin(day / 58 + unit(`${well.id}/phase`) * 6);
  const hour = new Date(t).getHours();
  const pumping = hour >= 22 || hour < 5 ? (well.drawdownM ?? 1.2) * (0.7 + 0.3 * unit(`${well.id}/${day}`)) : 0;
  const wobble = (unit(`${well.id}/${Math.floor(t / HOUR)}`) - 0.5) * 0.06;
  return base + seasonal + pumping + wobble;
}

/** One well, with its latest reading, a day of history and its status. */
export function buildWell(well, fields, now) {
  // The buoy reports every 15 minutes; one well can be set up as silent in the demo.
  const t = Math.floor(now / (15 * 60000)) * 15 * 60000 - (well.demoSilentMin ?? 0) * 60000;
  const ageMin = (now - t) / 60000;
  const depth = depthToWater(well, t);
  const pumpDepth = well.pumpDepthM ?? 8;
  const margin = pumpDepth - depth;
  const history = [];
  for (let i = 96; i >= 0; i--) {
    const ti = t - i * 15 * 60000;
    history.push({ t: ti, depth: depthToWater(well, ti) });
  }
  const dayAgo = history[0].depth;
  const reading = {
    t,
    depth,
    temp: 8.2 + unit(`${well.id}/temp`) * 1.2,
    ec: Math.round(380 + unit(`${well.id}/ec`) * 220),
    batt: Math.round(62 + unit(`${well.id}/batt`) * 36),
  };
  const silent = ageMin > SILENT_MIN;
  const status = silent ? 'warn' : margin < WELL_MARGIN_BAD ? 'bad' : margin < WELL_MARGIN_WARN ? 'warn' : 'ok';
  return {
    kind: 'well',
    id: well.id,
    name: well.name,
    buoyId: well.buoyId,
    location: well.location,
    wellDepth: well.depthM ?? 40,
    pumpDepth,
    capacityM3h: well.capacityM3h ?? null,
    reading,
    ageMin,
    silent,
    margin,
    change24h: depth - dayAgo, // positive = the water has sunk
    history,
    status,
    place: placeOnFarm(well.location, fields),
    simulated: true,
  };
}

// --- All sources -----------------------------------------------------------

/** The pond first, then the wells, in a shape the Vatten page lists. */
export function waterSources(pond, config, wells) {
  const pondSource = {
    kind: 'pond',
    id: config.pond.id,
    name: pond.name,
    buoyId: pond.buoyId,
    location: config.pond.location,
    status: pond.status,
    silent: pond.latest.silent,
    place: placeOnFarm(config.pond.location, config.fields),
  };
  return [pondSource, ...wells];
}

/** One line on the whole: what the farmer needs to know first. */
export function waterSummary(sources, pond) {
  const silent = sources.filter((s) => s.silent).length;
  const bad = sources.filter((s) => s.status === 'bad').length;
  const warn = sources.filter((s) => s.status === 'warn').length;
  const status = bad ? 'bad' : warn ? 'warn' : 'ok';
  const wells = sources.filter((s) => s.kind === 'well');
  return {
    status,
    count: sources.length,
    wells: wells.length,
    silent,
    bad,
    warn,
    pondDaysLeft: pond.daysLeft,
    wellsOk: wells.filter((w) => w.status === 'ok').length,
  };
}
