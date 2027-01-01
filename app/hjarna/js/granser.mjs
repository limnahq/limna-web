// Hårda gränser: steget efter hjärnan. Stryker block som inte får vattnas och låter nästa block ta platsen.
// Ett block som inte stryks har inget känt hinder. Det betyder aldrig att vattningen är lovlig.
// Samma logik och samma svar som hjarna/granser.py, där formatet på granser är beskrivet
// (tests/test_hjarna_granser.py jämför dem). Null eller saknat är okänt och syns i svaret. 0 är noll.
import { bundet, rad } from "./hjarna.mjs";

const SLARV = 1e-6; // m3, för avrundning när block läggs ihop
const DYGN_MS = 86400000;
const MANADER = ["januari", "februari", "mars", "april", "maj", "juni", "juli", "augusti", "september", "oktober", "november", "december"];
const NAMN = ["dygn", "kalla", "forbud", "dammen_fylls_fran", "uttag_raknas", "uttag_max_dygn_m3", "uttaget_dygn_m3", "uttag_max_ar_m3",
  "uttaget_ar_m3", "uttag_max_5ar_m3", "uttag_period", "damm_min_m3", "damm_min_orsak", "vattendrag", "matpunkt",
  "tillstand", "stopp_utan_tillstand", "maskiner", "block", "kommande_forbud"];
const KALLOR = { vattendrag: "vattendrag", grundvatten: "grundvatten", kommunalt: "kommunalt vatten", damm: "vattnet i dammen",
  annat_ytvatten: "annat ytvatten" };
const FYLLS = ["vattendrag", "grundvatten", "kommunalt", "regn", "annat_ytvatten"];
const OKANT = {
  forbud: "Vi vet inte om det är bevattningsförbud.",
  kalla: "Vi vet inte var nattens vatten tas ifrån, så vi vet inte om ett bevattningsförbud gäller det.",
  fyllning: "Vi vet inte hur dammen fylls, så vi vet inte om ett bevattningsförbud gäller också vattnet i den.",
  fyllning_forbud: "Det är bevattningsförbud där dammen fylls. Vi vet inte om det gäller också vattnet i den.",
  fyllning_okant: "Vi vet inte om det är bevattningsförbud där dammen fylls.",
  uttag_max_dygn_m3: "Vi vet inte hur mycket vatten som får tas ut per dygn.",
  uttaget_dygn_m3: "Vi vet inte hur mycket vatten som redan har tagits ut det här dygnet.",
  uttag_max_ar_m3: "Vi vet inte hur mycket vatten som får tas ut per år.",
  uttaget_ar_m3: "Vi vet inte hur mycket vatten som redan har tagits ut i år.",
  uttag_max_5ar_m3: "Vi vet inte om det finns ett tak för uttaget under fem år.",
  uttaget_5ar_m3: "Vi vet inte hur mycket vatten som har tagits ut under de senaste fem åren.",
  uttag_period: "Vi vet inte om vatten bara får tas ut under en del av året.",
  damm_min_m3: "Vi vet inte hur mycket vatten som måste vara kvar i dammen.",
  vattendrag: "Vi vet inte om vattnet tas ur ett vattendrag med krav på lägsta flöde.",
  flode_ls: "Vi vet inte hur stort flödet i vattendraget är.",
  flode_min_ls: "Vi vet inte hur stort flöde som måste vara kvar i vattendraget.",
  pump_ls: "Vi vet inte hur mycket vattningen sänker flödet i vattendraget.",
  matpunkt: "Vi vet inte om det finns ett villkor om lägsta nivå vid en mätpunkt.",
  niva_m: "Vi vet inte vilken nivå det är vid mätpunkten.",
  niva_min_m: "Vi vet inte vilken nivå som är den lägsta vid mätpunkten.",
  sankning_m: "Vi vet inte hur mycket vattningen sänker nivån vid mätpunkten.",
  tillstand: "Vi vet inte om gården har tillstånd för uttaget, en anmälan eller inget.",
  tillstand_kalla: "Vi vet inte var nattens vatten tas ifrån, så vi vet inte vilka regler som gäller utan tillstånd.",
  inget_tillstand: "Gården har varken tillstånd eller anmälan. Inget känt hinder betyder inte att vattnet får tas.",
  anmalan_grundvatten: "Uttag av grundvatten går inte att anmäla. Vi vet inte om gården får ta det utan tillstånd.",
  anmalan_damm: "Vi vet inte om anmälans tak gäller vattnet ur dammen. Det beror på hur dammen fylls och var uttaget mäts.",
  damm_utan_tillstand: "Vi vet inte om dammen har fyllts ur ett vattendrag när det inte får göras utan tillstånd.",
  stopp_utan_tillstand: "Vi vet inte om Länsstyrelsen har stoppat uttag ur vattendrag utan tillstånd.",
  reglerat: "Vi vet inte om vattendraget är reglerat.",
  flode_30: "Vi vet inte om flödet i vattendraget är över 30 procent av årsmedelflödet.",
};
const FLODE = ["flode_ls", "flode_min_ls", "pump_ls"];
const UTAN_TILLSTAND = ["arsmedelflode_ls", "reglerat"];
// Reglerna utan tillstånd, ur research/vattenuttag_regler.json. ANMALAN = det mesta som kan anmälas, m3 per dygn och per år
const ANDEL_AV_ARSMEDEL = 0.3;
const ANMALAN = { vattendrag: [600, 100000], annat_ytvatten: [1000, 200000] };
const ORIMLIGT_FLODE = 10; // gånger årsmedelflödet. Då är det ena troligen skrivet i m3/s. Vårt val
const NIVA = ["niva_m", "niva_min_m", "sankning_m"];
// Vad som sägs när dammen skulle gå under sin lägsta nivå, efter orsaken
const DAMM_MIN = { villkor: "innan dammen når den lägsta nivå som tillståndet kräver", egen_grans: "innan dammen når gårdens egen lägsta nivå" };
const TAK = {
  uttag_dygn: (x) => `det här dygnet får bara ${x} till tas ut`, uttag_ar: (x) => `i år får bara ${x} till tas ut`,
  uttag_5ar: (x) => `taket för fem år lämnar bara ${x}`, anmalan_dygn: (x) => `anmälan räcker bara till ${x} till det här dygnet`,
  anmalan_ar: (x) => `anmälan räcker bara till ${x} till i år`,
};

const saknas = (x) => x === null || x === undefined;

function tal(x, vad) {
  if (typeof x !== "number" || !Number.isFinite(x) || x < 0) throw new Error(`${vad} ska vara ett tal, minst 0.`);
  return x;
}

/** Ett tal som får vara under noll. */
function nivan(x, vad) {
  if (typeof x !== "number" || !Number.isFinite(x)) throw new Error(`${vad} ska vara ett tal.`);
  return x;
}

function ettAv(x, val, vad) {
  if (!saknas(x) && !val.includes(x)) throw new Error(`${vad} ska vara ${val.join(" eller ")}, eller okänt.`);
  return x ?? null;
}

function jaNej(x, vad) {
  if (!saknas(x) && typeof x !== "boolean") throw new Error(`${vad} ska vara sant, falskt eller okänt.`);
  return x ?? null;
}

function datum(x, vad) {
  const ms = typeof x === "string" && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(x) ? Date.parse(`${x}T00:00:00Z`) : NaN;
  // Vissa webbläsare gör 31 juni till 1 juli, så datumet kontrolleras baklänges
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== x) throw new Error(`${vad} ska skrivas som ÅÅÅÅ-MM-DD.`);
  return ms;
}

function objekt(x, namn, vad) {
  if (saknas(x) || typeof x !== "object" || Array.isArray(x)) throw new Error(`${vad} har fel form.`);
  for (const k of Object.keys(x)) if (namn && !namn.includes(k)) throw new Error(`${vad}: okänt namn ${k}.`);
  return x;
}

/** null = okänt, Infinity = vi vet att det inte finns något tak. */
const tak = (x, vad) => (saknas(x) ? null : x === "ingen" ? Infinity : tal(x, vad));

function uttaget(x, monster, nyckel, vad) {
  if (saknas(x)) return null;
  for (const [k, v] of Object.entries(objekt(x, null, vad))) {
    if (!monster.test(k)) throw new Error(`${vad}: ${k} är inte rätt skrivet.`);
    if (!saknas(v)) tal(v, vad);
  }
  return x[nyckel] ?? null;
}

/** Känt uttag i m3 för året och de fyra före, och om alla fem är kända. x är redan kontrollerat av uttaget(). */
function femAr(x, ar) {
  const v = [4, 3, 2, 1, 0].map((k) => x?.[String(ar - k)] ?? null);
  return { fore: v.reduce((a, y) => a + (y ?? 0), 0), kant: !v.includes(null) };
}

/** null = okänd, "hela_aret", eller [från, till] som MM-DD. */
function perioden(x) {
  if (saknas(x) || x === "hela_aret") return x ?? null;
  objekt(x, ["fran", "till"], "uttag_period");
  for (const k of ["fran", "till"]) {
    if (saknas(x[k])) continue;
    try { datum(typeof x[k] === "string" ? `2000-${x[k]}` : null, ""); } catch { throw new Error(`uttag_period: ${k} ska skrivas som MM-DD.`); }
  }
  return saknas(x.fran) || saknas(x.till) ? null : [x.fran, x.till];
}

function iPerioden([fran, till], ms) {
  const md = new Date(ms).toISOString().slice(5, 10);
  return fran <= till ? fran <= md && md <= till : md >= fran || md <= till; // perioden får gå över nyår
}

/** [skäl eller null, nycklar i OKANT]. */
function forbudet(forbud, kalla, fylls) {
  const ogiltigt = (x) => !saknas(x) && typeof x !== "boolean";
  if (!ogiltigt(forbud)) return [forbud ? "Det är bevattningsförbud." : null, saknas(forbud) ? ["forbud"] : []];
  if (typeof forbud !== "object" || Array.isArray(forbud)) throw new Error("forbud ska vara sant, falskt eller okänt.");
  const alla = Object.keys(KALLOR);
  objekt(forbud, alla, "forbud");
  if (Object.values(forbud).some(ogiltigt)) throw new Error("forbud ska vara sant, falskt eller okänt.");
  const stopp = alla.filter((k) => forbud[k]), fragas = alla.filter((k) => k !== "annat_ytvatten" || !saknas(forbud[k]));
  if (kalla === null) {
    if (stopp.length) return [`Det är bevattningsförbud för ${stopp.map((k) => KALLOR[k]).join(" och ")}, och vi vet inte var nattens vatten tas ifrån.`, ["kalla"]];
    return [null, fragas.some((k) => saknas(forbud[k])) ? ["kalla"] : []];
  }
  if (forbud[kalla]) return [`Det är bevattningsförbud för ${KALLOR[kalla]}.`, []];
  const okant = saknas(forbud[kalla]) ? ["forbud"] : [];
  if (kalla === "damm") {
    if (fylls === null) {
      if (fragas.some((k) => k !== "damm" && forbud[k] !== false)) okant.push("fyllning");
    } else if (fylls.some((k) => forbud[k])) okant.push("fyllning_forbud");
    else if (fylls.some((k) => k !== "regn" && saknas(forbud[k]))) okant.push("fyllning_okant");
  }
  return [null, okant];
}

/** Den fasta regeln för uttag utan tillstånd. slut är hur skälen slutar, medel årsmedelflödet om flödet ska prövas. */
function utanTillstand(granser, kalla, fylls, tillstand) {
  const stopp = jaNej(granser.stopp_utan_tillstand, "stopp_utan_tillstand");
  const v = !saknas(granser.vattendrag) && typeof granser.vattendrag === "object" ? granser.vattendrag : {};
  const reglerat = jaNej(v.reglerat, "reglerat");
  const [medel, flode] = ["arsmedelflode_ls", "flode_ls"].map((k) => (saknas(v[k]) ? null : tal(v[k], k)));
  if (medel === 0) throw new Error("arsmedelflode_ls ska vara över noll.");
  if (medel && flode && flode > ORIMLIGT_FLODE * medel) {
    throw new Error(`flode_ls är mer än ${ORIMLIGT_FLODE} gånger arsmedelflode_ls. Kontrollera att båda är i liter per sekund.`);
  }
  if (tillstand === "tillstand" || kalla === "kommunalt") return { skal: [], medel: null, slut: "", okant: [] };
  const okant = [];
  if (tillstand === null) okant.push("tillstand");
  if (tillstand === "inget") okant.push("inget_tillstand");
  if (tillstand === "anmalan" && (kalla === "damm" ? fylls ?? [] : [kalla]).includes("grundvatten")) okant.push("anmalan_grundvatten");
  if (kalla === "damm" && tillstand && (fylls === null || fylls.includes("vattendrag"))) okant.push("damm_utan_tillstand");
  if (kalla !== null && kalla !== "vattendrag") return { skal: [], medel: null, slut: "", okant };
  if (tillstand) {
    if (kalla === null) okant.push("tillstand_kalla");
    if (stopp === null) okant.push("stopp_utan_tillstand");
    if (reglerat === null) okant.push("reglerat");
    if (medel === null || flode === null) okant.push("flode_30");
  }
  const vetInte = [...(kalla === null ? ["var nattens vatten tas ifrån"] : []), ...(tillstand === null ? ["om gården har tillstånd"] : [])];
  const skal = [...(stopp ? ["Länsstyrelsen har stoppat uttag ur vattendrag utan tillstånd"] : []),
    ...(reglerat ? ["Vattendraget är reglerat, och då får vatten inte tas ur det utan tillstånd"] : [])];
  return { skal, medel, slut: vetInte.length ? `, och vi vet inte ${vetInte.join(" eller ")}.` : ".", okant };
}

const m3Text = (x) => `${String(x).replace(/\B(?=(\d{3})+$)/g, "\u00a0")}\u00a0m³`;
const behov = (x) => m3Text(Math.max(Math.ceil(x - SLARV), 0));
const kvar = (x) => m3Text(Math.floor(Math.max(x, 0) + SLARV));
/** Tiondels l/s till text. */
const lsText = (x) => `${Math.floor(Math.max(x, 0) / 10)}${Math.max(x, 0) % 10 ? `,${x % 10}` : ""}\u00a0l/s`;
const meter = (cm) => `${cm < 0 ? "-" : ""}${Math.floor(Math.abs(cm) / 100)},${String(Math.abs(cm) % 100).padStart(2, "0")}\u00a0m`;
const dagText = (ms) => `den ${new Date(ms).getUTCDate()} ${MANADER[new Date(ms).getUTCMonth()]}`;

/** Ger [skäl eller null, okänt]. natter = så många nätter vattningen pågår, från och med i natt. */
function karensen(rad_, dygn, vad, natter = 1) {
  const b = saknas(rad_) ? {} : objekt(rad_, ["skord", "karens_timmar"], vad);
  const karens = saknas(b.karens_timmar) ? null : tal(b.karens_timmar, `${vad}: karens_timmar`);
  if (b.skord === "ingen") return [null, false];
  if (saknas(b.skord)) return [null, karens !== 0];
  const skord = datum(b.skord, `${vad}: skord`);
  if (skord < dygn) return [`Skördedagen ${dagText(skord)} har passerat.`, false];
  const dagar = Math.round((skord - dygn) / DYGN_MS) - (natter - 1);
  if (dagar < 0) return [`Skörden är ${dagText(skord)}, innan vattningen hinner bli klar.`, false];
  if (karens === null) return [null, true];
  if (karens > 0 && (dagar - 1) * 24 < karens) {
    return [`Skörden är ${dagText(skord)}, och det måste gå minst ${Math.ceil(karens)} timmar mellan vattning och skörd.`, false];
  }
  return [null, false];
}

/** Gäller anmälans tak nattens vattning? null = det går inte att säga, och då ska gården få frågan. */
function anmalansTak(kalla, fylls, raknas, tillstand) {
  if (tillstand !== "anmalan" || kalla === "kommunalt" || kalla === "grundvatten") return false;
  if (kalla !== "damm") return true;
  if (raknas === "vid_fyllning" || (fylls !== null && !fylls.includes("vattendrag") && !fylls.includes("annat_ytvatten"))) return false;
  return fylls === null || raknas === null ? null : true;
}

/** [[från, till]] i ms. Ett förbud utan slut gäller tills vidare. */
function kommande(x) {
  if (saknas(x)) return [];
  if (!Array.isArray(x)) throw new Error("kommande_forbud ska vara en lista.");
  return x.map((f) => {
    objekt(f, ["fran", "till"], "kommande_forbud");
    const fran = datum(f.fran, "kommande_forbud: fran"), till = saknas(f.till) ? Infinity : datum(f.till, "kommande_forbud: till");
    if (till < fran) throw new Error("kommande_forbud: till ligger före fran.");
    return [fran, till];
  });
}

/** Det som rör dammen och uttagen, kontrollerat. tak = [{ grans, max, fore: känt uttag före natten, kant: om uttaget är helt känt }].
 *  uttag är falskt när nattens vattning säkert inte räknas som uttag. Då är taken utan verkan och perioden hela året. */
function vattnet(granser) {
  objekt(granser, NAMN, "Gränserna");
  const dygn = datum(granser.dygn, "Dygnet"), ar = granser.dygn.slice(0, 4);
  const maxDygn = tak(granser.uttag_max_dygn_m3, "uttag_max_dygn_m3"), maxAr = tak(granser.uttag_max_ar_m3, "uttag_max_ar_m3");
  const foreDygn = uttaget(granser.uttaget_dygn_m3, /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/, granser.dygn, "uttaget_dygn_m3");
  const foreAr = uttaget(granser.uttaget_ar_m3, /^[0-9]{4}$/, ar, "uttaget_ar_m3");
  const max5ar = tak(granser.uttag_max_5ar_m3, "uttag_max_5ar_m3"), period = perioden(granser.uttag_period);
  const kalla = ettAv(granser.kalla, Object.keys(KALLOR), "kalla");
  const raknas = ettAv(granser.uttag_raknas, ["vid_fyllning", "vid_vattning"], "uttag_raknas");
  const dammMin = saknas(granser.damm_min_m3) ? null : tal(granser.damm_min_m3, "damm_min_m3");
  const orsak = ettAv(granser.damm_min_orsak, Object.keys(DAMM_MIN), "damm_min_orsak");
  const uttag = !(kalla === "damm" && raknas === "vid_fyllning");
  const taken = [{ grans: "uttag_dygn", max: maxDygn, fore: foreDygn ?? 0, kant: foreDygn !== null },
    { grans: "uttag_ar", max: maxAr, fore: foreAr ?? 0, kant: foreAr !== null }, { grans: "uttag_5ar", max: max5ar, ...femAr(granser.uttaget_ar_m3, Number(ar)) }];
  const fylls = granser.dammen_fylls_fran ?? null;
  if (fylls !== null && !(Array.isArray(fylls) && fylls.length && fylls.every((k) => FYLLS.includes(k)))) {
    throw new Error(`dammen_fylls_fran ska vara en lista med något av ${FYLLS.join(", ")}.`);
  }
  const tillstand = ettAv(granser.tillstand, ["tillstand", "anmalan", "inget"], "tillstand");
  const anmalan = anmalansTak(kalla, fylls, raknas, tillstand);
  if (anmalan) {
    const ur = kalla === "damm" ? fylls ?? [] : [kalla];
    const hogst = ANMALAN[ur.includes("annat_ytvatten") && !ur.includes("vattendrag") ? "annat_ytvatten" : "vattendrag"];
    hogst.forEach((max, i) => { // det lägsta av gårdens eget tak och anmälans
      if (taken[i].max === null || taken[i].max > max) taken[i] = { ...taken[i], grans: taken[i].grans.replace("uttag", "anmalan"), max };
    });
  }
  return { dygn, kalla, fylls, tillstand, anmalan, uttag, taken: uttag ? taken : taken.map((x) => ({ ...x, max: Infinity })), period: uttag ? period : "hela_aret", dammMin, orsak };
}

/** m3 av dammen som får användas resten av året: över lägsta nivån och inom årets och femårstakets uttag. Det är den volymen hjärnan ska se.
 *  Det som är okänt räknas som att det inte begränsar, och syns i svaret från granska(). */
export function anvandbart(damm, granser) {
  const { taken, dammMin } = vattnet(granser);
  const kvar = taken.filter((x) => !x.grans.endsWith("_dygn") && x.max !== null).map((x) => x.max - x.fore);
  return Math.max(Math.min(tal(damm, "Dammens volym") - (dammMin ?? 0), ...kvar), 0);
}

/**
 * block = [{ namn, poang, m3 }] i gårdens ordning, med hjärnans poäng (över noll = vill vattna).
 * Ger val (i turordning, med maskin och okända gränser), struket (med skäl), vantar (inget känt hinder, men maskinerna
 * räcker inte), okant och stoppa (block som redan vattnas men bryter mot en gräns i natt). Varje block med poäng över noll som
 * inte redan vattnas finns i exakt en av de tre första. Tar blocken flera nätter har de också natter, och pagar = { natter, m3_natt,
 * maskin } när en maskin står på dem. Se FLERA NÄTTER i granser.py.
 */
export function granska(block, damm, antalMaskiner, granser) {
  const { dygn, kalla, fylls, tillstand, anmalan, uttag, taken, period, dammMin, orsak } = vattnet(granser);
  tal(damm, "Dammens volym");
  const [forbud, forbudOkant] = forbudet(granser.forbud, kalla, fylls);
  const regel = utanTillstand(granser, kalla, fylls, tillstand);
  let flode = null, niva = null;
  if (granser.vattendrag !== "inget" && !(saknas(granser.vattendrag) && kalla !== null && kalla !== "vattendrag")) {
    const v = saknas(granser.vattendrag) ? {} : objekt(granser.vattendrag, [...FLODE, ...UTAN_TILLSTAND], "vattendrag");
    flode = Object.fromEntries(FLODE.map((k) => [k, saknas(v[k]) ? null : tal(v[k], k)]));
  }
  if (granser.matpunkt !== "ingen" && !(saknas(granser.matpunkt) && !uttag)) {
    const v = saknas(granser.matpunkt) ? {} : objekt(granser.matpunkt, NIVA, "matpunkt");
    niva = Object.fromEntries(NIVA.map((k) => [k, saknas(v[k]) ? null : (k === "sankning_m" ? tal : nivan)(v[k], k)]));
  }

  const maskiner = granser.maskiner ?? Array.from({ length: antalMaskiner }, () => ({}));
  if (!Array.isArray(maskiner) || maskiner.length !== antalMaskiner) {
    throw new Error(`maskiner ska ha en rad för var och en av gårdens ${antalMaskiner} maskiner.`);
  }
  const park = maskiner.map((m, i) => {
    objekt(m, ["namn", "status"], `Maskin ${i + 1}`);
    const status = m.status ?? null;
    if (![null, "ledig", "trasig", "upptagen"].includes(status)) {
      throw new Error(`Maskin ${i + 1}: status ska vara ledig, trasig, upptagen eller okänd.`);
    }
    return { nummer: i, namn: m.namn || `Maskin ${i + 1}`, status };
  });
  const igang = block.flatMap((b, i) => (b.pagar ? [{ nummer: i, namn: b.namn, ...b.pagar }] : []));
  // Maskinerna som står på ett block. Vet vi inte vilken det är tas en som gården säger är upptagen, annars en ledig
  const star = new Set(igang.flatMap((p) => (saknas(p.maskin) ? [] : [p.maskin])));
  for (const s of ["upptagen", "ledig", null, "trasig"]) for (const m of park) if (m.status === s && star.size < igang.length) star.add(m.nummer);
  // De som säkert är lediga används före dem vi inte vet något om
  const lediga = ["ledig", null].flatMap((s) => park.filter((m) => m.status === s && !star.has(m.nummer)));
  const borta = park.filter((m) => (m.status === "trasig" || m.status === "upptagen") && !star.has(m.nummer)).map((m) => `${m.namn} är ${m.status}.`);

  const perBlock = granser.block ?? block.map(() => null);
  if (!Array.isArray(perBlock) || perBlock.length !== block.length) {
    throw new Error(`block ska ha en rad för vart och ett av gårdens ${block.length} block.`);
  }

  const okant = [], okanda = [];
  const okand = (grans, namn) => {
    okant.push({ grans, nummer: null, text: OKANT[namn] });
    if (!okanda.includes(grans)) okanda.push(grans);
  };
  for (const namn of forbudOkant) okand("forbud", namn);
  for (const { grans, max, kant } of taken) {
    const namn = grans.split("_")[1];
    if (max === null) okand(grans, `uttag_max_${namn}_m3`);
    else if (max < Infinity && !kant) okand(grans, `uttaget_${namn}_m3`);
  }
  if (period === null) okand("period", "uttag_period");
  if (dammMin === null) okand("damm_min", "damm_min_m3");
  for (const [grans, varden, allt] of [["flode_min", flode, "vattendrag"], ["niva_min", niva, "matpunkt"]]) {
    if (!varden) continue;
    const saknade = Object.keys(varden).filter((k) => varden[k] === null);
    if (saknade.length === Object.keys(varden).length) okand(grans, allt);
    else for (const k of saknade) okand(grans, k);
  }
  for (const namn of regel.okant) okand("tillstand", namn);
  if (anmalan === null) okand("tillstand", "anmalan_damm");
  for (const m of park) {
    if (m.status === null) okant.push({ grans: "maskin", nummer: null, text: `Vi vet inte om ${m.namn} fungerar och är ledig.` });
  }

  // Alla rader kontrolleras, även för block som inte vill ha vatten
  const kandidater = block.map((b, nummer) => {
    const natter = b.natter ?? 1, [karens, karensOkand] = karensen(perBlock[nummer], dygn, b.namn, natter);
    return { nummer, namn: b.namn, poang: tal(b.poang, `${b.namn}: poang`), m3: tal(b.m3, `${b.namn}: m3`), natter, karens, karensOkand };
  }).filter((b) => b.poang > 0 && !block[b.nummer].pagar).sort((a, b) => b.poang - a.poang);

  const forbuden = kommande(granser.kommande_forbud);
  // Det som är bestämt för natten: allt vatten som behövs, det som tas ut i natt, och hur många maskiner som går
  let allt = 0, natt = 0, gar = 0;
  /** Det som hindrar ett block, utöver det som redan är bestämt. */
  const skalen = (m3, m3Natt, natter, karens) => {
    const skal = [], stryk = (grans, text, mer) => skal.push({ grans, text, ...mer });
    const krock = forbuden.find(([a, b]) => a <= dygn + (natter - 1) * DYGN_MS && b >= dygn - DYGN_MS);
    if (forbud) stryk("forbud", forbud);
    else if (krock) stryk("forbud", krock[0] > dygn ? `Vattningen skulle pågå när bevattningsförbudet börjar ${dagText(krock[0])}.` : "Det är bevattningsförbud.");
    // Är det redan uttagna okänt är det minst noll, så taket gäller ändå för natten
    for (const { grans, max, fore } of taken) {
      const [tar, bestamt] = grans.endsWith("_dygn") ? [m3Natt, natt] : [m3, allt];
      if (max !== null && fore + bestamt + tar > max + SLARV) stryk(grans, `Det behövs ${behov(tar)}, men ${TAK[grans](kvar(max - fore - bestamt))}.`);
    }
    if (Array.isArray(period) && !Array.from({ length: natter + 1 }, (_, d) => dygn + (d - 1) * DYGN_MS).every((ms) => iPerioden(period, ms))) {
      stryk("period", `Vatten får bara tas ut från ${period.map((x) => dagText(datum(`2000-${x}`, ""))).join(" till ")}.`);
    }
    if (allt + m3 > damm + SLARV) {
      stryk("damm", `Det behövs ${behov(m3)}, men dammen har bara ${kvar(damm - allt)} kvar.`);
    } else if (dammMin !== null && allt + m3 > damm - dammMin + SLARV) {
      stryk("damm_min", `Det behövs ${behov(m3)}, men bara ${kvar(damm - dammMin - allt)} kan tas ${DAMM_MIN[orsak] ?? "innan dammen når sin lägsta nivå"}.`, { orsak });
    }
    if (flode && flode.flode_ls !== null) {
      // Det okända räknas som noll, så det som stryks här bryter gränsen vad det än är
      const kvarLs = flode.flode_ls - (flode.pump_ls ?? 0) * (gar + 1), minst = flode.flode_min_ls ?? 0;
      if (kvarLs < minst - SLARV) {
        stryk("flode_min", `Vattendraget måste ha minst ${lsText(Math.ceil(minst * 10 - SLARV))} kvar, men skulle bara ha ${lsText(Math.floor(kvarLs * 10 + SLARV))}.`);
      }
    }
    for (const text of regel.skal) stryk("tillstand", text + regel.slut);
    if (regel.medel && flode && flode.flode_ls !== null) {
      const kvarLs = flode.flode_ls - (flode.pump_ls ?? 0) * (gar + 1), minst = ANDEL_AV_ARSMEDEL * regel.medel;
      if (kvarLs <= minst + SLARV) {
        stryk("tillstand", `Utan tillstånd måste flödet vara över ${lsText(Math.ceil(minst * 10 - SLARV))}, 30 procent av årsmedelflödet, men det skulle bara vara ${lsText(Math.floor(kvarLs * 10 + SLARV))}${regel.slut}`);
      }
    }
    if (niva && niva.niva_m !== null && niva.niva_min_m !== null) {
      const kvarM = niva.niva_m - (niva.sankning_m ?? 0) * (gar + 1), minst = niva.niva_min_m;
      if (kvarM < minst - SLARV) {
        stryk("niva_min", `Nivån vid mätpunkten måste vara minst ${meter(Math.ceil(minst * 100 - SLARV))}, men skulle bara vara ${meter(Math.floor(kvarM * 100 + SLARV))}.`);
      }
    }
    if (karens) stryk("karens", karens);
    return skal;
  };

  const stoppa = [], val = [], struket = [], vantar = [];
  for (const { nummer, namn, natter, m3_natt: m3Natt } of igang) {
    const skal = skalen(natter * m3Natt, m3Natt, natter, karensen(perBlock[nummer], dygn, namn, natter)[0]);
    if (skal.length) stoppa.push({ nummer, namn, skal });
    allt += natter * m3Natt;
    natt += m3Natt;
    gar += 1;
  }
  for (const { nummer, namn, m3, natter, karens, karensOkand } of kandidater) {
    if (karensOkand) {
      okant.push({ grans: "karens", nummer, text: `${namn}: vi vet inte om det hinner gå tillräckligt lång tid mellan vattning och skörd.` });
    }
    const skal = skalen(m3, m3 / natter, natter, karens);
    if (val.length === lediga.length && borta.length) skal.push({ grans: "maskin", text: ["Ingen maskin är ledig för fältet.", ...borta].join(" ") });
    if (skal.length) struket.push({ nummer, namn, skal });
    else if (val.length === lediga.length) vantar.push({ nummer, namn });
    else {
      const m = lediga[val.length];
      val.push({ nummer, namn, m3, maskin: m.nummer,
        okant: [...okanda, ...(karensOkand ? ["karens"] : []), ...(m.status === null ? ["maskin"] : [])] });
      allt += m3;
      natt += m3 / natter;
      gar += 1;
    }
  }
  return { val, struket, vantar, okant, stoppa };
}

/** Kvällens råd med gränserna: svaret från granska() och hjärnans egna tal per block. h och lage som till rad().
 *  Hjärnan får bara se det vatten som får användas. Gränserna prövas mot hela dammen.
 *  Ser den för lite för ett block låter den bli att föreslå det, och då skulle ingen få veta att det var gränsen som
 *  stoppade. De blocken får därför poängen med hela dammen. granska() stryker dem med skäl, så valet blir detsamma.
 *  anvandbart i svaret är de m3 som får användas till nya fält, utöver det som fälten maskinerna står på behöver.
 *  Det finns med flit inget natt i svaret, så att ingen visar valet utan att se vad som är okänt. */
export function radMedGranser(h, lage, granser) {
  const hinner = anvandbart(lage.damm, granser), { block, regnavdrag } = rad(h, { ...lage, damm: hinner }), m3 = Math.max(hinner - bundet(h, lage), 0);
  if (hinner < lage.damm && block.some((b) => b.m3 > m3 + SLARV)) {
    const hela = rad(h, lage).block;
    block.forEach((b, i) => { if (b.m3 > m3 + SLARV) block[i] = hela[i]; });
  }
  const svar = granska(block, lage.damm, h.gard.maskiner, granser);
  const forsta = Date.UTC(Number(granser.dygn.slice(0, 4)), 3, 1); // dag 0 är 1 april
  if (datum(granser.dygn, "Dygnet") !== forsta + lage.dag * DYGN_MS) {
    throw new Error("Gränserna gäller ett annat dygn än kvällens läge.");
  }
  return { ...svar, block, regnavdrag, anvandbart: m3 };
}

/**
 * Det som redan nu går att säga om kommande nätter, till framåträkningen: { fri: [block][dag], m3PerNatt }. dag = dygnet som granserna gäller.
 * fri är falskt när perioden, skördens väntetid eller ett förbud som är bestämt i förväg stoppar någon av nätterna från och med den natten. natter = hur
 * många nätter varje block tar, eller null för en natt var. m3PerNatt är dygnstaket, eller Infinity.
 * kommandeForbud = [{ fran, till }] med datum, till = null om det gäller tills vidare. Det som är okänt räknas som fritt, som i granska().
 * Ett förbud, ett flöde eller en trasig maskin i kväll säger inget säkert om nästa vecka, och räknas bara för kvällen.
 */
export function framover(granser, antalBlock, dag, dagar, kommandeForbud = [], natter = null) {
  const { dygn, taken, period } = vattnet(granser);
  const forbud = kommande(kommandeForbud);
  const fri = Array.from({ length: antalBlock }, (_, i) => Array.from({ length: dagar }, (_, t) => {
    const natt = dygn + (t - dag) * DYGN_MS, n = natter?.[i] ?? 1;
    const dygnen = Array.from({ length: n + 1 }, (_, d) => natt + (d - 1) * DYGN_MS); // kvällen före och varje morgon
    return t >= dag && !(Array.isArray(period) && !dygnen.every((ms) => iPerioden(period, ms)))
      && !forbud.some(([a, b]) => a <= dygnen.at(-1) && b >= dygnen[0]) && karensen(granser.block?.[i], natt, `Block ${i + 1}`, n)[0] === null;
  }));
  return { fri, m3PerNatt: Math.min(...taken.filter((x) => x.grans.endsWith("_dygn")).map((x) => x.max ?? Infinity)) };
}
