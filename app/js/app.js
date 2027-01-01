// Shell, routing and events. State lives here; everything shown is rebuilt
// from one snapshot each time something changes.

import { buildSnapshot } from './model.js';
import { loadState, saveState, saveFailed, freshState, fromSaved, HJARNA_FIELD_KEYS } from './store.js';
import { realToday, toSeason } from './defaults.js';
import { CROPS } from './crops.js';
import { chooseSoil } from './soil.js';
import { M3_PER_MM_HA } from './calc.js';
import { clearCharts, mountCharts } from './charts.js';
import { mountMap } from './map.js';
import { phoneFarm } from './showcase.js';
import { weatherState, refreshWeather, dailySummary, placeName, refreshPlace } from './weather.js';
import { apiState, startBuoy, syncLog, pushChanges, setApiUrl, setApiKey, fetchBlocks, login, register, verifyEmail, resendVerify, logout, account, fetchFarm, saveFarm,
  acceptTerms, changePassword, forgotPassword, resetPassword, exportAccount, deleteAccount, refreshAccount } from './api.js';
import * as onboard from './onboard.js';
import { icon } from './icons.js';
import { patchHtml } from './patch.js';
import { EMBEDDED, clock, escapeHtml, parseNum } from './util.js';
import * as views from './views.js';

let state = loadState();

// What the server was last told, so each change sends only what is new.
const copy = (x) => JSON.parse(JSON.stringify(x));
let sent = { log: copy(state.log), config: JSON.stringify(state.config) };

// Choices that only affect what is shown, not the farm's data.
const ui = { accountMode: 'login', pondMetric: 'lvl', pondRange: 'week', balanceRange: 'week', outlookRange: 'week', priceCrop: null, mapHeat: 'on', mapSelected: null, wxSource: 'smhi', liveMetric: 'ph', liveRange: '6' };

const NAV = [
  { route: 'oversikt', label: 'Översikt', icon: 'home' },
  { route: 'vatten', label: 'Vatten', icon: 'pond' },
  { route: 'aker', label: 'Åkern', icon: 'field' },
  { route: 'plan', label: 'Bevattning', icon: 'plan' },
  { route: 'vader', label: 'Väder', icon: 'cloudsun' },
  { route: 'ekonomi', label: 'Ekonomi', icon: 'money' },
  { route: 'larm', label: 'Larm', icon: 'bell', extra: true },
  { route: 'konto', label: 'Mitt konto', icon: 'user', extra: true },
];

/** The demo runs on the real date and clock; the simulation makes it play like midsummer. */
const demoNow = () => Date.now();

// Pages reached from a button, not from the menu.
const HIDDEN = { 'ny-gard': 'Lägg in din gård', verifiera: 'Bekräfta e-post', 'nytt-losenord': 'Nytt lösenord' };

// Old addresses that still work.
const ALIAS = { installningar: 'konto' };

function currentRoute() {
  const [raw, param] = location.hash.replace(/^#\/?/, '').split('/');
  // The pond page used to be #/damm: old links and bookmarks land on the pond under Vatten.
  if (raw === 'damm') return { route: 'vatten', param: state.config.pond.id };
  const route = ALIAS[raw] ?? raw;
  return { route: NAV.some((n) => n.route === route) || HIDDEN[route] ? route : 'oversikt', param };
}

function renderShell(snapshot, route, setHtml) {
  const alarmCount = snapshot.alarms.length;
  const latest = snapshot.pond.latest;

  setHtml(document.getElementById('top'), `
    <a class="brand" href="#/oversikt" aria-label="LIMNA, till översikten"><i class="brand__ic" aria-hidden="true"></i><i class="brand__wm" aria-hidden="true"></i></a>
    <span class="top__farm">${escapeHtml(snapshot.farm.name)}</span>
    <a class="iconbtn" href="#/larm" aria-label="Larm${alarmCount ? `, ${alarmCount} aktiva` : ''}"${route === 'larm' ? ' aria-current="page"' : ''}>
      ${icon('bell')}${alarmCount ? `<span class="badge">${alarmCount}</span>` : ''}</a>
    <a class="acctbtn${account() ? ' is-in' : ''}" href="#/konto"${route === 'konto' ? ' aria-current="page"' : ''}>${icon('user')}<span>${account() ? 'Mitt konto' : 'Logga in'}</span></a>`);

  setHtml(document.getElementById('nav'), `
    <a class="brand brand--side" href="#/oversikt" aria-label="LIMNA, till översikten"><i class="brand__ic" aria-hidden="true"></i><i class="brand__wm" aria-hidden="true"></i></a>
    <span class="nav__farm">${escapeHtml(snapshot.farm.name)}</span>
    ${NAV.map((n) => `<a class="nav__item${n.extra ? ' nav__item--extra' : ''}${n.route === 'konto' ? ` nav__item--acct${account() ? ' is-in' : ''}` : ''}" href="#/${n.route}"${n.route === route ? ' aria-current="page"' : ''}>
      ${icon(n.icon)}<span>${n.route === 'konto' && !account() ? 'Logga in' : n.label}</span>${n.route === 'larm' && alarmCount ? `<span class="badge">${alarmCount}</span>` : ''}
    </a>`).join('')}`);

  // Quiet when all is well: the line only shows when something is wrong. What was not saved comes first.
  const line = document.getElementById('statusline');
  line.className = `statusline${latest.silent ? ' statusline--warn' : ''}`;
  line.hidden = !latest.silent;
  line.innerHTML = latest.silent
    ? `${icon('nosignal')}<span><b>Bojen är tyst sedan ${clock(latest.t)}.</b> Appen visar senast kända värden.</span>`
    : '';
  const problem = saveFailed
    ? '<b>Det du ändrade är inte sparat.</b> Webbläsaren har inte plats eller tillåter det inte. Det försvinner när du stänger appen, så skriv upp det.'
    : hjarnaMissing && state.demo.hjarna ? '<b>Limna-hjärnan gick inte att hämta.</b> Nu visas appens eget råd. Öppna appen igen när du har nät.' : '';
  if (problem) {
    line.className = 'statusline statusline--warn';
    line.hidden = false;
    line.innerHTML = `${icon('warn')}<span>${problem}</span>`;
  }
}

// --- Limna-hjärnan (test) ----------------------------------------------------
// Everything about it is in hjarna.js, fetched only when the test is turned on under Mitt konto.

let hjarna = null;
let hjarnaMissing = false;
let hjarnaLoading = false;

async function loadHjarna() {
  if (hjarnaLoading) return;
  hjarnaLoading = true;
  try {
    const module = await import('./hjarna.js');
    module.setupHjarna({ render, state: () => state, save: commit });
    hjarna = module;
    hjarnaMissing = false;
  } catch {
    hjarnaMissing = true;
  }
  hjarnaLoading = false;
  render();
}

let lastSnapshot = null;

/** `inPlace` keeps the page's elements and only updates what differs, see patch.js. */
function render({ keepScroll = true, inPlace = false } = {}) {
  const testOn = state.demo.hjarna && !EMBEDDED;
  if (testOn && !hjarna && !hjarnaMissing) {
    loadHjarna();   // draws the page when it is here, so the app's own advice never flashes by
    return;
  }
  const setHtml = inPlace ? patchHtml : (el, html) => { el.innerHTML = html; };
  const { route, param } = currentRoute();
  const snapshot = buildSnapshot(state.config, state.log, state.demo, realToday(), demoNow(), apiState().buoy);
  lastSnapshot = snapshot;
  if (!ui.priceCrop || !snapshot.economy.prices.some((p) => p.cropId === ui.priceCrop)) {
    ui.priceCrop = snapshot.economy.prices[0]?.cropId ?? null;
  }
  if (testOn) hjarna?.applyHjarna(snapshot);
  else hjarna?.stopHjarna();

  const view = document.getElementById('view');
  const scroll = window.scrollY;
  const openDetails = [...view.querySelectorAll('details[open] > summary')].map((el) => el.textContent);
  clearCharts();
  renderShell(snapshot, route, setHtml);

  let html;
  if (account()?.needsTerms) html = views.termsPage(loginState());
  else if (route === 'vatten') html = param ? views.waterDetail(snapshot, param, ui) : views.water(snapshot);
  else if (route === 'aker') html = param ? views.fieldDetail(snapshot, param) : views.fields(snapshot, ui);
  else if (route === 'plan') html = views.plan(snapshot, ui);
  else if (route === 'ekonomi') html = views.economy(snapshot, ui);
  else if (route === 'vader') html = weatherView(snapshot);
  else if (route === 'larm') html = views.alarms(snapshot);
  else if (route === 'konto') html = views.settings(snapshot, state.demo, apiState(), loginState());
  else if (route === 'ny-gard') html = onboard.view();
  else if (route === 'nytt-losenord') html = views.resetPage(loginState());
  else if (route === 'verifiera') {
    html = views.verifyPage({ busy: verifying === param && !verifyMsg, message: verifyMsg });
    onVerify(param);
  }
  else html = views.overview(snapshot, farmForecast());
  setHtml(view, html);
  view.dataset.route = route;

  // Keep opened sections open across a re-render.
  view.querySelectorAll('details > summary').forEach((el) => {
    if (openDetails.includes(el.textContent)) el.parentElement.open = true;
  });
  mountCharts(view);
  mountMap(view, route === 'ny-gard' ? onboard.onMapTap : selectOnMap, route === 'ny-gard' ? onboard.onMapView : null);
  if (inPlace) { /* nothing moved */ } else if (keepScroll) window.scrollTo(0, scroll);
  else window.scrollTo(0, 0);
  document.title = `${NAV.find((n) => n.route === route)?.label ?? HIDDEN[route]} · Limnas demo-app`;
}

/** Tapping a field or the pond on the map shows it underneath. Tapping it again, or the ground, clears it. */
function selectOnMap(id) {
  ui.mapSelected = id === ui.mapSelected ? null : id;
  render();
}

// --- Weather ---------------------------------------------------------------
// The real forecast uses the real clock; the rest of the demo plays on a summer day.

// Both pages that show the weather follow the farm's own place.
const onWeather = () => {
  if (['vader', 'oversikt'].includes(currentRoute().route)) requestAnimationFrame(() => render());
};

/** SMHI's days for the farm's place, or null while there is none to show (the overview then uses the demo's). */
function farmForecast() {
  const loc = state.config.farm.location;
  refreshWeather(loc, onWeather);
  const wx = weatherState(loc);
  return wx.forecast ? dailySummary(wx.forecast, Date.now(), loc.lat) : null;
}

function weatherView(snapshot) {
  const loc = state.config.farm.location;
  refreshWeather(loc, onWeather);
  refreshPlace(loc, onWeather);
  const wx = weatherState(loc);
  const now = Date.now();
  const days = wx.forecast ? dailySummary(wx.forecast, now, loc.lat) : [];
  return views.weather(snapshot, ui, wx, now, days, placeName(loc));
}

function commit(options) {
  saveState(state);
  const config = JSON.stringify(state.config);
  pushChanges(state.config, sent.log, state.log, config !== sent.config);
  sent = { log: copy(state.log), config };
  render(options);
}

// --- Settings --------------------------------------------------------------

function setPath(object, path, value) {
  const keys = path.split('.');
  let target = object;
  for (const key of keys.slice(0, -1)) target = target[key];
  target[keys[keys.length - 1]] = value;
}

function onSettingChange(input) {
  const path = input.dataset.path;
  let value = input.value;
  if ('number' in input.dataset) {
    value = parseNum(value);
    const mayBeZero = /waterFee|levelMargin|a0$/.test(path);
    if (!Number.isFinite(value) || value < 0 || (value === 0 && !mayBeZero)) return render({ inPlace: true });
  } else if (input.type === 'date') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return render({ inPlace: true });
    // The form shows real dates; the farm keeps them in the demo season's frame.
    if (/sowDate$/.test(path)) value = toSeason(value, realToday());
  } else {
    value = value.trim();
    if (!value && /name$/.test(path)) return render({ inPlace: true });
  }
  const soilPick = path.match(/^fields\.(\d+)\.soil$/);
  if (soilPick) state.config.fields[+soilPick[1]].soil = chooseSoil(state.config.fields[+soilPick[1]].soil, value);
  else setPath(state.config, path, value);

  // Keep the pond geometry possible, and give a new crop its usual yield and sowing date.
  const pond = state.config.pond;
  if (pond.aMax < pond.a0) pond.aMax = pond.a0;
  if (pond.hMin >= pond.depth) pond.hMin = Math.max(0, Math.round((pond.depth - 0.1) * 100) / 100);
  const crop = path.match(/^fields\.(\d+)\.crop$/);
  if (crop) {
    const field = state.config.fields[+crop[1]];
    Object.assign(field, { yieldTHa: CROPS[value].yieldTHa, sowDate: onboard.seasonDate(value) });
    for (const k of HJARNA_FIELD_KEYS) delete field[k];
  }
  commit({ inPlace: true });
}

// --- Logging irrigation by hand -------------------------------------------

// The open form is a draft in ui, so the minute-by-minute re-render keeps what has been filled in.
// Typing only updates the lines that depend on it. A full render here would replace the Save
// button in the middle of the press that left the field, and the press would be lost.
function onLogInput(input) {
  const draft = ui.log;
  if (!draft) return;
  const key = input.dataset.log;
  if (key === 'field') {
    draft.fields = draft.fields.filter((id) => id !== input.value);
    if (input.checked) draft.fields.push(input.value);
  } else {
    draft[key] = input.value;
  }
  draft.error = '';
  const form = input.closest('form');
  form.querySelector('[data-log-error]')?.remove();
  form.querySelector('[data-log-volume]').innerHTML = views.logVolume(state.config.fields, draft);
}

function saveLog() {
  const draft = ui.log;
  const mm = parseNum(draft.mm);
  const fields = state.config.fields.filter((f) => draft.fields.includes(f.id));
  let error = '';
  if (!fields.length) error = 'Välj minst ett fält.';
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) error = 'Ange ett datum.';
  else if (draft.date > realToday()) error = 'Datumet kan inte ligga i framtiden.';
  else if (!Number.isFinite(mm) || mm <= 0) error = 'Ange hur många millimeter du vattnade.';
  else if (mm > 100) error = 'Mer än 100 mm på en gång verkar för mycket. Kontrollera siffran.';
  if (error) {
    draft.error = error;
    return render();
  }
  const ts = demoNow();
  for (const f of fields) {
    state.log.push({
      id: `manual-${f.id}#${ts}`, key: `manual-${f.id}-${draft.date}`, fieldId: f.id, date: draft.date,
      mm, volumeM3: mm * f.areaHa * M3_PER_MM_HA, ts, source: 'manual',
    });
  }
  ui.log = null;
  commit();
}

document.addEventListener('submit', (ev) => {
  if (ev.target.dataset.form === 'login' || ev.target.dataset.form === 'register') {
    ev.preventDefault();
    onLogin(ev.target, ev.target.dataset.form === 'register');
    return;
  }
  if (ACCOUNT_FORMS[ev.target.dataset.form]) {
    ev.preventDefault();
    ACCOUNT_FORMS[ev.target.dataset.form](ev.target);
    return;
  }
  if (ev.target.dataset.form === 'ob-search') {
    ev.preventDefault();
    onboard.onSubmit();
    return;
  }
  if (ev.target.dataset.form !== 'log') return;
  ev.preventDefault();
  saveLog();
});

document.addEventListener('input', (ev) => {
  if (ev.target.dataset.log) onLogInput(ev.target);
  if (ev.target.dataset.ob) onboard.onInput(ev.target);
});

// --- Events ----------------------------------------------------------------

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  if (action.startsWith('ob-')) {
    onboard.onAction(el);
    return;
  }

  if (action === 'log-open') {
    // Start with the fields the plan wanted tonight ticked, if any.
    const tonight = lastSnapshot?.plan.tonight.passes.map((p) => p.fieldId) ?? [];
    ui.log = { fields: [...new Set(tonight)], date: lastSnapshot?.hjarna?.evening ?? realToday(), mm: '', error: '' };
    render();
    document.querySelector('.logform')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } else if (action === 'log-cancel') {
    ui.log = null;
    render();
  } else if (action === 'ui') {
    ui[el.dataset.key] = el.dataset.value;
    render();
  } else if (action === 'weather-retry') {
    refreshWeather(state.config.farm.location, onWeather, { force: true });
    render();
  } else if (action === 'done') {
    state.log.push({
      id: `${el.dataset.key}#${Date.now()}`,
      key: el.dataset.key,
      fieldId: el.dataset.field,
      date: realToday(),
      mm: Number(el.dataset.mm),
      volumeM3: Number(el.dataset.m3),
      ts: demoNow(),
    });
    commit();
  } else if (action === 'done-tonight') {
    // The home screen's one button ticks off every pass planned for tonight.
    for (const p of lastSnapshot?.plan.tonight.passes ?? []) {
      state.log.push({
        id: `${p.key}#${Date.now()}`, key: p.key, fieldId: p.fieldId, date: realToday(),
        mm: p.mm, volumeM3: p.volumeM3, ts: demoNow(),
      });
    }
    commit();
  } else if (action === 'undo-today') {
    state.log = state.log.filter((e) => e.date !== realToday());
    commit();
  } else if (action === 'undo') {
    state.log = state.log.filter((e) => e.id !== el.dataset.id);
    commit();
  } else if (action === 'scenario') {
    state.demo.scenario = el.dataset.value;
    state.log = []; // ticked-off irrigations belong to the scenario they were made in
    commit();
  } else if (action === 'resend-verify') {
    onResend();
  } else if (action === 'account-mode') {
    ui.accountMode = el.dataset.value;
    pendingEmail = '';
    needsVerify = false;
    resent = false;
    loginMsg = '';
    accountNote = null;
    render();
  } else if (action === 'export-account') {
    onExport();
  } else if (action === 'logout') {
    onLogout();
  } else if (action === 'reset' && state.account) {
    // The farm belongs to the account: only the demo's display choices go back.
    state.demo = freshState().demo;
    commit();
  } else if (action === 'reset') {
    if (confirm('Återställa demon? Gården, fälten och avbockade bevattningar går tillbaka till utgångsläget.')) {
      state = freshState();
      commit();
    }
  } else if (action === 'add-field') {
    state.config.fields.push({
      id: `f${Date.now()}`,
      name: `Fält ${state.config.fields.length + 1}`,
      areaHa: 2,
      crop: 'potatis',
      sowDate: '2026-05-01', // in the demo season's frame, like DEFAULT_CONFIG
      soil: { class: 'lattlera', source: 'default' },
      yieldTHa: CROPS.potatis.yieldTHa,
      sensorId: '',
    });
    commit();
  } else if (action === 'remove-field') {
    const field = state.config.fields[+el.dataset.index];
    if (field && confirm(`Ta bort ${field.name}?`)) {
      state.config.fields.splice(+el.dataset.index, 1);
      state.log = state.log.filter((e) => e.fieldId !== field.id);
      commit();
    }
  }
});

document.addEventListener('change', (ev) => {
  const el = ev.target;
  if ('apiUrl' in el.dataset) {
    setApiUrl(el.value, onApi);
    connect();
    return;
  }
  if ('apiKey' in el.dataset) {
    setApiKey(el.value);
    connect();
    return;
  }
  if (el.dataset.path) onSettingChange(el);
  else if (el.dataset.demo) {
    state.demo[el.dataset.demo] = el.checked;
    commit();
  }
});

window.addEventListener('hashchange', () => render({ keepScroll: false }));

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    mountCharts(document.getElementById('view'));
    const r = currentRoute().route;
    mountMap(document.getElementById('view'), r === 'ny-gard' ? onboard.onMapTap : selectOnMap, r === 'ny-gard' ? onboard.onMapView : null);
  }, 150);
});

// Redraw every minute: the clock moves, and the demo's readings follow it.
// Leave the page alone while someone is typing.
setInterval(() => {
  const active = document.activeElement;
  if (active && /^(INPUT|SELECT|TEXTAREA)$/.test(active.tagName)) return;
  render();
}, 60000);

onboard.setupOnboard({ render: () => render(), state: () => state, save: commit, fetchBlocks });

// Not inside the phone on limna.se's front page: the visitor has not opened the app,
// so it installs nothing in their browser there (lagen om elektronisk kommunikation 9 kap. 28 §).
if ('serviceWorker' in navigator && !EMBEDDED) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// --- The server --------------------------------------------------------------
// Optional: without an answer the app runs on the simulator and the browser alone.

let wasOnline = false;
let syncing = false;
let synced = false;

function onApi() {
  // The login ran out on the server: this browser goes back to the demo.
  if (state.account && !account()) {
    loginMsg = 'Inloggningen har gått ut. Logga in igen.';
    leaveAccount();
    return;
  }
  // The server came back after being away: bring the log up to date without a reload.
  const online = apiState().status === 'online';
  if (!online) synced = false;          // anything done from now on must be sent when it returns
  if (online && !wasOnline && !synced) syncNow();
  wasOnline = online;

  const active = document.activeElement;
  if (active && /^(INPUT|SELECT|TEXTAREA)$/.test(active.tagName)) return;
  render();
}

async function syncNow() {
  if (syncing) return;
  syncing = true;
  try {
    const before = new Set(state.log.map((e) => e.id));
    const merged = await syncLog(state.config, state.log);
    if (merged) {
      // Add only what came from the server. Anything logged or undone here while the
      // sync was under way is already in state.log and must not be overwritten.
      const fromServer = merged.filter((e) => !before.has(e.id));
      const here = new Set(state.log.map((e) => e.id));
      state.log = [...state.log, ...fromServer.filter((e) => !here.has(e.id))];
      saveState(state);
      sent = { log: copy(state.log), config: JSON.stringify(state.config) };
      synced = true;
    }
  } finally {
    syncing = false;
  }
}

// --- Login -------------------------------------------------------------------
// An account opens one farm on the server and the buoys linked to it. The demo
// this browser had before is kept aside and comes back at logout.

const BEFORE_LOGIN = 'limna.demo.beforeLogin';
let loginMsg = '';
let loggingIn = false;
let justJoined = false;   // show a welcome after the link in the e-mail was opened
let loginEmail = '';     // kept in the field when the form is drawn again
let pendingEmail = '';   // signed up, waiting for the link in the e-mail
let needsVerify = false; // the login was refused until the e-mail is confirmed
let resent = false;
let verifying = '';      // the link being confirmed now
let verifyMsg = '';

async function onLogin(form, isNew = false) {
  if (loggingIn) return;
  const email = form.querySelector('[name=email]').value.trim();
  const password = form.querySelector('[name=password]').value;
  if (!email || !password) return;
  loginEmail = email;
  if (isNew && password !== form.querySelector('[name=password2]').value) {
    loginMsg = 'Lösenorden är inte lika.';
    return render();
  }
  loggingIn = true;
  loginMsg = '';
  needsVerify = false;
  resent = false;
  render();
  try {
    if (isNew) {
      await register(email, password);
      pendingEmail = email;
    } else {
      await enterAccount(await login(email, password));
    }
  } catch (err) {
    needsVerify = err.status === 403;
    loginMsg = accountError(err, isNew ? 'Kontot gick inte att skapa.' : 'Inloggningen gick inte.');
  } finally {
    loggingIn = false;
    render();
  }
}

/** The page the link in the e-mail opens: confirm, log in, then on to Mitt konto. */
/** A message the person can act on. The browser's own network errors ("Failed to fetch") are English and say nothing. */
function accountError(err, fallback) {
  if (err.message === 'no api') return 'Ingen server är vald.';
  if (err.refused) return err.message || fallback;   // the server answered: its words are meant for people
  if (err.name === 'AbortError' || err instanceof TypeError) return 'Ingen kontakt med servern. Kontrollera nätet och försök igen.';
  return err.message || fallback;
}

async function onVerify(token) {
  if (!token || verifying === token) return;
  verifying = token;
  verifyMsg = '';
  try {
    const acc = await verifyEmail(token);
    pendingEmail = '';
    justJoined = true;
    ui.accountMode = 'login';
    await enterAccount(acc);
    verifying = '';   // the same link again gets the server's answer, not a page left waiting
    location.hash = '#/konto';
  } catch (err) {
    verifyMsg = accountError(err, 'Länken gick inte att använda.');
    render();
  }
}

async function onResend() {
  const email = pendingEmail || loginEmail;
  if (!email) return;
  try {
    await resendVerify(email);
    resent = true;
    loginMsg = '';
  } catch (err) {
    loginMsg = accountError(err, 'Mejlet gick inte att skicka.');
  }
  render();
}

/** Logged in: open the account's farm, or give it this browser's farm the first time. */
async function enterAccount(acc) {
  const r = await fetchFarm(acc.farmId);
  let config;
  let log = [];
  if (r.notFound) {
    // First login to this account: the farm set up in this browser becomes its farm.
    config = copy(state.config);
    config.farm.id = acc.farmId;
    log = copy(state.log);
  } else {
    config = r.config;
  }
  if (acc.buoys.length && !acc.buoys.includes(config.pond.buoyId)) config.pond.buoyId = acc.buoys[0];
  if (r.notFound || r.config.pond.buoyId !== config.pond.buoyId) await saveFarm(config);
  if (!state.account) {
    try {
      localStorage.setItem(BEFORE_LOGIN, JSON.stringify(state));
    } catch {
      // The demo starts over at logout.
    }
  }
  state = fromSaved({ config, log, demo: state.demo, account: acc.farmId });
  saveState(state);
  sent = { log: copy(state.log), config: JSON.stringify(state.config) };
  connect();
}

// --- The account's own page: terms, password, a copy, removal ---------------------

let accountNote = null;   // { form, text, ok }: the answer shown by the form it belongs to

/** Run one account form: lock it, call the server, show what happened next to it. */
async function accountForm(form, work, fallback) {
  if (loggingIn) return;
  loggingIn = true;
  accountNote = null;
  render();
  try {
    accountNote = { form, ok: true, text: (await work()) || '' };
  } catch (err) {
    accountNote = { form, ok: false, text: accountError(err, fallback) };
  } finally {
    loggingIn = false;
    render();
  }
}

const field = (form, name) => form.querySelector(`[name=${name}]`).value;

const ACCOUNT_FORMS = {
  terms: () => accountForm('terms', acceptTerms, 'Det gick inte att spara.'),

  password: (form) => {
    const [old, next, again] = ['password', 'password1', 'password2'].map((n) => field(form, n));
    accountForm('password', async () => {
      if (next !== again) throw new Error('Lösenorden är inte lika.');
      await changePassword(old, next);
      form.reset();
      return 'Lösenordet är ändrat. Andra enheter har loggats ut.';
    }, 'Lösenordet gick inte att ändra.');
  },

  forgot: (form) => {
    loginEmail = field(form, 'email').trim();
    accountForm('forgot', async () => {
      await forgotPassword(loginEmail);
      return 'Finns det ett konto med den adressen har vi skickat en länk dit. Den gäller i en timme.';
    }, 'Mejlet gick inte att skicka.');
  },

  reset: (form) => {
    const token = currentRoute().param;
    const [next, again] = ['password1', 'password2'].map((n) => field(form, n));
    accountForm('reset', async () => {
      if (next !== again) throw new Error('Lösenorden är inte lika.');
      await resetPassword(token, next);
      form.reset();
      ui.accountMode = 'login';
      return 'Klart. Logga in med ditt nya lösenord.';
    }, 'Lösenordet gick inte att ändra.');
  },

  delete: (form) => {
    const password = field(form, 'password');
    accountForm('delete', async () => {
      await deleteAccount(password);
      forgetBrowser();
      return 'Kontot och gårdens uppgifter är raderade från servern och från den här webbläsaren.';
    }, 'Kontot gick inte att radera.');
  },
};

/** After removal nothing about the farm may stay here either. */
function forgetBrowser() {
  try {
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith('limna.') && !k.startsWith('limna.api.url') && !k.startsWith('limna.api.key')) localStorage.removeItem(k);
    }
  } catch {
    // Blocked storage: nothing was kept.
  }
  ui.accountMode = 'login';
  loginEmail = '';
  leaveAccount();
}

function onExport() {
  accountForm('export', async () => {
    const data = await exportAccount();
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `limna-mina-uppgifter-${realToday()}.json` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return 'Filen är nedladdad.';
  }, 'Uppgifterna gick inte att hämta.');
}

async function onLogout() {
  accountNote = null;
  justJoined = false;
  ui.accountMode = 'login';   // back here, it is to log in again
  await logout();
  leaveAccount();
}

/** Back to the demo this browser had before the login. */
function leaveAccount() {
  let before = null;
  try {
    before = JSON.parse(localStorage.getItem(BEFORE_LOGIN) || 'null');
    localStorage.removeItem(BEFORE_LOGIN);
  } catch {
    // Start the demo over.
  }
  state = before ? fromSaved(before) : freshState();
  delete state.account;
  saveState(state);
  sent = { log: copy(state.log), config: JSON.stringify(state.config) };
  connect();
}

export const loginState = () => ({
  busy: loggingIn, message: loginMsg, mode: ui.accountMode, joined: justJoined, email: loginEmail,
  pending: pendingEmail, needsVerify, resent, note: accountNote,
});

async function connect() {
  synced = false;
  startBuoy(state.config.pond.buoyId, onApi);
  await syncNow();
  onApi();
}

// --- The phone on limna.se's front page ----------------------------------------
// Nobody can tap in there, so it shows what the app does by itself: the fields and how dry
// they are, the advice for one of them, tonight's plan and the water that is left. Once
// through each time it comes into view, then it rests on the map.
function showcase() {
  const pick = lastSnapshot.fields.find((f) => f.status === 'bad') ?? lastSnapshot.fields[0];
  const steps = [['aker', null], ['aker', pick.id], ['oversikt', null], ['vatten', null], ['aker', pick.id]];
  const show = ([route, selected]) => {
    ui.mapSelected = selected;
    history.replaceState(null, '', `#/${route}`);
    render({ keepScroll: false });
  };
  document.documentElement.classList.add('is-embedded');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { show(steps[1]); return; }
  let timer = null;
  let i = 0;
  const next = () => {
    i += 1;
    const view = document.getElementById('view');
    view.classList.add('is-leaving');
    setTimeout(() => { show(steps[i]); view.classList.remove('is-leaving'); }, 260);
    if (i === steps.length - 1) { clearInterval(timer); timer = null; }
  };
  show(steps[0]);
  new IntersectionObserver(([e]) => {
    clearInterval(timer);
    timer = null;
    if (!e.isIntersecting) { if (i === steps.length - 1) i = 0; return; }
    timer = setInterval(next, 3800);
  }, { threshold: 0.4 }).observe(document.getElementById('nav'));
}

if (EMBEDDED) state.config = phoneFarm(state.config);
render({ keepScroll: false });
if (EMBEDDED) showcase();
connect();
// A login from before the terms, or from before they changed, is asked to accept them.
if (account()) refreshAccount().then(() => render()).catch(() => {});

// Fetch the forecast in the background, so it is there when the weather page is opened.
refreshWeather(state.config.farm.location, onWeather);
