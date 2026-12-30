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

export const the_guide_knows_a_new_farm_from_the_same = () => {
  const at = (lat, ids, name = 'Skifte') => ({ farm: { name, location: { lat, lon: 14 } }, fields: ids.map((id) => ({ id })) });
  const demo = DEFAULT_CONFIG;
  ok(!store.sameFarm(demo, { ...at(0, ['f-b1']), farm: { ...demo.farm, name: 'Ny' } }), 'the demo farm is never the farmer’s');
  ok(store.sameFarm(at(56, ['f-b1']), at(56.001, ['f-b9'])), 'same place');
  ok(store.sameFarm(at(56, ['f-b1']), at(56.05, ['f-b1'])), 'same field');
  ok(!store.sameFarm(at(56, ['f-b1']), at(57, ['f-b9'])), 'another farm');
};
