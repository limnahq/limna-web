// Från känsla i handen till mm som fattas i marken (K42). Metoden, källorna och det som är antaget står i ../research/kansel_mm.md.
// Texterna och talen kommer ur ../data/kansel.json, som skapas ur ../research/kansel_mm.json. Inget nät.
//
//   const valet = kanselvalet({ konstanter, kansel, falt, datum });     // falt som i gard.mjs, datum = dagen man känner på jorden
//   if (valet.visa) kanselTillMm({ kansel, valet, platser: [["lite fuktig", "fuktig"], …] })     // en rad per plats, ett svar per skikt uppifrån
//
// Svaret är en uppskattning. Kalla det aldrig mätt, och visa inte fel som ett procenttal. Skicka alltid vidare fel och fast tillsammans med mm:
// utan dem räknar hjärnan med ett ungefär tre gånger för litet fel.
import { dagForKvall, gardTillHjarnan } from "./gard.mjs";
import { ingenSpade } from "./rimligt.mjs";

const MM = 1000, NARA_CM = 5; // rotdjupet räknas i hela mm, och djupet att känna på avrundas till närmaste 5 cm

/** Vad gården ska känna efter på fältet den dagen.
 *  Ger { visa: true, osakert, val: [{ kod, text, andel_kvar }], skikt: [{ fran, till, kann }] i cm, mmPerMeter, rotdjupM, p },
 *  eller { visa: false, skal }: "gar_inte" (mulljord och jordgubbar), "ingen_groda" (inget växer där den dagen) eller "fel" (fältets uppgifter går inte att räkna med).
 *  osakert är sant där hjärnan aldrig själv ber om spade men gården får svara ändå (sand). */
export function kanselvalet({ konstanter, kansel, falt, datum }) {
  let b, t;
  try {
    // Samma väg som rådet, så att rotdjupet och stressgränsen alltid är desamma som hjärnan räknar med
    [b] = gardTillHjarnan({ falt: [falt], maskin: { givaMm: 25, antal: 1 } }, konstanter).gard.block;
    t = dagForKvall(konstanter, datum);
  } catch (e) {
    if (e?.constructor !== Error) throw e;
    return { visa: false, skal: "fel" };
  }
  if (kansel.visa_inte_for.some((x) => x === b.groda || x === b.jordart) || !kansel.jordar[b.jordart]) return { visa: false, skal: "gar_inte" };
  if (!(b.kc[t] > 0)) return { visa: false, skal: "ingen_groda" };
  const mmPerMeter = b.egenJord?.mmPerMeter ?? (konstanter.jord_forval === "mitten" ? konstanter.jordar_mitt : konstanter.jordar)[b.jordart];
  const rotdjupM = Math.round((b.taw[t] / mmPerMeter) * MM) / MM;
  const skikt = kansel.skikt_m.filter(([fran]) => fran < rotdjupM).map(([fran, slut]) => {
    const till = Math.min(slut, rotdjupM), cm = (x) => Math.round(x * 100);
    return { fran: cm(fran), till: cm(till), kann: Math.round(((fran + till) * 50) / NARA_CM) * NARA_CM };
  });
  return { visa: true, osakert: ingenSpade(b), val: kansel.val[kansel.jordar[b.jordart]], skikt, mmPerMeter, rotdjupM, p: b.p };
}

/** Svaren från platserna till { mm, fel, fast }, som i matningar till kvallsrad(). mm är hela mm. fel är en andel av stressgränsen, inte mm. */
export function kanselTillMm({ kansel, valet, platser }) {
  if (!valet.visa) throw new Error("Känslan går inte att räkna om till mm på det här fältet.");
  if (!Array.isArray(platser) || !platser.length) throw new Error("Det behövs svar från minst en plats.");
  const andel = new Map(valet.val.map((x) => [x.kod, x.andel_kvar])), { mmPerMeter, rotdjupM, p } = valet, skikten = kansel.skikt_m, underst = skikten.at(-1)[1];
  const perPlats = platser.map((svar) => {
    if (!Array.isArray(svar) || svar.length !== valet.skikt.length || !svar.every((x) => andel.has(x))) throw new Error("Varje plats ska ha ett av valen för varje skikt.");
    const kvar = svar.map((x) => andel.get(x));
    let m = kvar.reduce((s, x, i) => s + (1 - x) * (Math.min(skikten[i][1], rotdjupM) - skikten[i][0]), 0);
    // Ingen gräver djupare än 60 cm. Där räknar vi med mitt emellan skiktet ovanför och full mark (antaget)
    if (rotdjupM > underst) m += (1 - (kvar.at(-1) + 1) / 2) * (rotdjupM - underst);
    return m * mmPerMeter;
  });
  const varians = kansel.lasfel ** 2 + (kansel.platsfel_mm_per_m / mmPerMeter) ** 2 / platser.length;
  return { mm: Math.round(perPlats.reduce((a, x) => a + x, 0) / platser.length), fel: Math.sqrt(varians) / p, fast: (kansel.fast_andel * kansel.lasfel ** 2) / varians };
}
