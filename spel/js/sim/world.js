// The world as the scene draws it: a snapshot of the clock, where everything stands
// and what it is doing. Called every frame, so it only reads.
import { DAYS, FIELD_IDS, NIGHT, WINDY } from '../data/balance.js';
import { FYND } from '../data/texts.js';
import { FIELDS, HOME, SPOTS, fieldById, route } from '../data/map.js';
import { dryAt, holdOf, inWindow, isRipe, pathBetween, ripeAt, rulesFor, schedule, streamOpen } from './core.js';
import { hash } from './rng.js';
import { truth, weekStart } from './game.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const EMPTY = { crop: null, stage: 0, ripe: false, blooming: false, dry: 0, moisture: 0.5, water: null, drip: false, cut: 0 };
const PARK = [[SPOTS.kanon1, SPOTS.traktor1], [SPOTS.kanon2, SPOTS.traktor2]];
const RAPS = [3, 4, 4, 5];

/** 0 sown, 1 sprout, 2 young, 3 mid, 4 nearly there, 5 ripe. */
export function stageOf(f, H) {
  if (!f.crop) return 0;
  if (isRipe(f, H)) return 5;
  const x = (H - f.sown) / (ripeAt(f) - f.sown);
  return x < 0.06 ? 0 : x < 0.22 ? 1 : x < 0.45 ? 2 : x < 0.68 ? 3 : 4;
}
/** 0 fine, 1 getting dry, 2 dry. */
export const dryness = (f, H) => { const hold = holdOf(f.id), edge = f.crop && !isRipe(f, H) ? dryAt(f) : hold * 0.3; return f.m < edge ? 2 : f.m < edge * 1.35 ? 1 : 0; };

/** Yellowing of the countryside per day of the season. */
const land = new WeakMap();
function landDry(S, year) {
  if (!land.has(S)) { const a = [], base = [0, 0.05, 0.08, 0.2, 0.1, 0.3][year]; let d = base; for (let i = 0; i <= DAYS; i++) { a.push(clamp(d)); d = Math.max(0, d + 0.032 + (S.T[i] > 25 ? 0.02 : 0) - S.rain[i] * 0.013); } land.set(S, a); }
  return land.get(S);
}

/** Where along a road one is, `x` of the way. dir follows the contract: 0 +x, 1 +y, 2 -x, 3 -y. */
function along(path, x) {
  if (!path || path.length < 2) { const p = path?.[0] || HOME; return { x: p.x + 0.5, y: p.y + 0.5, dir: 1 }; }
  const s = clamp(x) * (path.length - 1), i = Math.min(path.length - 2, Math.floor(s)), a = path[i], b = path[i + 1], k = s - i;
  return { x: a.x + (b.x - a.x) * k + 0.5, y: a.y + (b.y - a.y) * k + 0.5, dir: b.x > a.x ? 0 : b.x < a.x ? 2 : b.y > a.y ? 1 : 3 };
}
const spot = (q, dir) => ({ x: q.x + 0.5, y: q.y + 0.5, dir });

export function seeWorld(s) {
  const R = rulesFor(s), S = truth(s), p = s.p, now = s.now, time = now - weekStart(s), day = Math.min(DAYS - 1, Math.floor(now / 24 + 1e-9)), h = now - day * 24;
  const winter = s.phase === 'vinter', night = Math.min(6, Math.floor(time / 24 + 1e-9)), dark = h >= NIGHT.start, H = p.H;
  const mm = S.rain[day], on = mm > 0 && h >= S.rainAt[day] && h < S.rainAt[day] + S.rainH[day];
  const near = mm > 0 ? clamp(1 - Math.abs(h - S.rainAt[day] - S.rainH[day] / 2) / 6) : 0, wind = (dark ? S.windN : S.windD)[day] * (0.92 + 0.08 * Math.sin(now * 1.7)), stormy = on && mm >= 18;
  const open = streamOpen(p, R, day), dry = landDry(S, s.year), yellow = dry[day] + (dry[day + 1] - dry[day]) * h / 24;
  // The rules move in half hours. In between, the level glides.
  const pond = Math.max(0, p.pond - (p.flow || 0) * Math.max(0, H - now)), level = pond / R.cap;
  const fields = FIELDS.map(({ id }) => {
    const f = p.fields.find((x) => x.id === id);
    if (!f) return { id, owned: false, ...EMPTY };
    const w = p.segs.find((x) => x.type === 'vatten' && x.field === id && x.start <= now && x.end > now);
    return { id, owned: true, crop: winter ? null : f.crop, stage: winter ? 0 : stageOf(f, now), ripe: !winter && isRipe(f, now), blooming: !winter && !!f.crop && inWindow(f, now), dry: winter ? 0 : dryness(f, now), moisture: clamp(f.m / holdOf(id)),
      water: w ? { p: clamp((now - w.start) / (w.end - w.start)) } : null, drip: s.owned.includes('dropp:' + id), cut: f.cut };
  });
  const tractors = [], machines = [];
  p.machines.forEach((m, i) => {
    const [cart, trac] = PARK[i], moves = p.segs.filter((x) => x.machine === m.id && x.type === 'flytt'), run = p.segs.find((x) => x.machine === m.id && x.type === 'vatten' && x.start <= now && x.end > now);
    const seg = moves.find((x) => x.start <= now && x.end > now), last = moves.filter((x) => x.end <= now).pop(), next = moves.find((x) => x.start > now);
    let t = { ...spot(trac, 1), moving: false, tow: null, job: null }, c = null;
    if (seg) {
      const lead = 0.2, len = seg.end - seg.start - 0.6, x = (now - seg.start - lead) / Math.max(0.1, len), q = along(pathBetween(seg.from, seg.field), x), rolling = x > 0 && x < 1;
      t = { ...q, moving: rolling, tow: x < 1 ? m.kind : null, job: 'flytt' };
      c = x < 1 ? { x: q.x, y: q.y, dir: q.dir, towed: true, field: null } : null;
      if (!c) { const r = fieldById[seg.field].reel; c = { ...spot(r, 0), towed: false, field: seg.field }; }
    } else {
      const at = last && (next || now < last.end + 0.3) ? last.field : next ? next.from : null;
      const home = (from, x) => ({ ...along(pathBetween(from, null), x), moving: x > 0 && x < 1, tow: null, job: null });
      if (at) t = { ...spot(fieldById[at].gate, 3), moving: false, tow: null, job: null };
      else if (last && now < last.end + 1.8) t = home(last.field, (now - last.end - 0.3) / 1.5);
      else {
        // Before the evening's first move the tractor drives out to wherever the machine was left.
        const plan = h >= 12 && h < NIGHT.leave + 0.01 && s.phase !== 'plan' ? schedule(p, R, s.plan[night], day).rows.find((x) => x.machine === m.id)?.jobs[0] : null;
        if (plan && plan.move > 0 && plan.from) { const x = (h - NIGHT.leave + 2.6) / 2.4; if (x > 0) t = { ...along(route(HOME, fieldById[plan.from].gate), x), moving: x < 1, tow: null, job: null }; }
        else if (i === 0 && s.show && now < s.show.until && now >= s.show.until - 6 && fieldById[s.show.field]) t = { ...spot(fieldById[s.show.field].gate, 3), moving: false, tow: null, job: s.show.job };
      }
    }
    const stands = seg ? null : last ? last.field : next ? next.from : m.at;
    if (!c) c = stands ? { ...spot(fieldById[stands].reel, 0), towed: false, field: stands } : { ...spot(cart, 2), towed: false, field: null };
    machines.push({ id: m.id, kind: m.kind, ...c, out: run && c.field === run.field ? clamp(1 - (now - run.start) / (run.end - run.start)) : 0, spraying: !!run });
    tractors.push({ id: 't' + (i + 1), ...t });
  });
  // Bengt-Åke: raps first, water when it blows, and less of both as the years go.
  const him = s.year === 5 && s.week >= 2 && !s.flags.shared, evening = s.year < 3 ? h >= 9 && h < 17 : h >= 15.5 && h < 22, sprays = !winter && !him && evening && !on && hash(s.seed, s.year, day) < 0.75;
  const from = s.year < 3 ? 9 : 15.5, len = s.year < 3 ? 8 : 6.5;
  return {
    mode: s.mode, year: s.year, week: s.week, night, hour: winter ? 13 : s.phase === 'slut' ? 18.5 : (now + 5) % 24, time, season: winter ? 'vinter' : 'sommar',
    weather: winter ? { rain: 0.35, wind: 1.5, windDir: 1, cloud: 0.8, temp: -2, storm: false, fog: 0 } : {
      rain: on ? clamp(0.35 + mm / S.rainH[day] / 12) : 0, wind: stormy ? Math.max(wind, 8) : wind, windDir: hash(s.seed, s.year, day, 3) < 0.7 ? 1 : -1,
      cloud: clamp(Math.max(near, 0.1 + 0.3 * hash(s.seed, s.year, day, 4))), temp: Math.round(S.T[day] + 5 * Math.sin((h - 4) / 24 * Math.PI * 2)), storm: stormy,
      fog: S.windN[day] < 1.8 && !mm ? clamp(h < 3 ? 0.55 - h * 0.19 : h > 21.5 ? (h - 21.5) * 0.2 : 0) : 0 },
    dryness: winter ? 0 : clamp(yellow), river: winter ? 0.8 : clamp(0.85 - yellow * 0.8, 0.08, 1), riverOpen: open,
    pond: { level: winter ? Math.max(0.6, level) : level, algae: winter ? 0 : clamp(p.algae / 100), filling: dark && open && p.rest && !winter && s.phase === 'spel', leak: p.leak > 0 },
    buoy: R.buoy, gauge: R.gauge, finds: winter ? [] : ['cykel', 'kanna', 'sten'].filter((id) => level < FYND[id === 'kanna' ? 'mjolkkanna' : id].niva),
    fields, tractors, machines,
    neighbour: { crop: winter ? null : 'raps', stage: RAPS[s.week], dry: Math.min(2, Math.floor(yellow * 2.4)), spraying: sprays, out: sprays ? clamp(1 - (h - from) / len) : 0 },
    owned: s.owned.filter((x) => !x.includes(':') && !FIELD_IDS.includes(x)), dance: s.mode !== 'dagens' && s.week === 1 && night === 4 && h >= 10 && h < 20 && s.phase !== 'vinter',
  };
}
export const blowing = (v) => v > WINDY;
