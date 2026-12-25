// Every number the rules use, in one place. No logic, no DOM.
// 1 giva = 20 mm on one field (2 ha) = 400 m3. Days are counted per season, 0..27.

export const GIVA = 400;                 // m3
export const M3_PER_MM = 20;             // 2 ha
export const DAYS = 28;

export const FIELD = {                   // order = the order the plan lists them
  hem:   { name: 'Storevång',    soil: 'lera' },
  stor:  { name: 'Fem tunnor',   soil: 'mo' },
  backe: { name: 'Kaninbacken',  soil: 'sand' },
  pil:   { name: 'Snoken',       soil: 'mo' },
  norr:  { name: 'Prästajorden', soil: 'lera' },
  sand:  { name: 'Mölleskiftet', soil: 'sand' },
  soder: { name: 'Tvisten',      soil: 'lera' },
  mosse: { name: 'Kärralyckan',  soil: 'mull' },
};
export const FIELD_IDS = Object.keys(FIELD);
export const START_FIELDS = ['hem', 'stor', 'backe', 'pil'];
export const YEAR1_OPENS = { hem: 0, stor: 0, backe: 1, pil: 3 };   // week the field is handed over in year 1

// hold = mm the root zone holds. roots = mm that reach the roots of a 0/10/20/30 mm run on a
// calm night. best = largest run that does not run off.
export const SOIL = {
  sand: { name: 'sand',     hold: 40,  roots: [0, 8, 12, 12], best: 10, hint: 'Rymmer lite. Små givor, ofta.' },
  mo:   { name: 'mo',       hold: 60,  roots: [0, 7, 16, 20], best: 20, hint: 'Snäll jord. 20 mm är lagom.' },
  lera: { name: 'lättlera', hold: 85,  roots: [0, 5, 14, 23], best: 30, hint: 'Rymmer mycket. Stora givor, sällan.' },
  mull: { name: 'mull',     hold: 110, roots: [0, 6, 15, 24], best: 30, hint: 'Håller vatten längst av alla.' },
};

// thirst mm/day at 21 degrees. dry = share of hold where drought begins. sens = points of potential
// lost per bone-dry day. window = days [from, to) when it hurts `CROP_RULES.window` times more.
// A crop is ripe weeks * 7 - 1 days after sowing: sown on a Monday it is ripe on a Sunday.
export const CROP = {
  korn:    { name: 'Vårkorn',    weeks: 2, thirst: 3.8, dry: 0.35, sens: 6,  window: [6, 10],  sensName: 'axgång',        kr: 1300, seed: 80,  ton: 11.4, level: 1, note: 'Klarar sig rätt bra själv' },
  morot:   { name: 'Morot',      weeks: 2, thirst: 5.0, dry: 0.40, sens: 8,  window: [1, 5],   sensName: 'groning',       kr: 2200, seed: 250, ton: 88,   level: 2, note: 'Känslig de första dagarna' },
  potatis: { name: 'Potatis',    weeks: 3, thirst: 6.5, dry: 0.50, sens: 7,  window: [8, 14],  sensName: 'knölsättning',  kr: 4000, seed: 450, ton: 62,   level: 3, note: 'Vill ha det jämnt' },
  sallad:  { name: 'Sallad',     weeks: 1, thirst: 6.0, dry: 0.45, sens: 12, window: [2, 6],   sensName: 'huvudbildning', kr: 900,  seed: 150, ton: 24,   level: 3, note: 'Snabb och törstig. Äts rå', raw: true },
  beta:    { name: 'Sockerbeta', weeks: 4, thirst: 4.5, dry: 0.32, sens: 5,  window: [12, 19], sensName: 'bladtillväxt',  kr: 3200, seed: 300, ton: 108,  level: 2, note: 'Lång väg till skörd' },
};
export const CROP_IDS = Object.keys(CROP);
export const CROP_RULES = {
  window: 3, mild: 0.2,                  // mild = share of the damage that comes as soon as it is dry at all
  floor: 40, top: 1.15,                  // never below 40 %; never dry = top harvest
  fine: 85, poor: 0.35,                  // from 85 % it sells at full price; at the floor a kilo fetches 35 % of that
  again: [1, 0.78, 0.6, 0.48, 0.4],       // price for the 1st, 2nd, ... harvest of the same crop in a season
  bare: 1.5,                             // mm/day from bare soil
  start: 0.7,                            // share of hold in spring
};

export const NIGHT = {
  leave: 15, start: 16, coffeeFrom: 16.5, end: 24, stop: 27,   // hours after 05:00: 20:00, 21:00, 21:30, 05:00, 08:00
  mmPerH: 5, cloggedMmPerH: 2.5,
};
export const MOVE = { hitch: 0.2, setUp: 0.4, speed: 28, rampExtra: 0.3 };    // hours, weighted tiles per hour
// Share of the water that lands: [night, day, minus when it blows over 3 m/s]
export const EFFICIENCY = { kanon: [0.88, 0.80, 0.15], ramp: [0.90, 0.86, 0], dropp: [0.93, 0.93, 0] };
export const WINDY = 3;

export const POND = {
  cap: 14, deepCap: 18, start: 10.5,     // givor
  minSpring: 0.75, winter: 7,            // at least three quarters full every spring; what a winter adds
  fill: 1.25, fillMax: 600,              // givor on a rest night; never more than 600 m3
  evap: 28, evapHot: 20, rainPerMm: 8,   // m3/day, extra over 24 degrees, m3 per mm of rain
  shelter: 0.45,                         // tradrida: share of the evaporation that is left
  span: 6, gaugeSpan: 3,                 // width of the guess without a buoy, and with a staff gauge
};
export const ALGAE = {
  grow: 9, from: 20, per: 6, base: 1.5, fade: 3, rain: 8,      // index points per day, see core.js
  bloom: 50, clear: 42, clog: 70, edge: 0.5, aerator: 6,
  rawLoss: 0.25, drip: 0.4,              // raw crops lose this share of their price per run; what is left of a drip run
};
export const COFFEE = 3;

// weather: p = chance of rain per day, mm = mean when it rains, T = mean temperature, windN/windD = share of
// windy nights/days, heat = [earliest day, latest day, length]. stream = first day the stream is closed.
export const YEAR = {
  1: { name: 'Gissningen',         weather: { p: 0.20, mm: 13, T: 20, windN: 0.22, windD: 0.45, heat: [[15, 18, 5]] }, stream: 99, algae: 5,  crops: ['korn', 'potatis', 'morot', 'sallad'] },
  2: { name: 'Fyra i en eka',      weather: { p: 0.17, mm: 13, T: 21, windN: 0.30, windD: 0.45, heat: [[11, 16, 5]] }, stream: 99, algae: 5,  crops: CROP_IDS },
  3: { name: 'Stoppet',            weather: { p: 0.11, mm: 11, T: 21, windN: 0.33, windD: 0.45, heat: [[15, 19, 4]] }, stream: 7,  algae: 5,  crops: CROP_IDS },
  4: { name: 'Den gröna sommaren', weather: { p: 0.13, mm: 12, T: 25, windN: 0.08, windD: 0.18, heat: [[5, 8, 5], [16, 20, 4]] }, stream: 99, algae: 28, crops: CROP_IDS },
  5: { name: 'Den stora torkan',   weather: { p: 0.05, mm: 10, T: 24, windN: 0.33, windD: 0.50, heat: [[5, 8, 5], [16, 19, 6]] }, stream: 7,  algae: 8,  crops: CROP_IDS },
};
export const START_KR = 600;

// Orders: how many harvests, how good, when, and what it pays on top of the ordinary price.
export const ORDER = {
  levels: [
    { harvests: 1, pct: 55, share: 0.25 },
    { harvests: 2, pct: 70, share: 0.40 },
    { harvests: 2, pct: 85, share: 0.55 },
  ],
};

// Three goals a year, one drop each: two sums and one kept promise.
export const GOALS = {
  1: { low: 6500,  high: 11000 },
  2: { low: 10000, high: 17000 },
  3: { low: 9000,  high: 16000 },
  4: { low: 11000, high: 19000 },
  5: { low: 9000,  high: 16000 },
};

// The winter catalogue. from = first winter it can be bought (winter 1 comes after year 1).
export const SHOP = {
  vatten: {
    name: 'Vatten', items: {
      kantzon:  { name: 'Kantzon', kr: 700, desc: 'Gräs längs kanten fångar näringen innan den når vattnet.', effect: 'Alger växer hälften så fort' },
      tradrida: { name: 'Trädridå', kr: 900, desc: 'Ger lä. Vattnet stannar i dammen i stället för att bli moln åt någon annan.', effect: 'Halva avdunstningen' },
      luftare:  { name: 'Luftare', kr: 1300, desc: 'Bubblar syre från botten. Låter som ett akvarium. Ingen garanti.', effect: 'Alger ger sig fortare', from: 2 },
      brunn:    { name: 'Borrad brunn', kr: 2400, desc: 'Ger lite varje natt, även när ån är stängd.', effect: '+0,3 givor per natt', from: 2 },
      djupdamm: { name: 'Djupare damm', kr: 2800, desc: 'Grävmaskinen kommer när tjälen släpper. Rymmer mer, men måste också fyllas.', effect: '14 → 18 givor' },
    },
  },
  maskiner: {
    name: 'Maskiner', items: {
      termos: { name: 'Större termos', kr: 600, desc: 'En kopp till i veckan. Det märks.', effect: '3 → 4 koppar' },
      dropp:  { name: 'Droppslang', kr: 1500, desc: 'Ligger på ett fält och stannar där. Ingen flytt, inget kaffe. Tål inte alger.', effect: '88 → 93 % når rötterna', perField: true },
      ramp:   { name: 'Ramp', kr: 2600, desc: 'Byts mot kanonen. Lägger vattnet lågt och bryr sig inte om blåst.', effect: 'Blåst → ingen förlust' },
      kanon2: { name: 'Maskin nummer två', kr: 4200, desc: 'Begagnad, med egen traktor. Har egen vilja men samma kapacitet.', effect: '1 → 2 maskiner per natt', from: 2 },
    },
  },
  veta: {
    name: 'Veta mer', items: {
      pegel:    { name: 'Pegel', kr: 400, desc: 'En lång linjal i vattnet. Man måste gå dit och läsa av den.', effect: 'Snävare gissning', noBuoy: true },
      prognos:  { name: 'Bättre prognos', kr: 600, desc: 'Säkrare siffror för slutet av veckan.', effect: 'Säker till ons → säker till fre' },
      foresla:  { name: 'Limna-planen', kr: 900, desc: 'En knapp som föreslår en vecka. Den vet inget om vad du har lovat bort.', effect: 'Knappen Föreslå' },
      sensorer: { name: 'Markfuktsensorer', kr: 1200, desc: 'Sitter i jorden och säger som det är.', effect: '"Känns torr" → 41 %' },
    },
  },
  garden: {
    name: 'Gården', items: {
      sand:     { name: 'Arrendera Mölleskiftet', kr: 1100, desc: 'Sand, bredvid kvarnen. Torkar fort och ligger nära Fem tunnor.', effect: '+1 fält', field: true },
      norr:     { name: 'Arrendera Prästajorden', kr: 1400, desc: 'Lera, håller vatten länge. Kyrkan vill ha betalt i maj.', effect: '+1 fält', field: true },
      soder:    { name: 'Arrendera Tvisten', kr: 1600, desc: 'Lera vid gränsen mot Bengt-Åke. Långt från allt utom honom.', effect: '+1 fält', field: true, from: 2 },
      mosse:    { name: 'Arrendera Kärralyckan', kr: 1800, desc: 'Mull. Dricker mycket på en gång och glömmer det sedan i två veckor.', effect: '+1 fält', field: true, from: 2 },
      butik:    { name: 'Gårdsbutik', kr: 1900, desc: 'Ett skjul vid vägen med en kassalåda som folk är ärliga mot.', effect: 'Allt säljs 6 % dyrare', from: 2 },
      katt:     { name: 'Katt', kr: 150, desc: 'Gör ingen nytta. Alla vill ha den.', effect: 'Trivsel', drops: 2 },
      hons:     { name: 'Höns', kr: 350, desc: 'Går lösa. Har åsikter.', effect: 'Trivsel', drops: 2 },
      bikupor:  { name: 'Bikupor', kr: 500, desc: 'De jobbar utan plan och får ändå allt gjort.', effect: 'Trivsel', drops: 1 },
      flagga:   { name: 'Flaggstång', kr: 300, desc: 'Visar vartåt det blåser. Det är inte därför man har den.', effect: 'Trivsel', drops: 4 },
      majstang: { name: 'Midsommarstång', kr: 300, desc: 'Får stå kvar till augusti. Ingen vet vem som ska ta ner den.', effect: 'Trivsel', drops: 5 },
    },
  },
};
export const PRICE_BONUS = 1.06;         // butik
export const WELL = 0.3;                 // givor per night

export const DAILY = { cap: 12, coffee: 3, fields: [5, 6], pond: [4.5, 7] };
