// The small stories with a choice. At most one a week. The words live in texts.js,
// here is only when they happen and what they cost.
import { CROP, FIELD, GIVA, NIGHT, WINDY } from '../data/balance.js';
import { FYND, HANDELSER } from '../data/texts.js';
import { roadAt } from '../data/map.js';
import { cropDay, holdOf, isRipe, pathBetween, stopTonight, streamOpen } from './core.js';
import { dayNow, dropJob, reap, truth } from './game.js';
import { hash } from './rng.js';
import { rivalNow } from './rival.js';

const textOf = Object.fromEntries(HANDELSER.map((h) => [h.id, h]));
const eff = (icon, text) => ({ icon, text });
const givor = (n) => (n === 1 ? '1 giva' : `${String(n).replace('.', ',')} givor`);
const growing = (s, H) => s.p.fields.filter((f) => f.crop && !isRipe(f, H));
const tonightJobs = (s, i) => Object.entries(s.plan[i] || {}).flatMap(([m, jobs]) => jobs.map((j, k) => ({ ...j, machine: m, first: k === 0 })));
const take = (s, givas) => { const x = Math.min(s.p.pond, givas * GIVA); s.p.pond -= x; s.p.led.given += x; return x; };
const cup = (s, n = 1) => { s.p.coffee = Math.max(0, s.p.coffee - n); };
const joy = (s) => { s.joy++; return eff('hjarta', 'Byn pratar gott om dig. Allt säljs 1 % dyrare'); };
const strikeNight = (s, i) => { s.plan[i] = {}; };
const f_ = (s, id) => s.p.fields.find((f) => f.id === id);
const lose = (f, pct) => { f.P = Math.max(40, f.P - pct); f.dryH += 12; };

// at(s, c) runs every half hour and answers true, or an object kept with the event, when it is time.
// c = { H, h: hours since 05:00, day, i: night index in the week, w: week, S: weather, R }
const EVENTS = {
  lacka: {
    forced: (s, w) => s.year === 2 && w === 1,
    at: (s, c) => c.h === 1.5 && s.p.leak > 0,
    text: (s) => (s.flags.leakRest ? null : 'Pumpen stängdes i gryningen. Ändå fortsätter dammen att sjunka. Antingen är någon väldigt törstig, eller så läcker det.'),
    choose(s, i, c) {
      if (i === 0) {
        s.p.leak = 0; s.flags.leakDone = true;
        for (const j of tonightJobs(s, c.i)) { const m = s.p.machines.find((x) => x.id === j.machine); if (m && !(j.first && m.at === j.field)) dropJob(s, j.field, c.i); }
        return { effects: [eff('lacka', 'Läckan är lagad'), eff('flytt', 'Ingen flytt i natt')] };
      }
      const until = (s.week * 7 + 6) * 24;
      s.p.leak = 2 * GIVA / Math.max(12, until - c.H); s.flags.leakUntil = until;
      return { effects: [eff('lacka', '2 givor mindre till söndag')] };
    },
  },
  stopp: {
    forced: (s, w) => s.year === 3 && w === 1,
    at: (s, c) => c.i === 0 && c.h === 3,
    choose(s, i, c) {
      if (i === 0) { const x = Math.min(GIVA, c.R.cap - s.p.pond); s.p.pond += x; s.p.led.gift += x; return { effects: [eff('damm', '1 giva till i dammen'), eff('las', 'Vilonätter fyller inte längre')] }; }
      return { effects: [joy(s), eff('las', 'Vilonätter fyller inte längre')] };
    },
  },
  granneVatten: {
    forced: (s, w) => s.year === 5 && w === 2,
    at: (s, c) => c.i === 3 && c.h === 12,
    choose(s, i) {
      if (i === 0) { take(s, 2); s.p.free = true; s.flags.shared = true; return { effects: [eff('damm', '2 givor mindre'), eff('flytt', 'Bengt-Åke flyttar åt dig. Inget kaffe resten av veckan')] }; }
      return { effects: [eff('damm', 'Allt vatten blir kvar')] };
    },
  },
  midsommar: {
    weight: 100,
    at: (s, c) => c.w === 1 && c.i === 4 && c.h === 10 && tonightJobs(s, 4).length > 0,
    choose(s, i, c) {
      if (i === 0) return { effects: [eff('droppe', 'Planen ligger kvar')] };
      strikeNight(s, c.i); s.locks[c.i] = 'midsommar'; s.p.coffee++;
      return { effects: [eff('las', 'Ingen vattning i natt'), eff('kaffe', 'En kopp extra')] };
    },
  },
  skyfall: {
    weight: 100,
    at: (s, c) => c.S.cloudburst === c.day + 1 && c.h === 12 && tonightJobs(s, c.i).length > 0,
    choose(s, i, c) {
      if (i === 0) strikeNight(s, c.i);
      return { key: c.S.rain[c.day + 1] > 0 ? 'regn' : 'torrt', effects: [i === 0 ? eff('droppe', 'Nattens vatten är sparat') : eff('droppe', 'Planen ligger kvar')] };
    },
  },
  vattenprov: {
    weight: 60,
    at: (s, c) => s.p.algae > 32 && c.h === 4 && growing(s, c.H).some((f) => f.crop === 'sallad') && (s.year === 4 || s.p.bloom),
    choose(s, i, c) {
      if (i === 1) { for (const f of growing(s, c.H)) if (f.crop === 'sallad') f.q *= 0.5; return { effects: [eff('sallad', 'Salladen säljs till halva priset')] }; }
      const until = Math.min(c.day + 2, s.week * 7 + 7);
      s.flags.dryRaw = until;
      for (let d = c.day; d < until; d++) for (const f of growing(s, c.H)) if (CROP[f.crop].raw) dropJob(s, f.id, d - s.week * 7);
      return { key: s.p.bloom ? 'daligt' : 'rent', effects: [eff('sallad', 'Salladen får vänta två nätter')] };
    },
  },
  filter: {
    weight: 80,
    at: (s, c) => s.p.algae > 62 && !s.p.clog && c.h === 13 && tonightJobs(s, c.i).length > 0,
    choose(s, i, c) {
      s.p.clog = true;
      if (i === 0) { s.p.clean = true; const j = tonightJobs(s, c.i)[0]; if (j) dropJob(s, j.field, c.i); return { effects: [eff('droppe', 'Nattens första giva stryks'), eff('bock', 'Pumpen har full kraft')] }; }
      return { effects: [eff('varning', 'Halv kraft tills algerna är borta')] };
    },
  },
  varmebolja: {
    weight: 40,
    at: (s, c) => c.w >= 1 && c.h === 7 && c.S.hot[c.day] && c.S.hot[c.day - 1] && c.S.hot[c.day + 1] && growing(s, c.H).length > 1 && s.p.pond > 2 * GIVA,
    choose(s, i, c) {
      const all = growing(s, c.H), wet = (f, mm) => { const x = Math.min(mm, holdOf(f.id) - f.m); f.m += x; };
      if (i === 0) {
        const f = all.sort((a, b) => CROP[b.crop].sens * CROP[b.crop].kr - CROP[a.crop].sens * CROP[a.crop].kr)[0];
        take(s, 0.75); wet(f, 12);
        for (const o of all) if (o !== f) o.P = Math.max(40, o.P - 2);
        return { effects: [eff('droppe', `${FIELD[f.id].name} får en extra slurk`), eff('damm', 'Knappt en giva mindre'), eff('ner', 'Övriga tappar 2 %')] };
      }
      take(s, 0.25 * all.length);
      for (const f of all) wet(f, 3);
      return { effects: [eff('droppe', '3 mm till varje fält'), eff('damm', `${givor(all.length * 0.25)} mindre`)] };
    },
  },
  slangbrott: {
    weight: 14,
    at: (s, c) => c.h === 20.5 && (s.year > 1 || c.w > 1) && s.p.segs.some((x) => x.type === 'vatten' && x.kind !== 'dropp' && x.start < c.H && x.end > c.H + 0.5),
    choose(s, i) {
      if (i === 0) { cup(s); return { effects: [eff('kaffe', 'En kopp gick åt'), eff('droppe', 'Vattningen fortsätter')] }; }
      stopTonight(s.p, true);
      return { effects: [eff('damm', 'Resten av nattens vatten är kvar')] };
    },
  },
  husvagnar: {
    weight: 60,
    at: (s, c) => c.w === 2 && c.h === 14 && s.p.machines.some((m) => { const j = s.plan[c.i]?.[m.id]?.[0]; return j && j.field !== m.at && (pathBetween(m.at, j.field) || []).some((q) => roadAt(q.x, q.y) === 'asfalt'); }),
    choose(s, i, c) {
      if (i === 1) return { effects: [eff('droppe', 'Planen ligger kvar')] };
      const j = Object.values(s.plan[c.i]).flat()[0]; if (j) { if (j.mm > 10) j.mm -= 10; else dropJob(s, j.field, c.i); }
      s.kr += 120;
      return { effects: [eff('ner', 'Nattens första giva blir 10 mm mindre'), eff('kr', '120 kr för morötter')] };
    },
  },
  krogaren: {
    weight: 35,
    at: (s, c) => { if (c.h !== 6) return false; const f = growing(s, c.H).find((x) => x.crop === 'sallad' && cropDay(x, c.H) >= 2 && cropDay(x, c.H) < 4); return f ? { field: f.id } : false; },
    choose(s, i, c, e) {
      const f = f_(s, e.field);
      if (i === 1 || !f?.crop) return { effects: [eff('sallad', 'Salladen står kvar')] };
      const r = reap(s, f, null, 0.7);
      return { effects: [eff('kr', `${r.kr} kr för späd sallad`), eff('fro', `${FIELD[f.id].name} är ledig`)] };
    },
  },
  alg: {
    weight: 18,
    at: (s, c) => { if (c.h !== 2 || c.w < 1 || c.w > 2) return false; const f = growing(s, c.H).find((x) => x.crop === 'korn' && cropDay(x, c.H) > 4); return f ? { field: f.id } : false; },
    choose(s, i, c, e) {
      const f = f_(s, e.field), pct = i ? 10 : 6;
      if (f?.crop) lose(f, pct);
      return { effects: [eff('ner', `${FIELD[e.field].name} tappar ${pct} %`), ...(i ? [joy(s)] : [])] };
    },
  },
  majfrost: {
    weight: 30,
    at: (s, c) => { if (s.year === 1 || c.w !== 0 || c.h !== 13 || c.i < 1 || c.S.windN[c.day] > WINDY || c.S.T[c.day] > 21) return false; const f = growing(s, c.H)[0]; return f ? { field: f.id } : false; },
    choose(s, i, c, e) {
      const f = f_(s, e.field);
      if (i === 0) { take(s, 1); cup(s); return { effects: [eff('damm', '1 giva mindre'), eff('kaffe', 'En kopp gick åt')] }; }
      if (f?.crop) lose(f, 8);
      return { effects: [eff('ner', `${FIELD[e.field].name} tappar 8 %`)] };
    },
  },
  skolklass: {
    weight: 25,
    at: (s, c) => s.year > 1 && c.w === 0 && c.i >= 1 && c.i <= 4 && c.h === 5,
    choose(s, i) { if (i === 0) { take(s, 1); return { effects: [eff('damm', '1 giva mindre'), joy(s)] }; } return { effects: [eff('hjarta', 'Tjugotvå nya experter på grodor')] }; },
  },
  egenkontroll: {
    weight: 30,
    at: (s, c) => s.year >= 3 && c.w === 3 && c.i === 1 && c.h === 4,
    choose(s, i) { cup(s, i ? 2 : 1); return { effects: [eff('kaffe', i ? 'Två koppar gick åt' : 'En kopp gick åt')] }; },
  },
  bild: {
    weight: 40,
    at: (s, c) => { if (s.year < 2 || c.w < 2 || c.i !== 1 || c.h !== 4) return false; const r = rivalNow(s); return r.you > r.him && r.him > 0; },
    choose(s, i) {
      if (i === 1) return { effects: [joy(s)] };
      take(s, 1);
      const f = s.p.fields.filter((x) => x.crop).sort((a, b) => a.m / holdOf(a.id) - b.m / holdOf(b.id))[0];
      if (f) f.m = Math.min(holdOf(f.id), f.m + 8);
      return { effects: [eff('damm', '1 giva mindre'), ...(f ? [eff('droppe', `${FIELD[f.id].name} fick hälften av den`)] : [])] };
    },
  },
  and: {
    weight: 25,
    at: (s, c) => s.year >= 2 && c.w >= 1 && c.i === 2 && c.h === 2 && c.R.buoy,
    choose(s, i) {
      if (i === 0) { cup(s); return { effects: [eff('boj', 'Siffran stämmer igen'), eff('kaffe', 'Fyra studenter, en kopp')] }; }
      s.flags.foggy = true;
      return { effects: [eff('pegel', 'Bara mätstickan den här veckan')] };
    },
  },
};

/** Called every half hour. Opens an event if its time has come. */
export function checkEvent(s, R) {
  if (s.mode === 'dagens' || s.eventWeek === s.week) return false;
  const H = s.p.H, day = dayNow(s), c = { H, h: H - day * 24, day, i: day - s.week * 7, w: s.week, S: truth(s), R };
  const forced = Object.keys(EVENTS).find((id) => EVENTS[id].forced?.(s, s.week));
  for (const [id, e] of Object.entries(EVENTS)) {
    if (forced ? id !== forced : e.forced) continue;
    if (!forced && s.seenEvents.includes(id) && id !== 'midsommar' && id !== 'skyfall') continue;
    const hit = e.at(s, c);
    if (!hit) continue;
    // Rare things stay rare: one throw per event and week, the same however the week is played.
    if (!forced && hash(s.seed, s.year, s.week, id.length, id.charCodeAt(0), id.charCodeAt(1)) * 100 >= e.weight) continue;
    open(s, id, hit === true ? {} : hit);
    return true;
  }
  return false;
}
function open(s, id, extra) {
  s.event = { id, ...extra };
  s.eventWeek = s.week;
  if (!s.seenEvents.includes(id)) s.seenEvents.push(id);
  s.phase = 'handelse';
}
export function chooseEvent(s, i, R) {
  const e = s.event, T = textOf[e.id], H = s.p.H, day = dayNow(s), c = { H, h: H - day * 24, day, i: day - s.week * 7, w: s.week, S: truth(s), R };
  const r = EVENTS[e.id].choose(s, i, c, e), u = T.val[i].utfall;
  s.event = null;
  return { text: fill(typeof u === 'string' ? u : u[r.key], e), effects: r.effects };
}
const fill = (text, e) => text.replaceAll('{falt}', e.field ? FIELD[e.field].name : 'fältet');

const WHO = { midsommar: 'garda', stopp: 'monika', egenkontroll: 'monika', granneVatten: 'bengt', krogaren: 'valdemar', and: 'studenter', lacka: 'studenter', skyfall: 'bengt', majfrost: 'garda' };
const HINTS = {
  lacka: ['Ingen flytt i natt', 'Kostar två givor'], alg: ['Lite mindre korn', 'Mindre korn, bättre stämning'], midsommar: ['Planen ligger kvar', 'Ingen vattning, en kopp extra'],
  husvagnar: ['10 mm mindre i natt', 'Planen ligger kvar'], skyfall: ['Spara nattens vatten', 'Vattna som planerat'], varmebolja: ['Ett fält klarar sig', 'Rättvist och lite'],
  granneVatten: ['Två givor ur din damm', 'Allt vatten blir kvar'], slangbrott: ['Kostar en kopp', 'Resten av natten stryks'], vattenprov: ['Salladen får vänta', 'Kanske går det bra'],
  skolklass: ['En giva, många skratt', 'Kostar ingenting'], krogaren: ['70 % nu, fältet blir ledigt', 'Full skörd om den får vatten'], majfrost: ['En giva och en kopp', 'Lite av skörden fryser'],
  stopp: ['En giva till', 'Ån får vara i fred'], filter: ['Nattens första giva stryks', 'Allt tar dubbelt så lång tid'], egenkontroll: ['Kostar en kopp', 'Går fort'], bild: ['Kostar en giva', 'Tidigt upp'], and: ['De vill ha kaffe', 'Osäker siffra i veckan'],
};
export function seeEvent(s) {
  if (!s.event) return null;
  const T = textOf[s.event.id];
  return { id: s.event.id, title: T.titel, text: fill(EVENTS[s.event.id].text?.(s) || T.text, s.event), who: WHO[s.event.id] || null, options: T.val.map((v, i) => ({ label: v.knapp, hint: HINTS[s.event.id]?.[i] || '' })) };
}

/** Things that happen without asking: the leak itself, finds in the mud, a wet windscreen. */
export function sideEvents(s, R, emit) {
  const p = s.p, H = p.H, day = Math.floor(H / 24), h = H - day * 24;
  if (s.mode !== 'dagens') {
    if (s.year === 2 && s.week === 1 && !s.flags.leakDone && s.eventWeek !== s.week) {
      // The leak shows on the first night the pump rests, or on Thursday night at the latest.
      const night = day - 7;
      if (!p.leak && h === NIGHT.start && night >= 1 && (p.rest || night >= 3)) {
        s.flags.leakRest = p.rest; p.leak = p.rest && streamOpen(p, R, day) ? R.fill + 25 : 40; emit('lacka');
      }
    }
    if (p.leak && s.flags.leakUntil && H >= s.flags.leakUntil) { p.leak = 0; s.flags.leakDone = true; s.flags.leakUntil = 0; }
    if (s.year === 1 && s.week === 0 && H === 3 * 24 + 11) emit('bil-blot');
  }
  if (s.flags.dryRaw && H >= s.flags.dryRaw * 24) s.flags.dryRaw = 0;
  const level = p.pond / R.cap;
  for (const [id, key] of [['cykel', 'cykel'], ['kanna', 'mjolkkanna'], ['sten', 'sten']]) if (level < FYND[key].niva && !(s.flags.finds || []).includes(id)) { (s.flags.finds ||= []).push(id); if (s.mode !== 'dagens') emit('fynd', { id }); }
}
