// Crop and soil tables. Starting values, meant to be calibrated per farm.
//
// kc:      [initial, mid-season, end] crop coefficients (FAO-56, table 12)
// stages:  length in days of [initial, development, mid-season, late] (FAO-56, table 11)
// rootMax: maximum effective rooting depth in metres (FAO-56, table 22)
// p:       depletion fraction, the share of TAW the crop can use without stress (FAO-56, table 22)
// ky:      yield response factor (FAO-33)
// seasonEtc: typical crop water use over a whole season, mm. Used to put a
//            short dry spell in proportion to the season when estimating yield loss.
// yieldTHa / priceKrT: example yield and price, overridden per field and by the price source.
// choice:  what the crop is called where it is picked, when that differs from its name.
//
// perennial: stands from year to year, so its days count from 1 April and not from sowing.
// dryMatter: yield and price are per ton of dry matter.
// note:    a line shown where the crop is picked, when the model fits it badly.
//
// hostraps and everything below it: from FAO-56 and Swedish and Danish sources, partly our own estimates.
// seasonEtc is their kc times ET0 in Skåne, median of 2000-2026.
// The keys are saved in people's farms: never rename or remove one.

export const CROPS = {
  potatis: {
    name: 'Potatis', kc: [0.5, 1.15, 0.75], stages: [25, 30, 45, 30],
    rootMax: 0.5, p: 0.35, ky: 1.1, seasonEtc: 450, yieldTHa: 40, priceKrT: 2600, irrigated: true,
  },
  varkorn: {
    name: 'Vårkorn', kc: [0.3, 1.15, 0.25], stages: [20, 25, 60, 30],
    rootMax: 1.0, p: 0.55, ky: 1.15, seasonEtc: 400, yieldTHa: 5.5, priceKrT: 1900, irrigated: false,
  },
  hostvete: {
    name: 'Höstvete', kc: [0.7, 1.15, 0.25], stages: [160, 75, 75, 25],
    rootMax: 1.5, p: 0.55, ky: 1.05, seasonEtc: 480, yieldTHa: 7.5, priceKrT: 2200, irrigated: false,
  },
  raps: {
    name: 'Raps (vårsådd)', choice: 'Vårraps', kc: [0.35, 1.1, 0.35], stages: [25, 35, 45, 25],
    rootMax: 1.0, p: 0.6, ky: 1.0, seasonEtc: 400, yieldTHa: 2.5, priceKrT: 5200, irrigated: false,
  },
  sockerbetor: {
    name: 'Sockerbetor', kc: [0.35, 1.2, 0.7], stages: [50, 40, 50, 40],
    rootMax: 1.0, p: 0.55, ky: 1.0, seasonEtc: 550, yieldTHa: 70, priceKrT: 327, irrigated: true, // price: the contract for 2027
  },
  gronsaker: {
    name: 'Grönsaker (morot)', choice: 'Andra, räknas som morot', kc: [0.7, 1.05, 0.95], stages: [30, 40, 60, 20],
    rootMax: 0.5, p: 0.35, ky: 1.0, seasonEtc: 400, yieldTHa: 55, priceKrT: 3200, irrigated: true,
  },
  // Sown in August. The source counts from 1 April with 10 days left of the first stage, here from sowing on 8 August.
  // Yield: normal yield in Skåne, price from Länsstyrelsen's 2026 calculations.
  hostraps: {
    name: 'Höstraps', kc: [0.7, 1.1, 0.35], stages: [246, 25, 50, 25],
    rootMax: 0.9, p: 0.55, ky: 0.95, seasonEtc: 320, yieldTHa: 3.4, priceKrT: 5000, irrigated: false,
  },
  // Yield: what a large farm can sell. Price: mean of what growers were paid in 2017 and 2018, the latest found
  // Old, so the farmer's own price matters more here.
  lok: {
    name: 'Lök', kc: [0.7, 1.05, 0.75], stages: [15, 30, 60, 35],
    rootMax: 0.4, p: 0.3, ky: 1.1, seasonEtc: 430, yieldTHa: 48, priceKrT: 2650, irrigated: true,
  },
  morotter: {
    name: 'Morötter', kc: [0.7, 1.05, 0.95], stages: [25, 35, 55, 25],
    rootMax: 0.6, p: 0.35, ky: 0.82, seasonEtc: 410, yieldTHa: 56, priceKrT: 6330, irrigated: true,
  },
  // FAO-56, Denmark. Yield: Sweden 2026. Price: middle of what the crop has been worth.
  starkelsepotatis: {
    name: 'Stärkelsepotatis', kc: [0.5, 1.12, 0.75], stages: [30, 35, 50, 30],
    rootMax: 0.5, p: 0.35, ky: 1.1, seasonEtc: 420, yieldTHa: 41.5, priceKrT: 980, irrigated: true,
  },
  // FAO-56, shortened to 90 days. Yield: Sweden 2019. Price and days guessed.
  farskpotatis: {
    name: 'Färskpotatis', kc: [0.5, 1.12, 0.9], stages: [25, 30, 25, 10],
    rootMax: 0.4, p: 0.35, ky: 1.1, seasonEtc: 230, yieldTHa: 21.5, priceKrT: 6000, irrigated: true,
  },
  // FAO-56. Yield: Sweden 2019. Price: 2017 and 2018, picking not taken off. Ky and days guessed.
  jordgubbar: {
    name: 'Jordgubbar', kc: [0.4, 0.85, 0.75], stages: [25, 30, 60, 35],
    rootMax: 0.25, p: 0.2, ky: 1.0, seasonEtc: 350, yieldTHa: 6.8, priceKrT: 35800, irrigated: true,
    perennial: true, note: 'Räknat för spridare, inte för droppslang.',
  },
  // FAO-56, FAO-33. Yield: Sweden 2017. Price: mean of 2017 and 2018. Days guessed.
  vitkal: {
    name: 'Vitkål', kc: [0.7, 1.05, 0.95], stages: [32, 47, 39, 12],
    rootMax: 0.65, p: 0.45, ky: 0.95, seasonEtc: 370, yieldTHa: 48, priceKrT: 4260, irrigated: true,
  },
  // FAO-56, Ky as for cabbage. Yield and price are for cauliflower, 2017 and 2018: broccoli gives half as much at twice the price.
  blomkal: {
    name: 'Blomkål och broccoli', kc: [0.7, 1.05, 0.95], stages: [22, 30, 26, 10],
    rootMax: 0.55, p: 0.45, ky: 0.95, seasonEtc: 280, yieldTHa: 17.5, priceKrT: 8400, irrigated: true,
  },
  // FAO-56. One planting of iceberg. Yield: 2017, price: mean of 2017 and 2018. Ky and days guessed.
  sallat: {
    name: 'Sallat', kc: [0.7, 1.0, 0.95], stages: [18, 25, 15, 7],
    rootMax: 0.4, p: 0.3, ky: 1.0, seasonEtc: 200, yieldTHa: 23.5, priceKrT: 7440, irrigated: true,
  },
  // FAO-56, Ky as for sugar beets. Price guessed: before washing and packing. Days guessed.
  rodbetor: {
    name: 'Rödbetor', kc: [0.5, 1.05, 0.95], stages: [25, 40, 30, 15],
    rootMax: 0.7, p: 0.5, ky: 1.0, seasonEtc: 310, yieldTHa: 48, priceKrT: 1100, irrigated: true,
  },
  // FAO-56, mean over the cuts. Yield: between normal and intensive. Price guessed, as bought feed. Ky from FAO-33, not for ley.
  slattervall: {
    name: 'Slåttervall', kc: [0.95, 1.0, 1.0], stages: [10, 20, 130, 20],
    rootMax: 0.6, p: 0.6, ky: 1.1, seasonEtc: 530, yieldTHa: 8, priceKrT: 1800, irrigated: false,
    perennial: true, dryMatter: true, note: 'Räknas som en gröda hela säsongen, inte skörd för skörd.',
  },
  // FAO-56, grazed in turns. Yield: between normal and intensive. Price guessed. Ky as for slattervall.
  betesvall: {
    name: 'Betesvall', kc: [0.4, 0.95, 0.85], stages: [10, 20, 130, 20],
    rootMax: 0.5, p: 0.6, ky: 1.1, seasonEtc: 480, yieldTHa: 7, priceKrT: 1200, irrigated: false,
    perennial: true, dryMatter: true,
  },
  // For silage. FAO-56, Denmark. Yield: Swedish calculation. Price guessed. Ky is for grain (FAO-33).
  majs: {
    name: 'Majs', kc: [0.3, 1.15, 0.6], stages: [30, 40, 50, 25],
    rootMax: 0.9, p: 0.55, ky: 1.25, seasonEtc: 370, yieldTHa: 12, priceKrT: 1700, irrigated: false,
    dryMatter: true,
  },
  // Cereals, peas, beans and linseed: FAO-56 and Denmark, normal yield in Skåne where there is one,
  // price from Länsstyrelsen's calculations for 2026 (linseed 2025).
  // Ky for wheat.
  havre: {
    name: 'Havre', kc: [0.3, 1.1, 0.25], stages: [25, 22, 45, 20],
    rootMax: 0.9, p: 0.55, ky: 1.15, seasonEtc: 300, yieldTHa: 4.9, priceKrT: 1590, irrigated: false,
  },
  // The autumn-sown cereals count from sowing in mid-September, seasonEtc from 1 April. Ky borrowed from winter wheat.
  hostkorn: {
    name: 'Höstkorn', kc: [0.7, 1.1, 0.25], stages: [208, 25, 45, 25],
    rootMax: 0.9, p: 0.55, ky: 1.0, seasonEtc: 290, yieldTHa: 6.8, priceKrT: 1690, irrigated: false,
  },
  // Price for bread wheat.
  varvete: {
    name: 'Vårvete', kc: [0.3, 1.1, 0.3], stages: [25, 25, 45, 25],
    rootMax: 0.9, p: 0.55, ky: 1.15, seasonEtc: 320, yieldTHa: 5, priceKrT: 2240, irrigated: false,
  },
  // Price for bread rye. Ky guessed.
  rag: {
    name: 'Råg', kc: [0.7, 1.1, 0.25], stages: [213, 30, 45, 30],
    rootMax: 0.9, p: 0.6, ky: 0.85, seasonEtc: 360, yieldTHa: 6.5, priceKrT: 1700, irrigated: false,
  },
  // Ky guessed.
  ragvete: {
    name: 'Rågvete', kc: [0.7, 1.1, 0.25], stages: [213, 30, 45, 30],
    rootMax: 0.9, p: 0.55, ky: 0.95, seasonEtc: 360, yieldTHa: 6.1, priceKrT: 1660, irrigated: false,
  },
  // Yield: Sweden. Ky guessed.
  oljelin: {
    name: 'Oljelin', kc: [0.35, 1.1, 0.25], stages: [25, 35, 50, 40],
    rootMax: 0.9, p: 0.5, ky: 0.9, seasonEtc: 390, yieldTHa: 1.7, priceKrT: 5400, irrigated: false,
  },
  arter: {
    name: 'Ärter', kc: [0.4, 1.15, 0.3], stages: [35, 25, 30, 20],
    rootMax: 0.7, p: 0.4, ky: 1.15, seasonEtc: 290, yieldTHa: 3.7, priceKrT: 3010, irrigated: false,
  },
  // Harvested green. Price and days guessed.
  konservarter: {
    name: 'Konservärter', kc: [0.5, 1.15, 1.1], stages: [15, 25, 35, 5],
    rootMax: 0.7, p: 0.35, ky: 1.15, seasonEtc: 260, yieldTHa: 4.5, priceKrT: 2500, irrigated: false,
  },
  // Yield: Sweden 2025. Ky for beans. Days guessed.
  akerbonor: {
    name: 'Åkerbönor', kc: [0.5, 1.15, 0.3], stages: [30, 35, 45, 30],
    rootMax: 0.6, p: 0.45, ky: 1.15, seasonEtc: 390, yieldTHa: 3.8, priceKrT: 3120, irrigated: false,
  },
  // FAO-56, Denmark. Yield: between the species. Price, Ky and days guessed.
  frovall: {
    name: 'Vall till frö', kc: [0.95, 1.05, 0.6], stages: [10, 25, 55, 25],
    rootMax: 0.6, p: 0.55, ky: 0.9, seasonEtc: 350, yieldTHa: 0.8, priceKrT: 15000, irrigated: false,
    perennial: true,
  },
};

/** The crops in the order and the groups they are picked from. */
export const CROP_GROUPS = [
  { name: 'Potatis och betor', crops: ['potatis', 'farskpotatis', 'starkelsepotatis', 'sockerbetor'] },
  { name: 'Grönsaker och bär', crops: ['lok', 'morotter', 'rodbetor', 'vitkal', 'blomkal', 'sallat', 'jordgubbar', 'gronsaker'] },
  { name: 'Spannmål', crops: ['hostvete', 'varvete', 'hostkorn', 'varkorn', 'havre', 'rag', 'ragvete'] },
  { name: 'Oljeväxter', crops: ['hostraps', 'raps', 'oljelin'] },
  { name: 'Ärter och bönor', crops: ['arter', 'konservarter', 'akerbonor'] },
  { name: 'Vall och foder', crops: ['slattervall', 'betesvall', 'majs', 'frovall'] },
];
export const cropChoice = (id) => CROPS[id].choice ?? CROPS[id].name;
/** What yield and price are counted in: 'ton', or 'ton ts' (torrsubstans) for the fodder crops. */
export const tonOf = (id) => (CROPS[id].dryMatter ? 'ton ts' : 'ton');

export const STAGE_NAMES = ['Etablering', 'Tillväxt', 'Full utveckling', 'Mognad', 'Skördemogen'];

// Volumetric water content at field capacity (fc) and wilting point (wp), m³/m³.
// Mid-range values per texture class from FAO-56, table 19.
export const SOILS = {
  sand: { name: 'Sand', fc: 0.12, wp: 0.045 },
  mo: { name: 'Mo', fc: 0.20, wp: 0.07 },
  lattlera: { name: 'Lättlera', fc: 0.29, wp: 0.13 },
  mellanlera: { name: 'Mellanlera', fc: 0.36, wp: 0.20 },
  styvlera: { name: 'Styv lera', fc: 0.42, wp: 0.27 },
  mull: { name: 'Mulljord', fc: 0.45, wp: 0.20 },
};

/**
 * Swedish texture class of arable topsoil from its make-up, in percent.
 * Classes not in SOILS yet fall back to the nearest one: very heavy clay (> 60 %)
 * counts as styv lera, and clayey sand or silt (5–15 % clay) as mo.
 * Returns null when there is not enough to go on.
 */
export function classFromTexture({ clayPct, sandPct, organicPct } = {}) {
  const has = (x) => typeof x === 'number' && Number.isFinite(x);
  if (has(organicPct) && organicPct > 20) return 'mull';
  if (!has(clayPct)) return null;
  if (clayPct >= 40) return 'styvlera';
  if (clayPct >= 25) return 'mellanlera';
  if (clayPct >= 15) return 'lattlera';
  if (clayPct >= 5) return 'mo';
  // Under 5 % clay: sand when sand dominates, else mo. Without the sand share, sand.
  return !has(sandPct) || sandPct >= 50 ? 'sand' : 'mo';
}
