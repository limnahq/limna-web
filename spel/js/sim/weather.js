// The true weather of a season, and what the forecast says about it. The truth is
// worked out from the seed when needed and never stored in the save file.
import { DAYS, WINDY, YEAR } from '../data/balance.js';
import { normal, rng } from './rng.js';

const N = DAYS + 1;
/** Thirst factor for a day's mean temperature: 1 at 21 degrees. */
export const heat = (T) => Math.max(0.6, Math.min(1.6, 1 + (T - 21) * 0.055));

// Chance that the forecast shows rain k days ahead when it will rain, and when it will not.
const HIT = [0.97, 0.92, 0.85, 0.75, 0.66, 0.58, 0.5], FALSE = [0.01, 0.04, 0.08, 0.13, 0.18, 0.22, 0.26];
const SURE = [1, 0.92, 0.8, 0.65, 0.5, 0.38, 0.28];

const memo = new Map();
export function season(seed, year, daily = false) {
  const key = `${seed}|${year}|${daily}`;
  if (!memo.has(key)) { if (memo.size > 40) memo.clear(); memo.set(key, make(seed, year, daily)); }
  return memo.get(key);
}

function make(seed, year, daily) {
  const V = daily ? dailyClimate(seed) : YEAR[year].weather, r = rng(seed * 31 + year * 7919 + (daily ? 5 : 0));
  const rain = new Float64Array(N), rainAt = new Float64Array(N), rainH = new Float64Array(N), T = new Float64Array(N), windN = new Float64Array(N), windD = new Float64Array(N), hot = new Uint8Array(N);
  for (const [a, b, len] of V.heat) { const s = a + Math.floor(r() * (b - a + 1)); for (let d = s; d < s + len && d < N; d++) hot[d] = 1; }
  let wetBefore = false, cloudburst = -1;
  const burstDay = 8 + Math.floor(r() * 16), burstRain = r() < 0.6, tryBurst = !daily && r() < 0.5 && year !== 5;
  for (let d = 0; d < N; d++) {
    const p = hot[d] ? V.p * 0.12 : V.p * (wetBefore ? 1.35 : 0.95), u = r(), x = r(), at = r(), len = r();
    let mm = u < p ? Math.round(Math.max(3, Math.min(32, -Math.log(1 - x) * V.mm * 0.75 + V.mm * 0.25))) : 0;
    if (year === 1 && !daily && d < 3) mm = 0;                           // the first week has to teach watering, not luck
    if (tryBurst && d === burstDay && !hot[d]) { cloudburst = d; mm = burstRain ? 30 : 0; }
    rain[d] = mm;
    wetBefore = mm > 0;
    rainAt[d] = d === cloudburst ? 1 : Math.floor(at * 34) / 2 + 2;      // hours after 05:00
    rainH[d] = mm >= 20 ? 2 : 2 + Math.floor(len * 3);
    T[d] = V.T + normal(r) * 1.5 + (hot[d] ? 6 : 0) - (mm ? 3 : 0);
    const a = r(), b = r(), c = r(), e = r();
    windN[d] = a < V.windN && !(year === 1 && d < 2) ? 3.4 + b * 3.2 : 0.8 + b * 1.9;
    windD[d] = c < V.windD ? 3.4 + e * 4.5 : 1.2 + e * 1.7;
  }
  // The same dice per target day: the closer it gets, the more it agrees with the truth.
  const dice = Array.from({ length: N }, () => [r(), normal(r), normal(r), normal(r)]);
  const S = { rain, rainAt, rainH, T, windN, windD, hot, cloudburst, V };

  S.forecast = (from, d, better = false, exact = false) => {
    const k = Math.max(0, Math.min(6, d - from) - (better ? 2 : 0)), i = Math.min(N - 1, d), wet = rain[i] > 0, z = dice[i];
    if (exact) return { p: wet ? 1 : 0, mid: rain[i], lo: rain[i], hi: rain[i], sure: 1, T: T[i], windN: windN[i], windD: windD[i] };
    if (i === cloudburst && d > from) return { p: 0.6, mid: 30, lo: 20, hi: 40, sure: 0.6, T: T[i], windN: windN[i], windD: windD[i] };
    const shown = wet ? z[0] < HIT[k] : z[0] < FALSE[k], a = shown ? HIT[k] : 1 - HIT[k], b = shown ? FALSE[k] : 1 - FALSE[k];
    const p = a * V.p / (a * V.p + b * (1 - V.p)), mid = shown ? (wet ? rain[i] * Math.exp(z[1] * 0.05 * k) : V.mm * 0.8) : 0, spread = 0.12 + 0.1 * k;
    let w = windN[i] + z[2] * 0.22 * k;
    if (k <= 1) w = windN[i];                                            // tonight and tomorrow the wind is known
    return { p, mid, lo: shown ? Math.max(1, Math.round(mid * (1 - spread))) : 0, hi: shown ? Math.round(mid * (1 + spread)) : p > 0.08 ? Math.round(V.mm * p) : 0,
      sure: SURE[k], T: T[i] + z[3] * 0.4 * k, windN: Math.max(0.5, w), windD: windD[i] };
  };
  return S;
}

export function dailyClimate(seed) {
  const r = rng(seed * 17 + 3);
  return { p: 0.08 + r() * 0.12, mm: 10, T: 22 + r() * 5, windN: 0.2 + r() * 0.25, windD: 0.4, heat: r() < 0.5 ? [[1, 4, 3]] : [] };
}

/** Weather as the core wants it. `view` = { from, better, exact } looks through the forecast instead of the truth. */
export function climate(S, view = null) {
  const cache = [];
  const day = (d) => cache[d] || (cache[d] = view && d >= view.from ? seen(d) : truth(Math.min(N - 1, d)));
  const truth = (i) => ({ rain: S.rain[i], at: S.rainAt[i], len: S.rainH[i], T: S.T[i], et: heat(S.T[i]) * (S.rain[i] ? 0.8 : 1), windN: S.windN[i], windD: S.windD[i] });
  const seen = (d) => { const i = Math.min(N - 1, d), f = S.forecast(view.from, i, view.better, view.exact), mm = f.p >= 0.5 ? f.mid : 0;
    return { rain: mm, at: S.rainAt[i], len: S.rainH[i], T: f.T, et: heat(f.T) * (mm ? 0.8 : 1), windN: f.windN, windD: f.windD }; };
  return { day, windy: (v) => v > WINDY };
}
