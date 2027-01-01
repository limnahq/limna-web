// Vad som är rimligt i det gården och vädret säger (K7). Alla gränser står här, och tabellen över varje värde finns i tests/test_hjarna_rimligt.py. Inga beroenden.
//
// TRE SVAR på ett värde som är okänt eller orimligt:
//   räknar   hjärnan räknar med något annat, eller med värdet ändå, och säger det i en varning
//   frågar   varningen säger vad gården ska ta reda på
//   avstår   det blir inget råd, och felet säger vad som saknas. Bara när ett råd inte hade gått att lita på
// STOPP är det som alls kan stämma. Utanför är det nästan säkert fel enhet (kvadratmeter, liter, tusental kronor, procent). VANLIGT är det vi brukar se: utanför
// används värdet, med en varning. Båda är VÅRA VAL och ganska vida, för hellre en onödig fråga mindre än ett nej till en ovanlig gård.
// Ett värde som är fel men rimligt, som 5 mm regn i stället för 15, går inte att se.

export const STOPP = {
  hektar: [0.01, 1000], givaMm: [2, 100], antal: [1, 50], flodeM3h: [1, 1000], hektarPerNatt: [0.1, 200], kostnadPerHektar: [0, 20000], vardePerHektar: [1000, 2000000], volymM3: [0, 10000000],
};
export const VANLIGT = {
  hektar: [0.3, 100], givaMm: [10, 50], antal: [1, 6], timmarPerNatt: [4, 24], hektarPerNatt: [0.5, 30], kostnadPerHektar: [50, 3000], verkningsgrad: [0.5, 1],
};
export const VARDE_GANGER = 2; // så många gånger utanför forskarens spann (research/varde_per_hektar.json) får grödans värde ligga utan varning
export const DAMM_HOGST_MM = 500; // dammen utslagen på hela arealen. I träningen är den 15-180 mm
export const START_DYGN = 45; // så långt från modellens startdag får grödan börja utan varning
/** et0 och regn utanför detta räknas som okända. Det högsta i 27 års väder i data/framat.json är 7,1 och 66,5 mm. Nästan noll et0 på sommaren är troligen ett värde som saknas. */
export const VADER = { et0: 10, regn: 150, regnVarna: 80, et0Minst: 0.1 };
/** Dygn i rad utan väder. T27 (resultat/matning_fel_vader.py): 3 dygn kostar 58 kr/ha, 14 kostar 156 och då är hjärnan ännu säkert bättre än planen, med 28 är den inte det. */
export const LUCKA = { varna: 3, hogst: 14, senaste: 7 };
export const VATTNAT = { hogst: 100, ganger: 2, minst: 0.2 }; // mm ur maskinen, och gånger gårdens giva
/** sd = så många spridningar från det väntade som varnar, minst = och så många mm. taw = gånger markens hela förråd: torrare än så går inte. fel = provets fel som andel. duger = så litet fel att fältets läge är känt efteråt */
export const MATNING = { sd: 2.5, minst: 10, taw: 1.5, fel: 2, duger: 0.6 };
export const DAMM = { sd: 2.5, minst: 0.1, ganger: 10 }; // minst och ganger räknas på volymen den 1 april
export const GRANSER = { uttag_max_dygn_m3: [10, 10000], uttag_max_ar_m3: [100, 1000000], uttag_max_5ar_m3: [500, 5000000], damm_min_m3: [10, 1000000] }; // utanför: troligen liter eller tusental. 0 är noll
export const KARENS_MINST = 12; // timmar. Under det är det troligen dygn
export const REGN3_HOGST = 150;
export const FRAGA_DYGN = 7; // högst en fråga om en mätning på så många dygn, det enda som är provat (K19)
/** Här ber rådet aldrig om spade: felet är för stort eller okänt. Ur be_inte_aktivt_pa i research/kansel_mm.json (F34), och testet håller dem lika. */
export const INGEN_SPADE = ["sand", "mulljord", "jordgubbar"];
export const ingenSpade = ({ jordart, groda }) => INGEN_SPADE.includes(jordart) || INGEN_SPADE.includes(groda);

const ENHET = { hektar: "hektar", givaMm: "mm", antal: "maskiner", flodeM3h: "m³ per timme", timmarPerNatt: "timmar", hektarPerNatt: "hektar", kostnadPerHektar: "kronor per hektar", vardePerHektar: "kronor per hektar", volymM3: "m³", verkningsgrad: "som en andel, till exempel 0,85" };
/** Talet på svenska, med mellanrum mellan tusental. */
export function talText(x) {
  const [hela, resten] = String(Math.round(x * 1000) / 1000).split(".");
  return hela.replace(/\B(?=(\d{3})+$)/g, "\u00a0") + (resten ? `,${resten}` : "");
}
/** Det som är gissat om en gröda (gissat i konstanter.json), och vilken gröda den räknas som om det är en annan. Sägs en gång per gröda, och gården kan inte svara bort det. */
export const gissatText = (groda, gissat, som = null) => `${groda[0].toUpperCase()}${groda.slice(1)}${som ? ` räknas som ${som}, så` : ":"} rådet är mer osäkert än för potatis och vete. Vi har gissat ${gissat}.`;
const MANADER = ["januari", "februari", "mars", "april", "maj", "juni", "juli", "augusti", "september", "oktober", "november", "december"];
/** "2027-06-02" blir "den 2 juni". */
export const dagText = (d) => `den ${Number(d.slice(8))} ${MANADER[Number(d.slice(5, 7)) - 1]}`;
const utanfor = (x, spann) => spann !== undefined && (x < spann[0] || x > spann[1]);

/** Ett tal från gården. Ger null, eller texten till en varning. Kan det inte stämma alls blir det ett fel. */
export function kollaRimligt(namn, x, vad, vanligt = VANLIGT[namn]) {
  if (utanfor(x, STOPP[namn])) throw new Error(`${vad} är ${talText(x)}, och det kan inte stämma. Värdet ska vara i ${ENHET[namn]}.`);
  return utanfor(x, vanligt) ? `${vad} är ${talText(x)}. Det är ovanligt. Kontrollera att det är ${ENHET[namn]}.` : null;
}

/** Det längsta avbrottet: så många dygn i rad från och med fran, före till, som finns i mängden dagar. */
export function langstaLuckan(dagar, fran, till) {
  let langst = 0, nu = 0;
  for (let d = fran; d < till; d++) { nu = dagar.has(d) ? nu + 1 : 0; langst = Math.max(langst, nu); }
  return langst;
}

/** Har x samma form som mallen, med riktiga tal överallt där mallen har tal? Så märks ett sparat läge som har blivit trasigt. */
export function sammaForm(x, mall) {
  if (typeof mall === "number") return typeof x === "number" && Number.isFinite(x);
  if (Array.isArray(mall)) return Array.isArray(x) && x.length === mall.length && mall.every((m, i) => sammaForm(x[i], m));
  if (mall && typeof mall === "object") return !!x && typeof x === "object" && !Array.isArray(x) && Object.keys(mall).every((k) => sammaForm(x[k], mall[k]));
  return true;
}
