// Hur säkert är kvällens råd? Räknar om rådet många gånger med uppgifterna slumpade inom sina fel. Inga beroenden.
// Samma slumptal och samma svar som hjarna/sakerhet.py (tests/test_hjarna_sakerhet.py jämför dem).
// Att osäkra råd är sämre, och att mätningen lönar sig, är provat i resultat/matning_sakerhet.py.
import { pagaende, rad } from "./hjarna.mjs";
import { radMedGranser } from "./granser.mjs";

const ANTAL = 200, GRANS = 0.5, FRO = 2027;
const FEL = { underskott: Math.sqrt(0.05), jord: 0.12, kc: 0.1, damm: 0.08 };

/** Likformigt tal ur mulberry32, direkt på plats nr i följden. */
function likformigt(nr) {
  const a = (FRO + Math.imul(nr + 1, 0x6d2b79f5)) | 0;
  let t = Math.imul(a ^ (a >>> 15), a | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Normalfördelat tal för en omräkning, ett fält och en sort (0 underskott, 1 jord, 2 Kc, 3 damm). */
export function slumptal(omrakning, falt, sort) {
  const nr = ((omrakning * 1024 + falt) * 4 + sort) * 12;
  let s = 0;
  for (let j = 0; j < 12; j++) s += likformigt(nr + j);
  return s - 6;
}

/** Spridningen i blockets vattenhållning (logaritm): block.jordFel från gard.mjs, eller den vanliga när det saknas. */
export function jordensFel(b) {
  const x = b.jordFel ?? FEL.jord;
  if (typeof x !== "number" || !Number.isFinite(x) || x < 0) throw new Error("jordFel ska vara ett tal, minst 0, eller null om det inte är känt.");
  return x;
}

/** Fältnummer per block. Blocken från gardTillHjarnan heter f1b1, f1b2, f2b1. Utan id är varje block ett eget fält. */
export function faltnummer(block) {
  const namn = block.map((b, i) => (b.id ? b.id.replace(/b\d+$/, "") : i)), sedda = [...new Set(namn)];
  return namn.map((x) => sedda.indexOf(x));
}

/** Det som sägs när rådet är osäkert. namn = fältet som ska mätas, eller null när vi inte frågar. Tre ställen med spade är det som är provat (K19). */
export const osakertText = (namn, hur = "") => `Rådet är ${hur}osäkert${namn === null ? ": ett annat val kan vara lika bra." : `, så mät ${namn} först: gräv på tre ställen med spade.`}`;
/** Det som alltid sägs när framåträkningen har bytt hjärnans val (K36). Där höll varningen inte i all jord (T40), så rådet kallas aldrig säkert. namn som i osakertText(). */
export const jamntText = (namn) => `Det är jämnt mellan flera val i kväll.${namn === null ? "" : ` Mät gärna ${namn}.`}`;

/**
 * h och lage som till rad(), granser som till radMedGranser() eller null. fel: osäkerheten i varje blocks underskott
 * som andel av stressgränsen, om den är en annan än den vanliga (0 = exakt mätt i kväll).
 * Ger { val, samma, andel, osakert, mat, text }, beskrivna i rakna() i hjarna/sakerhet.py. text är null när rådet är säkert.
 * lage.vantatRegn3 räknas som givet: osäkerheten i prognosen ingår inte.
 * Ett block utan underskott får inget råd av rad(). Det räknas aldrig med här och pekas inte ut; rad() säger att det saknas.
 */
export function sakerhet(h, lage, granser = null, fel = null) {
  const t = lage.dag, { modell, block } = h, falt = faltnummer(block);
  const valj = (hh, l) => (granser ? radMedGranser(hh, l, granser).val.map((v) => v.nummer) : rad(hh, l).natt).sort((a, b) => a - b);
  const bas = valj(h, lage); // kontrollerar också lage och granser
  const tillFalt = (val) => val.map((i) => falt[i]).sort((a, b) => a - b);
  const basFalt = tillFalt(bas).join(), jordFel = block.map(jordensFel);

  const antal = block.map(() => 0);
  let lika = 0;
  for (let a = 0; a < ANTAL; a++) {
    // Bara kvällens värden behövs, så tabellerna får en enda dag
    const nya = block.map((b, i) => {
      const kc = Math.exp(FEL.kc * slumptal(a, falt[i], 2));
      let rest = 0;
      for (let d = b.far.length - 1; d >= t; d--) {
        if (b.far[d]) rest += Math.max(b.kc[d] * kc * modell.klimat_et0[d] - 0.8 * modell.klimat_regn[d], 0);
      }
      return { ...b, rest: { [t]: rest }, kc: { [t]: b.kc[t] * kc }, taw: { [t]: b.taw[t] * Math.exp(jordFel[i] * slumptal(a, falt[i], 1)) } };
    });
    const underskott = lage.underskott.map((D, i) => (!Number.isFinite(D) ? D
      : Math.max(D + slumptal(a, falt[i], 0) * (fel?.[i] ?? FEL.underskott) * block[i].p * block[i].taw[t], 0)));
    const val = tillFalt(valj({ ...h, block: nya }, { ...lage, underskott, damm: lage.damm * Math.exp(FEL.damm * slumptal(a, 0, 3)) }));
    falt.forEach((f, i) => { antal[i] += val.includes(f); });
    lika += val.join() === basFalt;
  }

  const samma = lika / ANTAL, andel = antal.map((x) => x / ANTAL), osakert = samma < GRANS;
  let mat = null;
  if (osakert) {
    block.forEach((b, i) => {
      if (!b.far[t] || pagaende(lage, i) || fel?.[i] === 0 || !Number.isFinite(lage.underskott[i])) return;
      if (mat === null || Math.abs(andel[i] - 0.5) < Math.abs(andel[mat] - 0.5)) mat = i;
    });
  }
  const text = osakert ? osakertText(mat === null ? null : block[mat].namn) : null;
  return { val: bas, samma, andel, osakert, mat, text };
}
