// Overhead map of the farm on a satellite photo, coloured by how badly each field needs
// water. The fields' boundaries come from the farm guide (Jordbruksverket's field blocks or
// drawn by hand). A field without a boundary is not on the map, and the card says so.
//
// One soil sensor per field, so a whole field has one colour.

import { icon } from './icons.js';
import { fmt0, fmt1, fmt2, fmtM3, escapeHtml as esc } from './util.js';

// The view survives a re-render, so ticking off an irrigation does not reset the zoom.
const view = { key: '', zoom: 1, cx: 0, cy: 0 };
const MAX_ZOOM = 6;
const PHOTO_MAX_ZOOM = 12;
const PHOTO_WIDEST = 2500000;   // metres: the widest satellite view, about all of the Nordic countries
const SCALE_STEPS = [10, 20, 50, 100, 200, 500, 1e3, 2e3, 5e3, 1e4, 2e4, 5e4, 1e5, 2e5, 5e5, 1e6];

const n1 = (x) => x.toFixed(1);

// --- Colour ----------------------------------------------------------------

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
function mix(a, b, t) {
  const [x, y] = [hex(a), hex(b)];
  const k = Math.min(1, Math.max(0, t));
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Colour for a field's need for water. The status picks the band, so the map
 * always agrees with the words; the dryness (deficit ÷ RAW) shades it within the band.
 *   ok   → green   bra, behöver inte vatten
 *   warn → yellow  snart
 *   bad  → red     behöver vatten nu
 */
export function needColour(status, dryness) {
  if (status === 'bad') return mix('#c2603a', '#8e2f20', (dryness - 1) / 0.35);
  if (status === 'warn') return mix('#e3c567', '#d69a3a', (dryness - 0.6) / 0.4);
  return mix('#3f8a5a', '#93b65a', dryness / 0.8);
}

// --- Satellite photo -------------------------------------------------------
//
// When the farm has a location and its fields have boundaries (lat/lon rings,
// for example Jordbruksverket's jordbruksblock), they lie on an aerial photo.
// Everything is in metres around the farm. Tiles are
// Web Mercator; over a farm the error of a flat projection is far below a metre.

export const PHOTO = {
  // Prototype source. For production: Lantmäteriet's ortofoto (open data, free API key).
  // A page can point the tiles elsewhere (window.LIMNA_TILES), e.g. a preview that may not load other sites.
  // Esri serves HTTP/1.1, where a browser opens at most 6 connections per host. Two
  // hosts with the same tiles double that; a tile always comes from the same host,
  // so the browser cache still hits.
  url: (z, x, y) => globalThis.LIMNA_TILES?.(z, x, y)
    ?? `https://${(x + y) & 1 ? 'services' : 'server'}.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`,
  credit: 'Bild: Esri, Vantor, Earthstar Geographics och GIS User Community',
};

// Web Mercator, scaled so that a metre is a metre at the farm. The photo tiles are
// Mercator too, so they stay square and line up however far the view zooms out;
// a plain degrees-times-metres projection bent the Nordic view out of shape.
const R = 6378137;
const RAD = Math.PI / 180;
const mercY = (lat) => R * Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2));

export function projector(lat0, lon0) {
  const k = Math.cos(lat0 * RAD);
  const y0 = mercY(lat0);
  return {
    toXY: ([lat, lon]) => [(lon - lon0) * RAD * R * k, -(mercY(lat) - y0) * k],
    toLatLon: ([x, y]) => [
      (2 * Math.atan(Math.exp((y0 - y / k) / R)) - Math.PI / 2) / RAD,
      lon0 + x / (RAD * R * k),
    ],
  };
}

const tileLon = (x, z) => (x / 2 ** z) * 360 - 180;
const tileLat = (y, z) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / 2 ** z))) * 180) / Math.PI;
const lonTile = (lon, z) => Math.floor(((lon + 180) / 360) * 2 ** z);
const latTile = (lat, z) => {
  const r = (lat * Math.PI) / 180;
  return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z);
};

const clampLat = (lat) => Math.max(-85, Math.min(85, lat));
const clampTile = (t, z) => Math.max(0, Math.min(2 ** z - 1, t));

/** Photo tiles at zoom level `z` covering `rect` (metres around the projector's origin). */
export function tilesIn(pr, rect, z) {
  const [north, west] = pr.toLatLon([rect.x, rect.y]);
  const [south, east] = pr.toLatLon([rect.x + rect.w, rect.y + rect.h]);
  const out = [];
  for (let ty = clampTile(latTile(clampLat(north), z), z); ty <= clampTile(latTile(clampLat(south), z), z); ty++) {
    for (let tx = clampTile(lonTile(west, z), z); tx <= clampTile(lonTile(east, z), z); tx++) {
      const [x0, y0] = pr.toXY([tileLat(ty, z), tileLon(tx, z)]);
      const [x1, y1] = pr.toXY([tileLat(ty + 1, z), tileLon(tx + 1, z)]);
      out.push({ key: `${z}/${tx}/${ty}`, z, href: PHOTO.url(z, tx, ty), x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
    }
  }
  return out;
}

/** Ground colour under the photo while tiles load, wide enough for the widest view. */
export const photoBackdrop = '<rect x="-6000000" y="-6000000" width="12000000" height="12000000" fill="#4c5a37"/>';

/** Photo geometry, or null when the farm has no location or no field has a boundary. */
function photoGeometry(s) {
  const loc = s.config.farm.location;
  const withShape = s.config.fields.filter((f) => Array.isArray(f.polygon) && f.polygon.length >= 3);
  if (!loc || !withShape.length) return null;
  const pr = projector(loc.lat, loc.lon);

  const parcels = withShape.map((f) => {
    const points = f.polygon.map(pr.toXY);
    const xs = points.map((q) => q[0]);
    const ys = points.map((q) => q[1]);
    // Area-weighted centroid keeps the label inside an odd-shaped field.
    let a = 0; let cx = 0; let cy = 0;
    for (let i = 0; i < points.length; i++) {
      const [x0, y0] = points[i];
      const [x1, y1] = points[(i + 1) % points.length];
      const c = x0 * y1 - x1 * y0;
      a += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c;
    }
    return { id: f.id, points, cx: cx / (3 * a), cy: cy / (3 * a), w: Math.max(...xs) - Math.min(...xs) };
  });
  const pondAt = s.config.pond.location ? pr.toXY(s.config.pond.location) : null;
  const wellsAt = (s.wells || []).filter((w) => Array.isArray(w.location)).map((w) => {
    const [cx, cy] = pr.toXY(w.location);
    return { id: w.id, cx, cy };
  });

  const all = parcels.flatMap((p) => p.points).concat(pondAt ? [pondAt] : [], wellsAt.map((w) => [w.cx, w.cy]));
  const minX = Math.min(...all.map((q) => q[0])) - 40;
  const maxX = Math.max(...all.map((q) => q[0])) + 40;
  const minY = Math.min(...all.map((q) => q[1])) - 40;
  const maxY = Math.max(...all.map((q) => q[1])) + 40;
  const world = { x: minX, y: minY, w: maxX - minX, h: maxY - minY };

  const missing = s.config.fields.length - withShape.length;
  return { world, parcels, pond: pondAt && { cx: pondAt[0], cy: pondAt[1] }, wells: wellsAt, missing, origin: [loc.lat, loc.lon] };
}

function photoLayer(g, s, ui) {
  const byId = new Map(s.fields.map((f) => [f.id, f]));
  const pts = (p) => p.points.map((q) => q.map(n1).join(',')).join(' ');
  const parcels = g.parcels.map((p) => {
    const f = byId.get(p.id);
    return `<g class="map-field map-field--photo${ui.mapSelected === f.id ? ' is-selected' : ''}" data-map-id="${f.id}" tabindex="0" role="button"
        aria-label="${esc(f.name)}, ${esc(f.statusText.toLowerCase())}">
      <polygon points="${pts(p)}" fill="${needColour(f.status, f.deficit / f.raw)}" fill-opacity="0.42"/>
      <polygon class="map-edge" points="${pts(p)}"/>
    </g>`;
  }).join('');
  const pond = g.pond ? `<g class="map-pond map-pond--photo${['pond', s.config.pond.id].includes(ui.mapSelected) ? ' is-selected' : ''}" data-map-id="pond" tabindex="0" role="button"
      aria-label="${esc(s.pond.name)}, ${fmt0(s.pond.usableShare * 100)} procent användbart vatten kvar">
      <circle cx="${n1(g.pond.cx)}" cy="${n1(g.pond.cy)}" r="16" fill="#3d8a81" fill-opacity="0.35"/>
      <circle class="map-edge" cx="${n1(g.pond.cx)}" cy="${n1(g.pond.cy)}" r="16"/>
      <circle cx="${n1(g.pond.cx)}" cy="${n1(g.pond.cy)}" r="3.5" fill="#e3c567" stroke="#1d4743" stroke-width="1"/>
    </g>` : '';
  const wellById = new Map((s.wells || []).map((w) => [w.id, w]));
  const wells = (g.wells || []).map((p) => {
    const w = wellById.get(p.id);
    const r = ui.mapSelected === w.id ? 16 : 10;
    return `<g class="map-well${ui.mapSelected === w.id ? ' is-selected' : ''}" data-map-id="${w.id}" tabindex="0" role="button"
        aria-label="${esc(w.name)}, ${fmt1(w.margin)} meter vatten över pumpen">
      <circle cx="${n1(p.cx)}" cy="${n1(p.cy)}" r="${r}" fill="#3d8a81" fill-opacity="0.55"/>
      <circle class="map-edge" cx="${n1(p.cx)}" cy="${n1(p.cy)}" r="${r}"/>
      <circle cx="${n1(p.cx)}" cy="${n1(p.cy)}" r="3" fill="#e3c567" stroke="#1d4743" stroke-width="1"/>
    </g>`;
  }).join('');
  const labels = g.parcels.map((p) => {
    const f = byId.get(p.id);
    return label(p.cx, p.cy, p.w, [f.name, f.statusText]);
  }).join('') + (g.pond ? label(g.pond.cx, g.pond.cy + 34, 120, ['Dammen', `${fmt0(s.pond.usableShare * 100)} % kvar`]) : '')
    + (g.wells || []).filter((p) => ui.mapSelected === p.id).map((p) => label(p.cx, p.cy + 26, 120, [wellById.get(p.id).name])).join('');
  const still = s.config.farm.photo; // one picture instead of tiles, see showcase.js
  return `${photoBackdrop}
    <g class="map-photo">${still ? `<image href="${still.href}" x="${still.x}" y="${still.y}" width="${still.w}" height="${still.h}"/>` : ''}</g>${parcels}${pond}${wells}${labels}`;
}

const label = (x, y, fit, lines, dy = 0) => {
  const nameWidth = lines[0].length * 6.9;
  return `<g class="map-lbl" data-x="${n1(x)}" data-y="${n1(y)}" data-fit="${n1(fit)}" data-name="${n1(nameWidth)}" transform="translate(${n1(x)} ${n1(y)})">
    <text class="map-lbl__name" y="${dy - 9}">${esc(lines[0])}</text>
    <text class="map-lbl__val" y="${dy + 6}">${esc(lines[1])}</text>
    ${lines[2] ? `<text class="map-lbl__sub" y="${dy + 20}">${esc(lines[2])}</text>` : ''}
  </g>`;
};

/** The map card: the fields on a satellite photo, or a way to give them boundaries. */
export function farmMap(s, ui, { title = 'Fälten på kartan', intro = '', info = true } = {}) {
  const g = photoGeometry(s);
  if (!g) {
    return info ? `<a class="card card--link ob-invite" href="#/ny-gard">
      <span><b>Visa fälten på kartan</b><span class="muted">Fälten saknar gränser. Lägg in dem i guiden, så syns de på satellitkartan.</span></span>${icon('chevron', 'icon--end')}</a>` : '';
  }
  const still = s.config.farm.photo;
  const missing = g.missing
    ? `<p class="hint">${g.missing === 1 ? 'Ett fält' : `${g.missing} fält`} saknar gräns och syns inte på kartan.</p>` : '';

  return `<section class="card mapcard">
    <header class="card__head"><h2>${icon('map')}${esc(title)}</h2></header>
    ${intro}
    <div class="farmmap farmmap--photo" data-map data-key="${n1(g.world.w)}x${n1(g.world.h)}" data-world="${[g.world.x, g.world.y, g.world.w, g.world.h].map(n1).join(' ')}"${still ? '' : ` data-origin="${g.origin.join(' ')}"`}>
      <svg viewBox="${n1(g.world.x)} ${n1(g.world.y)} ${n1(g.world.w)} ${n1(g.world.h)}" preserveAspectRatio="xMidYMid slice"
        role="group" aria-label="Satellitbild över gården. Fälten är färgade efter bevattningsbehov.">
        ${photoLayer(g, s, ui)}
      </svg>
      <div class="farmmap__tools">
        <button type="button" data-map-zoom="in" aria-label="Zooma in">${icon('plus')}</button>
        <button type="button" data-map-zoom="out" aria-label="Zooma ut">${icon('minus')}</button>
        <button type="button" data-map-zoom="reset" aria-label="Visa hela gården">${icon('expand')}</button>
      </div>
      <div class="farmmap__scale" aria-hidden="true"><i></i><span></span></div>
      <span class="farmmap__note">${still ? 'LINZ, CC BY 4.0' : PHOTO.credit}</span>
    </div>
    <ul class="maplegend">
      <li><i class="dot dot--bad" aria-hidden="true"></i>${s.hjarna ? 'Torrt' : 'Vattna nu'}</li>
      <li><i class="dot dot--warn" aria-hidden="true"></i>Snart</li>
      <li><i class="dot dot--good" aria-hidden="true"></i>Bra</li>
    </ul>
    ${missing}
    ${info ? mapInfo(s, ui) : ''}
  </section>`;
}

/** What is shown under the map for the field or pond that has been tapped. */
function mapInfo(s, ui) {
  const well = (s.wells || []).find((w) => w.id === ui.mapSelected);
  if (well) {
    return `<div class="mapinfo">
      <div class="mapinfo__head"><b>${esc(well.name)}</b><span class="pill pill--${well.status}">${icon(well.status)}<span>${{ ok: 'Bra', warn: 'Håll koll', bad: 'Åtgärd krävs' }[well.status]}</span></span></div>
      <p>${fmt1(well.margin)} m vatten över pumpen. Vattnet står ${fmt1(well.reading.depth)} m ner.</p>
      <a class="btn btn--ghost" href="#/vatten/${well.id}">Visa brunnen ${icon('chevron')}</a>
    </div>`;
  }
  if (ui.mapSelected === 'pond' || ui.mapSelected === s.config.pond.id) {
    const p = s.pond;
    const word = { ok: 'Bra', warn: 'Håll koll', bad: 'Åtgärd krävs' }[p.status];
    return `<div class="mapinfo">
      <div class="mapinfo__head"><b>${esc(p.name)}</b><span class="pill pill--${p.status}">${icon(p.status)}<span>${word}</span></span></div>
      <p>${fmtM3(p.usable)} m³ användbart vatten, ${fmt0(p.usableShare * 100)} % kvar. Nivå ${fmt2(p.level)} m.</p>
      <a class="btn btn--ghost" href="#/vatten/${s.config.pond.id}">Visa dammen ${icon('chevron')}</a>
    </div>`;
  }
  const f = s.fields.find((x) => x.id === ui.mapSelected);
  if (!f) {
    return `<div class="mapinfo mapinfo--empty">${icon('field')}<span>Tryck på ett fält för att se rådet.</span></div>`;
  }
  return `<div class="mapinfo">
    <div class="mapinfo__head"><b>${esc(f.name)}</b><span class="pill pill--${f.status}">${icon(f.status)}<span>${esc(f.statusText)}</span></span></div>
    <p class="muted">${esc(f.cropName)} · ${fmt1(f.areaHa)} ha · markfukt ${fmt1(f.theta * 100)} %, torrgräns ${fmt1(f.thetaDry * 100)} %</p>
    <p><b>${esc(f.advice.title)}.</b> ${esc(f.advice.reason)}</p>
    <a class="btn btn--ghost" href="#/aker/${f.id}">Visa fältet ${icon('chevron')}</a>
  </div>`;
}

// --- Pan, zoom and tap -----------------------------------------------------

/**
 * Satellite tiles that follow the view. Tiles are kept per map (`originKey`) across
 * re-renders, so a re-render shows what was already loaded at once. Each view asks
 * for the tiles in sight at the zoom level that matches the screen, nearest the
 * centre first, then a ring around it. Tiles no longer wanted are dropped while
 * they load, which frees the connection for the ones that are. Tiles from other
 * zoom levels stay underneath until the new level covers the view, so the map
 * never flashes empty.
 * Returns a function to call with the visible rectangle (metres).
 */
const SVG_NS = 'http://www.w3.org/2000/svg';
const TILE_KEEP = 600;   // loaded tiles kept around for going back
let photoStore = { key: '', root: null, tiles: new Map() };

function liveTiles(svg, pr, widthPx, originKey) {
  if (photoStore.key !== originKey) {
    const root = document.createElementNS(SVG_NS, 'g');
    root.setAttribute('class', 'map-live');
    photoStore = { key: originKey, root, tiles: new Map() };
  }
  const { root, tiles } = photoStore;
  // Under the fields, over the ground colour: where the page's own tile group sits.
  const slot = svg.querySelector('.map-photo');
  if (slot && root.parentNode !== slot) slot.append(root);

  const group = (z) => {
    let g = root.querySelector(`g[data-z="${z}"]`);
    if (g) return g;
    g = document.createElementNS(SVG_NS, 'g');
    g.dataset.z = z;
    const above = [...root.children].find((o) => Number(o.dataset.z) > z);
    root.insertBefore(g, above || null);
    return g;
  };

  const add = (list) => {
    for (const t of list) {
      if (tiles.has(t.key)) continue;
      const el = document.createElementNS(SVG_NS, 'image');
      const o = Math.max(0.3, Math.abs(t.w) * 0.003);   // a little overlap hides the seams
      el.setAttribute('x', n1(t.x - o));
      el.setAttribute('y', n1(t.y - o));
      el.setAttribute('width', n1(t.w + 2 * o));
      el.setAttribute('height', n1(t.h + 2 * o));
      el.setAttribute('preserveAspectRatio', 'none');
      el.dataset.key = t.key;
      const done = () => {
        el.dataset.ok = '1';
        tidy();
      };
      el.addEventListener('load', done, { once: true });
      el.addEventListener('error', done, { once: true });
      el.setAttribute('href', t.href);
      group(t.z).append(el);
      tiles.set(t.key, el);
    }
  };

  let want = null;      // the newest view, in metres
  let timer = 0;
  let last = 0;

  const update = () => {
    timer = 0;
    last = performance.now();
    const { x, y, w, h } = want;
    const [lat] = pr.toLatLon([x + w / 2, y + h / 2]);
    // Screen pixels per tile pixel close to 1, counting up to 1.5 device pixels per CSS pixel.
    const metresPerPx = w / widthPx / Math.min(1.5, globalThis.devicePixelRatio || 1);
    const z = Math.max(2, Math.min(19, Math.round(Math.log2((156543 * Math.cos((lat * Math.PI) / 180)) / metresPerPx))));
    const cx = x + w / 2;
    const cy = y + h / 2;
    const near = (t) => Math.hypot(t.x + t.w / 2 - cx, t.y + t.h / 2 - cy);
    const inView = tilesIn(pr, { x, y, w, h }, z).sort((a, b) => near(a) - near(b));
    const ring = Math.max(w, h) * 0.3;
    const seen = new Set(inView.map((t) => t.key));
    const around = tilesIn(pr, { x: x - ring, y: y - ring, w: w + 2 * ring, h: h + 2 * ring }, z)
      .filter((t) => !seen.has(t.key)).sort((a, b) => near(a) - near(b));
    // A coarse backstop three levels down over a much wider area: a quarter more
    // tiles, and zooming out or dragging far shows a soft picture at once, not ground colour.
    const zb = Math.max(2, z - 3);
    const wide = Math.max(w, h) * 1.5;
    const backstop = zb < z
      ? tilesIn(pr, { x: x - wide, y: y - wide, w: w + 2 * wide, h: h + 2 * wide }, zb).sort((a, b) => near(a) - near(b))
      : [];
    // Coarse first: two levels down the view is a sixteenth of the tiles, often one to
    // four, so the whole view has a picture after one round trip; the sharp tiles follow.
    const zc = Math.max(2, z - 2);
    const coarse = zc < z ? tilesIn(pr, { x, y, w, h }, zc).sort((a, b) => near(a) - near(b)) : [];
    const needed = new Set([...seen, ...around.map((t) => t.key), ...backstop.map((t) => t.key), ...coarse.map((t) => t.key)]);

    // Drop what is still loading but no longer wanted, so it stops taking a connection.
    for (const [key, el] of tiles) {
      if (!el.dataset.ok && !needed.has(key)) {
        el.removeAttribute('href');
        el.remove();
        tiles.delete(key);
      }
    }
    // Only while the view is not yet covered by tiles already loaded at this level.
    if (!inView.every((t) => tiles.get(t.key)?.dataset.ok)) add(coarse);
    add([...inView, ...around]);
    root.dataset.z = z;   // the level in use, for tests and debugging
    current = { z, zb, zc, inView: [...seen], backstop };
    tidy();
  };

  // Once the view is covered at its own level, other levels under it can go, and the
  // oldest tiles go once there are too many.
  let current = null;
  const tidy = () => {
    if (!current) return;
    const covered = current.inView.every((k) => tiles.get(k)?.dataset.ok);
    if (!covered) return;
    // The backstop waits until what is in sight has loaded, so it never slows that down.
    if (current.backstop.length) {
      const list = current.backstop;
      current.backstop = [];
      add(list);
    }
    for (const g of [...root.children]) {
      if ([current.z, current.zb, current.zc].includes(Number(g.dataset.z))) continue;
      for (const el of g.children) tiles.delete(el.dataset.key);
      g.remove();
    }
    if (tiles.size > TILE_KEEP) {
      const keep = new Set(current.inView);
      for (const [key, el] of tiles) {
        if (tiles.size <= TILE_KEEP) break;
        if (keep.has(key)) continue;
        el.remove();
        tiles.delete(key);
      }
    }
  };

  // The first view loads at once; while the map moves, at most every 90 ms, and once more when it stops.
  return (x, y, w, h) => {
    want = { x, y, w, h };
    if (!last) return update();
    if (timer) return;
    timer = setTimeout(update, Math.max(0, 90 - (performance.now() - last)));
  };
}

/**
 * Makes the map in `root` live. `onSelect(id, point)` is called on a tap: `id` is
 * the tapped field or pond (or null for open ground) and `point` the tap in the
 * map's metres, for maps where tapping places something. Safe to call again after
 * a re-render or a resize.
 */
let viewTimer = 0;

export function mountMap(root, onSelect, onView) {
  const box = root.querySelector('[data-map]');
  if (!box) return;
  const svg = box.querySelector('svg');
  const [wx, wy, ww, wh] = box.dataset.world.split(' ').map(Number);
  const width = box.clientWidth;
  const height = box.clientHeight;
  if (!width || !height) return;

  // On phones and tablets the buttons and the photo's source would cover fields, so the farm is
  // fitted between them.
  const narrow = width < 840 && box.closest('.mapcard');
  const covered = (sel) => (narrow && box.querySelector(sel)?.offsetHeight) || 0;
  const tools = covered('.farmmap__tools');
  const note = covered('.farmmap__note');
  const top = tools ? tools + 8 : 0;
  const bottom = tools ? note + 8 : 0;   // no buttons: the still in the front page's phone

  // The first view: the whole farm, in metres per pixel, grown to the shape of the box.
  const scale = Math.max(ww / width, wh / (height - top - bottom));
  const home = { cx: wx + ww / 2, cy: wy + wh / 2 + ((bottom - top) / 2) * scale };
  const base = { w: width * scale, h: height * scale };
  base.x = home.cx - base.w / 2;
  base.y = home.cy - base.h / 2;

  if (view.key !== box.dataset.key) {
    Object.assign(view, { key: box.dataset.key, zoom: 1, ...home });
  }

  // A satellite map can be zoomed out to all of Sweden and panned anywhere; tiles
  // follow the view. The single picture in the front page's phone only covers the farm.
  const origin = box.dataset.origin?.split(' ').map(Number);
  const free = Boolean(origin);
  const minZoom = free ? Math.min(1, base.w / PHOTO_WIDEST) : 1;
  const maxZoom = free ? PHOTO_MAX_ZOOM : MAX_ZOOM;
  const loadTiles = free ? liveTiles(svg, projector(origin[0], origin[1]), width, box.dataset.origin) : null;

  const labels = [...svg.querySelectorAll('.map-lbl')];
  const scaleBar = box.querySelector('.farmmap__scale i');
  const scaleText = box.querySelector('.farmmap__scale span');

  const apply = () => {
    view.zoom = Math.min(maxZoom, Math.max(minZoom, view.zoom));
    const w = base.w / view.zoom;
    const h = base.h / view.zoom;
    if (free) {
      view.cx = Math.min(PHOTO_WIDEST, Math.max(-PHOTO_WIDEST, view.cx));
      view.cy = Math.min(PHOTO_WIDEST, Math.max(-PHOTO_WIDEST, view.cy));
    } else {
      view.cx = Math.min(base.x + base.w - w / 2, Math.max(base.x + w / 2, view.cx));
      view.cy = Math.min(base.y + base.h - h / 2, Math.max(base.y + h / 2, view.cy));
    }
    svg.setAttribute('viewBox', `${n1(view.cx - w / 2)} ${n1(view.cy - h / 2)} ${n1(w)} ${n1(h)}`);
    loadTiles?.(view.cx - w / 2, view.cy - h / 2, w, h);
    if (onView) {
      const rect = { x: view.cx - w / 2, y: view.cy - h / 2, w, h };
      clearTimeout(viewTimer);
      viewTimer = setTimeout(() => onView(rect), 350);
    }

    // Labels keep their size on screen. A name that does not fit its field is left out until zoomed in.
    const k = w / width; // metres per pixel
    for (const el of labels) {
      const fitPx = Number(el.dataset.fit) / k;
      el.setAttribute('transform', `translate(${el.dataset.x} ${el.dataset.y}) scale(${k.toFixed(4)})`);
      el.classList.toggle('is-compact', fitPx < Number(el.dataset.name) + 12);
      el.classList.toggle('is-hidden', fitPx < 38);
    }
    const metres = SCALE_STEPS.find((m) => m / k >= (narrow ? 36 : 56)) || SCALE_STEPS.at(-1);
    scaleBar.style.width = `${Math.round(metres / k)}px`;
    scaleText.textContent = metres >= 1000 ? `${metres / 1000} km` : `${metres} m`;
  };

  const toWorld = (clientX, clientY) => {
    const rect = box.getBoundingClientRect();
    const k = base.w / view.zoom / width;
    return [view.cx + (clientX - rect.left - width / 2) * k, view.cy + (clientY - rect.top - height / 2) * k];
  };
  const zoomAt = (factor, clientX, clientY) => {
    const rect = box.getBoundingClientRect();
    const [x, y] = toWorld(clientX ?? rect.left + width / 2, clientY ?? rect.top + height / 2);
    const before = view.zoom;
    view.zoom = Math.min(maxZoom, Math.max(minZoom, view.zoom * factor));
    const ratio = before / view.zoom;
    view.cx = x + (view.cx - x) * ratio;
    view.cy = y + (view.cy - y) * ratio;
    apply();
  };

  const pointers = new Map();
  let moved = 0;
  let pinch = 0;

  svg.onpointerdown = (ev) => {
    pointers.set(ev.pointerId, [ev.clientX, ev.clientY]);
    if (pointers.size === 1) moved = 0;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = Math.hypot(a[0] - b[0], a[1] - b[1]);
    }
    svg.setPointerCapture(ev.pointerId);
  };
  svg.onpointermove = (ev) => {
    const last = pointers.get(ev.pointerId);
    if (!last) return;
    const dx = ev.clientX - last[0];
    const dy = ev.clientY - last[1];
    pointers.set(ev.pointerId, [ev.clientX, ev.clientY]);
    moved += Math.abs(dx) + Math.abs(dy);
    if (pointers.size === 1) {
      if (moved < 6) return;
      const k = base.w / view.zoom / width;
      view.cx -= dx * k;
      view.cy -= dy * k;
      apply();
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch > 0) zoomAt(dist / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      pinch = dist;
    }
  };
  const release = (ev) => {
    const wasTap = pointers.size === 1 && pointers.has(ev.pointerId) && moved < 6 && ev.type === 'pointerup';
    pointers.delete(ev.pointerId);
    pinch = 0;
    if (!wasTap) return;
    const hit = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-map-id]');
    onSelect(hit && box.contains(hit) ? hit.dataset.mapId : null, toWorld(ev.clientX, ev.clientY));
  };
  svg.onpointerup = release;
  svg.onpointercancel = release;
  svg.ondblclick = (ev) => zoomAt(1.8, ev.clientX, ev.clientY);
  svg.onkeydown = (ev) => {
    const target = ev.target.closest('[data-map-id]');
    if (target && (ev.key === 'Enter' || ev.key === ' ')) {
      ev.preventDefault();
      onSelect(target.dataset.mapId);
    }
  };
  // Pinch on a trackpad arrives as ctrl + wheel. Plain scrolling is left to the page.
  svg.onwheel = (ev) => {
    if (!ev.ctrlKey && !ev.metaKey) return;
    ev.preventDefault();
    zoomAt(Math.exp(-ev.deltaY * 0.01), ev.clientX, ev.clientY);
  };
  box.querySelectorAll('[data-map-zoom]').forEach((button) => {
    button.onclick = () => {
      if (button.dataset.mapZoom === 'reset') {
        Object.assign(view, { zoom: 1, ...home });
        apply();
      } else {
        const step = free ? 2 : 1.6;
        zoomAt(button.dataset.mapZoom === 'in' ? step : 1 / step);
      }
    };
  });

  apply();
}
