// Från i går till i kväll: räknar fram underskott och damm varje dag, med osäkerheten. Inga beroenden.
// Samma svar som hjarna/lage.py, där metoden är beskriven (tests/test_hjarna_lage.py jämför dem).
//
// h kommer från forbered() i hjarna.mjs. Läget är rena tal och listor, så det kan sparas som JSON till nästa kväll:
//   let lage = borja(h, damm);                                        // kvällen före 1 april
//   lage = nasta(h, lage, { et0, regn, vattnat: [mm ur maskinen per block] });   // varje kväll, för dygnet som gått
//   lage = mat(h, lage, blockets nummer, mm);                         // när någon har mätt
//   rad(h, lage);  sakerhet(h, lage, granser, lage.fel);
// Börjar gården senare på säsongen körs dagarna sedan 1 april först. Ett värde som är null eller saknas är okänt. Det
// räknas aldrig som noll: läget blir osäkrare, och dagen hamnar i lage.saknade.
import { steg } from "./provsida/sasong.mjs";
import { natterFor } from "./hjarna.mjs";
import { jordensFel } from "./sakerhet.mjs";

export const FEL = { kc: 0.1, jord: 0.12, regn: 0.15, damm: 0.08, underskott: Math.sqrt(0.05), fast: 0.8 };
export const SAKNAS = { et0: 1.0, regn: 4.6 };

const summa = (x) => x.reduce((a, b) => a + b, 0);
const rot = (x) => Math.sqrt(Math.max(x, 0));
const byt = (lista, i, x) => lista.map((y, j) => (j === i ? x : y));

/** Talet, eller null om det inte är känt. Allt annat är ett fel. */
function tal(x, vad) {
  if (x === null || x === undefined) return null;
  if (typeof x !== "number" || !Number.isFinite(x) || x < 0) throw new Error(`${vad} ska vara ett tal, minst 0, eller tomt om det inte är känt.`);
  return x;
}

function kant(x, vad) {
  if (tal(x, vad) === null) throw new Error(`${vad} saknas.`);
  return x;
}

/** Lägger till det som rad() och sakerhet() behöver, och osäkerheten för grödor som börjar i dag. */
function klart(h, lage, startfel) {
  const t = lage.dag;
  h.block.forEach((b, i) => {
    if (b.kc[t] > 0 && !(t > 0 && b.kc[t - 1] > 0)) lage.P[i][0][0] = (startfel * b.p * b.taw[t]) ** 2;
  });
  return { ...lage, regn7: summa(lage.regn), fel: felen(h, lage) };
}

/** Osäkerheten i varje blocks underskott som andel av stressgränsen, som sakerhet() vill ha den. */
const felen = (h, { dag, P }) => h.block.map((b, i) => rot(P[i][0][0]) / Math.max(b.p * b.taw[Math.min(dag, b.taw.length - 1)], 1e-9));

export function borja(h, damm, startfel = FEL.underskott) {
  // Felet i jorden är blockets eget om gården har ett jordprov (jordFel från gard.mjs)
  const v = h.block.map((b) => [0, FEL.kc, jordensFel(b), FEL.regn, 1].map((x) => x * x));
  return klart(h, {
    dag: 0, underskott: h.block.map(() => 0), k: h.block.map(() => [0, 0, 0, 0]),
    P: v.map((w) => w.map((x, i) => w.map((_, j) => (i === j ? x : 0)))),
    damm: kant(damm, "Dammens volym"), dammFel: damm * FEL.damm, regn: [], saknade: [],
  }, startfel);
}

/** Nattens vattning i mm ur maskinen per block, som [väntat, spridning]. Är den okänd räknas den som varannan natt, men inte fler
 *  fält än maskinerna hinner. Ett fält som inte får vattnas vattnades inte. */
export function vattningen({ gard, block }, t, vattnat) {
  const matt = block.map((_, i) => tal(vattnat?.[i], "vattnat"));
  const okand = block.map((b, i) => matt[i] === null && b.far[t]);
  const andel = Math.min(0.5, gard.maskiner / Math.max(okand.filter(Boolean).length, 1)), natt = (b) => gard.giva / (b.natter ?? 1);
  return { okand, M: matt.map((x, i) => (okand[i] ? [andel * natt(block[i]), Math.sqrt(andel * (1 - andel)) * natt(block[i])] : [x ?? 0, 0])) };
}

/** Från det gården har sagt till det som kom i natt, när ett block kan ta flera nätter.
 *  pagar = lage.pagar. paborjat = mm ur maskinen för hela blocket, per block: undefined = inte nämnt, null = okänt. Hela listan null = vi vet inget.
 *  Ett block som maskinen står på fortsätter av sig själv. Nämns det igen är det samma vattning, och 0 mm betyder att den avbröts.
 *  maskin = { blockets nummer: maskinens nummer } om det är känt. Ger { vattnat: till nasta(), pagar: till nästa kvälls läge, eller null }. */
export function natten({ gard, block }, pagar, paborjat, maskin = {}) {
  const nya = block.map(() => null), vattnat = block.map((b, i) => {
    const p = pagar?.[i], x = paborjat?.[i], fortsatt = (natter, mm, m) => { if (natter > 0) nya[i] = { natter, mm, maskin: m ?? null }; return mm; };
    if (p && x !== 0) return fortsatt(p.natter - 1, p.mm, p.maskin);
    if (!paborjat) return null;
    if (x === undefined || x === 0) return 0;
    const natter = natterFor(gard, b.ha, tal(x, "vattnat") ?? gard.giva);
    return x === null && natter === 1 ? null : fortsatt(natter - 1, (x ?? gard.giva) / natter, maskin[i]);
  });
  return { vattnat, pagar: nya.some(Boolean) ? nya : null };
}

export function nasta(h, lage, { et0, regn, vattnat } = {}, startfel = FEL.underskott) {
  const t = lage.dag, { gard, block, modell } = h;
  if (t >= modell.klimat_et0.length) throw new Error("Säsongen är slut.");
  if (vattnat && vattnat.length !== block.length) throw new Error(`vattnat ska ha ett tal för vart och ett av gårdens ${block.length} block.`);
  const saknade = [...lage.saknade];
  const varde = (x, namn, normalt) => {
    if (tal(x, namn) !== null) return [x, 0];
    saknade.push({ dag: t, vad: namn });
    return [normalt, SAKNAS[namn]];
  };
  const E = varde(et0, "et0", modell.klimat_et0[t]), R = varde(regn, "regn", modell.klimat_regn[t]);
  const { okand, M } = vattningen(h, t, vattnat);
  okand.forEach((x, i) => { if (x) saknade.push({ dag: t, vad: "vattnat", block: i }); });

  const P = [], underskott = block.map((b, i) => {
    const [k, w, r] = lage.k[i], P0 = lage.P[i];
    const dygn = (x) => steg(x[0], x[4], x[5] * Math.exp(x[3]), x[6] * gard.verkningsgrad, b.kc[t] * Math.exp(x[1]), b.taw[t] * Math.exp(x[2]), b.p)[0];
    const mitt = [lage.underskott[i], k, w, r, E[0], R[0], M[i][0]];
    const sd = [0, 1, 2, 3].map((j) => rot(P0[j][j])).concat(E[1], R[1], M[i][1]);
    const lut = mitt.map((x, j) => {
      const a = j >= 1 && j <= 3 ? x - sd[j] : Math.max(x - sd[j], 0), c = x + sd[j];
      return c > a ? (dygn(byt(mitt, j, c)) - dygn(byt(mitt, j, a))) / (c - a) : 0;
    });
    const aP = P0.map((_, j) => summa([0, 1, 2, 3].map((n) => lut[n] * P0[n][j])));
    const ny = P0.map((rad) => [...rad]);
    aP.forEach((x, j) => { ny[0][j] = ny[j][0] = x; });
    ny[0][0] = summa([0, 1, 2, 3].map((n) => lut[n] * aP[n])) + summa([4, 5, 6].map((n) => (lut[n] * sd[n]) ** 2));
    P.push(ny);
    return dygn(mitt);
  });
  return klart(h, {
    dag: t + 1, underskott, k: lage.k, P, saknade, regn: [...lage.regn, R[0]].slice(-7),
    damm: Math.max(lage.damm - summa(M.map(([mm], i) => mm * 10 * block[i].ha)), 0),
    dammFel: Math.sqrt(lage.dammFel ** 2 + summa(M.map(([, s], i) => (s * 10 * block[i].ha) ** 2))),
  }, startfel);
}

/** En nolla säger bara "högst noll", se _nolla() i hjarna/lage.py. Ger [sänkning, andel av minskningen i varians]. */
function nolla(a) {
  if (a < -3) return [-a, 1];
  const tathet = Math.exp((-a * a) / 2) / Math.sqrt(2 * Math.PI), u = 1 / (1 + 0.2316419 * Math.abs(a));
  const svans = tathet * u * (0.31938153 + u * (-0.356563782 + u * (1.781477937 + u * (-1.821255978 + u * 1.330274429))));
  const sank = tathet / (a > 0 ? 1 - svans : svans);
  return [sank, sank * (sank + a)];
}

/** Det en mätning i kväll väntas visa, i mm, och spridningen runt det: lägets fel och provets fel ihop, som i mat(). */
export function vantad(h, lage, i, { fel = FEL.underskott, fast = FEL.fast } = {}) {
  const b = h.block[i], s = fel * b.p * b.taw[lage.dag], hm = s * Math.sqrt(fast), P = lage.P[i];
  return { mm: lage.underskott[i] + hm * lage.k[i][3], sd: rot(P[0][0] + 2 * hm * P[0][4] + hm * hm * P[4][4] + s * s * (1 - fast)) };
}

/** En mätning i kväll i ett block. fel: spridningen som andel av stressgränsen (0 = exakt). fast: hur stor del av
 *  variansen som är samma varje gång mätaren används (0 = en ny oberoende provtagning). */
export function mat(h, lage, i, mm, { fel = FEL.underskott, fast = FEL.fast } = {}) {
  const b = h.block[i], t = lage.dag;
  if (!b) throw new Error(`Block ${i} finns inte.`);
  kant(mm, "Mätningen");
  kant(fel, "Mätningens fel");
  if (!(fast >= 0 && fast <= 1)) throw new Error("fast ska vara mellan 0 och 1.");
  if (!(b.kc[t] > 0)) throw new Error(`${b.namn ?? "Fältet"} har ingen gröda den här dagen.`);
  const s = fel * b.p * b.taw[t], hm = s * Math.sqrt(fast), P0 = lage.P[i];
  const Ph = P0.map((rad) => rad[0] + rad[4] * hm);
  const S = Ph[0] + hm * Ph[4] + s * s * (1 - fast);
  const K = S > 0 ? Ph.map((x) => x / S) : [1, 0, 0, 0, 0];
  let skillnad = mm - lage.underskott[i] - hm * lage.k[i][3], andel = 1;
  if (mm === 0 && s > 0) {
    const [sank, a] = nolla(skillnad / Math.sqrt(S));
    [skillnad, andel] = [-sank * Math.sqrt(S), a];
  }
  const k = lage.k[i].map((x, j) => x + K[j + 1] * skillnad);
  const D = Math.min(Math.max(lage.underskott[i] + K[0] * skillnad, 0), b.taw[t] * Math.exp(k[1]));
  const ny = { ...lage, underskott: byt(lage.underskott, i, D), k: byt(lage.k, i, k),
    P: byt(lage.P, i, P0.map((rad, r) => rad.map((x, j) => x - K[r] * Ph[j] * andel))) };
  return { ...ny, fel: felen(h, ny) };
}

/** En avläsning av dammen. fel som andel av volymen. */
export function matDamm(lage, m3, fel = FEL.damm) {
  const V = lage.dammFel ** 2, R = (kant(fel, "Avläsningens fel") * kant(m3, "Dammens volym")) ** 2, K = V + R > 0 ? V / (V + R) : 1;
  return { ...lage, damm: lage.damm + K * (m3 - lage.damm), dammFel: rot((1 - K) * V) };
}
