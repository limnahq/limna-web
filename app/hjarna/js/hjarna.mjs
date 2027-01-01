// Limna-hjärnan i webbläsaren: inga beroenden, inga nätverksanrop. Samma svar som hjarna/miljo.py + policy.py
// (tests/test_hjarna_js.py jämför dem). Modellen är json-filen från hjarna/modeller/.
//
// gard = { giva, verkningsgrad, maskiner, block: [{ namn, ha, kr, krGiva, p, kc: [180], taw: [180], far: [180] }] }
//   groda = grödans riktiga namn, raknasSom = grödan den räknas som när den är en annan (havre räknas som vårkorn), stadier = grödans rad när modellen saknar den, och styrsAv = "planen" för betor. De är frivilliga och kommer från gard.mjs.
//   Dag 0 är 1 april. kr = värde vid full skörd gånger Ky, taw i mm, far = får vattnas den dagen.
// lage = { dag, underskott: [mm per block], damm: m3, regn7: mm de senaste 7 dygnen, vantatRegn3 }
//   vantatRegn3 är frivilligt: mm regn som väntas de tre dygnen från och med dag. Saknas det eller är det ogiltigt blir
//   rådet exakt som utan prognos, och regnavdrag i svaret är 0.
//   dag är dygnet natten slutar i. På kvällen den 14 juni är det alltså den 15 juni (dagForKvall i gard.mjs).
// FLERA NÄTTER. block.natter = så många nätter blocket tar (saknas = 1). lage.pagar = [{ natter, mm, maskin } eller null per block]:
//   maskinen står redan på blocket, natter är de som är kvar från och med i natt och mm det som kommer per natt ur maskinen.
//   Ett sådant block får inget nytt råd, maskinen är inte ledig och vattnet är upptaget. lage.damm är allt som finns i dammen.
// Dammen och regnet måste vara kända värden. Saknas ett underskott får blocket inget råd, och det står i svaret.

// Så stor del av det väntade regnet dras av från underskottet, som REGNANDEL och REGN_MAX i hjarna/policy.py.
const REGNANDEL = 0.2, REGN_MAX = 300;

const klipp = (x, a, b) => Math.min(Math.max(x, a), b);
const lg = (kvot) => klipp(Math.log(kvot + 0.02), -4, 3) / 2;
const summa = (a) => a.reduce((x, y) => x + y, 0);

/** Så många nätter tar ha hektar med givan mm. gard.takt kommer från gard.mjs. Samma räkning som med_takt i hjarna/miljo.py. */
export function natterFor({ takt, giva }, ha, mm = giva) {
  if (!takt) return 1;
  const hektar = takt.hektarPerNatt ?? Math.min(takt.m3PerNatt / (10 * mm), takt.hektarPerDrag);
  return Math.max(Math.ceil(ha / hektar - 1e-6), 1);
}

/** Blocket som maskinen redan står på, eller null. */
export const pagaende = (lage, i) => (lage.pagar?.[i]?.natter > 0 ? lage.pagar[i] : null);
export const lediga = (h, lage) => Math.max(h.gard.maskiner - h.block.filter((_, i) => pagaende(lage, i)).length, 0);
/** m3 i dammen som är upptagna av de blocken. */
export const bundet = (h, lage) => summa(h.block.map((b, i) => { const p = pagaende(lage, i); return p ? p.natter * p.mm * 10 * b.ha : 0; }));

/** Namnet på grödan som blocket räknas som. Allt i hjärnan och framåträkningen slås upp på det, men gården ser alltid b.groda. */
export const grodanSom = (b) => b.raknasSom ?? b.groda;

/** Vad en mm saknat vatten kostar dag för dag, mot i snitt över säsongen (kanslighet_nu, som i miljo.Forberett).
 *  Stadierna följer med modellen, eller med blocket (b.stadier, från konstanter.json) för en gröda som modellen inte är tränad på.
 *  Grödan känns igen på namnet. Bara utan namn används p och Kc den första dagen den får vattnas. */
function kanslighet(modell, b, T) {
  const forsta = b.far.findIndex(Boolean);
  const nara = (x, y) => Math.abs(x - y) < 1e-4;
  const g = b.groda ? [...(modell.stadier ?? []), ...(b.stadier ? [b.stadier] : [])].find((s) => s.groda === grodanSom(b)) : (modell.stadier ?? []).find((s) => nara(s.p, b.p) && nara(s.kc_dar, b.kc[forsta]));
  if (!g) throw new Error(`${b.namn ?? "Ett fält"}: hjärnan känner inte igen grödan och vet inte när den är känsligast för torka.`);
  const start = forsta - g.far_fran;
  const stadium = (t) => Math.max(g.fran_dag.findLastIndex((d) => t - start >= d), 0);
  const etc = g.ky.map(() => 0);
  for (let t = Math.max(start + g.fran_dag[0], 0); t < T; t++) etc[stadium(t)] += b.kc[t] * modell.klimat_et0[t];
  const varde = g.ky.map((ky, s) => Math.log(Math.max((ky / g.sasong_ky) * summa(etc), 1e-3) / Math.max(etc[s], 1e-3)));
  return Array.from({ length: T }, (_, t) => varde[stadium(t)]);
}

export function forbered(modell, gard) {
  const T = modell.klimat_et0.length;
  const medStadier = modell.egenskaper.includes("kanslighet_nu");
  const block = gard.block.map((b) => {
    const rest = new Array(T), kvar = new Array(T);
    let r = 0, k = 0;
    for (let t = T - 1; t >= 0; t--) {
      if (b.far[t]) {
        r += Math.max(b.kc[t] * modell.klimat_et0[t] - 0.8 * modell.klimat_regn[t], 0);
        k += 1;
      }
      rest[t] = r;
      kvar[t] = k;
    }
    return { ...b, rest, kvar, kanslighet: medStadier ? kanslighet(modell, b, T) : null, krHa: b.kr / b.ha, m3: gard.giva * 10 * b.ha };
  });
  // Block som gårdens fasta plan styr i stället för nätet: planens gräns, 0 = nätet. Utan framåträkning finns ingen vald plan, och då gäller stressgränsen
  return medStyr({ modell, gard, block }, block.map((b) => (b.styrsAv === "planen" ? 1 : 0)));
}

/** h där planen styr blocken med en gräns över 0: de är torra nog när kvoten är över gränsen, och turordningen är planens. Som med_plan() i hjarna/policy.py. */
export function medStyr({ styr: _, ...h }, styr) {
  return styr.some((x) => x > 0) ? { ...h, styr } : h;
}

/** Det nätet ser, per block i modellens ordning. */
export function egenskaper(h, lage) {
  const { gard, block } = h, t = lage.dag;
  const D = lage.underskott.map((x) => (Number.isFinite(x) ? x : 0));
  const raw = block.map((b) => b.p * b.taw[t]);
  const behov = block.map((b, i) => (b.far[t] ? (Math.max(b.rest[t] + D[i] - raw[i], 0) * 10 * b.ha) / gard.verkningsgrad : 0));
  const allt = summa(behov);
  const kvarMax = Math.max(...block.map((b) => b.kvar[t]));
  const flest = Math.max(...block.map((b) => b.natter ?? 1));
  const omgangar = summa(block.map((b, i) => behov[i] / Math.max(b.m3, 1)));
  return block.map((b, i) => {
    const v = {
      torka: Math.min(D[i] / raw[i], 3) - 1,
      giva_mot_grans: (gard.giva * gard.verkningsgrad) / raw[i] - 1,
      varde_ha: Math.log(Math.max(b.krHa, 1000) / 60000),
      tid_kvar: b.kvar[t] / 45 - 1,
      sasong: t / 90 - 1,
      behov_kvar: (b.rest[t] + D[i]) / 100 - 1,
      damm_mot_eget: lg(lage.damm / (behov[i] + 1)),
      damm_mot_dyrare: lg(lage.damm / (summa(block.map((c, j) => (c.krHa >= b.krHa ? behov[j] : 0))) + 1)),
      damm_mot_allt: lg(lage.damm / (allt + 1)),
      maskintid: lg((kvarMax * gard.maskiner) / flest / (omgangar + 0.1)),
      regn_7d: lage.regn7 / 20 - 0.5,
      kostnad_mot_varde: Math.log(b.krGiva / Math.max(b.kr, 1) + 1e-4) / 2 + 2.5,
      kc: b.kc[t] - 1,
      ...(b.kanslighet && { kanslighet_nu: b.kanslighet[t] }),
    };
    return h.modell.egenskaper.map((namn) => {
      if (!(namn in v)) throw new Error(`Modellen behöver "${namn}", som den här versionen inte kan räkna ut.`);
      return klipp(v[namn], -4, 4);
    });
  });
}

function nat(modell, x) {
  const F = x.length, H = modell.dolda, w = modell.vikter;
  const b1 = F * H, w2 = b1 + H, b2 = w2 + H * 2;
  const ut = [w[b2], w[b2 + 1]];
  for (let j = 0; j < H; j++) {
    let s = w[b1 + j];
    for (let i = 0; i < F; i++) s += x[i] * w[i * H + j];
    s = Math.tanh(s);
    ut[0] += s * w[w2 + j * 2];
    ut[1] += s * w[w2 + j * 2 + 1];
  }
  return ut;
}

const regnavdrag = (mm) => (Number.isFinite(mm) && mm >= 0 && mm <= REGN_MAX ? REGNANDEL * mm : 0);

/** Kvällens råd: block i turordning, och för varje block hur torrt det är mot gränsen hjärnan satt.
 *  regnavdrag är de mm som dragits av för väntat regn. kvot är räknad efter avdraget, för det är den som styr rådet. */
export function rad(h, lage) {
  // Number.isFinite, för null >= 0 är sant i JavaScript och skulle göra ett saknat värde till noll
  if (!(Number.isFinite(lage.damm) && lage.damm >= 0)) throw new Error("Dammens volym saknas.");
  if (!Number.isFinite(lage.regn7)) throw new Error("Regnet de senaste sju dygnen saknas.");
  if (!Number.isInteger(lage.dag) || lage.dag < 0 || lage.dag >= h.modell.klimat_et0.length) throw new Error("Dagen ligger utanför säsongen.");
  const avdrag = regnavdrag(lage.vantatRegn3);
  if (avdrag) lage = { ...lage, underskott: lage.underskott.map((D) => (Number.isFinite(D) ? Math.max(D - avdrag, 0) : D)) };
  const upptaget = bundet(h, lage), antal = lediga(h, lage);
  if (upptaget) lage = { ...lage, damm: Math.max(lage.damm - upptaget, 0) };
  const t = lage.dag, x = egenskaper(h, lage);
  const block = h.block.map((b, i) => {
    const saknas = !Number.isFinite(lage.underskott[i]);
    const styr = h.styr?.[i] > 0, [ut0, ut1] = styr ? [0, 0] : nat(h.modell, x[i]), grans = styr ? h.styr[i] : 1 + 2 * ut0;
    const kvot = saknas ? 0 : lage.underskott[i] / (b.p * b.taw[t]);
    const p = pagaende(lage, i), vattna = !p && !saknas && b.far[t] && kvot > grans;
    const plats = kvot * b.krHa * Math.exp(klipp(3 * ut1, -9, 9)) + (styr ? 0 : 1e-6); // i turordningen, om det var torrt nog
    return { namn: b.namn, nummer: i, poang: vattna ? plats : 0, plats, kvot, grans, saknas, m3: b.m3,
      ...(b.natter > 1 && { natter: b.natter }), ...(p && { pagar: { natter: p.natter, m3_natt: p.mm * 10 * b.ha, maskin: p.maskin ?? null } }) };
  });
  let damm = lage.damm;
  const natt = [];
  for (const b of [...block].sort((a, c) => c.poang - a.poang)) {
    if (natt.length === antal) break;
    if (b.poang > 0 && damm >= b.m3) {
      natt.push(b.nummer);
      damm -= b.m3;
    }
  }
  return { natt, block, regnavdrag: avdrag };
}
