// Real weather forecast for the farm, from SMHI's open data.
//
// SMHI's point forecast (category snow1g) is free, also for commercial use,
// under CC BY 4.0: SMHI must be named as the source, and we must say that we
// have worked on the data (daily sums and evaporation are ours). No key is
// needed and the API answers browsers directly.
//   https://opendata.smhi.se/apidocs/metfcst/
//
// The last forecast that arrived is kept in the browser, so the page still
// shows something, with its time, when there is no coverage.
//
// parseSmhi() and dailySummary() are pure, so they can be tested without a network.

import { et0Hargreaves } from './sim.js';

const API = 'https://opendata-download-metfcst.smhi.se/api/category/snow1g/version/1/geotype/point';
const CACHE_KEY = 'limna.weather.v1';
const MAX_AGE_MS = 30 * 60000; // SMHI updates the forecast about once an hour
const TZ = 'Europe/Stockholm';
const HOUR = 3600000;
// Shown inside the phone on limna.se's front page: the visitor has not opened the app,
// so nothing is kept in their browser (lagen om elektronisk kommunikation 9 kap. 28 §).
const EMBEDDED = typeof window !== 'undefined' && (() => { try { return window.self !== window.top; } catch { return true; } })();

// SMHI's weather symbols, 1–27.
export const SYMBOLS = [
  null,
  ['Klart', 'sun'], ['Nästan klart', 'sun'], ['Växlande molnighet', 'cloudsun'], ['Halvklart', 'cloudsun'],
  ['Molnigt', 'cloud'], ['Mulet', 'cloud'], ['Dimma', 'fog'],
  ['Lätta regnskurar', 'rain'], ['Regnskurar', 'rain'], ['Kraftiga regnskurar', 'rain'], ['Åskskurar', 'thunder'],
  ['Lätta byar av snöblandat regn', 'sleet'], ['Byar av snöblandat regn', 'sleet'], ['Kraftiga byar av snöblandat regn', 'sleet'],
  ['Lätta snöbyar', 'snow'], ['Snöbyar', 'snow'], ['Kraftiga snöbyar', 'snow'],
  ['Lätt regn', 'rain'], ['Regn', 'rain'], ['Kraftigt regn', 'rain'], ['Åska', 'thunder'],
  ['Lätt snöblandat regn', 'sleet'], ['Snöblandat regn', 'sleet'], ['Kraftigt snöblandat regn', 'sleet'],
  ['Lätt snöfall', 'snow'], ['Snöfall', 'snow'], ['Ymnigt snöfall', 'snow'],
];

export const symbolText = (code) => SYMBOLS[code]?.[0] ?? '';
export const symbolIcon = (code) => SYMBOLS[code]?.[1] ?? 'cloud';
const hasPrecip = (code) => code >= 8 && code !== 7;

// Calendar day and hour in Swedish time, whatever time zone the phone is set to.
const partsFmt = new Intl.DateTimeFormat('sv-SE', {
  timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
});
export function localParts(ts) {
  const p = Object.fromEntries(partsFmt.formatToParts(new Date(ts)).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
}

/**
 * SMHI's answer → a list of points, oldest first.
 * Precipitation is the amount over the interval that ends at the point
 * (1, 3, 6 or 12 hours further out in the forecast), in mm.
 */
export function parseSmhi(json) {
  const points = (json.timeSeries || []).map((row) => {
    const d = row.data || {};
    const t = Date.parse(row.time);
    const start = row.intervalParametersStartTime ? Date.parse(row.intervalParametersStartTime) : t - HOUR;
    return {
      t,
      start,
      temp: d.air_temperature,
      rain: Math.max(0, d.precipitation_amount_mean ?? 0),
      rainMax: Math.max(0, d.precipitation_amount_max ?? 0),
      rainProb: d.probability_of_precipitation ?? null,
      wind: d.wind_speed,
      gust: d.wind_speed_of_gust,
      windDir: d.wind_from_direction,
      symbol: d.symbol_code,
    };
  }).filter((p) => Number.isFinite(p.t) && Number.isFinite(p.temp));
  return {
    issued: Date.parse(json.referenceTime || json.approvedTime || json.createdTime) || null,
    lat: json.geometry?.coordinates?.[1] ?? null,
    lon: json.geometry?.coordinates?.[0] ?? null,
    points,
  };
}

/**
 * Points → one row per calendar day, in Swedish time.
 * Rain over a 6 or 12 hour interval that crosses midnight is shared between
 * the two days by the hour. A day the forecast covers for less than half of
 * is left out, except today.
 *
 * Returns [{ date, tMin, tMax, rain, rainMax, rainProb, wind, gust, symbol, et0, hours }]
 */
export function dailySummary(forecast, now, latitude) {
  const today = localParts(now).date;
  const days = new Map();
  const day = (date) => {
    if (!days.has(date)) {
      days.set(date, { date, temps: [], rain: 0, rainMax: 0, rainProb: 0, wind: 0, gust: 0, hours: 0, symbols: [] });
    }
    return days.get(date);
  };

  for (const p of forecast.points) {
    const span = Math.max(1, Math.round((p.t - p.start) / HOUR));
    for (let h = 0; h < span; h++) {
      const d = day(localParts(p.start + h * HOUR + HOUR / 2).date);
      d.rain += p.rain / span;
      d.rainMax += p.rainMax / span;
      d.hours += 1;
    }
    const at = localParts(p.t);
    const d = day(at.date);
    d.temps.push(p.temp);
    d.rainProb = Math.max(d.rainProb, p.rainProb ?? 0);
    d.wind = Math.max(d.wind, p.wind ?? 0);
    d.gust = Math.max(d.gust, p.gust ?? 0);
    d.symbols.push({ hour: at.hour, code: p.symbol, rain: p.rain });
  }

  const doy = (iso) => Math.round((Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) - Date.UTC(+iso.slice(0, 4), 0, 1)) / 86400000) + 1;

  return [...days.values()]
    .filter((d) => d.date >= today && d.temps.length && (d.date === today || d.hours >= 12))
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((d) => {
      const tMin = Math.min(...d.temps);
      const tMax = Math.max(...d.temps);
      return {
        date: d.date,
        tMin,
        tMax,
        rain: d.rain,
        rainMax: d.rainMax,
        rainProb: d.rainProb,
        wind: d.wind,
        gust: d.gust,
        symbol: daySymbol(d.symbols, d.rain),
        // SMHI gives no evaporation, so it is estimated from the temperatures (Hargreaves, FAO-56 eq. 52).
        et0: tMax > tMin ? et0Hargreaves(tMin, tMax, latitude, doy(d.date)) : 0,
        hours: d.hours,
      };
    });
}

/** The symbol that says most about a day: the wettest one if it rains, otherwise the one nearest midday. */
function daySymbol(symbols, rain) {
  if (!symbols.length) return null;
  if (rain >= 1) {
    const wet = symbols.filter((s) => hasPrecip(s.code)).sort((a, b) => b.rain - a.rain || b.code - a.code);
    if (wet.length) return wet[0].code;
    // The amount is the mean of SMHI's ensemble, so rain can be expected on a day
    // whose single most likely sky is dry. Call it showers rather than "Klart".
    return 8;
  }
  return symbols.slice().sort((a, b) => Math.abs(a.hour - 13) - Math.abs(b.hour - 13))[0].code;
}

// --- Fetching and the cache ------------------------------------------------

let current = null;   // { forecast, fetchedAt, lat, lon }
let inFlight = null;
let lastError = null;
let lastTry = 0;
let lastTryAt = null; // the place lastTry was for: a new place is fetched at once
let outside = false; // the last answer said the farm lies outside SMHI's area
const RETRY_MS = 60000; // without coverage, try again at most once a minute

const sameSpot = (c, loc) => c && Math.abs(c.lat - loc.lat) < 0.01 && Math.abs(c.lon - loc.lon) < 0.01;

function readCache(loc) {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    return sameSpot(c, loc) ? c : null;
  } catch {
    return null;
  }
}

function writeCache(c) {
  if (EMBEDDED) return;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(c));
  } catch {
    // Full or blocked storage: the forecast still shows for this visit.
  }
}

/**
 * What the weather page has to show right now, without waiting.
 * { status: 'ok' | 'loading' | 'stale' | 'error' | 'noplace' | 'outside', forecast, fetchedAt, error }
 *   stale = an older forecast is shown because a new one could not be fetched
 */
export function weatherState(loc) {
  if (!loc) return { status: 'noplace', error: 'Gården saknar plats.' };
  if (!sameSpot(current, loc)) current = readCache(loc);
  if (outside && !inFlight && sameSpot(lastTryAt, loc)) return { status: 'outside', error: lastError };
  if (!current) return { status: inFlight ? 'loading' : 'error', error: lastError };
  return { status: lastError ? 'stale' : 'ok', forecast: current.forecast, fetchedAt: current.fetchedAt, error: lastError };
}

/** Fetch a new forecast if the one we have is old. Calls onChange when there is something new to show. */
export function refreshWeather(loc, onChange, { force = false } = {}) {
  if (!loc || inFlight) return;
  if (!sameSpot(current, loc)) current = readCache(loc);
  if (!force && current && Date.now() - current.fetchedAt < MAX_AGE_MS && !lastError) return;
  if (!force && sameSpot(lastTryAt, loc) && Date.now() - lastTry < RETRY_MS) return;
  lastTry = Date.now();
  lastTryAt = { lat: loc.lat, lon: loc.lon };

  // SMHI wants at most six decimals, longitude first.
  const url = `${API}/lon/${loc.lon.toFixed(4)}/lat/${loc.lat.toFixed(4)}/data.json`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  outside = false;
  inFlight = fetch(url, { signal: controller.signal })
    .then((r) => {
      // SMHI answers 400/404 for a point outside its forecast area (roughly the Nordic countries).
      if (r.status === 400 || r.status === 404) throw Object.assign(new Error('outside'), { outside: true });
      if (!r.ok) throw new Error(`SMHI svarade ${r.status}`);
      return r.json();
    })
    .then((json) => {
      const forecast = parseSmhi(json);
      if (!forecast.points.length) throw new Error('Prognosen var tom');
      current = { forecast, fetchedAt: Date.now(), lat: loc.lat, lon: loc.lon };
      lastError = null;
      writeCache(current);
    })
    .catch((err) => {
      outside = Boolean(err.outside);
      lastError = err.outside
        ? 'SMHI har ingen prognos för gårdens plats. Deras prognos täcker Norden.'
        : navigator.onLine === false || err.name === 'AbortError' || err instanceof TypeError
        ? 'Ingen kontakt med SMHI.'
        : 'Prognosen gick inte att läsa.';
    })
    .finally(() => {
      clearTimeout(timer);
      inFlight = null;
      onChange();
    });
}

// --- The farm's place name -------------------------------------------------
//
// Coordinates mean little to a farmer, so the weather page names the nearest
// village or town ("nära Höör"). It is looked up once per place with
// OpenStreetMap's Nominatim, the same service the farm guide searches with,
// and kept in the browser. Nominatim allows at most one request a second;
// this makes one per farm location.

const PLACE_KEY = 'limna.place.v1';
const placeKey = (loc) => `${loc.lat.toFixed(3)},${loc.lon.toFixed(3)}`;
let placeInFlight = null;
let placeFailedFor = null;
const placeMemory = {}; // when embedded: kept for this visit only

function readPlaces() {
  try {
    return { ...(JSON.parse(localStorage.getItem(PLACE_KEY) || '{}') || {}), ...placeMemory };
  } catch {
    return { ...placeMemory };
  }
}

/** Nominatim's reverse answer → the name a farmer would say the farm is near, or null. */
export function placeFromNominatim(json) {
  const a = json?.address || {};
  // Zoom 16 gives the nearest village; at a farmyard Nominatim may name only the farm and the municipality.
  const name = a.village || a.town || a.city || a.hamlet || a.suburb || null;
  const municipality = a.municipality || null; // as written, e.g. "Lunds kommun"
  if (name) return { name, municipality: municipality && !municipality.startsWith(name) ? municipality : null };
  return municipality ? { name: municipality, municipality: null } : null;
}

/** The farm's place name if it is known, else null. Never waits. */
export function placeName(loc) {
  if (!loc) return null;
  return readPlaces()[placeKey(loc)] ?? null;
}

/** Look the place name up if it is not known yet. Calls onChange once it is. */
export function refreshPlace(loc, onChange) {
  if (!loc || placeInFlight || placeName(loc)) return;
  const key = placeKey(loc);
  if (placeFailedFor === key) return; // one try per place and visit
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=16&accept-language=sv&lat=${loc.lat.toFixed(5)}&lon=${loc.lon.toFixed(5)}`;
  placeInFlight = fetch(url)
    .then((r) => (r.ok ? r.json() : null))
    .then((json) => {
      const place = placeFromNominatim(json);
      if (!place) throw new Error('no place');
      const all = readPlaces();
      all[key] = place;
      if (EMBEDDED) placeMemory[key] = place;
      else try {
        localStorage.setItem(PLACE_KEY, JSON.stringify(all));
      } catch {
        // Storage full or blocked: the coordinates still show.
      }
      onChange();
    })
    .catch(() => {
      placeFailedFor = key;
    })
    .finally(() => {
      placeInFlight = null;
    });
}
