// Från väderfil, regnmätare och vattningar till kvällens dygn (K26). Rena funktioner: inget nät, inga filer, ingen klocka, och inget i det som skickas in ändras.
//
//   vadret({ kvall, rader, timmar, egen, rattat, vattningar, … })   allt sedan den 1 april -> { dygn, vader, om, lucka, varningar }
//   attSkicka(dygn, { lage, till, raknade })                        vilka av dygnen som ska med i kväll, och från vilket läge
//   lasDygnsfil(text)                                               data/vader_dygn.csv -> rader
//
// SKICKA ALLTID IN ALLT SEDAN 1 APRIL, varje kväll. Ett avbrott eller ett rättat värde behöver då inget eget arbete: attSkicka() ser vad som saknas eller är ändrat.
//
// DYGNET. Hjärnans dygn D går från kl 20 kvällen före till kl 20 den dagen, svensk tid. Varje regn hör till exakt ett dygn:
//   timmar   summeras kl 20-20, så dagens regn är klart på kvällen. Regnet efter kl 20 hör till i morgon
//   rader    regn_mm är stationens dygn, från kl 06 UTC den dagen till kl 06 UTC nästa (kl 8 svensk sommartid), och räknas på radens datum, som i limna_model. Det är alltså klart först
//            nästa morgon. På kvällen är det okänt (null), och nästa kväll räknas dygnet om. Regnet kan hamna upp till 12 timmar fel, men aldrig två gånger och aldrig bort
//   egen     en avläsning är allt regn sedan förra avläsningen, för mätaren töms varje gång
// Finns timmar används bara de, från det första dygnet de finns. Rader och timmar blandas aldrig inom samma tid.
// Regnmätaren går före stationen. Växlar man mellan mätaren och stationens dygnssummor kan regnet i skarven räknas fel, för gränserna är olika. Det sägs i en varning. Med timmar blir det rätt.
import { langstaLuckan, LUCKA } from "./rimligt.mjs";

const TIMME = 3600000, DYGN = 24 * TIMME;
export const GRANS = "20:00"; // hjärnans dygn börjar och slutar då, se research/vaderkalla_2027.md
export const KVALL = "21:30"; // när kvällens råd räknas om inget annat sägs
export const TIMMAR_FAR_SAKNAS = 3; // så många timmar får fattas i ett dygn innan regnet är okänt. Vårt val
export const AVLASNING_HOGST = 7; // dygn. Är det längre sedan förra avläsningen vet vi inte vad mätaren visar, om inte gården säger när den tömdes. Vårt val
/** Samma plats som i limna_model/vader.py. */
export const PLATS = { latitud: 55.6078, hojdM: 32, vindhojdM: 10 };
/** Vinden på 2 m när den saknas: månadens medel 2000-2026 i data/vader_dygn.csv, januari först. limna_model räknar det ur hela filen, men i appen finns bara årets rader. */
export const VIND_2M = [3.69, 3.62, 3.45, 3.3, 3.1, 2.99, 2.84, 2.73, 2.9, 3.17, 3.21, 3.43];

const saknad = (x) => x === null || x === undefined;
const flytta = (datum, n) => new Date(Date.parse(`${datum}T00:00:00Z`) + n * DYGN).toISOString().slice(0, 10);
const avrunda = (x) => Math.round(x * 100) / 100;
const summa = (x) => x.reduce((a, b) => a + b, 0);

function kollaDatum(x, vad) {
  if (typeof x !== "string" || !/^\d{4}-\d\d-\d\d$/.test(x) || !Number.isFinite(Date.parse(`${x}T00:00:00Z`)) || flytta(x, 0) !== x) throw new Error(`${vad}: datumet ${x} finns inte. Skriv det som 2027-06-14.`);
  return x;
}
function kollaTal(x, vad) {
  if (saknad(x)) return null;
  if (typeof x !== "number" || !Number.isFinite(x)) throw new Error(`${vad} ska vara ett tal, eller tomt om det inte är känt.`);
  return x;
}
function kollaMm(x, vad) {
  if (kollaTal(x, vad) < 0) throw new Error(`${vad} kan inte vara under noll.`);
  return x ?? null;
}
const kanda = (x, namn, vad) => { for (const k of Object.keys(x)) if (!namn.includes(k)) throw new Error(`${vad}: okänt namn ${k}.`); return x; };

// ---- Tiden ----

const sistaSondag = (ar, manad) => { const d = new Date(Date.UTC(ar, manad + 1, 0)); return d.getTime() - d.getUTCDay() * DYGN + TIMME; }; // kl 01 UTC, då klockan ställs om i EU
const sommartid = (ms) => { const ar = new Date(ms).getUTCFullYear(); return ms >= sistaSondag(ar, 2) && ms < sistaSondag(ar, 9); };
/** Ett svenskt klockslag som ms i UTC. */
export function svenskTid(datum, klockan) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(klockan)) throw new Error(`Klockslaget ${klockan} ska skrivas som 20:00.`);
  const ms = Date.parse(`${datum}T${klockan}:00Z`);
  return sommartid(ms - 2 * TIMME) ? ms - 2 * TIMME : ms - TIMME;
}
/** Hjärnans dygn för en tidpunkt. */
function dygnFor(ms) {
  const lokal = new Date(ms + (sommartid(ms) ? 2 : 1) * TIMME).toISOString();
  return lokal.slice(11, 16) >= GRANS ? flytta(lokal.slice(0, 10), 1) : lokal.slice(0, 10);
}
const dygnetsStart = (datum) => svenskTid(flytta(datum, -1), GRANS);
const stationensSlut = (datum) => Date.parse(`${flytta(datum, 1)}T06:00:00Z`);
function tidpunkt(x, vad) {
  if (typeof x !== "string" || !/T\d\d:\d\d.*(Z|[+-]\d\d:\d\d)$/.test(x) || !Number.isFinite(Date.parse(x))) throw new Error(`${vad}: tiden ${x} ska ha tidszon, som 2027-06-14T18:00:00Z.`);
  return Date.parse(x);
}

// ---- ET0, rad för rad som limna_model/et0.py och las() i limna_model/vader.py ----

const mattnad = (t) => 0.6108 * Math.exp((17.27 * t) / (t + 237.3));
export const vind2m = (vind, hojd) => (vind * 4.87) / Math.log(67.8 * hojd - 5.42);

/** ET0 i mm ur en rad i dygnsfilen, eller null utan temperatur. Saknas fukt, vind eller sol används samma reserver som i limna_model. */
export function raknaEt0(rad, { plats = PLATS, vindManad = VIND_2M } = {}) {
  const { tmin_c: tmin, tmax_c: tmax, daggpunkt_c: dagg, rh_min_pct: rhMin, rh_max_pct: rhMax, vind10m_ms: vind, stralning_mj_m2: sol } = rad;
  if (saknad(tmin) || saknad(tmax)) return null;
  const { latitud, hojdM, vindhojdM } = plats, dag = (Date.parse(`${rad.datum}T00:00:00Z`) - Date.parse(`${rad.datum.slice(0, 4)}-01-01T00:00:00Z`)) / DYGN + 1;
  const ea = !saknad(dagg) ? mattnad(dagg) : !saknad(rhMin) && !saknad(rhMax) ? ((mattnad(tmin) * rhMax) / 100 + (mattnad(tmax) * rhMin) / 100) / 2 : mattnad(tmin);
  const u2 = saknad(vind) ? vindManad[Number(rad.datum.slice(5, 7)) - 1] : vind2m(vind, vindhojdM);
  const phi = (latitud * Math.PI) / 180, dr = 1 + 0.033 * Math.cos((2 * Math.PI * dag) / 365), delta = 0.409 * Math.sin((2 * Math.PI * dag) / 365 - 1.39);
  const ws = Math.acos(Math.max(-1, Math.min(1, -Math.tan(phi) * Math.tan(delta))));
  const ra = ((24 * 60) / Math.PI) * 0.082 * dr * (ws * Math.sin(phi) * Math.sin(delta) + Math.cos(phi) * Math.cos(delta) * Math.sin(ws));
  const rs = saknad(sol) ? 0.16 * Math.sqrt(Math.max(tmax - tmin, 0)) * ra : sol;
  const rso = (0.75 + 2e-5 * hojdM) * ra, moln = rso > 0 ? Math.min(rs / rso, 1) : 0;
  const rn = (1 - 0.23) * rs - ((4.903e-9 * ((tmax + 273.16) ** 4 + (tmin + 273.16) ** 4)) / 2) * (0.34 - 0.14 * Math.sqrt(ea)) * (1.35 * moln - 0.35);
  const t = (tmin + tmax) / 2, d = (4098 * mattnad(t)) / (t + 237.3) ** 2, g = 0.665e-3 * 101.3 * ((293 - 0.0065 * hojdM) / 293) ** 5.26, es = (mattnad(tmin) + mattnad(tmax)) / 2;
  return Math.max((0.408 * d * rn + ((g * 900) / (t + 273)) * u2 * (es - ea)) / (d + g * (1 + 0.34 * u2)), 0);
}

// ---- Filen ----

const TALEN = ["regn_mm", "tmin_c", "tmax_c", "vind10m_ms", "rh_medel_pct", "rh_min_pct", "rh_max_pct", "daggpunkt_c", "stralning_mj_m2", "regn_genarp_mm", "et0_mm"];

/** Dygnsfilen, i samma form som data/vader_dygn.csv. Tomt blir null. Två kolumner till får finnas: et0_mm, när källan ger färdigt ET0, och hamtad, när raden hämtades. */
export function lasDygnsfil(text) {
  const [huvud, ...rader] = text.replace(/^\ufeff/, "").split(/\r?\n/), namn = huvud.split(",");
  for (const k of ["datum", "regn_mm", "tmin_c", "tmax_c"]) if (!namn.includes(k)) throw new Error(`Väderfilen saknar kolumnen ${k}.`);
  return rader.flatMap((x, i) => {
    if (!x.trim()) return [];
    const delar = x.split(",");
    if (delar.length !== namn.length) throw new Error(`Rad ${i + 2} i väderfilen har ${delar.length} värden men ska ha ${namn.length}. Den kan vara avklippt.`);
    const rad = Object.fromEntries(namn.map((k, j) => [k, delar[j].trim()]));
    for (const k of TALEN) if (k in rad) {
      const tal = rad[k] === "" ? null : Number(rad[k]);
      if (Number.isNaN(tal)) throw new Error(`Rad ${i + 2} i väderfilen: ${k} är "${rad[k]}" och ska vara ett tal.`);
      rad[k] = tal;
    }
    kollaDatum(rad.datum, `Rad ${i + 2} i väderfilen`);
    return [{ ...rad, hamtad: rad.hamtad || null }];
  });
}

/** Flera rader om samma sak blir en. Har alla hamtad gäller den senast hämtade, annars den som står sist. Ett tomt värde ersätter aldrig ett som finns. olika(nyckel) när två värden skiljer sig och hamtad saknas. */
function enPerNyckel(rader, nyckel, falt, olika) {
  const grupper = new Map(), ut = new Map();
  for (const x of rader) { const k = nyckel(x); grupper.set(k, [...(grupper.get(k) ?? []), x]); }
  for (const [k, grupp] of grupper) {
    const medTid = grupp.every((x) => x.hamtad), ordnad = medTid ? grupp.map((x) => [tidpunkt(x.hamtad, "hamtad"), x]).sort(([a], [b]) => a - b).map(([, x]) => x) : grupp, rad = { ...ordnad[0] };
    for (const x of ordnad.slice(1)) for (const f of falt) if (!saknad(x[f])) {
      if (!medTid && !saknad(rad[f]) && rad[f] !== x[f]) olika(k);
      rad[f] = x[f];
    }
    ut.set(k, rad);
  }
  return ut;
}

// ---- Regnet ----

/** Avläsningarna som tider: [{ fran, till, mm }], där regnet föll efter fran och senast till. */
function avlasningarna(egen, nu, varna) {
  const per = new Map();
  for (const x of egen) {
    kanda(x, ["datum", "klockan", "mm", "fran"], "egen");
    per.set(svenskTid(kollaDatum(x.datum, "egen"), x.klockan ?? GRANS), { ...x, klockan: x.klockan ?? GRANS, mm: kollaMm(x.mm, `Regnmätaren ${x.datum}`) }); // samma tid en gång till är en rättelse
  }
  const ut = [];
  let forra = null;
  for (const [till, { datum, klockan, mm, fran: tomd }] of [...per].sort(([a], [b]) => a - b)) {
    if (till > nu) continue;
    let fran = svenskTid(flytta(datum, -1), klockan); // den första avläsningen gäller ett dygn om inget annat sägs
    if (!saknad(tomd)) {
      fran = svenskTid(kollaDatum(tomd, "egen: fran"), klockan);
      if (fran >= till) throw new Error(`Regnmätaren ${datum}: fran ska vara dagen då den tömdes förra gången.`);
      if (forra !== null) fran = Math.max(fran, forra);
    } else if (forra !== null) fran = forra;
    forra = till;
    if (mm === null) continue; // tömd utan att läsas av
    if (saknad(tomd) && till - fran > (AVLASNING_HOGST + 0.5) * DYGN) {
      varna("avlasning_oklar", `Regnmätaren ${datum} är inte med, för det är mer än ${AVLASNING_HOGST} dygn sedan den lästes av. Skriv vilken dag den tömdes förra gången.`);
      continue;
    }
    ut.push({ fran, till, mm });
  }
  return ut;
}

/** En summa över flera dygn. delar = [{ mm (stationens, eller null), antal (så många mätvärden) }]. Dygn med känt regn får stationens mönster, och de okända får resten.
 *  Såg stationen inget regn alls fördelas det jämnt. Summan blir alltid avläsningens. */
export function fordela(mm, delar) {
  const kant = summa(delar.map((x) => x.mm ?? 0)), utan = summa(delar.map((x) => (x.mm === null ? x.antal : 0))), alla = summa(delar.map((x) => x.antal));
  const andel = (x) => {
    if (utan && mm > kant) return x.mm ?? ((mm - kant) * x.antal) / utan;
    return kant > 0 ? (mm * (x.mm ?? 0)) / kant : (mm * x.antal) / alla;
  };
  let hittills = 0, fore = 0;
  return delar.map((x) => { hittills += andel(x); const nu = avrunda(Math.min(hittills, mm)), ut = avrunda(nu - fore); fore = nu; return ut; }); // avrundat så att summan står sig
}

/** Regnet per dygn: Map(datum -> { mm, kalla, preliminar, fordelat }). */
function regnet({ start, kvall, nu, stationen, timmar, egen }, varna) {
  const las = (reserv) => enPerNyckel(timmar.filter((x) => !!x.reserv === reserv).map((x) => { kanda(x, ["slut", "mm", "hamtad", "reserv"], "timmar"); return { slut: tidpunkt(x.slut, "timmar"), mm: kollaTal(x.mm, "Regnet per timme") >= 0 ? x.mm ?? null : null, hamtad: x.hamtad }; }), (x) => x.slut, ["mm"], () => varna("dubbla_varden", "Samma timme har olika regn. Den som står sist används."));
  const perTimme = las(false);
  for (const [slut, x] of las(true)) if (saknad(perTimme.get(slut)?.mm)) perTimme.set(slut, { ...x, reserv: true });
  const forstaTimmen = timmar.length ? dygnFor(Math.min(...perTimme.keys()) - TIMME / 2) : null, fonster = avlasningarna(egen, nu, varna);
  const forsta = fonster.length ? [start, dygnFor(fonster[0].fran + 1)].sort()[0] : start;

  // Stationens bitar: en per timme eller en per dygn. mitt avgör vilken avläsning biten hör till. För dygnssumman är det kl 12, så att en avläsning på morgonen gäller dygnet före
  const bitar = [];
  let taget = -Infinity; // tid som redan finns i en dygnssumma
  for (let dag = forsta; dag <= kvall; dag = flytta(dag, 1)) {
    if (forstaTimmen === null || dag < forstaTimmen) {
      const klar = stationensSlut(dag) <= nu, mm = klar ? stationen.get(dag)?.regn_mm ?? null : null;
      bitar.push({ dag, mitt: svenskTid(dag, "12:00"), mm, klar });
      if (mm !== null) taget = stationensSlut(dag);
    } else for (let slut = dygnetsStart(dag) + TIMME; slut <= dygnetsStart(flytta(dag, 1)); slut += TIMME) if (slut > taget) bitar.push({ dag, mitt: slut - TIMME / 2, mm: slut <= nu ? perTimme.get(slut)?.mm ?? null : null, klar: slut <= nu, timme: true, reserv: slut <= nu && !!perTimme.get(slut)?.reserv && !saknad(perTimme.get(slut).mm) });
  }
  const ihop = (delar) => { // bitar från samma dygn. Okänt om för mycket saknas
    const utan = delar.filter((x) => x.mm === null).length;
    return { mm: utan > (delar[0].timme ? TIMMAR_FAR_SAKNAS : 0) || utan === delar.length ? null : summa(delar.map((x) => x.mm ?? 0)), antal: delar.length, utan, klar: delar.every((x) => x.klar) };
  };
  const perDygn = (delar) => { const m = new Map(); for (const x of delar) m.set(x.dag, [...(m.get(x.dag) ?? []), x]); return m; };

  const matt = new Map(); // dygn -> { mm, fordelat }
  const lagg = (dag, mm, fordelat) => { const x = matt.get(dag) ?? { mm: 0, fordelat: 1 }; matt.set(dag, { mm: x.mm + mm, fordelat: Math.max(x.fordelat, fordelat) }); };
  for (const f of fonster) {
    const dagar = [...perDygn(bitar.filter((x) => { const med = x.mitt > f.fran && x.mitt <= f.till; if (med) x.egen = true; return med; }))];
    if (!dagar.length) lagg(dygnFor(f.till - 1), f.mm, 1); // två avläsningar tätt ihop
    else {
      const antal = Math.max(1, dagar.filter(([, x]) => !x[0].timme || x.length > TIMMAR_FAR_SAKNAS).length); // en timme in på nästa dygn är inget eget dygn
      fordela(f.mm, dagar.map(([, x]) => ihop(x))).forEach((mm, i) => lagg(dagar[i][0], mm, antal));
    }
  }

  const ut = new Map(), kvar = perDygn(bitar.filter((x) => !x.egen));
  const reserven = new Set(bitar.filter((x) => x.reserv).map((x) => x.dag));
  let skarv = null, forut = null; // skarv = senaste bytet där det kan ha blivit fel. Är båda dygnen torra har inget regn kunnat hamna fel
  for (let dag = forsta; dag <= kvall; dag = flytta(dag, 1)) {
    const m = matt.get(dag), s = kvar.has(dag) ? ihop(kvar.get(dag)) : null, dygnssumma = s && !kvar.get(dag)[0].timme;
    let mm = m ? m.mm + (s?.mm ?? 0) : s?.mm ?? null, preliminar = !!s && (!s.klar || s.utan > 0);
    if (m && dygnssumma) mm = Math.max(m.mm, s.mm ?? 0); // avläsningen är en del av samma dygn som stationens summa
    if (m && s && (dygnssumma ? s.mm === null : s.utan > TIMMAR_FAR_SAKNAS)) { preliminar = true; if (!(m.mm > 0)) mm = null; } // minst så mycket har fallit. Noll i en del av dygnet säger inget om resten
    const kalla = mm === null ? null : m && s?.mm ? "egen och station" : m ? "egen" : "station";
    if (forut && mm !== null && (forut.mm > 0 || mm > 0) && ((forut.egen && kalla === "station" && dygnssumma) || (forut.summa && m))) skarv = dag;
    forut = mm === null ? null : { mm, egen: !!m, summa: kalla === "station" && dygnssumma };
    ut.set(dag, { mm: mm === null ? null : avrunda(mm), kalla, preliminar, reserv: reserven.has(dag), fordelat: m?.fordelat ?? 1 });
  }
  if (skarv) varna("dygnsgrans", `Regnmätaren och stationens dygnssummor har olika dygnsgräns, så regnet kan ha räknats fel där vi bytte mellan dem, senast ${skarv}. Läs av varje dag, eller använd stationens regn per timme.`, skarv);
  return ut;
}

// ---- Allt ihop ----

const NAMN = ["kvall", "nu", "rader", "timmar", "egen", "rattat", "vattningar", "loggFran", "plats", "vindManad"];

/**
 * Allt väder och alla vattningar från den 1 april till och med i kväll. Skicka in allt varje kväll.
 *   kvall       "2027-06-14", kvällen rådet gäller
 *   nu          när det räknas, med tidszon. Förval kl 21.30. Det som är senare används inte
 *   rader       stationens dygn, som i data/vader_dygn.csv, se lasDygnsfil()
 *   timmar      [{ slut: "2027-06-14T18:00:00Z", mm, hamtad, reserv }], regnet under timmen som slutar då. En rad med reserv: true används bara där den vanliga källan saknar timmen
 *   egen        [{ datum, klockan: "20:00", mm, fran }], gårdens regnmätare. mm = allt sedan förra avläsningen. fran = dagen den tömdes, om förra avläsningen inte är med. mm null = tömd utan att läsas
 *   rattat      [{ datum, regn, et0 }], ett dygn som gården har rättat. Går före allt. Null = vi vet inte. Det som inte nämns ändras inte
 *   vattningar  [{ kvall, id, mm }], datumet är KVÄLLEN då den började. id null = inget vattnades den natten. En natt utan rad är okänd, eller utan vattning från och med loggFran
 * Ger
 *   dygn        till kvallsrad(), [{ datum, et0, regn, vattnat }]. Välj ut kvällens med attSkicka()
 *   vader       till config.hjarna.vader i appen, se appbro.mjs
 *   om          per dygn: { datum, kallaRegn, kallaEt0, preliminar, reserv, fordelat }. preliminar = kan ändras. reserv = minst en timme kom från reservkällan. fordelat = regnet kommer ur en avläsning för så många dygn
 *   lucka       { regn: flest dygn i rad utan regn, varna, avsta }. Det är kvallsrad() som avgör, och den räknar från kvällen då fältet senast var känt
 *   varningar   [{ kod, text, dygn }]. dygn bara för dygnsgrans, som annars skulle låta likadant resten av säsongen: dygnet då vi senast bytte
 */
export function vadret(allt) {
  const { kvall, rader = [], timmar = [], egen = [], rattat = [], vattningar = [], loggFran = null, plats = PLATS, vindManad = VIND_2M } = kanda(allt, NAMN, "vadret"), varningar = [];
  const varna = (kod, text, dygn = null) => { if (!varningar.some((x) => x.text === text)) varningar.push({ kod, text, ...(dygn && { dygn }) }); };
  const start = `${kollaDatum(kvall, "kvall").slice(0, 4)}-04-01`, nu = saknad(allt.nu) ? svenskTid(kvall, KVALL) : tidpunkt(allt.nu, "nu");
  const stationen = enPerNyckel(rader.map((x) => {
    const y = { ...kanda(x, ["datum", "hamtad", "fyllt", ...TALEN], "rader"), datum: kollaDatum(x.datum, "rader") };
    for (const k of TALEN) kollaTal(y[k], `${k} ${x.datum}`);
    // Under noll är en kod för att värdet saknas, som -9999
    for (const k of ["regn_mm", "et0_mm", "vind10m_ms", "stralning_mj_m2", "rh_min_pct", "rh_max_pct"]) if (y[k] < 0) { y[k] = null; varna("vader_orimligt", `${k} ${x.datum} är under noll och räknas som okänt.`); }
    for (const k of ["tmin_c", "tmax_c", "daggpunkt_c"]) if (Math.abs(y[k] ?? 0) > 60) { y[k] = null; varna("vader_orimligt", `${k} ${x.datum} kan inte stämma och räknas som okänt.`); }
    return y;
  }), (x) => x.datum, TALEN, (datum) => varna("dubbla_varden", `Väderfilen har olika värden för ${datum}. Raden som står sist används.`));
  const regn = regnet({ start, kvall, nu, stationen, timmar, egen }, varna), rattade = new Map();
  for (const x of rattat) {
    kanda(x, ["datum", "regn", "et0"], "rattat");
    for (const k of ["regn", "et0"]) kollaMm(x[k], `rattat: ${k} ${x.datum}`);
    rattade.set(kollaDatum(x.datum, "rattat"), { ...rattade.get(x.datum), ...x });
  }

  if (!saknad(loggFran)) kollaDatum(loggFran, "loggFran");
  const natter = new Map();
  for (const x of vattningar) {
    kanda(x, ["kvall", "id", "mm"], "vattningar");
    const natt = natter.get(kollaDatum(x.kvall, "vattningar")) ?? new Map();
    if (!saknad(x.id)) natt.set(x.id, kollaMm(x.mm, `Vattningen ${x.kvall}`)); // samma fält samma natt en gång till är en rättelse
    natter.set(x.kvall, natt);
  }

  const dygn = [], vader = [], om = [];
  for (let datum = start; datum <= kvall; datum = flytta(datum, 1)) {
    const r = regn.get(datum), s = stationen.get(datum), x = rattade.get(datum) ?? {}, fore = flytta(datum, -1), natt = natter.get(fore);
    const egetRegn = x.regn !== undefined, egetEt0 = x.et0 !== undefined, mm = egetRegn ? x.regn : r.mm;
    const et0 = egetEt0 ? x.et0 : s ? s.et0_mm ?? raknaEt0(s, { plats, vindManad }) : null;
    const vattnat = natt ? [...natt].sort(([a], [b]) => a.length - b.length).map(([id, y]) => ({ id, mm: y })) : !saknad(loggFran) && fore >= loggFran ? [] : null;
    const preliminar = (!egetRegn && r.preliminar) || (!egetEt0 && Date.parse(`${flytta(datum, 1)}T00:00:00Z`) > nu);
    dygn.push({ datum, et0, regn: mm, vattnat });
    vader.push({ date: datum, et0, rain: mm, source: "measured", preliminar });
    om.push({ datum, kallaRegn: egetRegn ? "rättat" : r.kalla, kallaEt0: egetEt0 ? "rättat" : et0 === null ? null : saknad(s.et0_mm) ? "räknat" : "källans", preliminar, reserv: !egetRegn && r.reserv, fordelat: egetRegn ? 1 : r.fordelat });
  }
  const flest = langstaLuckan(new Set(dygn.flatMap((x, i) => (x.regn === null ? [i] : []))), 0, dygn.length);
  return { dygn, vader, om, lucka: { regn: flest, varna: flest >= LUCKA.varna, avsta: flest > LUCKA.hogst }, varningar };
}

const lika = (a, b) => { const text = (x) => JSON.stringify([x?.et0 ?? null, x?.regn ?? null, x?.vattnat ? x.vattnat.map((y) => [y.id, y.mm ?? null]) : null]); return text(a) === text(b); };

/**
 * Vad som ska skickas till kvallsrad() i kväll. dygn = alla från vadret(). sparat = { lage, till, raknade } eller null: läget från förra gången, kvällen det gäller, och dygnen som är inräknade i det.
 * Är de inräknade dygnen oförändrade skickas alla SEDAN DESS, så ett avbrott fylls av sig självt, också vattningarna. Är något ändrat är lage null och alla dygn med: räkna om från den 1 april.
 * Då måste också alla tidigare mätningar och avläsningar av dammen skickas igen. Ger { lage, dygn, omrakning }.
 */
export function attSkicka(dygn, sparat = null) {
  if (!sparat?.lage) return { lage: null, dygn, omrakning: false };
  const raknade = new Map(sparat.raknade.map((x) => [x.datum, x]));
  if (dygn.some((x) => x.datum <= sparat.till && !lika(x, raknade.get(x.datum)))) return { lage: null, dygn, omrakning: true };
  return { lage: sparat.lage, dygn: dygn.filter((x) => x.datum > sparat.till), omrakning: false };
}
