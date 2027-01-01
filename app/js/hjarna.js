// Limna-hjärnan's advice in the app, as a test the user turns on under Mitt konto.
//
// app.js fetches this file only when the test is on. With the test off nothing here runs, and
// none of the files in ../hjarna/ are fetched. The advice is worked out in a Web Worker, by
// Limna-hjärnan's own bridge (appbro_arbetare.mjs, a copy that is never edited here), kept in this browser and shown instead of the app's own: only one of the two is ever shown.
//
// What the farmer enters is kept with the farm, in the form Limna-hjärnan's own bridge reads:
//   config.hjarna   { egen: [{ datum, klockan, mm, fran? }]   the rain gauge, all rain since it was last emptied
//                     rattat: [{ datum, et0 }]                evaporation, only from a farm with a weather station
//                     nivaer: [{ date, level }]               the pond's level, m
//                     matningar: [{ fieldId, date, mm }]      the soil, mm of water missing. Also part ("b1") when it is for one part of a
//                                                             divided field, and fel, fast and kansel (the answers) when it is estimated by feel
//                     loggFran                                first day every irrigation has been entered
//                     granser: { tillstand, uttag_max_ar_m3, uttag_max_dygn_m3 }
//                     forbud: { fran, till? } }               a ban, without an end until further notice
//   field           sowDateReal, rapeSeason, cutDates and noCut (the year it is not cut), harvestReal, harvestWaitH
//   config.pump     machines, usualDoseMm, moveHours, confirmed
//
// Nothing is made up: rain that is not entered is unknown, and Limna-hjärnan says so.

import { faltTillHjarnan, STORSTA_DEL } from '../hjarna/js/appbro.mjs';
import { kanselTillMm, kanselvalet } from '../hjarna/js/kansel.mjs';
import { vadret } from '../hjarna/js/vader.mjs';
import { realToday } from './defaults.js';
import { icon } from './icons.js';
import { addDays, dayNum, dateLong, dateShort, escapeHtml as esc, fmt0, fmt2, fmtM3, listAnd, numText, parseNum } from './util.js';

const ROOT = new URL('../', import.meta.url);
const KEY = 'limna.hjarna.v1';   // starts with "limna.", so forgetBrowser() in app.js removes it
const RETRY_MS = 60000;
const ASK_DAYS = 14;             // an unanswered evening older than this is no longer asked about
const LAYER_MM = 300;            // a weighed soil sample is taken per layer of 30 cm
const MAX_CUTS = 6;              // the most Limna-hjärnan takes for one year
// What the start date means for each crop: these grow in spring without being sown then. The rest are sown.
const STARTS_GROWING = ['hostvete', 'hostraps', 'hostkorn', 'rag', 'ragvete', 'jordgubbar', 'slattervall', 'betesvall', 'frovall'];
const START_WORD = { potatis: 'sattes', starkelsepotatis: 'sattes', farskpotatis: 'sattes', vitkal: 'planterades', blomkal: 'planterades', sallat: 'planterades', lok: 'såddes eller sattes', gronsaker: 'såddes eller sattes' };
const startWord = (crop) => (STARTS_GROWING.includes(crop) ? 'började växa i våras' : START_WORD[crop] ?? 'såddes');
// What the feel of the soil is turned into mm with. Fetched before the first page is drawn, so the form never changes under a finger.
const FEEL = await Promise.all(['konstanter', 'kansel'].map(async (f) => (await fetch(new URL(`hjarna/data/${f}.json`, ROOT))).json()))
  .then(([konstanter, kansel]) => ({ konstanter, kansel }))
  .catch(() => null);            // no connection: the other ways to answer are still there
const NOT_HARVESTED_ONCE = ['slattervall', 'betesvall'];   // the cuts are asked for on their own

let app = null;       // { render, state, save }
let worker = null;
let nr = 0;           // number of the latest question, so an older answer is dropped
let asked = '';       // what the latest question was about
let about = null;     // the farm it was about, { ids, farm }
let busy = false;
let failed = false;
let pending = false;  // an answer came while someone was typing
let rainNotes = [];   // what vadret() wants to say about the entered rain
let source = null;    // ../hjarna/KALLA.json
let draft = null;     // the rain and level forms, so a re-render keeps what has been filled in

// What is kept in the browser: { ids, farm, evening, sparat, visa, open }.
//   sparat  Limna-hjärnan's own memory, passed back to it as it is
//   visa    the advice for `evening`
//   open    earlier advice to irrigate that nobody has answered yet
let mem = readMem();

function readMem() {
  try {
    const m = JSON.parse(localStorage.getItem(KEY) || 'null');
    return m && typeof m === 'object' ? m : {};
  } catch {
    return {};
  }
}

function writeMem() {
  try {
    localStorage.setItem(KEY, JSON.stringify(mem));
  } catch {
    // Lost at reload. Everything is then worked out again from 1 April, with the same advice.
  }
}

/** Called once, when app.js has fetched this file. */
export function setupHjarna(ctx) {
  app = ctx;
  document.addEventListener('click', onClick);
  document.addEventListener('submit', onSubmit);
  document.addEventListener('input', onInput);
  document.addEventListener('change', onChange);
  document.addEventListener('focusout', () => setTimeout(() => { if (pending) show(); }, 200));
  navigator.serviceWorker?.addEventListener('controllerchange', keepOffline);
  keepOffline();
}

/** The test was turned off: nothing keeps running and nothing is left but what the farmer entered. */
export function stopHjarna() {
  if (!worker && !mem.visa && !asked) return;
  worker?.terminate();
  worker = null;
  nr += 1;
  asked = '';
  busy = false;
  failed = false;
  mem = {};
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Blocked storage: nothing was kept.
  }
}

/** Put the files in the app's own offline cache. A new version of the app empties that cache, so this looks every time. */
async function keepOffline() {
  try {
    source = await (await fetch(new URL('hjarna/KALLA.json', ROOT))).json();
    if (!('caches' in window) || !navigator.serviceWorker) return;
    await navigator.serviceWorker.ready;
    const files = [...source.filer.map((f) => `hjarna/${f}`), 'hjarna/KALLA.json', 'js/hjarna.js']
      .map((f) => new URL(f, ROOT).href);
    for (const name of (await caches.keys()).filter((n) => n.startsWith('limna-v'))) {
      const cache = await caches.open(name);
      for (const f of files) if (!(await cache.match(f))) await cache.add(f);
    }
  } catch {
    // No connection: the next start tries again.
  }
}

// --- Asking for the advice ---------------------------------------------------

/** Until noon yesterday's evening still counts: that is the night the farmer has just been through. */
const isMorning = () => new Date().getHours() < 12;
export const evening = () => (isMorning() ? addDays(realToday(), -1) : realToday());

const farmKey = (c) => JSON.stringify([c.farm.id, c.pond, c.pump,
  c.fields.map((f) => [f.id, f.name, f.areaHa, f.crop, f.soil, f.sowDateReal, f.rapeSeason, f.cutDates, f.noCut, f.harvestReal, f.harvestWaitH]),
  c.hjarna?.granser, c.hjarna?.forbud]);
const entered = () => app.state().config.hjarna ?? {};

/** A field as the bridge reads it. An answer from another year says nothing about this one: then it is asked for again. */
function fieldForYear(f, year) {
  const cuts = (f.cutDates ?? []).filter((d) => d.startsWith(year)).sort();
  return {
    ...f,
    sowDateReal: f.sowDateReal?.startsWith(year) ? f.sowDateReal : undefined,
    cutDates: f.noCut === year ? [] : cuts.length ? uniq(cuts) : undefined,
  };
}

/** Permit, caps, ban and harvest in the form Limna-hjärnan takes, with what has been taken so far this year. */
function limits(config, log, e) {
  const { granser = {}, forbud } = entered();
  const year = e.slice(0, 4);
  const night = addDays(e, 1);   // Limna-hjärnan counts a night to the day it ends
  // An irrigation over several nights counts night by night. What is left of it Limna-hjärnan adds itself.
  const taken = log.filter((x) => x.date.startsWith(year) && x.date < e)
    .reduce((sum, x) => sum + x.volumeM3 * Math.min((dayNum(e) - dayNum(x.date)) / (x.nights ?? 1), 1), 0);
  // Entered by hand for tonight: outside the advice, but the same water.
  const byHand = log.filter((x) => x.date === e && x.source === 'manual').reduce((sum, x) => sum + x.volumeM3, 0);
  const block = Object.fromEntries(config.fields
    .filter((f) => !NOT_HARVESTED_ONCE.includes(f.crop) && (f.harvestReal?.startsWith(year) || f.harvestWaitH !== undefined))
    .map((f) => [f.id, { skord: f.harvestReal?.startsWith(year) ? f.harvestReal : null, karens_timmar: f.harvestWaitH ?? null }]));
  return {
    granser: { ...granser, block, uttaget_ar_m3: { [year]: Math.round(taken + byHand) }, uttaget_dygn_m3: { [night]: Math.round(byHand) } },
    // An end before the start is a slip: until it is put right the ban has no end.
    kommandeForbud: forbud?.fran ? [{ fran: forbud.fran, till: forbud.till >= forbud.fran ? forbud.till : null }] : [],
  };
}

function calculate() {
  const { config, log } = app.state();
  const e = evening();
  const ids = config.fields.map((f) => f.id);
  if (mem.ids && !mem.ids.some((id) => ids.includes(id))) mem = {};   // another farm
  const farm = farmKey(config);
  if (isMorning() && mem.visa?.ok && mem.evening === e && mem.farm === farm) return;
  const key = JSON.stringify([e, config, log]);
  if (key === asked) return;
  asked = key;
  about = { ids, farm };
  busy = true;
  failed = false;

  const { egen = [], rattat = [], nivaer = [], matningar = [], loggFran = null } = entered();
  const year = e.slice(0, 4);
  const now = (x) => (x.datum ?? x.date).slice(0, 4) === year && (x.datum ?? x.date) <= e;
  let vader;
  try {
    const w = vadret({ kvall: e, egen: egen.filter(now), rattat: rattat.filter(now) });
    vader = w.vader;
    rainNotes = w.varningar.map((x) => x.text);
  } catch {
    return fail();
  }
  const extra = { vader, nivaer: nivaer.filter(now), matningar: matningar.filter(now), ...limits(config, log, e), ...(loggFran?.startsWith(year) ? { loggFran } : {}) };
  const fields = config.fields.map((f) => fieldForYear(f, year));

  if (!worker) {
    worker = new Worker(new URL('hjarna/js/appbro_arbetare.mjs', ROOT), { type: 'module' });
    worker.onerror = () => {
      worker?.terminate();
      worker = null;
      fail();
      show();
    };
    worker.onmessage = ({ data }) => {
      if (data.nr !== nr) return;
      busy = false;
      if (data.fel) {
        fail();
      } else {
        const open = mem.open ?? [];
        if (mem.evening < data.kvall) open.push(...unanswered(mem.visa?.tonight));
        mem = { ...about, evening: data.kvall, sparat: data.sparat, visa: data.visa, open };
        writeMem();
      }
      show();
    };
  }
  worker.postMessage({ nr: ++nr, state: { config: { ...config, fields }, log }, kvall: e, extra, sparat: mem.sparat ?? null });
}

/** Try again, but not in a loop. */
function fail() {
  busy = false;
  failed = true;
  setTimeout(() => {
    if (failed) asked = '';
    show();
  }, RETRY_MS);
}

function show() {
  const el = document.activeElement;
  pending = Boolean(el && /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && el.type !== 'checkbox');
  if (!pending) app.render({ inPlace: true });
}

const logged = (key) => app.state().log.find((e) => e.key === key);
const unanswered = (rows = []) => rows.filter((r) => !logged(r.key));

/** Advice from earlier evenings that has not been answered, for fields that are still there. */
function openRows() {
  const ids = new Set(app.state().config.fields.map((f) => f.id));
  const e = evening();
  return unanswered(mem.open).filter((r) => ids.has(r.fieldId) && r.date < e
    && dayNum(e) - dayNum(r.date) <= ASK_DAYS && r.date.slice(0, 4) === e.slice(0, 4));
}

// --- Into the app's pages ----------------------------------------------------

/** Take the app's own advice out of the snapshot and put Limna-hjärnan's in its place. */
export function applyHjarna(s) {
  try {
    calculate();
  } catch {
    fail();
  }
  const { config } = app.state();
  const open = openRows();
  const v = mem.evening === evening() && mem.farm === farmKey(config) ? mem.visa : null;

  for (const n of s.plan.nights) Object.assign(n, { passes: [], totalHours: 0, totalM3: 0, windy: false });
  Object.assign(s.plan, { grants: [], shortfalls: [], ranking: [], waterShort: false, totalM3: 0 });
  for (const f of s.fields) f.advice = open.length ? { kind: 'none', title: 'Rådet väntar på svar', reason: 'Svara på Översikten om det vattnades förra gången.' } : fieldAdvice(f.id, v);

  s.hjarna = {
    evening: evening(),
    answer: open.length ? questionCard(open) : answerCard(v),
    forms: rainCard(v) + levelCard(config.pond) + soilCard(v, config.fields),
    settings: settingsPart(config),
  };
}

function fieldAdvice(id, v) {
  const mine = (rows) => rows.filter((r) => r.fieldId === id);
  const from = `Testråd från Limna-hjärnan för kvällen ${dateShort(evening())}.`;
  if (!v) return { kind: 'none', title: failed ? 'Rådet gick inte att räkna' : 'Räknar …', reason: 'Limna-hjärnans råd visas snart.' };
  const cannot = v.kanInte.find((x) => x.id === id);
  if (cannot) return { kind: 'none', title: 'Inget råd', reason: cannot.text };
  if (!v.ok) return { kind: 'none', title: 'Inget råd', reason: v.text };
  const [stop] = mine(v.stop);
  if (stop) return { kind: 'short', title: 'Sluta vattna', reason: `${stop.reasons.join(' ')} ${from}` };
  const rows = mine(v.tonight);
  if (rows.length) return { kind: 'tonight', title: `Vattna i natt, ${fmt0(rows[0].mm)} mm`, reason: `${rows.map(rowText).join('. ')}. ${from}` };
  const [on] = mine(v.ongoing);
  if (on) return { kind: 'planned', title: 'Vattnas redan', reason: `Klart på morgonen ${dateShort(on.readyDate)}. ${from}` };
  const [blocked] = mine(v.blocked);
  if (blocked) return { kind: 'short', title: 'Vattna inte i natt', reason: `${blocked.reasons.join(' ')} ${from}` };
  return { kind: 'none', title: 'Vattna inte i natt', reason: from };
}

const rowText = (r) => `${fmt0(r.mm)} mm, ${fmtM3(r.volumeM3)} m³ ur dammen${r.nights > 1 ? `, tar ${r.nights} nätter` : ''}, klart på morgonen ${dateShort(r.readyDate)}`;
const uniq = (xs) => [...new Set(xs)];
const names = (rows) => listAnd(uniq(rows.map((r) => r.fieldName)));
const warnLine = (t) => `<p class="today__warn">${icon('warn')}<span>${esc(t)}</span></p>`;
const eyebrow = (e = evening()) => `<p class="eyebrow">Test: Limna-hjärnan · ${esc(dateLong(e))}</p>`;
const TEST_NOTE = '<p class="hint">Det här är ett test. Rådet kommer från Limna-hjärnan och kan vara fel. Den har övat i en simulator och är inte provad på någon riktig gård. Appens eget råd visas inte. Markfukten och dammen på appens andra sidor är simulerade och används inte här.</p>';

/** The first clause as the headline and the rest under it: together exactly Limna-hjärnan's own text. */
function headline(text) {
  const m = /^(.{1,90}?)(: |\. |\.$)(.*)$/s.exec(text);
  if (!m) return ['', text];
  return [m[1], m[3] && m[3].charAt(0).toUpperCase() + m[3].slice(1)];
}

/** Was it done? Without an answer Limna-hjärnan takes it that nothing was irrigated, so it asks before the next advice. */
function questionCard(rows) {
  return `<section class="today today--calm">${eyebrow(rows[0].date)}
    <h1>Vattnade ni ${esc(names(rows))}?</h1>
    <p class="today__when">Svara först, så räknar hjärnan rätt i kväll.</p>
    ${rows.map((r) => `<p class="card__line"><b>${esc(r.fieldName)}</b>, ${esc(dateLong(r.date))}: ${rowText(r)}.</p>
    <div class="ob-row">
      <button type="button" class="btn btn--primary" data-action="hj-yes" data-key="${esc(r.key)}">${icon('check')}Ja, som rådet</button>
      <button type="button" class="btn btn--ghost" data-action="hj-no" data-key="${esc(r.key)}">Nej</button>
    </div>`).join('')}
    <p class="hint">Blev det en annan mängd? Svara nej och logga det ni gjorde under Bevattning.</p>
  </section>`;
}

function answerCard(v) {
  if (!v) {
    return `<section class="today today--calm">${eyebrow()}
      <h1>${failed ? 'Rådet gick inte att räkna' : 'Räknar …'}</h1>
      <p class="today__when">${failed ? 'Limna-hjärnan svarade inte. Appen försöker igen om en minut.' : 'Första gången tar det några sekunder.'}</p>${TEST_NOTE}</section>`;
  }
  if (!v.ok) {
    const winter = v.code === 'datum_fel';
    return `<section class="today today--calm">${eyebrow()}
      <h1>Inget råd i kväll</h1>
      <p class="today__when">${esc(v.text)}</p>${busy ? '<p class="hint">Räknar om …</p>' : ''}
      ${winter ? '' : v.kanInte.map((x) => warnLine(x.text)).join('')}
      ${TEST_NOTE}${winter ? '' : questions(v)}</section>`;
  }
  const [title, rest] = headline(v.text);
  const left = unanswered(v.tonight);
  // A field that is stopped is told with its reason, also when the rest of the farm goes on.
  const blocked = v.blocked.filter((x) => !x.reasons.every((t) => rest.includes(t)));
  const done = v.tonight.map((r) => [r, logged(r.key)]).filter(([, e]) => e);
  const long = v.tonight.some((r) => r.nights > 1);
  return `<section class="today today--${v.stop.length ? 'bad' : v.tonight.length ? 'warn' : 'calm'}">${eyebrow()}
    <h1>${esc(title)}</h1>
    ${isMorning() ? '<p class="today__when">Rådet gällde i går kväll. Nästa räknas efter klockan 12.</p>' : ''}
    ${v.stop.map((x) => warnLine(`Sluta vattna ${x.fieldName}. ${x.reasons.join(' ')}`)).join('')}
    ${rest ? `<p class="today__when">${esc(rest)}</p>` : ''}
    ${v.tonight.length ? `<ul class="ob-list ob-results">${v.tonight.map((r) => `<li><span><b>${esc(r.fieldName)}</b><small>${rowText(r)}</small></span></li>`).join('')}</ul>` : ''}
    ${blocked.map((x) => warnLine(`Vattna inte ${x.fieldName} i natt. ${x.reasons.join(' ')}`)).join('')}
    ${uniq([...v.warnings.filter((x) => x.code !== 'stoppa_vattningen').map((x) => x.text), ...v.kanInte.map((x) => x.text)]).map(warnLine).join('')}
    ${v.measure ? '<a class="btn btn--ghost btn--wide" href="#/plan">Skriv in mätningen</a>' : ''}
    ${busy ? '<p class="hint">Räknar om …</p>' : ''}${failed ? '<p class="hint">Rådet gick inte att räkna om. Appen försöker igen om en minut.</p>' : ''}
    ${left.length ? `<button type="button" class="btn btn--primary btn--wide" data-action="hj-done">${icon('check')}${long ? 'Klart, vattningen är startad' : 'Klart, jag har vattnat'}</button>` : ''}
    ${done.length ? `<div class="today__done" role="status"><span class="today__check">${icon('check')}</span>
      <div><b>Sparat</b>${done.map(([r, e]) => `<span>${esc(r.fieldName)} ${fmt0(e.mm)} mm, natten från ${esc(dateLong(e.date))}.</span>
        <button type="button" class="linkbtn" data-action="undo" data-id="${esc(e.id)}">Ångra</button>`).join('')}</div></div>` : ''}
    ${TEST_NOTE}
    <p class="hint">Att rådet inte stoppas betyder inte att vattnet får tas. Kontrollera tillstånd och förbud själv.</p>
    ${questions(v)}${background(v)}
  </section>`;
}

// Where each question can be answered. The rest has no field in the app yet.
const WHERE = { vader: 'plan', damm: 'plan', tom_logg: 'plan', startdatum: 'konto', slatter: 'konto', granser: 'konto', raps: 'konto', maskin: 'konto', jord: 'konto', gronsaker: 'konto' };
const NO_FIELD = ' Går inte att svara på i appen än.';

function questions(v) {
  // The bridge asks until every limit is known. The app asks for the ones it has a place for, the rest is under "Det hjärnan inte vet".
  const { tillstand, uttag_max_ar_m3: year, uttag_max_dygn_m3: day } = entered().granser ?? {};
  const list = v.saknas.filter((q) => q.kod !== 'granser' || !tillstand || year === undefined || day === undefined);
  if (!list.length) return '';
  const text = (q) => (q.kod === 'granser' ? 'Har ni tillstånd, och hur mycket får ni ta ut?' : q.text);
  return `<details class="behind"><summary>Frågor som saknar svar (${list.length})</summary>
    <ul class="today__why">${list.map((q) => `<li>${esc(text(q))}${WHERE[q.kod] ? ` <a class="ul" href="#/${WHERE[q.kod]}">Svara under ${WHERE[q.kod] === 'plan' ? 'Bevattning' : 'Mitt konto'}</a>` : NO_FIELD}</li>`).join('')}</ul></details>`;
}

function background(v) {
  return `<details class="behind"><summary>Vad hjärnan räknar med</summary>
    <ul class="today__why">${uniq([...v.details, ...v.farmWarnings.map((x) => x.text), ...v.antaget.map((x) => x.text)]).map((t) => `<li>${esc(t)}</li>`).join('')}</ul></details>
  <details class="behind"><summary>Det hjärnan inte vet (${v.unknown.length})</summary>
    <ul class="today__why">${v.unknown.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></details>`;
}

// --- What the farmer fills in ------------------------------------------------

const clockNow = () => new Date().toTimeString().slice(0, 5);
const LAYERS = [['A', '0–30 cm'], ['B', '30–60 cm']];
const blankDraft = () => ({
  day: realToday(),
  rain: { datum: realToday(), klockan: clockNow(), mm: '', fran: '', et0: '', error: '' },
  level: { date: realToday(), level: '', error: '' },
  soil: { date: realToday(), field: '', way: 'feel', mm: '', error: '', ...Object.fromEntries(LAYERS.flatMap(([k]) => [[`full${k}`, ''], [`now${k}`, ''], [`dens${k}`, '']])) },
});
/** The forms, started again on a new day unless something is half filled in. */
function forms() {
  if (!draft || (draft.day !== realToday() && !draft.rain.mm && !draft.level.level && !draft.soil.mm && !picksOf(draft.soil).length)) draft = blankDraft();
  return draft;
}

const input = (label, attrs, { unit = '', hint = '' } = {}) => `<label class="fld"><span class="fld__label">${label}</span>
  <span class="fld__in"><input ${attrs}>${unit ? `<em>${unit}</em>` : ''}</span>
  ${hint ? `<span class="fld__hint">${hint}</span>` : ''}</label>`;
const number = 'type="text" inputmode="decimal" autocomplete="off"';
const errorLine = (t) => (t ? `<p class="limit" role="alert">${icon('warn')}${esc(t)}</p>` : '');
const listOf = (title, rows) => (rows.length ? `<details class="behind"><summary>${title} (${rows.length})</summary>
  <ul class="donelist">${rows.join('')}</ul></details>` : '');
const entry = (kind, date, text, field = '') => `<li><div><b>${esc(dateLong(date))}</b><span>${text}</span></div>
  <button type="button" class="btn btn--ghost" data-action="hj-remove" data-kind="${kind}" data-date="${esc(date)}"${field ? ` data-field="${esc(field)}"` : ''}>${icon('trash')}Ta bort</button></li>`;

function rainCard(v) {
  const d = forms().rain;
  const { egen = [], rattat = [] } = entered();
  const latest = egen.at(-1);
  const missing = v?.saknas.find((q) => q.kod === 'vader');
  const days = uniq([...egen, ...rattat].map((x) => x.datum)).sort().reverse();
  const line = (datum) => {
    const r = egen.find((x) => x.datum === datum);
    const w = rattat.find((x) => x.datum === datum);
    return [r && `${numText(r.mm)} mm regn, avläst ${r.klockan}${r.fran ? `, sedan ${dateShort(r.fran)}` : ''}`, w && `avdunstning ${numText(w.et0)} mm`].filter(Boolean).join(' · ');
  };
  return `<section class="card logform">
    <header class="card__head"><h2>${icon('rain')}Regn på gården</h2></header>
    <p class="card__line">Läs av regnmätaren, helst varje dag, och töm den. Skriv 0 om den var tom. Hjärnan räknar bara på det du skriver här, inte på appens väder.</p>
    ${latest ? `<p class="card__line">Senast: <b>${numText(latest.mm)} mm</b>, ${esc(dateLong(latest.datum))}.</p>` : ''}
    ${missing ? `<p class="card__line">${esc(missing.text)}</p>` : ''}
    ${rainNotes.map((t) => `<p class="limit">${icon('warn')}${esc(t)}</p>`).join('')}
    <form data-form="hj-rain" novalidate>
      <div class="form">
        ${input('Avläst', `type="date" data-hj-draft="rain.datum" value="${esc(d.datum)}" max="${realToday()}"`)}
        ${input('Klockan', `type="time" data-hj-draft="rain.klockan" value="${esc(d.klockan)}"`)}
        ${input('Regn i mätaren', `${number} data-hj-draft="rain.mm" value="${esc(d.mm)}" placeholder="t.ex. 4,5"`, { unit: 'mm', hint: 'Allt som fallit sedan mätaren tömdes förra gången. Skriver du två gånger samma dag gäller den senaste.' })}
        ${input('Tömdes förra gången, om det behövs', `type="date" data-hj-draft="rain.fran" value="${esc(d.fran)}" max="${realToday()}"`, { hint: 'Fyll i första gången, och när det gått mer än en vecka. Regnet delas då jämnt på dagarna.' })}
        ${input('Avdunstning, om du har en väderstation', `${number} data-hj-draft="rain.et0" value="${esc(d.et0)}"`, { unit: 'mm', hint: 'Lämna tomt annars. Då räknar hjärnan med det vanliga för årstiden och säger till att vädret saknas.' })}
      </div>
      ${errorLine(d.error)}
      <div class="logform__actions"><button type="submit" class="btn btn--primary">${icon('check')}Spara regnet</button></div>
    </form>
    ${listOf('Det du har skrivit in', days.map((x) => entry('rain', x, line(x))))}
  </section>`;
}

function levelCard(pond) {
  const d = forms().level;
  const { nivaer = [] } = entered();
  const latest = nivaer.at(-1);
  return `<section class="card logform">
    <header class="card__head"><h2>${icon('pond')}Dammens nivå</h2></header>
    <p class="card__line">Mät en gång i veckan. Bojen mäter inte nivån än, och nivån på appens andra sidor är simulerad.</p>
    ${latest ? `<p class="card__line">Senast: <b>${fmt2(latest.level)} m</b>, ${esc(dateLong(latest.date))}.</p>` : ''}
    <form data-form="hj-level" novalidate>
      <div class="form">
        ${input('Datum', `type="date" data-hj-draft="level.date" value="${esc(d.date)}" max="${realToday()}"`)}
        ${input('Vattnets djup', `${number} data-hj-draft="level.level" value="${esc(d.level)}"`, { unit: 'm', hint: `Full damm är ${fmt2(pond.depth)} m. Står vattnet 40 cm under full nivå skriver du ${fmt2(Math.max(pond.depth - 0.4, 0))}.` })}
      </div>
      ${errorLine(d.error)}
      <div class="logform__actions"><button type="submit" class="btn btn--primary">${icon('check')}Spara nivån</button></div>
    </form>
    ${listOf('Det du har skrivit in', nivaer.slice().reverse().map((x) => entry('level', x.date, `${fmt2(x.level)} m`)))}
  </section>`;
}

/** What is missing in the soil, from weighed samples: mm when it was full minus mm now, layer by layer. null until a layer is complete. */
export function missingFromSamples(d) {
  let sum = null;
  for (const [k] of LAYERS) {
    const raw = [d[`full${k}`], d[`now${k}`], d[`dens${k}`]];
    if (raw.every((x) => !x.trim())) continue;
    const [full, now, dens] = raw.map(parseNum);
    if (!(full > 0 && now >= 0 && dens > 0)) return null;
    sum = (sum ?? 0) + ((full - now) / 100) * dens * LAYER_MM;
  }
  return sum === null ? null : Math.max(Math.round(sum), 0);
}

// A field over 8 hectares is counted in parts, and Limna-hjärnan can ask about one of them. In the form "f3" is the whole field and "f3|b1" its first part.
const partCount = (f) => Math.ceil(f.areaHa / STORSTA_DEL - 1e-9);
const keyOf = (fieldId, part) => (part ? `${fieldId}|${part}` : fieldId);
const choicesOf = (f) => [[f.id, f.name], ...(partCount(f) > 1 ? Array.from({ length: partCount(f) }, (_, i) => [keyOf(f.id, `b${i + 1}`), `${f.name} (${i + 1} av ${partCount(f)})`]) : [])];
const PLACES = FEEL?.kansel.platser ?? 0;
const pickKey = (place, layer) => `feel${place}${layer}`;
const picksOf = (d) => Object.keys(d).filter((k) => /^feel\d/.test(k) && d[k]);
const capital = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/** What to feel for in this field on this day, as kanselvalet() in kansel.mjs gives it. null when it can't be said. */
export function feelFor(field, date) {
  if (!FEEL || !field || !isDate(date)) return null;
  const falt = faltTillHjarnan(fieldForYear(field, date.slice(0, 4)), date);
  return falt ? kanselvalet({ ...FEEL, falt, datum: date }) : { visa: false, skal: 'fel' };
}

/** The answers in the form as { mm, fel, fast, kansel }, or null until every one is given. */
export function missingFromFeel(d, valet) {
  if (!valet?.visa) return null;
  const kansel = Array.from({ length: PLACES }, (_, p) => valet.skikt.map((_, l) => d[pickKey(p, l)] ?? ''));
  if (kansel.flat().some((x) => !x)) return null;
  return { ...kanselTillMm({ kansel: FEEL.kansel, valet, platser: kansel }), kansel };
}

const NO_FEEL = {
  gar_inte: 'På mulljord och för jordgubbar går det inte att räkna om känslan till millimeter. Skriv in ett värde här om du har mätt.',
  ingen_groda: 'Ingen gröda växer på fältet den dagen, så det finns inget att känna efter.',
  fel: 'Limna-hjärnan kan inte räkna på fältet än. Kontrollera jorden och grödan under Mitt konto.',
};

function feelPart(d, valet) {
  if (!valet) return '<p class="hint">Välj fält och datum först. Då visas hur djupt du ska gräva och vad du ska känna efter.</p>';
  if (!valet.visa) return `<p class="hint">${NO_FEEL[valet.skal]}</p>`;
  const { skikt, val } = valet;
  const two = skikt.length > 1;
  const got = missingFromFeel(d, valet);
  const describe = ({ kod, text }) => (text.startsWith(capital(kod)) ? `<b>${esc(capital(kod))}</b>${esc(text.slice(kod.length))}` : `<b>${esc(capital(kod))}.</b> ${esc(text)}`);
  const pick = (p, l) => `<label class="fld"><span class="fld__label">Plats ${p + 1}, ${skikt[l].kann} cm ner</span><span class="fld__in"><select data-hj-draft="soil.${pickKey(p, l)}"><option value="">Välj</option>${val
    .map(({ kod }) => `<option value="${esc(kod)}"${d[pickKey(p, l)] === kod ? ' selected' : ''}>${esc(capital(kod))}</option>`).join('')}</select></span></label>`;
  return `<p class="card__line">Gräv på tre platser, minst 40 meter isär. Ta en näve jord ${skikt[0].kann} cm ner${two ? ` och en ${skikt[1].kann} cm ner. Blanda dem inte` : ''}.</p>
    <p class="card__line">Krama jorden hårt till en boll i handen. Tryck sedan ut den mellan tumme och pekfinger. Välj det som stämmer bäst:</p>
    <ul class="today__why">${val.map((x) => `<li>${describe(x)}</li>`).join('')}</ul>
    ${valet.osakert ? '<p class="hint">På sand är känslan extra osäker, så hjärnan ber aldrig om det här. Du får svara ändå.</p>' : ''}
    <div class="form">${Array.from({ length: PLACES }, (_, p) => skikt.map((_, l) => pick(p, l)).join('')).join('')}</div>
    <p class="card__line" role="status">${got ? `<b>Uppskattat: ungefär ${fmt0(got.mm)} mm vatten fattas</b> ner till rötternas djup, ${fmt0(valet.rotdjupM * 100)} cm. Hjärnan vet att det är en uppskattning.` : `Svara för alla tre platserna${two ? ' och båda djupen' : ''}, så räknar appen ut hur mycket vatten som fattas.`}</p>`;
}

function soilCard(v, fields) {
  const d = forms().soil;
  const wanted = v?.measure;
  const list = (entered().matningar ?? []).filter((x) => fields.some((f) => f.id === x.fieldId));
  const choices = fields.flatMap(choicesOf);
  const name = (x) => choices.find(([k]) => k === keyOf(x.fieldId, x.part))?.[1] ?? `${fields.find((f) => f.id === x.fieldId).name}, en del`;
  const picked = pickedField(d, wanted, choices);
  const valet = feelFor(fields.find((f) => f.id === picked.split('|')[0]), d.date);
  const cannot = !FEEL || valet?.skal === 'gar_inte';   // nothing to choose between
  const feel = d.way === 'feel' && !cannot;
  const way = (value, label) => `<button type="button" class="seg__btn" data-action="hj-way" data-way="${value}" aria-pressed="${feel === (value === 'feel')}">${label}</button>`;
  const sample = LAYERS.some(([k]) => d[`full${k}`] || d[`now${k}`] || d[`dens${k}`]);
  return `<section class="card logform">
    <header class="card__head"><h2>${icon('field')}Mätning i marken</h2></header>
    ${wanted ? `<p class="card__line"><b>Mät gärna ${esc(wanted.fieldName)}.</b> Då vet hjärnan bättre hur torrt det är.</p>` : ''}
    <p class="card__line">Hjärnan behöver veta hur många millimeter vatten som fattas ner till rötternas djup, jämfört med när marken är full. Mät före nattens vattning.</p>
    <form data-form="hj-soil" novalidate>
      <div class="form">
        <label class="fld"><span class="fld__label">Fält</span><span class="fld__in"><select data-hj-draft="soil.field"><option value="">Välj fält</option>${choices.map(([k, label]) => `<option value="${esc(k)}"${k === picked ? ' selected' : ''}>${esc(label)}</option>`).join('')}</select></span></label>
        ${input('Datum', `type="date" data-hj-draft="soil.date" value="${esc(d.date)}" max="${realToday()}"`)}
      </div>
      ${cannot ? '' : `<div class="seg" role="group" aria-label="Hur vet du det?">${way('feel', 'Känt på jorden')}${way('mm', 'Mätt eller vägt')}</div>`}
      ${feel ? feelPart(d, valet) : `${cannot && FEEL ? `<p class="hint">${NO_FEEL.gar_inte}</p>` : ''}<div class="form">
        ${input('Vatten som fattas', `${number} data-hj-draft="soil.mm" value="${esc(d.mm)}"`, { unit: 'mm', hint: '0 betyder att marken är full. Tar du flera prov skriver du medelvärdet.' })}
      </div>
      <details class="behind"${sample ? ' open' : ''}><summary>Räkna ut det från vägda jordprov</summary>
        <p class="hint">Vattenhalten är vattnets vikt genom den torra jordens vikt. Går rötterna djupare än 30 cm behövs båda skikten. Svaret skrivs i rutan för vatten som fattas.</p>
        ${LAYERS.map(([k, depth]) => `<p class="card__line"><b>${depth}</b></p><div class="form">
          ${input('Vattenhalt när marken var full', `${number} data-hj-draft="soil.full${k}" value="${esc(d[`full${k}`])}"`, { unit: 'vikt-%' })}
          ${input('Vattenhalt nu', `${number} data-hj-draft="soil.now${k}" value="${esc(d[`now${k}`])}"`, { unit: 'vikt-%' })}
          ${input('Jordens täthet', `${number} data-hj-draft="soil.dens${k}" value="${esc(d[`dens${k}`])}"`, { unit: 'g/cm³' })}
        </div>`).join('')}
      </details>`}
      ${errorLine(d.error)}
      <div class="logform__actions"><button type="submit" class="btn btn--primary">${icon('check')}${feel ? 'Spara svaret' : 'Spara mätningen'}</button></div>
    </form>
    <p class="card__line"><b>Att tänka på:</b> Finns det en backe i fältet som gulnar först? Rinner vattnet av ytan när ni vattnar? Hjärnan räknar inte med det, så titta till de ställena själv.</p>
    ${listOf('Det du har skrivit in', list.slice().reverse().map((x) => entry('soil', x.date, `${esc(name(x))}, ${x.kansel ? 'uppskattat ' : ''}${numText(x.mm)} mm fattas`, keyOf(x.fieldId, x.part))))}
  </section>`;
}

/** The field in the form: the one that was chosen, otherwise the one Limna-hjärnan asks about. */
function pickedField(d, wanted, choices) {
  const key = d.field || (wanted ? keyOf(wanted.fieldId, wanted.part) : '');
  const has = (k) => choices.some(([x]) => x === k);
  return has(key) ? key : has(key.split('|')[0]) ? key.split('|')[0] : '';   // an undivided field has no part to choose
}

/** The cuts of a ley: one box per date and an empty one for the next. */
function cutFields(f, i) {
  const year = realToday().slice(0, 4);
  const none = f.noCut === year;
  const dates = f.cutDates ?? [];
  const boxes = none ? [] : [...dates, ...(dates.length < MAX_CUTS ? [''] : [])];
  return boxes.map((d, n) => input(`${esc(f.name)}: slåtter ${n + 1}`, `type="date" data-hj="cut.${i}.${n}" value="${esc(d)}"`)).join('')
    + `<label class="check"><input type="checkbox" data-hj="nocut.${i}"${none ? ' checked' : ''}><span><b>${esc(f.name)} slås inte i år</b></span></label>`;
}

function limitsPart(c) {
  const { granser = {}, forbud = {} } = entered();
  const wrongEnd = forbud.fran && forbud.till && forbud.till < forbud.fran;
  const cap = (label, key, hint) => input(label, `${number} data-hj="granser.${key}" value="${granser[key] === undefined ? '' : esc(numText(granser[key]))}"`, { unit: 'm³', hint });
  return `<details class="behind"><summary>Tillstånd och gränser</summary>
      <div class="form">
        <label class="fld"><span class="fld__label">Vad har ni för uttaget?</span><span class="fld__in"><select data-hj="granser.tillstand">${[['', 'Inte svarat'], ['tillstand', 'Tillstånd'], ['anmalan', 'Anmälan'], ['inget', 'Inget av dem']]
          .map(([x, t]) => `<option value="${x}"${x === (granser.tillstand ?? '') ? ' selected' : ''}>${t}</option>`).join('')}</select></span></label>
        ${cap('Högsta uttag per år', 'uttag_max_ar_m3', 'Räknas mot det som är loggat i år.')}
        ${cap('Högsta uttag per dygn', 'uttag_max_dygn_m3', 'En natt räknas till dygnet den slutar.')}
        ${input('Bevattningsförbud från', `type="date" data-hj="forbud.fran" value="${esc(forbud.fran ?? '')}"`, { hint: 'Bara om förbudet gäller vattnet i er damm. Töm rutan när det har hävts.' })}
        ${input('Förbudet gäller till och med', `type="date" data-hj="forbud.till" value="${esc(forbud.till ?? '')}"`, { hint: 'Lämna tomt om det gäller tills vidare.' })}
      </div>
      <p class="hint">Hjärnan föreslår inte en vattning som bryter mot det du skriver här. Det som är tomt räknas som okänt, inte som fritt.</p>
      ${wrongEnd ? `<p class="limit">${icon('warn')}Förbudet slutar innan det börjar. Tills du har rättat det räknas det som att det gäller tills vidare.</p>` : ''}
    </details>
    <details class="behind"><summary>Skörd och väntetid</summary>
      <div class="form">${c.fields.map((f, i) => (NOT_HARVESTED_ONCE.includes(f.crop) ? '' : input(`${esc(f.name)}: nästa skörd`, `type="date" data-hj="field.${i}.harvestReal" value="${esc(f.harvestReal ?? '')}"`)
        + input(`${esc(f.name)}: väntetid före skörd`, `${number} data-hj="wait.${i}" value="${f.harvestWaitH === undefined ? '' : esc(numText(f.harvestWaitH))}"`, { unit: 'timmar' }))).join('')}</div>
      <p class="hint">Hur länge det måste gå mellan vattning och skörd bestämmer ni eller er köpare. Skriv 0 om det inte finns något krav.</p>
    </details>`;
}

function settingsPart(c) {
  const p = c.pump;
  const pumpField = (label, key, unit, hint) => input(label, `${number} data-hj="pump.${key}" value="${esc(numText(p[key]))}"`, { unit, hint });
  return `
    <p class="card__line">Skriv in regn och dammens nivå under <a class="ul" href="#/plan">Bevattning</a>. Det hjärnan frågar om en gång fyller du i här.</p>
    <details class="behind"><summary>Fälten</summary>
      <div class="form">${c.fields.map((f, i) => {
        const crop = f.crop === 'raps' && f.rapeSeason === 'winter' ? 'hostraps' : f.crop;
        return input(`${esc(f.name)}: ${startWord(crop)}`, `type="date" data-hj="field.${i}.sowDateReal" value="${esc(f.sowDateReal ?? '')}"`)
          + (f.crop === 'raps' ? `<label class="fld"><span class="fld__label">${esc(f.name)}: vilken raps?</span><span class="fld__in"><select data-hj="field.${i}.rapeSeason">${[['', 'Inte svarat'], ['spring', 'Vårraps'], ['winter', 'Höstraps']]
            .map(([x, t]) => `<option value="${x}"${x === (f.rapeSeason ?? '') ? ' selected' : ''}>${t}</option>`).join('')}</select></span></label>` : '')
          + (f.crop === 'slattervall' ? cutFields(f, i) : '');
      }).join('')}</div>
      <p class="hint">Det riktiga datumet i år. Skriv om det varje år. Sådatumet under Fält hör till appens demosäsong och används inte här.</p>
    </details>
    ${limitsPart(c)}
    <details class="behind"><summary>Bevattningsmaskinen</summary>
      <div class="form">
        ${pumpField('Antal maskiner', 'machines', 'st')}
        ${pumpField('Giva ni brukar ge', 'usualDoseMm', 'mm')}
        ${pumpField('Pumpens flöde', 'flowM3h', 'm³/h', 'Till alla maskiner tillsammans.')}
        ${pumpField('Timmar per natt', 'maxHoursPerNight', 'h')}
        ${pumpField('Tid för att flytta och starta', 'moveHours', 'h', 'Per natt och maskin. Skriv 0 om det inte tar någon tid.')}
      </div>
      <label class="check"><input type="checkbox" data-hj="pump.confirmed"${p.confirmed ? ' checked' : ''}><span><b>Siffrorna gäller vår maskin</b> Flöde och timmar börjar med exempelgårdens värden. Hjärnan frågar tills du har kryssat här.</span></label>
    </details>
    <details class="behind"><summary>Loggen</summary>
      <div class="form">${input('All vattning är inskriven från', `type="date" data-hj="loggFran" value="${esc(entered().loggFran ?? '')}" max="${realToday()}"`, { hint: 'Lämnar du det tomt räknar hjärnan med att inget vattnades de nätter som saknas i loggen.' })}</div>
    </details>
    ${source ? `<p class="hint">Hjärnans filer är från ${esc(dateShort(source.datum))} ${esc(source.datum.slice(0, 4))}, version ${esc(source.commit.slice(0, 7))}.</p>` : ''}`;
}

// --- Events ------------------------------------------------------------------

const isDate = (x) => /^\d{4}-\d{2}-\d{2}$/.test(x);
const store = () => (app.state().config.hjarna ??= {});
const on = () => app.state().demo.hjarna;

/** The advice as a row in the irrigation log, on the evening it was for, also when it is answered the morning after. */
function toLog(r) {
  app.state().log.push({
    id: `${r.key}#${Date.now()}`, key: r.key, fieldId: r.fieldId, date: r.date, mm: r.mm, volumeM3: r.volumeM3, ts: Date.now(),
    ...(r.nights > 1 ? { nights: r.nights } : {}),   // the caps count it night by night
  });
}

function onClick(ev) {
  const el = ev.target.closest('[data-action^="hj-"]');
  if (!el || !on()) return;
  const action = el.dataset.action;
  if (action === 'hj-way') {
    Object.assign(forms().soil, { way: el.dataset.way, error: '' });
    return app.render();
  }
  if (action === 'hj-done') {
    unanswered(mem.visa?.tonight).forEach(toLog);
  } else if (action === 'hj-yes' || action === 'hj-no') {
    const row = (mem.open ?? []).find((r) => r.key === el.dataset.key);
    if (row && action === 'hj-yes' && !logged(row.key)) toLog(row);
    mem.open = (mem.open ?? []).filter((r) => r !== row);
    writeMem();
  } else if (action === 'hj-remove') {
    const h = store();
    const { kind, date, field } = el.dataset;
    if (kind === 'level') h.nivaer = h.nivaer.filter((x) => x.date !== date);
    else if (kind === 'soil') h.matningar = h.matningar.filter((x) => x.date !== date || keyOf(x.fieldId, x.part) !== field);
    else for (const k of ['egen', 'rattat']) h[k] = (h[k] ?? []).filter((x) => x.datum !== date);
  }
  return app.save();
}

function onInput(ev) {
  const path = ev.target.dataset?.hjDraft;
  if (!path) return;
  const [form, key] = path.split('.');
  const d = forms()[form];
  if (path === 'soil.field') for (const k of picksOf(d)) delete d[k];   // another soil has other answers
  d[key] = ev.target.value;
  if (form === 'soil' && /^(full|now|dens)/.test(key)) {
    const mm = missingFromSamples(draft.soil);
    if (mm === null) return;
    draft.soil.mm = numText(mm);
    document.querySelector('[data-hj-draft="soil.mm"]').value = draft.soil.mm;
  }
}

/** One entry per day, in order of date. */
const put = (list = [], key, row) => [...list.filter((x) => x[key] !== row[key]), row].sort((a, b) => (a[key] < b[key] ? -1 : 1));

function onSubmit(ev) {
  const kind = ev.target.dataset.form;
  const saveIt = { 'hj-rain': saveRain, 'hj-level': saveLevel, 'hj-soil': saveSoil }[kind];
  if (!saveIt) return;
  ev.preventDefault();
  const form = kind.slice(3);
  // The box can show the field Limna-hjärnan asked about without anyone having picked it.
  if (form === 'soil') forms().soil.field = ev.target.querySelector('select').value;
  const d = forms()[form];
  d.error = saveIt(d);
  if (d.error) return app.render();
  draft[form] = blankDraft()[form];
  app.save();
}

/** Saves the reading, or returns what is wrong with it. */
function saveRain(d) {
  const mm = parseNum(d.mm);
  const et0 = d.et0.trim() ? parseNum(d.et0) : null;
  if (!isDate(d.datum) || d.datum > realToday()) return 'Ange dagen då du läste av mätaren.';
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.klockan)) return 'Ange klockslaget då du läste av mätaren.';
  if (d.mm.trim() || et0 === null) {
    if (!Number.isFinite(mm) || mm < 0) return 'Ange hur många millimeter regn det var i mätaren. Skriv 0 om den var tom.';
    if (mm > 300) return 'Mer än 300 mm verkar för mycket. Kontrollera siffran.';
  }
  if (et0 !== null && !(et0 >= 0 && et0 <= 12)) return 'Avdunstningen ska vara mellan 0 och 12 mm för ett dygn.';
  if (d.fran && !(isDate(d.fran) && d.fran < d.datum)) return 'Mätaren ska ha tömts före dagen du läste av den.';
  const h = store();
  if (d.mm.trim()) h.egen = put(h.egen, 'datum', { datum: d.datum, klockan: d.klockan, mm, ...(d.fran ? { fran: d.fran } : {}) });
  if (et0 !== null) h.rattat = put(h.rattat, 'datum', { datum: d.datum, et0 });
  return '';
}

function saveLevel(d) {
  const level = parseNum(d.level);
  const { depth } = app.state().config.pond;
  if (!isDate(d.date) || d.date > realToday()) return 'Ange dagen då du mätte.';
  if (!Number.isFinite(level) || level < 0) return 'Ange vattnets djup i meter.';
  if (level > depth) return `Dammen är ${fmt2(depth)} m djup när den är full. Kontrollera siffran.`;
  const h = store();
  h.nivaer = put(h.nivaer, 'date', { date: d.date, level });
  return '';
}

function saveSoil(d) {
  if (!d.field) return 'Välj fältet du mätte.';
  if (!isDate(d.date) || d.date > realToday()) return 'Ange dagen då du mätte.';
  const [fieldId, part] = d.field.split('|');
  const keep = (row) => {
    // One answer per day for the same soil: the whole field takes the place of its parts, and the other way round.
    const h = store();
    h.matningar = [...(h.matningar ?? []).filter((x) => x.fieldId !== fieldId || x.date !== d.date || (part && x.part && x.part !== part)),
      { fieldId, ...(part ? { part } : {}), date: d.date, ...row }].sort((a, b) => (a.date < b.date ? -1 : 1));
    return '';
  };
  const valet = feelFor(app.state().config.fields.find((f) => f.id === fieldId), d.date);
  if (d.way === 'feel' && FEEL && valet?.skal !== 'gar_inte') {
    if (!valet.visa) return NO_FEEL[valet.skal];
    const got = missingFromFeel(d, valet);
    return got ? keep(got) : `Svara för alla tre platserna${valet.skikt.length > 1 ? ' och båda djupen' : ''}.`;
  }
  const mm = parseNum(d.mm);
  for (const [k, depth] of LAYERS) {
    const raw = [d[`full${k}`], d[`now${k}`], d[`dens${k}`]];
    if (raw.every((x) => !x.trim())) continue;
    if (missingFromSamples({ ...blankDraft().soil, fullA: raw[0], nowA: raw[1], densA: raw[2] }) === null) return `Fyll i alla tre rutorna för ${depth}, eller töm dem.`;
    const dens = parseNum(raw[2]);
    if (dens < 1 || dens > 1.9) return 'Jordens täthet brukar vara 1,0 till 1,9 g/cm³. Kontrollera vikterna.';
  }
  if (!Number.isFinite(mm) || mm < 0) return 'Ange hur många millimeter vatten som fattas. Skriv 0 om marken var full.';
  return keep({ mm });
}

/** The soil form follows the field, the day and the answers. The page is updated in place, and that leaves the boxes as they were, so they are set here. */
function showSoilForm() {
  app.render({ inPlace: true });
  for (const el of document.querySelectorAll('select[data-hj-draft^="soil.feel"]')) el.value = draft.soil[el.dataset.hjDraft.slice(5)] ?? '';
}

/** The questions that are answered once, under Mitt konto. An empty answer is no answer. */
function onChange(ev) {
  const el = ev.target;
  if (/^soil\.(field|date|feel)/.test(el.dataset?.hjDraft ?? '')) return showSoilForm();
  const path = el.dataset?.hj;
  if (!path) return;
  const [what, a, b] = path.split('.');
  const { config } = app.state();
  if (what === 'cut' || what === 'nocut' || what === 'wait' || what === 'granser' || what === 'forbud') {
    changeLimit(what, a, b, el, config.fields[+a]);
    return app.save({ inPlace: true });
  }
  const target = what === 'field' ? config.fields[+a] : what === 'pump' ? config.pump : store();
  const key = b ?? a ?? what;
  if (!target) return;
  if (el.type === 'checkbox') {
    target[key] = el.checked;
  } else if (what === 'pump') {
    const n = parseNum(el.value);
    const needed = key === 'flowM3h' || key === 'maxHoursPerNight';   // the app's own pages count with these
    if (!el.value.trim() && !needed) delete target[key];
    else if (n > 0 && (key !== 'machines' || Number.isInteger(n))) target[key] = n;
    else if (n === 0 && key === 'moveHours') target[key] = 0;
    else el.value = numText(target[key]);
  } else if (!el.value) {
    delete target[key];
  } else {
    target[key] = el.value;
  }
  app.save({ inPlace: true });
}

function changeLimit(what, a, b, el, field) {
  const set = (target, key, value) => { if (value === undefined) delete target[key]; else target[key] = value; };
  // Empty is no answer, 0 is an answer. What is not a number leaves the box as it was.
  const amount = (old) => {
    if (!el.value.trim()) return undefined;
    const n = parseNum(el.value);
    return Number.isFinite(n) && n >= 0 ? n : old;
  };
  if (what === 'cut') {
    // A date being typed is empty for a moment, so a box in the middle keeps its place.
    const dates = [...(field.cutDates ?? [])];
    dates[+b] = isDate(el.value) ? el.value : '';
    while (dates.length && !dates.at(-1)) dates.pop();
    set(field, 'cutDates', dates.length ? dates : undefined);
  } else if (what === 'nocut') {
    set(field, 'noCut', el.checked ? realToday().slice(0, 4) : undefined);
  } else if (what === 'wait') {
    set(field, 'harvestWaitH', amount(field.harvestWaitH));
    el.value = numText(field.harvestWaitH ?? '');
  } else {
    const h = store();
    const group = (h[what] ??= {});
    if (what === 'forbud') return set(group, a, isDate(el.value) ? el.value : undefined);
    if (a === 'tillstand') return set(group, a, el.value || undefined);
    set(group, a, amount(group[a]));
    el.value = numText(group[a] ?? '');
  }
  return undefined;
}
