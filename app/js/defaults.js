// The demo farm and the demo scenarios.
//
// Everything here is invented so the app can be shown before the pilot farm's
// real figures exist. The shape of DEFAULT_CONFIG is the shape the backend
// database should hold per farm.

import { dayNum, addDays } from './util.js';

// The buoy runs April–October. The demo shows the real date, but the season is
// moved in time so that today plays like DEMO_DATE: summer weather and growing
// crops whatever the real date is. The farm's dates (SEASON_START, sowing) are
// stored in DEMO_DATE's frame and moved by seasonShift() on the way in and out.
export const DEMO_DATE = '2026-07-08';
export const SEASON_START = '2026-04-01';
export const LATITUDE = 55.7;
export const FORECAST_DAYS = 7;
// How far the irrigation plan's moisture outlook reaches. Days past the forecast are estimated.
export const OUTLOOK_DAYS = 30;

/** The real date today, as an ISO string in local time. */
export function realToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Days between the real date and the demo season's day. */
export const seasonShift = (todayIso) => dayNum(todayIso) - dayNum(DEMO_DATE);
/** A date stored in the demo season's frame, moved to the real calendar. */
export const toReal = (iso, todayIso) => addDays(iso, seasonShift(todayIso));
/** A real calendar date, moved back to the demo season's frame for storage. */
export const toSeason = (iso, todayIso) => addDays(iso, -seasonShift(todayIso));

export const DEFAULT_CONFIG = {
  // The demo farm is made up. Its location and field boundaries are a stand-in on
  // open farmland in Skåne, so the satellite map has something to show until the
  // pilot farm's own boundaries (Jordbruksverket's jordbruksblock) are loaded.
  farm: { id: 'farm-1', name: 'Ekeby gård', location: { lat: 55.6775, lon: 13.3115 } },
  pond: {
    id: 'pond-1',
    name: 'Bevattningsdammen',
    buoyId: 'LIMNA-001',
    a0: 3000,      // bottom area, m²
    aMax: 6000,    // area at full level, m²
    depth: 3.5,    // level when full, m
    hMin: 0.6,     // lowest level the pump can draw from, m
    table: null,   // optional [[level, volume], ...]
    location: [55.679611, 13.318239],
  },
  // Wells, each with a buoy that measures the depth to the water. Made up for the demo,
  // like the rest of the farm; the farm guide will let the farmer add the real ones.
  //   restDepthM   depth to water below the top when the pump is off
  //   pumpDepthM   depth of the pump intake: the water must stay above it
  //   drawdownM    how far the water sinks while the pump runs (the demo pumps at night)
  wells: [
    { id: 'w1', name: 'Brunnen vid Hemåkern', buoyId: 'LIMNA-B01', location: [55.6751, 13.3077],
      depthM: 42, pumpDepthM: 9, restDepthM: 3.8, drawdownM: 1.4, capacityM3h: 6 },
    { id: 'w2', name: 'Backens brunn', buoyId: 'LIMNA-B02', location: [55.6733, 13.3062],
      depthM: 60, pumpDepthM: 12, restDepthM: 5.2, drawdownM: 1.8, capacityM3h: 9 },
    { id: 'w3', name: 'Gårdsbrunnen', buoyId: 'LIMNA-B03', location: [55.6778, 13.3110],
      depthM: 28, pumpDepthM: 8.5, restDepthM: 6.4, drawdownM: 0.6, capacityM3h: 2 },
  ],
  fields: [
    { id: 'f1', name: 'Hemåkern', areaHa: 3, crop: 'potatis', sowDate: '2026-05-02', soil: 'mo', yieldTHa: 40, sensorId: 'LIMNA-S01',
      polygon: [[55.675965, 13.30418], [55.676026, 13.306806], [55.674172, 13.307826], [55.674049, 13.30418]] },
    { id: 'f2', name: 'Dammskiftet', areaHa: 2, crop: 'gronsaker', sowDate: '2026-05-10', soil: 'sand', yieldTHa: 55, sensorId: 'LIMNA-S02',
      polygon: [[55.682702, 13.318084], [55.682826, 13.319969], [55.680662, 13.319969], [55.680786, 13.318455]] },
    { id: 'f3', name: 'Norrgärdet', areaHa: 9, crop: 'varkorn', sowDate: '2026-04-15', soil: 'lattlera', yieldTHa: 5.5, sensorId: 'LIMNA-S03',
      polygon: [[55.679302, 13.312522], [55.679735, 13.316076], [55.679302, 13.317466], [55.676212, 13.316725], [55.675717, 13.312152]] },
    { id: 'f4', name: 'Backen', areaHa: 6, crop: 'sockerbetor', sowDate: '2026-04-12', soil: 'mellanlera', yieldTHa: 70, sensorId: 'LIMNA-S04',
      polygon: [[55.674049, 13.303562], [55.67411, 13.308815], [55.67272, 13.308938], [55.672503, 13.3035]] },
  ],
  pump: {
    flowM3h: 100,
    powerKw: 30,
    maxHoursPerNight: 12,
    maxDoseMm: 30,   // largest dose in one application
  },
  prices: { elKrKwh: 1.2, waterFeeKrM3: 0 },
  thresholds: {
    doLow: 5,            // mg/L
    doCritical: 3,       // mg/L
    levelMarginM: 0.3,   // warn this far above the lowest pump level
    battLow: 20,         // %
    silentMin: 60,       // minutes without data before the buoy counts as silent
    pondDaysWarn: 21,
    pondDaysCritical: 7,
  },
};

/** How dry the other crops are in a scenario: like vegetables, like potatoes, or like the crops seldom irrigated. */
const drynessLike = (vegetables, potatoes, seldom) => ({
  jordgubbar: vegetables, vitkal: vegetables, blomkal: vegetables, sallat: vegetables, rodbetor: vegetables,
  starkelsepotatis: potatoes, farskpotatis: potatoes,
  slattervall: seldom, betesvall: seldom, majs: seldom, havre: seldom, hostkorn: seldom, varvete: seldom, rag: seldom, ragvete: seldom,
  oljelin: seldom, arter: seldom, konservarter: seldom, akerbonor: seldom, frovall: seldom,
});

// dryness = today's soil deficit as a share of RAW, per crop. Above 1 the field is dry.
// pastRain[0] is yesterday. forecast arrays start today.
export const SCENARIOS = {
  torr: {
    name: 'Torrperiod',
    desc: 'Tio dygn utan regn. Två fält behöver vatten i natt.',
    level: 1.72,
    tempAnomaly: 3,
    pastRain: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    forecastRain: [0, 0, 0, 0, 2, 0, 6, 0],
    forecastWind: [3, 4, 3, 5, 4, 6, 5, 4],
    doFactor: 0.86,
    inflowScale: 1,
    dryness: { gronsaker: 1.12, potatis: 0.88, sockerbetor: 0.3, varkorn: 0.45, hostvete: 0.45, raps: 0.45, hostraps: 0.45, lok: 1.12, morotter: 1.12, ...drynessLike(1.12, 0.88, 0.45) },
  },
  regn: {
    name: 'Regn på väg',
    desc: 'Fälten börjar bli torra, men 16 mm regn väntas i morgon.',
    level: 2.45,
    tempAnomaly: 1,
    pastRain: [0, 0, 0, 0, 0, 0, 0],
    forecastRain: [1, 16, 9, 2, 0, 0, 3, 0],
    forecastWind: [5, 9, 7, 4, 3, 3, 4, 4],
    doFactor: 0.88,
    inflowScale: 1,
    dryness: { gronsaker: 1.04, potatis: 0.92, sockerbetor: 0.6, varkorn: 0.5, hostvete: 0.5, raps: 0.5, hostraps: 0.5, lok: 1.04, morotter: 1.04, ...drynessLike(1.04, 0.92, 0.5) },
  },
  brist: {
    name: 'Vattenbrist',
    desc: 'Dammen är nästan tom och allt är torrt. Vattnet räcker inte till alla fält.',
    level: 1.02,
    tempAnomaly: 4,
    pastRain: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    forecastRain: [0, 0, 0, 0, 0, 3, 0, 0],
    forecastWind: [3, 3, 4, 4, 5, 6, 4, 4],
    doFactor: 0.5,
    inflowScale: 0.3,
    dryness: { gronsaker: 1.25, potatis: 1.15, sockerbetor: 1.02, varkorn: 0.97, hostvete: 0.97, raps: 0.97, hostraps: 0.97, lok: 1.25, morotter: 1.25, ...drynessLike(1.25, 1.15, 0.97) },
  },
  lugnt: {
    name: 'Allt lugnt',
    desc: 'Det har nyss regnat. Dammen är välfylld och inget behöver vattnas i natt.',
    level: 3.1,
    tempAnomaly: 0,
    pastRain: [0, 0, 8, 22, 3, 0, 0],
    forecastRain: [0, 4, 0, 7, 0, 0, 2, 0],
    forecastWind: [4, 5, 3, 6, 4, 3, 4, 4],
    doFactor: 0.9,
    inflowScale: 1.6,
    dryness: { gronsaker: 0.12, potatis: 0.2, sockerbetor: 0.25, varkorn: 0.2, hostvete: 0.2, raps: 0.2, hostraps: 0.2, lok: 0.12, morotter: 0.12, ...drynessLike(0.12, 0.2, 0.2) },
  },
};

export const DEFAULT_DEMO = { scenario: 'torr', silent: false, lowBattery: false };
