// The screens. Each function takes a snapshot (see model.js) and returns HTML.
// Nothing is calculated here: the views only choose words and layout.

import { CROPS, CROP_GROUPS, SOILS, cropChoice, tonOf } from './crops.js';
import { SCENARIOS } from './defaults.js';
import { icon, weatherIcon } from './icons.js';
import { chartSlot } from './charts.js';
import { farmMap } from './map.js';
import { pondArt, wellArt } from './waterart.js';
import { soilText } from './soil.js';
import { symbolText, symbolIcon, localParts } from './weather.js';
import { RAIN_HOLD_MM, EFFECTIVE_RAIN_MIN_MM } from './calc.js';
import { HARD_WIND_MS } from './model.js';
import {
  DAY_MS, dayNum, localMidnight, fmt0, fmt1, fmt2, fmtKr, fmtM3, fmtHours, weekdayShort,
  dateShort, dateLong, relNight, clock, ago, weekday, listAnd, escapeHtml as esc,
  parseNum, numText,
} from './util.js';

// Chart lines in the limna.se palette: ink, water teal, a quiet blue for irrigation, gold-brown for the dry forecast.
const INK = '#1d4743';
const TEAL = '#3d8a81';
const BLUE = '#3a6ea5';
const ORANGE = '#b07a1e';

const STATUS_WORD = { ok: 'Bra', warn: 'Håll koll', bad: 'Åtgärd krävs' };

// --- Small building blocks -------------------------------------------------

const pill = (status, text) =>
  `<span class="pill pill--${status}">${icon(status)}<span>${esc(text ?? STATUS_WORD[status])}</span></span>`;

const seg = (key, current, options) =>
  `<div class="seg" role="group">${options
    .map(([value, label]) => `<button type="button" class="seg__btn" data-action="ui" data-key="${key}" data-value="${value}" aria-pressed="${value === current}">${label}</button>`)
    .join('')}</div>`;

const pct1 = (theta) => fmt1(theta * 100);

function moistureBar(f) {
  return `<div class="mbar mbar--${f.status}" role="img" aria-label="Markfukt ${pct1(f.theta)} procent, torrgräns ${pct1(f.thetaDry)} procent">
    <div class="mbar__fill" style="width:${(f.fill * 100).toFixed(1)}%"></div>
    <div class="mbar__mark" style="left:${(f.dryMark * 100).toFixed(1)}%"></div>
  </div>`;
}

function daysOkText(f) {
  const d = Math.floor(f.daysOk);
  if (f.daysOk <= 0) return 'Behöver vatten nu';
  if (d < 1) return 'Klarar sig mindre än ett dygn';
  if (d > 14) return 'Klarar sig mer än två veckor';
  return `Klarar sig ungefär ${d} dygn`;
}

function pondDaysText(p) {
  if (!Number.isFinite(p.daysLeft)) return 'Dammen sjunker inte just nu';
  if (p.daysLeft > 90) return 'Räcker mer än tre månader med nuvarande uttag';
  return `Räcker ungefär ${fmt0(Math.floor(p.daysLeft))} dygn med nuvarande uttag`;
}

function pondBar(p) {
  const dead = 1 - p.capacity / p.fullVolume;
  return `<div class="tank tank--${p.status}" role="img" aria-label="${fmt0(p.usableShare * 100)} procent av det användbara vattnet finns kvar">
    <div class="tank__dead" style="width:${(dead * 100).toFixed(1)}%"></div>
    <div class="tank__fill" style="width:${(Math.max(0, p.fillShare - dead) * 100).toFixed(1)}%"></div>
  </div>`;
}

const facts = (rows) =>
  `<dl class="facts">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;

// --- Översikt --------------------------------------------------------------

export function overview(s, farmDays = null) {
  // One question: do I water tonight, and where? The answer and one button come first;
  // everything else is a single line that leads on, and colour only where something needs doing.
  const { pond: p, plan, headline: h } = s;
  const tonight = plan.tonight;
  const passes = tonight.passes;
  const doneToday = plan.done.filter((d) => d.date === s.today);

  // A dry-field alarm says the same as the answer when that field is watered tonight: show it once.
  const planned = new Set(passes.map((t) => `dry-${t.fieldId}`));
  // Limna-hjärnan (test) does not use the simulated moisture those alarms come from.
  const shown = s.alarms.filter((a) => !planned.has(a.id) && !(s.hjarna && a.id.startsWith('dry-')));
  const alarms = shown.length ? `<ul class="alarms">${shown.map(alarmRow).join('')}</ul>` : '';

  // Tonight as a timeline: when each field starts, and when the pump is done.
  const doses = passes.length ? `<ol class="today__doses">${passes.map((t) => `<li><a href="#/aker/${t.fieldId}">
      <time>${esc(t.start)}</time><b>${esc(t.fieldName)}</b><span>${fmt0(t.mm)} mm</span>${icon('chevron', 'icon--end')}</a></li>`).join('')}
      <li class="today__end"><time>${esc(passes[passes.length - 1].end)}</time><span>Klart, pumpen av</span></li></ol>` : '';

  const when = passes.length
    ? `<p class="today__when">Starta pumpen ca <b>${passes[0].start}</b>. Klart ca <b>${passes[passes.length - 1].end}</b>.</p>`
    : `<p class="today__when">${esc(h.text)}</p>`;
  const warn = [
    passes.length && h.status === 'bad' ? h.text : '',
    tonight.windy ? `Hård vind i natt, ${fmt0(tonight.wind)} m/s. Vänta tills vinden mojnat.` : '',
  ].filter(Boolean).map((t) => `<p class="today__warn">${icon('warn')}<span>${esc(t)}</span></p>`).join('');

  const action = passes.length
    ? `<button type="button" class="btn btn--primary btn--wide" data-action="done-tonight">${icon('check')}Klart, jag har vattnat</button>`
    : '';
  // The end of the evening's job gets its own moment: what was done, and where that leaves the pond.
  const done = doneToday.length
    ? `<div class="today__done" role="status"><span class="today__check">${icon('check')}</span>
        <div><b>${passes.length ? 'Avbockat' : 'Klart för i natt'}</b>
        <span>${esc(listAnd(doneToday.map((d) => `${d.fieldName} ${fmt0(d.mm)} mm`)))}. Dammen ${esc(pondGlance(p).toLowerCase())}.</span>
        <button type="button" class="linkbtn" data-action="undo-today">Ångra</button></div></div>`
    : '';

  const why = passes.length ? `<details class="behind"><summary>Varför?</summary>
    <ul class="today__why">${passes.map((t) => {
      const f = s.fields.find((x) => x.id === t.fieldId);
      return `<li><b>${esc(t.fieldName)}.</b> ${esc(f.advice.reason || '')}</li>`;
    }).join('')}
      <li>${fmtM3(tonight.totalM3)} m³ ur dammen. Kvar efter i natt: ${fmtM3(plan.usableAfterTonightM3)} m³.</li>
      ${tonight.windy ? '' : `<li>Svag vind i natt, ${fmt0(tonight.wind)} m/s. Natten är bäst: minst vind och avdunstning.</li>`}
    </ul></details>` : '';

  const answer = `<section class="today today--${passes.length ? h.status : 'calm'}">
    <p class="eyebrow">${passes.length ? 'I natt' : 'I dag'}</p>
    <h1>${esc(h.title)}</h1>
    ${when}${doses}${warn}${action}${done}${why}
  </section>`;

  const glance = `<ul class="glance">
    ${glanceRow('#/vatten', s.water.status, 'Vatten', s.water.wells ? `Dammen: ${pondGlance(p).toLowerCase()} · ${s.water.wellsOk} av ${s.water.wells} brunnar bra` : pondGlance(p))}
    ${glanceRow('#/aker', worst(s.fields.map((f) => f.status)), 'Fälten', fieldsGlance(s.fields))}
    ${glanceRow('#/vader', 'ok', 'Väder', farmDays?.length ? `${weatherGlance(farmDays, s.today)}, vid gården` : `Demo: ${weatherGlance(s.weather.forecast, s.today)}`)}
  </ul>`;

  return `<div class="home">${alarms}${s.hjarna ? s.hjarna.answer : answer}${glance}</div>`;
}

const worst = (list) => (list.includes('bad') ? 'bad' : list.includes('warn') ? 'warn' : 'ok');

function glanceRow(href, status, label, text) {
  const inner = `<i class="dot dot--${status}" aria-hidden="true"></i><b>${label}</b><span>${esc(text)}</span>`;
  return href
    ? `<li><a class="glance__row" href="${href}">${inner}${icon('chevron', 'icon--end')}</a></li>`
    : `<li><div class="glance__row">${inner}</div></li>`;
}

function pondGlance(p) {
  if (!Number.isFinite(p.daysLeft) || p.daysLeft > 90) return 'Gott om vatten';
  const d = Math.floor(p.daysLeft);
  return d < 1 ? 'Räcker mindre än ett dygn' : `Räcker ca ${fmt0(d)} dygn`;
}

function fieldsGlance(fields) {
  const bad = fields.filter((f) => f.status === 'bad').length;
  const soon = fields.filter((f) => f.status === 'warn').length;
  const parts = [];
  if (bad) parts.push(`${bad} ${bad === 1 ? 'torrt' : 'torra'}`);
  if (soon) parts.push(`${soon} snart ${soon === 1 ? 'torrt' : 'torra'}`);
  return parts.length ? parts.join(', ') : 'Alla har vatten';
}

/** The first day with rain, from SMHI's days for the farm or the demo's. Days are counted from today's date. */
function weatherGlance(forecast, today) {
  const day = forecast.find((w) => w.rain >= 1);
  if (!day) return 'Inget regn i sikte';
  const mm = `${fmt0(day.rain)} mm`;
  const ahead = dayNum(day.date) - dayNum(today);
  if (ahead <= 0) return `Regn i dag, ${mm}`;
  if (ahead === 1) return `Regn i morgon, ${mm}`;
  return `Regn på ${weekday(day.date)}, ${mm}`;
}

function fieldsPill(fields) {
  const dry = fields.filter((f) => f.status === 'bad').length;
  const soon = fields.filter((f) => f.status === 'warn').length;
  if (dry) return pill('bad', dry === 1 ? '1 fält torrt' : `${dry} fält torra`);
  if (soon) return pill('warn', soon === 1 ? '1 fält snart torrt' : `${soon} fält snart torra`);
  return pill('ok', 'Fuktigt');
}

const alarmRow = (a) => `<li><a class="alarm alarm--${a.severity}" href="${a.href}">
  ${icon(a.severity)}<div><b>${esc(a.title)}</b><span>${esc(a.text)}</span></div>${icon('chevron', 'icon--end')}
</a></li>`;

// --- Dammen ----------------------------------------------------------------

function pondSection(p, cfg) {
  // The pond sits to the left; the right-hand gutter holds the labels.
  const W = 340;
  const top = 22;
  const bed = 136;
  const cx = 120;
  const halfTop = 114;
  // Widths go with the square root of the areas, as for a round pond.
  const halfBed = Math.max(40, halfTop * Math.sqrt(Math.min(1, cfg.a0 / cfg.aMax)));
  const yAt = (h) => bed - (Math.min(h, p.depth) / p.depth) * (bed - top);
  const halfAt = (h) => halfBed + (halfTop - halfBed) * (Math.min(h, p.depth) / p.depth);
  const poly = (h) => `${cx - halfAt(h)},${yAt(h)} ${cx + halfAt(h)},${yAt(h)} ${cx + halfBed},${bed} ${cx - halfBed},${bed}`;
  const yL = yAt(p.level);
  const yMin = yAt(p.hMin);
  const deep = bed - yL > 30;
  return `<svg class="pondsvg" viewBox="0 0 ${W} 146" role="img" aria-label="Dammen i genomskärning. Nivån är ${fmt2(p.level)} meter av ${fmt1(p.depth)}.">
    <polygon class="ps-bed" points="${poly(p.depth)}"/>
    <polygon class="ps-water" points="${poly(p.level)}"/>
    <polygon class="ps-dead" points="${poly(Math.min(p.level, p.hMin))}"/>
    <line class="ps-min" x1="${cx - halfAt(p.hMin) - 6}" x2="${W - 4}" y1="${yMin}" y2="${yMin}"/>
    <text class="ps-label" x="${W - 4}" y="${yMin - 6}" text-anchor="end">Pumpgräns ${fmt2(p.hMin)} m</text>
    <line class="ps-min" x1="${cx + halfTop + 4}" x2="${W - 4}" y1="${top}" y2="${top}"/>
    <text class="ps-label" x="${W - 4}" y="${top + 14}" text-anchor="end">Full ${fmt2(p.depth)} m</text>
    <line class="ps-mast" x1="${cx + 34}" x2="${cx + 34}" y1="${yL - 15}" y2="${yL - 3}"/>
    <circle class="ps-buoy" cx="${cx + 34}" cy="${yL}" r="5.500"/>
    <text class="${deep ? 'ps-now ps-now--in' : 'ps-now'}" x="${cx - 14}" y="${deep ? yL + 20 : yL - 9}" text-anchor="middle">${fmt2(p.level)} m</text>
  </svg>`;
}

function timeTicks(points, range) {
  if (!points.length) return [];
  const t0 = points[0].x;
  const t1 = points[points.length - 1].x;
  const ticks = [];
  if (range === 'hours') {
    const start = new Date(t0);
    start.setMinutes(0, 0, 0);
    for (let t = start.getTime() + 3600000; t <= t1; t += 3600000) {
      ticks.push({ x: t, label: `${String(new Date(t).getHours()).padStart(2, '0')}:00` });
    }
  } else if (range === 'day') {
    const start = new Date(t0);
    start.setMinutes(0, 0, 0);
    for (let t = start.getTime(); t <= t1; t += 3600000) {
      const h = new Date(t).getHours();
      if (t >= t0 && h % 6 === 0) ticks.push({ x: t, label: `${String(h).padStart(2, '0')}:00` });
    }
  } else {
    const d = new Date(t0);
    d.setHours(0, 0, 0, 0);
    for (let t = d.getTime(); t <= t1; t = new Date(t).setDate(new Date(t).getDate() + 1)) {
      const day = new Date(t);
      const iso = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
      if (t < t0) continue;
      if (range === 'week') ticks.push({ x: t + DAY_MS / 2, label: weekdayShort(iso) });
      else if (range === 'season' && day.getDate() === 1) ticks.push({ x: t, label: dateShort(iso).split(' ')[1] });
      else if (range === 'field' && day.getDate() % 2 === 0) ticks.push({ x: t, label: dateShort(iso) });
      else if (range === 'year' && day.getDate() <= 7 && day.getMonth() % 2 === 0) ticks.push({ x: t, label: dateShort(iso).split(' ')[1] });
    }
  }
  return ticks;
}

const isoOf = (ts) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const stamp = (ts) => `${weekdayShort(isoOf(ts))} ${dateShort(isoOf(ts))} ${clock(ts)}`;

const POND_METRICS = {
  lvl: { label: 'Nivå', unit: 'm', digits: 2 },
  vol: { label: 'Volym', unit: 'm³', digits: 0 },
  do: { label: 'Syre', unit: 'mg/L', digits: 1 },
  temp: { label: 'Temperatur', unit: '°C', digits: 1 },
};

function pondChart(s, ui) {
  const p = s.pond;
  const th = s.config.thresholds;
  const metric = POND_METRICS[ui.pondMetric];
  const points = p.series[ui.pondRange].map((r) => ({ x: r.t, y: r[ui.pondMetric] }));
  const values = points.map((q) => q.y);
  const lo = Math.min(...values);
  const lines = [];
  if (ui.pondMetric === 'lvl' && (ui.pondRange === 'season' || lo < p.hMin + 0.5)) lines.push({ y: p.hMin, label: 'Lägsta pumpnivå' });
  if (ui.pondMetric === 'vol' && (ui.pondRange === 'season' || lo < (p.fullVolume - p.capacity) * 1.6)) lines.push({ y: p.fullVolume - p.capacity, label: 'Under pumpens nivå' });
  if (ui.pondMetric === 'do' && lo < th.doLow + 2.5) lines.push({ y: th.doLow, label: 'Larmgräns' });
  const rangeWord = { day: 'senaste dygnet', week: 'senaste veckan', season: 'under säsongen' }[ui.pondRange];
  return chartSlot('pond', {
    height: 230,
    unit: metric.unit,
    digits: metric.digits,
    label: `${metric.label} ${rangeWord}. Senaste värde ${values[values.length - 1]} ${metric.unit}.`,
    series: [{ name: metric.label, color: TEAL, area: ui.pondMetric === 'lvl' || ui.pondMetric === 'vol', points }],
    xTicks: timeTicks(points, ui.pondRange),
    xLabel: ui.pondRange === 'season' ? (x) => dateShort(isoOf(x)) : stamp,
    lines,
  });
}

const LIVE_METRICS = {
  ph: { label: 'pH', unit: '', digits: 2, fmt: fmt2 },
  turb: { label: 'Grumlighet', unit: 'NTU', digits: 1, fmt: fmt1 },
  orp: { label: 'Redox', unit: 'mV', digits: 0, fmt: fmt0 },
  temp: { label: 'Temperatur', short: 'Temp.', unit: '°C', digits: 1, fmt: fmt1 },
};

/** One of the buoy's values over the last hours. Redrawn every minute. */
function liveChartCard(live, ui) {
  const m = LIVE_METRICS[ui.liveMetric];
  const hours = Number(ui.liveRange);
  const from = Date.now() - hours * 3600000;
  const points = live.history
    .filter((r) => r.t >= from && Number.isFinite(r[ui.liveMetric]))
    .map((r) => ({ x: r.t, y: r[ui.liveMetric] }));
  const last = live.reading[ui.liveMetric];
  const lastText = Number.isFinite(last) ? `${m.fmt(last)} ${m.unit}`.trim() : 'saknas';
  const chart = points.length
    ? chartSlot('live', {
      height: 220,
      unit: m.unit,
      digits: m.digits,
      label: `${m.label} i dammen de senaste ${hours} timmarna, uppmätt av bojen. Senaste värde ${lastText}.`,
      series: [{ name: m.label, color: TEAL, points }],
      xTicks: timeTicks(points, hours > 6 ? 'day' : 'hours'),
      xLabel: (x) => clock(x),
    })
    : `<p class="muted">Bojen har inte mätt ${m.label === 'pH' ? 'pH' : m.label.toLowerCase()} de senaste ${hours} timmarna.</p>`;
  return `<section class="card card--span">
      <header class="card__head card__head--wrap"><h2>Bojens mätningar</h2>
        ${seg('liveRange', ui.liveRange, [['6', '6 timmar'], ['24', '24 timmar']])}</header>
      ${seg('liveMetric', ui.liveMetric, Object.entries(LIVE_METRICS).map(([k, v]) => [k, v.short || v.label]))}
      <p class="livetag"><i aria-hidden="true"></i>Från bojen${live.old ? '' : ' · uppdateras varje minut'}</p>
      ${chart}
      <p class="hint">Medel per 5 minuter. Senaste mätning ${clock(Date.parse(live.reading.t))}: ${lastText}.</p>
    </section>`;
}

function balanceBlock(b) {
  const rows = [
    ['Bevattning och annat uttag', -b.usedM3],
    ['Avdunstning', -b.evapM3],
    ['Tillrinning', b.inflowM3],
    ['Regn på dammen', b.rainM3],
  ];
  const max = Math.max(1, ...rows.map((r) => Math.abs(r[1])));
  return `<ul class="balance">${rows.map(([label, v]) => `<li>
      <span class="balance__label">${label}</span>
      <span class="balance__bar"><i class="${v < 0 ? 'out' : 'in'}" style="width:${((Math.abs(v) / max) * 100).toFixed(1)}%"></i></span>
      <b>${v < 0 ? '−' : '+'}${fmtM3(Math.abs(v))} m³</b>
    </li>`).join('')}</ul>
    <p class="balance__net">Förändring i dammen: <b>${b.changeM3 < 0 ? '−' : '+'}${fmtM3(Math.abs(b.changeM3))} m³</b></p>`;
}

export function pond(s, ui) {
  const p = s.pond;
  const forecast = Number.isFinite(p.daysLeft) && p.daysLeft <= 90
    ? `Om uttaget fortsätter som nu når dammen pumpens lägsta nivå omkring <b>${dateLong(p.emptyDate)}</b>. Snittet den senaste veckan är ${fmtM3(p.avgWithdrawal)} m³ per dygn.`
    : p.avgWithdrawal > 0
      ? `Med nuvarande uttag, ${fmtM3(p.avgWithdrawal)} m³ per dygn, räcker vattnet säsongen ut.`
      : 'Dammen har inte sjunkit den senaste veckan.';

  return `<div class="grid grid--two">
    <section class="card card--span">
      <header class="card__head"><h1>${esc(p.name)}</h1>${pill(p.status)}</header>
      <div class="pondtop">
        <div>
          <p class="big">${fmtM3(p.usable)} <small>m³ användbart vatten</small></p>
          <p class="card__line"><b>${fmt0(p.usableShare * 100)} %</b> av det pumpen kan nå. ${pondDaysText(p)}.</p>
          <p class="card__line">${forecast}</p>
          ${p.tickedM3 > 0 ? `<p class="hint">${fmtM3(p.tickedM3)} m³ avbockad bevattning är avdragen från senaste mätningen.</p>` : ''}
        </div>
        ${pondSection(p, s.config.pond)}
      </div>
    </section>

    <section class="card card--span">
      <header class="card__head"><h2>Nyckeltal</h2><span class="muted">${clock(p.latest.t)}, ${ago(p.latest.ageMin)}</span></header>
      <div class="tiles">${p.metrics.map((m) => m.pending
        ? `<div class="tile tile--pending"><span class="tile__label">${m.label}</span><b class="tile__value">–</b><span class="tile__normal">Givaren kommer senare</span></div>`
        : `<div class="tile tile--${m.status}${m.live ? ' tile--live' : ''}">
            <span class="tile__label">${m.label}${m.status === 'warn' || m.status === 'bad' ? icon(m.status) : ''}</span>
            <b class="tile__value">${m.value} <small>${m.unit}</small></b>
            <span class="tile__normal">${m.normal}</span>
            ${m.live ? '<span class="tile__live">Från bojen</span>' : ''}
          </div>`).join('')}</div>
      ${p.live
        ? `<p class="hint">pH, grumlighet, redox och temperatur mäts av bojen${p.live.old ? `, senast ${clock(Date.parse(p.live.reading.t))}` : ''}. Nivå, volym och syre är simulerade tills bojen har givare för dem.</p>`
        : ''}
    </section>

    ${p.live ? liveChartCard(p.live, ui) : ''}

    <section class="card card--span">
      <header class="card__head card__head--wrap"><h2>${p.live ? 'Simulerade värden över tid' : 'Mätvärden över tid'}</h2>
        ${seg('pondRange', ui.pondRange, [['day', 'Dygn'], ['week', 'Vecka'], ['season', 'Säsong']])}</header>
      ${seg('pondMetric', ui.pondMetric, Object.entries(POND_METRICS).map(([k, m]) => [k, m.label]))}
      ${pondChart(s, ui)}
    </section>

    <section class="card">
      <header class="card__head card__head--wrap"><h2>Vattenbalans</h2>
        ${seg('balanceRange', ui.balanceRange, [['week', '7 dygn'], ['season', 'Säsong']])}</header>
      ${balanceBlock(p.balance[ui.balanceRange])}
      <p class="hint">Räknat ur nivåändringen, vädret och avbockade bevattningar. 1 mm på 1 ha är 10 m³.</p>
    </section>

    <section class="card">
      <header class="card__head"><h2>Vattenkvalitet</h2></header>
      <ul class="notes">${p.quality.map((q) => `<li class="note note--${q.status}">${icon(q.status)}<div><b>${esc(q.title)}</b><span>${esc(q.text)}</span></div></li>`).join('')}</ul>
      <header class="card__head card__head--sub"><h2>Bojen</h2></header>
      ${facts(p.live ? [
        ['Boj', esc(p.buoyId)],
        ['Senaste mätning', `${clock(Date.parse(p.live.reading.t))}, ${ago(p.live.ageMin)}`],
        ...(Number.isFinite(p.live.reading.batt) ? [['Batteri', `${fmt1(p.live.reading.batt)} V`]] : []),
        ...(Number.isFinite(p.live.reading.temp_d) ? [['Termometrarna skiljer', `${fmt1(p.live.reading.temp_d)} °C`]] : []),
        ['Data', 'Från bojen, via servern'],
      ] : [
        ['Boj', esc(p.buoyId)],
        ['Senaste mätning', `${clock(p.latest.t)}, ${ago(p.latest.ageMin)}`],
        ['Batteri', `${fmt0(p.latest.batt)} %`],
        ['Data', 'Simulerad'],
      ])}
    </section>
  </div>`;
}

// --- Vatten ----------------------------------------------------------------
// Every water source on the farm, each with a buoy: the pond and the wells.
// The first page is a quick look at the whole; a source's own page has the details,
// where it lies on the farm, and arrows to the next one.

const KIND = { pond: 'Damm', well: 'Brunn' };

function fieldName(s, place) {
  if (!place) return '';
  const f = s.fields.find((x) => x.id === place.fieldId);
  if (!f) return '';
  return place.inside ? `På ${esc(f.name)}` : `${fmt0(place.distanceM)} m från ${esc(f.name)}`;
}

function sourceValue(s, w) {
  if (w.kind === 'pond') {
    const p = s.pond;
    return { big: `${fmtM3(p.usable)} m³`, line: pondGlance(p) };
  }
  return { big: `${fmt1(w.margin)} m`, line: 'vatten över pumpen' };
}

/** The word on a water card's pill: what the farmer should take from it at a glance. */
function tileWord(s, w) {
  if (w.silent) return 'Tyst boj';
  if (w.kind === 'pond') return w.status === 'ok' ? 'Gott om vatten' : w.status === 'bad' ? 'Nästan tom' : 'Håll koll';
  return w.status === 'ok' ? 'Gott om vatten' : w.status === 'bad' ? 'Vänta med att pumpa' : 'Lite vatten';
}

function waterHeadline(sum) {
  if (sum.bad) return sum.bad === 1 ? 'En vattenkälla behöver åtgärd' : `${sum.bad} vattenkällor behöver åtgärd`;
  if (sum.warn) return sum.warn === 1 ? 'En vattenkälla att hålla koll på' : `${sum.warn} vattenkällor att hålla koll på`;
  return 'Allt vatten ser bra ut';
}

export function water(s) {
  const sum = s.water;
  const buoys = sum.silent
    ? `${sum.count} mätbojar, ${sum.silent} ${sum.silent === 1 ? 'är tyst' : 'är tysta'}`
    : `${sum.count} mätbojar, alla svarar`;
  const head = `<section class="card watersum watersum--${sum.status}">
    <p class="eyebrow">${sum.count} ${sum.count === 1 ? 'vattenkälla' : 'vattenkällor'}</p>
    <h1>${waterHeadline(sum)}</h1>
    <ul class="watersum__facts">
      <li>${icon('pond')}<span><b>Dammen</b> ${esc(pondGlance(s.pond).toLowerCase())}</span></li>
      ${sum.wells ? `<li>${icon('pond')}<span><b>${sum.wells} ${sum.wells === 1 ? 'brunn' : 'brunnar'}</b> ${sum.wellsOk === sum.wells ? 'alla med gott om vatten' : `${sum.wellsOk} av ${sum.wells} med gott om vatten`}</span></li>` : ''}
      <li>${icon(sum.silent ? 'nosignal' : 'signal')}<span>${buoys}</span></li>
    </ul>
  </section>`;

  const list = `<ul class="watergrid">${s.waters.map((w) => {
    const v = sourceValue(s, w);
    const where = fieldName(s, w.place);
    const art = w.kind === 'pond'
      ? pondArt(s.pond.level / s.pond.depth, s.pond.hMin / s.pond.depth)
      : wellArt(w.margin / w.pumpDepth);
    return `<li><a class="watertile watertile--${w.status}" href="#/vatten/${esc(w.id)}">
      <span class="watertile__art">${art}</span>
      <span class="watertile__body">
        <span class="watertile__head"><b>${esc(w.name)}</b>${pill(w.status, tileWord(s, w))}</span>
        <span class="watertile__where">${KIND[w.kind]}${where ? ` · ${where}` : ''}</span>
        <span class="watertile__value"><b>${v.big}</b><span>${esc(v.line)}</span></span>
      </span>
    </a></li>`;
  }).join('')}</ul>`;

  const none = sum.wells ? '' : '<p class="hint">Gården har inga brunnar inlagda. De läggs till i guiden Lägg in din gård.</p>';
  const demo = s.wells.some((w) => w.simulated) ? '<p class="hint">Brunnarnas mätvärden är simulerade tills de har en egen boj.</p>' : '';
  return `<div class="stack">${head}${list}${none}${demo}</div>`;
}

function pager(s, id) {
  const all = s.waters;
  const i = all.findIndex((w) => w.id === id);
  const prev = all[(i - 1 + all.length) % all.length];
  const next = all[(i + 1) % all.length];
  const arrows = all.length > 1 ? `
    <a class="pager__btn" href="#/vatten/${esc(prev.id)}" aria-label="Föregående: ${esc(prev.name)}">${icon('back')}</a>
    <span class="pager__count">${i + 1} av ${all.length}</span>
    <a class="pager__btn" href="#/vatten/${esc(next.id)}" aria-label="Nästa: ${esc(next.name)}">${icon('chevron')}</a>` : '';
  return `<nav class="pager" aria-label="Vattenkällor">
    <a class="pager__all" href="#/vatten">${icon('back')}Allt vatten</a>
    <span class="pager__arrows">${arrows}</span>
  </nav>`;
}

function placeCard(s, w, ui) {
  const f = w.place && s.fields.find((x) => x.id === w.place.fieldId);
  const text = !w.place
    ? 'Platsen är inte inlagd.'
    : w.place.inside
      ? `${esc(w.name)} ligger på fältet <b>${esc(f.name)}</b>.`
      : `${esc(w.name)} ligger ${fmt0(w.place.distanceM)} m från kanten av <b>${esc(f.name)}</b>, det närmaste fältet.`;
  const intro = `<p class="card__line">${text}</p>
    ${f ? `<p><a class="btn btn--ghost" href="#/aker/${f.id}">Visa ${esc(f.name)} ${icon('chevron')}</a></p>` : ''}`;
  const map = Array.isArray(w.location)
    ? farmMap(s, { ...ui, mapSelected: w.kind === 'pond' ? 'pond' : w.id }, { title: 'Var den ligger', intro, info: false }) : '';
  return map || `<section class="card card--span"><header class="card__head"><h2>${icon('map')}Var den ligger</h2></header>${intro}</section>`;
}

function wellSection(w) {
  // The well in cross-section: ground at the top, the water column, the pump intake.
  const W = 300; const top = 14; const bot = 150; const cx = 70;
  const scale = (bot - top) / Math.max(w.pumpDepth + 2, w.reading.depth + 2);
  const y = (d) => top + d * scale;
  const yW = y(w.reading.depth); const yP = y(w.pumpDepth);
  return `<svg class="pondsvg wellsvg" viewBox="0 0 ${W} 160" role="img" aria-label="Brunnen i genomskärning. Vattnet står ${fmt1(w.reading.depth)} meter ner, pumpen sitter på ${fmt1(w.pumpDepth)} meter.">
    <line class="ps-min" x1="8" x2="${W - 4}" y1="${top}" y2="${top}"/>
    <text class="ps-label" x="${W - 4}" y="${top + 14}" text-anchor="end">Marken</text>
    <rect class="ps-bed" x="${cx - 18}" y="${top}" width="36" height="${bot - top}"/>
    <rect class="ps-water" x="${cx - 18}" y="${yW}" width="36" height="${bot - yW}"/>
    <line class="ps-min" x1="${cx - 26}" x2="${W - 4}" y1="${yP}" y2="${yP}"/>
    <text class="ps-label" x="${W - 4}" y="${yP - 6}" text-anchor="end">Pumpen ${fmt1(w.pumpDepth)} m</text>
    <circle class="ps-buoy" cx="${cx}" cy="${yW}" r="5.5"/>
    <text class="ps-now" x="${cx + 28}" y="${yW + 5}">${fmt1(w.reading.depth)} m ner</text>
  </svg>`;
}

function wellDetail(s, w, ui) {
  const r = w.reading;
  const change = Math.abs(w.change24h) < 0.05
    ? 'Nivån är densamma som för ett dygn sedan.'
    : w.change24h > 0
      ? `Vattnet har sjunkit ${fmt1(w.change24h)} m det senaste dygnet.`
      : `Vattnet har stigit ${fmt1(-w.change24h)} m det senaste dygnet.`;
  const advice = w.status === 'bad'
    ? 'Vänta med att pumpa tills nivån har hämtat sig, annars kan pumpen gå torr.'
    : w.status === 'warn' && !w.silent
      ? 'Pumpa i kortare omgångar och låt brunnen hämta sig emellan.'
      : '';
  const tiles = [
    { label: 'Över pumpen', value: fmt1(w.margin), unit: 'm', status: w.status === 'bad' ? 'bad' : w.margin < 2 ? 'warn' : 'ok', normal: 'Minst 2 m är bra' },
    { label: 'Ner till vattnet', value: fmt1(r.depth), unit: 'm', status: 'ok', normal: `Brunnen är ${fmt0(w.wellDepth)} m djup` },
    { label: 'Temperatur', value: fmt1(r.temp), unit: '°C', status: 'ok', normal: 'Grundvatten håller 6–10 °C' },
    { label: 'Konduktivitet', value: fmt0(r.ec), unit: 'µS/cm', status: r.ec < 700 ? 'ok' : 'warn', normal: 'Under 700: inga begränsningar för bevattning' },
  ];
  return `<div class="grid grid--two">
    <section class="card card--span">
      <header class="card__head"><h1>${esc(w.name)}</h1>${pill(w.status)}</header>
      <div class="pondtop">
        <div>
          <p class="big">${fmt1(w.margin)} <small>m vatten över pumpen</small></p>
          <p class="card__line">${change}${w.capacityM3h ? ` Brunnen ger ungefär ${fmt1(w.capacityM3h)} m³ i timmen.` : ''}</p>
          ${advice ? `<p class="card__line"><b>${advice}</b></p>` : ''}
        </div>
        ${wellSection(w)}
      </div>
    </section>
    <section class="card card--span">
      <header class="card__head"><h2>Nyckeltal</h2><span class="muted">${clock(r.t)}, ${ago(w.ageMin)}</span></header>
      <div class="tiles">${tiles.map((m) => `<div class="tile tile--${m.status}">
          <span class="tile__label">${m.label}${m.status !== 'ok' ? icon(m.status) : ''}</span>
          <b class="tile__value">${m.value} <small>${m.unit}</small></b>
          <span class="tile__normal">${m.normal}</span>
        </div>`).join('')}</div>
      <p class="hint">Konduktiviteten visar hur mycket salter vattnet har. Gränsen 700 µS/cm är FAO:s riktvärde för bevattningsvatten.</p>
    </section>
    ${placeCard(s, w, ui)}
    <section class="card card--span">
      <header class="card__head"><h2>Bojen</h2></header>
      ${facts([
        ['Boj', esc(w.buoyId || '–')],
        ['Senaste mätning', `${clock(r.t)}, ${ago(w.ageMin)}`],
        ['Batteri', `${fmt0(r.batt)} %`],
        ['Data', w.simulated ? 'Simulerad' : 'Från bojen'],
      ])}
    </section>
  </div>`;
}

export function waterDetail(s, id, ui) {
  const w = s.waters.find((x) => x.id === id);
  if (!w) return water(s);
  const body = w.kind === 'pond'
    ? pond(s, ui).replace(/<\/div>\s*$/, `${placeCard(s, w, ui)}</div>`)
    : wellDetail(s, w, ui);
  return `${pager(s, id)}${body}`;
}

// --- Åkern -----------------------------------------------------------------

export function fields(s, ui) {
  return `<div class="pagehead"><h1>Åkern</h1>${fieldsPill(s.fields)}</div>
  ${s.fields.length ? farmMap(s, ui) : ''}
  <div class="pagehead pagehead--sub"><h2>Fält för fält</h2></div>
  <div class="grid grid--two">${s.fields.map((f) => `<a class="card card--link fieldcard" href="#/aker/${f.id}">
    <header class="card__head"><h2>${esc(f.name)}</h2>${pill(f.status, f.statusText)}</header>
    <p class="muted">${esc(f.cropName)}, ${f.stage.name.toLowerCase()} · ${fmt1(f.areaHa)} ha · ${esc(f.soilText.toLowerCase())}</p>
    <p class="big">${pct1(f.theta)} <small>% markfukt</small></p>
    ${moistureBar(f)}
    <div class="mbar__legend"><span>Vissnar ${pct1(f.thetaWp)} %</span><span>Torrgräns ${pct1(f.thetaDry)} %</span><span>Full ${pct1(f.thetaFc)} %</span></div>
    ${s.hjarna ? '<p class="hint">Markfukten är simulerad. Limna-hjärnan använder den inte.</p>' : `<p class="card__line"><b>${daysOkText(f)}</b> utan regn eller bevattning.</p>`}
    <p class="advice advice--${f.advice.kind}">${esc(f.advice.title)} ${icon('chevron', 'icon--end')}</p>
  </a>`).join('')}</div>
  ${s.fields.length ? '' : '<p class="muted">Inga fält är inlagda.</p>'}
  ${s.config.farm.areaHa == null || !s.fields.length ? `<a class="card card--link ob-invite" href="#/ny-gard">
    <span><b>Visa din egen gård</b><span class="muted">Välj dina fält på satellitkartan och ange gröda och jord. Tar några minuter.</span></span>${icon('chevron', 'icon--end')}</a>` : ''}`;
}

function fieldChart(f, s) {
  const x = (iso) => localMidnight(iso);
  const pctPoints = (dates, thetas) => dates.map((d, i) => ({ x: x(d), y: thetas[i] * 100 }));
  const measured = f.history.map((h) => ({ x: x(h.date), y: h.theta * 100 }));
  const irrigated = s.plan.nights.some((n) => n.passes.some((p) => p.fieldId === f.id));
  const series = [{ name: 'Uppmätt', color: INK, points: measured }];
  if (irrigated) series.push({ name: 'Med bevattning enligt rådet', color: BLUE, points: pctPoints(f.projection.dates, f.projection.withPlan) });
  series.push({ name: irrigated ? 'Utan bevattning' : 'Prognos', color: ORANGE, dashed: true, points: pctPoints(f.projection.dates, f.projection.without) });
  const all = series.flatMap((q) => q.points);
  return chartSlot(`field-${f.id}`, {
    height: 250,
    unit: '%',
    digits: 1,
    label: `Markfukt i ${f.name} de senaste tre veckorna och prognos för sju dygn. Nu ${pct1(f.theta)} procent.`,
    series,
    xTicks: timeTicks(all.slice().sort((a, b) => a.x - b.x), 'field'),
    xLabel: (t) => `${weekdayShort(isoOf(t))} ${dateShort(isoOf(t))}`,
    vline: { x: x(s.today), label: 'i dag' },
    lines: [
      { y: f.thetaFc * 100, label: 'Fältkapacitet' },
      { y: f.thetaDry * 100, label: 'Torrgräns' },
      { y: f.thetaWp * 100, label: 'Vissningsgräns' },
    ],
  });
}

/** The numbers behind a field's advice, so every figure can be traced. */
function numbersBehind(f, s, why = '') {
  const { pump } = s.config;
  const rain7 = s.weather.forecast.reduce((a, w) => a + w.rain, 0);
  const pass = f.advice.pass;
  const rows = [
    ['Markfukt nu', `${pct1(f.theta)} %${f.sensorId ? ` (givare ${esc(f.sensorId)})` : ''}`],
    ['Fältkapacitet, full jord', `${pct1(f.thetaFc)} %`],
    ['Torrgräns för grödan', `${pct1(f.thetaDry)} %`],
    ['Vissningsgräns', `${pct1(f.thetaWp)} %`],
    ['Rotdjup', `${fmt2(f.rootDepth)} m`],
    ['Vatten som saknas upp till full jord (D)', `${fmt1(f.deficit)} mm`],
    ['Lättillgängligt vatten (RAW)', `${fmt1(f.raw)} mm`],
    ['Totalt tillgängligt vatten (TAW)', `${fmt1(f.taw)} mm`],
    ['Grödkoefficient (Kc)', fmt2(f.kc)],
    ['Grödans vattenbehov', `${fmt1(f.etcPerDay)} mm per dygn`],
    ['Regn i prognosen, sju dygn', `${fmt0(rain7)} mm`],
  ];
  if (pass) {
    rows.push(
      ['Giva', `${fmt0(pass.mm)} mm${pass.limit === 'water' ? `, dammen räcker inte till ${fmt0(pass.wantedMm)} mm` : pass.limit === 'pump' ? `, pumpen hinner inte ${fmt0(pass.wantedMm)} mm` : ''}`],
      ['Vatten', `${fmt0(pass.mm)} mm × ${fmt1(f.areaHa)} ha × 10 = ${fmtM3(pass.volumeM3)} m³`],
      ['Pumptid', `${fmtM3(pass.volumeM3)} m³ ÷ ${fmt0(pump.flowM3h)} m³/h = ${fmtHours(pass.hours)}`],
    );
  }
  if (f.valuePerM3 > 0) rows.push(['Räddat värde per m³ vatten', `${fmt1(f.valuePerM3)} kr`]);
  return `<details class="behind"><summary>Siffrorna bakom rådet</summary>
    ${why ? `<p class="why"><b>Varför?</b> ${esc(why)}</p>` : ''}${facts(rows)}
    <p class="hint">Regeln: vattna när underskottet väntas passera det lättillgängliga vattnet inom två dygn, om inte mer än 10 mm regn väntas. Givan fyller jorden till fältkapacitet, högst ${fmt0(pump.maxDoseMm)} mm åt gången.</p>
  </details>`;
}

function adviceBox(f) {
  const a = f.advice;
  const tone = { tonight: 'warn', short: 'bad', hold: 'ok', planned: 'ok', none: 'ok' }[a.kind];
  return `<div class="advicebox advicebox--${tone}">
    ${icon(a.kind === 'tonight' ? 'pond' : tone)}
    <div><b>${esc(a.title)}</b><span>${esc(a.reason)}</span></div>
  </div>`;
}

export function fieldDetail(s, id) {
  const f = s.fields.find((x) => x.id === id);
  if (!f) return `<a class="backlink" href="#/aker">${icon('back')}Åkern</a><p>Fältet finns inte.</p>`;
  const e = s.economy.perField.find((x) => x.fieldId === id);
  return `<a class="backlink" href="#/aker">${icon('back')}Åkern</a>
  <div class="grid grid--two">
    <section class="card card--span">
      <header class="card__head"><h1>${esc(f.name)}</h1>${pill(f.status, f.statusText)}</header>
      <p class="muted">${esc(f.cropName)} · ${fmt1(f.areaHa)} ha · ${esc(f.soilText.toLowerCase())}</p>
      <p class="big">${pct1(f.theta)} <small>% markfukt</small></p>
      ${moistureBar(f)}
      <div class="mbar__legend"><span>Vissnar ${pct1(f.thetaWp)} %</span><span>Torrgräns ${pct1(f.thetaDry)} %</span><span>Full ${pct1(f.thetaFc)} %</span></div>
      ${s.hjarna ? '<p class="hint">Markfukten är simulerad. Limna-hjärnan använder den inte.</p>' : `<p class="card__line"><b>${daysOkText(f)}</b> utan regn eller bevattning.</p>`}
      ${adviceBox(f)}
      ${s.hjarna ? '' : numbersBehind(f, s)}
    </section>

    <section class="card card--span">
      <header class="card__head"><h2>Markfukt, tre veckor bakåt och sju dygn framåt</h2></header>
      ${fieldChart(f, s)}
    </section>

    <section class="card">
      <header class="card__head"><h2>Grödan</h2></header>
      ${facts([
        ['Gröda', esc(f.cropName)],
        ['Utvecklingsstadium', `${f.stage.name}, dag ${fmt0(f.stage.day)} av ${fmt0(f.stage.seasonDays)}`],
        [CROPS[f.cropId].perennial ? 'Räknas från' : 'Sådd', dateShort(f.sowDate)],
        ['Jordart', `${esc(f.soilText)}${f.soilOther ? `<br><span class="muted">Annan källa: ${esc(f.soilOther.text)}</span>` : ''}`],
        ['Areal', `${fmt1(f.areaHa)} ha`],
      ])}
    </section>

    <section class="card">
      <header class="card__head"><h2>Vad står på spel</h2></header>
      ${facts([
        ['Grödans värde nu', fmtKr(e.valueKr)],
        ['I riskzonen utan vatten på sju dygn', fmtKr(e.riskKr)],
        ['Kostnad per mm bevattning', fmtKr(e.costPerMmKr)],
      ])}
      <p class="hint">Uppskattning. Se Ekonomi för antagandena.</p>
    </section>
  </div>`;
}

// --- Bevattning ------------------------------------------------------------

const KIND_ORDER = { tonight: 0, short: 1, hold: 2, planned: 3, none: 4 };

const OUTLOOK_RANGES = { week: 7, month: 30 };

function outlookGrid(s, range = 'week') {
  const n = OUTLOOK_RANGES[range] ?? 7;
  const days = (s.fields[0]?.outlook ?? []).slice(0, n);
  const est = (d, i) => (d.estimated ? ` class="is-est${!days[i - 1]?.estimated ? ' is-est-first' : ''}"` : '');
  // Today first, then weekday and date. The month is shown on the first day and where a new month starts.
  const head = (d, i) => {
    const day = +d.date.slice(8, 10);
    const date = i === 0 || day === 1 ? dateShort(d.date) : day;
    return `<th scope="col"${est(d, i)}>${i === 0 ? 'i dag' : weekdayShort(d.date)}<span>${date}</span></th>`;
  };
  const hint = range === 'month'
    ? 'De första sju dygnen bygger på väderprognosen. Därefter är det en uppskattning utan regn och utan ny bevattning, så ju längre fram desto osäkrare.'
    : 'Alla sju dygnen bygger på väderprognosen.';
  return `<div class="weekwrap"><table class="week week--long week--${range}">
    <thead><tr><th scope="col">Dag</th>${days.map(head).join('')}</tr></thead>
    <tbody>
      <tr class="week__wx"><th scope="row">Regn, mm</th>${days.map((d, i) => {
        const w = s.weather.forecast[i];
        return `<td${est(d, i)}>${w && w.rain >= 0.5 ? fmt0(w.rain) : '–'}</td>`;
      }).join('')}</tr>
      ${s.fields.map((f) => `<tr><th scope="row">${esc(f.name)}</th>${f.outlook.slice(0, n).map((d, i) => {
        const label = `${weekdayShort(d.date)} ${dateShort(d.date)}: uppskattad markfukt ${pct1(d.theta)} %`;
        const text = d.mm ? fmt0(d.mm) : d.hold ? 'regn' : '';
        const cls = `cell cell--${d.status}${d.mm ? ' cell--dose' : ''}${d.mm && i === 0 ? ' cell--now' : ''}${d.hold ? ' cell--hold' : ''}`;
        return `<td${est(d, i)}><span class="${cls}" title="${esc(label)}">${text}</span></td>`;
      }).join('')}</tr>`).join('')}
    </tbody>
  </table></div>
  <ul class="legend">
    <li><span class="cell cell--ok"></span>Bra fukt</li>
    <li><span class="cell cell--warn"></span>På gränsen</li>
    <li><span class="cell cell--bad"></span>Torrt, vattna senast dagen innan</li>
  </ul>
  <p class="hint">Siffran är givan i mm natten efter den dagen. ${hint} Planen räknas om varje dag när nya mätvärden och prognoser kommer.</p>`;
}

function planCard(f, s) {
  const a = f.advice;
  const p = a.pass;
  const later = s.plan.nights
    .filter((n) => n.passes.some((x) => x.fieldId === f.id) && !(p && n.passes.includes(p)))
    .map((n) => `${fmt0(n.passes.find((x) => x.fieldId === f.id).mm)} mm ${relNight(s.today, n.night)}`);
  const numbers = p ? `<ul class="doseline">
      <li><b>${fmt0(p.mm)} mm</b><span>giva</span></li>
      <li><b>${fmtM3(p.volumeM3)} m³</b><span>ur dammen</span></li>
      <li><b>${fmtHours(p.hours)}</b><span>${a.kind === 'tonight' ? `${p.start}–${p.end}` : 'pumptid'}</span></li>
    </ul>` : '';
  const limited = p && p.limit
    ? `<p class="limit">${icon('warn')}${p.limit === 'water' ? 'Dammen' : 'Pumpen'} räcker inte till hela givan på ${fmt0(p.wantedMm)} mm.</p>`
    : '';
  return `<section class="card plancard plancard--${a.kind}">
    <header class="card__head"><h2>${esc(f.name)}</h2><span class="muted">${esc(f.cropName)} · ${fmt1(f.areaHa)} ha</span></header>
    <p class="plancard__title">${esc(a.title)}</p>
    ${numbers}${limited}
    ${later.length ? `<p class="hint">Därefter: ${later.join(', ')}.</p>` : ''}
    ${a.kind === 'tonight' ? `<button type="button" class="btn btn--done" data-action="done" data-key="${p.key}" data-field="${f.id}" data-mm="${p.mm}" data-m3="${p.volumeM3}">${icon('check')}Gjort</button>` : ''}
    ${numbersBehind(f, s, a.reason)}
  </section>`;
}

/** What the logged dose takes from the pond, or nothing until there is a field and a dose. */
export function logVolume(fields, draft) {
  const mm = parseNum(draft.mm);
  const areaHa = fields.filter((f) => draft.fields.includes(f.id)).reduce((a, f) => a + f.areaHa, 0);
  return mm > 0 && areaHa > 0 ? `Blir ungefär <b>${fmtM3(mm * areaHa * 10)} m³</b> ur dammen.` : '';
}

/** Logging irrigation by hand, whether or not the plan asked for it. Closed it is one big button. */
function logForm(s, draft) {
  if (!draft) {
    return `<button type="button" class="btn btn--primary btn--wide btn--log" data-action="log-open">${icon('plus')}Logga bevattning</button>`;
  }
  const fields = s.fields.map((f) => `<label class="check">
      <input type="checkbox" data-log="field" value="${esc(f.id)}"${draft.fields.includes(f.id) ? ' checked' : ''}>
      <span><b>${esc(f.name)}</b>${esc(f.cropName)} · ${fmt1(f.areaHa)} ha</span>
    </label>`).join('');
  return `<section class="card logform">
    <header class="card__head"><h2>${icon('plus')}Logga bevattning</h2></header>
    <form data-form="log" novalidate>
      <fieldset class="logform__fields">
        <legend class="fld__label">Vilka fält har du vattnat?</legend>
        ${fields}
      </fieldset>
      <div class="form">
        <label class="fld">
          <span class="fld__label">Datum</span>
          <span class="fld__in"><input type="date" data-log="date" value="${esc(draft.date)}" max="${s.today}" required></span>
        </label>
        <label class="fld">
          <span class="fld__label">Giva per fält</span>
          <span class="fld__in"><input type="text" inputmode="decimal" autocomplete="off" data-log="mm" value="${esc(draft.mm)}" placeholder="t.ex. 25"><em>mm</em></span>
        </label>
      </div>
      <p class="hint" data-log-volume>${logVolume(s.fields, draft)}</p>
      ${draft.error ? `<p class="limit" data-log-error>${icon('warn')}${esc(draft.error)}</p>` : ''}
      <div class="logform__actions">
        <button type="submit" class="btn btn--primary">${icon('check')}Spara</button>
        <button type="button" class="btn btn--ghost" data-action="log-cancel">Avbryt</button>
      </div>
    </form>
  </section>`;
}

export function plan(s, ui = {}) {
  const { plan: pl, pond: p, headline: h } = s;
  const tonight = pl.tonight;
  const sorted = s.fields.slice().sort((a, b) =>
    KIND_ORDER[a.advice.kind] - KIND_ORDER[b.advice.kind] || b.valuePerM3 - a.valuePerM3);

  const summary = `<section class="hero hero--${h.status} hero--compact">
    <div class="hero__icon">${icon(h.status)}</div>
    <div class="hero__body">
      <p class="eyebrow">Bevattningsplan, ${dateLong(s.today)}</p>
      <h1>${esc(h.title)}</h1>
      <p class="hero__text">${esc(h.text)}</p>
    </div>
    ${tonight.passes.length ? `<ul class="statuslist statuslist--hero">
      <li>${icon('clock')}<span>Starta pumpen omkring <b>22:00</b>. Den går till ungefär <b>${tonight.passes[tonight.passes.length - 1].end}</b>.</span></li>
      <li>${icon('pond')}<span>Dammen har <b>${fmtM3(pl.usableNowM3)} m³</b> användbart. Efter i natt <b>${fmtM3(pl.usableAfterTonightM3)} m³</b>.</span></li>
      ${tonight.windy
        ? `<li class="is-warn">${icon('wind')}<span>Hård vind väntas, <b>${fmt0(tonight.wind)} m/s</b>. Vattna när vinden mojnat, annars blåser vattnet bort.</span></li>`
        : `<li>${icon('wind')}<span>Svag vind i natt, ${fmt0(tonight.wind)} m/s. Natten är bäst: minst vind och avdunstning.</span></li>`}
    </ul>` : ''}
  </section>`;

  const shortage = pl.waterShort ? `<section class="card card--bad">
    <header class="card__head"><h2>${icon('bad')}Vattnet räcker inte till allt</h2></header>
    <p class="card__line">Veckans behov är <b>${fmtM3(pl.wantedM3)} m³</b>. Dammen har <b>${fmtM3(pl.usableNowM3)} m³</b> användbart. Vattnet går först dit det räddar mest värde per kubikmeter.</p>
    ${rankingList(pl.ranking)}
  </section>` : '';

  const done = pl.done.length ? `<details class="card behind behind--card"><summary>Bevattningshistorik</summary>
    <ul class="donelist">${pl.done.map((d) => `<li>
      <div><b>${esc(d.fieldName)}</b><span>${fmt0(d.mm)} mm · ${fmtM3(d.volumeM3)} m³ · ${d.source === 'manual'
        ? `loggat ${d.date === s.today ? 'i dag' : dateShort(d.date)}`
        : `avbockat ${clock(d.ts)}`}</span></div>
      <button type="button" class="btn btn--ghost" data-action="undo" data-id="${esc(d.id)}">${icon('undo')}Ångra</button>
    </li>`).join('')}</ul>
    <p class="hint">Bevattning från i dag dras från dammen och läggs till markfukten direkt. Tidigare dagar syns redan i mätvärdena och används för dammens vattenbalans.</p>
  </details>` : '';

  if (s.hjarna) return `<div class="stack">${s.hjarna.answer}${logForm(s, ui.log)}${s.hjarna.forms}${done}</div>`;

  return `<div class="stack">
    ${summary}
    ${shortage}
    <section class="card">
      <header class="card__head"><h2>Dygnsblick</h2>
        ${seg('outlookRange', ui.outlookRange ?? 'week', [['week', '7 dagar'], ['month', '1 månad']])}</header>
      ${outlookGrid(s, ui.outlookRange)}
    </section>
    ${logForm(s, ui.log)}
    <div class="pagehead pagehead--sub"><h2>Fält för fält</h2></div>
    <div class="grid grid--two">${sorted.map((f) => planCard(f, s)).join('')}</div>
    ${done}
    ${!pl.waterShort && pl.ranking.length > 1 ? `<details class="card behind behind--card"><summary>Om vattnet inte skulle räcka</summary>
      <p class="card__line">Då går vattnet först dit det räddar mest värde per kubikmeter:</p>${rankingList(pl.ranking)}</details>` : ''}
  </div>`;
}

const rankingList = (ranking) => `<ol class="ranking">${ranking.map((r) => `<li>
    <div><b>${esc(r.name)}</b><span>${esc(r.cropName)}</span></div>
    <div class="ranking__num"><b>${fmt1(r.valuePerM3)} kr per m³</b>
      <span>${r.grantedM3 >= r.wantedM3 - 1 ? `får ${fmtM3(r.grantedM3)} m³` : r.grantedM3 < 1 ? `får inget av ${fmtM3(r.wantedM3)} m³` : `får ${fmtM3(r.grantedM3)} av ${fmtM3(r.wantedM3)} m³`}</span></div>
  </li>`).join('')}</ol>`;

// --- Ekonomi ---------------------------------------------------------------

export function economy(s, ui) {
  const e = s.economy;
  const crop = e.prices.find((c) => c.cropId === ui.priceCrop) || e.prices[0];
  const points = crop ? crop.history.map((h) => ({ x: localMidnight(h.date), y: h.price })) : [];
  const priceChart = crop ? chartSlot('price', {
    height: 210,
    unit: `kr/${tonOf(crop.cropId)}`,
    digits: 0,
    label: `Pris för ${crop.cropName} det senaste året. Nu ${fmt0(crop.current)} kronor per ton.`,
    series: [{ name: crop.cropName, color: TEAL, points }],
    xTicks: timeTicks(points, 'year'),
    xLabel: (t) => `vecka med ${dateShort(isoOf(t))}`,
  }) : '';

  return `<div class="grid grid--two">
    <section class="card card--span">
      <header class="card__head"><h1>Ekonomi</h1><span class="tag">Uppskattning</span></header>
      <div class="kpis">
        <div><span>Grödornas värde nu</span><b>${fmtKr(e.totalValueKr)}</b></div>
        <div class="${e.totalRiskKr >= 500 ? 'kpi--risk' : ''}"><span>I riskzonen, sju dygn utan vatten</span><b>${fmtKr(e.totalRiskKr)}</b></div>
        ${s.hjarna ? '' : `<div><span>Planerad bevattning kostar</span><b>${fmtKr(e.totalCostKr)}</b></div>
        <div><span>Planen räddar</span><b>${fmtKr(e.totalSavedKr)}</b></div>`}
      </div>
      ${s.hjarna ? '' : e.totalCostKr > 0 && e.totalSavedKr > 0
        ? `<p class="card__line">Varje krona i pumpkostnad räddar ungefär <b>${fmt0(e.totalSavedKr / e.totalCostKr)} kr</b> i skörd den här veckan.</p>`
        : '<p class="card__line">Ingen bevattning är planerad den här veckan.</p>'}
    </section>

    ${e.perField.map((f) => `<section class="card">
      <header class="card__head"><h2>${esc(f.name)}</h2><span class="muted">${esc(f.cropName)}</span></header>
      <p class="big">${fmtKr(f.valueKr)}</p>
      <p class="hint">${fmt1(f.areaHa)} ha × ${fmt1(f.yieldTHa)} ${tonOf(f.cropId)}/ha × ${fmt0(f.priceKrT)} kr/${tonOf(f.cropId)}</p>
      ${facts([
        ['I riskzonen utan vatten', f.riskKr >= 50 ? `<b class="risk">${fmtKr(f.riskKr)}</b>` : 'Inget'],
        ...(s.hjarna ? [] : [['Planerad bevattning', f.plannedM3 > 0 ? `${fmt0(f.plannedMm)} mm, ${fmtKr(f.costKr)}` : 'Ingen'],
        ['Bevattningen räddar', f.plannedM3 > 0 ? fmtKr(f.savedKr) : '–'],
        ['Tillbaka per satsad krona', f.returnPerKr ? `${fmt0(f.returnPerKr)} kr` : '–']]),
        ['Kostnad per mm på fältet', fmtKr(f.costPerMmKr)],
      ])}
    </section>`).join('')}

    <section class="card card--span">
      <header class="card__head card__head--wrap"><h2>Prishistorik</h2>
        ${crop ? seg('priceCrop', crop.cropId, e.prices.map((c) => [c.cropId, c.cropName.split(' ')[0]])) : ''}</header>
      ${crop ? `<p class="card__line">${esc(crop.cropName)} nu: <b>${fmt0(crop.current)} kr/${tonOf(crop.cropId)}</b></p>${priceChart}` : '<p class="muted">Inga grödor inlagda.</p>'}
    </section>

    <section class="card card--span">
      <header class="card__head"><h2>Så har vi räknat</h2></header>
      <ul class="assume">
        <li><b>Värde</b> = areal × förväntad skörd × dagens pris. Priserna är exempel tills en priskälla är vald.</li>
        <li><b>I riskzonen</b> är den skörd som väntas gå förlorad om fältet inte får vatten på sju dygn. Vattenbristen under veckan sätts i förhållande till grödans behov under hela säsongen (FAO 33).</li>
        <li><b>Kostnad</b> är pumpens el: ${fmt0(s.config.pump.powerKw)} kW × drifttid × ${fmt2(s.config.prices.elKrKwh)} kr/kWh${s.config.prices.waterFeeKrM3 > 0 ? `, plus ${fmt2(s.config.prices.waterFeeKrM3)} kr per m³ i vattenavgift` : ''}. Arbete och slitage ingår inte.</li>
        <li>Skörd, pris och grödornas känslighet för torka är startvärden. De ska stämmas av mot gårdens egna siffror.</li>
      </ul>
    </section>
  </div>`;
}

// --- Larm ------------------------------------------------------------------

export function alarms(s) {
  const th = s.config.thresholds;
  const p = s.config.pond;
  return `<div class="pagehead"><h1>Larm</h1>${s.alarms.length ? pill(s.alarms.some((a) => a.severity === 'bad') ? 'bad' : 'warn', s.alarms.length === 1 ? '1 aktivt' : `${s.alarms.length} aktiva`) : pill('ok', 'Inga larm')}</div>
  <div class="grid grid--two">
    <section class="card">
      <header class="card__head"><h2>Aktiva larm</h2></header>
      ${s.alarms.length ? `<ul class="alarms">${s.alarms.map(alarmRow).join('')}</ul>` : '<p class="card__line">Allt ser bra ut just nu.</p>'}
    </section>
    <section class="card">
      <header class="card__head"><h2>Gränser för larm</h2></header>
      ${facts([
        ['Lågt syre', `under ${fmt1(th.doLow)} mg/L`],
        ['Mycket lågt syre', `under ${fmt1(th.doCritical)} mg/L`],
        ['Låg vattennivå', `under ${fmt2(p.hMin + th.levelMarginM)} m`],
        ['Dammen räcker kort tid', `under ${fmt0(th.pondDaysCritical)} dygn`],
        ['Torrt fält', 'under grödans torrgräns'],
        ['Bojen tyst', `ingen mätning på ${fmt0(th.silentMin)} min`],
        ['Lågt batteri', `under ${fmt0(th.battLow)} %`],
      ])}
      <a class="btn btn--ghost" href="#/konto">Ändra gränserna ${icon('chevron')}</a>
      <p class="hint">Pushnotiser till mobilen kommer i en senare version. Tills dess visas larmen här och på översikten.</p>
    </section>
  </div>`;
}

// --- Mitt konto ------------------------------------------------------------

const num = (label, path, value, unit, hint = '') => `<label class="fld">
  <span class="fld__label">${label}</span>
  <span class="fld__in"><input type="text" inputmode="decimal" autocomplete="off" data-number data-path="${path}" value="${esc(numText(value))}"><em>${unit}</em></span>
  ${hint ? `<span class="fld__hint">${hint}</span>` : ''}
</label>`;

const text = (label, path, value, type = 'text') => `<label class="fld">
  <span class="fld__label">${label}</span>
  <span class="fld__in"><input type="${type}" data-path="${path}" value="${esc(value)}"></span>
</label>`;

const select = (label, path, value, options) => `<label class="fld">
  <span class="fld__label">${label}</span>
  <span class="fld__in"><select data-path="${path}">${options
    .map(([v, name]) => `<option value="${v}"${v === value ? ' selected' : ''}>${esc(name)}</option>`).join('')}</select></span>
</label>`;

/** The crop list, in groups. `attr` says what the choice is saved as. */
export const cropSelect = (attr, value) => `<label class="fld">
  <span class="fld__label">Gröda</span>
  <span class="fld__in"><select ${attr}>${value ? '' : '<option value="" disabled selected>Välj gröda</option>'}${CROP_GROUPS.map((g) => `<optgroup label="${g.name}">${g.crops
    .map((id) => `<option value="${id}"${id === value ? ' selected' : ''}>${esc(cropChoice(id))}</option>`).join('')}</optgroup>`).join('')}</select></span>
  ${CROPS[value]?.note ? `<span class="fld__hint">${CROPS[value].note}</span>` : ''}
</label>`;

function apiPill(api) {
  if (api.status === 'online') return pill('ok', 'Ansluten');
  if (api.status === 'off') return '<span class="tag">Av</span>';
  if (api.status === 'unknown') return '<span class="tag">Ansluter…</span>';
  return pill('warn', 'Ingen kontakt');
}

const TERMS_BOX = `<label class="check"><input type="checkbox" name="terms" required><span>Jag godkänner <a class="ul" href="../villkor.html" target="_blank" rel="noopener">användarvillkoren</a> och har läst <a class="ul" href="../integritet.html#konto" target="_blank" rel="noopener">hur Limna hanterar mina uppgifter</a>.</span></label>`;

/** What the last try with one of the account's forms led to. */
const formNote = (login, form) => (login.note?.form === form && login.note.text
  ? `<p class="card__line" role="${login.note.ok ? 'status' : 'alert'}"><b>${esc(login.note.text)}</b></p>` : '');

const password = (label, name, autocomplete, isNew = false) => `<label class="fld"><span class="fld__label">${label}</span>
  <span class="fld__in"><input type="password" name="${name}" autocomplete="${autocomplete}"${isNew ? ' minlength="10"' : ''} required></span>
  ${name === 'password1' ? '<span class="fld__hint">Minst 10 tecken.</span>' : ''}</label>`;

/** The person's own rights over the account, on the page itself instead of by e-mail. */
function accountTools(login) {
  const off = login.busy ? ' disabled' : '';
  return `${fold('Byt lösenord', `<form class="form" data-form="password">
      ${password('Nuvarande lösenord', 'password', 'current-password')}
      ${password('Nytt lösenord', 'password1', 'new-password', true)}
      ${password('Nytt lösenord igen', 'password2', 'new-password', true)}
      ${formNote(login, 'password')}
      <button type="submit" class="btn btn--ghost"${off}>Byt lösenord</button>
    </form>`)}
    ${fold('Dina uppgifter', `
      <p class="card__line">Ladda ner allt vi har sparat om dig och gården, som en fil: konto, fält, inställningar, bevattningslogg och bojens mätvärden från det senaste året.</p>
      ${formNote(login, 'export')}
      <button type="button" class="btn btn--ghost" data-action="export-account"${off}>Ladda ner mina uppgifter</button>
      <p class="hint"><a class="ul" href="../villkor.html" target="_blank" rel="noopener">Användarvillkor</a> · <a class="ul" href="../integritet.html" target="_blank" rel="noopener">Integritetspolicy</a></p>`)}
    ${fold('Radera kontot', `<form class="form" data-form="delete">
      <p class="card__line">Kontot, gården, fälten och bevattningsloggen tas bort direkt och går inte att få tillbaka. Säkerhetskopiorna är borta inom 14 dagar. Använder någon annan samma gård blir gården kvar för dem.</p>
      ${password('Skriv ditt lösenord för att radera', 'password', 'current-password')}
      ${formNote(login, 'delete')}
      <button type="submit" class="btn btn--ghost btn--danger"${off}>${icon('trash')}Radera kontot för alltid</button>
    </form>`)}`;
}

/** Shown instead of the app until a logged-in account has accepted the terms that apply now. */
export function termsPage(login) {
  return `<div class="pagehead"><h1>Användarvillkor</h1></div>
  <div class="stack"><section class="card">
    <p class="card__line">Vi har nya användarvillkor. Läs och godkänn dem för att fortsätta använda ditt konto.</p>
    <form class="form" data-form="terms">
      ${TERMS_BOX}
      ${formNote(login, 'terms')}
      <button type="submit" class="btn btn--primary"${login.busy ? ' disabled' : ''}>Godkänn och fortsätt</button>
    </form>
    <button type="button" class="linkbtn" data-action="logout">Logga ut i stället</button>
  </section>
  ${accountTools(login)}</div>`;
}

/** The page the link for a forgotten password opens. */
export function resetPage(login) {
  const done = login.note?.form === 'reset' && login.note.ok;
  return `<div class="pagehead"><h1>Nytt lösenord</h1></div>
  <div class="stack"><section class="card">
    ${done ? `${formNote(login, 'reset')}<a class="btn btn--primary" href="#/konto">Logga in${icon('chevron')}</a>`
      : `<form class="form" data-form="reset">
      ${password('Nytt lösenord', 'password1', 'new-password', true)}
      ${password('Nytt lösenord igen', 'password2', 'new-password', true)}
      ${formNote(login, 'reset')}
      <button type="submit" class="btn btn--primary"${login.busy ? ' disabled' : ''}>Spara lösenordet</button>
    </form>`}
  </section></div>`;
}

function accountCard(api, login) {
  const acc = api.account;
  if (acc) {
    return `<section class="card" id="konto">
      <header class="card__head"><h2>Konto</h2>${pill('ok', 'Inloggad')}</header>
      ${login.joined ? '<p class="card__line"><b>Välkommen!</b> Kontot är skapat. Lägg in din gård nedan, så räknar appen på dina egna fält.</p>' : ''}
      <p class="card__line">Inloggad som <b>${esc(acc.email)}</b>. Gården sparas på servern, så du ser samma sak på alla dina enheter.
        ${acc.buoys.length ? `Boj: <b>${acc.buoys.map(esc).join(', ')}</b>.` : 'Ingen boj är kopplad till kontot än. Vi kopplar den när den är på plats.'}</p>
      <button type="button" class="btn btn--ghost" data-action="logout">Logga ut</button>
    </section>
    ${accountTools(login)}`;
  }
  if (login.pending) {
    return `<section class="card" id="konto">
      <header class="card__head"><h2>Kolla din mejl</h2>${pill('warn', 'Inte bekräftat')}</header>
      <p class="card__line">Vi har skickat en länk till <b>${esc(login.pending)}</b>. Klicka på den för att bekräfta kontot, så loggas du in. Länken gäller i två dygn.</p>
      <p class="hint">Inget mejl? Titta i skräpposten, eller skicka ett nytt.</p>
      ${login.resent ? '<p class="card__line" role="status"><b>Nytt mejl skickat.</b></p>' : ''}
      ${login.message ? `<p class="card__line" role="alert"><b>${esc(login.message)}</b></p>` : ''}
      <div class="ob-row">
        <button type="button" class="btn btn--ghost" data-action="resend-verify">Skicka nytt mejl</button>
        <button type="button" class="btn btn--ghost" data-action="account-mode" data-value="register">Fel adress? Börja om</button>
      </div>
      <button type="button" class="linkbtn" data-action="account-mode" data-value="login">Redan bekräftat? Logga in</button>
    </section>`;
  }
  if (login.mode === 'forgot') {
    const sent = login.note?.form === 'forgot' && login.note.ok;
    return `<section class="card" id="konto">
      <header class="card__head"><h2>Glömt lösenordet?</h2></header>
      ${sent ? formNote(login, 'forgot') : `<p class="card__line">Skriv din e-post, så skickar vi en länk där du väljer ett nytt.</p>
      <form class="form" data-form="forgot">
        <label class="fld"><span class="fld__label">E-post</span>
          <span class="fld__in"><input type="email" name="email" autocomplete="username" inputmode="email" value="${esc(login.email || '')}" required></span></label>
        ${formNote(login, 'forgot')}
        <button type="submit" class="btn btn--primary"${login.busy ? ' disabled' : ''}>Skicka länk</button>
      </form>`}
      <button type="button" class="linkbtn" data-action="account-mode" data-value="login">Tillbaka till inloggningen</button>
    </section>`;
  }
  const isNew = login.mode === 'register';
  return `${login.note?.form === 'delete' && login.note.ok ? `<section class="card">${formNote(login, 'delete')}</section>` : ''}<section class="card" id="konto">
    <div class="seg acct__seg" role="group" aria-label="Logga in eller skapa konto">
      <button type="button" class="seg__btn" data-action="account-mode" data-value="login" aria-pressed="${!isNew}">Logga in</button>
      <button type="button" class="seg__btn" data-action="account-mode" data-value="register" aria-pressed="${isNew}">Skapa konto</button>
    </div>
    <p class="card__line">${isNew
      ? 'Ett konto är gratis. Din gård sparas då på servern och följer med till alla dina enheter. Du får ett mejl med en länk som bekräftar adressen. Bojen kopplar vi till kontot när den är på plats.'
      : 'Med ett konto ser du din gård och bojens riktiga mätvärden. Utan inloggning visar appen en demo med simulerade värden.'}</p>
    <form class="form" data-form="${isNew ? 'register' : 'login'}">
      <label class="fld"><span class="fld__label">E-post</span>
        <span class="fld__in"><input type="email" name="email" autocomplete="${isNew ? 'email' : 'username'}" inputmode="email" value="${esc(login.email || '')}" required></span></label>
      <label class="fld"><span class="fld__label">Lösenord</span>
        <span class="fld__in"><input type="password" name="password" autocomplete="${isNew ? 'new-password' : 'current-password'}"${isNew ? ' minlength="10"' : ''} required></span>
        ${isNew ? '<span class="fld__hint">Minst 10 tecken.</span>' : ''}</label>
      ${isNew ? `<label class="fld"><span class="fld__label">Lösenordet igen</span>
        <span class="fld__in"><input type="password" name="password2" autocomplete="new-password" minlength="10" required></span></label>
      ${TERMS_BOX}` : ''}
      ${login.message ? `<p class="card__line" role="alert"><b>${esc(login.message)}</b></p>` : ''}
      ${login.needsVerify ? (login.resent
        ? '<p class="card__line" role="status"><b>Nytt mejl skickat.</b> Klicka på länken i det.</p>'
        : '<button type="button" class="btn btn--ghost" data-action="resend-verify">Skicka nytt mejl</button>') : ''}
      <button type="submit" class="btn btn--primary"${login.busy ? ' disabled' : ''}>${login.busy
        ? (isNew ? 'Skapar kontot…' : 'Loggar in…')
        : (isNew ? 'Skapa konto' : 'Logga in')}</button>
    </form>
    ${isNew ? '' : '<button type="button" class="linkbtn" data-action="account-mode" data-value="forgot">Glömt lösenordet?</button>'}
  </section>`;
}

/** The page the link in the e-mail opens. */
export function verifyPage(v) {
  return `<div class="pagehead"><h1>Bekräfta e-post</h1></div>
  <div class="stack"><section class="card">
    ${v.message
      ? `<p class="card__line" role="alert"><b>${esc(v.message)}</b></p>
        <a class="btn btn--primary" href="#/konto">Till Mitt konto${icon('chevron')}</a>`
      : '<p class="card__line" role="status">Bekräftar kontot och loggar in…</p>'}
  </section></div>`;
}

/** A section folded shut until opened: the settings that are not needed every day. */
const fold = (title, body, extra = '') => `<details class="card fold">
    <summary class="fold__head"><h2>${title}</h2>${extra}${icon('chevron', 'fold__chev')}</summary>
    ${body}
  </details>`;

export function settings(s, demo, api = { status: 'off', url: '' }, login = { busy: false, message: '' }) {
  const c = s.config;
  const soilOptions = Object.entries(SOILS).map(([id, soil]) => [id, soil.name]);

  const demoBody = `
      <p class="card__line">${s.pond.live ? 'Utom bojens värden, märkta Från bojen, är all data i appen simulerad' : 'All data i appen är simulerad'} och spelas upp på ${dateLong(s.today)}. Välj ett läge att visa:</p>
      <div class="scenarios">${Object.entries(SCENARIOS).map(([id, scn]) => `<button type="button" class="scenario" data-action="scenario" data-value="${id}" aria-pressed="${id === demo.scenario}">
        <b>${scn.name}</b><span>${scn.desc}</span>
      </button>`).join('')}</div>
      <label class="check"><input type="checkbox" data-demo="silent"${demo.silent ? ' checked' : ''}><span><b>Bojen är tyst</b> Ingen mätning på tre timmar. Appen visar senast kända värden.</span></label>
      <label class="check"><input type="checkbox" data-demo="lowBattery"${demo.lowBattery ? ' checked' : ''}><span><b>Lågt batteri i bojen</b></span></label>
      <button type="button" class="btn btn--ghost" data-action="reset">${icon('undo')}Återställ demon</button>`;

  const serverBody = `
      <p class="card__line">${api.status === 'online'
        ? api.error
          ? `${esc(api.error)} Bojens mätvärden visas, men bevattningsloggen sparas bara i den här webbläsaren.`
          : api.hasKey
            ? 'Appen hämtar bojens mätvärden från servern och sparar bevattningsloggen där, så att alla mobiler på gården ser samma sak.'
            : api.buoyLocked
              ? 'Servern svarar. Logga in för att se bojens mätvärden och spara gården där.'
              : 'Appen hämtar bojens mätvärden från servern. Utan inloggning sparas bevattningsloggen bara i den här webbläsaren.'
        : api.status === 'off'
          ? 'Ingen server är vald. Appen visar simulerade mätvärden och sparar bara i den här webbläsaren.'
          : `${esc(api.error || 'Ingen kontakt med servern än.')} Appen fortsätter med simulerade mätvärden och sparar i webbläsaren tills servern svarar.`}</p>
      <div class="form"><label class="fld"><span class="fld__label">Serverns adress</span>
        <span class="fld__in"><input type="url" inputmode="url" data-api-url value="${esc(api.url)}" placeholder="http://localhost:8000"></span>
        <span class="fld__hint">Lämna tomt för att bara använda demon.</span></label>
        <label class="fld"><span class="fld__label">Utvecklarnyckel</span>
        <span class="fld__in"><input type="password" autocomplete="off" data-api-key placeholder="${api.hasKey && !api.account ? 'Sparad i den här webbläsaren' : ''}"></span>
        <span class="fld__hint">Bara för oss som bygger LIMNA. Vanliga användare loggar in ovan.</span></label></div>`;

  return `<div class="pagehead"><h1>Mitt konto</h1></div>
  <div class="stack">
    ${accountCard(api, login)}

    <section class="card">
      <header class="card__head"><h2>Gård</h2></header>
      <div class="form">${text('Gårdens namn', 'farm.name', c.farm.name)}</div>
      <a class="btn btn--primary ob-start" href="#/ny-gard">${icon('map')}Lägg in din gård steg för steg${icon('chevron')}</a>
      <p class="hint">Hitta gården på satellitkartan, välj fälten ur Jordbruksverkets åkerblock och ange gröda, jord och damm.</p>
    </section>

    <h2 class="stack__title">Inställningar</h2>
    ${fold('Damm', `
      <div class="form">
        ${num('Bottenarea', 'pond.a0', c.pond.a0, 'm²')}
        ${num('Area vid full nivå', 'pond.aMax', c.pond.aMax, 'm²')}
        ${num('Djup vid full nivå', 'pond.depth', c.pond.depth, 'm')}
        ${num('Lägsta nivå pumpen når', 'pond.hMin', c.pond.hMin, 'm')}
      </div>
      <p class="hint">Full damm rymmer ${fmtM3(s.pond.fullVolume)} m³, varav ${fmtM3(s.pond.capacity)} m³ går att pumpa.</p>`)}

    ${fold('Fält', `
      ${c.fields.map((f, i) => `<details class="fieldform"${c.fields.length === 1 ? ' open' : ''}>
        <summary><b>${esc(f.name)}</b><span>${esc(CROPS[f.crop].name)} · ${fmt1(f.areaHa)} ha</span></summary>
        <div class="form">
          ${text('Namn', `fields.${i}.name`, f.name)}
          ${num('Areal', `fields.${i}.areaHa`, f.areaHa, 'ha')}
          ${cropSelect(`data-path="fields.${i}.crop"`, f.crop)}
          ${text(CROPS[f.crop].perennial ? 'Räknas från' : 'Sådatum', `fields.${i}.sowDate`, f.sowDate, 'date')}
          ${select('Jordart', `fields.${i}.soil`, f.soil.class, soilOptions)}
          <p class="hint">${esc(soilText(f.soil))}.${f.soil.source === 'default' ? ' Välj rätt jordart när du vet.' : ''}</p>
          ${num('Förväntad skörd', `fields.${i}.yieldTHa`, f.yieldTHa, `${tonOf(f.crop)}/ha`, CROPS[f.crop].dryMatter ? 'Torrsubstans (ts), hela säsongen.' : '')}
          ${text('Markfuktgivare', `fields.${i}.sensorId`, f.sensorId || '')}
        </div>
        <button type="button" class="btn btn--ghost btn--danger" data-action="remove-field" data-index="${i}">${icon('trash')}Ta bort fältet</button>
      </details>`).join('')}
      <button type="button" class="btn btn--ghost" data-action="add-field">${icon('plus')}Lägg till fält</button>`, `<span class="fold__sum">${c.fields.length} st</span>`)}

    ${fold('Pump och priser', `
      <div class="form">
        ${num('Pumpens flöde', 'pump.flowM3h', c.pump.flowM3h, 'm³/h')}
        ${num('Pumpens effekt', 'pump.powerKw', c.pump.powerKw, 'kW')}
        ${num('Längsta körning per natt', 'pump.maxHoursPerNight', c.pump.maxHoursPerNight, 'h')}
        ${num('Största giva per tillfälle', 'pump.maxDoseMm', c.pump.maxDoseMm, 'mm')}
        ${num('Elpris', 'prices.elKrKwh', c.prices.elKrKwh, 'kr/kWh')}
        ${num('Vattenavgift', 'prices.waterFeeKrM3', c.prices.waterFeeKrM3, 'kr/m³')}
      </div>`)}

    ${fold('Larmgränser', `
      <div class="form">
        ${num('Lågt syre under', 'thresholds.doLow', c.thresholds.doLow, 'mg/L')}
        ${num('Mycket lågt syre under', 'thresholds.doCritical', c.thresholds.doCritical, 'mg/L')}
        ${num('Marginal över lägsta pumpnivå', 'thresholds.levelMarginM', c.thresholds.levelMarginM, 'm')}
        ${num('Varna när dammen räcker kortare än', 'thresholds.pondDaysWarn', c.thresholds.pondDaysWarn, 'dygn')}
        ${num('Larma när dammen räcker kortare än', 'thresholds.pondDaysCritical', c.thresholds.pondDaysCritical, 'dygn')}
        ${num('Lågt batteri under', 'thresholds.battLow', c.thresholds.battLow, '%')}
        ${num('Bojen räknas som tyst efter', 'thresholds.silentMin', c.thresholds.silentMin, 'min')}
      </div>
      <p class="hint">Gränserna ställs in per gård. Ändringar sparas direkt.</p>`)}

    <h2 class="stack__title">Test: Limna-hjärnan</h2>
    <section class="card">
      <label class="check"><input type="checkbox" data-demo="hjarna"${demo.hjarna ? ' checked' : ''}><span><b>Visa råd från Limna-hjärnan</b> Hjärnan är Limnas egen modell, som har övat på vattning i en simulator och räknar på ditt regn och din damm. Den är inte provad på någon riktig gård. Rådet visas i stället för appens eget.</span></label>
      ${s.hjarna ? s.hjarna.settings : ''}
    </section>

    <h2 class="stack__title">Övrigt</h2>
    ${fold('Demoläge', demoBody, '<span class="tag">Simulerad data</span>')}
    ${fold('Server, för utvecklare', serverBody, apiPill(api))}
  </div>`;
}

// --- Väder -----------------------------------------------------------------

const signed = (x) => `${x < -0.05 ? '−' : ''}${fmt0(Math.abs(x))}`; // proper minus sign, no "-0"
const temp = (x) => `${signed(x)}°`;
const tempC = (x) => `${signed(x)} °C`;
const capitalize = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const mmText = (x) => (x >= 0.95 ? `${fmt0(x)} mm` : x >= 0.1 ? `${fmt1(x)} mm` : '–');

/** "i dag", "i morgon", "på torsdag" for a date counted from today. */
function dayWord(iso, today) {
  const diff = Math.round((localMidnight(iso) - localMidnight(today)) / DAY_MS);
  if (diff === 0) return 'i dag';
  if (diff === 1) return 'i morgon';
  return `på ${weekday(iso)}`;
}

/**
 * What the forecast means for watering, in the same rules the advice uses.
 * days = [{ date, tMin, tMax, rain, wind, et0 }], today first.
 */
function weatherNotes(days, today, hjarna) {
  const notes = [];
  const soon = days.slice(0, 3);
  const hold = soon.find((d) => d.rain > RAIN_HOLD_MM);
  const wet = days.slice(0, 5).find((d) => d.rain > EFFECTIVE_RAIN_MIN_MM);
  if (hold) {
    notes.push({ icon: 'rain', title: `${fmt0(hold.rain)} mm regn ${dayWord(hold.date, today)}`,
      text: hjarna ? 'Limna-hjärnan räknar inte med prognosen.' : `Mer än ${fmt0(RAIN_HOLD_MM)} mm. Vänta med att vattna och se vad som kommer.` });
  } else if (wet) {
    notes.push({ icon: 'rain', title: `Regn ${dayWord(wet.date, today)}, ${fmt0(wet.rain)} mm`,
      text: hjarna ? 'Det når rötterna. Limna-hjärnan räknar inte med prognosen.' : 'Det når rötterna och räknas med i råden.' });
  } else {
    notes.push({ icon: 'sun', title: 'Inget regn att räkna med de närmaste fem dygnen',
      text: `Regn under ${fmt0(EFFECTIVE_RAIN_MIN_MM)} mm på ett dygn når inte ner till rötterna.` });
  }
  const windy = days.slice(0, 5).find((d) => d.wind > HARD_WIND_MS);
  if (windy) {
    notes.push({ icon: 'wind', status: 'warn', title: `Hård vind ${dayWord(windy.date, today)}, ${fmt0(windy.wind)} m/s`,
      text: 'Vattna inte då. Vinden blåser bort vattnet och sprider det ojämnt.' });
  }
  const frost = days.slice(0, 7).find((d) => d.tMin <= 0);
  if (frost) {
    notes.push({ icon: 'snow', status: 'warn', title: `Frost ${dayWord(frost.date, today)}, ${tempC(frost.tMin)}`,
      text: 'Risk för frostskador på känsliga grödor.' });
  }
  const et0 = days.slice(0, 5).reduce((a, d) => a + d.et0, 0) / Math.min(5, days.length || 1);
  notes.push({ icon: 'field', title: `Jorden torkar ut ca ${fmt1(et0)} mm per dygn`,
    text: 'Avdunstningen (ET₀) de närmaste fem dygnen. Grödan drar mer eller mindre än så beroende på stadium.' });
  return notes;
}

const noteList = (notes) => `<ul class="wxnotes">${notes.map((n) => `<li class="${n.status ? `is-${n.status}` : ''}">
  ${icon(n.icon)}<div><b>${esc(n.title)}</b><span>${esc(n.text)}</span></div></li>`).join('')}</ul>`;

function dayList(days, today, { probability }) {
  return `<ol class="wxdays">${days.map((d) => `<li class="${d.rain >= 1 ? 'is-wet' : ''}">
    <span class="wxdays__day"><b>${d.date === today ? 'I dag' : capitalize(weekdayShort(d.date))}</b><span>${dateShort(d.date)}</span></span>
    <span class="wxdays__sym" title="${esc(symbolText(d.symbol) || '')}">${icon(d.symbol ? symbolIcon(d.symbol) : rainIcon(d.rain))}</span>
    <span class="wxdays__temp"><b>${temp(d.tMax)}</b><span>${temp(d.tMin)}</span></span>
    <span class="wxdays__rain"><b>${mmText(d.rain)}</b>${probability && d.rainProb >= 10 ? `<span>${fmt0(d.rainProb)} %</span>` : ''}</span>
    <span class="wxdays__wind">${icon('wind')}<b>${fmt0(d.wind)}</b><span>m/s</span></span>
  </li>`).join('')}</ol>`;
}

const rainIcon = (mm) => (mm >= 3 ? 'rain' : mm >= 0.5 ? 'cloudsun' : 'sun');

function hourStrip(points, now) {
  const from = points.findIndex((p) => p.t >= now - 30 * 60000);
  const next = points.slice(Math.max(0, from), Math.max(0, from) + 24).filter((p, i, all) => i === 0 || p.t - all[i - 1].t <= 3600000);
  return `<div class="wxhours" role="list">${next.map((p, i) => {
    const { hour } = localParts(p.t);
    return `<div class="wxhours__h${p.rain >= 0.1 ? ' is-wet' : ''}" role="listitem">
      <span class="wxhours__time">${i === 0 ? 'Nu' : String(hour).padStart(2, '0')}</span>
      ${icon(symbolIcon(p.symbol))}
      <b>${temp(p.temp)}</b>
      <span class="wxhours__rain">${p.rain >= 0.1 ? fmt1(p.rain) : '–'}</span>
      <span class="wxhours__wind">${fmt0(p.wind)}</span>
    </div>`;
  }).join('')}</div>
  <p class="hint">Översta raden är klockslaget, sedan temperatur, regn i mm och vind i m/s.</p>`;
}

export function weather(s, ui, wx, now, days, place = null) {
  const source = seg('wxSource', ui.wxSource, [['smhi', 'Prognos från SMHI'], ['demo', 'Demons väder']]);
  const loc = s.farm.location;
  const coords = loc ? `${fmt2(loc.lat)}° N ${fmt2(loc.lon)}° Ö` : '';
  const where = place ? `nära ${esc(place.name)}${place.municipality ? `, ${esc(place.municipality)}` : ''}` : coords;
  const head = `<div class="pagehead"><h1>Väder</h1></div>
    <p class="wxplace"${place && coords ? ` title="${coords}"` : ''}>${icon('map')}<span>${esc(s.farm.name)}${where ? ` · ${where}` : ''}</span></p>
    ${source}`;

  if (ui.wxSource === 'demo') {
    const days = s.weather.forecast;
    return `${head}<div class="stack wxstack">
      <p class="wxnote">${icon('clock')}<span>Simulerat sommarväder för de kommande ${days.length} dygnen, så att demon fungerar även på vintern. Det är det här vädret som råden i demon bygger på.</span></p>
      <section class="card"><header class="card__head"><h2>För bevattningen</h2></header>${noteList(weatherNotes(days, s.today, s.hjarna))}</section>
      <section class="card"><header class="card__head"><h2>Sju dygn</h2></header>${dayList(days, s.today, { probability: false })}</section>
    </div>`;
  }

  if (wx.status === 'noplace') {
    return `${head}<div class="stack wxstack">
      <p class="wxnote is-warn">${icon('map')}<span><b>Gården har ingen plats än.</b> Prognosen hämtas för platsen där gården ligger.</span></p>
      <a class="btn btn--primary" href="#/ny-gard">${icon('map')}Lägg in din gård</a>
    </div>`;
  }

  if (wx.status === 'outside') {
    return `${head}<div class="stack wxstack">
      <p class="wxnote is-warn">${icon('nosignal')}<span><b>${esc(wx.error)}</b> Visa demons väder så länge, eller flytta gårdens plats i guiden.</span></p>
      <a class="btn btn--ghost" href="#/ny-gard">${icon('map')}Ändra gårdens plats</a>
    </div>`;
  }

  if (!wx.forecast) {
    const body = wx.status === 'loading'
      ? `<p class="wxnote">${icon('clock')}<span>Hämtar prognosen från SMHI …</span></p>`
      : `<p class="wxnote is-warn">${icon('nosignal')}<span><b>${esc(wx.error || 'Prognosen gick inte att hämta.')}</b> Det finns ingen sparad prognos att visa ännu.</span></p>
         <button type="button" class="btn btn--ghost" data-action="weather-retry">${icon('undo')}Försök igen</button>`;
    return `${head}<div class="stack wxstack">${body}</div>`;
  }

  const f = wx.forecast;
  const today = localParts(now).date;
  const nowPoint = f.points.find((p) => p.t >= now - 30 * 60000) || f.points[f.points.length - 1];
  const rain24 = f.points.filter((p) => p.t > now && p.t <= now + DAY_MS).reduce((a, p) => a + p.rain, 0);
  const ageMin = (now - wx.fetchedAt) / 60000;

  const status = wx.status === 'stale'
    ? `<p class="wxnote is-warn">${icon('nosignal')}<span><b>${esc(wx.error)}</b> Visar prognosen som hämtades ${dateShort(localParts(wx.fetchedAt).date)} kl ${clock(wx.fetchedAt)}.</span>
        <button type="button" class="linkbtn" data-action="weather-retry">Försök igen</button></p>`
    : `<p class="wxnote">${icon('clock')}<span>SMHI:s prognos från kl ${clock(f.issued)}. Hämtad ${ago(ageMin)}.</span></p>`;

  const nowCard = `<section class="card wxnow">
    <span class="wxnow__icon">${icon(symbolIcon(nowPoint.symbol))}</span>
    <div class="wxnow__main">
      <p class="eyebrow">Nu</p>
      <p class="big">${tempC(nowPoint.temp)}</p>
      <p class="wxnow__sym">${esc(symbolText(nowPoint.symbol))}</p>
    </div>
    <dl class="wxnow__facts">
      <div><dt>Vind</dt><dd>${fmt0(nowPoint.wind)} m/s${nowPoint.gust ? ` <span>(byar ${fmt0(nowPoint.gust)})</span>` : ''}</dd></div>
      <div><dt>Regn kommande dygn</dt><dd>${mmText(rain24)}</dd></div>
    </dl>
  </section>`;

  return `${head}<div class="stack wxstack">
    ${status}
    ${nowCard}
    <section class="card"><header class="card__head"><h2>För bevattningen</h2></header>${noteList(weatherNotes(days, today, s.hjarna))}</section>
    <section class="card"><header class="card__head"><h2>Kommande dygnet</h2></header>${hourStrip(f.points, now)}</section>
    <section class="card"><header class="card__head"><h2>${days.length} dygn</h2></header>${dayList(days, today, { probability: true })}
      <p class="hint">Procenten är risken för regn. Mängden är ett medelvärde, så det kan bli mer eller mindre.</p></section>
    <p class="wxsource">Källa: SMHI, öppna data (CC BY 4.0). Ortnamn: <a class="ul" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMaps bidragsgivare</a>. Dygnssummor och avdunstning är beräknade av LIMNA.
      Råden i demon bygger fortfarande på simulerat sommarväder, se <button type="button" class="linkbtn" data-action="ui" data-key="wxSource" data-value="demo">Demons väder</button>.</p>
  </div>`;
}
