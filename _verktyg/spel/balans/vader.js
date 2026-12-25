export function rng(seed) { let a = (Math.imul(seed | 0, 2654435761) >>> 0) || 1;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const norm = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185 * r());
export const TRAFF = [.93, .87, .78, .68, .60], FALSKT = [.03, .07, .12, .17, .22];
export const torstT = T => Math.max(.6, Math.min(1.6, 1 + (T - 21) * .055));
const N = 28;
// Sant väder. Dygn t = natten t (21-05) och dagen efter. Regnet faller på dagen, efter nattens vattning.
export function vader(V, seed) {
  const r = rng(seed * 7919 + 17), regn = new Float64Array(N), T = new Float64Array(N), et = new Float64Array(N), vindN = new Uint8Array(N), vindD = new Uint8Array(N), bolja = new Uint8Array(N);
  for (const [a, b, len] of V.bolja || []) { const s = a + Math.floor(r() * (b - a + 1)); for (let d = s; d < s + len && d < N; d++) bolja[d] = 1; }
  let forra = false;
  for (let d = 0; d < N; d++) {
    const p = bolja[d] ? V.p * .12 : V.p * (forra ? 1.35 : .95), vat = r() < p; forra = vat;
    const u = r(); regn[d] = vat ? Math.round(Math.max(3, Math.min(35, -Math.log(1 - u) * V.mm * .75 + V.mm * .25))) : 0;
    T[d] = V.T + norm(r) * 1.5 + (bolja[d] ? 6 : 0) - (vat ? 3 : 0); et[d] = torstT(T[d]) * (vat ? .8 : 1);
    vindN[d] = r() < V.vN ? 1 : 0; vindD[d] = r() < V.vD ? 1 : 0;
  }
  const u = Array.from({ length: N }, () => r()), brus = Array.from({ length: N }, () => Math.exp(norm(r) * .25)), k0 = V.p;
  // prognos {p, mm} för dygn t+k sedd från t. Samma u per måldygn: blir säkrare ju närmare man kommer.
  const prognos = (t, k) => { const d = t + k; if (d >= N || k > 4) return null;
    const vat = regn[d] > 0, sig = vat ? u[d] < TRAFF[k] : u[d] < FALSKT[k], a = sig ? TRAFF[k] : 1 - TRAFF[k], b = sig ? FALSKT[k] : 1 - FALSKT[k];
    return { p: a * k0 / (a * k0 + b * (1 - k0)), mm: sig && vat ? regn[d] * brus[d] : V.mm }; };
  return { regn, T, et, vindN, vindD, bolja, prognos, V };
}
// n tänkbara framtider givet prognosen. blind = räknar på ett normalår. Vet inget spelaren inte vet.
export function scenarier(W, t, n, r, horisont, blind) {
  const V = W.V, ut = [];
  for (let i = 0; i < n; i++) ut.push({ regn: new Float64Array(N), T: new Float64Array(N), et: new Float64Array(N), vindN: new Float64Array(N), vindD: new Float64Array(N) });
  let medelBolja = 0; for (const b of V.bolja || []) medelBolja += b[2]; medelBolja = medelBolja * 6 / N;
  for (let d = t; d < N; d++) { const k = d - t, f = !blind && k < horisont ? W.prognos(t, k) : null, p = f ? f.p : V.p * .9;
    const fas = r(); // stratifierat: scenario i är vått om (i+fas)/n < p
    const skift = Math.floor(r() * n);
    for (let i = 0; i < n; i++) { const S = ut[i];
      S.regn[d] = (((i + skift) % n) + fas) / n < p ? (f ? f.mm : V.mm * (.4 + 1.2 * r())) : 0;
      if (f) { S.T[d] = W.T[d]; S.et[d] = W.et[d]; } else { S.T[d] = V.T + medelBolja; S.et[d] = torstT(S.T[d]); }
      if (f) { S.vindN[d] = W.vindN[d]; S.vindD[d] = W.vindD[d]; } else { S.vindN[d] = V.vN; S.vindD[d] = V.vD; } } }
  return ut;
}
