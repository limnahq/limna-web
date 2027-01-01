// Vad gårdens fasta plan och "torrast först" hade valt i kväll, bredvid hjärnans råd (K24, provplan_2027.md). Inga beroenden. Bara till jämförelsen:
// det här är aldrig ett råd och ska inte visas för gården under skuggläget.
//
// SAMMA LÄGE som hjärnan ser, samma gränser (granska() i granser.mjs) och samma nätter per fält. Fälten har fått det vatten som lantbrukaren gav, så varje
// kväll svarar på "vad hade de gjort härifrån", inte på hur säsongen hade blivit om planen hade fått styra.
//   plan      fältets underskott mot stressgränsen ska vara över planens gräns för grödan, sedan mest kronor i fara först. Som matning_jord.regel
//   torrast   fältet ska vara torrare än stressgränsen, och det torraste går först. Den använder varken pris eller väder
// PLANEN VÄLJS EN GÅNG, före säsongen, och fryses: { potatis: 1.25, … } = gränsen per gröda. valjPlanen() tar den av planerna i data.planer som är billigast
// i framåträkningens scenarier, alltså med gårdens uppgifter och tidigare års väder men aldrig årets.
import { forberedFramat } from "./framat.mjs";
import { granska } from "./granser.mjs";

/** Den fasta planen för säsongen, gränsen per gröda. En gröda som räknas som en annan står också med, under sitt riktiga namn och med den andras gräns. damm = m3 den 1 april. Samma val som framåträkningen själv gör. Tar någon sekund. */
export function valjPlanen(h, data, damm) {
  const f = forberedFramat(h, data, { damm }), { plan } = f;
  const per = Object.fromEntries(Object.entries(f.data.grodor).map(([namn, g]) => [namn, plan[g.nummer]]));
  for (const b of h.block) if (b.raknasSom) per[b.groda] = per[b.raknasSom];
  return per;
}

/** Ett fel om planen inte har en gräns för varje gröda på gården. */
export function kollaPlanen(h, plan) {
  if (!plan || typeof plan !== "object" || Array.isArray(plan)) throw new Error("plan ska vara gränsen per gröda, som { potatis: 1 }.");
  for (const b of h.block) if (!(typeof plan[b.groda] === "number" && Number.isFinite(plan[b.groda]) && plan[b.groda] > 0)) throw new Error(`plan: gränsen för ${b.groda} saknas.`);
}

/** { plan: [blockens nummer i ordning] eller null, torrast: [nummer] }. block = det som radMedGranser() eller framat() lämnar, för kvällens läge. */
export function jamfor(h, lage, block, granser, plan = null) {
  const valj = (poang) => granska(block.map((b, i) => ({ ...b, poang: h.block[i].far[lage.dag] && !b.saknas && !b.pagar ? poang(b.kvot, h.block[i]) : 0 })), lage.damm, h.gard.maskiner, granser).val.map((v) => v.nummer);
  if (plan) kollaPlanen(h, plan);
  return { plan: plan && valj((kvot, b) => (kvot > plan[b.groda] ? kvot * b.krHa : 0)), torrast: valj((kvot) => (kvot > 1 ? kvot : 0)) };
}
