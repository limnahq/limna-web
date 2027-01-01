// Räkna framåt: ett läge ovanpå hjärnan, förval i kvallsrad.mjs. Några få val för kvällen spelas var för sig till säsongens slut med tidigare års
// väder, och hjärnans val byts bara om ett annat är tydligt billigare. Samma val, scenarier och marginal som "framåt, blandad"
// i resultat/matning_blandad_jord.py, eller "framåt, v4" i matning_framat.py med medJord(data, "belagd") (tests/test_hjarna_framat.py jämför dem). Inga beroenden, inget nät.
//
// data är hjarna/data/framat.json. h kommer från forbered() med gården från gardTillHjarnan(). Så används det:
//   const f = forberedFramat(h, data, { damm });          // en gång per säsong. damm = m3 den 1 april
//   let fl = borjaForlopp(h);                             // 1 april, bredvid borja() i lage.mjs
//   const svar = framat(f, lage, fl, granser);            // kvällens råd. lage från lage.mjs
//   const ord = forklaraFramat(f, lage, svar, granser);   // samma form som forklara()
//   fl = nastaForlopp(f, fl, lage, { et0, regn, vattnat });   // FÖRE nasta(h, lage, …), med samma dygn. Sparas som JSON
//
// GRÄNSERNA: varje val prövas av granska() innan det får räknas, och svaret går genom granska() en gång till. Resten av säsongen spelas med
// det vatten som får användas, dygnstaket, perioden, väntetiden före skörd och förbud som är bestämda i förväg (framover() i granser.mjs).
// Ett flöde, en vattennivå eller en trasig maskin räknas bara för kvällen, för ingen vet hur det är nästa vecka.
// FLERA NÄTTER (block.natter och lage.pagar, se hjarna.mjs): maskinen är upptagen tills blocket är klart, vattnet är upptaget från början och kommer
// jämnt fördelat, som i miljo.anvandstakt och "framåt, vet" i resultat/matning_maskintakt.py.
// SLUMPEN är bestämd av fro, året, draget och fältet. Samma indata och frö ger samma råd, kväll efter kväll.
//
// SKILJER SIG FRÅN PYTHON, för att det inte går att föra över eller inte finns i appen:
//   - slumptalen (numpys går inte att göra om här). Fördelningarna är desamma. Hur ofta rådet blir ett annat står i framat_matning.json
//   - 27 väderår i stället för provets 18, se hjarna/data/framat.py
//   - jorden i måttliga och starka scenarier (hjarna/data/blandning.py) har egna slumptal, som allt annat
//   - den fasta planen, som bara är ett av de högst sex valen, väljs av valjPlan() i samma scenarier och utan mätningarna
//   - block i samma fält har samma okända jord. I Python är varje block ett eget fält
// KÄNSLIGHETEN FÖR TORKA (Ky) i potatis är en annan här än i nätets egenskap kanslighet_nu, som är tränad med den gamla (hjarna/data/ky.py).
// medKy(data, "dagens") ger framåtspelet den gamla, så att siffror från före bytet går att räkna om.
// BETOR, MAJS, JORDGUBBAR OCH VALL (styrs_av i framat.json) följer den fasta planen i stället för hjärnan, både i kvällens val och varje kväll i spelet, och en kväll då planen inte vill
// ger framåträkningen dem inget vatten. Lösning d i resultat/matning_betor.py. Planens gräns per block står i f.h.styr, så forklara() och sakerhet() ser samma.
// HAVRE, VÅRVETE, HÖSTKORN, RÅG, RÅGVETE OCH OLJELIN räknas som vårkorn, höstvete eller vårraps överallt här (block.raknasSom). Bara värdet, sista vattningsdagen och om planen styr är
// grödans egna (block.kr, far och styrsAv från gard.mjs). Planen styr höstkorn, råg och oljelin, med gränsen för den lånade grödan, som i T42.
// Kronorna i svar.framat är simulatorns och för höga. De får avgöra valet men ska aldrig visas.
import { bundet, egenskaper, grodanSom, lediga, medStyr, pagaende, rad } from "./hjarna.mjs";
import { framover, granska, radMedGranser } from "./granser.mjs";
import { faltnummer, jamntText, jordensFel, sakerhet, slumptal } from "./sakerhet.mjs";
import { FEL, vattningen } from "./lage.mjs";
import { forklara, utanFraga } from "./forklara.mjs";

const FRO = 2027, NARA = 0.7, KANDIDATER = 200, OMRAKNINGAR = 200, RIDGE = 5;
const FLEST_PLANER = 288, SALL = 7, GALLRADE = 100; // 288 är det mesta de åtta första grödorna ger, och där är valet exakt. Se valjPlan()
// Det i nätets indata som ändras under kvällens spel, i den ordning rulla() räknar det
const ROR = ["torka", "behov_kvar", "damm_mot_eget", "damm_mot_dyrare", "damm_mot_allt", "maskintid", "regn_7d"];
const RAD = 7; // tal per block och dag: förbrukning, regn, vatten i rotzonen, 1/(det som stressar), uppstigning, 1/stressgränsen, Ky vid nytt stadium
const summa = (a) => a.reduce((x, y) => x + y, 0);
const klipp = (x, a, b) => Math.min(Math.max(x, a), b);
const nyckel = (val) => [...val].sort((a, b) => a - b).join();

/** data med en annan av tabellerna över känsligheten. Skicka in den som underlag.framat eller till forberedFramat(). */
export function medKy(data, namn) {
  if (namn === data.ky) return data;
  const ny = data.ky_andra?.[namn];
  if (!ny) throw new Error(`Det finns ingen tabell över känsligheten som heter ${namn}.`);
  return { ...data, ky: namn, ky_andra: {}, grodor: Object.fromEntries(Object.entries(data.grodor).map(([g, x]) => [g, { ...x, ...ny[g] }])) };
}

/** data med en annan sorts jord i scenarierna: "belagd" eller "blandad", se hjarna/data/blandning.py. */
export function medJord(data, namn) {
  if (!Object.hasOwn(data.jordar, namn)) throw new Error(`Det finns ingen blandning av jord som heter ${namn}.`);
  return namn === data.jord ? data : { ...data, jord: namn };
}

const FYRA = ["potatis", "lök", "morötter", "höstvete"]; // de första grödorna
/** data för just den här gården: de fyra första grödorna och gårdens egna (eller de som de räknas som), vilken hjärna det än är. En gröda till gör fler planer att välja bland. Planer som då blir lika räknas en gång. Har gården inga av de nya grödorna
 *  är allt exakt som innan de fanns. Går att göra två gånger. */
export function forGarden({ block }, data) {
  const anvands = new Set([...FYRA, ...block.map(grodanSom)]);
  const med = Object.entries(data.grodor).filter(([namn]) => anvands.has(namn)), nr = med.map(([, g]) => g.nummer);
  if (!data.planer_fler && med.length === Object.keys(data.grodor).length) return data;
  const { planer_fler, ...resten } = data, planer = allaPlaner(data.planer, planer_fler, nr);
  return { ...resten, grodor: Object.fromEntries(med), planer: olika(planer, nr).map((i) => planer[i].slice(0, Math.max(...nr) + 1)) };
}

/** Planerna med de fjorton sista grödorna, i samma ordning som miljo.ovriga_planer() (se planer_fler i hjarna/data/framat.py). En grupp som gården inte har får bara
 *  sin första gräns. Då blir det färre planer men samma kvar efter olika(). */
function allaPlaner(planer, fler, nummer) {
  if (!fler) return planer;
  const { granser, kolumner } = fler, antal = planer[0].length, val = (grupp) => (nummer.some((n) => kolumner[n - antal] === grupp) ? granser : granser.slice(0, 1)), A = val("a"), B = val("b");
  return planer.flatMap((p) => A.flatMap((a) => B.map((b) => [...p, ...kolumner.map((k) => (k === "a" ? a : k === "b" ? b : p[k]))])));
}

/** Numren på planerna som skiljer sig för grödorna med de här numren, den första av varje sort. */
function olika(planer, nummer) {
  const sedda = new Set();
  return planer.flatMap((p, i) => { const k = nummer.map((n) => p[n]).join(); return sedda.has(k) ? [] : (sedda.add(k), [i]); });
}

// ---------- scenarierna

/** Likformiga och normalfördelade tal ur mulberry32, med ett eget startvärde per frö, år, drag och sak. */
function slump(...tal) {
  let a = 0x9e3779b9;
  for (const x of tal) a = Math.imul(a ^ x, 0x85ebca6b) ^ (a >>> 13);
  const u = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // Summan av tolv, som i sakerhet.mjs: inga logaritmer eller cosinus som kan skilja mellan webbläsare
  return { u, n: () => { let s = -6; for (let j = 0; j < 12; j++) s += u(); return s; }, mellan: ([x, y]) => x + (y - x) * u() };
}

/** u 0-1 ger ett tal i spannet [lägst, mitt, högst]: hälften under mitt och hälften över, jämnt i log. */
const urSpann = ([a, b, c], u) => (u < 0.5 ? a * (b / a) ** (2 * u) : b * (c / b) ** (2 * u - 1));

/** Fältets verkliga mm per meter och rotdjup, som stämmer med det gården vet. Med egen jord väljs ett av 200 fält ur spannen, efter
 *  hur väl det stämmer. Då räknas bara det gården själv har skrivit in, med jordprovets eget fel om det är känt, annars blockets. */
function draJord(data, b, r) {
  const g = data.grodor[grodanSom(b)], ett = () => {
    const mm = urSpann(data.vatten_mm_per_m[b.jordart], r.u());
    return [mm, Math.min(urSpann(data.rotdjup_jord_m[b.jordart], r.u()), urSpann(g.rotter.spann_m, r.u()))];
  };
  const { mmPerMeter, rotdjupM, felProcent } = b.egenJord ?? {}, sd = Math.max(felProcent ? felProcent / 100 : jordensFel(b), 0.01);
  if (!mmPerMeter && !rotdjupM) return ett();
  let basta = null, hogst = -Infinity;
  for (let j = 0; j < KANDIDATER; j++) {
    const x = ett(), fel = Math.log(((mmPerMeter ? x[0] / mmPerMeter : 1) * (rotdjupM ? x[1] / rotdjupM : 1))) / sd;
    const vikt = -0.5 * fel * fel - Math.log(-Math.log(r.u() || 1e-300)); // störst av dessa = dragen i förhållande till vikten
    if (vikt > hogst) [basta, hogst] = [x, vikt];
  }
  return basta;
}

/** [{ ar, drag, vikt, flytt, block: [{ kc, regn, mmPerM, rot, djup, klass, z }], grodor: { namn: { ky: [], granser: [] } } }], drag för drag.
 *  Första draget har årets väder som det var, de andra flyttat upp till data.flytt dagar. vikt är dragets andel av året, och jorden i
 *  draget den som data.jordar säger. I måttlig och stark jord har blocket dessutom taw och kap, som då gäller i stället för mmPerM, rot, djup och klass. */
export function dragScenarier(h, data, { fro = FRO, utanAr = [], jordar = data.jordar[data.jord] } = {}) {
  const falt = faltnummer(h.block), ut = [], gv = data.grundvatten;
  for (let k = 0; k < jordar.length; k++) {
    const sort = jordar[k];
    for (const { ar } of data.vader.filter((v) => !utanAr.includes(v.ar))) {
      const g = slump(fro, ar, k, 1), grupp = g.u();
      const flytt = Math.floor(g.u() * (2 * data.flytt + 1)) - data.flytt;
      let n = 0;
      for (let grans = gv.andel[0]; n < gv.andel.length - 1 && grupp >= grans; grans += gv.andel[n]) n++;
      const djup = g.mellan([gv.fran[n], gv.till[n]]) + g.u() * gv.sommarsankning;
      const block = h.block.map((b, i) => {
        const r = slump(fro, ar, k, 100 + falt[i]);
        const x = { kc: Math.exp(FEL.kc * r.n()), regn: Math.exp(FEL.regn * r.n()), z: r.n(),
          djup: djup + (2 * r.u() - 1) * gv.skillnad_falt, klass: Math.floor(r.u() * 6) };
        const [mmPerM, rot] = draJord(data, b, r);
        if (!sort.taw) return { ...x, mmPerM, rot };
        return { ...x, mmPerM, rot, kc: x.kc * sort.kc, taw: sort.taw * Math.exp(data.jord_spridning * r.n()), kap: r.mellan([0, 2 * sort.kap]) };
      });
      const grodor = {};
      for (const [namn, x] of Object.entries(data.grodor)) {
        const r = slump(fro, ar, k, 10 + x.nummer), niva = r.mellan([x.niva_c, 1]);
        grodor[namn] = { ky: x.stadier.map((s) => niva * r.mellan(s.spann)),
          granser: x.stadier.map((s) => s.fran_dag + Math.floor(r.u() * (2 * data.stadieflytt + 1)) - data.stadieflytt) };
      }
      ut.push({ ar, drag: k, vikt: sort.vikt, flytt: k ? flytt : 0, block, grodor });
    }
  }
  return ut;
}

/** Vilket stadium grödan är i, dagar efter start. Första stadiet gäller också före sin gräns. */
const stadium = (granser, d) => granser.reduce((n, g, i) => n + (i > 0 && d >= g), 0);

function uppstigning(data, rader, klass, avstand) {
  if (!rader.length) return 0;
  const x = data.avstand_m, y = rader[klass % rader.length];
  if (avstand <= x[0]) return y[0];
  const j = x.findIndex((a) => a >= avstand);
  return j < 0 ? y.at(-1) : y[j - 1] + ((y[j] - y[j - 1]) * (avstand - x[j - 1])) / (x[j] - x[j - 1]);
}

/** Allt som inte ändras under säsongen. scenarier och plan (gränsen per gröda, som i data.planer) väljs här om de inte skickas med. */
export function forberedFramat(h, data, { damm, fro = FRO, utanAr = [], scenarier = null, plan = null } = {}) {
  const { block, gard, modell } = h, B = block.length, T = modell.klimat_et0.length;
  for (const b of block) {
    if (!data.grodor[grodanSom(b)] || !data.vatten_mm_per_m[b.jordart] || !Number.isInteger(b.start)) {
      throw new Error(`${b.namn ?? "Ett fält"}: gröda, jordart eller startdag saknas. Gården ska komma från gardTillHjarnan().`);
    }
  }
  data = forGarden(h, data);
  const sc = scenarier ?? dragScenarier(h, data, { fro, utanAr }), S = sc.length, ar = [...new Set(sc.map((s) => s.ar))];
  if (ar.length < 2) throw new Error("Det behövs minst två väderår för att räkna framåt.");
  const tab = new Float32Array(S * T * B * RAD), kySlut = new Float64Array(S * B), regn = new Float64Array(S * T);
  sc.forEach((s, n) => {
    const v = data.vader.find((x) => x.ar === s.ar), dag = (x, t) => x[(((t - s.flytt) % T) + T) % T];
    for (let t = 0; t < T; t++) regn[n * T + t] = dag(v.regn, t);
    block.forEach((b, i) => {
      const x = s.block[i], { ky, granser } = s.grodor[grodanSom(b)], { forst, sist, vuxen_dag } = data.grodor[grodanSom(b)].rotter;
      const fran = forst === sist ? x.rot : Math.min(forst, x.rot); // vetets rötter är fullvuxna från början i modellen
      for (let t = 0; t < T; t++) {
        const vaxer = b.kc[t] > 0, d = t - b.start, et0 = dag(v.et0, t), mm = regn[n * T + t] * x.regn, o = ((n * T + t) * B + i) * RAD;
        const djup = fran + klipp(d / vuxen_dag, 0, 1) * (x.rot - fran), taw = !vaxer ? 1 : x.taw ? x.taw * b.taw[t] : x.mmPerM * djup;
        const nu = stadium(granser, d), fore = t ? stadium(granser, d - 1) : nu;
        tab.set([b.kc[t] * x.kc * et0, mm >= 0.2 * et0 ? mm : 0, taw, 1 / ((1 - b.p) * taw),
          !vaxer ? 0 : x.taw ? x.kap : uppstigning(data, data.uppstigning_mm[b.jordart], x.klass, Math.max(x.djup - djup, 0)), 1 / (b.p * taw), nu > fore ? ky[fore] : -1], o);
        if (t === T - 1) kySlut[n * B + i] = ky[nu];
      }
    });
  });

  // Nätet: det som är känt i förväg gånger vikterna, per block och dag
  const H = modell.dolda, vikt = modell.vikter, namn = modell.egenskaper, h0 = new Float64Array(B * T * H);
  const saknar = ROR.filter((k) => !namn.includes(k));
  if (saknar.length) throw new Error(`Att räkna framåt går inte med den här modellen, som saknar ${saknar.join(", ")}.`);
  for (let t = 0; t < T; t++) {
    egenskaper(h, { dag: t, underskott: block.map(() => 0), damm: 1, regn7: 0 }).forEach((x, i) => {
      for (let j = 0; j < H; j++) {
        let s = vikt[namn.length * H + j];
        x.forEach((y, k) => { if (!ROR.includes(namn[k])) s += y * vikt[k * H + j]; });
        h0[(i * T + t) * H + j] = s;
      }
    });
  }
  const W = Float64Array.from(ROR.flatMap((k) => vikt.slice(namn.indexOf(k) * H, (namn.indexOf(k) + 1) * H)));
  const f = {
    h, data, scenarier: sc, vikt: vikterna(sc), ar, S, B, T, H, tab, kySlut, regn, h0, W, W2: Float64Array.from(vikt.slice(namn.length * H + H)),
    z: Float64Array.from(sc.flatMap((s) => s.block.map((x) => x.z))),
    raw: Float64Array.from(block.flatMap((b) => b.taw.map((x) => b.p * x))),
    raknas: raknasDagar(h, data),
    varde: block.map((b) => b.kr / data.grodor[grodanSom(b)].sasong_ky), // vid full skörd, utan Ky
    perMm: block.map((b) => (10 * b.ha) / gard.verkningsgrad),
    maskintid: Array.from({ length: T }, (_, t) => (Math.max(...block.map((b) => b.kvar[t])) * gard.maskiner) / Math.max(...block.map((b) => b.natter ?? 1))),
  };
  f.plan = plan ?? valjPlan(f, damm);
  f.h = medStyr(h, block.map((b) => (b.styrsAv === "planen" || data.grodor[grodanSom(b)].styrs_av === "planen" ? f.plan[data.grodor[grodanSom(b)].nummer] : 0)));
  return f;
}

/** Scenariernas vikter, som är 1 ihop för varje väderår. Utan vikt väger de lika. */
function vikterna(sc) {
  const per = new Map();
  for (const s of sc) per.set(s.ar, (per.get(s.ar) ?? 0) + (s.vikt ?? 1));
  return Float64Array.from(sc, (s) => (s.vikt ?? 1) / per.get(s.ar));
}
const vagt = (f, kr) => { let a = 0; for (let s = 0; s < f.S; s++) a += kr[s] * f.vikt[s]; return a / f.ar.length; }; // medel över alla scenarier

const gransen = (f, plan) => f.h.block.map((b) => plan[f.data.grodor[grodanSom(b)].nummer]);

/** Den fasta säsongsplan som är billigast i medel över scenarierna, från 1 april. */
function valjPlan(f, damm) {
  if (!(Number.isFinite(damm) && damm >= 0)) throw new Error("Dammens volym den 1 april saknas.");
  const lage = { dag: 0, underskott: f.h.block.map(() => 0), regn: [] }, fl = borjaForlopp(f.h);
  // Bara planer som skiljer sig för gårdens egna grödor
  const nr = olika(f.data.planer, [...new Set(f.h.block.map((b) => f.data.grodor[grodanSom(b)].nummer))]);
  const kostar = (g, i) => vagt(g, rulla(g, lage, fl, damm, null, gransen(g, f.data.planer[i])));
  // Med många av de sista grödorna blir planerna upp till 2 592. Då gallras de först i var SALL:e scenario, och bara de bästa räknas i alla
  const kvar = nr.length > FLEST_PLANER ? billigast(nr, (() => { const g = nagraScenarier(f, SALL); return (i) => kostar(g, i); })(), GALLRADE) : nr;
  const kr = kvar.map((i) => kostar(f, i));
  return f.data.planer[kvar[kr.indexOf(Math.min(...kr))]];
}

/** De antal i listan som kostar minst, i sin gamla ordning. */
function billigast(lista, kostar, antal) {
  const valda = new Set(lista.map((i) => [kostar(i), i]).sort(([x, i], [y, j]) => x - y || i - j).slice(0, antal).map(([, i]) => i));
  return lista.filter((i) => valda.has(i));
}

/** f med vart n:te scenario. Räcker till rulla() och vagt(). Vikterna gör inte att varje år väger lika, men planerna jämförs i samma scenarier. */
function nagraScenarier(f, n) {
  const valda = Array.from({ length: Math.ceil(f.S / n) }, (_, k) => k * n), delen = (x) => { const l = x.length / f.S, ut = new x.constructor(valda.length * l); valda.forEach((s, k) => ut.set(x.subarray(s * l, (s + 1) * l), k * l)); return ut; };
  return { ...f, S: valda.length, tab: delen(f.tab), kySlut: delen(f.kySlut), regn: delen(f.regn), z: delen(f.z), vikt: delen(f.vikt) };
}

// ---------- vad grödan hittills har förlorat, med gårdens egna uppgifter

/** [block][dag] om skörden räknas den dagen. { h, data, raknas } räcker till nastaForlopp(), när framåträkningen inte ska göras. */
export const raknasDagar = (h, data) => h.block.map((b) => b.kc.map((k, t) => k > 0 && t - b.start >= data.grodor[grodanSom(b)].raknas_fran));

/** Kvällen före 1 april. Rena listor, så att det kan sparas som JSON. sk = det som är kvar av skörden efter avslutade stadier. */
export const borjaForlopp = (h) => ({ dag: 0, etc: h.block.map(() => 0), eta: h.block.map(() => 0), sk: h.block.map(() => 1) });

/** Ett dygn framåt, från läget på kvällen före dygnet. Samma uppgifter som till nasta() i lage.mjs; saknade värden ersätts som där. */
export function nastaForlopp(f, fl, lage, { et0, regn, vattnat } = {}) {
  const { h, data } = f, t = lage.dag;
  if (fl.dag !== t) throw new Error("Förloppet och läget gäller olika dagar.");
  const E = et0 ?? h.modell.klimat_et0[t], R = regn ?? h.modell.klimat_regn[t], { M } = vattningen(h, t, vattnat);
  const ut = { dag: t + 1, etc: [...fl.etc], eta: [...fl.eta], sk: [...fl.sk] };
  h.block.forEach((b, i) => {
    const g = data.grodor[grodanSom(b)], granser = g.stadier.map((s) => s.fran_dag), fore = stadium(granser, t - 1 - b.start);
    if (t && stadium(granser, t - b.start) > fore) {
      ut.sk[i] *= kvarAvSkorden(ut.etc[i], ut.eta[i], (g.stadier[fore].ky * (g.niva_c + 1)) / 2);
      ut.etc[i] = ut.eta[i] = 0;
    }
    if (!f.raknas[i][t]) return;
    const D = Math.min(lage.underskott[i], b.taw[t]), mm = M[i][0] * h.gard.verkningsgrad, r = R >= 0.2 * E ? R : 0;
    const etc = b.kc[t] * E, ks = klipp((b.taw[t] - Math.max(D - mm, 0)) / ((1 - b.p) * b.taw[t]), 0, 1);
    ut.etc[i] += etc;
    ut.eta[i] += Math.min(ks * etc, Math.max(b.taw[t] - D + r + mm, 0));
  });
  return ut;
}

const kvarAvSkorden = (etc, eta, ky) => (etc > 0 ? Math.max(1 - ky * (1 - eta / Math.max(etc, 1e-6)), 0) : 1);

// ---------- framåträkningen

/** Spelar från kvällen till säsongens slut i alla scenarier och ger kostnaden (förlorad skörd och vattning) i vart och ett. forst = blocken
 *  som vattnas i natt, eller null om regeln väljer själv. Sedan följs hjärnan (och planen för blocken i h.styr), eller den fasta planen om grans är given. kom = det som
 *  gränserna säger om nätterna efter kvällen, från framover(), eller null. */
function rulla(f, lage, fl, damm0, forst, grans = null, kom = null) {
  const { h, S, B, T, H, tab, h0, W, W2, regn, z, raw } = f, { block, gard, styr = null } = h, t0 = lage.dag;
  const D = new Float64Array(B), etc = new Float64Array(B), eta = new Float64Array(B), sk = new Float64Array(B), w = new Float64Array(B);
  const m = new Float64Array(B), be = new Float64Array(B), po = new Float64Array(B), sd = new Float64Array(B), ut = new Float64Array(S), dold = new Float64Array(H);
  // pag = nätter kvar på blocket, del = mm som når marken per natt, nn och nattM3 = nätter och m3 per natt för ett nytt block
  const pag = new Int32Array(B), del = new Float64Array(B), nn = block.map((b) => b.natter ?? 1), nattM3 = block.map((b, i) => b.m3 / nn[i]);
  const borja = (i) => { pag[i] = nn[i]; del[i] = (gard.giva * gard.verkningsgrad) / nn[i]; };
  for (let i = 0; i < B; i++) sd[i] = lage.fel?.[i] ?? FEL.underskott;
  const lg = (x) => 0.5 * klipp(Math.log(x + 0.02), -4, 3);
  const minstM3 = Math.min(...block.map((b) => b.m3)), W3 = 2 * W2[H * 2], fore7 = lage.regn;

  for (let s = 0; s < S; s++) {
    let damm = damm0, kr = 0;
    for (let i = 0; i < B; i++) {
      // Det verkliga underskottet är det gården tror, minus felet i tron
      const tak = tab[((s * T + t0) * B + i) * RAD + 2];
      D[i] = block[i].far[t0] ? klipp(Math.min(lage.underskott[i], block[i].taw[t0]) - z[s * B + i] * sd[i] * raw[i * T + t0], 0, tak) : Math.min(lage.underskott[i], block[i].taw[t0]);
      const p = pagaende(lage, i);
      pag[i] = p ? p.natter : 0; del[i] = p ? p.mm * gard.verkningsgrad : 0;
      etc[i] = fl.etc[i]; eta[i] = fl.eta[i]; sk[i] = fl.sk[i];
    }
    for (let t = t0; t < T; t++) {
      if (forst && t === t0) {
        for (const i of forst) { borja(i); damm -= block[i].m3; kr += block[i].krGiva; }
      } else if (damm >= minstM3) {
        let nagon = false, allt = 0, omgangar = 0;
        for (let i = 0; i < B; i++) {
          po[i] = 0;
          if (!block[i].far[t]) continue;
          nagon = true;
          m[i] = Math.max(D[i] + z[s * B + i] * sd[i] * raw[i * T + t], 0);
          if (grans) {
            const kvot = m[i] / raw[i * T + t];
            if (kvot > grans[i]) po[i] = kvot * block[i].krHa;
          } else {
            be[i] = Math.max(block[i].rest[t] + m[i] - raw[i * T + t], 0) * f.perMm[i];
            allt += be[i];
            omgangar += be[i] / Math.max(block[i].m3, 1);
          }
        }
        let cap = gard.maskiner;
        for (let i = 0; i < B; i++) if (pag[i] > 0) { cap--; po[i] = 0; }
        if (nagon && !grans && cap > 0) {
          let r7 = 0;
          for (let u = Math.max(t - 7, 0); u < t; u++) r7 += u < t0 ? fore7[fore7.length - t0 + u] ?? 0 : regn[s * T + u];
          const x4 = lg(damm / (allt + 1)), x5 = lg(f.maskintid[t] / (omgangar + 0.1)), x6 = Math.min(r7 / 20 - 0.5, 4);
          for (let j = 0; j < H; j++) dold[j] = x4 * W[4 * H + j] + x5 * W[5 * H + j] + x6 * W[6 * H + j];
          for (let i = 0; i < B; i++) {
            const b = block[i];
            if (!b.far[t] || pag[i] > 0) continue;
            if (styr !== null && styr[i] > 0) {
              const k = m[i] / raw[i * T + t];
              if (k > styr[i]) po[i] = k * b.krHa;
              continue;
            }
            let dyrt = 0;
            for (let j = 0; j < B; j++) if (block[j].far[t] && block[j].krHa >= b.krHa) dyrt += be[j];
            const kvot = m[i] / raw[i * T + t], x0 = Math.min(kvot, 3) - 1, x1 = Math.min((b.rest[t] + m[i]) / 100 - 1, 4), x2 = lg(damm / (be[i] + 1)), x3 = lg(damm / (dyrt + 1));
            let a = W3 / 2, c = W2[H * 2 + 1];
            for (let j = 0, o = (i * T + t) * H; j < H; j++) {
              const y = h0[o + j] + dold[j] + x0 * W[j] + x1 * W[H + j] + x2 * W[2 * H + j] + x3 * W[3 * H + j];
              const ny = 1 - 2 / (Math.exp(2 * y) + 1); // tanh
              a += ny * W2[j * 2];
              c += ny * W2[j * 2 + 1];
            }
            if (kvot > 1 + 2 * a) po[i] = kvot * b.krHa * Math.exp(klipp(3 * c, -9, 9)) + 1e-6;
          }
        }
        let idag = Infinity; // det som får tas ut den här natten
        if (kom) {
          idag = kom.m3PerNatt + 1e-6;
          for (let i = 0; i < B; i++) {
            if (!kom.fri[i][t]) po[i] = 0;
            if (pag[i] > 0) idag -= (del[i] / gard.verkningsgrad) * 10 * block[i].ha;
          }
        }
        for (let k = 0; nagon && k < cap; k++) {
          let bast = -1, hogst = 0;
          for (let i = 0; i < B; i++) if (po[i] > hogst && damm >= block[i].m3 && idag >= nattM3[i]) { hogst = po[i]; bast = i; }
          if (bast < 0) break;
          po[bast] = 0;
          borja(bast);
          damm -= block[bast].m3;
          idag -= nattM3[bast];
          kr += block[bast].krGiva;
        }
      }
      for (let i = 0; i < B; i++) { w[i] = pag[i] > 0 ? del[i] : 0; if (pag[i] > 0) pag[i]--; }
      for (let i = 0, o = (s * T + t) * B * RAD; i < B; i++, o += RAD) {
        if (tab[o + 6] >= 0) {
          sk[i] *= kvarAvSkorden(etc[i], eta[i], tab[o + 6]);
          etc[i] = eta[i] = 0;
        }
        const behov = tab[o];
        if (!(block[i].kc[t] > 0)) { D[i] = 0; continue; }
        const taw = tab[o + 2], in_ = tab[o + 1] + w[i], ks = Math.min(Math.max((taw - Math.max(D[i] - w[i], 0)) * tab[o + 3], 0), 1);
        const drack = Math.min(ks * behov, Math.max(taw - D[i] + in_, 0)), x = Math.max(D[i] - in_ + drack, 0);
        D[i] = Math.max(x - tab[o + 4] * Math.min(x * tab[o + 5], 1), 0);
        if (f.raknas[i][t]) { etc[i] += behov; eta[i] += drack; }
      }
    }
    for (let i = 0; i < B; i++) kr += f.varde[i] * (1 - sk[i] * kvarAvSkorden(etc[i], eta[i], f.kySlut[s * B + i]));
    ut[s] = kr;
  }
  return ut;
}

/** Kvällens val, grundens eget först, som listor med blocknummer: vänta, ett fält mer, den sista mot nästa i tur, och ett mindre.
 *  plats = turordningen, nog = torrt nog, kan = får vattnas i natt. eget skickas med när gränserna redan har valt. */
export function valen(plats, nog, kan, m3, damm, cap, eget = null) {
  const ordning = plats.map((_, i) => i).filter((i) => kan[i]).sort((a, b) => plats[b] - plats[a]);
  const ryms = (v) => v.length <= cap && summa(v.map((i) => m3[i])) <= damm;
  if (!eget) {
    eget = [];
    for (const i of ordning) if (nog[i] && ryms([...eget, i])) eget.push(i);
  }
  const andra = ordning.filter((i) => !eget.includes(i)), utom = eget.slice(0, -1), ut = [eget, []];
  if (andra.length) {
    ut.push([...eget, andra[0]], [...utom, andra[0]]);
    if (eget.length === 1) ut.push([andra[0]]);
    if (eget.length > 1) ut.push([eget[1], andra[0]]);
    if (andra.length > 1) ut.push([...utom, andra[1]]);
  }
  if (eget.length > 1) ut.push(eget.slice(0, 1));
  const sedda = new Set();
  return ut.filter((v) => ryms(v) && !sedda.has(nyckel(v)) && sedda.add(nyckel(v)));
}

/** Prövar valen i alla scenarier. Ger { val: valets nummer, tal: [{ medel, medelfel, bastaAr }] }, allt mot första valet, i simulatorns kronor.
 *  Medelfelet räknas över väderåren, för dragen inom ett år har samma väder. */
export function prova(f, lage, fl, damm, val, kom = null) {
  const n = f.ar.length, kr = val.map((v) => rulla(f, lage, fl, damm, v, null, kom)), nr = f.scenarier.map((s) => f.ar.indexOf(s.ar));
  const tal = kr.map((x) => {
    const ar = new Float64Array(n);
    x.forEach((y, s) => { ar[nr[s]] += (y - kr[0][s]) * f.vikt[s]; });
    const medel = summa([...ar]) / n, medelfel = Math.sqrt(summa([...ar].map((y) => (y - medel) ** 2)) / (n - 1) / n);
    return { medel, medelfel, bastaAr: ar.filter((y) => y < 0).length };
  });
  const matt = tal.map((x) => x.medel + f.data.marginal * x.medelfel);
  return { val: matt.indexOf(Math.min(...matt)), tal, kr };
}

/** Som prova(), men resten av säsongen spelas både med hjärnan och med den fasta planen, "framåt, båda" i resultat/matning_potatis_grund.py.
 *  planensVal = numret på planens eget val, eller -1 om en gräns stoppar det. Utgångspunkten är det egna val som är billigast när dess egen regel
 *  fortsätter, och det byts bara om ett annat (val, regel) är tydligt billigare. tal är mot hjärnans eget val när hjärnan fortsätter, så ett bytt
 *  råd är alltid billigare i medel. Ger dessutom grund, regeln som fortsätter efter det valda ("v4" eller "plan"). */
export function provaBada(f, lage, fl, damm, val, planensVal, kom = null) {
  const n = f.ar.length, nr = f.scenarier.map((s) => f.ar.indexOf(s.ar)), grunder = [null, gransen(f, f.plan)];
  const kr = grunder.map((g) => val.map((v) => rulla(f, lage, fl, damm, v, g, kom)));
  const matt = (x, mot) => {
    const ar = new Float64Array(n);
    x.forEach((y, s) => { ar[nr[s]] += (y - mot[s]) * f.vikt[s]; });
    const medel = summa([...ar]) / n;
    return { medel, medelfel: Math.sqrt(summa([...ar].map((y) => (y - medel) ** 2)) / (n - 1) / n), bastaAr: ar.filter((y) => y < 0).length };
  };
  const medel = kr.map((x) => x.map((y) => vagt(f, y)));
  let [g, v] = planensVal >= 0 && medel[1][planensVal] < medel[0][0] ? [1, planensVal] : [0, 0], lagst = 0;
  const start = kr[g][v];
  kr.forEach((x, i) => x.forEach((y, j) => {
    const m = matt(y, start), d = m.medel + f.data.marginal * m.medelfel;
    if (d < lagst) [lagst, g, v] = [d, i, j];
  }));
  const basta = val.map((_, j) => (j === v ? kr[g][j] : kr[medel[1][j] < medel[0][j] ? 1 : 0][j]));
  return { val: v, grund: g ? "plan" : "v4", tal: basta.map((x) => matt(x, kr[0][0])), kr: basta };
}

/** Löser A x = b för en liten positivt definit matris, med flera högerled b[rad][kolumn]. */
function los(A, b) {
  const n = A.length, M = A.map((rad_, i) => [...rad_, ...b[i]]);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const q = M[j][i] / M[i][i];
      for (let k = i; k < M[i].length; k++) M[j][k] -= q * M[i][k];
    }
  }
  return M.map((rad_, i) => rad_.slice(n).map((x) => x / rad_[i]));
}

/** Hur säkert är det visade rådet, när det kommer ur framåträkningen? kr från prova(), valt = det visade valets nummer. Varje vals kostnad beror
 *  på hur fel vi har om fältens underskott, och det syns i scenarierna, som redan har olika fel. Sambandet är en rät linje per fält, räknad inom
 *  samma väderår, där varje scenario räknas efter sin vikt. Sedan dras 200 nya fel, samma som i sakerhet.mjs. Ger { samma: andelen där det visade rådet är billigast, osakert, mat: blocket
 *  att mäta }. Har rådet bytts är osakert alltid sant, och mat är blocket där det väntas vara mest värt att få veta felet. Annars avgör gränsen, och mat är det som sakerhet()
 *  pekar på. Prövat med version 7 i resultat/matning_varning_v7.py (T40): för bytta råd höll gränsen inte i all jord, så där används den inte (K36). */
export function osakerheten(f, kr, valt, lage, granser = null) {
  const { h, S, B, z, scenarier } = f, t = lage.dag, falt = faltnummer(h.block), V = kr.length;
  const med = h.block.flatMap((b, i) => (b.far[t] && !pagaende(lage, i) && lage.fel?.[i] !== 0 && !falt.some((x, j) => j < i && x === falt[i] && h.block[j].far[t] && !pagaende(lage, j)) ? [i] : []));
  const K = med.length, rader = kr.map((x) => Array.from(x, (y, s) => y - kr[valt][s])), perAr = new Map();
  scenarier.forEach(({ ar }, s) => perAr.set(ar, [...(perAr.get(ar) ?? []), s]));
  const v1 = f.vikt, tyngd = S / f.ar.length; // v1 är 1 ihop per år; gånger tyngden är vikterna 1 i medel
  const inom = (x) => { const ut = new Float64Array(S); for (const a of perAr.values()) { const m = summa(a.map((s) => x[s] * v1[s])); for (const s of a) ut[s] = x[s] - m; } return ut; };
  const X = med.map((i) => Float64Array.from({ length: S }, (_, s) => z[s * B + i])), Xi = X.map(inom), Yi = rader.map(inom);
  const gg = (a, b) => { let s = 0; for (let j = 0; j < S; j++) s += a[j] * b[j] * v1[j]; return s * tyngd; };
  const lut = K ? los(Xi.map((a, i) => Xi.map((b, j) => gg(a, b) + (i === j ? RIDGE : 0))), Xi.map((a) => Yi.map((y) => gg(a, y)))) : [];
  const mitt = rader.map((x, v) => vagt(f, x) - summa(X.map((a, k) => vagt(f, a) * lut[k][v])));
  const varde = new Float64Array(K);
  let lika = 0;
  for (let a = 0; a < OMRAKNINGAR; a++) {
    const fel = med.map((i) => slumptal(a, falt[i], 0));
    let billigast = true;
    const basta = new Float64Array(K).fill(-Infinity);
    for (let v = 0; v < V; v++) {
      let y = mitt[v];
      for (let k = 0; k < K; k++) { const x = fel[k] * lut[k][v]; y += x; basta[k] = Math.max(basta[k], -(mitt[v] + x)); }
      if (y < -1e-9) billigast = false;
    }
    lika += billigast;
    for (let k = 0; k < K; k++) varde[k] += basta[k] / OMRAKNINGAR;
  }
  const samma = lika / OMRAKNINGAR, osakert = valt > 0 || samma < f.data.osakert[f.data.jord]; // gränsen står i hjarna/data/blandning.py
  if (!osakert || !K) return { samma, osakert, mat: null };
  if (valt > 0) return { samma, osakert, mat: med[varde.indexOf(Math.max(...varde))] };
  const { andel } = sakerhet(h, lage, granser, lage.fel ?? null);
  return { samma, osakert, mat: med.reduce((a, i) => (Math.abs(andel[i] - 0.5) < Math.abs(andel[a] - 0.5) ? i : a)) };
}

/**
 * Kvällens råd. lage som från lage.mjs (underskott, damm, regn, fel), fl från nastaForlopp(), granser som till radMedGranser() eller null.
 * Ger samma form som radMedGranser() (utan gränser är okant null) och dessutom
 *   framat: { raknat, varfor, bytt, vanligt: [hjärnans eget val], val: [{ nummer: [], medel, medelfel, bastaAr }], ar, osakerhet, lasAvDammen }
 * osakerhet = { samma, osakert, mat } gäller rådet som visas och är null när inget räknades framåt. lasAvDammen är sant när dammen bör läsas av.
 * kommandeForbud, se framover() i granser.mjs. Ett förbud som redan gäller i kväll ska stå i granser.forbud.
 * bada: spela också med den fasta planen, se provaBada(). Då finns framat.grund och framat.planensVal. Inte förval, se KVALLSRAD.md.
 * raknat är falskt när hjärnans eget råd gäller utan framåträkning, och då säger varfor varför.
 * Väntat regn (lage.vantatRegn3) används inte här, för framåträkningen har inte prövats med det.
 */
export function framat(f, lage, fl, granser = null, { kommandeForbud = [], bada = false } = {}) {
  const { h } = f, t = lage.dag, { block, gard } = h;
  if (fl?.dag !== t) throw new Error("Förloppet saknas eller gäller en annan dag än läget.");
  if (!Array.isArray(lage.regn) || lage.regn.length < Math.min(t, 7)) throw new Error("Regnet dag för dag de senaste sju dygnen saknas.");
  lage = { ...lage, vantatRegn3: null };
  if (kommandeForbud.length && !granser) throw new Error("Kommande förbud kräver att gränserna är ifyllda.");
  if (granser) granser = { ...granser, kommande_forbud: kommandeForbud };
  const kom = granser ? framover(granser, block.length, t, f.T, kommandeForbud, block.map((b) => b.natter ?? 1)) : null;
  if (kommandeForbud.length && granser.forbud !== true && framover({ dygn: granser.dygn }, 1, t, t + 1, kommandeForbud).fri[0][t] === false) {
    throw new Error("Ett av förbuden gäller redan i kväll. Då ska forbud vara sant.");
  }
  const bas = granser ? radMedGranser(h, lage, granser) : utanGranser(h, rad(h, lage));
  const vanligt = bas.val.map((v) => v.nummer), damm = granser ? bas.anvandbart : Math.max(lage.damm - bundet(h, lage), 0), antal = lediga(h, lage);
  const svar = (s, mer) => ({ ...s, framat: { raknat: false, varfor: null, bytt: false, vanligt, val: [], ar: f.ar.length, osakerhet: null, lasAvDammen: borLasaAvDammen(h, lage, damm), ...mer } });
  if (!block.some((b) => b.far[t])) return svar(bas, { varfor: "Inget fält ska vattnas den här dagen." });
  if (!antal) return svar(bas, { varfor: "Alla maskiner är mitt i ett fält." });
  if (block.some((b, i) => b.kc[t] > 0 && !Number.isFinite(lage.underskott[i]))) return svar(bas, { varfor: "Vi vet inte hur torrt det är på alla fält." });

  /** Rådet om just de här blocken vattnas, eller null om en gräns stoppar något av dem. */
  const medVal = (v) => {
    if (!granser) return utanGranser(h, bas, v);
    // Bara de valda får poäng, i sin egen ordning, så att granska() inte fyller på med något annat
    const s = granska(bas.block.map((b, i) => ({ ...b, poang: v.includes(i) ? v.length - v.indexOf(i) : 0 })), lage.damm, gard.maskiner, granser);
    return nyckel(s.val.map((x) => x.nummer)) === nyckel(v) ? s : null;
  };
  // Ett block som planen styr får inte vatten av framåträkningen en kväll då planen inte vill
  const planenVill = (i) => !(h.styr?.[i] > 0) || lage.underskott[i] / (block[i].p * block[i].taw[t]) > h.styr[i];
  const kan = block.map((b, i) => b.far[t] && !pagaende(lage, i) && planenVill(i) && medVal([i]) !== null), m3 = block.map((b) => b.m3), plats = bas.block.map((b) => b.plats);
  if (!kan.some(Boolean)) return svar(bas, { varfor: "Inget fält får vattnas i natt." });
  if (!block.some((b, i) => b.far[t] && !pagaende(lage, i) && lage.underskott[i] > NARA * b.p * b.taw[t])) return svar(bas, { varfor: "Inget fält är i närheten av att bli för torrt." });
  if (damm < Math.max(...m3)) return svar(bas, { varfor: "Vattnet räcker inte till ett fält till." });

  const gr = gransen(f, f.plan), kvot = lage.underskott.map((D, i) => D / (block[i].p * block[i].taw[t]));
  const egna = valen(plats, null, kan, m3, damm, antal, vanligt).filter((v, i) => i === 0 || medVal(v));
  const planens = valen(kvot.map((x, i) => x * block[i].krHa), kvot.map((x, i) => x > gr[i]), kan, m3, damm, antal)[0];
  // Högst sex: hjärnans fem första och planens eget, om det inte redan är med
  const val = egna.slice(0, 6).some((v) => nyckel(v) === nyckel(planens)) || !medVal(planens) ? egna.slice(0, 6) : [...egna.slice(0, 5), planens];
  const planensVal = val.findIndex((v) => nyckel(v) === nyckel(planens));
  const p = bada ? provaBada(f, lage, fl, damm, val, planensVal, kom) : prova(f, lage, fl, damm, val, kom);
  const mer = { ...(bada ? { grund: p.grund, planensVal } : {}), raknat: true, val: p.tal.map((x, i) => ({ nummer: val[i], ...x })) };
  mer.osakerhet = osakerheten(f, p.kr, p.val, lage, granser);
  if (p.val === 0) return svar(bas, mer);
  const nytt = medVal(val[p.val]), valda = new Set(val[p.val]);
  // Det som gränserna stoppade är fortfarande stoppat, och det som inte får plats i det nya valet väntar
  const kvar = [...bas.val, ...bas.vantar].filter((x) => !valda.has(x.nummer)).map(({ nummer, namn }) => ({ nummer, namn }));
  return svar({ ...bas, ...nytt, struket: bas.struket.filter((x) => !valda.has(x.nummer)), vantar: kvar, okant: granser ? unika([...nytt.okant, ...bas.okant]) : null },
    { ...mer, bytt: true });
}

const unika = (okant) => [...new Map(okant.map((x) => [`${x.grans}|${x.nummer}|${x.text}`, x])).values()];

/** rad() i samma form som radMedGranser(). */
function utanGranser(h, r, natt = r.natt) {
  const rader = (nummer) => nummer.map((i) => ({ nummer: i, namn: h.block[i].namn, m3: h.block[i].m3 }));
  return { natt, block: r.block, regnavdrag: r.regnavdrag, val: rader(natt), struket: [], vantar: [], okant: null, stoppa: [] };
}

// ---------- i ord

const lista = (a) => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} och ${a.at(-1)}`);

/** Som forklara(), men för svaret från framat(). Har rådet bytts är framåträkningen själva orsaken, och då är orsaker tom: talen
 *  finns i svar.framat. osakert och mat gäller alltid rådet som visas: från osakerheten() när framåträkningen gjordes, annars från sakerhet(). */
export function forklaraFramat(f, lage, svar, granser = null, { fel = lage.fel ?? null, farFraga = null } = {}) {
  const { raknat, bytt, vanligt, val, ar, lasAvDammen } = svar.framat, { block } = f.h, osakerhet = utanFraga(svar.framat.osakerhet, farFraga);
  const dammen = lasAvDammen ? [{ kod: "las_av_dammen", nummer: null, text: "Läs av dammen: vattnet börjar ta slut, och vi vet inte säkert hur mycket som är kvar." }] : [];
  if (!bytt) {
    const vanlig = forklara(f.h, { ...lage, vantatRegn3: null }, granser, { fel, saker: raknat ? osakerhet : null, farFraga });
    if (!raknat) return { ...vanlig, mer: [...vanlig.mer, ...dammen] };
    return { ...vanlig, mer: [...vanlig.mer, { kod: "framat", nummer: null, text: `Vi räknade också resten av säsongen med väder från ${ar} år, och inget annat val i kväll var tydligt bättre.` }, ...dammen] };
  }
  const namn = (a) => lista(a.map((i) => block[i].namn)), nya = svar.val.map((v) => v.nummer), bort = vanligt.filter((i) => !nya.includes(i));
  const { bastaAr } = val.find((v) => nyckel(v.nummer) === nyckel(nya));
  const radet = nya.length ? `Vattna ${namn(nya)} i natt${bort.length ? ` och låt ${namn(bort)} vänta` : ""}` : `Vattna inte i natt, låt ${namn(bort)} vänta`;
  // Med båda reglerna kan rådet vara bättre i medel utan att vara bättre de flesta år
  const utfall = svar.framat.grund && 2 * bastaAr <= ar ? "i genomsnitt blev det bättre så" : `det blev bättre så i ${bastaAr} av dem`;
  const text = `${radet}: vi räknade resten av säsongen med väder från ${ar} år, och ${utfall}.`;
  const mer = [{ kod: "framat", nummer: null, text: vanligt.length ? `Utan att räkna framåt hade rådet varit att vattna ${namn(vanligt)}.` : "Utan att räkna framåt hade rådet varit att inte vattna." }];
  for (const x of svar.struket) mer.push({ kod: "struket", nummer: x.nummer, text: `${x.namn} vill ha vatten men kan inte få det: ${x.skal[0].text}` });
  const jamnt = jamntText(osakerhet.mat === null ? null : block[osakerhet.mat].namn);
  return { val: nya, text: `${text} ${jamnt}`, mer: [...mer, ...dammen], osakert: osakerhet.osakert, mat: osakerhet.mat, orsaker: [], okant: svar.okant };
}

/** Ska gården läsa av dammen? När vattnet kan ta slut inom någon natt och vi inte vet hur mycket som finns: två spridningar mer eller mindre avgör
 *  om det räcker till en natts vattning. Tar det slut på pappret slutar hjärnan vattna, även om det finns vatten kvar.
 *  lage.dammFel kommer från lage.mjs. Saknas det räknas 8 procent. Direkt efter en avläsning är felet litet, och då frågas inte igen. */
export function borLasaAvDammen(h, lage, anvandbart = lage.damm) {
  const t = lage.dag, m3 = h.block.filter((b) => b.far.slice(t).includes(true)).map((b) => b.m3), fel = lage.dammFel ?? FEL.damm * lage.damm;
  return m3.length > 0 && anvandbart - 2 * fel < h.gard.maskiner * Math.max(...m3) && 2 * fel > 0.25 * Math.min(...m3);
}
