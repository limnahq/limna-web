// The planner behind the button Föreslå, the title screen farm and the bots.
// It tries thousands of small changes to the week and keeps what helps. To be
// quick it uses a day-by-day shorthand of the rules in core.js: same tables, same
// schedule, one step per day instead of forty-eight. It only sees the forecast.
import { ALGAE, CROP, CROP_RULES, EFFICIENCY, FIELD, GIVA, M3_PER_MM, NIGHT, POND, SOIL, WINDY } from '../data/balance.js';
import { copy, moveHours, paid, ripeAt, step, streamOpen } from './core.js';

import { climate, heat } from './weather.js';
import { rng } from './rng.js';

const MS = 5;                                                          // most stops in one night
const E0 = NIGHT.start, END = NIGHT.end - E0, STOP = NIGHT.stop - E0, COFFEE_FROM = NIGHT.coffeeFrom - E0;

/**
 * o = { p, R, S, week, plan?, locks?, orders?, sold?, exact?, seed, ms, iter, keep, last }
 * doses = the doses it may use, blind = plan as if the forecast said nothing
 * keep = what a giva left in the pond on Monday is worth, last = nothing after this week counts.
 */
export function search(o) {
  const { R, S } = o, r = rng(o.seed || 1), W0 = o.week * 7;
  let p = copy(o.p);
  const plan = o.plan || Array.from({ length: 7 }, () => ({}));
  // Let the real rules run until the first evening that can still be planned.
  const from = Math.floor(p.H / 24 + 1e-9), env = climate(S, { from, better: R.better, exact: o.exact });
  while (p.H < (W0 + 7) * 24 && p.H % 24 !== NIGHT.leave) step(p, R, env, plan, null);
  const d0 = Math.floor(p.H / 24), nights = W0 + 7 - d0, tail = o.last ? 0 : 3, days = nights + tail;
  const result = Array.from({ length: 7 }, () => ({}));
  if (nights <= 0 || p.H % 24 !== NIGHT.leave) return result;

  // ---- the farm as arrays ----
  const F = p.fields, n = F.length, crop = F.map((f) => (f.crop ? CROP[f.crop] : null)), hold = F.map((f) => SOIL[FIELD[f.id].soil].hold), roots = F.map((f) => SOIL[FIELD[f.id].soil].roots), biggest = F.map((f) => SOIL[FIELD[f.id].soil].best);
  const edge = F.map((f, i) => (crop[i] ? crop[i].dry * hold[i] : 0)), ripeD = F.map((f) => (f.crop ? ripeAt(f) / 24 : -1)), sownD = F.map((f) => f.sown / 24), drip = F.map((f) => R.has('dropp:' + f.id));
  const places = [null, ...F.map((f) => f.id)], M = p.machines, dist = M.map((m) => places.map((a) => places.map((b) => moveHours(a, b, m.kind)))), kinds = M.map((m) => EFFICIENCY[m.kind]);
  const at0 = M.map((m) => Math.max(0, places.indexOf(m.at))), live = F.map((_, i) => i).filter((i) => crop[i] && ripeD[i] > d0 + 0.5);
  const sold = { ...(o.sold || {}) }, orders = (o.orders || []).filter((x) => x.status === 'på väg');
  const price = F.map((f, i) => { if (!crop[i]) return 0; const k = sold[f.crop] || 0; sold[f.crop] = k + 1; return CROP[f.crop].kr * f.q * CROP_RULES.again[Math.min(4, k)]; });
  const promise = F.map((f) => orders.find((x) => x.crop === f.crop) || null);
  const free = Array.from({ length: nights }, (_, i) => !o.locks?.[d0 + i - W0]);
  if (!live.length) return result;

  // ---- a few possible weeks, drawn from the forecast ----
  const N = o.exact ? 1 : 4, scen = [];
  for (let k = 0; k < N; k++) {
    const w = { rain: [], et: [], late: [], wN: [], wD: [], T: [] };
    for (let i = 0; i <= days; i++) {
      const d = Math.min(28, d0 + i), q = o.blind ? { p: S.V.p, mid: S.V.mm, T: S.V.T, windN: 2, windD: 2 } : S.forecast(from, d, R.better, o.exact), mm = o.exact ? q.mid : (k + r()) / N < q.p ? (q.mid || 9) * (0.7 + 0.6 * r()) : 0;
      w.rain.push(mm); w.et.push(heat(q.T) * (mm ? 0.8 : 1)); w.wN.push(q.windN > WINDY ? 1 : 0); w.wD.push(q.windD > WINDY ? 1 : 0); w.T.push(q.T); w.late.push(S.rainAt[d] > 16 ? 1 : 0);
    }
    // the draws are shuffled per day, so that rain on Tuesday does not mean rain on Wednesday
    scen.push(w);
  }
  for (let i = 0; i <= days; i++) for (let k = N - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); for (const a of ['rain', 'et']) { const x = scen[k][a][i]; scen[k][a][i] = scen[j][a][i]; scen[j][a][i] = x; } }

  const st = new Int8Array(nights * MS), mm = new Int8Array(nights * MS), cnt = new Int8Array(nights);
  const m = new Float64Array(n), P = new Float64Array(n), dry = new Float64Array(n), pos = new Int8Array(2), t = new Float64Array(2), first = new Uint8Array(2), who = new Int8Array(nights * MS), rawHits = new Float64Array(n);
  const rate = p.clog && !p.clean ? NIGHT.cloggedMmPerH : NIGHT.mmPerH, evap = (T, et) => (POND.evap * et + (T >= 24 ? POND.evapHot : 0)) * R.evap;

  function worth(note) {
    let total = 0;
    for (const w of scen) {
      let V = p.pond, cups = p.coffee, bloom = p.bloom, algae = p.algae;
      for (let i = 0; i < n; i++) { m[i] = F[i].m; P[i] = F[i].P; dry[i] = F[i].dryH; rawHits[i] = 1; }
      pos[0] = at0[0]; pos[1] = at0[1] || 0;
      let cost = 0;
      for (let k = 0; k < days; k++) {
        const d = d0 + k;
        if (d % 7 === 0 && k) cups = R.coffee;
        // the night
        let ran = false;
        if (k < nights && cnt[k]) {
          t[0] = t[1] = 0; first[0] = first[1] = 1;
          for (let j = k * MS; j < k * MS + cnt[k]; j++) {
            const f = st[j], a = f + 1; let x = mm[j], eff, end;
            if (ripeD[f] <= d + 0.7) continue;
            if (drip[f]) { end = x / rate; eff = x * EFFICIENCY.dropp[0] * (bloom ? ALGAE.drip : 1); who[j] = -1; } else {
              let c = 0;
              if (M.length > 1) c = pos[0] === a ? 0 : pos[1] === a ? 1 : t[0] + dist[0][pos[0]][a] <= t[1] + dist[1][pos[1]][a] ? 0 : 1;
              const go = dist[c][pos[c]][a]; let s = t[c];
              if (go > 0) {
                if (first[c]) s = Math.max(0, go - 1);
                else { if (s >= COFFEE_FROM && s < END && !p.free) { if (cups > 0) cups--; else s = END; } s += go; }
              }
              if (s >= STOP) continue;
              end = Math.min(STOP, s + x / rate); x = (end - s) * rate;
              const dark = Math.max(0, Math.min(end, END) - s) / (end - s), e = kinds[c], z = x / 10, q = Math.min(2, z | 0), ro = roots[f];
              eff = (ro[q] + (ro[q + 1] - ro[q]) * (z - q)) / 0.88 * (dark * (e[0] - e[2] * w.wN[k]) + (1 - dark) * (e[1] - e[2] * w.wD[Math.min(days, k + 1)]));
              t[c] = end; first[c] = 0; pos[c] = a; who[j] = c;
            }
            const need = x * M3_PER_MM; ran = true;
            if (need > V) { eff *= V / need; V = 0; } else V -= need;
            m[f] = Math.min(hold[f], m[f] + eff);
            if (bloom && crop[f].raw) rawHits[f] *= 1 - ALGAE.rawLoss;
            cost += 1.5;                                                      // two equal plans: prefer the lazier
          }
        }
        if (!ran && streamOpen(p, R, d)) V = Math.min(R.cap, V + R.fill * 8);
        // the day after
        const i = k + 1, rain = w.rain[Math.min(days, i)], et = w.et[Math.min(days, i)], late = w.late[Math.min(days, i)], T = w.T[Math.min(days, i)];
        V = Math.max(0, Math.min(R.cap, V + rain * POND.rainPerMm + R.well * 24 - evap(T, et) - p.leak * 24));
        algae += ALGAE.grow * R.grow * Math.max(0, T - ALGAE.from) / ALGAE.per * (ALGAE.base - V / R.cap) - ALGAE.fade - R.aerator - (rain ? ALGAE.rain : 0);
        algae = Math.max(0, Math.min(100, algae)); if (algae >= ALGAE.bloom) bloom = true; else if (algae < ALGAE.clear) bloom = false;
        for (const f of live) {
          if (ripeD[f] <= d + 1) continue;
          const g = crop[f], E = edge[f]; let a = m[f];
          if (rain && !late) a = Math.min(hold[f], a + rain);
          let b = a - g.thirst * et * (a < E ? 0.4 + 0.6 * a / E : 1); if (b < 0) b = 0;
          if (b < E) {
            const part = a > E ? (E - b) / (a - b) : 1, x = a > E ? (1 - b / E) / 2 * part : 1 - (a + b) / 2 / E, age = d + 1 - sownD[f];
            P[f] = Math.max(CROP_RULES.floor, P[f] - g.sens * (CROP_RULES.mild * part + (1 - CROP_RULES.mild) * x) * (age >= g.window[0] - 0.3 && age < g.window[1] - 0.3 ? CROP_RULES.window : 1)); dry[f] += part * 24;
          }
          m[f] = rain && late ? Math.min(hold[f], b + rain) : b;
        }
      }
      let v = V / GIVA * (o.keep || 0) - cost;
      for (const f of live) {
        const top = dry[f] < 6 && P[f] > 97, pct = P[f] * (top ? CROP_RULES.top : 1), due = promise[f];
        v += price[f] * paid(pct) * rawHits[f];
        if (due) v += due.kr / due.harvests * Math.max(0, Math.min(1, (pct - due.pct + 6) / 6));
        // water already in the ground is as good as water in the pond, up to what the crop has time to drink
        if (!o.last) v += (o.keep || 0) / 17 * Math.min(m[f], edge[f] + Math.max(0, ripeD[f] - (d0 + days)) * crop[f].thirst);
      }
      total += v;
    }
    return total / scen.length;
  }

  // ---- try, keep, forget ----
  const doses = o.doses || [10, 20, 30], nd = doses.length, pickMm = (f) => (nd === 3 && r() < 0.6 ? biggest[f] : doses[Math.floor(r() * nd)]), any = () => live[Math.floor(r() * live.length)], night = () => { let k; do k = Math.floor(r() * nights); while (!free[k] && r() < 0.98); return k; };
  const ins = (k, q, f, x) => { const b = k * MS; for (let j = cnt[k]; j > q; j--) { st[b + j] = st[b + j - 1]; mm[b + j] = mm[b + j - 1]; } st[b + q] = f; mm[b + q] = x; cnt[k]++; };
  const del = (k, q) => { const b = k * MS; for (let j = q; j < cnt[k] - 1; j++) { st[b + j] = st[b + j + 1]; mm[b + j] = mm[b + j + 1]; } cnt[k]--; };
  const has = (k, f) => { for (let j = k * MS; j < k * MS + cnt[k]; j++) if (st[j] === f) return true; return false; };
  let cur = worth(), best = cur;
  const bs = st.slice(), bm = mm.slice(), bc = cnt.slice(), ks = st.slice(), km = mm.slice(), kc = cnt.slice();
  const t0 = performance.now(), iter = o.iter || 4000;
  for (let it = 0; it < iter; it++) {
    if (o.ms && (it & 127) === 0 && performance.now() - t0 > o.ms) break;
    ks.set(st); km.set(mm); kc.set(cnt);
    const k = night(), c = cnt[k], x = r(), hot = 90 * (1 - it / iter) ** 2 + 0.3;
    if (!free[k]) continue;
    if (x < 0.32 || !c) { const f = any(); if (c >= MS || has(k, f)) continue; ins(k, Math.floor(r() * (c + 1)), f, pickMm(f)); }
    else if (x < 0.48) del(k, Math.floor(r() * c));
    else if (x < 0.6) { const q = k * MS + Math.floor(r() * c); mm[q] = doses[Math.floor(r() * nd)]; }
    else if (x < 0.72) { const q = k * MS + Math.floor(r() * c), f = any(); if (has(k, f)) continue; st[q] = f; mm[q] = pickMm(f); }
    else if (x < 0.8) { if (c < 2) continue; const q = Math.floor(r() * (c - 1)), f = st[k * MS + q], y = mm[k * MS + q]; del(k, q); ins(k, q + 1, f, y); }
    else {
      const k2 = k + (r() < 0.5 ? -1 : 1) * (1 + Math.floor(r() * 3));
      if (k2 < 0 || k2 >= nights || !free[k2]) continue;
      if (x < 0.94) { const q = Math.floor(r() * c), f = st[k * MS + q], y = mm[k * MS + q]; if (cnt[k2] >= MS || has(k2, f)) continue; del(k, q); ins(k2, Math.floor(r() * (cnt[k2] + 1)), f, y); }
      else for (let j = 0; j <= MS; j++) { if (j === MS) { const y = cnt[k]; cnt[k] = cnt[k2]; cnt[k2] = y; } else for (const a of [st, mm]) { const y = a[k * MS + j]; a[k * MS + j] = a[k2 * MS + j]; a[k2 * MS + j] = y; } }
    }
    const v = worth();
    if (v >= cur || r() < Math.exp((v - cur) / hot)) { cur = v; if (v > best) { best = v; bs.set(st); bm.set(mm); bc.set(cnt); } } else { st.set(ks); mm.set(km); cnt.set(kc); }
  }
  st.set(bs); mm.set(bm); cnt.set(bc); worth();
  for (let k = 0; k < nights; k++) for (let j = k * MS; j < k * MS + cnt[k]; j++) { const id = F[st[j]].id, key = drip[st[j]] ? 'dropp' : M[Math.max(0, who[j])].id; (result[d0 - W0 + k][key] ||= []).push({ field: id, mm: mm[j] }); }
  return result;
}
