// Stand-in for the simulation, the scene and the game controller, so the
// planning UI can be built and tested alone. Shapes follow KONTRAKT.md exactly;
// the numbers are only plausible.
import { FIELDS, fieldById, route, POND, ROAD_LINES, YARD } from '../js/data/map.js';
import { PAL } from '../js/gfx/palette.js';
import { iso, unIso } from '../js/gfx/px.js';

const SOIL = {
  hem: ['lera', 'Rymmer mycket. Stora givor, sällan.'], stor: ['mo', 'Snäll jord. 20 mm är lagom.'],
  backe: ['sand', 'Rymmer lite. Små givor, ofta.'], pil: ['mo', 'Snäll jord. 20 mm är lagom.'],
  norr: ['lera', 'Rymmer mycket. Stora givor, sällan.'], sand: ['sand', 'Rymmer lite. Små givor, ofta.'],
  soder: ['lera', 'Rymmer mycket. Stora givor, sällan.'], mosse: ['mull', 'Håller vatten längst av alla.'],
};
const NAME = { hem: 'Storevång', stor: 'Fem tunnor', backe: 'Kaninbacken', pil: 'Snoken', norr: 'Prästajorden', sand: 'Mölleskiftet', soder: 'Tvisten', mosse: 'Kärralyckan' };
const HOLD = { sand: 62, mo: 84, lera: 100, mull: 108 };          // mm
const CROP = {
  korn: { name: 'Vårkorn', weeks: 2, kr: 900, seedKr: 80, thirst: 1, use: 4, sens: 'axgång' },
  morot: { name: 'Morot', weeks: 2, kr: 1300, seedKr: 160, thirst: 2, use: 5, sens: 'rottillväxt' },
  potatis: { name: 'Potatis', weeks: 3, kr: 2300, seedKr: 260, thirst: 3, use: 6, sens: 'knölsättning' },
  sallad: { name: 'Sallad', weeks: 1, kr: 1000, seedKr: 180, thirst: 3, use: 6.5, sens: 'huvudbildning' },
  beta: { name: 'Sockerbeta', weeks: 4, kr: 2700, seedKr: 220, thirst: 2, use: 5.5, sens: 'bladtillväxt' },
};
const DAYS = ['mån', 'tis', 'ons', 'tor', 'fre', 'lör', 'sön'];
const nights = () => Array.from({ length: 7 }, () => ({}));

const SCEN = {
  v1: { year: 1, week: 0, pond: 11, fields: { hem: ['korn', 1, 34], stor: ['korn', 1, 62] } },
  v2: { year: 1, week: 1, pond: 10, fields: { hem: ['korn', 1, 58], stor: ['korn', 2, 44], backe: [null, 0, 38] } },
  v3: { year: 1, week: 2, pond: 8.4, fields: { hem: ['korn', 2, 50], stor: ['potatis', 2, 45], backe: ['morot', 1, 40] } },
  v4: { year: 1, week: 3, pond: 4.6, fields: { hem: ['potatis', 1, 52], stor: ['potatis', 3, 47], backe: ['morot', 2, 34], pil: ['sallad', 1, 45] } },
  boj: { year: 3, week: 1, pond: 7.6, buoy: true, sensors: true, suggest: true, two: true, kr: 4180, drops: 5,
    fields: { hem: ['beta', 2, 58], stor: ['potatis', 2, 46], backe: ['morot', 1, 36], pil: [null, 0, 55], norr: ['korn', 1, 61], mosse: ['sallad', 1, 49] } },
  full: { year: 5, week: 2, pond: 6.2, buoy: true, sensors: true, suggest: true, two: true, kr: 12650, drops: 11,
    fields: { hem: ['beta', 3, 58], stor: ['potatis', 3, 46], backe: ['morot', 2, 36], pil: ['potatis', 1, 55], norr: ['korn', 2, 61], sand: ['korn', 1, 40], soder: ['beta', 2, 52], mosse: ['sallad', 1, 49] } },
};

export function newState(name = 'v1') {
  const s = SCEN[name] || SCEN.v1;
  return {
    scen: name, year: s.year, week: s.week, night: 0, hour: 5, phase: 'plan', kr: s.kr ?? 420, drops: s.drops ?? 0,
    pond: s.pond, cap: 14, buoy: !!s.buoy, sensors: !!s.sensors, canSuggest: !!s.suggest,
    machines: [{ id: 'kanon1', kind: 'kanon', name: 'Kanonen', at: 'hem' }].concat(s.two ? [{ id: 'ramp1', kind: 'ramp', name: 'Rampen', at: 'stor' }] : []),
    fields: Object.entries(s.fields).map(([id, [crop, stage, pct]]) => ({ id, crop, stage, pct, ripe: name === 'v4' && id === 'backe' })),
    plan: nights(),                                               // [{ [machineId]: [{ field, mm }] }]
    weather: [
      { sky: 'sol', temp: 24, wind: 2, rainP: 5, rainMm: [0, 0], sure: 1 }, { sky: 'sol', temp: 26, wind: 5, rainP: 5, rainMm: [0, 1], sure: .92 },
      { sky: 'moln', temp: 25, wind: 2, rainP: 20, rainMm: [0, 2], sure: .8 }, { sky: 'moln', temp: 22, wind: 2, rainP: 30, rainMm: [0, 4], sure: .65 },
      { sky: 'regn', temp: 19, wind: 4, rainP: 60, rainMm: [3, 12], sure: .5 }, { sky: 'moln', temp: 21, wind: 2, rainP: 30, rainMm: [0, 6], sure: .38 },
      { sky: 'sol', temp: 24, wind: 2, rainP: 20, rainMm: [0, 4], sure: .28 }],
  };
}

const tone = (p) => (p < 38 ? 'torr' : p < 50 ? 'grans' : p < 88 ? 'bra' : 'blot');
const jobsOf = (st, n, m) => st.plan[n][m] || [];
const driveH = (a, b) => (a === b ? 0 : 0.35 + (route(fieldById[a].gate, fieldById[b].gate)?.len ?? 20) * 0.022);
const findJob = (st, f, n) => { for (const m of st.machines) { const i = jobsOf(st, n, m.id).findIndex((j) => j.field === f); if (i >= 0) return { m: m.id, i, job: st.plan[n][m.id][i] }; } return null; };
function whereIs(st, m, n) { for (let k = n - 1; k >= 0; k--) { const j = jobsOf(st, k, m.id); if (j.length) return j[j.length - 1].field; } return m.at; }

export const cmd = {
  setCell(st, field, n, mm, machine) {
    if (n < st.night) return { ok: false, reason: 'Natten har redan varit.' };
    const f = st.fields.find((x) => x.id === field);
    if (!f.crop) return { ok: false, reason: 'Så något först.' };
    const cur = findJob(st, field, n);
    if (cur && (mm === 0 || (machine && machine !== cur.m))) st.plan[n][cur.m].splice(cur.i, 1);
    if (mm === 0) return { ok: true };
    if (cur && !(machine && machine !== cur.m)) { cur.job.mm = mm; return { ok: true }; }
    let m = machine;
    if (!m) {
      const near = st.machines.map((k) => { const j = jobsOf(st, n, k.id); const at = j.length ? j[j.length - 1].field : whereIs(st, k, n); return [driveH(at, field) + j.length * 2, k.id]; });
      m = near.sort((a, b) => a[0] - b[0])[0][1];
    }
    (st.plan[n][m] ||= []).push({ field, mm });
    return { ok: true };
  },
  setOrder(st, n, m, ids) { const j = jobsOf(st, n, m); st.plan[n][m] = ids.map((id) => j.find((x) => x.field === id)).filter(Boolean); return { ok: true }; },
  clearPlan(st) { for (let n = st.night; n < 7; n++) st.plan[n] = {}; return { ok: true }; },
  applyPlan(st, plan) { for (let n = st.night; n < 7; n++) st.plan[n] = JSON.parse(JSON.stringify(plan[n])); return { ok: true }; },
  sow(st, id, crop) { const f = st.fields.find((x) => x.id === id), c = CROP[crop]; if (st.kr < c.seedKr) return { ok: false, reason: 'Pengarna räcker inte.' }; st.kr -= c.seedKr; f.crop = crop; f.stage = 1; f.ripe = false; return { ok: true }; },
  harvest(st, id) { const f = st.fields.find((x) => x.id === id); const c = CROP[f.crop]; const r = { crop: f.crop, ton: 32, kr: c.kr, pct: 88, top: false, order: false }; f.ripe = false; f.crop = null; f.stage = 0; st.kr += c.kr; return { ok: true, result: r }; },
  startWeek(st) { st.phase = 'spel'; return { ok: true }; },
};

function forecast(st) {
  const pct = Object.fromEntries(st.fields.map((f) => [f.id, f.pct]));
  let pond = st.pond, cups = 0;
  const cells = Object.fromEntries(st.fields.map((f) => [f.id, []])), out = [], warnings = [];
  const at = Object.fromEntries(st.machines.map((m) => [m.id, m.at]));
  let shortSeen = false;
  for (let n = 0; n < 7; n++) {
    const w = st.weather[n], rows = [];
    let used = 0;
    for (const m of st.machines) {
      let t = 21, first = true;
      const jobs = [];
      for (const j of jobsOf(st, n, m.id)) {
        const mv = driveH(at[m.id], j.field), coffee = !first && mv > 0;
        if (coffee) cups++;
        const start = first ? t : t + mv, end = start + j.mm / 5;
        jobs.push({ field: j.field, mm: j.mm, start, end, moveH: first ? 0 : mv, coffee, late: end > 29.01 });
        if (end > 29.01) warnings.push({ id: `sen-${n}-${j.field}`, night: n, field: j.field, text: `${NAME[j.field]} blir inte klar före gryningen.` });
        t = end; first = false; at[m.id] = j.field; used += j.mm / 20;
      }
      rows.push({ machine: m.id, jobs, hours: Math.max(0, t - 21), over: t > 29.01 });
    }
    const rest = used === 0, fill = rest ? 1 : 0;
    pond = Math.max(-1, Math.min(st.cap, pond - used * 1.12 + fill - 0.12));
    const short = pond < 0.3 && !rest;
    if (short && !shortSeen) { shortSeen = true; warnings.push({ id: 'kort', night: n, text: 'Dammen räcker kanske inte hela natten.' }); }
    const spread = st.buoy ? 0 : 2.4 + n * 0.25, lo = Math.max(0, Math.floor(pond - spread * .9)), hi = Math.min(st.cap, Math.max(1, Math.ceil(pond + spread)));
    for (const f of st.fields) {
      const hold = HOLD[SOIL[f.id][0]], c = f.crop && CROP[f.crop], cur = findJob(st, f.id, n), mm = cur ? cur.job.mm : 0;
      const raw = pct[f.id] + (mm * .88 + (w.rainMm[0] + w.rainMm[1]) / 2 * w.rainP / 100) / hold * 100;
      pct[f.id] = Math.max(8, Math.min(100, raw) - (c ? c.use : 2.5) / hold * 100);
      cells[f.id].push({ mm, order: cur ? cur.i + 1 : null, machine: cur ? cur.m : null, tone: tone(pct[f.id]), pct: st.sensors ? Math.round(pct[f.id]) : null,
        waste: mm > 0 && raw > 104, sensitive: !!c && !f.ripe && f.crop !== 'korn' && n >= 2 && n <= 5, ripe: !!f.ripe, empty: !f.crop });
      if (mm > 0 && raw > 104) warnings.push({ id: `rinn-${n}-${f.id}`, night: n, field: f.id, text: `${NAME[f.id]} tar inte emot ${mm} mm. Resten rinner av.` });
    }
    if (rows.some((r) => r.jobs.length) && w.wind > 3) warnings.push({ id: `vind-${n}`, night: n, text: 'Det blåser. Vattnet hamnar ojämnt.' });
    out.push({ i: n, label: DAYS[n], date: `${8 + n} juni`, past: n < st.night, now: n === st.night, ...w, windy: w.wind > 3, rows, rest, fillGivor: fill,
      pondAfter: { givor: st.buoy ? Math.max(0, Math.round(pond * 10) / 10) : null, lo, hi, level01: Math.max(0, pond) / st.cap, short }, locked: st.scen === 'v2' && n === 5 ? 'midsommar' : null });
  }
  const max = 3;
  if (cups > max) warnings.unshift({ id: 'kaffe', text: `Kaffet räcker till ${max} flyttar. Planen har ${cups}.` });
  return { nights: out, cells, coffee: { used: cups, max }, warnings, machines: st.machines.map(({ id, kind, name }) => ({ id, kind, name })), canSuggest: st.canSuggest };
}

export const see = {
  plan: forecast,
  suggest(st) {
    const s = JSON.parse(JSON.stringify(st)); s.plan = nights().map((_, i) => (i < st.night ? st.plan[i] : {}));
    for (let n = st.night, given = 0; n < 7 && given < st.pond - 1; n++) {
      const f = forecast(s), dry = s.fields.filter((x) => x.crop && ['torr', 'grans'].includes(f.cells[x.id][n].tone)).slice(0, n % 3 === 2 ? 0 : 2);
      for (const d of dry) { cmd.setCell(s, d.id, n, SOIL[d.id][0] === 'sand' ? 10 : 20); given++; }
    }
    return s.plan;
  },
  hud(st) {
    const f = forecast(st), pond = st.pond, lo = Math.max(0, Math.floor(pond - 3)), hi = Math.min(st.cap, Math.ceil(pond + 2.6));
    const h = Math.floor(st.hour), m = Math.floor((st.hour % 1) * 60 / 5) * 5, job = f.nights[st.night]?.rows.flatMap((r) => r.jobs).find((j) => { const t = st.hour < 12 ? st.hour + 24 : st.hour; return t >= j.start && t < j.end; });
    return { year: st.year, yearName: 'Gissningen', week: st.week, month: ['maj', 'juni', 'juli', 'augusti'][st.week], dayName: DAYS[st.night] ?? 'sön', hour: st.hour, clock: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
      phase: st.phase, kr: st.kr, drops: st.drops,
      pond: { exact: st.buoy, givor: st.buoy ? Math.round(pond * 10) / 10 : null, lo, hi, cap: st.cap, word: pond > 9 ? 'nästan full' : pond > 5 ? 'ungefär halvfull' : 'nästan tom', m3Text: `${Math.round(pond * 400)} m³`, trend: -1, level01: pond / st.cap, lo01: lo / st.cap, hi01: hi / st.cap, alarms: st.scen === 'full' ? [{ id: 'lacka', text: 'Nivån sjunker fast pumpen står still.' }] : [] },
      coffee: { left: st.night > 2 ? 1 : 3, max: 3 }, wind: { now: st.weather[Math.min(6, st.night)].wind, windy: st.weather[Math.min(6, st.night)].wind > 3 }, rain: false, riverOpen: true,
      now: st.phase === 'spel' ? (job ? `Vattnar ${NAME[job.field]}, ${job.mm} mm` : null) : null, forecastChanged: st.scen === 'boj' };
  },
  fields(st) {
    return st.fields.map((f) => {
      const c = f.crop && CROP[f.crop], [soil, hint] = SOIL[f.id], t = tone(f.pct);
      return { id: f.id, name: NAME[f.id], soil, soilName: { lera: 'lättlera', mo: 'mo', sand: 'sand', mull: 'mull' }[soil], soilHint: hint, owned: true, crop: f.crop, cropName: c ? c.name : null,
        weeksTotal: c ? c.weeks : 0, weeksLeft: c ? (f.ripe ? 0 : Math.max(1, c.weeks - f.stage + 1)) : 0, stage: f.stage, ripe: f.ripe, sensitive: c && !f.ripe ? { name: c.sens, now: false, inDays: 2 } : null,
        exact: st.sensors, feel: { torr: 'Känns torr', grans: 'Känns lite torr', bra: 'Känns lagom', blot: 'Känns blöt' }[t], pct: st.sensors ? Math.round(f.pct) : null, hoursToDry: st.sensors ? Math.round((f.pct - 30) * 2.2) : null,
        dry: t === 'torr' ? 2 : t === 'grans' ? 1 : 0, potential: c ? (f.pct < 40 ? 84 : 100) : null, drip: f.id === 'mosse' && st.year === 5, order: f.id === 'stor' && f.crop === 'potatis' ? { id: 'chips', sender: 'Chipsfabriken' } : null,
        canSow: f.crop ? [] : Object.entries(CROP).map(([crop, k]) => ({ crop, name: k.name, weeks: k.weeks, kr: k.kr, seedKr: k.seedKr, thirst: k.thirst, note: { potatis: 'Vill ha det jämnt', korn: 'Klarar sig rätt bra själv', morot: 'Trivs i sand', sallad: 'Snabb och törstig', beta: 'Lång väg till skörd' }[crop], ...(st.week + k.weeks > 4 ? { disabled: 'Hinner inte bli klar' } : st.kr < k.seedKr ? { disabled: 'Pengarna räcker inte' } : {}) })) };
    });
  },
};

// ---- a very small farm, enough to judge what the panels cover ----------------
export function createMockScene(canvas, { onTap }) {
  const g = canvas.getContext('2d');
  const cam = { x: 0, y: 400, z: 1.2 };
  let goal = null, ins = { top: 0, right: 0, bottom: 0, left: 0 }, sel = null, routeList = null, state = null;
  const centre = () => ({ x: ins.left + (innerWidth - ins.left - ins.right) / 2, y: ins.top + (innerHeight - ins.top - ins.bottom) / 2 });
  const scr = (x, y, z = 0) => { const p = iso(x, y, z), c = centre(); return { x: (p.x - cam.x) * cam.z + c.x, y: (p.y - cam.y) * cam.z + c.y }; };
  const poly = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fill(); };
  const corners = (r) => [scr(r.x, r.y), scr(r.x + r.w, r.y), scr(r.x + r.w, r.y + r.h), scr(r.x, r.y + r.h)];
  const rect = (r, c) => poly(corners(r), c);
  function draw(st) {
    state = st;
    const d = devicePixelRatio || 1;
    if (canvas.width !== innerWidth * d || canvas.height !== innerHeight * d) { canvas.width = innerWidth * d; canvas.height = innerHeight * d; }
    g.setTransform(d, 0, 0, d, 0, 0);
    if (goal) { cam.x += (goal.x - cam.x) * .18; cam.y += (goal.y - cam.y) * .18; if (Math.hypot(goal.x - cam.x, goal.y - cam.y) < 1) goal = null; }
    g.fillStyle = PAL.grass[3]; g.fillRect(0, 0, innerWidth, innerHeight);
    for (const l of ROAD_LINES) for (let i = 0; i + 1 < l.pts.length; i++) { const [a, b] = l.pts[i], [c, e] = l.pts[i + 1]; rect({ x: Math.min(a, c), y: Math.min(b, e), w: Math.abs(c - a) + 1, h: Math.abs(e - b) + 1 }, l.kind === 'grus' ? PAL.path[2] : PAL.asphalt[1]); }
    rect(YARD, PAL.path[3]);
    const pd = scr(POND.cx, POND.cy), l = .3 + .7 * st.pond / st.cap;
    g.fillStyle = PAL.mud[2]; g.beginPath(); g.ellipse(pd.x, pd.y, 170 * cam.z, 84 * cam.z, 0, 0, 7); g.fill();
    g.fillStyle = PAL.water[3]; g.beginPath(); g.ellipse(pd.x, pd.y, 165 * cam.z * l, 80 * cam.z * l, 0, 0, 7); g.fill();
    for (const f of FIELDS) {
      const s = st.fields.find((x) => x.id === f.id), t = s && tone(s.pct);
      rect(f.rect, s ? { torr: PAL.soilDry[3], grans: PAL.soilDry[1], bra: PAL.soilWet[3], blot: PAL.soilWet[1] }[t] : PAL.grass[4]);
      if (s?.crop) for (let i = .5; i < f.rect.w; i++) for (let j = .5; j < f.rect.h; j++) { const p = scr(f.rect.x + i, f.rect.y + j, 4); g.fillStyle = s.ripe ? PAL.straw[2] : PAL.leaf[3]; g.fillRect(p.x - 3, p.y - 3, 7, 7); }
      if (sel === f.id) { g.strokeStyle = PAL.cream[3]; g.lineWidth = 3; g.beginPath(); corners(f.rect).forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.stroke(); }
    }
    for (const { field, n } of routeList || []) { const r = fieldById[field].rect, p = scr(r.x + r.w / 2, r.y + r.h / 2, 14); g.fillStyle = PAL.gold[2]; g.fillRect(p.x - 11, p.y - 11, 22, 22); g.fillStyle = PAL.ink; g.font = '600 16px "Pixelify Sans"'; g.textAlign = 'center'; g.fillText(n, p.x, p.y + 6); }
  }
  let down = null;
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false }; });
  addEventListener('pointermove', (e) => { if (!down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; if (Math.hypot(dx, dy) > 8) down.moved = true; if (down.moved) { goal = null; cam.x = down.cx - dx / cam.z; cam.y = down.cy - dy / cam.z; } });
  addEventListener('pointerup', (e) => {
    if (!down) return; const moved = down.moved; down = null; if (moved) return;
    const c = centre(), w = unIso((e.clientX - c.x) / cam.z + cam.x, (e.clientY - c.y) / cam.z + cam.y);
    const f = FIELDS.find(({ id, rect: r }) => w.x >= r.x && w.y >= r.y && w.x < r.x + r.w && w.y < r.y + r.h && state?.fields.some((s) => s.id === id));
    onTap(f ? { type: 'falt', id: f.id } : { type: 'mark', x: w.x, y: w.y });
  });
  return {
    draw, frame() {}, event() {}, setMarkers() {}, say() {}, zoomBy(f) { cam.z *= f; }, panBy() {},
    select(id) { sel = id; }, setPlanRoute(l) { routeList = l; }, setInsets(i) { ins = { top: 0, right: 0, bottom: 0, left: 0, ...i }; },
    focus(t) { const f = t.field && fieldById[t.field].rect, p = f ? iso(f.x + f.w / 2, f.y + f.h / 2) : t.pond ? iso(POND.cx, POND.cy) : iso(t.x, t.y); goal = { x: p.x, y: p.y }; },
    toScreen: scr, get insets() { return ins; }, get selected() { return sel; }, get route() { return routeList; },
  };
}

export function createMockGame(scen, canvas) {
  const on = {}, holds = new Set();
  const game = {
    state: newState(scen), sim: { cmd, see }, texts: {}, speed: 1, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, settings: { ljud: true, musik: true, mindreRorelse: false },
    log: [], audio: { unlock() {}, play(n) { game.log.push('ljud:' + n); }, setScene() {}, setMuted() {}, muted: false, setVolume() {} },
    get paused() { return holds.size > 0 || game.speed === 0; },
    setSpeed(n) { game.speed = n; game.emit('change'); }, hold(r) { holds.add(r); }, release(r) { holds.delete(r); }, holds,
    do(name, ...a) { const before = game.state.phase, r = cmd[name](game.state, ...a); game.log.push('do:' + name + ':' + JSON.stringify(a)); game.emit('change'); if (game.state.phase !== before) game.emit('phase', { from: before, to: game.state.phase }); return r; },
    on(t, fn) { (on[t] ||= []).push(fn); }, emit(t, d) { game.log.push('emit:' + t + (typeof d === 'string' ? ':' + d : '')); (on[t] || []).forEach((f) => f(d)); },
    harvest(id) { const r = game.do('harvest', id); if (r.ok) game.emit('event', { type: 'skordad', field: id, ...r.result }); },
    start() {}, quit() { game.state = null; holds.clear(); game.emit('phase', { from: null, to: 'titel' }); }, resume() {}, hasSave: false,
  };
  game.scene = createMockScene(canvas, { onTap: (h) => game.emit('tap', h) });
  let last = performance.now(), prevH = 5;
  (function tick(t) {
    const dt = Math.min(.1, (t - last) / 1000), st = game.state; last = t;
    if (!st) { requestAnimationFrame(tick); return; }
    if (st.phase === 'spel' && !game.paused) {
      const night = st.hour >= 21 || st.hour < 5;
      st.hour += dt * game.speed * (night ? 1.33 : 5);
      if (prevH < 21 && st.hour >= 21) game.emit('event', { type: 'skymning' });
      if (st.hour >= 24) st.hour -= 24;
      if (prevH < 5 && st.hour >= 5) {
        const f = forecast(st), n = st.night, had = f.nights[n].rows.some((r) => r.jobs.length);
        st.fields.forEach((x) => { const hold = HOLD[SOIL[x.id][0]], mm = f.cells[x.id][n].mm; x.pct = Math.max(8, Math.min(100, x.pct + mm * .88 / hold * 100) - (x.crop ? CROP[x.crop].use : 2) / hold * 100); });
        st.machines.forEach((m) => { const j = jobsOf(st, n, m.id); if (j.length) m.at = j[j.length - 1].field; });
        st.pond = Math.max(0, Math.min(st.cap, st.pond + (had ? -Object.values(f.cells).reduce((s, c) => s + c[n].mm, 0) / 20 * 1.12 : 1)));
        st.night++;
        game.emit('event', { type: 'gryning' });
        if (st.night > 6) { st.night = 0; st.week = Math.min(3, st.week + 1); st.plan = nights(); st.phase = 'plan'; game.emit('event', { type: 'vecka-slut' }); game.emit('phase', { from: 'spel', to: 'plan' }); }
      }
    }
    prevH = st.hour;
    game.scene.draw(st);
    requestAnimationFrame(tick);
  })(last);
  return game;
}
