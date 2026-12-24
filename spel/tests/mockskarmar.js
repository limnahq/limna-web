// Stand-in for the simulation and the game controller, so every dialog can be
// opened and looked at alone. Shapes follow KONTRAKT.md; numbers are plausible.
import * as texts from '../js/data/texts.js';

const NAME = { hem: 'Storevång', stor: 'Fem tunnor', backe: 'Kaninbacken', pil: 'Snoken', norr: 'Prästajorden', sand: 'Mölleskiftet', soder: 'Tvisten', mosse: 'Kärralyckan' };
const DAY = ['mån', 'tis', 'ons', 'tor', 'fre', 'lör', 'sön'];

const forecast = [
  ['sol', 24, 2, false, 5, [0, 0], 1], ['sol', 27, 5, true, 5, [0, 1], .92], ['moln', 25, 2, false, 20, [0, 2], .8], ['moln', 22, 2, false, 30, [0, 5], .65],
  ['regn', 18, 4, true, 60, [3, 14], .5], ['aska', 21, 2, false, 40, [0, 11], .38], ['sol', 24, 2, false, 20, [0, 4], .28],
].map(([sky, temp, wind, windy, rainP, rainMm, sure], i) => ({ i, label: DAY[i], date: `${8 + i} juni`, past: false, now: i === 0, sky, temp, wind, windy, rainP, rainMm, sure }));

const crops = { potatis: ['Potatis', 62, 1980], korn: ['Vårkorn', 11.4, 820], morot: ['Morot', 88, 1240], sallad: ['Sallad', 24, 960], beta: ['Sockerbeta', 108, 2600] };

export function createGame({ year = 2, week = 1, mode = 'kampanj', save = null, tier = 'lysande', reduced = false, scene = null } = {}) {
  const on = new Map(), log = [];
  const S = { mode, phase: 'plan', year, week, kr: 4180, bought: {}, chosen: null };
  const T = texts;
  const orders = (ids) => ids.map((id, i) => {
    const b = T.BESTALLNINGAR.find((x) => x.id === id);
    return { id, sender: b.avsandare, who: id, text: b.begaran, crop: b.groda, need: ['2 skördar potatis, minst 70 %', '1 skörd sallad, minst 80 %', '1 skörd morötter, minst 60 %'][i], by: ['vecka 4', 'vecka 3', 'vecka 4'][i], kr: [2400, 1650, 1200][i] };
  });
  const world = () => ({
    mode, year, week, night: 0, hour: 5, time: 0, season: S.phase === 'vinter' ? 'vinter' : 'sommar', dryness: week / 4, river: .5, riverOpen: true,
    weather: { rain: 0, wind: 2, windDir: 1, cloud: .2, temp: 20, storm: false, fog: 0 },
    pond: { level: [1, .7, .38, .25][week], algae: 0, filling: false, leak: false }, buoy: year > 1, gauge: false, finds: [], fields: [], tractors: [], machines: [], owned: [], dance: false,
  });
  const see = {
    world,
    hud: () => ({ year, yearName: T.AR[year].namn, week: week + 1, month: ['maj', 'juni', 'juli', 'augusti'][week], phase: S.phase, kr: S.kr, drops: 2,
      pond: year > 1 ? { exact: true, givor: 9 } : { exact: false, lo: 7, hi: 13 } }),
    fields: () => Object.entries(NAME).slice(0, year > 1 ? 5 : 4).map(([id, name]) => ({ id, name, owned: true })),
    paper: () => ({
      title: 'Halva dammen kvar, halva sommaren också', lead: 'Redaktionen vet inte om det är en bra eller dålig nyhet.',
      items: [{ head: 'Något flyter i dammen på Törstarp', body: 'Det är en mätboj, inte en ny sorts and. Änderna är inte övertygade.' }, { head: 'Bengt-Åke vattnade på natten', body: 'Han vill inte att det skrivs om det.' }],
      forecast, rival: { you: 74, him: 92 }, tip: T.TIPS[3],
    }),
    orders: () => ({
      open: S.chosen ? [] : orders(['skolkoket', 'krogaren', 'prasten']),
      active: S.none ? [] : orders(['skolkoket', 'krogaren']).map((o, i) => ({ ...o, progress: ['1 av 2', '1 av 1'][i], status: ['på väg', 'klar'][i] })),
    }),
    event: () => { const e = T.HANDELSER.find((x) => x.id === (S.event || 'granneVatten')); const w = { granneVatten: 'bengt', midsommar: 'garda', stopp: 'monika', krogaren: 'valdemar', and: 'studenter' }[e.id] || null;
      return { id: e.id, title: e.titel, text: e.text.replace('{falt}', 'Kaninbacken'), who: w, options: e.val.map((v, i) => ({ label: v.knapp, hint: ['Två givor ur din damm', 'Allt vatten blir kvar'][i] })) }; },
    report: () => {
      const list = [['stor', 'potatis', 91, true], ['hem', 'korn', 84, false], ['backe', 'morot', 63, false], ['pil', 'sallad', 88, true], ['hem', 'potatis', 71, false]].slice(0, year > 1 ? 5 : 3);
      const harvests = list.map(([field, crop, pct, top]) => ({ field, crop, pct, top, order: false, ton: crops[crop][1] * pct / 100, kr: Math.round(crops[crop][2] * pct / 100) }));
      const ton = harvests.reduce((a, x) => a + x.ton, 0), m3 = 11400;
      return { yearName: T.AR[year].namn, closing: T.AR[year].slut, ton, kr: harvests.reduce((a, x) => a + x.kr, 0), m3, kgPerM3: ton * 1000 / m3, drops: 2, harvests,
        goals: [{ text: 'Skörda minst 150 ton', done: true }, { text: 'Leverera båda beställningarna', done: true }, { text: 'Minst 20 kilo per kubikmeter', done: false }], rival: { you: ton, him: 188 }, best: 0 };
    },
    shop: () => {
      const it = (id, name, desc, kr, effect, more = {}) => ({ id, name, desc, kr, effect, owned: false, bought: S.bought[id] || false, locked: null, short: S.kr < kr && !S.bought[id] ? kr - S.kr : null, perField: null, ...more });
      return { kr: S.kr, tabs: [
        { id: 'vatten', name: 'Vatten', items: [
          it('djupdamm', 'Djupare damm', 'Grävmaskinen kommer när tjälen släpper. Rymmer mer, men måste också fyllas.', 3200, '10 → 14 givor'),
          it('kantzon', 'Kantzon', 'Gräs längs kanten fångar näringen innan den når vattnet.', 700, 'Mycket alger → lite alger'),
          it('tradrida', 'Trädridå', 'Ger lä. Vattnet stannar i dammen i stället för att bli moln åt någon annan.', 900, 'Avdunstning 12 → 7 %', { owned: true }),
          it('luftare', 'Luftare', 'Bubblar syre från botten. Låter som ett akvarium.', 1400, 'Blomning varar 9 → 4 dygn', { locked: 'Kommer år 3' })] },
        { id: 'maskiner', name: 'Maskiner', items: [
          it('dropp', 'Droppslang', 'Ligger på ett fält och stannar där. Ingen flytt, inget kaffe.', 1900, '88 → 93 % når rötterna', { perField: ['hem', 'stor', 'backe', 'pil', 'norr'] }),
          it('kanon2', 'Maskin nummer två', 'Begagnad. Har egen vilja men samma kapacitet.', 5680, '1 → 2 maskiner per natt'),
          it('termos', 'Större termos', 'En kopp till i veckan. Det märks.', 350, '3 → 4 koppar')] },
        { id: 'veta', name: 'Veta mer', items: [
          it('sensorer', 'Markfuktsensorer', 'Sitter i jorden och säger som det är.', 1200, '"Känns torr" → 41 %'),
          it('prognos', 'Bättre prognos', 'Säkrare siffror för slutet av veckan.', 800, 'Säker till ons → säker till fre')] },
        { id: 'garden', name: 'Gården', items: [
          it('norr', 'Arrendera Prästajorden', 'Lera, håller vatten länge. Kyrkan vill ha betalt i maj.', 2400, '4 → 5 fält'),
          it('katt', 'Katt', 'Gör ingen nytta. Alla vill ha den.', 150, 'Trivsel')] }] };
    },
    ending: () => ({ tier, text: T.SLUT[tier].text, extra: T.SLUT.delade, total: { ton: 1240, kr: 48200, m3: 58600, kgPerM3: 21.2, drops: 11, maxDrops: 15 } }),
    daily: () => ({ score: 78, drops: 2, line: T.DAGENS.resultat.bra, share: 'Dagens torka, 14 juli\n●●○ 78 % av skörden räddad\n3 givor kvar i dammen\nlimna.se/spel' }),
  };
  const cmd = {
    chooseOrder(s, id) { S.chosen = id; return { ok: true }; },
    choose(s, i) { S.phase = 'spel'; const e = T.HANDELSER.find((x) => x.id === (S.event || 'granneVatten')); const u = e.val[i].utfall; return { text: typeof u === 'string' ? u : Object.values(u)[0], effects: [{ icon: 'droppe', text: '2 givor mindre' }, { icon: 'kaffe', text: 'En flytt utan kaffe' }] }; },
    buy(s, id) { const it = see.shop().tabs.flatMap((t) => t.items).find((x) => x.id === id); if (S.kr < it.kr) return { ok: false, reason: 'Pengarna räcker inte.' }; S.kr -= it.kr; S.bought[id] = it.kr; return { ok: true }; },
    undoBuy(s, id) { S.kr += S.bought[id]; delete S.bought[id]; return { ok: true }; },
    nextYear() { S.phase = 'plan'; return { ok: true }; },
    endReport() { S.phase = 'vinter'; return { ok: true }; },
  };
  const game = {
    state: null, sim: { see, cmd }, texts, scene, log, speed: 1, paused: false, reduced,
    audio: { play: (n) => log.push('ljud:' + n), unlock() {} },
    settings: { ljud: .8, musik: .6, mindreRorelse: reduced }, daily: { day: '2027-07-14' },
    hasSave: save || false, dailyBest: () => (save ? { score: 82, drops: 2 } : null),
    hold: (r) => log.push('hold:' + r), release: (r) => log.push('release:' + r),
    on(t, f) { if (!on.has(t)) on.set(t, new Set()); on.get(t).add(f); return () => on.get(t).delete(f); },
    emit(t, d) { log.push(`emit:${t}`); for (const f of on.get(t) || []) f(d); },
    do(name, ...a) { const b = S.phase, r = cmd[name](S, ...a); log.push('do:' + name); game.emit('change', {}); if (S.phase !== b) game.emit('phase', { from: b, to: S.phase }); return r; },
    start(m) { S.mode = m; S.phase = 'plan'; game.state = S; game.emit('start', { isNew: true }); game.emit('phase', { from: null, to: 'plan' }); },
    resume() { game.state = S; game.emit('start', { isNew: false }); game.emit('phase', { from: null, to: 'plan' }); },
    quit() { game.state = null; game.emit('titel'); }, forget() { game.hasSave = false; },
    set(phase, more = {}) { Object.assign(S, more, { phase }); game.state = S; game.emit('phase', { from: 'spel', to: phase }); },
    S,
  };
  return game;
}
