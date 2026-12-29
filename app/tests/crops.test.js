import { CROPS, CROP_GROUPS, cropChoice, tonOf } from '../js/crops.js';
import { DEFAULT_CONFIG, DEFAULT_DEMO, SCENARIOS } from '../js/defaults.js';
import { buildSnapshot } from '../js/model.js';
import { fromSaved } from '../js/store.js';
import * as views from '../js/views.js';
import { seasonDate } from '../js/onboard.js';

const TODAY = '2026-12-23';
const NOW = Date.parse('2026-12-23T12:00:00+01:00');
const ok = (cond, what) => { if (!cond) throw new Error(what); };
const farm = (fields) => fromSaved({ config: { ...structuredClone(DEFAULT_CONFIG), fields } }).config;
const field = (crop, i = 0) => ({ id: `x${i}`, name: `Skifte ${i}`, areaHa: 2, crop, sowDate: seasonDate(crop), soil: 'mo', yieldTHa: CROPS[crop].yieldTHa });

export const every_crop_can_be_picked_once = () => {
  const picked = CROP_GROUPS.flatMap((g) => g.crops);
  ok(picked.length === new Set(picked).size, 'a crop is in two groups');
  ok([...picked].sort().join() === Object.keys(CROPS).sort().join(), `picked ${picked}`);
  ok(new Set(picked.map(cropChoice)).size === picked.length, 'two crops have the same label');
};

export const the_keys_saved_farms_use_are_still_there = () => {
  for (const id of ['potatis', 'varkorn', 'hostvete', 'raps', 'sockerbetor', 'gronsaker']) ok(CROPS[id], id);
  ok(CROPS.raps.name === 'Raps (vårsådd)' && CROPS.gronsaker.name === 'Grönsaker (morot)', 'a saved farm would change its words');
};

export const beets_have_the_price_of_the_2027_contract = () => {
  const s = buildSnapshot(farm([field('sockerbetor')]), [], DEFAULT_DEMO, TODAY, NOW);
  ok(s.economy.prices[0].current === 327, `${s.economy.prices[0].current}`);
};

export const every_crop_works_on_every_page = () => {
  const config = farm(Object.keys(CROPS).map(field));
  const ui = { pondMetric: 'lvl', pondRange: 'week', balanceRange: 'week', outlookRange: 'week', mapHeat: 'on', wxSource: 'demo' };
  for (const scenario of Object.keys(SCENARIOS)) {
    const s = buildSnapshot(config, [], { ...DEFAULT_DEMO, scenario }, TODAY, NOW);
    for (const id of Object.keys(CROPS)) ok(Number.isFinite(SCENARIOS[scenario].dryness[id]), `${scenario} has no dryness for ${id}`);
    const pages = [views.overview(s), views.fields(s, ui), views.plan(s, ui), views.economy(s, ui), views.alarms(s), views.settings(s, DEFAULT_DEMO),
      ...s.fields.map((f) => views.fieldDetail(s, f.id))];
    for (const html of pages) ok(!/undefined|NaN|\[object/.test(html), `${scenario}: ${html.match(/.{60}(undefined|NaN|\[object).{20}/s)?.[0]}`);
  }
};

export const every_crop_grows_from_its_usual_sowing_date = () => {
  // The app plays on 8 July. Only new potatoes are dug by then; everything else is still growing.
  const s = buildSnapshot(farm(Object.keys(CROPS).map(field)), [], DEFAULT_DEMO, TODAY, NOW);
  for (const f of s.fields) {
    ok(f.kc > 0 && f.raw > 0 && f.valueKr > 0, `${f.cropId}: kc ${f.kc}, raw ${f.raw}, value ${f.valueKr}`);
    ok(f.stage.index > 0 && (f.stage.index < 4 || f.cropId === 'farskpotatis'), `${f.cropId} is at ${f.stage.name}`);
  }
};

export const fodder_is_counted_in_dry_matter = () => {
  ok(tonOf('slattervall') === 'ton ts' && tonOf('potatis') === 'ton', 'wrong unit');
  const s = buildSnapshot(farm([field('slattervall')]), [], DEFAULT_DEMO, TODAY, NOW);
  ok(/ton ts\/ha × [\d\s]+ kr\/ton ts/.test(views.economy(s, {})), 'the economy page does not say ts');
};
