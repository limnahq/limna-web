// Varför blev det kvällens råd? Data och en färdig text på enkel svenska. Inga beroenden.
//
// Varje orsak är prövad: talet byts mot ett neutralt värde och rådet räknas om. Bara om rådet då blir ett annat får talet
// kallas orsak. Räcker inget tal ensamt prövas de två och två, och räcker inte det heller säger texten det. Prövningen
// visar varför hjärnan valde som den gjorde, inte att valet är rätt på en riktig gård.
//
//   forklara(h, lage, granser, { fel })   h, lage som till rad(), granser som till radMedGranser() eller null, fel som till sakerhet()
// ger {
//   val:      blockens nummer i turordning
//   text:     en eller två meningar. Osäkerheten står alltid här när den finns
//   mer:      [{ kod, nummer, text }] det som inte fick plats i text, en mening var
//   osakert, mat:  från sakerhet(). mat är blocket som bör mätas först, eller null
//   orsaker:  [{ roll, kod, nummer, mot, tal, motTal, enhet, prov, provad }], se nedan
//   okant:    gränser vi inte känner till, från granska(). null = gränserna är inte prövade alls
// }
// roll: "valt" (därför vattnas nummer i stället för mot), "ingen" (därför vattnas inget), "struket" (gränsen som stoppar),
//       "vantar" (vill ha vatten men får vänta), "regn" (avdraget för väntat regn), "saknas" (underskottet är okänt)
// provad: "ensam" = rådet ändras när bara det talet byts. "ihop" = rådet ändras när just de två talen byts samtidigt.
//         null = rådet ändras inte. Då står det aldrig som orsak i texten.
// prov:   vad som byttes, till medAndring(). Så kan vem som helst pröva orsaken igen.
// Talen är till för den som vill se efter. pengar är med flit en kvot ("gånger"), aldrig kronor: simulatorn överdriver
// nyttan av vatten. Den räknas på värdet per hektar gånger grödans känslighet för torka, så texten säger "pengar på spel".
import { bundet, lediga, pagaende, rad } from "./hjarna.mjs";
import { granska, radMedGranser } from "./granser.mjs";
import { osakertText, sakerhet } from "./sakerhet.mjs";

const TORRT = 1.5; // gånger gränsen där grödan börjar ta skada: så torrt att bristen på torka inte längre kan vara skälet
// När ett fälts tal byts mot ett annat fälts kan de bli exakt lika, och då avgör ordningen i listan, som inget skäl är. Därför
// räknas det valda fältet också som en promille mindre torrt. Räcker den knuffen ensam är fälten i praktiken lika.
const KNUFF = 0.999;
const mm = (x) => `${Math.round(x)}\u00a0mm`;
const summa = (a) => a.reduce((x, y) => x + y, 0);
const lista = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} och ${a.at(-1)}`);
const kort = (b) => b.namn.replace(/ \(\d+ av \d+\)$/, ""); // fältets namn utan delens nummer
const litet = (x) => x[0].toLowerCase() + x.slice(1);
/** Skälet från granska() utan punkt och med liten bokstav, även när det är flera meningar. */
const enMening = (x) => litet(x.replace(/\.$/, "").replace(". ", ": ").replaceAll(". ", ", "));
const falt = (b, i) => (b.id ? b.id.replace(/b\d+$/, "") : i);

/** Rådet, i samma form med och utan gränser. */
function kvall(h, lage, granser) {
  if (granser) return radMedGranser(h, lage, granser);
  const r = rad(h, lage), fritt = { dygn: "2001-04-01", forbud: false, uttag_max_dygn_m3: "ingen", uttag_max_ar_m3: "ingen", uttag_max_5ar_m3: "ingen",
    uttag_period: "hela_aret", damm_min_m3: 0, vattendrag: "inget", matpunkt: "ingen", tillstand: "tillstand", maskiner: Array.from({ length: h.gard.maskiner }, () => ({ status: "ledig" })), block: h.block.map(() => ({ skord: "ingen" })) };
  return { ...granska(r.block, lage.damm, h.gard.maskiner, fritt), ...r, okant: null };
}

const UTAN = {
  forbud: { forbud: false }, uttag_dygn: { uttag_max_dygn_m3: "ingen" }, uttag_ar: { uttag_max_ar_m3: "ingen" },
  uttag_5ar: { uttag_max_5ar_m3: "ingen" }, period: { uttag_period: "hela_aret" }, damm_min: { damm_min_m3: 0 },
  flode_min: { vattendrag: "inget" }, niva_min: { matpunkt: "ingen" },
  tillstand: { tillstand: "tillstand" }, anmalan_dygn: { tillstand: "tillstand" }, anmalan_ar: { tillstand: "tillstand" },
};

/** [h, lage, granser] med ändringarna gjorda. prov = [{ vad, nummer, till }]. Ändrar inget i det som skickas in. */
export function medAndring(h, lage, granser, prov) {
  const t = lage.dag;
  for (const { vad, nummer: i, till } of prov) {
    const nytt = (x) => { h = { ...h, block: h.block.map((b, j) => (j === i ? { ...b, ...x(b) } : b)) }; };
    if (vad === "underskott") lage = { ...lage, underskott: lage.underskott.map((D, j) => (j === i ? till : D)) };
    else if (vad === "knuff") lage = { ...lage, underskott: lage.underskott.map((D, j) => (j === i && Number.isFinite(D) ? D * till : D)) };
    else if (vad === "damm") lage = { ...lage, damm: till };
    else if (vad === "vantatRegn3") lage = { ...lage, vantatRegn3: till };
    else if (vad === "krHa") nytt((b) => ({ krHa: till, kr: till * b.ha }));
    else if (vad === "taw" || vad === "kc" || vad === "kanslighet") nytt(() => ({ [vad]: { [t]: till } }));
    else if (vad === "styr") h = { ...h, styr: h.styr.map((x, j) => (j === i ? till : x)) };
    else if (vad === "resten") nytt(() => ({ rest: { [t]: till[0] }, kvar: { [t]: till[1] } }));
    else if (vad === "maskiner") {
      h = { ...h, gard: { ...h.gard, maskiner: till } };
      if (granser?.maskiner) {
        const nya = Array.from({ length: Math.max(till - granser.maskiner.length, 0) }, () => ({ status: "ledig" }));
        granser = { ...granser, maskiner: [...granser.maskiner, ...nya] };
      }
    } else if (vad === "utan grans") {
      if (till === "maskin") granser = { ...granser, maskiner: granser.maskiner.map((m) => ({ ...m, status: "ledig" })) };
      else if (till === "karens") granser = { ...granser, block: granser.block.map((b, j) => (j === i ? { skord: "ingen" } : b)) };
      else granser = { ...granser, ...UTAN[till] };
    } else throw new Error(`Okänd ändring: ${vad}.`);
  }
  return [h, lage, granser];
}

/** Det som skiljer det valda blocket f från w och talar för f. Varje tal byts mot w:s. */
function skillnader(h, lage, svar, f, w, vatten) {
  const t = lage.dag, a = h.block[f], b = h.block[w], rawA = a.p * a.taw[t], rawB = b.p * b.taw[t];
  const kA = svar.block[f].kvot, kB = svar.block[w].kvot, ut = [], avdrag = svar.regnavdrag, D = (raw, k) => k * raw + avdrag;
  const ny = (kod, tal, motTal, enhet, text, prov) => ut.push({ kod, tal, motTal, enhet, text, prov });
  const N = kort(a), del = h.block.flatMap((b, i) => (falt(b, i) === falt(a, f) ? [i] : [])); // hela fältet, annars tar bara dess andra del över
  const byt = (vad, till) => del.flatMap((nummer) => [{ vad, nummer, till }, { vad: "knuff", nummer, till: KNUFF }]);
  if (kA > kB + 0.02) ny("torrare", kA, kB, "gånger gränsen", `det är torrare på ${N} sett till vad grödan tål`, byt("underskott", D(rawA, kB)));
  if (a.krHa > b.krHa * 1.05) ny("pengar", a.krHa / b.krHa, 1, "gånger", `det står mer pengar på spel per hektar på ${N}`, byt("krHa", b.krHa));
  if (a.kanslighet && a.kanslighet[t] > b.kanslighet[t] + 0.05) {
    ny("kanslig", Math.exp(a.kanslighet[t]), Math.exp(b.kanslighet[t]), "gånger säsongens medel", `grödan på ${N} är känsligare för torka just nu`,
      byt("kanslighet", b.kanslighet[t]));
  }
  if (rawA < rawB * 0.95) {
    ny("litet_forrad", rawA, rawB, "mm", `grödan på ${N} har mindre vatten i marken att leva på`, [...byt("taw", rawB / a.p), ...del.map((i) => ({ vad: "underskott", nummer: i, till: D(rawB, svar.block[i].kvot) * KNUFF }))]);
  }
  if (a.kc[t] > b.kc[t] * 1.05) ny("dricker_mer", a.kc[t], b.kc[t], "gånger vädrets avdunstning", `grödan på ${N} dricker mer just nu`, byt("kc", b.kc[t]));
  if (Math.abs(a.rest[t] - b.rest[t]) > 10) {
    const mer = a.rest[t] > b.rest[t];
    ny(mer ? "mer_kvar" : "mindre_kvar", a.rest[t], b.rest[t], "mm", `grödan på ${N} har ${mer ? "mer" : "mindre"} av årets vattenbehov kvar`,
      byt("resten", [b.rest[t], b.kvar[t]]));
  }
  if (h.styr?.[f] > 0) ny("planen", kA, h.styr[f], "gånger gränsen", `det är så torrt på ${N} att grödan tar skada`, del.map((nummer) => ({ vad: "styr", nummer, till: 99 })));
  if (vatten) ny("vattnet_racker_inte", vatten.finns, vatten.behovs, "m3", "vattnet räcker inte till alla fält resten av säsongen", vatten.prov);
  return ut;
}

/** Varför w, det torraste fältet, inte får vatten fast inget annat heller får det. */
function hinder(h, lage, svar, w, vatten, kanda) {
  const t = lage.dag, b = h.block[w], raw = b.p * b.taw[t], D = lage.underskott[w], kvot = D / raw, ut = [];
  const ny = (kod, tal, motTal, enhet, text, prov) => ut.push({ kod, tal, motTal, enhet, text, prov });
  const torka = (i, till) => ({ vad: "underskott", nummer: i, till: till * h.block[i].p * h.block[i].taw[t] + svar.regnavdrag });
  if (svar.regnavdrag) ny("vantat_regn", lage.vantatRegn3, 0, "mm", `det väntas ungefär ${mm(lage.vantatRegn3)} regn på tre dygn`, [{ vad: "vantatRegn3", nummer: null, till: null }]);
  if (kvot <= 1) ny("inte_torrt_nog", D, raw, "mm", `inget fält är torrt nog än (närmast är ${kort(b)})`, kanda.map((i) => torka(i, TORRT)));
  // Betor följer den fasta planen, som är vald ur tidigare års väder. 99 betyder aldrig
  if (kvot > 1 && h.styr?.[w] >= kvot) ny("planen", kvot, h.styr[w], "gånger gränsen", h.styr[w] < 99 ? `${b.groda} lönar sig troligen att vattna först när det är ännu torrare` : `det lönar sig troligen inte att vattna ${b.groda} här i år`, [{ vad: "styr", nummer: w, till: kvot / 2 }]);
  if (vatten) {
    const ett = Math.min(...kanda.map((i) => h.block[i].m3)); // det minsta som går åt till ett fält
    if (vatten.finns < ett) ny("vattnet_slut", vatten.finns, ett, "m3", "vattnet som finns kvar att använda räcker inte till ett enda fält", vatten.prov);
    else ny("sparar_vatten", vatten.finns, vatten.behovs, "m3", "vattnet räcker inte till alla fält resten av säsongen, så hjärnan sparar det", vatten.prov);
  }
  const dyrast = Math.max(...h.block.map((c) => c.krHa));
  if (dyrast > b.krHa * 1.05) ny("mindre_pengar", b.krHa / dyrast, 1, "gånger", "det står mindre pengar på spel per hektar där än på gårdens mest värda fält", [{ vad: "krHa", nummer: w, till: dyrast }]);
  if (b.kanslighet && b.kanslighet[t] < -0.05) ny("talig", Math.exp(b.kanslighet[t]), 1, "gånger säsongens medel", "grödan där är mindre känslig för torka just nu", [{ vad: "kanslighet", nummer: w, till: 0 }]);
  if (kvot > 1) ny("vantar_pa_torrare", D, raw, "mm", "hjärnan väntar tills det är ännu torrare", [torka(w, kvot + 0.5)]);
  return ut;
}

/** Prövar kandidaterna en och en, och två och två om ingen räcker. Ger [alla med provad ifyllt, de som är orsaken]. */
function prova(kandidater, andras) {
  const alla = kandidater.map((k) => ({ ...k, provad: andras(k.prov) ? "ensam" : null }));
  const ensamma = alla.filter((k) => k.provad);
  if (ensamma.length) return [alla, ensamma];
  for (let j = 1; j < alla.length; j++) {
    for (let i = 0; i < j; i++) {
      const a = alla[i], b = alla[j];
      // Två ändringar av samma tal kan inte göras samtidigt
      if (a.prov.some((x) => x.vad !== "knuff" && b.prov.some((y) => x.vad === y.vad && x.nummer === y.nummer))) continue;
      if (andras([...a.prov, ...b.prov])) {
        a.provad = b.provad = "ihop";
        return [alla, [a, b]];
      }
    }
  }
  return [alla, []];
}

/** Osäkerheten, utan fältet som ska mätas när gården inte får frågan i kväll. farFraga(blockets nummer) ger sant eller falskt. */
export const utanFraga = (saker, farFraga) => (saker && saker.mat !== null && farFraga && !farFraga(saker.mat) ? { ...saker, mat: null } : saker);

/** saker = { osakert, mat } när osäkerheten redan är räknad på ett annat sätt (framat.mjs), annars räknas den med sakerhet(). farFraga som i utanFraga(). */
export function forklara(h, lage, granser = null, { fel = null, saker = null, farFraga = null } = {}) {
  const t = lage.dag, { block } = h, svar = kvall(h, lage, granser), val = svar.val.map((v) => v.nummer);
  const om = (prov) => kvall(...medAndring(h, lage, granser, prov));
  const nummer = (s) => s.val.map((v) => v.nummer), lika = (a, b) => a.join() === b.join();
  const s = utanFraga(saker ?? sakerhet(h, lage, granser, fel), farFraga), orsaker = [], mer = [], N = (i) => kort(block[i]);
  /** Fältets namn när alla dess delar är med, annars delens. */
  const namnen = (a) => lista([...new Set(a.map((i) => (block.every((b, j) => falt(b, j) !== falt(block[i], i) || a.includes(j)) ? N(i) : block[i].namn)))]);
  const spara = (roll, i, mot, alla) => orsaker.push(...alla.map(({ text, ...o }) => ({ roll, nummer: i, mot, ...o })));
  const klart = (text, extra) => {
    // Högst en mening till får plats. Osäkerheten går först, sedan det som saknas, det som är struket och regnet
    const ordning = ["osakert", "saknas", "struket", "regn", "siffror", "valt", "vantar"];
    const rader = [...extra, ...mer].sort((a, b) => ordning.indexOf(a.kod) - ordning.indexOf(b.kod));
    return { val, text: [text, ...rader.slice(0, 1).map((r) => r.text)].join(" "), mer: rader.slice(1), osakert: s.osakert, mat: s.mat, orsaker, okant: svar.okant };
  };

  if (!block.some((b) => b.far[t])) {
    const senare = block.some((b) => b.far.findIndex(Boolean) > t);
    orsaker.push({ roll: "ingen", kod: senare ? "for_tidigt" : "for_sent", nummer: null, mot: null, tal: t, motTal: null, enhet: "dag", prov: [], provad: null });
    return klart(senare ? "Vattna inte i natt: inget fält ska vattnas än." : "Vattna inte i natt: det är för sent på säsongen för alla fält.", []);
  }

  if (s.osakert) mer.push({ kod: "osakert", nummer: s.mat, text: osakertText(s.mat === null ? null : N(s.mat)) });

  const okanda = block.flatMap((b, i) => (b.far[t] && !pagaende(lage, i) && !Number.isFinite(lage.underskott[i]) ? [i] : []));
  for (const i of okanda) {
    const prov = [{ vad: "underskott", nummer: i, till: TORRT * block[i].p * block[i].taw[t] + svar.regnavdrag }];
    orsaker.push({ roll: "saknas", kod: "underskott_saknas", nummer: i, mot: null, tal: null, motTal: null, enhet: "mm", prov, provad: lika(nummer(om(prov)), val) ? null : "ensam" });
  }
  if (okanda.length) mer.push({ kod: "saknas", nummer: okanda[0], text: `Vi vet inte hur torrt det är på ${namnen(okanda)}, så rådet gäller bara de andra fälten.` });

  // Så mycket vatten att det räcker till allt som fälten väntas behöva, och lite till. Då är vatten inte längre knappt
  const behov = summa(block.map((b, i) => (b.far[t] ? Math.max(b.rest[t] + (lage.underskott[i] || 0), 0) * 10 * b.ha : 0))) / h.gard.verkningsgrad;
  const damm = 1.5 * behov + (granser?.damm_min_m3 ?? 0), finns = svar.anvandbart ?? Math.max(lage.damm - bundet(h, lage), 0);
  const vatten = finns >= 1.5 * behov ? null : { finns, behovs: behov, prov: [{ vad: "damm", nummer: null, till: Math.max(damm, lage.damm) },
    ...(granser ? ["uttag_ar", "uttag_5ar", "anmalan_ar"].map((till) => ({ vad: "utan grans", nummer: null, till })) : [])] };

  const struken = [];
  for (const b of svar.struket) {
    const provFor = (grans) => (grans === "damm" ? { vad: "damm", nummer: null, till: Math.max(lage.damm + summa(block.map((c) => c.m3)), damm) } : { vad: "utan grans", nummer: b.nummer, till: grans });
    const [alla, traff] = prova(b.skal.map((x) => ({ kod: x.grans, tal: null, motTal: null, enhet: null, text: x.text, prov: [provFor(x.grans)] })),
      (prov) => nummer(om(prov)).includes(b.nummer));
    spara("struket", b.nummer, null, alla);
    struken.push({ nummer: b.nummer, traff, skal: lista((traff.length ? traff : alla.slice(0, 1)).map((x) => enMening(x.text))) });
  }
  // Först ett fält som hade fått vatten i natt om inte gränsen funnits. Fält med samma skäl nämns ihop
  struken.sort((a, b) => (b.traff.length > 0) - (a.traff.length > 0));
  const viktig = struken[0], koder = (x) => x.traff.map((y) => y.kod).join(), klar = new Set();
  for (const x of struken) {
    if (klar.has(x.nummer)) continue;
    const samma = struken.filter((y) => falt(block[y.nummer], y.nummer) === falt(block[x.nummer], x.nummer) || (x.traff.length && koder(x) === koder(y)));
    samma.forEach((y) => klar.add(y.nummer));
    const fler = [...new Set(samma.map((y) => N(y.nummer)))].filter((n) => n !== N(x.nummer));
    if (x !== viktig || val.length) {
      const vem = val.some((i) => falt(block[i], i) === falt(block[x.nummer], x.nummer)) ? block[x.nummer].namn : N(x.nummer);
      mer.push({ kod: "struket", nummer: x.nummer, text: `${vem} vill ha vatten men kan inte få det: ${x.skal}.` });
    }
    if (fler.length) mer.push({ kod: "struket", nummer: x.nummer, text: `Av samma skäl som ${N(x.nummer)} får ${lista(fler)} inget vatten.` });
  }

  if (svar.regnavdrag) {
    const prov = [{ vad: "vantatRegn3", nummer: null, till: null }], utan = nummer(om(prov)), andrar = !lika(utan, val);
    orsaker.push({ roll: "regn", kod: "vantat_regn", nummer: null, mot: null, tal: lage.vantatRegn3, motTal: 0, enhet: "mm", prov, provad: andrar ? "ensam" : null });
    if (andrar && val.length) {
      const nya = utan.filter((i) => !val.includes(i));
      mer.push({ kod: "regn", nummer: null, text: `Det väntas ungefär ${mm(lage.vantatRegn3)} regn på tre dygn, och utan det hade rådet varit ${nya.length ? `att vattna ${namnen(utan)}` : "ett annat"}.` });
    }
  }

  const siffror = (i) => ({ kod: "siffror", nummer: i, text: `På ${val.length ? namnen(val.filter((j) => falt(block[j], j) === falt(block[i], i))) : N(i)} saknas ungefär ${mm(lage.underskott[i])} vatten i marken, och grödan börjar ta skada vid ungefär ${mm(block[i].p * block[i].taw[t])}.` });
  const kanda = block.flatMap((b, i) => (b.far[t] && !pagaende(lage, i) && !okanda.includes(i) ? [i] : []));
  const torrast = (a) => a.reduce((x, i) => (x === null || svar.block[i].kvot > svar.block[x].kvot ? i : x), null);

  if (!val.length) {
    if (viktig) return klart(`Vattna inte i natt: ${N(viktig.nummer)} vill ha vatten men kan inte få det, för ${viktig.skal}${viktig.traff.length ? "" : ", och även utan det hade fältet fått vänta"}.`, []);
    if (!lediga(h, lage)) {
      const prov = [{ vad: "maskiner", nummer: null, till: h.gard.maskiner + 1 }], ensam = h.gard.maskiner === 1;
      orsaker.push({ roll: "ingen", kod: "maskinen_upptagen", nummer: null, mot: null, tal: h.gard.maskiner, motTal: h.gard.maskiner + 1, enhet: "maskiner", prov, provad: nummer(om(prov)).length ? "ensam" : null });
      if (svar.vantar.length) mer.push({ kod: "vantar", nummer: svar.vantar[0].nummer, text: `${namnen(svar.vantar.map((x) => x.nummer))} vill ha vatten men får vänta tills ${ensam ? "maskinen" : "en maskin"} är ledig.` });
      return klart(`Vattna inte i natt: ${ensam ? "maskinen är redan" : "alla maskiner är redan"} mitt i ett fält.`, []);
    }
    const w = torrast(kanda);
    if (w === null) return klart("Vi kan inte ge något råd i natt.", []);
    const [alla, traff] = prova(hinder(h, lage, svar, w, vatten, kanda), (prov) => nummer(om(prov)).length > 0);
    spara("ingen", w, null, alla);
    const torrt = lage.underskott[w] > block[w].p * block[w].taw[t] ? `det är torrt på ${N(w)}, men ` : "";
    const varfor = !traff.length ? `flera saker väger ihop för ${N(w)}, som är torrast, och ingen av dem avgör ensam`
      : torrt + traff.slice(0, traff[0].provad === "ihop" ? 2 : 1).map((x) => x.text).join(", och ");
    return klart(`Vattna inte i natt: ${varfor}.`, [siffror(w)]);
  }

  // Varje valt block mot det fält som stod näst i tur, eller mot det torraste om inget annat ville ha vatten
  const valdaFalt = new Set(val.map((i) => falt(block[i], i))), strukna = new Set(svar.struket.map((x) => x.nummer));
  const andra = kanda.filter((i) => !valdaFalt.has(falt(block[i], i)) && !strukna.has(i));
  const w = svar.vantar.map((x) => x.nummer).find((i) => andra.includes(i)) ?? torrast(andra);
  const forst = val.filter((f, j) => val.findIndex((i) => falt(block[i], i) === falt(block[f], f)) === j); // en del per fält
  const skal = forst.map((f) => {
    const del = block.flatMap((b, i) => (falt(b, i) === falt(block[f], f) && Number.isFinite(lage.underskott[i]) ? [i] : []));
    const kandidater = w !== null ? skillnader(h, lage, svar, f, w, vatten)
      : [{ kod: "torrt", tal: lage.underskott[f], motTal: block[f].p * block[f].taw[t], enhet: "mm", text: `det är torrt på ${N(f)}, och inget annat fält står på tur`,
        prov: del.map((i) => ({ vad: "underskott", nummer: i, till: lage.underskott[i] / 2 })) }];
    const utbytt = (prov) => !nummer(om(prov)).some((i) => del.includes(i));
    const jamnt = w !== null && (kandidater.every((x) => x.kod === "vattnet_racker_inte") || utbytt(del.map((i) => ({ vad: "knuff", nummer: i, till: KNUFF }))));
    if (jamnt) {
      spara("valt", f, w, kandidater.map((x) => ({ ...x, provad: null })));
      return `vi ser ingen tydlig skillnad mellan ${N(f)} och ${N(w)}`;
    }
    const [alla, traff] = prova(kandidater, utbytt);
    spara("valt", f, w, alla);
    if (!traff.length) return `flera saker väger ihop för ${N(f)}, och ingen av dem avgör ensam`;
    return lista(traff.slice(0, 2).map((x, j) => (j ? x.text.replace(`på ${N(f)}`, "där") : x.text)));
  });
  skal.slice(1).forEach((x, j) => mer.push({ kod: "valt", nummer: forst[j + 1], text: `Också ${N(forst[j + 1])} ska vattnas: ${x}.` }));

  const sedda = new Set();
  for (const { nummer: i } of svar.vantar) {
    if (sedda.has(falt(block[i], i))) continue;
    sedda.add(falt(block[i], i));
    const prov = [{ vad: "maskiner", nummer: null, till: h.gard.maskiner + 1 }], provad = nummer(om(prov)).includes(i) ? "ensam" : null;
    orsaker.push({ roll: "vantar", kod: "maskinen_hinner_inte", nummer: i, mot: null, tal: h.gard.maskiner, motTal: h.gard.maskiner + 1, enhet: "maskiner", prov, provad });
    if (provad) mer.push({ kod: "vantar", nummer: i, text: `${valdaFalt.has(falt(block[i], i)) ? block[i].namn : N(i)} vill också ha vatten men får vänta, för ${h.gard.maskiner === 1 ? "maskinen" : "maskinerna"} räcker inte till fler fält i natt.` });
  }
  return klart(`Vattna ${namnen(val)} i natt${w === null ? "" : ` och låt ${N(w)} vänta`}: ${skal[0]}.`, [siffror(val[0])]);
}
