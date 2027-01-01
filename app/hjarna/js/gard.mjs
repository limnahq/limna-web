// Gårdens uppgifter i vanliga ord till tabellerna som forbered() i hjarna.mjs vill ha. Inga beroenden.
// Samma tabeller som miljo._fyll i Python (tests/test_hjarna_gard.py jämför dem).
// konstanter är hjarna/data/konstanter.json, som skapas ur Pythonkoden. Skriv inga grödvärden här.
//
// uppgifter = {
//   falt: [{ namn, groda: "potatis" (eller en annan ur konstanter.grodor), jordart: "sand", hektar: 10, startdatum: "2027-04-25", vardePerHektar: 105000 }],
//   maskin: { givaMm: 25, antal: 1, flodeM3h: 50, timmarPerNatt: 10, flyttTimmar: 1, kostnadPerHektar: 290, verkningsgrad: 0.85 },
//   damm: { volymM3: 20000 },
// }
// startdatum = sådd eller sättning, för höstsådd spannmål, höstraps och vall när de börjar växa på våren. Saknas startdatum eller
// verkningsgrad används modellens antagande, och det står i svarets antaganden.
//
// SALLAT, BLOMKÅL OCH BROCCOLI odlas i omgångar. Ett fält är EN omgång, och startdatum är när den planterades (1 april till 1 augusti). En andra omgång på samma fält
// samma år går inte att räkna.
// KONSERVÄRTER räknas på samma sätt: ett fält är en omgång, och startdatum är när den såddes (1 april till 4 juni).
// HAVRE och VÅRVETE räknas som vårkorn, HÖSTKORN, RÅG och RÅGVETE som höstvete och OLJELIN som vårraps, med eget värde och ibland egen sista vattningsdag (raknas_som och
// sista_dag i konstanter.json, ur miljo.ALIAS). Blocket har kvar grödans riktiga namn i groda, och det är det som gården ser. raknasSom är det hjärnan räknar med.
// SLÅTTERVALL har ett fält till: slatter: ["2027-06-02", …], alla dagar då vallen slås i år ([] = ingen slåtter). Saknas det räknas antagna dagar, och det står i svarets
// antaganden. Fältet får inget vatten från tre dagar före till två efter, och en vattning som tar flera nätter börjar inte om den inte hinner bli klar innan dess.
//
// Maskinens takt: flodeM3h (pumpens flöde vid maskinen) och timmarPerNatt, ELLER hektarPerNatt om gården bara vet det. Ur flödet räknas
// hektar per natt, högst ett drag, som med_takt i hjarna/miljo.py. flyttTimmar är den del av nattens timmar som går åt till att flytta maskinen och
// starta den (frivilligt). Då ger den inget vatten, som "flyttid" i resultat/matning_takt_grund.py. Säger gården hektar per
// natt är flytten redan med. Ett block tar så många nätter som det behöver (block.natter). Ett fält
// delas bara om det är större än hjärnans största block i träningen. Saknas både flöde och hektar räknas 50 m3/h, med en varning (flode).
//
// Ett fält får också ha sin egen jord (frivilligt). Den ersätter modellens värde för jordarten och grödan:
//   egenJord: { mmPerMeter: 130, rotdjupM: 0.45, kalla: "jordprov" | "karta" | "uppskattning", felProcent: 8 }
// mmPerMeter = växttillgängligt vatten, rotdjupM = största rotdjupet. Minst ett av dem ska finnas, och kalla alltid.
// Värden utanför spannen i research/jord_groda_spann.json stoppas.
// felProcent är provets fel (en spridning) i fältets vatten i rotzonen, och bara för jordprov. Är det mindre än det vanliga
// felet och båda värdena är egna räknar lage.mjs och sakerhet.mjs med det (block.jordFel). Annars är osäkerheten den vanliga.
//
// Saknas grödans värde, kostnaden eller dammens volym räknar hjärnan med konstanter.antaget och varnar, för där går det att ge ett råd ändå. Saknas gröda, jordart,
// hektar, giva eller antal maskiner blir det ett fel. Vad som är ovanligt eller omöjligt står i rimligt.mjs.
//
// Det gården inte vet om jorden kommer från ett av två val, gardTillHjarnan(uppgifter, konstanter, { jord }):
//   "modellen"  modellens värden för jordarten och grödan, och 12 procents fel i jorden
//   "mitten"    mitten av de belagda spannen för båda värdena, och ett fel per jordart (block.jordFel)
// Utan val gäller konstanter.jord_forval. Samma tal som hjarna/data/jord.py, där valen är beskrivna.

import { natterFor } from "./hjarna.mjs";
import { DAMM_HOGST_MM, dagText, gissatText, kollaRimligt, START_DYGN, talText, VARDE_GANGER } from "./rimligt.mjs";

const DYGN_MS = 86400000;
const MAX_SLATTER = 6;
const JORDKALLOR = ["jordprov", "karta", "uppskattning"];

const finns = (x) => x !== null && x !== undefined;

export function positivt(x, vad) {
  if (typeof x !== "number" || !Number.isFinite(x) || x <= 0) throw new Error(`${vad} saknas eller är inte ett tal över noll.`);
  return x;
}

function datumMs(datum, vad = "Datumet") {
  const ms = /^\d{4}-\d\d-\d\d$/.test(datum ?? "") ? Date.parse(`${datum}T00:00:00Z`) : NaN;
  // Date.parse gör 31 juni till 1 juli i vissa webbläsare, så datumet kontrolleras baklänges
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== datum) {
    throw new Error(`${vad} ska skrivas som ÅÅÅÅ-MM-DD, till exempel 2027-04-25.`);
  }
  return ms;
}

const forstaMs = (konstanter, ar) => Date.UTC(ar, konstanter.start[0] - 1, konstanter.start[1]);

/** Dagens nummer i modellen: 0 är 1 april samma år. */
export function dagsnummer(konstanter, datum, vad) {
  const ms = datumMs(datum, vad);
  return Math.round((ms - forstaMs(konstanter, Number(datum.slice(0, 4)))) / DYGN_MS);
}

/** Tvärtom: dag 0 år 2027 är "2027-04-01". */
export function datumFor(konstanter, ar, dag) {
  return new Date(forstaMs(konstanter, ar) + dag * DYGN_MS).toISOString().slice(0, 10);
}

/** lage.dag för rådet en viss kväll. Natten räknas till dygnet den slutar i, som i simulatorn: alltså morgondagen. */
export const dagForKvall = (konstanter, datum) => dagsnummer(konstanter, datum) + 1;

/** Maskinens takt till natterFor(): { hektarPerNatt } om gården har sagt det, annars { m3PerNatt, hektarPerDrag }. */
export function maskintakt(maskin, konstanter, antaganden = [], varningar = []) {
  const { hektarPerNatt, flodeM3h, timmarPerNatt, flyttTimmar } = maskin, v = konstanter.maskintakt;
  if (finns(hektarPerNatt) && finns(flodeM3h)) throw new Error("Ange maskinens flöde eller hektar per natt, inte båda.");
  if (finns(timmarPerNatt) && positivt(timmarPerNatt, "Timmar per natt") > 24) throw new Error("Timmar per natt ska vara högst 24.");
  if (finns(flyttTimmar) && (typeof flyttTimmar !== "number" || !(flyttTimmar >= 0) || flyttTimmar >= (timmarPerNatt ?? v.timmar_per_natt))) throw new Error("Tiden för att flytta maskinen ska vara minst 0 timmar och kortare än natten.");
  if (finns(hektarPerNatt) && flyttTimmar > 0) throw new Error("Hektar per natt räknar redan med flytten. Ange maskinens flöde och timmar i stället, eller låt flyttTimmar vara tomt.");
  const kolla = (namn, x, vad) => { const text = finns(x) ? kollaRimligt(namn, x, vad) : null; if (text) varningar.push({ kod: "gard", text }); };
  kolla("timmarPerNatt", timmarPerNatt, "Timmar per natt");
  if (finns(hektarPerNatt)) {
    kolla("hektarPerNatt", positivt(hektarPerNatt, "Hektar per natt"), "Det maskinen hinner per natt");
    return { hektarPerNatt };
  }
  const flode = finns(flodeM3h) ? positivt(flodeM3h, "Maskinens flöde i m³ per timme") : v.flode_m3h, timmar = timmarPerNatt ?? v.timmar_per_natt;
  kolla("flodeM3h", flodeM3h, "Maskinens flöde");
  if (!finns(flodeM3h)) varningar.push({ kod: "flode_saknas", text: `Vi vet inte hur mycket vatten maskinen ger per timme. Vi räknar med ${v.flode_m3h} m³, så det kan ta fler eller färre nätter än vi säger.` });
  else if (flode < v.flode_spann[0] || flode > v.flode_spann[1]) varningar.push({ kod: "gard", text: `Maskinens flöde är ${svenskt(flode)} m³ per timme, och det vanliga är ${v.flode_spann.join("-")}. Kontrollera värdet.` });
  if (!finns(timmarPerNatt)) antaganden.push(`Vi räknar med att maskinen går ${timmar} timmar per natt.`);
  if (!finns(flyttTimmar)) antaganden.push("Vi räknar inte med någon tid för att flytta maskinen.");
  return { m3PerNatt: flode * (timmar - (flyttTimmar ?? 0)), hektarPerDrag: v.hektar_per_drag };
}

/** Gårdens fält i block: högst så stora som i hjärnans träning, eller det maskinen hinner på en natt om det är mer. */
export const delaGarden = (falt, maskin, konstanter) => delaFalt(falt, Math.max(maskintakt(maskin, konstanter).hektarPerNatt ?? 0, konstanter.max_hektar_per_block));

/** Fält som är större än hektar delas i lika stora block. */
export function delaFalt(falt, storst) {
  positivt(storst, "Blockens storlek");
  return falt.map((f, i) => {
    const hektar = positivt(f.hektar, `Fält ${i + 1}: hektar`);
    kollaRimligt("hektar", hektar, `Fält ${i + 1}: storleken`); // innan fältet delas: 50 000 hektar blir annars tusentals block
    const n = Math.ceil(hektar / storst - 1e-9);
    return { id: `f${i + 1}`, block: Array.from({ length: n }, (_, j) => ({ id: `f${i + 1}b${j + 1}`, hektar: hektar / n })) };
  });
}

/** Grödans namn i modellen, eller ett fel som säger vilka som finns. */
export function hittaGroda(konstanter, namn, vad = "Fältet") {
  namn = typeof namn === "string" ? namn : "";
  const sokt = namn.trim().toLowerCase();
  const traff = Object.entries(konstanter.grodor).find(([n, g]) => n === sokt || [g.alias].flat().includes(sokt));
  if (!traff && sokt === "raps") throw new Error(`${vad}: är det höstraps eller vårraps? De vattnas olika.`);
  if (!traff && sokt === "vall") throw new Error(`${vad}: är det slåttervall eller betesvall? De vattnas olika.`);
  if (!traff) {
    const alla = Object.keys(konstanter.grodor), halva = Math.ceil(alla.length / 2); // två meningar, för en blir för lång att läsa
    throw new Error(`${vad}: grödan "${namn}" finns inte i modellen. Den kan ${alla.slice(0, halva).join(", ")}. Den kan också ${alla.slice(halva).join(", ")}.`);
  }
  return traff[0];
}

/** Grödans rad i konstanterna. Räknas den som en annan är det den andras rad, med grödans eget värde, sista vattningsdag och det som sägs om den. */
export function grodansRad(konstanter, namn) {
  const egen = konstanter.grodor[namn];
  if (!egen.raknas_som) return egen;
  const lanad = konstanter.grodor[egen.raknas_som], [a, b] = lanad.far_vattnas;
  return { ...lanad, ...egen, far_vattnas: [a, egen.sista_dag ?? b] };
}

export function hittaJordart(konstanter, namn, vad = "Fältet") {
  namn = typeof namn === "string" ? namn : "";
  const sokt = namn.trim().toLowerCase();
  if (!Object.hasOwn(konstanter.jordar, sokt)) {
    throw new Error(`${vad}: jordarten "${namn}" finns inte i modellen. Den kan ${Object.keys(konstanter.jordar).join(", ")}.`);
  }
  return sokt;
}

const svenskt = (x) => String(Math.round(x * 1000) / 1000).replace(".", ",");

function iSpannet(x, [lagst, hogst], vad, enhet, vilken) {
  if (typeof x !== "number" || !Number.isFinite(x)) throw new Error(`${vad} är inte ett tal.`);
  if (x < lagst || x > hogst) {
    throw new Error(`${vad} är ${svenskt(x)} ${enhet}, men ska vara ${svenskt(lagst)}-${svenskt(hogst)} för ${vilken}. Kontrollera värdet och enheten.`);
  }
  return x;
}

/** Fältets egen jord, kontrollerad. Ger { mmPerM, rotdjup(d), jordFel }, där jordFel är null när osäkerheten är den vanliga. */
function faltetsJord(egen, konstanter, groda, jordart, mitten, vad, antaganden, varningar) {
  const g = grodansRad(konstanter, groda), djupast = Math.max(...g.rotdjup);
  // Det som gäller när gården inte vet bättre
  const mm = (mitten ? konstanter.jordar_mitt : konstanter.jordar)[jordart], vanligtDjup = mitten ? g.rotdjup_mitt[jordart] : djupast;
  const vanligtFel = mitten ? konstanter.jordfel_per_jord[jordart] : null;
  // Rötterna växer som i modellen, men till djupet. Är djupet detsamma hela säsongen (höstvete) gäller det från start
  const forst = g.rotdjup[0], vaxer = djupast - forst;
  const rotdjup = (djup) => (d) => (djup === djupast ? g.rotdjup[d] : vaxer > 0 ? forst + ((g.rotdjup[d] - forst) / vaxer) * (djup - forst) : djup);
  if (!finns(egen)) return { mmPerM: mm, rotdjup: rotdjup(vanligtDjup), jordFel: vanligtFel };
  if (typeof egen !== "object" || Array.isArray(egen)) throw new Error(`${vad}: egenJord har fel form.`);
  for (const k of Object.keys(egen)) {
    if (!["mmPerMeter", "rotdjupM", "kalla", "felProcent"].includes(k)) throw new Error(`${vad}: egenJord har ett okänt namn, ${k}.`);
  }
  const { mmPerMeter, rotdjupM, kalla, felProcent } = egen;
  if (!finns(mmPerMeter) && !finns(rotdjupM)) throw new Error(`${vad}: egenJord behöver mmPerMeter eller rotdjupM.`);
  if (!JORDKALLOR.includes(kalla)) throw new Error(`${vad}: egenJord behöver kalla, som ska vara ${JORDKALLOR.join(", ")}.`);
  const mmPerM = finns(mmPerMeter) ? iSpannet(mmPerMeter, konstanter.jordar_spann[jordart], `${vad}: vattenhållningen`, "mm per meter", jordart) : mm;
  const djup = finns(rotdjupM) ? iSpannet(rotdjupM, g.rotdjup_spann, `${vad}: rotdjupet`, "m", groda) : vanligtDjup;
  if (finns(felProcent)) {
    if (kalla !== "jordprov") throw new Error(`${vad}: felProcent gäller bara jordprov.`);
    iSpannet(felProcent, [1, 100], `${vad}: provets fel`, "procent", "ett jordprov");
  }

  if (!finns(mmPerMeter)) antaganden.push(`${vad}: vattenhållningen saknas, vi räknar med ${svenskt(mm)} mm per meter för ${jordart}.`);
  if (!finns(rotdjupM)) antaganden.push(`${vad}: rotdjupet saknas, vi räknar med ${svenskt(vanligtDjup)} m för ${groda}.`);
  const provet = finns(mmPerMeter) && finns(rotdjupM) && finns(felProcent) && felProcent / 100 < (vanligtFel ?? konstanter.jordfel);
  if (!provet) antaganden.push(`${vad}: vi räknar med samma osäkerhet i jorden som utan egna värden.`);
  const jordens = konstanter.rotdjup_spann_per_jord[jordart];
  if (finns(rotdjupM) && jordens && rotdjupM > jordens[1]) {
    varningar.push(`${vad}: rotdjupet ${svenskt(rotdjupM)} m är större än ${svenskt(jordens[1])} m, som är det mesta i källorna för ${jordart}.`);
  }
  const tranade = konstanter.jordar_i_traning.map((j) => konstanter.jordar[j] * djupast), vatten = mmPerM * djup, marginal = konstanter.jord_i_traning;
  if (vatten < Math.min(...tranade) * (1 - marginal) || vatten > Math.max(...tranade) * (1 + marginal)) {
    varningar.push(`${vad}: hjärnan är inte tränad på ${groda} med ${Math.round(vatten)} mm vatten i rotzonen.`);
  }
  return { mmPerM, jordFel: provet ? felProcent / 100 : vanligtFel, rotdjup: rotdjup(djup) };
}

/** far utan dagarna kring slåttern. Tar blocket flera nätter får det inte heller börja så sent att det fortfarande vattnas då. */
const utanSlatter = (far, dagar, { fore, efter }, natter) => far.map((x, t) => x && !dagar.some((d) => t + natter - 1 >= d - fore && t <= d + efter));

/** Dagarna då vallen slås, som nummer i modellen. */
function slatterdagar(f, g, start, konstanter, vad, antaganden) {
  if (!g.slatter) {
    if (finns(f.slatter)) throw new Error(`${vad}: bara slåttervall har datum för slåtter.`);
    return [];
  }
  if (finns(f.slatter)) {
    if (!Array.isArray(f.slatter) || f.slatter.length > MAX_SLATTER) throw new Error(`${vad}: slåttern ska vara en lista med högst ${MAX_SLATTER} datum.`);
    return f.slatter.map((d) => dagsnummer(konstanter, d, `${vad}: slåttern`));
  }
  const dagar = g.slatter.dagar.map((d) => start + d), nar = dagar.map((d) => dagText(datumFor(konstanter, 2001, d)));
  antaganden.push(`${vad}: vi vet inte när vallen slås. Vi räknar med ${nar.slice(0, -1).join(", ")} och ${nar.at(-1)}, och ger inget vatten från ${g.slatter.fore} dagar före till ${g.slatter.efter} dagar efter.`);
  return dagar;
}

/** Ger { gard, damm, dammOkand, antaganden, varningar }. dammOkand = volymen är ett antagande. En varning är en text, eller { kod, text } när den inte har koden gard. gard går till forbered(), damm (m3) till lage.damm den första kvällen. */
export function gardTillHjarnan(uppgifter, konstanter, { jord = konstanter.jord_forval } = {}) {
  const { falt, maskin, damm } = uppgifter, T = konstanter.dagar;
  if (jord !== "modellen" && jord !== "mitten") throw new Error(`Valet jord ska vara modellen eller mitten, inte ${jord}.`);
  if (!Array.isArray(falt) || !falt.length) throw new Error("Gården har inga fält.");
  if (!maskin) throw new Error("Maskinens uppgifter saknas.");
  const giva = positivt(maskin.givaMm, "Maskinens giva i mm");
  if (!Number.isInteger(maskin.antal) || maskin.antal < 1) throw new Error("Antal maskiner ska vara ett heltal, minst 1.");
  const antaganden = [], varningar = [], { antaget } = konstanter;
  const kolla = (...a) => { const text = kollaRimligt(...a); if (text) varningar.push({ kod: "gard", text }); };
  const minstNoll = (x, vad) => { if (typeof x !== "number" || !(x >= 0) || !Number.isFinite(x)) throw new Error(`${vad} ska vara ett tal, minst 0, eller tomt om det inte är känt.`); };
  kolla("givaMm", giva, "Maskinens giva");
  kolla("antal", maskin.antal, "Antalet maskiner");
  let { kostnadPerHektar } = maskin;
  if (finns(kostnadPerHektar)) {
    minstNoll(kostnadPerHektar, "Kostnaden per hektar");
    kolla("kostnadPerHektar", kostnadPerHektar, "Kostnaden för att vattna");
  } else {
    kostnadPerHektar = antaget.kostnad_kr_per_ha;
    varningar.push({ kod: "pris_saknas", text: `Vi vet inte vad det kostar att vattna. Vi räknar med ${talText(kostnadPerHektar)} kronor per hektar och gång.` });
  }
  let verkningsgrad = maskin.verkningsgrad;
  if (!finns(verkningsgrad)) {
    verkningsgrad = konstanter.verkningsgrad_antagen;
    antaganden.push(`Vi räknar med att ${Math.round(verkningsgrad * 100)} procent av vattnet når marken.`);
  }
  if (positivt(verkningsgrad, "Verkningsgraden") > 1) throw new Error("Verkningsgraden ska vara högst 1.");
  kolla("verkningsgrad", verkningsgrad, "Verkningsgraden");

  const takt = maskintakt(maskin, konstanter, antaganden, varningar), delar = delaGarden(falt, maskin, konstanter);
  const ar = new Set(falt.flatMap((f) => [...(finns(f.startdatum) ? [f.startdatum] : []), ...(Array.isArray(f.slatter) ? f.slatter : [])]).map((d) => String(d).slice(0, 4)));
  if (ar.size > 1) throw new Error("Fältens datum ligger i olika år.");
  const areal = falt.reduce((a, f) => a + f.hektar, 0), dammOkand = !finns(damm?.volymM3); // delaGarden har kontrollerat att hektaren är tal
  let volym = damm?.volymM3;
  if (dammOkand) {
    volym = Math.round(antaget.damm_mm * 10 * areal);
    varningar.push({ kod: "damm_okand", text: `Vi vet inte hur mycket vatten som finns i dammen. Vi räknar med ${talText(volym)} m³ den 1 april. Läs av dammen och skriv in det.` });
  } else {
    minstNoll(volym, "Dammens volym");
    const minst = Math.min(...delar.flatMap((x) => x.block.map((b) => b.hektar))) * giva * 10;
    kolla("volymM3", volym, "Dammens volym", [minst, Math.max(DAMM_HOGST_MM * 10 * areal, minst)]);
  }
  const namnen = new Set(), gissade = new Set();
  const block = falt.flatMap((f, i) => {
    if (finns(f.namn) && typeof f.namn !== "string") throw new Error(`Fält ${i + 1}: namnet ska vara text.`);
    const vad = f.namn || `Fält ${i + 1}`;
    if (namnen.has(vad)) varningar.push({ kod: "gard", text: `Två fält heter ${vad}. Ge dem olika namn, så att rådet inte blandas ihop.` });
    namnen.add(vad);
    kolla("hektar", f.hektar, `${vad}: storleken`);
    const groda = hittaGroda(konstanter, f.groda, vad), jordart = hittaJordart(konstanter, f.jordart, vad);
    const g = grodansRad(konstanter, groda);
    if (g.gissat && !gissade.has(groda)) varningar.push({ kod: "gard", text: gissatText(groda, g.gissat, g.raknas_som) });
    if (g.galler_inte && !gissade.has(groda)) varningar.push({ kod: "gard", text: g.galler_inte });
    gissade.add(groda);
    const { mmPerM, rotdjup, jordFel } = faltetsJord(f.egenJord, konstanter, groda, jordart, jord === "mitten", vad, antaganden, varningar);
    let varde = f.vardePerHektar;
    if (finns(varde)) {
      kolla("vardePerHektar", positivt(varde, `${vad}: värde per hektar`), `${vad}: grödans värde`, [g.varde_spann[0] / VARDE_GANGER, g.varde_spann[2] * VARDE_GANGER]);
    } else {
      varde = g.varde_spann[1];
      varningar.push({ kod: "pris_saknas", text: `${vad}: vi vet inte vad grödan är värd. Vi räknar med ${talText(varde)} kronor per hektar för ${groda}, men det kan vara från ${talText(g.varde_spann[0])} till ${talText(g.varde_spann[2])}.` });
    }
    let start = g.start_dag;
    if (finns(f.startdatum)) start = dagsnummer(konstanter, f.startdatum, `${vad}: startdatum`);
    else antaganden.push(`${vad}: startdatum saknas, vi räknar med ${datumFor(konstanter, 2001, start).slice(5)}.`);
    if (g.omgang && !finns(f.startdatum)) varningar.push({ kod: "gard", text: `${vad}: skriv in vilken dag det ${g.sas ? "såddes" : "planterades"}. ${groda[0].toUpperCase()}${groda.slice(1)} odlas i omgångar, och varje fält räknas som en omgång.` });
    if (g.omgang ? start < g.omgang[0] || start > g.omgang[1] : Math.abs(start - g.start_dag) > START_DYGN) {
      varningar.push({ kod: "gard", text: `${vad}: startdatum ${f.startdatum} är ovanligt för ${groda}. Kontrollera datumet.` });
    }
    if (!konstanter.jordar_i_traning.includes(jordart)) varningar.push(`${vad}: hjärnan är inte tränad på ${jordart}.`);

    const kc = new Array(T).fill(0), taw = new Array(T).fill(1), far = new Array(T).fill(false);
    const [a, b] = g.far_vattnas;
    for (let t = Math.max(start, 0); t < Math.min(start + g.kc.length, T); t++) {
      const d = t - start;
      kc[t] = g.kc[d];
      taw[t] = mmPerM * rotdjup(d);
      far[t] = a <= d && d <= b;
    }
    if (start < -31 || !far.includes(true)) {
      throw new Error(`${vad}: startdatum ${f.startdatum} stämmer inte med säsongen från 1 april. För höstsådd gröda anges när den börjar växa på våren.`);
    }
    const slatter = slatterdagar(f, g, start, konstanter, vad, antaganden);
    return delar[i].block.map(({ id, hektar }, j) => ({ id, hektar, j, natter: natterFor({ takt, giva }, hektar) })).map(({ id, hektar, j, natter }) => ({
      id, namn: delar[i].block.length > 1 ? `${vad} (${j + 1} av ${delar[i].block.length})` : vad,
      ha: hektar, natter, kr: hektar * varde * g.ky, krGiva: hektar * kostnadPerHektar, p: g.p, kc, taw, far: slatter.length ? utanSlatter(far, slatter, g.slatter, natter) : far, ...(jordFel !== null && { jordFel }),
      groda, ...(g.raknas_som && { raknasSom: g.raknas_som }), jordart, start, egenJord: f.egenJord ?? null, // läses bara av framat.mjs
      ...(g.stadier && { stadier: g.stadier }), ...(g.styrs_av && { styrsAv: g.styrs_av }),
    }));
  });
  if (block.length > konstanter.max_block_i_traning) {
    varningar.push(`Gården har ${block.length} block. Hjärnan är tränad på högst ${konstanter.max_block_i_traning}.`);
  }
  return { gard: { giva, verkningsgrad, maskiner: maskin.antal, takt, block }, damm: volym, dammOkand, antaganden, varningar };
}
