// The farm guide: a farmer puts their own farm into the app, step by step.
//
//   1. Gården   find the farm on the satellite map and set a pin on the farmyard
//   2. Fälten   tap the field blocks from Jordbruksverket, or draw a field
//   3. Grödor   crop, sowing date and expected yield per field
//   4. Jordart  soil per field: SGU's map guesses, the farmer confirms or picks (soil.js)
//   5. Dammen   where the pond is and how big it is
//   6. Klart    look it over and save
//
// The draft is kept in the browser while the guide is open, so a reload or a
// phone call does not lose it. Saving replaces the demo farm's farm, fields and
// pond. Prices and alarm limits stay as they were; the pump goes back to the start values
// when the farm is a new one, because the guide does not ask about it.

import { CROPS, SOILS, tonOf } from './crops.js';
import { DEFAULT_CONFIG, DEMO_DATE } from './defaults.js';
import { sameFarm, HJARNA_FIELD_KEYS } from './store.js';
import { PHOTO, projector, photoBackdrop } from './map.js';
import { SOURCES, SGU_CREDIT, soilFromSgu, mergeSoil, chooseSoil, unknownSoil, normalizeSoil } from './soil.js';
import { icon } from './icons.js';
import { cropSelect } from './views.js';
import { fmt0, fmt1, parseNum, numText, escapeHtml as esc } from './util.js';

const DRAFT_KEY = 'limna.onboard.v1';
const STEPS = [
  { id: 'plats', title: 'Var ligger gården?' },
  { id: 'falt', title: 'Vilka fält har du?' },
  { id: 'groda', title: 'Vad odlar du?' },
  { id: 'jord', title: 'Vilken jord är det?' },
  { id: 'damm', title: 'Var ligger dammen?' },
  { id: 'klart', title: 'Stämmer det här?' },
];
// Half the side of the map in metres: small to place the pin, wide enough to see the fields.
const RADIUS = { plats: 400, falt: 900, damm: 700 };
const BLOCK_RADIUS = 900;
const SEASON_YEAR = Number(DEMO_DATE.slice(0, 4));
// Usual sowing in southern Sweden, month-day. From August on it is the autumn before.
// The perennials count from 1 April.
const SOW_DEFAULT = {
  potatis: '05-01', varkorn: '04-15', hostvete: '09-15', raps: '04-20', sockerbetor: '04-10', gronsaker: '05-10',
  lok: '04-10', morotter: '05-10', hostraps: '08-08',
  starkelsepotatis: '04-25', farskpotatis: '04-01', jordgubbar: '04-01', vitkal: '05-11', blomkal: '05-11', sallat: '05-16', rodbetor: '05-10',
  slattervall: '04-01', betesvall: '04-01', majs: '05-01', havre: '04-14', hostkorn: '09-15', varvete: '04-14', rag: '09-20', ragvete: '09-20',
  oljelin: '04-20', arter: '04-14', konservarter: '05-05', akerbonor: '04-10', frovall: '04-01',
};
const SOW_VERB = { potatis: 'sätts', starkelsepotatis: 'sätts', farskpotatis: 'sätts', vitkal: 'planteras', blomkal: 'planteras', sallat: 'planteras' };

let ctx = null;   // { render, state, save, fetchBlocks }
let ob = null;

const blank = () => ({
  step: 0,
  name: '',
  query: '',
  results: [],
  searching: false,
  searchError: '',
  locating: false,
  center: null,       // [lat, lon] the map is centred on
  farmPoint: null,    // [lat, lon] the pin on the farmyard
  blocks: { status: 'idle', list: [], for: '', error: '' },
  fields: [],
  drawing: null,      // corners of a field being drawn, [lat, lon]
  pond: { location: null, aMax: 6000, depth: 3.5, buoyId: 'LIMNA-001' },
  soilLoading: false,
  error: '',
});

function loadDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
    if (d && Array.isArray(d.fields)) {
      const blocks = d.blocks?.status === 'ok' ? { ...d.blocks, more: false } : blank().blocks;
      return { ...blank(), ...d, blocks, searching: false, locating: false, soilLoading: false, results: [] };
    }
  } catch {
    // Blocked storage or a broken draft: start over.
  }
  return null;
}

function keepDraft() {
  try {
    const { results, searching, locating, ...rest } = ob;
    localStorage.setItem(DRAFT_KEY, JSON.stringify(rest));
  } catch {
    // The guide still works for this visit.
  }
}

function dropDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Nothing to do.
  }
}

/** Wire the guide to the app. Called once at start. */
export function setupOnboard(app) {
  ctx = app;
}

/** Start the guide, from the saved draft if there is one, else from the farm as it is. */
function ensure() {
  if (ob) return;
  ob = loadDraft();
  if (ob) return;
  ob = blank();
  const c = ctx.state().config;
  ob.name = c.farm.name === 'Ekeby gård' ? '' : c.farm.name;
}

const step = () => STEPS[ob.step].id;
const changed = () => {
  if (ob.error && !problem()) ob.error = '';   // the warning goes once the farmer has fixed it
  keepDraft();
  ctx.render();
};

// --- Geometry --------------------------------------------------------------

/** Area of a [lat, lon] ring in hectares. Flat projection: far below 1 % off for a field. */
export function ringAreaHa(ring) {
  if (!ring || ring.length < 3) return 0;
  const pr = projector(ring[0][0], ring[0][1]);
  const pts = ring.map(pr.toXY);
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    a += x0 * y1 - x1 * y0;
  }
  return Math.abs(a) / 2 / 10000;
}

const n1 = (x) => x.toFixed(1);
const round2 = (x) => Math.round(x * 100) / 100;
const totalHa = () => ob.fields.reduce((a, f) => a + (Number(f.areaHa) || 0), 0);

// --- Finding the farm ------------------------------------------------------

async function search() {
  const q = ob.query.trim();
  if (q.length < 2) {
    ob.searchError = 'Skriv en adress, en ort eller gårdens namn.';
    return changed();
  }
  ob.searching = true;
  ob.searchError = '';
  ob.results = [];
  ctx.render();
  try {
    // OpenStreetMap's place search. Only the typed words are sent.
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=se&limit=5&accept-language=sv&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(String(res.status));
    const rows = await res.json();
    ob.results = rows.map((r) => ({ name: r.display_name, lat: Number(r.lat), lon: Number(r.lon) }));
    if (!ob.results.length) ob.searchError = 'Hittade ingen plats med det namnet. Prova ortens namn eller en adress.';
  } catch {
    ob.searchError = 'Sökningen fungerar inte just nu. Prova Använd min plats, eller försök igen om en stund.';
  }
  ob.searching = false;
  changed();
}

function placeAt(lat, lon) {
  ob.center = [lat, lon];
  ob.farmPoint = [lat, lon];
  ob.results = [];
  ob.blocks = { status: 'idle', list: [], for: '', error: '' };
  changed();
}

function locate() {
  if (!navigator.geolocation) {
    ob.searchError = 'Telefonen eller webbläsaren kan inte ge din plats. Sök på adressen i stället.';
    return changed();
  }
  ob.locating = true;
  ob.searchError = '';
  ctx.render();
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      ob.locating = false;
      placeAt(pos.coords.latitude, pos.coords.longitude);
    },
    () => {
      ob.locating = false;
      ob.searchError = 'Fick ingen plats. Tillåt platsen i webbläsaren, eller sök på adressen.';
      changed();
    },
    { enableHighAccuracy: true, timeout: 15000 },
  );
}

// --- Fields ----------------------------------------------------------------

async function loadBlocks() {
  const [lat, lon] = ob.farmPoint;
  const key = `${lat.toFixed(4)},${lon.toFixed(4)}`;
  if (ob.blocks.for === key && ob.blocks.status !== 'error') return;
  ob.blocks = { status: 'loading', list: [], for: key, error: '' };
  try {
    const res = await ctx.fetchBlocks(lat, lon, BLOCK_RADIUS);
    ob.blocks = { status: 'ok', list: res.blocks || [], for: key, error: '', areas: [{ x: 0, y: 0, r: BLOCK_RADIUS }] };
  } catch (err) {
    ob.blocks = {
      status: 'error', list: [], for: key,
      error: err?.message === 'no api'
        ? 'Appen har ingen server vald, så Jordbruksverkets åkerblock kan inte hämtas. Rita fälten själv.'
        : 'Jordbruksverkets åkerblock gick inte att hämta just nu. Rita fälten själv, eller försök igen.',
    };
  }
  if (step() === 'falt') ctx.render();
}

// The server gives blocks at most this far from a point, so a wider view shows only what is loaded.
const BLOCK_MAX = 1500;

/**
 * The guide's map was moved. On the field step, offer a button that fetches the
 * blocks in view when the view has left what is loaded. Fetching waits for the
 * tap, so moving the map costs no data.
 */
export function onMapView(rect) {
  // Opened straight on this step (a reload, an old draft): fetch the blocks round the farm first.
  if (ob && step() === 'falt' && ob.farmPoint && ob.blocks.status === 'idle') return loadBlocks();
  if (!ob || step() !== 'falt' || !ob.farmPoint || ob.blocks.status !== 'ok' || ob.blocks.more) return;
  const half = Math.max(rect.w, rect.h) / 2;
  const x = rect.x + rect.w / 2;
  const y = rect.y + rect.h / 2;
  const areas = ob.blocks.areas || [];
  // A little slack: a tall phone map shows a strip more than was fetched round the farm.
  const covered = areas.some((q) => Math.abs(x - q.x) + half <= q.r * 1.25 && Math.abs(y - q.y) + half <= q.r * 1.25);
  const need = covered ? '' : half > BLOCK_MAX ? 'far' : 'here';
  ob.blocks.want = { x, y, r: Math.min(BLOCK_MAX, Math.max(900, half * 1.4)) };
  if (need !== (ob.blocks.need || '')) {
    ob.blocks.need = need;
    ctx.render();
  }
}

async function moreBlocks() {
  const { x, y, r } = ob.blocks.want;
  const key = ob.blocks.for;
  const [lat, lon] = projector(ob.farmPoint[0], ob.farmPoint[1]).toLatLon([x, y]);
  ob.blocks.more = true;
  ctx.render();
  try {
    const res = await ctx.fetchBlocks(lat, lon, r);
    if (ob.blocks.for !== key) return;
    const have = new Set(ob.blocks.list.map((q) => q.id));
    ob.blocks.list.push(...(res.blocks || []).filter((q) => !have.has(q.id)));
    ob.blocks.areas = [...(ob.blocks.areas || []), { x, y, r }];
    ob.blocks.need = '';
  } catch {
    ob.blocks.need = 'failed';
  }
  ob.blocks.more = false;
  if (step() === 'falt') ctx.render();
}

const nextName = () => {
  const used = new Set(ob.fields.map((f) => f.name));
  let i = ob.fields.length + 1;
  while (used.has(`Fält ${i}`)) i++;
  return `Fält ${i}`;
};

function newField(props) {
  return {
    name: nextName(), crop: '', sowDate: '', yieldTHa: '', soil: null, ...props,
  };
}

function toggleBlock(id) {
  const i = ob.fields.findIndex((f) => f.blockId === id);
  if (i >= 0) {
    ob.fields.splice(i, 1);
  } else {
    const b = ob.blocks.list.find((x) => x.id === id);
    if (!b) return;
    ob.fields.push(newField({
      key: `b${b.id}`, source: 'block', blockId: b.id, polygon: b.polygon,
      blockAreaHa: b.areaHa, areaHa: b.areaHa || round2(ringAreaHa(b.polygon)),
    }));
  }
  changed();
}

function finishDrawing() {
  const ring = ob.drawing || [];
  if (ring.length < 3) {
    ob.error = 'Sätt ut minst tre hörn.';
    return changed();
  }
  ob.fields.push(newField({ key: `d${Date.now()}`, source: 'drawn', polygon: ring, areaHa: round2(ringAreaHa(ring)) }));
  ob.drawing = null;
  ob.error = '';
  changed();
}

// --- Soil ------------------------------------------------------------------

/** Ask SGU's map about every field that has no answer from the map yet. The farmer's choice stays on top. */
async function lookUpSoil() {
  const todo = ob.fields.filter((f) => !(f.soil?.history ?? []).concat(f.soil ?? []).some((h) => h.source === 'sgu'));
  if (!todo.length || ob.soilLoading) return;
  ob.soilLoading = true;
  ctx.render();
  await Promise.all(todo.map(async (f) => {
    try {
      const guess = await soilFromSgu(f.polygon);
      if (guess) f.soil = f.soil ? mergeSoil(f.soil, guess) : guess;
    } catch {
      // No answer from the map: the farmer picks.
    }
  }));
  ob.soilLoading = false;
  keepDraft();
  if (step() === 'jord') ctx.render();
}

/** What SGU's map said about a field, whether or not the farmer has chosen since. */
const sguGuess = (f) => (f.soil?.source === 'sgu' ? f.soil : (f.soil?.history ?? []).filter((h) => h.source === 'sgu').at(-1)) || null;

// --- Moving between steps --------------------------------------------------

function problem() {
  const s = step();
  if (s === 'plats') {
    if (!ob.name.trim()) return 'Skriv gårdens namn.';
    if (!ob.farmPoint) return 'Sök fram gården eller använd din plats.';
  }
  if (s === 'falt') {
    if (ob.drawing) return 'Gör klart fältet du ritar, eller avbryt det.';
    if (!ob.fields.length) return 'Välj minst ett fält på kartan, eller rita ett.';
  }
  if (s === 'groda') {
    const f = ob.fields.find((x) => !x.crop);
    if (f) return `Välj gröda för ${f.name}.`;
    const bad = ob.fields.find((x) => !(Number(x.areaHa) > 0));
    if (bad) return `Ange arealen för ${bad.name}.`;
    const crop = ob.fields.find((x) => String(x.yieldTHa ?? '').trim() && !(Number(x.yieldTHa) > 0));
    if (crop) return `Ange skörden för ${crop.name} som en siffra.`;
  }
  if (s === 'jord') {
    if (ob.soilLoading) return 'Vänta, kartan svarar strax.';
    const f = ob.fields.find((x) => !x.soil);
    if (f) return `Välj jordart för ${f.name}, eller Vet inte.`;
  }
  if (s === 'damm') {
    if (!(Number(ob.pond.aMax) > 0) || !(Number(ob.pond.depth) > 0)) return 'Ange dammens yta och djup.';
  }
  return '';
}

function go(delta) {
  if (delta > 0) {
    ob.error = problem();
    if (ob.error) return changed();
  }
  ob.error = '';
  ob.step = Math.max(0, Math.min(STEPS.length - 1, ob.step + delta));
  if (step() === 'falt' && ob.farmPoint) loadBlocks();
  if (step() === 'jord') lookUpSoil();
  changed();
  window.scrollTo(0, 0);
}

function save() {
  const state = ctx.state();
  const c = state.config;
  const before = { farm: c.farm, fields: c.fields };
  const fields = ob.fields.map((f) => {
    const id = `f-${f.key}`.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
    return {
      id,
      name: f.name.trim() || 'Fält',
      areaHa: round2(Number(f.areaHa)),
      crop: f.crop,
      sowDate: f.sowDate || seasonDate(f.crop),
      soil: f.soil ? normalizeSoil(f.soil) : unknownSoil(),
      yieldTHa: Number(f.yieldTHa) || CROPS[f.crop].yieldTHa,
      sensorId: '',
      polygon: f.polygon,
      ...(f.blockId ? { blockId: f.blockId } : {}),
    };
  });
  const depth = Number(ob.pond.depth);
  const aMax = Number(ob.pond.aMax);
  c.farm = { ...c.farm, name: ob.name.trim(), location: { lat: ob.farmPoint[0], lon: ob.farmPoint[1] }, areaHa: round2(totalHa()) };
  c.fields = fields;
  // The guide does not ask for wells yet: a new farm must not keep the demo farm's.
  c.wells = Array.isArray(ob.wells) ? ob.wells : [];
  c.pond = {
    ...c.pond,
    location: ob.pond.location,
    aMax,
    a0: Math.round(aMax * 0.5),   // a sloping bank: half the area at the bottom, until measured
    depth,
    hMin: Math.min(c.pond.hMin, Math.max(0, depth - 0.1)),
    buoyId: ob.pond.buoyId.trim() || c.pond.buoyId,
    table: null,
  };
  if (sameFarm(before, c)) {
    // The same field with the same crop keeps what was answered for Limna-hjärnan.
    for (const f of fields) {
      const old = before.fields.find((x) => x.id === f.id && x.crop === f.crop);
      for (const k of HJARNA_FIELD_KEYS) if (old?.[k] !== undefined) f[k] = old[k];
    }
  } else {
    c.pump = { ...DEFAULT_CONFIG.pump };
    delete c.hjarna;
  }
  const ids = new Set(fields.map((f) => f.id));
  state.log = state.log.filter((e) => ids.has(e.fieldId));
  ctx.save();
  ob = null;
  dropDraft();
  location.hash = '#/aker';
}

/** A sowing date in the demo season's frame (see defaults.js). Autumn sowing counts from the autumn before. */
export function seasonDate(crop, monthDay = SOW_DEFAULT[crop] || '05-01') {
  const autumn = Number(monthDay.slice(0, 2)) >= 8;
  return `${SEASON_YEAR - (autumn ? 1 : 0)}-${monthDay}`;
}

// --- Events ----------------------------------------------------------------

/** A click on something with data-action="ob-…". */
export function onAction(el) {
  ensure();
  const a = el.dataset.action;
  const i = Number(el.dataset.index);
  if (a === 'ob-next') go(1);
  else if (a === 'ob-back') go(-1);
  else if (a === 'ob-goto') {
    ob.step = Number(el.dataset.step);
    if (step() === 'falt') loadBlocks();
    changed();
  } else if (a === 'ob-locate') locate();
  else if (a === 'ob-result') {
    const r = ob.results[i];
    if (r) placeAt(r.lat, r.lon);
  } else if (a === 'ob-draw') {
    ob.drawing = [];
    ob.error = '';
    changed();
  } else if (a === 'ob-draw-undo') {
    ob.drawing?.pop();
    changed();
  } else if (a === 'ob-draw-done') finishDrawing();
  else if (a === 'ob-draw-cancel') {
    ob.drawing = null;
    ob.error = '';
    changed();
  } else if (a === 'ob-remove') {
    ob.fields.splice(i, 1);
    changed();
  } else if (a === 'ob-blocks-here') {
    moreBlocks();
  } else if (a === 'ob-blocks-retry') {
    ob.blocks.for = '';
    loadBlocks();
    changed();
  } else if (a === 'ob-soil') {
    const f = ob.fields[i];
    f.soil = el.dataset.value === 'okand' ? unknownSoil(f.soil) : chooseSoil(f.soil, el.dataset.value);
    changed();
  } else if (a === 'ob-soil-all') {
    const first = ob.fields[0].soil;
    for (const f of ob.fields.slice(1)) f.soil = first.source === 'default' ? unknownSoil(f.soil) : chooseSoil(f.soil, first.class);
    changed();
  } else if (a === 'ob-pond-clear') {
    ob.pond.location = null;
    changed();
  } else if (a === 'ob-save') save();
  else if (a === 'ob-restart') {
    if (confirm('Börja om? Det du fyllt i guiden försvinner.')) {
      ob = blank();
      dropDraft();
      changed();
    }
  }
}

/** The draft keeps numbers as text with a point. What is not a number stays as typed, and problem() asks for it. */
const typedNumber = (text) => {
  const n = parseNum(text);
  return Number.isFinite(n) ? String(n) : text;
};

/** Typing in the guide. Saved quietly: no re-render while someone types. */
export function onInput(el) {
  ensure();
  const [what, index, prop] = el.dataset.ob.split('.');
  if (what === 'name') ob.name = el.value;
  else if (what === 'query') ob.query = el.value;
  else if (what === 'pond') ob.pond[index] = index === 'buoyId' ? el.value : typedNumber(el.value);
  else if (what === 'field') {
    const f = ob.fields[Number(index)];
    if (!f) return;
    if (prop === 'crop') {
      f.crop = el.value;
      f.yieldTHa = CROPS[f.crop].yieldTHa;
      f.sowDate = seasonDate(f.crop);
      changed();
      return;
    }
    if (prop === 'sowDate') {
      // Only month and day count: the demo plays every year as the same season.
      if (/^\d{4}-\d{2}-\d{2}$/.test(el.value)) f.sowDate = seasonDate(f.crop, el.value.slice(5));
    } else f[prop] = prop === 'name' ? el.value : typedNumber(el.value);
  }
  keepDraft();
}

/** The search form was sent. */
export function onSubmit() {
  ensure();
  search();
}

/** A tap on the guide's map. `id` is a block or field that was hit, `point` the tap in metres. */
export function onMapTap(id, point) {
  ensure();
  const s = step();
  const c = s === 'plats' ? ob.center : ob.farmPoint;
  if (!c) return;
  // A block chosen with the keyboard comes without a point.
  if (s === 'falt' && !ob.drawing && id?.startsWith('b:')) return toggleBlock(id.slice(2));
  if (!point) return;
  const at = projector(c[0], c[1]).toLatLon(point).map((v) => Math.round(v * 1e6) / 1e6);
  if (s === 'plats') {
    ob.farmPoint = at;
    changed();
  } else if (s === 'falt') {
    if (ob.drawing) {
      ob.drawing.push(at);
      changed();
    } else if (id?.startsWith('b:')) toggleBlock(id.slice(2));
  } else if (s === 'damm') {
    ob.pond.location = at;
    changed();
  }
}

// --- The screens -----------------------------------------------------------

/** The guide's page. */
export function view() {
  ensure();
  const s = step();
  const body = { plats: placeStep, falt: fieldStep, groda: cropStep, jord: soilStep, damm: pondStep, klart: doneStep }[s]();
  const last = ob.step === STEPS.length - 1;
  return `<div class="pagehead"><h1>Lägg in din gård</h1></div>
  <div class="stack ob">
    <ol class="ob-steps" aria-label="Steg">${STEPS.map((x, i) => `<li${i === ob.step ? ' aria-current="step"' : ''}${i < ob.step ? ' class="is-done"' : ''}>
      ${i < ob.step ? `<button type="button" data-action="ob-goto" data-step="${i}" aria-label="Tillbaka till steg ${i + 1}">${i + 1}</button>` : `<span>${i + 1}</span>`}</li>`).join('')}</ol>
    <p class="eyebrow">Steg ${ob.step + 1} av ${STEPS.length}</p>
    <h2 class="ob-title">${STEPS[ob.step].title}</h2>
    ${body}
    ${ob.error ? `<p class="ob-error" role="alert">${icon('warn')}<span>${esc(ob.error)}</span></p>` : ''}
    <div class="ob-nav">
      ${ob.step > 0 ? `<button type="button" class="btn btn--ghost" data-action="ob-back">${icon('back')}Tillbaka</button>` : '<a class="btn btn--ghost" href="#/konto">Avbryt</a>'}
      ${last
        ? `<button type="button" class="btn btn--primary" data-action="ob-save">${icon('check')}Spara gården</button>`
        : `<button type="button" class="btn btn--primary" data-action="ob-next">Nästa${icon('chevron')}</button>`}
    </div>
    <button type="button" class="linkbtn ob-restart" data-action="ob-restart">Börja om</button>
  </div>`;
}

function placeStep() {
  return `<section class="card">
    <div class="form">
      <label class="fld"><span class="fld__label">Gårdens namn</span>
        <span class="fld__in"><input type="text" data-ob="name" value="${esc(ob.name)}" autocomplete="organization" placeholder="Till exempel Ekeby gård"></span></label>
    </div>
    <form class="ob-search" data-form="ob-search">
      <label class="fld"><span class="fld__label">Sök adress eller ort</span>
        <span class="fld__in"><input type="search" data-ob="query" value="${esc(ob.query)}" enterkeyhint="search" placeholder="Gatan 1, Orten"></span></label>
      <button type="submit" class="btn btn--ghost"${ob.searching ? ' disabled' : ''}>${ob.searching ? 'Söker…' : 'Sök'}</button>
    </form>
    <button type="button" class="btn btn--ghost ob-locate" data-action="ob-locate"${ob.locating ? ' disabled' : ''}>${icon('signal')}${ob.locating ? 'Hämtar din plats…' : 'Använd min plats'}</button>
    ${ob.searchError ? `<p class="hint">${esc(ob.searchError)}</p>` : ''}
    ${ob.results.length ? `<ul class="ob-results">${ob.results.map((r, i) => `<li><button type="button" data-action="ob-result" data-index="${i}">${icon('map')}<span>${esc(r.name)}</span></button></li>`).join('')}</ul>` : ''}
    <p class="hint">Sökningen görs hos OpenStreetMap, som får orden du skriver och din IP-adress. Platsdata: <a class="ul" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMaps bidragsgivare</a>.</p>
  </section>
  ${ob.center ? `<section class="card">
    ${mapBox('plats')}
    <p class="hint">Tryck på gårdsplanen så hamnar nålen där. Dra för att flytta kartan och nyp för att zooma.</p>
  </section>` : ''}`;
}

function fieldStep() {
  const b = ob.blocks;
  const status = b.status === 'loading'
    ? '<p class="hint">Hämtar Jordbruksverkets åkerblock…</p>'
    : b.status === 'error'
      ? `<p class="hint">${esc(b.error)} <button type="button" class="linkbtn" data-action="ob-blocks-retry">Försök igen</button></p>`
      : b.status === 'ok' && !b.list.length ? '<p class="hint">Inga registrerade åkerblock här. Rita fälten själv.</p>' : '';
  const tools = ob.drawing
    ? `<div class="ob-draw">
        <p><b>Rita ett fält:</b> tryck ut hörnen ett i taget. ${ob.drawing.length ? `${ob.drawing.length} hörn${ob.drawing.length >= 3 ? `, ${fmt1(ringAreaHa(ob.drawing))} ha` : ''}.` : ''}</p>
        <div class="ob-row">
          <button type="button" class="btn btn--primary" data-action="ob-draw-done"${ob.drawing.length < 3 ? ' disabled' : ''}>${icon('check')}Klart</button>
          <button type="button" class="btn btn--ghost" data-action="ob-draw-undo"${ob.drawing.length ? '' : ' disabled'}>${icon('undo')}Ångra hörn</button>
          <button type="button" class="btn btn--ghost" data-action="ob-draw-cancel">Avbryt</button>
        </div></div>`
    : `<button type="button" class="btn btn--ghost" data-action="ob-draw">${icon('plus')}Rita ett fält själv</button>`;
  return `<section class="card">
    <p class="card__line">Tryck på dina fält. De gula är valda. Gränserna är Jordbruksverkets åkerblock, och ett block kan rymma flera fält: arealen kan du ändra i nästa steg.</p>
    ${mapBox('falt')}
    ${status}
    ${tools}
  </section>
  ${ob.fields.length ? `<section class="card">
    <header class="card__head"><h2>${icon('field')}Valda fält</h2><span class="tag">${fmt1(totalHa())} ha</span></header>
    <ul class="ob-list">${ob.fields.map((f, i) => `<li><span><b>${esc(f.name)}</b><small>${fmt1(Number(f.areaHa))} ha · ${f.source === 'block' ? `block ${esc(f.blockId)}` : 'ritat'}</small></span>
      <button type="button" class="linkbtn" data-action="ob-remove" data-index="${i}" aria-label="Ta bort ${esc(f.name)}">Ta bort</button></li>`).join('')}</ul>
  </section>` : ''}`;
}

function cropStep() {
  return ob.fields.map((f, i) => `<section class="card">
    <header class="card__head"><h2>${icon('field')}${esc(f.name)}</h2><span class="tag">${fmt1(Number(f.areaHa) || 0)} ha</span></header>
    <div class="form">
      <label class="fld"><span class="fld__label">Namn</span>
        <span class="fld__in"><input type="text" data-ob="field.${i}.name" value="${esc(f.name)}"></span></label>
      ${cropSelect(`data-ob="field.${i}.crop"`, f.crop)}
      ${f.crop ? `
      <label class="fld"><span class="fld__label">${CROPS[f.crop].perennial ? 'Räknas från' : 'Sådatum'}</span>
        <span class="fld__in"><input type="date" data-ob="field.${i}.sowDate" value="${esc(f.sowDate)}"></span>
        <span class="fld__hint">${CROPS[f.crop].perennial ? 'Flerårig: säsongen räknas från 1 april.' : `Dag och månad räknas. ${CROPS[f.crop].name} ${SOW_VERB[f.crop] ?? 'sås'} ofta ${sowWord(f.crop)}.`}</span></label>
      <label class="fld"><span class="fld__label">Förväntad skörd</span>
        <span class="fld__in"><input type="text" inputmode="decimal" autocomplete="off" data-ob="field.${i}.yieldTHa" value="${esc(numText(f.yieldTHa))}"><em>${tonOf(f.crop)}/ha</em></span>
        ${CROPS[f.crop].dryMatter ? '<span class="fld__hint">Torrsubstans (ts), hela säsongen.</span>' : ''}</label>` : ''}
      <label class="fld"><span class="fld__label">Areal</span>
        <span class="fld__in"><input type="text" inputmode="decimal" autocomplete="off" data-ob="field.${i}.areaHa" value="${esc(numText(f.areaHa))}"><em>ha</em></span>
        ${f.source === 'block' ? `<span class="fld__hint">Hela blocket är ${fmt1(f.blockAreaHa)} ha. Odlar du bara en del av det, skriv den delen.</span>` : ''}</label>
    </div>
  </section>`).join('');
}

const MONTH = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'];
const sowWord = (crop) => {
  const md = SOW_DEFAULT[crop] || '05-01';
  return `kring ${Number(md.slice(3))} ${MONTH[Number(md.slice(0, 2)) - 1]}`;
};

function soilStep() {
  const many = ob.fields.length > 1;
  return `<section class="card card--demo">
    <p class="card__line"><b>Jorden avgör hur mycket vatten fältet håller.</b> Sand torkar fort, lera håller länge. Kartan ger en första gissning. Du vet bäst: bekräfta eller välj en annan. Vet du inte, välj Vet inte, så räknar appen med lättlera tills du vet.</p>
    ${ob.soilLoading ? '<p class="hint">Frågar jordartskartan…</p>' : ''}
  </section>
  ${ob.fields.map((f, i) => {
    const guess = sguGuess(f);
    const chosen = f.soil?.source === 'farmer' ? f.soil.class : null;
    const ask = guess && f.soil?.source === 'sgu'
      ? `<div class="ob-guess"><p>Kartan tror <b>${esc(SOILS[guess.class].name.toLowerCase())}</b>${guess.mix ? ', men fältet ligger på flera jordarter' : ''}. Stämmer det?</p>
          <button type="button" class="btn btn--primary" data-action="ob-soil" data-index="${i}" data-value="${guess.class}">${icon('check')}Ja</button></div>`
      : guess && chosen && guess.class !== chosen
        ? `<p class="hint">Kartan tror ${esc(SOILS[guess.class].name.toLowerCase())}. Din bedömning gäller.</p>` : '';
    return `<section class="card">
    <header class="card__head"><h2>${icon('field')}${esc(f.name)}</h2>${f.soil ? `<span class="tag">${esc(SOURCES[f.soil.source].text)}</span>` : ''}</header>
    ${ask}
    <div class="ob-chips">${Object.entries(SOILS).map(([id, s]) => `<button type="button" class="ob-chip" data-action="ob-soil" data-index="${i}" data-value="${id}" aria-pressed="${chosen === id}">${esc(s.name)}</button>`).join('')}
      <button type="button" class="ob-chip ob-chip--quiet" data-action="ob-soil" data-index="${i}" data-value="okand" aria-pressed="${f.soil?.source === 'default'}">Vet inte</button></div>
    ${guess ? `<p class="hint">Kartan: ${esc(guess.mapName || '')}. Källa: ${SGU_CREDIT}. Den visar jorden en halv meter ner, inte matjorden.</p>` : ''}
    ${i === 0 && many && f.soil && f.soil.source !== 'sgu' ? '<button type="button" class="linkbtn" data-action="ob-soil-all">Samma jord på alla fält</button>' : ''}
  </section>`;
  }).join('')}`;
}

function pondStep() {
  const p = ob.pond;
  return `<section class="card">
    <p class="card__line">Tryck där dammen ligger. Hoppa över det om gården inte har någon damm än.</p>
    ${mapBox('damm')}
    ${p.location ? '<button type="button" class="linkbtn" data-action="ob-pond-clear">Ta bort dammens plats</button>' : ''}
  </section>
  <section class="card">
    <header class="card__head"><h2>${icon('pond')}Dammens storlek</h2></header>
    <div class="form">
      <label class="fld"><span class="fld__label">Yta när den är full</span>
        <span class="fld__in"><input type="text" inputmode="decimal" autocomplete="off" data-ob="pond.aMax" value="${esc(numText(p.aMax))}"><em>m²</em></span>
        <span class="fld__hint">En damm på 60 × 100 meter är 6 000 m².</span></label>
      <label class="fld"><span class="fld__label">Djup när den är full</span>
        <span class="fld__in"><input type="text" inputmode="decimal" autocomplete="off" data-ob="pond.depth" value="${esc(numText(p.depth))}"><em>m</em></span></label>
      <label class="fld"><span class="fld__label">Bojens nummer</span>
        <span class="fld__in"><input type="text" data-ob="pond.buoyId" value="${esc(p.buoyId)}"></span>
        <span class="fld__hint">Står på bojen. Lämna som det är om ni inte har fått en boj än.</span></label>
    </div>
  </section>`;
}

function doneStep() {
  const p = ob.pond;
  const fullM3 = Number(p.aMax) * 0.75 * Number(p.depth);   // sloping banks: mean of full and half area
  return `<section class="card">
    <header class="card__head"><h2>${esc(ob.name)}</h2><span class="tag">${fmt1(totalHa())} ha</span></header>
    <ul class="ob-list">${ob.fields.map((f) => `<li><span><b>${esc(f.name)}</b>
      <small>${fmt1(Number(f.areaHa))} ha · ${esc(CROPS[f.crop]?.name ?? '')} · ${f.soil ? `${esc(SOILS[f.soil.class].name)}, ${esc(SOURCES[f.soil.source].text)}` : ''}</small></span></li>`).join('')}</ul>
    <p class="card__line">Dammen: ${fmt0(Number(p.aMax))} m², ${fmt1(Number(p.depth))} m djup, ungefär ${fmt0(fullM3)} m³ när den är full.${p.location ? '' : ' Platsen är inte utsatt.'}</p>
    <div class="ob-row"><button type="button" class="linkbtn" data-action="ob-goto" data-step="1">Ändra fälten</button>
      <button type="button" class="linkbtn" data-action="ob-goto" data-step="2">Ändra grödor</button>
      <button type="button" class="linkbtn" data-action="ob-goto" data-step="3">Ändra jordart</button></div>
  </section>
  <section class="card card--demo">
    <p class="card__line">När du sparar ersätter din gård demogården i appen. Väder och råd räknas på dina fält. Markfukten och dammens nivå är simulerade tills givarna och bojen sitter ute. Är gården ny börjar pumpen om med appens startvärden: ställ in din under Mitt konto, Pump och priser. Demogården kan du ta tillbaka under Mitt konto, Demoläge.</p>
  </section>`;
}

// --- The map ---------------------------------------------------------------

function mapBox(kind) {
  const c = kind === 'plats' ? ob.center : ob.farmPoint;
  if (!c) return '';
  const R = RADIUS[kind];
  const pr = projector(c[0], c[1]);
  const world = { x: -R, y: -R, w: 2 * R, h: 2 * R };
  const pts = (ring) => ring.map((q) => pr.toXY(q).map(n1).join(',')).join(' ');
  let layer = '';

  if (kind === 'falt') {
    const chosen = new Set(ob.fields.map((f) => f.blockId).filter(Boolean));
    layer += ob.blocks.list.map((b) => `<g class="map-field ob-block${chosen.has(b.id) ? ' is-selected' : ''}" data-map-id="b:${esc(b.id)}" tabindex="0" role="button"
        aria-label="Åkerblock ${esc(b.id)}, ${fmt1(b.areaHa)} hektar${chosen.has(b.id) ? ', valt' : ''}">
      <polygon points="${pts(b.polygon)}"/><polygon class="map-edge" points="${pts(b.polygon)}"/></g>`).join('');
    layer += ob.fields.filter((f) => f.source === 'drawn').map((f) => `<g class="map-field ob-block is-selected" aria-label="${esc(f.name)}, ritat">
      <polygon points="${pts(f.polygon)}"/><polygon class="map-edge" points="${pts(f.polygon)}"/></g>`).join('');
    if (ob.drawing?.length) {
      const d = ob.drawing.map((q) => pr.toXY(q));
      layer += `<g class="ob-drawing"><polyline points="${d.map((q) => q.map(n1).join(',')).join(' ')}${d.length >= 3 ? ` ${d[0].map(n1).join(',')}` : ''}"/>
        ${d.map((q) => screenMark(q, '<circle r="6"/>')).join('')}</g>`;
    }
  }
  if (kind === 'damm') {
    layer += ob.fields.map((f) => `<g class="map-field ob-block is-faded"><polygon points="${pts(f.polygon)}"/><polygon class="map-edge" points="${pts(f.polygon)}"/></g>`).join('');
    if (ob.pond.location) layer += pin(pr.toXY(ob.pond.location), 'ob-pin--pond');
  }
  if (ob.farmPoint && kind !== 'falt') layer += pin(pr.toXY(ob.farmPoint), kind === 'plats' ? '' : 'ob-pin--quiet');

  return `<div class="farmmap farmmap--photo ob-map${ob.drawing ? ' is-drawing' : ''}" data-map data-key="ob-${kind}-${c.join(',')}" data-world="${[world.x, world.y, world.w, world.h].join(' ')}" data-origin="${c[0]} ${c[1]}">
    <svg viewBox="${world.x} ${world.y} ${world.w} ${world.h}" preserveAspectRatio="xMidYMid slice" role="group" aria-label="Satellitbild runt gården">
      ${photoBackdrop}
      <g class="map-photo"></g>${layer}
    </svg>
    <div class="farmmap__tools">
      <button type="button" data-map-zoom="in" aria-label="Zooma in">${icon('plus')}</button>
      <button type="button" data-map-zoom="out" aria-label="Zooma ut">${icon('minus')}</button>
      <button type="button" data-map-zoom="reset" aria-label="Visa hela kartan">${icon('expand')}</button>
    </div>
    ${kind === 'falt' ? blocksButton() : ''}
    <div class="farmmap__scale" aria-hidden="true"><i></i><span></span></div>
    <span class="farmmap__note">${kind === 'falt' && ob.blocks.status === 'ok' ? 'Gränser: Jordbruksverket · ' : ''}${PHOTO.credit}</span>
  </div>`;
}

function blocksButton() {
  const b = ob.blocks;
  if (b.status !== 'ok' || ob.drawing) return '';
  if (b.more) return '<button type="button" class="ob-mapbtn" disabled>Hämtar åkerblock…</button>';
  if (b.need === 'far') return '<span class="ob-mapbtn">Zooma in för åkerblock</span>';
  if (b.need === 'here') return `<button type="button" class="ob-mapbtn" data-action="ob-blocks-here">${icon('field')}Hämta åkerblock här</button>`;
  if (b.need === 'failed') return `<button type="button" class="ob-mapbtn" data-action="ob-blocks-here">Gick inte, försök igen</button>`;
  return '';
}

// Marks keep their size on screen: mountMap() scales everything with class map-lbl
// by the zoom, about the point in data-x / data-y. A huge data-fit keeps them shown.
const screenMark = ([x, y], body, cls = '') =>
  `<g class="map-lbl ob-mark ${cls}" data-x="${n1(x)}" data-y="${n1(y)}" data-fit="1e9" data-name="0" transform="translate(${n1(x)} ${n1(y)})">${body}</g>`;
const pin = (xy, cls) => screenMark(xy, '<path d="M0 0c-7-11-11-16-11-22a11 11 0 0 1 22 0c0 6-4 11-11 22z"/><circle cy="-22" r="4"/>', `ob-pin ${cls}`);
