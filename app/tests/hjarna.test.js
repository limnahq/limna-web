import { CROPS } from '../js/crops.js';
import { DEFAULT_DEMO, realToday } from '../js/defaults.js';
import { buildSnapshot } from '../js/model.js';
import { fromSaved, freshState } from '../js/store.js';
import * as views from '../js/views.js';

// The advice itself is tested in Limna-hjärnan's own repo. Here: that the app asks it the right thing,
// shows only one advice, and that the bridge knows every crop the app has.

const ok = (cond, what) => { if (!cond) throw new Error(what); };
const KEY = 'limna.hjarna.v1';

/** Ask the worker once, as hjarna.js does. */
function ask(state, kvall, extra) {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL('../hjarna/js/appbro_arbetare.mjs', import.meta.url), { type: 'module' });
    const timer = setTimeout(() => reject(new Error('no answer in 30 s')), 30000);
    w.onerror = () => reject(new Error('the worker did not start'));
    w.onmessage = ({ data }) => {
      clearTimeout(timer);
      w.terminate();
      if (data.fel) reject(new Error(data.fel)); else resolve(data);
    };
    w.postMessage({ nr: 1, state, kvall, extra, sparat: null });
  });
}

const days = (n) => Array.from({ length: n }, (_, i) => new Date(Date.UTC(2026, 3, 1 + i)).toISOString().slice(0, 10));
const dry = (n) => ({ vader: days(n).map((date) => ({ date, et0: 4, rain: 0, source: 'measured' })), nivaer: [{ date: '2026-04-01', level: 3.5 }] });

export const onion_carrot_and_winter_rape_get_advice = async () => {
  const state = freshState();
  state.config.fields = ['lok', 'morotter', 'hostraps'].map((crop, i) => ({ ...state.config.fields[i], crop, areaHa: 2 }));
  const { visa } = await ask(state, '2026-06-20', dry(81));
  ok(visa.ok, visa.text);
  ok(!visa.kanInte.length, JSON.stringify(visa.kanInte));
  ok(visa.fields.length === 3 && visa.fields.every((f) => f.growing), JSON.stringify(visa.fields));
};

export const the_bridge_knows_every_crop_in_the_app = async () => {
  const { GRODA } = await import('../hjarna/js/appbro.mjs');
  const [app, bridge] = [Object.keys(CROPS), Object.keys(GRODA)].map((x) => x.sort().join());
  ok(app === bridge, `${app} | ${bridge}`);
};

export const weighed_samples_become_mm = async () => {
  const { missingFromSamples } = await import('../js/hjarna.js');
  const empty = { fullA: '', nowA: '', densA: '', fullB: '', nowB: '', densB: '' };
  // The example in Limna-hjärnan's own protocol: 78,3 mm full, 43,5 mm now.
  ok(missingFromSamples({ ...empty, fullA: '18', nowA: '10', densA: '1,45' }) === 35, 'one layer');
  ok(missingFromSamples({ fullA: '18', nowA: '10', densA: '1,45', fullB: '15', nowB: '12', densB: '1,5' }) === 48, 'two layers');
  ok(missingFromSamples(empty) === null && missingFromSamples({ ...empty, fullA: '18' }) === null, 'half filled in');
};

export const limits_and_cuts_reach_the_advice_with_their_reason = async () => {
  const had = localStorage.getItem(KEY);
  const RealDate = Date;
  const at = RealDate.parse('2026-06-20T21:00:00');
  // The season is over when the tests usually run, so this one plays that it is an evening in June.
  globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [at])); } static now() { return at; } };
  localStorage.removeItem(KEY);
  const h = await import('../js/hjarna.js');
  h.stopHjarna();
  const state = freshState();
  state.config.hjarna = { egen: [], nivaer: [{ date: '2026-04-01', level: 3.5 }], rattat: [], matningar: [] };
  for (const date of days(81)) {
    state.config.hjarna.egen.push({ datum: date, klockan: '20:00', mm: 0 });
    state.config.hjarna.rattat.push({ datum: date, et0: 4 });
  }
  const ley = state.config.fields[1];
  Object.assign(ley, { crop: 'slattervall', cutDates: ['2026-06-21', '', '2025-06-01'] });
  let answered;
  const nextAnswer = async () => {
    const snap = () => buildSnapshot(state.config, state.log, DEFAULT_DEMO, realToday(), Date.now());
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('no answer in 30 s')), 30000);
      answered = () => { clearTimeout(timer); resolve(); };
      h.applyHjarna(snap());
    });
    const s = snap();
    h.applyHjarna(s);
    return { s, visa: JSON.parse(localStorage.getItem(KEY)).visa };
  };
  try {
    h.setupHjarna({ state: () => state, save: () => {}, render: () => answered() });
    const free = await nextAnswer();
    ok(free.visa.ok && free.visa.tonight.length, free.visa.text);
    ok(!free.visa.saknas.some((q) => q.kod === 'slatter'), 'asks for the cuts anyway');
    ok(!free.visa.tonight.some((r) => r.fieldId === ley.id), 'waters the day before the cut');
    const first = free.visa.tonight[0];

    state.config.hjarna.forbud = { fran: '2026-06-15' };
    const ban = await nextAnswer();
    ok(!ban.visa.tonight.length && /bevattningsförbud/.test(ban.s.hjarna.answer), 'ban: ' + ban.visa.text);

    state.config.hjarna.forbud = {};
    state.config.hjarna.granser = { uttag_max_ar_m3: 100 };
    state.log = [{ id: 'x', key: 'manual-x', fieldId: 'gone', date: '2026-05-01', mm: 1, volumeM3: 90, source: 'manual' }];
    const cap = await nextAnswer();
    ok(!cap.visa.tonight.length && /i år får bara 10/.test(cap.s.hjarna.answer.replace(/\u00a0/g, ' ')), 'cap: ' + cap.visa.text);

    state.config.hjarna.granser = {};
    Object.assign(state.config.fields.find((f) => f.id === first.fieldId), { harvestReal: '2026-06-22', harvestWaitH: 48 });
    const harvest = await nextAnswer();
    ok(!harvest.visa.tonight.some((r) => r.fieldId === first.fieldId) && /Skörden är den 22 juni/.test(harvest.s.hjarna.answer), 'harvest: ' + harvest.visa.text);
  } finally {
    globalThis.Date = RealDate;
    h.stopHjarna();
    if (had !== null) localStorage.setItem(KEY, had);
  }
};

export const outside_the_season_it_says_so = async () => {
  const { visa } = await ask(freshState(), '2026-12-29', {});
  ok(!visa.ok && visa.code === 'datum_fel' && /31 mars till den 27 september/.test(visa.text), visa.text);
};

export const only_one_advice_is_shown_and_no_kronor_from_the_simulator = async () => {
  const had = localStorage.getItem(KEY);
  localStorage.removeItem(KEY);
  const h = await import('../js/hjarna.js');
  const state = fromSaved({ config: { ...freshState().config, hjarna: { egen: [{ datum: realToday(), klockan: '08:00', mm: 3 }], nivaer: [], rattat: [] } }, demo: { hjarna: true } });
  try {
    let answered;
    h.setupHjarna({ state: () => state, save: () => {}, render: () => answered() });
    const nextAnswer = () => new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('no answer in 30 s')), 30000);
      answered = () => { clearTimeout(timer); resolve(); };
      h.applyHjarna(buildSnapshot(state.config, state.log, DEFAULT_DEMO, realToday(), Date.now()));
    });
    await nextAnswer();
    const s = buildSnapshot(state.config, state.log, DEFAULT_DEMO, realToday(), Date.now());
    ok(s.plan.tonight.passes.length, 'the app itself wants to irrigate in this scenario');
    h.applyHjarna(s);
    const ui = { mapHeat: 'on', wxSource: 'demo' };
    const html = [views.overview(s), views.plan(s, ui), views.fields(s, ui), ...s.fields.map((f) => views.fieldDetail(s, f.id))].join('');
    ok(html.includes('Test: Limna-hjärnan') && html.includes('Det här är ett test'), 'does not say that it is a test');
    ok(!/done-tonight|Starta pumpen|Dygnsblick|Siffrorna bakom rådet/.test(html), 'the app’s own advice is still there');
    ok(!/undefined|NaN|\[object/.test(html), html.match(/.{60}(undefined|NaN|\[object).{20}/s)?.[0]);
    ok(!/kronor|kr per/i.test(s.hjarna.answer), 'kronor in the advice');
    ok(!/\bsäkert? råd|rådet är säkert/i.test(s.hjarna.answer), 'calls the advice safe');
    state.config.pump.machines = 2;   // the answer must be tied to the farm as it is now
    await nextAnswer();
    const after = buildSnapshot(state.config, state.log, DEFAULT_DEMO, realToday(), Date.now());
    h.applyHjarna(after);
    ok(!/Räknar/.test(after.hjarna.answer), 'still waiting after the farm was changed');
  } finally {
    h.stopHjarna();
    if (had !== null) localStorage.setItem(KEY, had);
  }
};
