// Bron i en Web Worker, så att appen inte fryser medan hjärnan räknar och inte blir tom om en av hjärnans filer saknas. Används så här: APPKOPPLING.md.
//   in   { nr, state: { config, log }, kvall, extra, sparat }
//   ut   { nr, kvall, visa, sparat, raknatOm } eller { nr, kvall, fel }. nr är anropets nummer: ett svar med ett äldre nummer än det senaste ska kastas
import { kvallIAppen } from "./appbro.mjs";
import { kvallsrad } from "./kvallsrad.mjs";

const FILER = { modell: "../modeller/v7_alla.json", konstanter: "../data/konstanter.json", framat: "../data/framat.json" };
const hamta = async (fil) => { const r = await fetch(new URL(fil, import.meta.url)); if (!r.ok) throw new Error(`${fil} gick inte att hämta (${r.status}).`); return r.json(); };
let underlag = null;
/** Hämtas en gång. Gick det inte försöker vi igen nästa gång. */
const filerna = () => (underlag ??= Promise.all(Object.entries(FILER).map(async ([k, fil]) => [k, await hamta(fil)])).then(Object.fromEntries).catch((e) => { underlag = null; throw e; }));

globalThis.onmessage = async ({ data: { nr, state, kvall, extra, sparat } }) => {
  try {
    globalThis.postMessage({ nr, kvall, ...kvallIAppen({ kvallsrad, underlag: await filerna(), state, kvall, extra, sparat }) });
  } catch (e) {
    globalThis.postMessage({ nr, kvall, fel: String(e?.message ?? e) });
  }
};
