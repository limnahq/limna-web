// Regelmotorn. Ren, snabb, utan DOM. Samma kod kör spelet och planerarens överslag.
import { LEN } from './karta.js';
export const N = 28, MS = 5; // MS = max stopp per natt i en plan
export const GN = ['sallad', 'korn', 'morot', 'potatis', 'beta'];

export function spelplan(K, ar, opt = {}) {
  const A = K.ar[ar], n = A.oppen.length, utr = new Set([...(opt.utr ?? A.utr ?? [])]);
  const G = { K, ar, n, tak: new Float64Array(n), oppen: A.oppen, F: [], g: GN.map(x => ({ ...K.grodor[x], namn: x })), till: (opt.groda ?? A.groda).map(x => GN.indexOf(x)) };
  for (let f = 0; f < n; f++) G.tak[f] = K.jord[K.falt[f].jord].tak;
  const ramp = utr.has('ramp'), v = ramp ? K.verkn.ramp : K.verkn.kanon;
  G.eN = v[0]; G.eD = v[1]; G.vind = v[2]; G.dropp = Array.from({ length: n }, (_, f) => utr.has('dropp:' + K.falt[f].id));
  G.mask = utr.has('kanon2') ? 2 : 1;
  const fa = K.flytt.fast + (ramp ? K.flytt.rampExtra : 0);
  G.flytt = LEN.map((r, i) => r.map((l, j) => i === j ? 0 : fa + l / K.flytt.fart));
  G.fri = K.flytt.fri; G.slut = K.natt.slut; G.stopp = K.natt.stopp; G.kF = K.natt.kaffeFran;
  G.kaffe = K.kaffe + (utr.has('termos') ? 2 : 0);
  G.max = (A.damm ?? K.damm.max) + (utr.has('damm') ? K.damm.djupare ?? 6 : 0); G.start = (A.start ?? K.damm.start) + (utr.has('damm') ? (K.damm.djupareStart ?? 4) : 0);
  G.vila = K.damm.vila; G.av = K.damm.avdunst * (utr.has('trad') ? .4 : 1); G.avH = K.damm.avdunstHet * (utr.has('trad') ? .4 : 1); G.perMm = K.damm.perMm;
  G.nar = Array.from({ length: n }, (_, f) => [0, ...K.jord[K.falt[f].jord].nar]); G.mild = K.skord.mild ?? .4; G.algK = K.alg; G.anStopp = A.stopp ?? 99; G.alger = !!A.alger; G.algN = utr.has('luftare') ? K.alg.luftareNiva : K.alg.niva;
  G.ph = K.pump.mmPerH; G.phA = K.pump.algMmPerH; G.pris = K.skord.pris; G.topp = K.skord.topp; G.golv = K.skord.golv; G.bf = K.skord.blomFaktor;
  G.prognos = utr.has('prognos') ? 5 : 3; G.sensor = utr.has('sensor'); G.utr = utr; G.lacka = A.lacka;
  return G;
}
export function lage(G) { const n = G.n; const S = { m: new Float64Array(n), g: new Int8Array(n).fill(-1), a: new Int16Array(n), P: new Float64Array(n), s: new Uint8Array(n), q: new Float64Array(n),
    salda: new Int16Array(5), pos: new Int8Array(2), V: G.start, kaffe: G.kaffe, alg: 0, het: 0, lack: 0, kr: 0, o1n: 0, o1v: 0, o2n: 0, o2v: 0, skordat: 0, orderKr: 0 };
  for (let f = 0; f < n; f++) S.m[f] = G.tak[f] * G.K.startfukt; return S; }
export function kopiera(d, s) { d.m.set(s.m); d.g.set(s.g); d.a.set(s.a); d.P.set(s.P); d.s.set(s.s); d.q.set(s.q); d.salda.set(s.salda); d.pos[0] = s.pos[0]; d.pos[1] = s.pos[1];
  d.V = s.V; d.kaffe = s.kaffe; d.alg = s.alg; d.het = s.het; d.lack = s.lack; d.kr = s.kr; d.o1n = s.o1n; d.o1v = s.o1v; d.o2n = s.o2n; d.o2v = s.o2v; d.skordat = s.skordat; d.orderKr = s.orderKr; return d; }

// mm som når rötterna, linjärt mellan 0/10/20/30
export const nar = (G, f, mm) => { const a = G.nar[f], x = mm / 10, i = Math.min(2, x | 0); return a[i] + (a[i + 1] - a[i]) * (x - i); };
const tm = new Float64Array(2), forst = new Uint8Array(2);
// Ett dygn: måndagssådd, natten, regn, törst, skörd. seq[f*4+vecka] = gröda som sås (eller -1).
// st/sm = stoppens fält och mm från index b (antal c). o1/o2 = order. logg = valfri mottagare av händelser.
export function dygn(G, S, t, W, st, sm, b, c, seq, o1, o2, logg) {
  const n = G.n, vecka = t / 7 | 0;
  if (t % 7 === 0) { S.kaffe = G.kaffe;
    for (let f = 0; f < n; f++) if (S.g[f] < 0 && G.oppen[f] <= vecka) { const g = seq[f * 4 + vecka]; if (g >= 0 && t + G.g[g].d <= N) { S.g[f] = g; S.a[f] = 0; S.P[f] = 100; S.s[f] = 0; S.q[f] = 1; S.kr -= G.g[g].utsade; } } }
  // --- natten
  let gick = 0; const ph = S.alg ? G.phA : G.ph;
  if (c) { tm[0] = tm[1] = 0; forst[0] = forst[1] = 1; let bonde = 0;
    for (let j = b; j < b + c; j++) { const f = st[j]; let mm = sm[j]; if (!mm || G.oppen[f] > vecka) continue;
      if (S.V < mm / 20) mm = S.V * 20; if (mm < 1) continue;
      let eff;
      if (G.dropp[f]) { eff = mm * G.K.verkn.dropp[0] * (S.alg ? G.K.alg.droppFaktor : 1); }
      else { let k = 0; if (G.mask === 2) { const F = G.flytt[f + 1]; k = f + 1 === S.pos[0] ? 0 : f + 1 === S.pos[1] ? 1 : forst[0] && forst[1] ? (F[S.pos[0]] <= F[S.pos[1]] ? 0 : 1) : tm[0] <= tm[1] ? 0 : 1; }
        const d = G.flytt[S.pos[k]][f + 1]; let s;
        if (d === 0) s = tm[k];
        else if (forst[k]) s = Math.max(0, d - G.fri);
        else { let av = Math.max(tm[k], bonde); if (av >= G.kF && av < G.slut) { if (S.kaffe > 0) S.kaffe--; else av = G.slut; } s = av + d; bonde = s; }
        const e = Math.min(G.stopp, s + mm / ph); if (e <= s) continue; mm = (e - s) * ph;
        const nat = Math.max(0, Math.min(e, G.slut) - s) / (e - s);
        eff = nar(G, f, mm) / .88 * (nat * (G.eN - G.vind * W.vindN[t]) + (1 - nat) * (G.eD - G.vind * W.vindD[t]));
        tm[k] = e; forst[k] = 0; S.pos[k] = f + 1; }
      S.V -= mm / 20; gick = 1; const over = S.m[f] + eff - G.tak[f]; S.m[f] += eff; if (over > 0) S.m[f] = G.tak[f];
      if (S.alg && S.g[f] >= 0 && G.g[S.g[f]].ra) S.q[f] *= 1 - G.K.alg.raTapp;
      if (logg) logg('vatten', f, mm, eff, over); } }
  if (!gick) { if (S.lack === 1) S.lack = 2; else if (t < G.anStopp) S.V += G.vila; }
  // --- dammen
  if (G.lacka && S.lack === 0 && t >= G.lackNatt) S.lack = 1;
  if (S.lack === 1) S.V -= G.lacka[2];
  const het = W.T[t] >= G.K.alg.T; S.V += W.regn[t] * G.perMm - G.av - (het ? G.avH : 0); if (S.V < 0) S.V = 0; if (S.V > G.max) S.V = G.max;
  if (G.alger) { if (S.V < G.algN * G.max && het) S.alg = 1; else if (S.V > (G.algN + G.algK.hyst) * G.max || W.T[t] < 20) S.alg = 0; }
  // --- fälten
  const r = W.regn[t], et = W.et[t];
  for (let f = 0; f < n; f++) { let m = S.m[f] + r; if (m > G.tak[f]) m = G.tak[f]; const gi = S.g[f];
    if (gi < 0) { S.m[f] = Math.max(0, m - 1.5 * et); continue; }
    const g = G.g[gi], gr = g.grans * G.tak[f]; m -= g.torst * et * (m < gr ? .4 + .6 * m / gr : 1); if (m < 0) m = 0; S.m[f] = m;
    if (m < gr) { const x = 1 - m / gr; S.P[f] -= g.sens * (G.mild + (1 - G.mild) * x) * (S.a[f] >= g.blom[0] && S.a[f] < g.blom[1] ? G.bf : 1); S.s[f] = 1; if (S.P[f] < G.golv) S.P[f] = G.golv; }
    if (++S.a[f] >= g.d) { // skörd
      const P = S.P[f], bas = g.varde * P / 100 * (S.s[f] ? 1 : G.topp) * S.q[f], v = Math.floor(t / 7);
      let pris = G.pris[Math.min(S.salda[gi], G.pris.length - 1)], ordrad = 0;
      if (o1 && o1.g === gi && S.o1n < o1.antal && P >= o1.minP && v <= o1.senast) { S.o1n++; S.o1v += bas; ordrad = 1; if (S.o1n === o1.antal) { const x = o1.bonus + (o1.mult - 1) * S.o1v; S.kr += x; S.orderKr += x; } }
      else if (o2 && o2.g === gi && S.o2n < o2.antal && P >= o2.minP && v <= o2.senast && v >= 2) { S.o2n++; S.o2v += bas; ordrad = 1; if (S.o2n === o2.antal) { const x = o2.bonus + (o2.mult - 1) * S.o2v; S.kr += x; S.orderKr += x; } }
      if (!ordrad) S.salda[gi]++; else pris = 1;
      S.kr += bas * pris; S.skordat += bas * pris; if (logg) logg('skord', f, gi, P, bas * pris, ordrad); S.g[f] = -1; } }
}
