import { insideRing, placeOnFarm, buildWell, waterSummary, WELL_MARGIN_BAD } from '../js/water.js';
import { DEFAULT_CONFIG } from '../js/defaults.js';
import { fromSaved } from '../js/store.js';

const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const fields = DEFAULT_CONFIG.fields;
const NOW = Date.UTC(2026, 6, 8, 12, 0); // midday, the demo pump is off

export const a_point_inside_a_field_is_on_it = () => {
  const f4 = fields.find((f) => f.id === 'f4');
  ok(insideRing([55.6733, 13.3062], f4.polygon), 'Backens brunn should be inside Backen');
  ok(!insideRing([55.6751, 13.3077], f4.polygon), 'Hemåkerns brunn is not inside Backen');
  eqPlace(placeOnFarm([55.6733, 13.3062], fields), 'f4', true);
};

export const a_point_beside_a_field_names_the_nearest_and_how_far = () => {
  const p = placeOnFarm([55.6751, 13.3077], fields);
  eqPlace(p, 'f1', false);
  ok(p.distanceM > 5 && p.distanceM < 80, `distance ${p.distanceM}`);
  ok(placeOnFarm(null, fields) === null, 'no location gives null');
  ok(placeOnFarm([55.6, 13.3], []) === null, 'no fields gives null');
};

export const a_wells_status_follows_the_water_over_the_pump = () => {
  const good = buildWell({ id: 'x', name: 'X', location: [55.6733, 13.3062], restDepthM: 3, pumpDepthM: 12, drawdownM: 0 }, fields, NOW);
  ok(good.status === 'ok', `good well was ${good.status}, margin ${good.margin}`);
  const low = buildWell({ id: 'y', name: 'Y', location: [55.6733, 13.3062], restDepthM: 8, pumpDepthM: 8.3, drawdownM: 0 }, fields, NOW);
  ok(low.margin < WELL_MARGIN_BAD + 0.7 && low.status !== 'ok', `low well was ${low.status}, margin ${low.margin}`);
  const silent = buildWell({ id: 'z', name: 'Z', location: [55.6733, 13.3062], demoSilentMin: 300 }, fields, NOW);
  ok(silent.silent && silent.status === 'warn', 'a silent buoy is a warning');
  const again = buildWell({ id: 'x', name: 'X', location: [55.6733, 13.3062], restDepthM: 3, pumpDepthM: 12, drawdownM: 0 }, fields, NOW);
  ok(again.reading.depth === good.reading.depth, 'the same time gives the same reading');
};

export const the_summary_counts_sources_and_silent_buoys = () => {
  const sum = waterSummary([
    { kind: 'pond', status: 'ok', silent: false },
    { kind: 'well', status: 'ok', silent: false },
    { kind: 'well', status: 'warn', silent: true },
  ], { daysLeft: 11 });
  ok(sum.count === 3 && sum.wells === 2 && sum.wellsOk === 1 && sum.silent === 1 && sum.status === 'warn', JSON.stringify(sum));
};

export const demo_wells_stay_on_the_demo_farm_only = () => {
  const demo = fromSaved({ config: { ...JSON.parse(JSON.stringify(DEFAULT_CONFIG)), wells: undefined } });
  ok(demo.config.wells.length === 3, `old demo save should get the demo wells, got ${demo.config.wells.length}`);
  const own = fromSaved({ config: { ...JSON.parse(JSON.stringify(DEFAULT_CONFIG)), wells: undefined, farm: { id: 'farm-1', name: 'Ivars gård', location: { lat: 58.5, lon: 13.1 } } } });
  ok(own.config.wells.length === 0, 'a farm from the guide must not get the demo wells');
  const saved = fromSaved({ config: { ...JSON.parse(JSON.stringify(DEFAULT_CONFIG)), wells: [{ id: 'w9', name: 'Egen' }] } });
  ok(saved.config.wells.length === 1 && saved.config.wells[0].id === 'w9', 'saved wells are kept');
};

function eqPlace(p, fieldId, inside) {
  ok(p && p.fieldId === fieldId && p.inside === inside, `expected ${fieldId}/${inside}, got ${JSON.stringify(p)}`);
}
