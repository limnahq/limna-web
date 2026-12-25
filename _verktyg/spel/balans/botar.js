import { N, MS, GN, spelplan, lage, dygn, kopiera, nar } from './motor.js';
import { vader, scenarier, rng } from './vader.js';
import { nyPlan, kopPlan, sok, slumpSeq, varde } from './planerare.js';

// ---- order: tre förslag vid säsongsstart (när=0) och tre vid vecka 3 (när=2)
export function ordrar(G, r, nar) { const ut = [], O = G.K.order, v = { korn: 1300, ...Object.fromEntries(G.g.map(g => [g.namn, g.varde])) };
  const fria = G.till.filter(g => G.g[g].d <= (nar ? 14 : 28)); const valda = new Set();
  for (let i = 0; i < 3; i++) { let g, k = 0; do g = fria[Math.floor(r() * fria.length)]; while (valda.has(g) && k++ < 9); valda.add(g);
    const d = G.g[g].d / 7, x = G.g[g], antal = Math.min(i === 0 ? 1 : 2, Math.max(1, G.n - 1)), minP = [60, 70, 85][i], tid = nar ? 3 : Math.min(3, d - 1 + (i === 1 ? 0 : 1));
    ut.push({ namn: GN[g], g, antal, minP, senast: tid, mult: O.mult + (i === 2 ? O.svarExtra ?? .5 : 0), bonus: 0 }); }
  if (O.trygg) ut[0] = { ...ut[0], mult: 1, minP: 55, bonus: Math.round(O.trygg * G.g[ut[0].g].varde / 50) * 50, trygg: true };
  return ut; }

export function varld(K, ar, seed, opt) { const G = spelplan(K, ar, opt), r = rng(seed * 31 + ar * 977 + 5), W = vader(K.ar[ar].vader, seed * 10 + ar); G.lackNatt = 99;
  const lackNatt = G.lacka ? G.lacka[0] + Math.floor(r() * (G.lacka[1] - G.lacka[0] + 1)) : 99; return { G, W, lackNatt, o: [ordrar(G, r, 0), ordrar(G, r, 2)] }; }

// Kör en säsong. bot = { valjOrder(ctx,nar), sadd(ctx,t,seq), natt(ctx,t) -> [[f,mm],...] }
export function sasong(K, ar, seed, bot, opt = {}) { const { G, W, lackNatt, o } = varld(K, ar, seed, opt), S = lage(G), r = rng(seed * 101 + 7);
  const Gs = { ...G, lackNatt }, seq = new Int8Array(G.n * 4).fill(-1), st = new Uint8Array(MS), sm = new Uint8Array(MS);
  const L = { vatten: 0, over: 0, vila: 0, stopp: 0, nattflytt: 0, mm: [0, 0, 0], skord: [], tomt: 0, flyttar: 0, algNatter: 0, kaffeKvar: 0, dag: 0, omplan: 0 };
  const ctx = { K, ar, G, W, S, r, o, seq, o1: null, o2: null, L, seed };
  for (let t = 0; t < N; t++) {
    if (t === 0) ctx.o1 = bot.order?.(ctx, 0) ?? null; if (t === 14) ctx.o2 = bot.order?.(ctx, 2) ?? null;
    if (t % 7 === 0) bot.sadd(ctx, t); const plan = bot.natt(ctx, t) || []; let c = 0; for (const [f, mm] of plan) if (c < MS) { st[c] = f; sm[c++] = mm; }
    const kf = S.kaffe, V0 = S.V; dygn(Gs, S, t, W, st, sm, 0, c, seq, ctx.o1, ctx.o2, (typ, a, b, e, d, z) => { if (typ === 'vatten') { L.vatten += b / 20; L.over += Math.max(0, d) / 20; L.stopp++; L.mm[b > 25 ? 2 : b > 14 ? 1 : 0]++; } else L.skord.push([a, b, e, d, z, t]); });
    if (!c) L.vila++; if (S.V < .5) L.tomt++; if (S.alg) L.algNatter++; if (t % 7 === 6) L.kaffeKvar += S.kaffe;
  }
  return { kr: S.kr, orderKr: S.orderKr, S, L, ctx }; }

// ---- enkla grödval
const varv = (lista) => (ctx, t) => { const v = t / 7; for (let f = 0; f < ctx.G.n; f++) if (ctx.S.g[f] < 0 && ctx.G.oppen[f] <= v) { const ok = lista(ctx, f, v).filter(g => ctx.G.g[g].d / 7 <= 4 - v); ctx.seq[f * 4 + v] = ok.length ? ok[0] : -1; } };
export const slumpgroda = varv((c, f, v) => { const a = c.G.till.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(c.r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; });
export const enGroda = g => varv(() => [g, 0, 1]);
// tumregel: blanda grödor efter värde per vecka
export const blandat = varv((c, f, v) => { const a = c.G.till.slice().sort((x, y) => c.G.g[y].varde / c.G.g[y].d - c.G.g[x].varde / c.G.g[x].d); const k = (f + v) % a.length; return a.slice(k).concat(a.slice(0, k)); });

const torrhet = (c, f) => c.S.m[f] / c.G.tak[f];
export const BOT = {
  slump: () => ({ sadd: slumpgroda, order: c => c.o[c.S.a[0] ? 1 : 0][Math.floor(c.r() * 3)], natt: c => { if (c.r() < .15) return []; const f = Math.floor(c.r() * c.G.n); return [[f, 20]]; } }),
  // vattnar torraste fältet varje natt, 20 mm, struntar i allt annat
  torrast: (sadd = blandat, order) => ({ sadd, order, natt: (c, t) => { let b = -1, x = .62; for (let f = 0; f < c.G.n; f++) if (c.S.g[f] >= 0 && torrhet(c, f) < x) { x = torrhet(c, f); b = f; } return b < 0 ? [] : [[b, 20]]; } }),
  // torrast först med kaffe: två fält när kaffe finns
  torrast2: (sadd = blandat, order) => ({ sadd, order, natt: (c, t) => { const a = []; for (let f = 0; f < c.G.n; f++) if (c.S.g[f] >= 0 && torrhet(c, f) < .55) a.push(f); a.sort((x, y) => torrhet(c, x) - torrhet(c, y)); return a.slice(0, c.S.kaffe > 0 ? 2 : 1).map(f => [f, 20]); } }),
  vana: (sadd = blandat, order) => ({ sadd, order, natt: (c, t) => { const od = []; for (let f = 0; f < c.G.n; f++) if (c.S.g[f] >= 0) od.push(f); return od.length ? [[od[t % od.length], 20]] : []; } }),
};
// räddat värde på ett fält om man ger mm i natt, enligt prognosens medelväder
export function raddat(c, f, mm, t, vikt = 1, sen = 0) { const { G, S } = c, gi = S.g[f]; if (gi < 0) return 0; const g = G.g[gi], gr = g.grans * G.tak[f]; let u = 0;
  for (let k = 0; k < 2; k++) { let m = S.m[f], P = S.P[f], s = S.s[f]; if (k && !sen) m = Math.min(G.tak[f], m + nar(G, f, mm));
    for (let d = 0; d < g.d - S.a[f] && t + d < N; d++) { const p = d < G.prognos ? c.W.prognos(t, d) : null, regn = p ? (p.p > .5 ? p.mm : 0) : c.W.V.p * c.W.V.mm * .8; if (k && sen === d && d) m = Math.min(G.tak[f], m + nar(G, f, mm)); m = Math.min(G.tak[f], m + regn);
      m -= g.torst * (d < G.prognos ? c.W.et[t + d] : 1.05) * (m < gr ? .4 + .6 * m / gr : 1); if (m < gr) { const a = S.a[f] + d; P -= g.sens * (1 - (1 - G.mild) * m / gr) * (a >= g.blom[0] && a < g.blom[1] ? G.bf : 1); s = 1; if (P < G.golv) { P = G.golv; } } }
    u = k ? g.varde / 100 * P * (s ? 1 : G.topp) - u : g.varde / 100 * P * (s ? 1 : G.topp); }
  return u * vikt; }
const ovikt = (c, f) => { const gi = c.S.g[f]; for (const [o, k] of [[c.o1, 'o1n'], [c.o2, 'o2n']]) if (o && o.g === gi && c.S[k] < o.antal && c.S.P[f] >= o.minP) return o.mult || 1.5; return 1; };
BOT.girig = (sadd = blandat, order) => ({ sadd, order, natt: (c, t) => { let b = null, x = 60; for (let f = 0; f < c.G.n; f++) for (const mm of [10, 20, 30]) { const v = raddat(c, f, mm, t) / (mm / 20); if (v > x) { x = v; b = [f, mm]; } } return b ? [b] : []; } });
// orderdriven tumregelspelare: order först, blomning, packar två grannfält med kaffe, vilar annars, väntar på regn
export const bastaOrder = (c, nar) => { let b = null, x = 0; for (const o of c.o[nar ? 1 : 0]) { const g = c.G.g[o.g], v = (o.bonus + (o.mult - 1) * o.antal * g.varde * .85) * (1 - Math.max(0, o.minP - 65) * .012) - (o.antal > (nar ? c.G.n / 3 : c.G.n - 1) ? 1e4 : 0); if (v > x) { x = v; b = o; } } return b; };
export const ordergrodor = (c, t) => { const v = t / 7, G = c.G, n = {}; for (let f = 0; f < G.n; f++) if (c.S.g[f] >= 0) n[c.S.g[f]] = (n[c.S.g[f]] || 0) + 1; for (let g = 0; g < 5; g++) n[g] = (n[g] || 0) + c.S.salda[g];
  const o = v >= 2 && c.o2 ? c.o2 : c.o1; let behov = o ? o.antal - (o === c.o1 ? c.S.o1n : c.S.o2n) : 0; if (o) for (let f = 0; f < G.n; f++) if (c.S.g[f] === o.g) behov--;
  for (const f of [0, 4, 6, 1, 3, 5, 2, 7]) if (f < G.n && c.S.g[f] < 0 && G.oppen[f] <= v) { let b = -1, x = 0; if (o && behov > 0 && G.g[o.g].d / 7 <= 4 - v && v + G.g[o.g].d / 7 - 1 <= o.senast) { b = o.g; behov--; } else for (const g of G.till) { const q = G.g[g]; if (q.d / 7 > 4 - v) continue; const y = (q.varde * G.pris[Math.min(2, n[g])] - q.utsade) / q.d; if (y > x) { x = y; b = g; } } c.seq[f * 4 + v] = b; if (b >= 0) n[b]++; } };
BOT.order = () => ({ sadd: ordergrodor, order: bastaOrder, natt: (c, t) => { const { G, S } = c, kand = [];
  for (let f = 0; f < G.n; f++) { if (S.g[f] < 0) continue; let b = null; for (const mm of [10, 20, 30]) { const nu = raddat(c, f, mm, t, ovikt(c, f)), sen = raddat(c, f, mm, t, ovikt(c, f), 2), v = (nu - sen) + .25 * nu / (mm / 20); if (!b || v > b.v) b = { f, mm, v, br: nu - sen }; } kand.push(b); }
  kand.sort((a, b) => b.v - a.v); if (!kand.length || kand[0].br < 40) return []; const ut = [[kand[0].f, kand[0].mm]]; let tid = kand[0].mm / 5;
  for (const k of kand.slice(1)) { if (ut.length > S.kaffe || k.v < 120) break; const d = G.flytt[ut.at(-1)[0] + 1][k.f + 1]; if (tid + d + k.mm / 5 <= 9) { ut.push([k.f, k.mm]); tid += d + k.mm / 5; } } return ut; } });

// ---- stark planerare med avstängbara förmågor (ablationer)
// tro = vad planeraren tror om reglerna (verkligheten kör alltid riktiga G)
export const SK = +(process.env.SKALA || 1);
export function stark({ iterM = 1600 * SK, iterD = 450 * SK, iterO = 1800 * SK, ns = +(process.env.NS || 3), blind = false, doser, ordern = 'valj', grodor = 'valj', tro = null, rutt = true, omplan = true, maxStopp = MS, till, nattbot = null, dammfel = 0 } = {}) {
  let plan, GT; const rr = {};
  const scen = (c, t, n = ns) => scenarier(c.W, t, n, c.r, c.G.prognos, blind);
  const G0 = c => GT ??= Object.assign({ ...c.G }, tro ? tro(c.G) : {});
  const init = c => { plan = nyPlan(c.G); for (let f = 0; f < c.G.n; f++) slumpSeq(c.G, plan.seq, f, 0, c.r, till); };
  const so = (c, t, s, p, o1, o2, iter, gr) => sok(G0(c), dammfel ? { ...c.S, V: Math.min(c.G.max, c.S.V * (1 + dammfel * (rng(c.seed * 7 + (t / 7 | 0))() < .5 ? -1 : 1))) } : c.S, t, s, p, o1, o2, c.r, { iter, grodor: gr, doser, maxStopp, till: till ?? c.G.till });
  return {
    order(c, nar) { const t = nar ? 14 : 0; if (!plan) init(c); if (grodor !== 'valj') return ordern === 'valj' ? bastaOrder(c, nar) : null;
      if (ordern === 'ingen') { if (!nar) { const s = scen(c, 0); plan = so(c, 0, s, plan, null, null, iterO * 2, true).plan; } return null; }
      if (ordern === 'slump') return c.o[nar ? 1 : 0][Math.floor(c.r() * 3)];
      const s = scen(c, t); let b = null; for (const o of [...c.o[nar ? 1 : 0]]) { const p = kopPlan(nyPlan(c.G), plan); const x = so(c, t, s, p, nar ? c.o1 : o, nar ? o : null, iterO, true); if (!b || x.v > b.v) b = { ...x, o }; }
      plan = b.plan; return b.o; },
    sadd(c, t) { if (!plan) init(c); if (grodor === 'valj') { const s = scen(c, t); plan = so(c, t, s, plan, c.o1, c.o2, iterM, true).plan; for (let f = 0; f < c.G.n; f++) if (c.S.g[f] < 0) c.seq[f * 4 + t / 7] = plan.seq[f * 4 + t / 7]; }
      else { grodor(c, t); for (let f = 0; f < c.G.n; f++) { if (c.S.g[f] < 0) for (let w = t / 7; w < 4; w++) plan.seq[f * 4 + w] = c.seq[f * 4 + w]; } const s = scen(c, t); plan = so(c, t, s, plan, c.o1, c.o2, iterM, false).plan; } },
    natt(c, t) { if (nattbot) { if (t % 7 === 0) plan = so(c, t, scen(c, t), plan, c.o1, c.o2, iterM, true).plan; return nattbot.natt(c, t); } if (t % 7 && omplan) plan = so(c, t, scen(c, t), plan, c.o1, c.o2, iterD, grodor === 'valj').plan; const ut = []; for (let j = 0; j < plan.c[t]; j++) ut.push([plan.st[t * MS + j], plan.sm[t * MS + j]]); if (!rutt) ut.sort((a, b) => a[0] - b[0]); return ut; },
    plan: () => plan,
  };
}
