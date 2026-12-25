// Den starka planeraren: simulerad glödgning över veckorutnätet (och resten av säsongen), på några tänkbara väder.
// Samma funktion kan driva knappen "Föreslå".
import { N, MS, dygn, kopiera, lage } from './motor.js';
export const nyPlan = G => ({ st: new Uint8Array(N * MS), sm: new Uint8Array(N * MS), c: new Uint8Array(N), seq: new Int8Array(G.n * 4).fill(-1) });
export const kopPlan = (d, s) => { d.st.set(s.st); d.sm.set(s.sm); d.c.set(s.c); d.seq.set(s.seq); return d; };

export function varde(G, S0, t0, scen, pl, o1, o2, w) { let sum = 0;
  for (let i = 0; i < scen.length; i++) { kopiera(w, S0); const W = scen[i]; for (let t = t0; t < N; t++) dygn(G, w, t, W, pl.st, pl.sm, t * MS, pl.c[t], pl.seq, o1, o2); sum += w.kr; }
  return sum / scen.length; }

// möjliga följder av grödor för fält f från vecka v (slumpad, fyller till säsongens slut)
export function slumpSeq(G, seq, f, v, r, till = G.till) { for (let w = v; w < 4; w++) seq[f * 4 + w] = -1; let w = Math.max(v, G.oppen[f]);
  while (w < 4) { const g = till[Math.floor(r() * till.length)], L = G.g[g].d / 7; if (w + L <= 4) { seq[f * 4 + w] = g; w += L; } else if (till.some(x => G.g[x].d / 7 <= 4 - w)) continue; else break; } }

export function sok(G, S0, t0, scen, plan, o1, o2, r, { iter = 1500, grodor = false, doser = [10, 20, 30], maxStopp = MS, temp0 = 60, till = G.till, slutNatt = N } = {}) {
  const w = lage(G), cur = kopPlan(nyPlan(G), plan), best = kopPlan(nyPlan(G), plan), n = G.n, v0 = Math.ceil(t0 / 7);
  let vc = varde(G, S0, t0, scen, cur, o1, o2, w), vb = vc; const bak = nyPlan(G); const kvar = slutNatt - t0;
  for (let it = 0; it < iter; it++) { kopPlan(bak, cur);
    const T = temp0 * Math.pow(1 - it / iter, 2) + .5;
    if (grodor && v0 < 4 && r() < .12) { const f = Math.floor(r() * n); let v = v0; while (v < 4) { let upptagen = false; for (let x = v - 1; x >= 0; x--) { const g = x < v0 ? (S0.g[f] >= 0 && x === v0 - 1 ? -2 : -1) : cur.seq[f * 4 + x]; if (g === -2) { if (t0 + G.g[S0.g[f]].d - S0.a[f] > v * 7) upptagen = true; break; } if (g >= 0) { if (x + G.g[g].d / 7 > v) upptagen = true; break; } }
          if (!upptagen && (r() < .5 || v === 3)) break; v++; }
        if (v < 4) slumpSeq(G, cur.seq, f, v, r, till); }
    else { const t = t0 + Math.floor((r() < .7 ? r() * Math.min(7, kvar) : r() * kvar)), b = t * MS, c = cur.c[t], x = r();
      if (x < .3 && c < maxStopp) { const p = Math.floor(r() * (c + 1)); for (let j = c; j > p; j--) { cur.st[b + j] = cur.st[b + j - 1]; cur.sm[b + j] = cur.sm[b + j - 1]; } cur.st[b + p] = Math.floor(r() * n); cur.sm[b + p] = doser[Math.floor(r() * doser.length)]; cur.c[t]++; }
      else if (!c) continue;
      else if (x < .48) { const p = Math.floor(r() * c); for (let j = p; j < c - 1; j++) { cur.st[b + j] = cur.st[b + j + 1]; cur.sm[b + j] = cur.sm[b + j + 1]; } cur.c[t]--; }
      else if (x < .6) cur.sm[b + Math.floor(r() * c)] = doser[Math.floor(r() * doser.length)];
      else if (x < .72) cur.st[b + Math.floor(r() * c)] = Math.floor(r() * n);
      else if (x < .78 && c > 1) { const p = Math.floor(r() * (c - 1)); let y = cur.st[b + p]; cur.st[b + p] = cur.st[b + p + 1]; cur.st[b + p + 1] = y; y = cur.sm[b + p]; cur.sm[b + p] = cur.sm[b + p + 1]; cur.sm[b + p + 1] = y; }
      else { const t2 = t + (r() < .5 ? -1 : 1) * (1 + Math.floor(r() * 3)); if (t2 < t0 || t2 >= slutNatt) continue; const b2 = t2 * MS;
        if (x < .93) { if (cur.c[t2] >= maxStopp) continue; const p = Math.floor(r() * c), f = cur.st[b + p], mm = cur.sm[b + p]; for (let j = p; j < c - 1; j++) { cur.st[b + j] = cur.st[b + j + 1]; cur.sm[b + j] = cur.sm[b + j + 1]; } cur.c[t]--;
          const q = Math.floor(r() * (cur.c[t2] + 1)); for (let j = cur.c[t2]; j > q; j--) { cur.st[b2 + j] = cur.st[b2 + j - 1]; cur.sm[b2 + j] = cur.sm[b2 + j - 1]; } cur.st[b2 + q] = f; cur.sm[b2 + q] = mm; cur.c[t2]++; }
        else for (let j = 0; j < MS; j++) { let y = cur.st[b + j]; cur.st[b + j] = cur.st[b2 + j]; cur.st[b2 + j] = y; y = cur.sm[b + j]; cur.sm[b + j] = cur.sm[b2 + j]; cur.sm[b2 + j] = y; if (!j) { y = cur.c[t]; cur.c[t] = cur.c[t2]; cur.c[t2] = y; } } } }
    const v = varde(G, S0, t0, scen, cur, o1, o2, w);
    if (v >= vc || r() < Math.exp((v - vc) / T)) { vc = v; if (v > vb) { vb = v; kopPlan(best, cur); } } else kopPlan(cur, bak); }
  return { plan: best, v: vb };
}
