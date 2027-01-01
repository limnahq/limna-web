// En enda dörr till hjärnan för appen: kvallsrad(allt) ger kvällens råd. Beskriven med exempel och koder i KVALLSRAD.md.
// Här bestäms ordningen: dygnen som gått, mätningarna, gränserna, rådet, osäkerheten och orden. Inga beroenden, inget nät.
// Svaret är { ok: true, … } eller { ok: false, fel: { kod, text, detalj } }. Vid fel finns aldrig något råd, och läget som skickades in gäller.
import { borja, FEL, mat, matDamm, nasta, natten, vantad } from "./lage.mjs";
import { dagForKvall, dagsnummer, datumFor, gardTillHjarnan } from "./gard.mjs";
import { forbered, pagaende } from "./hjarna.mjs";
import { framover, radMedGranser } from "./granser.mjs";
import { forklara } from "./forklara.mjs";
import { jamfor, kollaPlanen } from "./jamfor.mjs";
import { borLasaAvDammen, borjaForlopp, forberedFramat, forGarden, forklaraFramat, framat, medJord, nastaForlopp, raknasDagar } from "./framat.mjs";
import { DAMM, dagText, FRAGA_DYGN, GRANSER, ingenSpade, KARENS_MINST, langstaLuckan, LUCKA, MATNING, REGN3_HOGST, sammaForm, STOPP, talText, VADER, VATTNAT } from "./rimligt.mjs";

export const FORMAT = 1;
export const SATT = ["framat", "framat_bada", "v4"]; // "v4" är hjärnans vanliga råd, utan att räkna framåt. Namnet är kvar för att det står i gamla loggar, och säger inte vilken hjärna det är. "framat_bada" spelar också den fasta planen
export const FORVAL = "framat"; // varför står i KVALLSRAD.md

const NAMN = ["underlag", "gard", "datum", "lage", "dygn", "matningar", "dammen", "granser", "kommandeForbud", "vantatRegn3", "installningar", "plan"];

class Fel extends Error {
  constructor(kod, text, detalj = null) { super(text); Object.assign(this, { kod, detalj }); }
}
/** Gör en del av arbetet. Går det fel får felet delens kod. Fel ur själva koden (fel form på något) får en vanlig mening. */
function del(kod, gor) {
  try { return gor(); } catch (e) {
    if (e instanceof Fel) throw e;
    if (e?.constructor !== Error) throw new Fel(kod, "Uppgifterna har fel form.", String(e?.message ?? e));
    throw new Fel(kod, e.message);
  }
}
const lista = (x, vad) => { if (x === null || x === undefined) return []; if (!Array.isArray(x)) throw new Error(`${vad} ska vara en lista.`); return x; };
const kanda = (x, namn, vad) => { for (const k of Object.keys(x)) if (!namn.includes(k)) throw new Error(`${vad}: okänt namn ${k}.`); return x; };

// Säsongens förberedelser tar mest tid och är desamma varje kväll, så de senaste sparas. Svaret beror aldrig på det
let sparad = null;
function forberedd(nyckel, underlag, gor) {
  if (sparad?.nyckel !== nyckel || ["modell", "konstanter", "framat"].some((k) => sparad.underlag[k] !== underlag[k])) sparad = { nyckel, underlag: { ...underlag }, varde: gor(), f: null, plan: null };
  return sparad;
}

/** 53 bitar av en text (cyrb53). Bara för att märka att något är ändrat, inte som skydd. */
function marke(text) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return 4294967296 * (2097151 & b) + (a >>> 0);
}

/** Allt som den fasta planen beror på: gården utan fältens namn, valen och hjärnans filer, utan de nya grödor som gården inte har. Ändras något av det väljs planen om. PLANREGEL höjs när valjPlan() eller spelet i framat.mjs ändras. */
const PLANREGEL = 1;
function planensMarke({ falt, ...resten }, val, { modell, konstanter, framat }, h) {
  const data = forGarden(h, framat), egna = new Set(h.block.map((b) => b.groda)), grodor = Object.fromEntries(Object.entries(konstanter.grodor).filter(([namn]) => Object.hasOwn(data.grodor, namn) || egna.has(namn)));
  return marke(JSON.stringify([PLANREGEL, falt.map(({ namn, ...f }) => f), resten, val, modell, { ...konstanter, grodor }, data]));
}

/** Blockens nummer för ett id: fältets ("f2", alla dess delar) eller blockets ("f2b1"). */
function blocken(h, id) {
  if (typeof id !== "string") throw new Error("Fältets id saknas.");
  const ut = h.block.flatMap((b, i) => (b.id === id || b.id.replace(/b\d+$/, "") === id ? [i] : []));
  if (!ut.length) throw new Error(`Det finns inget fält med id ${id}.`);
  return ut;
}

const saknad = (x) => x === null || x === undefined;
const TAL = ["noll", "en", "två", "tre", "fyra", "fem", "sex", "sju", "åtta", "nio", "tio"];
const ord = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} och ${a.at(-1)}`);

/** Grödorna som planen styr, i början av en mening. */
const planstyrda = (block) => [...new Set(block.filter((b) => b.styrsAv === "planen").map((b) => b.groda))].map((g) => (g === "sockerbetor" ? "Betor" : `Fält med ${g}`));

/** Lägger till hur länge maskinerna är upptagna. Tar allt en natt och inget pågår är texten oförändrad. */
function medNatter(text, nya, pagar) {
  const natter = (n) => `${TAL[n] ?? n} ${n === 1 ? "natt" : "nätter"}`;
  const samma = (a) => [...new Set(a.map((x) => x.natter))].map((n) => a.filter((x) => x.natter === n)); // de som blir klara samtidigt i en mening
  const ut = samma(nya.filter((x) => x.natter > 1)).map((a) => `${ord(a.map((x) => x.namn))} tar ${natter(a[0].natter)}${a.length > 1 ? " var" : ""} och är ${a.length > 1 ? "klara" : "klart"} på morgonen ${dagText(a[0].klart)}.`);
  for (const a of samma(pagar)) ut.push(`${ord(a.map((x) => x.namn))} vattnas redan och är ${a.length > 1 ? "klara" : "klart"} på morgonen ${dagText(a[0].klart)}.`);
  return [pagar.length ? text.replace(/^Vattna inte i natt/, "Börja inte på något nytt fält i natt") : text, ...ut].join(" ");
}

/** Är det sparade läget helt, och hör det till gården? Ett tal som har blivit null på vägen ska inte bli en nolla i råden. */
function kollaLaget(h, { lage, forlopp, inraknat, kant }) {
  const { underskott, k, P, damm, dammFel } = borja(h, 1), lika = (x) => !saknad(x) && Array.isArray(x);
  const hel = Number.isInteger(lage.dag) && lage.dag >= 0 && sammaForm(lage, { underskott, k, P, damm, dammFel }) && lage.damm >= 0 && lika(lage.saknade) && lika(lage.regn) && lage.regn.every(Number.isFinite)
    && lika(inraknat) && (kant === undefined || (lika(kant) && kant.length === h.block.length)) && (saknad(lage.pagar) || (lika(lage.pagar) && lage.pagar.length === h.block.length)) && (saknad(forlopp) || sammaForm(forlopp, borjaForlopp(h)));
  if (!hel) throw new Fel("lage_fel", "Det sparade läget är trasigt. Räkna om från den 1 april.");
}

export function kvallsrad(allt) {
  try { return { ok: true, ...rakna(allt) }; } catch (e) {
    if (!(e instanceof Fel)) throw e;
    return { ok: false, fel: { kod: e.kod, text: e.message, detalj: e.detalj } };
  }
}

/** Tak och nivåer som troligen är i fel enhet. De används som de är, för vi vet inte vilket som är rätt. */
function orimligaGranser(granser, varna) {
  const namn = { uttag_max_dygn_m3: "Taket för uttag per dygn", uttag_max_ar_m3: "Taket för uttag per år", uttag_max_5ar_m3: "Taket för uttag på fem år", damm_min_m3: "Dammens lägsta nivå" };
  for (const [k, [minst, hogst]] of Object.entries(GRANSER)) {
    const x = granser?.[k];
    if (typeof x === "number" && x !== 0 && (x < minst || x > hogst)) varna("granser_orimliga", `${namn[k]} är ${talText(x)} m³. Det är ovanligt. Kontrollera att det är m³.`);
  }
  const karens = Object.values(granser?.block ?? {}).map((x) => x?.karens_timmar).find((x) => x > 0 && x < KARENS_MINST);
  if (karens) varna("granser_orimliga", `Tiden mellan vattning och skörd är ${talText(karens)} timmar. Kontrollera att det är timmar och inte dygn.`);
}

function rakna(allt) {
  del("fel_form", () => kanda(allt, NAMN, "kvallsrad"));
  const { underlag, datum } = allt, { modell, konstanter } = underlag ?? {}, varningar = [];
  if (!modell || !konstanter) throw new Fel("underlag_saknas", "Hjärnans egna filer saknas.");
  const { rakna: satt = FORVAL, jord = konstanter.jord_forval, fro, utanAr, blandning = underlag.framat?.jord } = del("fel_form", () => kanda(allt.installningar ?? {}, ["rakna", "jord", "fro", "utanAr", "blandning"], "installningar"));
  if (!SATT.includes(satt)) throw new Fel("fel_form", `installningar: rakna ska vara ${SATT.join(" eller ")}.`);
  del("fel_form", () => {
    if (!saknad(fro) && !Number.isInteger(fro)) throw new Error("installningar: fro ska vara ett heltal.");
    if (!saknad(utanAr) && !(Array.isArray(utanAr) && utanAr.every(Number.isInteger))) throw new Error("installningar: utanAr ska vara en lista med år.");
  });
  // blandning = vilken sorts jord scenarierna i framåträkningen har. Förvalet står i framat.json, se hjarna/data/blandning.py
  const framatData = underlag.framat && del("fel_form", () => medJord(underlag.framat, blandning));
  const varna = (kod, text) => varningar.push({ kod, text });

  // Gården
  // NaN blir null i JSON, och då skulle en trasig gård få svaret från en hel
  const nyckel = JSON.stringify([allt.gard, jord, fro, utanAr, blandning], (_, x) => (typeof x === "number" && !Number.isFinite(x) ? String(x) : x));
  const S = del("gard_fel", () => forberedd(nyckel, underlag, () => { const g = gardTillHjarnan(allt.gard, konstanter, { jord }); return { ...g, h: forbered(modell, g.gard) }; }));
  const { h, damm: startdamm, dammOkand } = S.varde, antaganden = [...S.varde.antaganden], { block, gard } = h, T = konstanter.dagar;
  for (const x of S.varde.varningar) if (x.kod !== "damm_okand") varna(x.kod ?? "gard", x.text ?? x);
  const plan = allt.plan ?? null; // den fasta plan som frystes före säsongen, bara till jamfor i svaret
  if (plan) del("fel_form", () => kollaPlanen(h, plan));
  const t = del("datum_fel", () => dagForKvall(konstanter, datum)), ar = Number(datum.slice(0, 4)), dagen = (d) => datumFor(konstanter, ar, d);
  // Dagens nummer säger inget om året, så ett datum från i fjol skulle annars räknas som i år
  const iAr = (d, vad, dag = dagsnummer) => { const nr = dag(konstanter, d, vad); if (Number(d.slice(0, 4)) !== ar) throw new Error(`${vad}: ${d} är från ett annat år än rådet.`); return nr; };
  if (t < 0 || t > T) throw new Fel("datum_fel", "Hjärnan räknar bara från den 31 mars till den 27 september.");

  del("gard_fel", () => { for (const [i, f] of allt.gard.falt.entries()) {
    if (!saknad(f.startdatum)) iAr(f.startdatum, `${f.namn || `Fält ${i + 1}`}: startdatum`);
    for (const d of f.slatter ?? []) iAr(d, `${f.namn || `Fält ${i + 1}`}: slåttern`);
  } });

  // Läget från förra gången
  const blockId = block.map((b) => `${b.id} ${b.groda} ${b.start} ${b.ha}`).join();
  // { borjaOm: läget från förut, eller null } räknar om allt från den 1 april. Bara den fasta planen och när vi senast bad om en mätning följer med, för de ändras inte av ett rättat väder.
  // Utan block litar vi på den som skickar att blocken är desamma; planen har ändå sitt eget märke
  const forut = allt.lage?.borjaOm, franBorjan = !allt.lage || allt.lage.borjaOm !== undefined, minns = forut?.ar === ar && (saknad(forut.block) || forut.block === blockId) ? forut : {};
  const sparat = !franBorjan ? allt.lage : { format: FORMAT, ar, block: blockId, lage: del("gard_fel", () => borja(h, startdamm)), forlopp: underlag.framat ? borjaForlopp(h) : null, inraknat: [],
    ...(minns.plan && { plan: minns.plan }), ...(minns.fragad?.dag <= t && Number.isInteger(minns.fragad.block) && { fragad: minns.fragad }) };
  if (franBorjan && dammOkand) sparat.lage.dammFel = startdamm * konstanter.antaget.damm_fel;
  if (sparat.format !== FORMAT || !sparat.lage) throw new Fel("lage_fel", "Det sparade läget går inte att läsa.");
  if (sparat.ar !== ar) throw new Fel("lage_fel", "Det sparade läget är från ett annat år. Börja om från den 1 april.");
  if (sparat.block !== blockId) throw new Fel("lage_andrad_gard", "Fälten har ändrats sedan läget sparades. Räkna om från den 1 april.");
  del("lage_fel", () => kollaLaget(h, sparat));
  if (sparat.lage.dag > t) throw new Fel("lage_fel", "Det sparade läget är från en senare kväll.");
  // maskiner = de som förra rådet gällde, per blockets nummer. kant = kvällen då blockets läge senast var känt: mätt, fullt eller utan gröda.
  // matt = senaste kvällen någon mätte marken, fragad = { dag, block } senaste gången vi bad om det. Ett läge från före K22 och K7 saknar de tre
  let { lage, forlopp, inraknat, maskiner = {}, kant = block.map(() => 0), matt = null } = sparat;
  const { fragad = null } = sparat, start = dammOkand && sparat.start ? sparat.start : { m3: startdamm, okand: dammOkand };
  // Har gården rättat dammens volym den 1 april, eller fått reda på den, flyttas läget lika mycket. En avläsning gäller före
  if (sparat.start && sparat.start.m3 !== startdamm && !dammOkand && !inraknat.some((x) => JSON.parse(x)[1] === "dammen")) {
    lage = { ...lage, damm: Math.max(lage.damm + startdamm - sparat.start.m3, 0), dammFel: sparat.start.okand ? startdamm * FEL.damm : lage.dammFel };
  }

  // Dygnen som gått, med mätningarna på rätt kväll
  const dygn = del("dygn_fel", () => {
    const ut = new Map(), text = ({ et0, regn, vattnat }) => JSON.stringify([et0 ?? null, regn ?? null, vattnat ?? null]);
    for (const x of lista(allt.dygn, "dygn")) {
      kanda(x, ["datum", "et0", "regn", "vattnat"], "dygn");
      const d = iAr(x.datum, "dygn");
      if (d >= t) throw new Error("dygn: ett av dygnen har inte varit än.");
      if (ut.has(d) && text(ut.get(d)) !== text(x)) throw new Error(`dygn: ${x.datum} står två gånger med olika värden.`);
      ut.set(d, x);
    }
    return ut;
  });
  const matningar = del("matning_fel", () => [...lista(allt.matningar, "matningar").map((x) => ({ ...kanda(x, ["datum", "id", "mm", "fel", "fast"], "matningar"), t: iAr(x.datum ?? datum, "matningar", dagForKvall) })),
    ...lista(allt.dammen, "dammen").map((x) => ({ ...kanda(x, ["datum", "m3", "fel"], "dammen"), t: iAr(x.datum ?? datum, "dammen", dagForKvall), damm: true }))]);
  del("matning_fel", () => { for (const x of matningar) {
    if (x.fel > MATNING.fel) throw new Error("Mätningens fel ska vara en andel, till exempel 0,2 för 20 procent.");
    if (!saknad(x.fast) && typeof x.fast !== "number") throw new Error("fast ska vara mellan 0 och 1.");
  } });
  if (matningar.some((x) => x.t > t)) throw new Fel("matning_fel", "En av mätningarna är från en senare kväll.");
  // Det som inte kan stämma är inte med, och det som är långt från det väntade är med. Båda sägs, för då kan det vara vattningen eller regnet som är fel
  const dammenLast = ({ m3, fel }) => {
    const nytt = del("matning_fel", () => matDamm(lage, m3, fel)), sd = Math.hypot(lage.dammFel, (fel ?? FEL.damm) * m3), start_ = startdamm || Infinity;
    if (m3 > (dammOkand ? STOPP.volymM3[1] : start_ * DAMM.ganger)) return varna("matning_orimlig", `Avläsningen av dammen, ${talText(m3)} m³, kan inte stämma och är inte med. Kontrollera att det är m³.`);
    if (!dammOkand && Math.abs(m3 - lage.damm) > Math.max(DAMM.sd * sd, DAMM.minst * startdamm)) varna("matning_avviker", `Dammen har ${talText(m3)} m³ enligt avläsningen, men vi räknade med ${talText(Math.round(lage.damm))}. Vi litar mest på avläsningen. Kontrollera den.`);
    lage = nytt;
  };
  const markenMatt = (i, { mm, fel, fast }) => {
    if (typeof mm !== "number") del("matning_fel", () => mat(h, lage, i, mm)); // säger vad som är fel
    const b = block[i], d = lage.dag, visar = `Mätningen på ${b.namn}, ${talText(mm)} mm,`;
    if (d < T && !(b.kc[d] > 0)) return varna("matning_orimlig", `${b.namn} har ingen gröda ${dagText(dagen(d - 1))}, så mätningen är inte med.`);
    if (mm > MATNING.taw * b.taw[Math.min(d, T - 1)]) return varna("matning_orimlig", `${visar} kan inte stämma, för marken rymmer inte så mycket. Den är inte med. Mät igen.`);
    const nytt = del("matning_fel", () => mat(h, lage, i, mm, { fel, fast })), v = vantad(h, lage, i, { fel, fast });
    if (Math.abs(mm - v.mm) > Math.max(MATNING.sd * v.sd, MATNING.minst)) varna("matning_avviker", `${visar} är långt från det vi räknade med, ${talText(Math.round(v.mm))} mm. Mät gärna igen, och se efter om en vattning eller ett regn är fel inskrivet.`);
    lage = nytt;
    matt = d;
    if ((fel ?? FEL.underskott) <= MATNING.duger) kant = kant.map((x, j) => (j === i ? d : x));
  };
  let forSent = 0;
  const matKvallen = () => {
    for (const { t: dag, damm, ...x } of matningar) {
      const namn = JSON.stringify([dag, x.id ?? "dammen", x.mm ?? x.m3]);
      if (dag !== lage.dag || inraknat.includes(namn)) continue;
      inraknat = [...inraknat, namn];
      if (damm) dammenLast(x);
      else for (const i of del("matning_fel", () => blocken(h, x.id))) markenMatt(i, x);
    }
  };
  const latt = underlag.framat ? del("gard_fel", () => ({ h, data: underlag.framat, raknas: raknasDagar(h, underlag.framat) })) : null;
  for (const x of matningar) if (x.t < lage.dag) forSent += !inraknat.includes(JSON.stringify([x.t, x.id ?? "dammen", x.mm ?? x.m3]));
  matKvallen();
  const konstigt = { et0: [], regn: [], mycket: [], vattnat: [], ovanligt: [], utanMm: [] }; // dygnen med värden som inte kan stämma, och de som används fast de är ovanliga
  /** Vädret, där det som inte kan stämma blir okänt. Text och tal under noll stoppas av nasta(). */
  const vadret = (d, { et0, regn }) => {
    if (typeof et0 === "number" && (et0 > VADER.et0 || (et0 >= 0 && et0 < VADER.et0Minst && modell.klimat_et0[d] > 1))) { konstigt.et0.push(d); et0 = null; }
    if (typeof regn !== "number") return { et0, regn };
    if (regn > VADER.regn) { konstigt.regn.push(d); regn = null; } else if (regn > VADER.regnVarna) konstigt.mycket.push(d);
    return { et0, regn };
  };
  while (lage.dag < t) {
    const d = lage.dag, x = dygn.get(d) ?? {};
    const paborjat = saknad(x.vattnat) ? null : del("dygn_fel", () => {
      const mm = block.map(() => undefined); // inte nämnt
      for (const v of lista(x.vattnat, "vattnat")) {
        const nr = blocken(h, kanda(v, ["id", "mm"], "vattnat").id), forMycket = typeof v.mm === "number" && v.mm > VATTNAT.hogst;
        if (forMycket) konstigt.vattnat.push(d);
        else if (v.mm > VATTNAT.ganger * gard.giva || (v.mm > 0 && v.mm < VATTNAT.minst * gard.giva)) konstigt.ovanligt.push(d);
        else if (saknad(v.mm) && nr.some((i) => block[i].natter > 1)) konstigt.utanMm.push(d); // tar det en natt räknas natten som okänd av nasta()
        for (const i of nr) mm[i] = forMycket ? null : v.mm ?? null;
      }
      return mm;
    });
    const { vattnat, pagar } = del("dygn_fel", () => natten(h, lage.pagar, paborjat, maskiner));
    maskiner = {};
    const uppgifter = { ...vadret(d, x), vattnat };
    del("dygn_fel", () => {
      if (latt && forlopp) forlopp = nastaForlopp(latt, forlopp, lage, uppgifter); // före nasta(), med samma kvälls läge
      lage = { ...nasta(h, lage, uppgifter), ...(pagar && { pagar }) };
    });
    // Utan gröda räknas inget underskott, och ett regn eller en vattning som säkert fyllde marken gör att det som var okänt före inte längre spelar roll
    kant = kant.map((k0, i) => (!(block[i].kc[d] > 0) || (lage.underskott[i] === 0 && lage.P[i][0][0] < 1) ? d + 1 : k0));
    matKvallen();
  }
  // Det som saknas räknas från kvällen då blockets läge senast var känt. Bara fält med gröda i kväll är med
  const dygnen = (n) => (n === 1 ? "ett dygn" : `${n} dygn`), vaxer = block.flatMap((b, i) => (t < T && b.kc[t] > 0 ? [i] : [])), fran = Math.min(...vaxer.map((i) => kant[i]));
  const utan = (...vad) => new Set(lage.saknade.filter((x) => vad.includes(x.vad) && x.dag >= fran).map((x) => x.dag)), utanVader = utan("et0", "regn"), utanRegn = utan("regn");
  const stopp = vaxer.filter((i) => block[i].far[t] && langstaLuckan(utanRegn, kant[i], t) > LUCKA.hogst);
  if (stopp.length) {
    // Saknas bara et0 är felet mycket mindre (T27: 24 kr/ha för 14 dygn mot 156), och då räcker varningen
    throw new Fel("vader_lucka", `Vi ger inget råd i kväll, för regnet har saknats ${Math.max(...stopp.map((i) => langstaLuckan(utanRegn, kant[i], t)))} dygn i rad. Fyll i det${stopp.some((i) => ingenSpade(block[i])) ? "" : `, eller gräv och mät på ${ord([...new Set(stopp.map((i) => block[i].namn))])}`}.`);
  }
  const lucka = Math.max(0, ...vaxer.map((i) => langstaLuckan(utanVader, kant[i], t))), nyss = [...utanVader].filter((d) => d >= t - LUCKA.senaste).length;
  if (lucka >= LUCKA.varna) varna("vader_saknas", `Vädret har saknats ${lucka} dygn i rad. Där räknade vi med det som är vanligt, så rådet är osäkrare. Fyll i det om ni kan.`);
  else if (nyss >= LUCKA.varna) varna("vader_saknas", `Vädret saknas för ${nyss} av de senaste ${LUCKA.senaste} dygnen. Där räknade vi med det som är vanligt, så rådet är osäkrare.`);
  else if (utanVader.size) antaganden.push(`Vädret saknas för ${dygnen(utanVader.size)}. Där räknade vi med det som är vanligt.`);
  const okandaNatter = new Set(lage.saknade.filter((x) => x.vad === "vattnat" && vaxer.includes(x.block) && x.dag >= kant[x.block]).map((x) => x.dag)).size;
  if (okandaNatter) varna("vattning_okand", `Vi vet inte vad som vattnades under ${dygnen(okandaNatter)}, så läget är osäkrare.`);
  const nar = (a) => `${dagText(dagen(a[0]))}${a.length > 1 ? ` och ${dygnen(a.length - 1)} till` : ""}`;
  for (const [namn, vad] of [["et0", "Avdunstningen"], ["regn", "Regnet"]]) if (konstigt[namn].length) varna("vader_orimligt", `${vad} ${nar(konstigt[namn])} kan inte stämma. Vi räknade med det som är vanligt. Kontrollera att det är mm.`);
  if (konstigt.mycket.length) varna("vader_orimligt", `Regnet ${nar(konstigt.mycket)} är ovanligt stort. Vi räknade med det. Kontrollera att det är mm.`);
  if (konstigt.utanMm.length) varna("vattning_okand", `Vi vet inte hur många mm som gavs ${nar(konstigt.utanMm)}. Vi räknade med maskinens vanliga giva.`);
  if (konstigt.vattnat.length) varna("vattning_orimlig", `Vattningen ${nar(konstigt.vattnat)} kan inte stämma, så vi räknade den som okänd. Kontrollera att det är mm.`);
  if (konstigt.ovanligt.length) varna("vattning_orimlig", `Vattningen ${nar(konstigt.ovanligt)} skiljer sig mycket från maskinens vanliga giva. Vi räknade med den. Kontrollera att det är mm.`);
  const dammOlast = dammOkand && !inraknat.some((x) => JSON.parse(x)[1] === "dammen");
  if (dammOlast) varna("damm_okand", S.varde.varningar.find((x) => x.kod === "damm_okand").text);
  if (forSent) varna("matning_for_sen", "En eller flera mätningar är från före det sparade läget och är inte med. Räkna om från den 1 april för att få med dem.");
  const nytt = { format: FORMAT, ar, block: blockId, lage, forlopp, inraknat, maskiner, kant, matt, fragad, start, ...(sparat.plan && { plan: sparat.plan }) };
  const grund = { datum, rad: [], givaMm: gard.giva, text: "Säsongen är slut, så det blir inga fler råd i år.", mer: [], osakert: false, mat: null, struket: [], vantar: [], okant: [], bytt: false, vanligt: [], stoppa: [], jamfor: null };
  const falten = block.map((b, i) => ({ id: b.id, namn: b.namn, underskottMm: lage.underskott[i], gransMm: t < T && b.kc[t] > 0 ? b.p * b.taw[t] : null, vaxer: t < T && b.kc[t] > 0 }));
  // Natten slutar dagen efter kvällen. Ett block som tar tre nätter från i kväll är klart på morgonen tre dagar senare
  const klart = (natter) => ({ natter, klart: dagen(t - 1 + natter) });
  const pagar = block.flatMap((b, i) => { const p = pagaende(lage, i); return p ? [{ id: b.id, namn: b.namn, ...klart(p.natter), givaMmPerNatt: p.mm, m3PerNatt: p.mm * 10 * b.ha, maskin: p.maskin }] : []; });
  const ut = { ...grund, pagar, falt: falten, dammM3: lage.damm, antaganden, varningar, raknat: null, lage: nytt };
  if (t === T) return ut;

  // Gränserna. Det gården inte har svarat på är okänt och syns i svaret, men gränsernas dygn sätts alltid här
  const { granser, forbud: kommandeForbud } = del("granser_fel", () => {
    const g = { ...(allt.granser ?? {}) };
    if (g.dygn !== undefined && g.dygn !== dagen(t)) throw new Error("Gränserna gäller ett annat dygn än kvällens råd.");
    if (g.kommande_forbud !== undefined) throw new Error("Förbud som är bestämda i förväg skrivs i kommandeForbud.");
    g.dygn = dagen(t);
    if (g.block && !Array.isArray(g.block)) {
      const rader = block.map(() => null);
      for (const id of Object.keys(g.block)) for (const i of blocken(h, id)) rader[i] = g.block[id];
      g.block = rader;
    }
    // Ett förbud som är bestämt i förväg och redan gäller i kväll stoppar kvällen
    const forbud = lista(allt.kommandeForbud, "kommandeForbud");
    if (forbud.length && !framover({ dygn: g.dygn }, 1, t, t + 1, forbud).fri[0][t]) g.forbud = true;
    g.kommande_forbud = forbud;
    radMedGranser(h, lage, g); // kontrollerar resten av uppgifterna
    return { granser: g, forbud };
  });

  orimligaGranser(allt.granser, varna);
  const regn3 = del("fel_form", () => {
    const x = allt.vantatRegn3;
    if (saknad(x)) return null;
    if (typeof x !== "number" || !Number.isFinite(x) || x < 0) throw new Error("vantatRegn3 ska vara ett tal, minst 0, eller tomt om det inte är känt.");
    if (x <= REGN3_HOGST) return x;
    varna("vader_orimligt", "Regnet som väntas kan inte stämma, så prognosen är inte med. Kontrollera att det är mm.");
    return null;
  });

  // Vi ber om högst en mätning på sju dygn, och inte heller om någon nyss har mätt. Räknas samma kväll om kommer samma fråga, tills fältet är mätt
  const lange = (d) => saknad(d) || t - d >= FRAGA_DYGN;
  const iTur = (i) => (fragad?.dag === t ? fragad.block === i && matt !== t : lange(fragad?.dag) && lange(matt));
  // På sand, mulljord och för jordgubbar säger vi bara att rådet är osäkert (F34). Frågan räknas ändå som ställd, så att de andra fälten inte får fler frågor än det som är provat
  let tyst = null;
  const farFraga = (i) => { if (!iTur(i)) return false; if (!ingenSpade(block[i])) return true; tyst = i; return false; };

  // Rådet. Går det inte att räkna framåt gäller hjärnans vanliga råd, och svaret säger varför
  let svar = null, orden = null, f = null, raknat = { satt: "v4", varfor: satt === "v4" ? "Valt i inställningarna." : null };
  if (satt !== "v4") {
    try {
      if (!underlag.framat || !forlopp) throw new Error(underlag.framat ? "Skörden hittills är inte räknad." : "Tidigare års väder saknas.");
      if (!S.f) {
        // Att välja den fasta planen tar mest tid av allt, och den är densamma hela säsongen. Därför följer den med i läget
        const data = forGarden(h, framatData), { planer } = data, plan = { marke: planensMarke(allt.gard, [jord, fro, utanAr, blandning], underlag, h), nr: null };
        if (sparat.plan?.marke === plan.marke && planer[sparat.plan.nr]) plan.nr = sparat.plan.nr;
        S.f = forberedFramat(h, data, { damm: startdamm, fro, utanAr, plan: planer[plan.nr] ?? null });
        S.plan = { ...plan, nr: planer.indexOf(S.f.plan) };
      }
      nytt.plan = S.plan;
      ({ f } = S);
      svar = framat(f, lage, forlopp, granser, { kommandeForbud, bada: satt === "framat_bada" });
      orden = forklaraFramat(f, lage, svar, granser, { farFraga });
      raknat = { satt: svar.framat.raknat ? satt : "v4", varfor: svar.framat.varfor };
    } catch (e) {
      if (e?.constructor !== Error) throw e; // ett fel i koden ska synas
      svar = null;
      tyst = null;
      raknat = { satt: "v4", varfor: e.message };
      varna("framat_gick_inte", `Vi kunde inte räkna framåt i kväll. ${e.message}`);
    }
  }
  if (!svar) {
    const l = { ...lage, vantatRegn3: satt === "v4" ? regn3 : null };
    const h1 = f?.h ?? h; // med den valda planen för betor om den hann väljas, annars vattnas de vid stressgränsen
    if (h1 === h && h.styr) antaganden.push(...planstyrda(block).map((g) => `${g} vattnas när de börjar ta skada av torka, för ingen plan är vald.`));
    svar = del("rad_fel", () => radMedGranser(h1, l, granser));
    orden = del("rad_fel", () => forklara(h1, l, granser, { fel: l.fel, farFraga }));
  }
  const fragan = orden.mat ?? tyst;
  if (fragan !== null) nytt.fragad = { dag: t, block: fragan };
  if (!dammOlast && borLasaAvDammen(h, lage, svar.anvandbart)) varna("las_av_dammen", "Läs av dammen: vattnet börjar ta slut, och vi vet inte säkert hur mycket som är kvar.");
  if (svar.okant.length) varna("granser_okanda", "Det finns gränser vi inte känner till. Att rådet inte stoppas betyder inte att vattnet får tas.");
  for (const x of svar.stoppa) varna("stoppa_vattningen", `Stoppa vattningen av ${x.namn}: ${x.skal[0].text}`);
  nytt.maskiner = Object.fromEntries(svar.val.map((v) => [v.nummer, v.maskin]));
  const vem = (i) => ({ id: block[i].id, namn: block[i].namn });
  // Utan regnprognos, så att de räknas på samma läge som framåträkningen
  const andra = del("rad_fel", () => jamfor(h, lage, radMedGranser(h, { ...lage, vantatRegn3: null }, granser).block, granser, plan));
  return { ...ut, raknat, jamfor: { plan: andra.plan && andra.plan.map(vem), torrast: andra.torrast.map(vem) }, bytt: svar.framat?.bytt ?? false, vanligt: (svar.framat?.vanligt ?? svar.val.map((v) => v.nummer)).map(vem),
    rad: svar.val.map((v) => ({ ...vem(v.nummer), hektar: block[v.nummer].ha, givaMm: gard.giva, ...klart(block[v.nummer].natter), m3: v.m3, m3PerNatt: v.m3 / block[v.nummer].natter, maskin: v.maskin, okant: v.okant })),
    text: medNatter(orden.text, svar.val.map((v) => ({ namn: block[v.nummer].namn, ...klart(block[v.nummer].natter) })), pagar), stoppa: svar.stoppa.map((x) => ({ ...vem(x.nummer), skal: x.skal.map((y) => ({ grans: y.grans, text: y.text })) })), mer: orden.mer.filter((x) => x.kod !== "las_av_dammen").map(({ kod, text }) => ({ kod, text })), osakert: orden.osakert, mat: orden.mat === null ? null : vem(orden.mat),
    struket: svar.struket.map((x) => ({ ...vem(x.nummer), skal: x.skal.map((y) => ({ grans: y.grans, text: y.text })) })), vantar: svar.vantar.map((x) => vem(x.nummer)),
    okant: svar.okant.map((x) => ({ grans: x.grans, id: x.nummer === null ? null : block[x.nummer].id, text: x.text })) };
}
