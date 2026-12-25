// "Sista droppen", regler v2. Enda sanningskällan för motor och botar.
// Tid i hela dygn t = 0..27. Natten räknas i timmar efter 21:00 (0 = 21:00, 8 = 05:00).
export const K = {
  sasong: { veckor: 4, natter: 7 },
  giva: { m3: 400, mm: 20 },               // 1 giva = 20 mm på ett fält (2 ha)
  falt: [ // ordning = upplåsning. ha = 2 för alla.
    { id: 'hem',   jord: 'lera' }, { id: 'stor',  jord: 'mo' }, { id: 'backe', jord: 'sand' }, { id: 'pil',   jord: 'mo' },
    { id: 'norr',  jord: 'lera' }, { id: 'soder', jord: 'mo' }, { id: 'mosse', jord: 'mull' }, { id: 'sand',  jord: 'sand' },
  ],
  jord: { // tak mm; nar = mm som når rötterna av 10/20/30 mm en lugn natt (kanon, verkningsgrad 0,88 inräknad)
    sand: { tak: 40,  nar: [8, 12, 12] },
    mo:   { tak: 60,  nar: [7, 16, 20] },
    lera: { tak: 85,  nar: [5, 14, 23] },
    mull: { tak: 110, nar: [6, 15, 24] },
  },
  startfukt: .7,
  flytt: { fast: .6, fart: 28, fri: 1.0, rampExtra: .6 }, // h, vägda rutor/h, h som hinns före 21
  natt: { slut: 8, stopp: 11, kaffeFran: 1 },             // 05:00, 08:00, 22:00
  pump: { mmPerH: 5, algMmPerH: 2.5 },
  verkn: { kanon: [.88, .80, .15], ramp: [.92, .85, 0], dropp: [.95, .95, 0] }, // natt, dag, vindavdrag
  kaffe: 3,
  damm: { max: 14, start: 10, vila: 1.5, avdunst: .07, avdunstHet: .05, perMm: .02 }, // givor
  grodor: { // d = nätter, torst mm/d, grans = andel av taket, sens = %-enheter/torrt dygn, blom = [från,till) dygn, varde kr/skörd, utsade kr
    sallad:  { d: 7,  torst: 6.0, grans: .45, sens: 12, blom: [3, 7],   varde: 900,  utsade: 150, ra: 1 },
    korn:    { d: 14, torst: 3.5, grans: .30, sens: 5,  blom: [6, 10],  varde: 1300, utsade: 0 },
    morot:   { d: 14, torst: 5.0, grans: .40, sens: 8,  blom: [1, 5],   varde: 2200, utsade: 250 },
    potatis: { d: 21, torst: 6.5, grans: .50, sens: 7,  blom: [8, 14],  varde: 4000, utsade: 450 },
    beta:    { d: 28, torst: 4.5, grans: .32, sens: 4,  blom: [12, 19], varde: 4000, utsade: 300 },
  },
  skord: { mild: .2, blomFaktor: 3, golv: 40, topp: 1.15, pris: [1, .85, .7, .6, .5] },
  alg: { niva: .40, luftareNiva: .25, T: 24, raTapp: .25, droppFaktor: .4, hyst: .05 },
  order: { mult: 1.6, svarExtra: .4, trygg: .35 },
  ar: {
    1: { oppen: [0, 0, 1, 2],             groda: ['korn','potatis','sallad'],                   vader: { p: .20, mm: 14, T: 20, vN: .3, vD: .4, bolja: [[14,18,5]] }, stopp: 99 },
    2: { oppen: [0, 0, 0, 0, 0],          groda: ['korn','potatis','sallad','morot','beta'],    vader: { p: .17, mm: 14, T: 21, vN: .35, vD: .45, bolja: [[10,15,6]] }, stopp: 99, lacka: [7, 11, .4] },
    3: { oppen: [0, 0, 0, 0, 0, 0],       groda: ['korn','potatis','sallad','morot','beta'],    vader: { p: .11, mm: 12,  T: 21, vN: .35, vD: .45, bolja: [[15,19,4]] }, stopp: 8, utr: ['dropp:hem'] },
    4: { oppen: [0, 0, 0, 0, 0, 0, 0],    groda: ['korn','potatis','sallad','morot','beta'],    vader: { p: .13, mm: 12,  T: 25, vN: .05, vD: .15, bolja: [[6,9,5],[17,20,4]] }, stopp: 99, alger: 1, utr: ['kanon2'] },
    5: { oppen: [0, 0, 0, 0, 0, 0, 0, 0], groda: ['korn','potatis','sallad','morot','beta'],    vader: { p: .05, mm: 10,  T: 24, vN: .35, vD: .5, bolja: [[5,8,5],[16,19,6]] }, stopp: 6, utr: ['kanon2', 'damm'] },
  },
};
