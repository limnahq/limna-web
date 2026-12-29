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
// lok, morotter and hostraps: from FAO-56 and Swedish and Danish sources, partly our own estimates.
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
};

/** The crops in the order and the groups they are picked from. */
export const CROP_GROUPS = [
  { name: 'Potatis och betor', crops: ['potatis', 'sockerbetor'] },
  { name: 'Grönsaker', crops: ['lok', 'morotter', 'gronsaker'] },
  { name: 'Spannmål', crops: ['hostvete', 'varkorn'] },
  { name: 'Oljeväxter', crops: ['hostraps', 'raps'] },
];
export const cropChoice = (id) => CROPS[id].choice ?? CROPS[id].name;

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
