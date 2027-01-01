// Bron mellan appen (limna-web/app) och hjärnan: appens sparade form -> kvallsrad() -> något appen kan visa. Beskriven för den som bygger appen i APPKOPPLING.md.
// Rena funktioner. Inga beroenden, inget nät, ingen klocka, och inget i det som skickas in ändras.
//
// Tre saker följer alltid med: antaget (det vi räknar med utan att gården har sagt det), saknas (det appen inte vet, i ordning efter hur mycket det betyder)
// och oanvant (det appen har men hjärnan inte använder). Ett fält med en gröda eller jord som hjärnan inte kan får inget råd och står i kanInte. Det byts aldrig mot något liknande.

/** Appens grödor och jordarter (crops.js) på hjärnans språk. Nyckeln är den som appen använder i field.crop. Appens raps är inte delad i höst och vår, så där gäller RAPS.
 *  Hjärnan räknar själv havre och vårvete som vårkorn, höstkorn, råg och rågvete som höstvete och oljelin som vårraps. Här står alltid grödans riktiga namn. */
export const GRODA = {
  potatis: "potatis", gronsaker: "morötter", hostvete: "höstvete", varkorn: "vårkorn", raps: "vårraps", sockerbetor: "sockerbetor", lok: "lök", morotter: "morötter", hostraps: "höstraps",
  starkelsepotatis: "stärkelsepotatis", farskpotatis: "färskpotatis", jordgubbar: "jordgubbar", vitkal: "vitkål", blomkal: "blomkål och broccoli", sallat: "sallat", rodbetor: "rödbetor",
  slattervall: "slåttervall", betesvall: "betesvall", majs: "majs",
  arter: "ärter", konservarter: "konservärter", akerbonor: "åkerbönor", frovall: "vall till frö", havre: "havre", hostkorn: "höstkorn", varvete: "vårvete", rag: "råg", ragvete: "rågvete", oljelin: "oljelin",
};
/** Grödor som växer på våren utan att sås då. Där är startdatumet när de börjar växa. */
const BORJAR_VAXA = { höstvete: "vetet", höstraps: "rapsen", jordgubbar: "jordgubbarna", slåttervall: "vallen", betesvall: "betet",
  höstkorn: "kornet", råg: "rågen", rågvete: "rågvetet", "vall till frö": "vallen" };
/** Gårdens svar på vilken raps det är: field.rapeSeason i appen. */
export const RAPS = { spring: "vårraps", winter: "höstraps" };
export const JORD = { sand: "sand", mo: "mo", lattlera: "lättlera", mellanlera: "mellanlera", styvlera: "styv lera", mull: "mulljord" };
/** Appens exempelvärden i defaults.js. Guiden frågar inte efter dem, så samma tal på en riktig gård betyder troligen att ingen har svarat. */
export const EXEMPELPUMP = { flowM3h: 100, maxHoursPerNight: 12, maxDoseMm: 30 };
/** Största delen av ett fält i hektar, som max_hektar_per_block i konstanter.json. Större fält delas lika. */
export const STORSTA_DEL = 8;
/** Varningar som är lika varje kväll tills gården har svarat. De andra gäller just i kväll. */
export const GARDSVARNINGAR = ["gard", "pris_saknas", "flode_saknas", "damm_okand", "granser_okanda", "granser_orimliga"];

const OANVANT = {
  mark: "Markfukten och givarna: de är simulerade i appen, och en riktig givare måste först översättas till saknade mm.",
  prognos: "Väderprognosen: hjärnans förval räknar med många tidigare års väder i stället.",
  skord: "Förväntad skörd och appens pris: priset är ett exempel, och hjärnan behöver värdet efter kostnader.",
  el: "Pumpens effekt, elpriset och vattenavgiften: hjärnan behöver hela kostnaden för en vattning, med arbete.",
  plats: "Fältens gränser och gårdens plats.",
  jorddetaljer: "Lerhalt, sand, mull och blandning av jordar i ett fält: bara jordartens namn används.",
  brunnar: "Brunnarna: hjärnan räknar bara med dammen.",
  vattenkvalitet: "Syre, pH, grumlighet och temperatur i dammen.",
  vind: "Vinden.",
};

const DYGN_MS = 86400000;
const tal = (x) => typeof x === "number" && Number.isFinite(x);
const saknad = (x) => x === null || x === undefined;
const flytta = (iso, dagar) => new Date(Date.parse(`${iso}T00:00:00Z`) + dagar * DYGN_MS).toISOString().slice(0, 10);
const avrunda = (x) => Math.round(x * 10) / 10;

/** Volymen i m3 vid en nivå, samma formel och tabell som pondVolume() i appens calc.js. */
export function dammvolym(niva, { a0, aMax, depth, table }) {
  if (Array.isArray(table) && table.length >= 2) {
    if (niva <= table[0][0]) return table[0][1];
    for (let i = 1; i < table.length; i++) {
      const [x0, y0] = table[i - 1], [x1, y1] = table[i];
      if (niva <= x1) return y0 + ((niva - x0) / (x1 - x0)) * (y1 - y0);
    }
    return table.at(-1)[1];
  }
  const h = Math.min(Math.max(niva, 0), depth);
  return a0 * h + ((aMax - a0) * h * h) / (2 * depth);
}

/** Märke för att se om något som redan är inräknat har ändrats. Inget skydd. */
function marke(x) {
  const text = JSON.stringify(x);
  let a = 5381, b = 52711;
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = (Math.imul(a, 33) ^ c) | 0; b = (Math.imul(b, 31) + c) | 0; }
  return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}`;
}
const inraknat = (anrop, till) => { const med = (x) => x.filter((y) => y.datum <= till); return marke([anrop.gard, med(anrop.dygn), med(anrop.dammen), med(anrop.matningar)]); };

/** Ett fält. Ger { falt } till hjärnan eller { nej } med skälet. */
function ettFalt(f, extra, ar, antaget, saknas) {
  const nej = (kod, text) => ({ nej: { kod, id: f.id, namn: f.name, text: `Inget råd för ${f.name}: ${text}` } });
  const anta = (kod, text) => antaget.push({ kod, falt: f.id, text: `${f.name}: ${text}` });
  const sort = extra.rapeSeason?.[f.id] ?? f.rapeSeason, vetRaps = f.crop === "raps" && Object.hasOwn(RAPS, sort);
  const groda = vetRaps ? RAPS[sort] : Object.hasOwn(GRODA, f.crop) ? GRODA[f.crop] : null;
  const vaxer = Object.hasOwn(BORJAR_VAXA, groda ?? "") ? BORJAR_VAXA[groda] : null;
  if (!groda) return nej("groda", `hjärnan kan inte grödan "${f.crop ?? ""}" än.`);
  // Appen gör en okänd jord till lättlera. Det gör inte vi
  const jord = typeof f.soil === "string" ? { class: f.soil, source: "farmer" } : f.soil ?? {}, jordart = Object.hasOwn(JORD, jord.class) ? JORD[jord.class] : null;
  if (jord.source === "default" || saknad(jord.class)) {
    saknas.push({ kod: "jord", falt: f.id, prio: 7, text: `${f.name}: vilken jord är det?` });
    return nej("jord_okand", "jorden är inte vald. Appens lättlera är bara en gissning.");
  }
  if (!jordart) return nej("jord", `hjärnan kan inte jordarten "${jord.class}".`);
  if (!tal(f.areaHa) || f.areaHa < 0.01 || f.areaHa > 1000) return nej("areal", "arealen saknas eller kan inte stämma.");
  if (jord.source === "sgu") {
    anta("jord_karta", `jorden är kartans gissning, ${jordart}, och gäller en halv meter ner.`);
    saknas.push({ kod: "jord", falt: f.id, prio: 7, text: `${f.name}: stämmer det att jorden är ${jordart}?` });
  }
  if (f.crop === "gronsaker") {
    anta("gronsaker", "grönsaker räknas som morötter.");
    saknas.push({ kod: "gronsaker", falt: f.id, prio: 9, text: `${f.name}: vilken grönsak är det? Välj den som gröda om den finns i listan. Annars räknar vi med morötter.` });
  }
  if (f.crop === "raps" && !vetRaps) {
    anta("raps", "vi räknar med vårraps. Är det höstraps blir rådet fel, för den blommar mycket tidigare.");
    saknas.push({ kod: "raps", falt: f.id, prio: 3, text: `${f.name}: är det höstraps eller vårraps?` });
  }
  // sowDate i appen är flyttad till demosäsongen och går inte att lita på, se APPKOPPLING.md
  const startdatum = extra.startdatum?.[f.id] ?? f.sowDateReal ?? null;
  if (!startdatum) {
    anta("startdatum", vaxer ? `vi räknar med att ${vaxer} börjar växa den 1 april.` : "vi räknar med det vanliga datumet för grödan, för appens sådatum går inte att använda.");
    saknas.push({ kod: "startdatum", falt: f.id, prio: 3, text: vaxer ? `${f.name}: när började ${vaxer} växa i våras?` : `${f.name}: vilken dag såddes eller sattes det?` });
  }
  // Datum från ett annat år säger inget om i år. En tom lista betyder att vallen inte slås, men har inget eget år. Den gäller bara när noCut är årets år
  let slatter = null;
  if (groda === "slåttervall") {
    const givna = extra.slatter?.[f.id] ?? f.cutDates ?? null, iAr = givna?.filter((d) => String(d).startsWith(ar)), slasInte = givna && !givna.length && String(extra.noCut?.[f.id] ?? f.noCut ?? "") === ar;
    slatter = iAr?.length || slasInte ? iAr : null;
    if (!slatter) {
      anta("slatter", "vi vet inte när vallen slås, så vi räknar med vanliga dagar. Tre dagar före till två dagar efter får den inget vatten.");
      saknas.push({ kod: "slatter", falt: f.id, prio: 3, text: `${f.name}: vilka dagar slår ni vallen i år?` });
    }
  }
  const vardePerHektar = extra.vardePerHektar?.[f.id] ?? f.valueKrHa ?? null;
  if (saknad(vardePerHektar)) {
    anta("varde", "vi räknar med ett vanligt värde per hektar för grödan.");
    saknas.push({ kod: "varde", falt: f.id, prio: 8, text: `${f.name}: vad är skörden värd per hektar, efter kostnader?` });
  }
  return { falt: { namn: f.name, groda, jordart, hektar: f.areaHa, startdatum, vardePerHektar, ...(slatter && { slatter }) } };
}

/** Fältet på hjärnans språk, som falt i gard.mjs, eller null när hjärnan inte kan det. Till kanselvalet() i kansel.mjs. */
export const faltTillHjarnan = (f, datum, extra = {}) => ettFalt(f, extra, datum.slice(0, 4), [], []).falt ?? null;

/** Gårdens mätningar. En mätning gäller hela fältet, eller en del av det när part finns. fel och fast följer med när de är kända, annars räknar lage.mjs med sina egna. */
function matningarna(givna, idTill, hektar, antaget) {
  return givna.filter((x) => idTill.has(x.fieldId)).flatMap((x) => {
    const { part = null } = x, delar = Math.ceil(hektar.get(x.fieldId) / STORSTA_DEL - 1e-9);
    if (part !== null && !(/^b[1-9]\d*$/.test(part) && Number(part.slice(1)) <= delar)) {
      antaget.push({ kod: "matning_del", falt: x.fieldId, text: `Mätningen ${x.date} gäller en del av ett fält som inte finns längre, så den är inte med.` });
      return [];
    }
    return [{ id: idTill.get(x.fieldId) + (part ?? ""), datum: x.date, mm: x.mm, ...(!saknad(x.fel) && { fel: x.fel }), ...(!saknad(x.fast) && { fast: x.fast }) }];
  });
}

/** Maskinen ur appens pump. */
function maskinen(pump, antaget, saknas) {
  const { flowM3h = null, maxHoursPerNight = null, maxDoseMm = null, machines = null, moveHours = null, costKrHa = null, efficiency = null, usualDoseMm = null } = pump ?? {};
  const anta = (kod, text) => antaget.push({ kod, falt: null, text }), antal = machines ?? 1;
  if (saknad(usualDoseMm) && !saknad(maxDoseMm)) anta("giva", `Vi räknar med att maskinen ger ${maxDoseMm} mm, som är appens största giva.`);
  if (saknad(machines)) anta("antal", "Vi räknar med en bevattningsmaskin.");
  if (antal > 1 && !saknad(flowM3h)) anta("flode_delat", `Vi delar pumpens flöde lika på ${antal} maskiner.`);
  if (saknad(moveHours)) anta("flytt", "Vi räknar inte med någon tid för att flytta maskinen.");
  if (saknad(costKrHa)) anta("kostnad", "Vi räknar med en vanlig kostnad för att vattna.");
  const exempel = pump?.confirmed !== true && Object.entries(EXEMPELPUMP).every(([k, x]) => pump?.[k] === x);
  if (exempel) anta("exempelpump", "Pumpens flöde, timmar och giva är samma som i appens exempelgård. Troligen har ingen svarat på dem.");
  if (exempel || [machines, moveHours, usualDoseMm, flowM3h, maxHoursPerNight].some(saknad)) saknas.push({ kod: "maskin", falt: null, prio: 4, text: "Hur många maskiner finns, vad ger de per timme, hur många mm ger ni, hur många timmar per natt, och hur lång tid tar flytten?" });
  if (saknad(costKrHa)) saknas.push({ kod: "kostnad", falt: null, prio: 8, text: "Vad kostar det att vattna en hektar en gång, med arbete?" });
  return { givaMm: usualDoseMm ?? maxDoseMm, antal, flodeM3h: tal(flowM3h) ? flowM3h / antal : null, timmarPerNatt: maxHoursPerNight, flyttTimmar: moveHours, kostnadPerHektar: costKrHa, verkningsgrad: efficiency };
}

/** Kvällarna från 1 april till och med i kväll, med natten FÖRE varje dygn. Appens logg har datumet då natten började. */
function dygnen({ log, kvall, vader, loggFran, idTill }, antaget, saknas) {
  const start = `${kvall.slice(0, 4)}-04-01`, perNatt = new Map(), vadret = new Map(), andra = { m3: 0 };
  for (const x of vader ?? []) vadret.set(x.date, x);
  for (const e of log ?? []) {
    if (!idTill.has(e.fieldId)) { if (e.date >= start && e.date < kvall) andra.m3 += e.volumeM3 ?? 0; continue; }
    // Ett råd för en del av ett fält har delen i nyckeln: "f3b1:2027-06-01". Nyckeln följer med till servern
    const del = String(e.key ?? "").startsWith(e.fieldId) ? /^b\d+(?=:)/.exec(e.key.slice(e.fieldId.length))?.[0] ?? "" : "", natt = perNatt.get(e.date) ?? new Map();
    natt.set(idTill.get(e.fieldId) + del, (natt.get(idTill.get(e.fieldId) + del) ?? 0) + e.mm);
    perNatt.set(e.date, natt);
  }
  const ut = [], utanRegn = [], utanEt0 = [];
  let prognos = 0, preliminart = 0, utanLogg = 0;
  for (let datum = start; datum <= kvall; datum = flytta(datum, 1)) {
    const v = vadret.get(datum), natt = perNatt.get(flytta(datum, -1)), kand = natt || !loggFran || flytta(datum, -1) >= loggFran;
    // Hela fältet först: en del som också står för sig får båda givorna
    const vattnat = natt ? [...natt].sort(([a], [b]) => a.length - b.length).map(([id, mm]) => ({ id, mm: avrunda(mm + (/b\d+$/.test(id) ? natt.get(id.replace(/b\d+$/, "")) ?? 0 : 0)) })) : kand ? [] : null;
    ut.push({ datum, et0: tal(v?.et0) ? v.et0 : null, regn: tal(v?.rain) ? v.rain : null, vattnat });
    if (!tal(v?.rain)) utanRegn.push(datum);
    if (!tal(v?.et0)) utanEt0.push(datum);
    if (v?.source === "forecast") prognos++;
    if (v?.preliminar) preliminart++;
    if (!natt && kand) utanLogg++;
  }
  if (utanRegn.length || utanEt0.length) saknas.push({ kod: "vader", falt: null, prio: 1, text: `Regn saknas för ${utanRegn.length} dygn och avdunstning för ${utanEt0.length}, av ${ut.length} sedan den 1 april.` });
  if (prognos) antaget.push({ kod: "prognos_som_vader", falt: null, text: `Vädret är en prognos och inte uppmätt för ${prognos} dygn.` });
  if (preliminart) antaget.push({ kod: "preliminart_vader", falt: null, text: `Vädret är inte klart för ${preliminart} dygn. Det räknas om när det är klart.` });
  if (utanLogg) {
    antaget.push({ kod: "tom_logg", falt: null, text: `Inget är vattnat de ${utanLogg} nätter som saknar rad i loggen.` });
    saknas.push({ kod: "tom_logg", falt: null, prio: 5, text: "Var det några nätter ni vattnade utan att skriva in det?" });
  }
  if (perNatt.size) antaget.push({ kod: "loggens_datum", falt: null, text: "Datumet i loggen är kvällen då vattningen började, och mm gäller hela fältet." });
  if (andra.m3 > 0) antaget.push({ kod: "andra_falt", falt: null, text: `${Math.round(andra.m3)} m³ till fält som hjärnan inte räknar med syns bara när dammen läses av.` });
  return ut;
}

/**
 * Appens form till hjärnans.
 *   state   { config, log } som i appens store.js
 *   kvall   "ÅÅÅÅ-MM-DD", dagens riktiga datum
 *   extra   det appen inte har i dag, allt frivilligt: { vader: [{ date, et0, rain, source: "measured" | "forecast", preliminar }] från vadret() i vader.mjs, nivaer: [{ date, level }] (dammens riktiga nivå i meter),
 *           volym1april (m3 som pumpen når), loggFran (första dagen loggen fördes), granser (som i KVALLSRAD.md, men block har appens id), kommandeForbud, matningar: [{ fieldId, date, mm, part, fel, fast }] (part = "b1" när den gäller en del av fältet, fel och fast som i lage.mjs), startdatum: { [fältets id]: datum }, vardePerHektar: { … }, rapeSeason: { [fältets id]: "winter" | "spring" }, slatter: { [fältets id]: [alla dagar vallen slås i år] }, noCut: { [fältets id]: "2027" } (året då en tom lista gäller) }
 * Ger { anrop, kanInte, antaget, saknas, oanvant, falt }. anrop är allt till kvallsrad() utom underlag och lage, eller null när inget fält går att räkna.
 */
export function appTillHjarnan({ state, kvall, extra = {} }) {
  const { config, log } = state, { pond } = config, antaget = [], saknas = [], kanInte = [], falt = [], ids = [];
  for (const f of config.fields ?? []) {
    const { falt: x, nej } = ettFalt(f, extra, kvall.slice(0, 4), antaget, saknas);
    if (nej) kanInte.push(nej); else { falt.push(x); ids.push({ id: f.id, namn: f.name, crop: f.crop, areaHa: f.areaHa }); }
  }
  const oanvant = Object.entries(OANVANT).filter(([kod]) => kod !== "brunnar" || config.wells?.length).map(([kod, text]) => ({ kod, text }));
  const klart = (anrop) => ({ anrop, kanInte, antaget, saknas: saknas.sort((a, b) => a.prio - b.prio), oanvant, falt: ids });
  if (!falt.length) return klart(null);

  const maskin = maskinen(config.pump, antaget, saknas), idTill = new Map(ids.map((x, i) => [x.id, `f${i + 1}`]));
  const dygn = dygnen({ log, kvall, vader: extra.vader, loggFran: extra.loggFran, idTill }, antaget, saknas);

  // Dammen. Hjärnan får det vatten pumpen når, för så är den tränad och så räknar appen (usableVolume). En gräns i granser.damm_min_m3 gäller hela volymen, som i ett tillstånd
  const matt = pond && [pond.a0, pond.aMax, pond.depth].every(tal) && pond.depth > 0, botten = matt && tal(pond.hMin) ? dammvolym(pond.hMin, pond) : 0, m3 = (niva) => Math.round(Math.max(dammvolym(niva, pond) - botten, 0));
  const start = `${kvall.slice(0, 4)}-04-01`, perDag = new Map((matt ? extra.nivaer ?? [] : []).filter((x) => tal(x.level) && x.date >= start && x.date <= kvall).map((x) => [x.date, x.level]));
  const volym1april = extra.volym1april ?? (perDag.has(start) ? m3(perDag.get(start)) : null);
  if (saknad(volym1april)) antaget.push({ kod: "damm_1_april", falt: null, text: "Vi vet inte hur mycket vatten dammen hade den 1 april, så hjärnan räknar med en vanlig mängd tills dammen är avläst." });
  if (!perDag.size) saknas.push({ kod: "damm", falt: null, prio: 2, text: "Vilken nivå har dammen i dag? Bojen mäter den inte än, och appens nivå är simulerad." });
  if (matt && !pond.table) antaget.push({ kod: "dammens_form", falt: null, text: pond.a0 === Math.round(pond.aMax * 0.5) ? "Dammens botten är hälften så stor som ytan. Det är guidens antagande." : "Dammens volym räknas ur ytan, botten och djupet, inte ur en mätning." });
  const givna = extra.granser ?? {}, granser = { ...givna, kalla: givna.kalla ?? "damm" };
  if (saknad(givna.kalla)) antaget.push({ kod: "kalla", falt: null, text: "Allt vatten tas ur dammen." });
  // Skörd och karens per fält skrivs med appens id. Fält som hjärnan inte räknar med är inte med
  if (givna.block) granser.block = Object.fromEntries(Object.entries(givna.block).flatMap(([id, x]) => (idTill.has(id) ? [[idTill.get(id), x]] : [])));
  if (tal(givna.damm_min_m3)) granser.damm_min_m3 = Math.max(givna.damm_min_m3 - Math.round(botten), 0);
  if (botten > 0) antaget.push({ kod: "damm_min", falt: null, text: `Pumpen når ner till ${String(pond.hMin).replace(".", ",")} m över botten. Guiden frågar inte om det.` });
  if (["forbud", "tillstand", "uttag_max_dygn_m3", "uttag_max_ar_m3", "dammen_fylls_fran", "damm_min_m3"].some((k) => saknad(givna[k]))) saknas.push({ kod: "granser", falt: null, prio: 6, text: "Hur fylls dammen, finns tillstånd, hur mycket får tas ut, och är det bevattningsförbud?" });

  const matningar = matningarna(extra.matningar ?? [], idTill, new Map(ids.map((x) => [x.id, x.areaHa])), antaget);
  return klart({ gard: { falt, maskin, damm: { volymM3: volym1april } }, datum: kvall, dygn, matningar, dammen: [...perDag].sort().map(([datum, niva]) => ({ datum, m3: m3(niva) })), granser, kommandeForbud: extra.kommandeForbud ?? [] });
}

/** Texten till pris_saknas utan kronor. De talen är till för att räkna i simulatorn och ska inte visas. */
function utanKronor({ kod, text }) {
  const i = kod === "pris_saknas" ? text.lastIndexOf(" Vi räknar med ") : -1;
  return i < 0 ? text : `${text.slice(0, i)} Vi räknar med ${text.startsWith("Vi vet inte vad det kostar") ? "en vanlig kostnad" : "ett vanligt värde för grödan"}.`;
}

/** Hjärnans svar i en form appen kan visa. tonight har samma namn som ett pass i appens plan, så att "Klart" kan spara det i loggen. date är kvällen då natten börjar, och det är den som ska stå i loggen också när gården svarar på morgonen. */
export function hjarnanTillApp(svar, bro) {
  const { kanInte, antaget, saknas, oanvant } = bro, resten = { kanInte, antaget, saknas, oanvant };
  if (!svar) return { ok: false, code: "inga_falt", text: "Hjärnan kan inte ge råd för något av fälten än.", ...resten };
  if (!svar.ok) return { ok: false, code: svar.fel.kod, text: svar.fel.text, ...resten };
  const vem = (id) => { const [, nr, del] = /^f(\d+)(b\d+)$/.exec(id), f = bro.falt[nr - 1]; return { fieldId: f.id, part: del, cropId: f.crop }; };
  const flera = new Set(svar.falt.filter((x) => !x.id.endsWith("b1")).map((x) => x.id.replace(/b\d+$/, "")));
  const varna = (gardens) => svar.varningar.filter((x) => GARDSVARNINGAR.includes(x.kod) === gardens).map((x) => ({ code: x.kod, text: utanKronor(x) }));
  const pass = (x) => { const v = vem(x.id); return { ...v, fieldName: x.namn, key: `${v.fieldId}${flera.has(x.id.replace(/b\d+$/, "")) ? v.part : ""}:${svar.datum}`, date: svar.datum }; };
  return {
    ok: true, date: svar.datum, text: svar.text, uncertain: svar.osakert, details: svar.mer.map((x) => x.text),
    tonight: svar.rad.map((x) => ({ ...pass(x), mm: x.givaMm, volumeM3: x.m3, areaHa: x.hektar, nights: x.natter, readyDate: x.klart, volumePerNightM3: x.m3PerNatt })),
    ongoing: svar.pagar.map((x) => ({ ...vem(x.id), fieldName: x.namn, nightsLeft: x.natter, readyDate: x.klart })),
    stop: svar.stoppa.map((x) => ({ ...vem(x.id), fieldName: x.namn, reasons: x.skal.map((y) => y.text) })),
    blocked: svar.struket.map((x) => ({ ...vem(x.id), fieldName: x.namn, reasons: x.skal.map((y) => y.text) })),
    measure: svar.mat && { ...vem(svar.mat.id), fieldName: svar.mat.namn },
    warnings: varna(false), farmWarnings: [...antaget.filter((x) => x.kod === "raps").map((x) => ({ code: x.kod, text: x.text })), ...varna(true)], unknown: svar.okant.map((x) => x.text),
    fields: svar.falt.map((x) => ({ ...vem(x.id), fieldName: x.namn, deficitMm: x.underskottMm, limitMm: x.gransMm, growing: x.vaxer })), usablePondM3: svar.dammM3,
    ...resten, antaget: [...antaget, ...svar.antaganden.map((text) => ({ kod: "hjarnan", falt: null, text }))],
  };
}

/**
 * Hela kvällen i ett anrop. kvallsrad skickas in, så att filen är utan beroenden. sparat = det som kom ut förra gången, eller null.
 * Har gården, vädret, loggen eller en avläsning ändrats för dygn som redan är inräknade räknas allt om från den 1 april. Så blir det varje kväll när gårdagens väder först var preliminärt. Ger { visa, sparat, raknatOm }.
 * Går rådet inte att räkna är sparat det gamla.
 */
export function kvallIAppen({ kvallsrad, underlag, state, kvall, extra, sparat = null, installningar }) {
  const bro = appTillHjarnan({ state, kvall, extra });
  if (!bro.anrop) return { visa: hjarnanTillApp(null, bro), sparat, raknatOm: false };
  const samma = sparat && sparat.datum <= kvall && sparat.marke === inraknat(bro.anrop, sparat.datum);
  const fraga = (lage) => kvallsrad({ underlag, ...bro.anrop, lage, ...(installningar && { installningar }) });
  const omFran = sparat && { borjaOm: sparat.lage ?? null }; // från 1 april, men frågan om att mäta kommer inte oftare för det. null också när det sparade är trasigt, annars blir det fel varje kväll
  let svar = fraga(samma ? sparat.lage : omFran), raknatOm = !!sparat && !samma;
  if (samma && !svar.ok && ["lage_fel", "lage_andrad_gard"].includes(svar.fel.kod)) { svar = fraga(omFran); raknatOm = true; }
  return { visa: hjarnanTillApp(svar, bro), sparat: svar.ok ? { datum: kvall, marke: inraknat(bro.anrop, kvall), lage: svar.lage } : sparat, raknatOm };
}
