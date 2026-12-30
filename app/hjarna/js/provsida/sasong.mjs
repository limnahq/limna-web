// En hel säsong i JavaScript: samma vattenbalans och kronor som hjarna/miljo.simulera utan mätfel
// (tests/test_hjarna_provsida.py jämför dem). h kommer från forbered() i hjarna.mjs. Varje block behöver också
// raknas: [180], de dagar då skörden räknas. Den tabellen finns inte i konstanter.json, så bygg.py lägger till den.
import { rad } from "../hjarna.mjs";

/** Ett dygn för ett block, som steg() i prova_fordelning.py. giva = mm som når marken. Ger [underskott, etc, eta]. */
export function steg(D, et0, regn, giva, kc, taw, p) {
  if (kc === 0) return [0, 0, 0]; // ingen gröda på fältet
  const r = regn >= 0.2 * et0 ? regn : 0;
  const ks = Math.min(Math.max((taw - Math.max(D - giva, 0)) / ((1 - p) * taw), 0), 1);
  const etc = kc * et0, eta = Math.min(ks * etc, Math.max(taw - D + r + giva, 0));
  return [Math.max(D - r - giva + eta, 0), etc, eta];
}

/** Hjärnans val: { natt, block } från rad(). */
export const hjarnan = (h) => (lage) => rad(h, lage);

/** "Mest värd gröda först": bara fält förbi torkgränsen, högst (torrhet gånger kronor per hektar) först, aldrig vete. */
export const vardeForst = (h, minstKrHa = 40000) => ({ dag, underskott, damm }) => {
  const poang = h.block.map((b, i) => {
    const kvot = underskott[i] / (b.p * b.taw[dag]);
    return b.far[dag] && kvot > 1 && b.krHa > minstKrHa ? kvot * b.krHa : 0;
  });
  const natt = [];
  let kvar = damm;
  for (const i of poang.map((_, j) => j).sort((a, b) => poang[b] - poang[a])) {
    if (natt.length === h.gard.maskiner) break;
    if (poang[i] > 0 && kvar >= h.block[i].m3) {
      natt.push(i);
      kvar -= h.block[i].m3;
    }
  }
  return { natt };
};

/**
 * Kör säsongen. kvallar[t] är läget kvällen före dygn t och valet för natten; kvallar[180] är läget när säsongen är slut.
 * Ger { kvallar, forlust: [kr per block], givor: [antal per block], kostnad, summa }.
 */
export function simulera(h, damm, et0, regn, valj) {
  const { block, gard } = h, T = et0.length, noll = () => block.map(() => 0);
  const kvallar = [], etc = noll(), eta = noll(), givor = noll();
  let D = noll();
  for (let t = 0; t < T; t++) {
    let regn7 = 0;
    for (let i = Math.max(0, t - 7); i < t; i++) regn7 += regn[i];
    const lage = { dag: t, underskott: D, damm, regn7 };
    const svar = block.some((b) => b.far[t]) ? valj(lage) : { natt: [] };
    kvallar.push({ ...lage, ...svar });
    const mm = noll();
    for (const i of svar.natt) {
      mm[i] = gard.giva * gard.verkningsgrad;
      damm -= block[i].m3;
      givor[i] += 1;
    }
    D = D.map((d, i) => {
      const b = block[i], [ny, c, a] = steg(d, et0[t], regn[t], mm[i], b.kc[t], b.taw[t], b.p);
      if (b.raknas[t]) {
        etc[i] += c;
        eta[i] += a;
      }
      return ny;
    });
  }
  kvallar.push({ dag: T, underskott: D, damm, natt: [] });
  const forlust = block.map((b, i) => b.kr * (1 - eta[i] / Math.max(etc[i], 1e-6)));
  const plus = (x) => x.reduce((a, b) => a + b, 0);
  const kostnad = plus(block.map((b, i) => givor[i] * b.krGiva));
  return { kvallar, forlust, givor, kostnad, summa: plus(forlust) + kostnad };
}
