import { DEFAULT_CONFIG } from '../js/defaults.js';
import * as store from '../js/store.js';

const KEY = 'limna.demo.v1';
const ok = (cond, what) => { if (!cond) throw new Error(what); };

/** Runs fn with what this browser had saved put back afterwards. */
function keeping(fn) {
  const before = localStorage.getItem(KEY);
  try { fn(); } finally {
    if (before === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, before);
  }
}

export const a_save_that_fails_is_told_and_cleared_by_the_next = () => keeping(() => {
  const real = Storage.prototype.setItem;
  Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); };
  try { store.saveState(store.freshState()); } finally { Storage.prototype.setItem = real; }
  ok(store.saveFailed === true, 'the failure was silent');
  store.saveState(store.freshState());
  ok(store.saveFailed === false, 'still says it failed');
});

export const the_answers_for_hjarnan_survive_a_reload = () => keeping(() => {
  const s = store.freshState();
  s.config.hjarna = { egen: [{ datum: '2026-06-01', klockan: '20:00', mm: 4 }] };
  s.config.pump.machines = 2;
  Object.assign(s.config.fields[0], { sowDateReal: '2026-04-28', rapeSeason: 'winter', cutDates: ['2026-06-05'], noCut: '2026', harvestReal: '2026-08-01', harvestWaitH: 0 });
  Object.assign(s.config.hjarna, { matningar: [{ fieldId: 'f1', date: '2026-06-01', mm: 20 }], granser: { uttag_max_ar_m3: 0 }, forbud: { fran: '2026-07-01' } });
  s.demo.hjarna = true;
  store.saveState(s);
  const back = store.loadState();
  ok(JSON.stringify(back) === JSON.stringify(s), JSON.stringify(back.config.hjarna));
});

export const a_farm_that_never_had_the_test_has_no_trace_of_it = () => {
  const s = store.fromSaved({ config: structuredClone(DEFAULT_CONFIG) });
  ok(!('hjarna' in s.config) && !('hjarna' in s.demo), 'a trace');
};

export const the_guide_knows_a_new_farm_from_the_same = () => {
  const at = (lat, ids, name = 'Skifte') => ({ farm: { name, location: { lat, lon: 14 } }, fields: ids.map((id) => ({ id })) });
  const demo = DEFAULT_CONFIG;
  ok(!store.sameFarm(demo, { ...at(0, ['f-b1']), farm: { ...demo.farm, name: 'Ny' } }), 'the demo farm is never the farmer’s');
  ok(store.sameFarm(at(56, ['f-b1']), at(56.001, ['f-b9'])), 'same place');
  ok(store.sameFarm(at(56, ['f-b1']), at(56.05, ['f-b1'])), 'same field');
  ok(!store.sameFarm(at(56, ['f-b1']), at(57, ['f-b9'])), 'another farm');
};
