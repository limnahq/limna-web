import { BOT, stark, blandat, slumpgroda, ordergrodor, bastaOrder, enGroda } from './botar.js';
const platt = G => { const m = G.flytt.flat().filter(x => x > 0), a = m.reduce((x, y) => x + y, 0) / m.length; return { flytt: G.flytt.map((r, i) => r.map((_, j) => i === j ? 0 : a)) }; };
const slumpO = (c, nar) => c.o[nar ? 1 : 0][Math.floor(c.r() * 3)], forstaO = (c, nar) => c.o[nar ? 1 : 0][0];
export const V = {
  stark: () => stark(),
  nyborjare: () => BOT.torrast(slumpgroda, forstaO),
  torrast: () => BOT.torrast(ordergrodor, bastaOrder),
  torrastFacit: () => stark({ nattbot: BOT.torrast() }),
  torrast2Facit: () => stark({ nattbot: BOT.torrast2() }),
  girig: () => BOT.girig(ordergrodor, bastaOrder),
  order: BOT.order,
  // ablationer
  '-rutt': () => stark({ rutt: false, tro: platt }),
  '-ordning': () => stark({ rutt: false }),
  '-dos': () => stark({ doser: [20] }),
  '-vila': () => stark({ tro: G => ({ vila: 0 }) }),
  '-prognos': () => stark({ blind: true }),
  '-order': () => stark({ ordern: 'ingen' }),
  '~order': () => stark({ ordern: 'slump' }),
  '-groda': () => stark({ grodor: slumpgroda }),
  '~groda': () => stark({ grodor: blandat }),
  '-kaffe': () => stark({ maxStopp: 1 }),
  '-blom': () => stark({ tro: G => ({ bf: 1, g: G.g.map(g => ({ ...g, sens: g.sens * (1 + (G.bf - 1) * (g.blom[1] - g.blom[0]) / g.d) })) }) }),
  '-omplan': () => stark({ omplan: false }),
  '-boj': () => stark({ dammfel: .35 }),
};
for (const g of [0, 1, 2, 3, 4]) V['en:' + g] = () => stark({ till: [g, 1] });
V.x4 = () => stark({ iterM: 6400, iterD: 1800, iterO: 7200 });
V.x4s6 = () => stark({ iterM: 6400, iterD: 1800, iterO: 7200, ns: 6 });
V.x2 = () => stark({ iterM: 3200, iterD: 900, iterO: 3600 });
V.t150 = () => stark({ iterM: 1600, iterD: 450, iterO: 1800, ns: 2 });
export const KORT = ['stark','nyborjare','torrast','torrastFacit','order','-rutt','-ordning','-dos','-vila','-prognos','-order','~order','-groda','~groda','-kaffe','-omplan'];
export const MONO = ['stark','en:0','en:1','en:2','en:3','en:4'];
