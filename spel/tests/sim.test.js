// node --test spel/tests/sim.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { advance, cmd, newGame, save, see } from '../js/sim/index.js';
import { balanceOf } from '../js/sim/core.js';
import { CROP, GIVA } from '../js/data/balance.js';
import { fieldById } from '../js/data/map.js';
import * as texts from '../js/data/texts.js';
import { rng } from '../js/sim/rng.js';

const plain = (x) => JSON.parse(JSON.stringify(x));

/** Plays whatever comes, at random but repeatably. `look` runs after every step. */
function play(s, r, { until = () => false, dt = () => 0.2 + r() * 2.5, look = () => {} } = {}) {
  for (let guard = 0; guard < 60000 && !until(s); guard++) {
    if (s.phase === 'plan') {
      const o = see.orders(s).open;
      if (o.length && r() < 0.8) assert.ok(cmd.chooseOrder(s, o[Math.floor(r() * o.length)].id).ok);
      for (const f of see.fields(s)) if (f.ripe) assert.ok(cmd.harvest(s, f.id).ok);
      for (const { id } of see.fields(s)) { const f = see.fields(s).find((x) => x.id === id), c = f.canSow.filter((x) => !x.disabled); if (c.length) assert.ok(cmd.sow(s, f.id, c[Math.floor(r() * c.length)].crop).ok); }
      for (let n = 0; n < 7; n++) for (const f of see.fields(s)) if (r() < 0.25) cmd.setCell(s, f.id, n, [10, 20, 30][Math.floor(r() * 3)]);
      look(s);
      cmd.startWeek(s);
    } else if (s.phase === 'handelse') { look(s); cmd.choose(s, r() < 0.5 ? 0 : 1); }
    else if (s.phase === 'spel') { advance(s, dt()); look(s); }
    else if (s.phase === 'rapport') { look(s); assert.ok(cmd.endReport(s).ok); }
    else if (s.phase === 'vinter') {
      look(s);
      for (let k = 0; k < 4; k++) { const a = see.shop(s).tabs.flatMap((t) => t.items).filter((i) => !i.locked && !i.short && !i.owned && !i.bought); if (a.length) { const i = a[Math.floor(r() * a.length)]; assert.ok(cmd.buy(s, i.id, i.perField?.[0]).ok); } }
      assert.ok(cmd.nextYear(s).ok);
    } else return s;
  }
  return s;
}

test('every drop is accounted for, in all five years', () => {
  for (let seed = 1; seed <= 8; seed++) {
    let peak = 0;
    const s = play(newGame({ seed }), rng(seed), { look: (g) => { peak = Math.max(peak, Math.abs(balanceOf(g.p.led) - g.p.pond)); assert.ok(g.p.pond >= -1e-9); assert.ok(g.p.led.pumped + 1e-6 >= g.p.led.toFields); assert.ok(Math.abs(g.p.led.pumped - g.p.led.toFields - g.p.led.lost) < 0.01); } });
    assert.equal(s.phase, 'slut');
    assert.ok(peak < 0.01, `off by ${peak} m3`);
  }
});

test('the same seed and the same choices give the same summer, however time is sliced', () => {
  const run = (dt) => { const s = newGame({ seed: 77, year: 2 }), ev = []; for (let n = 0; n < 7; n++) cmd.setCell(s, ['hem', 'stor', 'pil'][n % 3], n, 20);
    for (const f of see.fields(s)) if (!f.crop) cmd.sow(s, f.id, 'morot');
    for (let n = 0; n < 7; n++) cmd.setCell(s, ['hem', 'stor', 'pil'][n % 3], n, 20);
    cmd.startWeek(s); let guard = 0; while (s.phase !== 'plan' && guard++ < 1e5) { if (s.phase === 'handelse') cmd.choose(s, 0); ev.push(...advance(s, dt).map((e) => e.type)); } return { p: plain(s.p), kr: s.kr, ev }; };
  assert.deepEqual(run(0.03), run(7.3));
  assert.notDeepEqual(plain(newGame({ seed: 1, year: 3 }).orders), plain(newGame({ seed: 2, year: 3 }).orders));
});

test('the plan shows what then happens when the forecast is right', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const s = newGame({ seed, year: 4 }), r = rng(seed + 50);
    s.flags.exact = true; s.eventWeek = 0;                                 // a perfect forecast and no surprises
    s.owned.push('dropp:norr');
    for (const f of see.fields(s)) cmd.sow(s, f.id, ['korn', 'morot', 'potatis', 'beta'][Math.floor(r() * 4)]);
    for (let n = 0; n < 7; n++) for (const f of see.fields(s)) if (r() < 0.3) cmd.setCell(s, f.id, n, [10, 20, 30][Math.floor(r() * 3)]);
    const before = plain(see.plan(s)), pond = [], pct = {}, starts = [];
    cmd.startWeek(s);
    while (s.phase === 'spel') {
      const h = s.now; for (const e of advance(s, 0.5)) if (e.type === 'vatten-start') starts.push(e.field);
      if (s.now % 24 === 0 && s.now > h) { const i = s.now / 24 - 1; pond[i] = Math.round(s.p.pond / GIVA * 10) / 10; for (const f of see.fields(s)) (pct[f.id] ||= [])[i] = f.pct; }
    }
    before.nights.forEach((n, i) => assert.equal(n.pondAfter.givor, pond[i], `seed ${seed} night ${i}`));
    for (const id in pct) assert.deepEqual(before.cells[id].map((c) => c.pct), pct[id], `seed ${seed} ${id}`);
    const planned = before.nights.flatMap((n) => n.rows.flatMap((x) => x.jobs).filter((j) => j.start < 32)).length;
    assert.ok(starts.length <= planned && starts.length >= planned - 1);     // the last night may still be running
  }
});

test('nothing hidden is shown', () => {
  for (let seed = 1; seed <= 6; seed++) play(newGame({ seed }), rng(seed * 3), { look(s) {
    const h = see.hud(s), g = s.p.pond / GIVA, p = see.plan(s), f = see.fields(s);
    assert.ok(g >= h.pond.lo - 1e-9 && g <= h.pond.hi + 1e-9, `${g} outside ${h.pond.lo}-${h.pond.hi}`);
    if (!h.pond.exact) {
      assert.equal(h.pond.givor, null); assert.ok(h.pond.hi - h.pond.lo >= 1);
      assert.equal(h.pond.level01, (h.pond.lo + h.pond.hi) / 2 / h.pond.cap);
      assert.ok(p.nights.every((n) => n.pondAfter.givor === null));
    }
    if (!s.owned.includes('sensorer')) { assert.ok(f.every((x) => x.pct === null && x.hoursToDry === null && !x.exact)); assert.ok(Object.values(p.cells).flat().every((c) => c.pct === null)); }
    if (s.year >= 2 && !s.flags.foggy) assert.ok(h.pond.exact);
  } });
  // Two ponds that look the same on the stick give exactly the same plan and the same suggestion.
  const a = newGame({ seed: 9 }), b = newGame({ seed: 9 });
  b.p.pond -= 30; b.p.led.start -= 30;
  assert.deepEqual([see.hud(a).pond.lo, see.hud(a).pond.hi], [see.hud(b).pond.lo, see.hud(b).pond.hi]);
  assert.deepEqual(plain(see.plan(a).nights), plain(see.plan(b).nights));
  assert.deepEqual(see.suggest(a), see.suggest(b));
});

test('every view works in every phase and at every hour', () => {
  const everything = (s) => {
    for (const [name, fn] of Object.entries(see)) {
      if (name === 'suggest' || (name === 'daily' && s.mode !== 'dagens')) continue;
      let v; try { v = fn(s); } catch (e) { throw new Error(`see.${name} in ${s.phase} at ${s.now}: ${e.stack}`); }
      if (v !== null) assert.ok(!/NaN|undefined/.test(JSON.stringify(v, (k, x) => (typeof x === 'number' && !Number.isFinite(x) ? 'NaN' : x === undefined ? 'undefined' : x))), `see.${name} in ${s.phase} at ${s.now}`);
    }
    const p = see.plan(s); assert.equal(p.nights.length, 7); assert.ok(p.nights.filter((n) => n.now).length <= 1);
    for (const n of p.nights) assert.ok(n.pondAfter.lo <= n.pondAfter.hi && n.pondAfter.level01 >= 0 && n.pondAfter.level01 <= 1 && n.rows.length >= 1);
    for (const f of see.fields(s)) assert.equal(p.cells[f.id].length, 7);
  };
  for (let seed = 21; seed <= 23; seed++) { const r = rng(seed); assert.equal(play(newGame({ seed }), r, { dt: () => 0.02 + r() * r() * 6, look: everything }).phase, 'slut'); }
  for (let year = 2; year <= 5; year++) everything(newGame({ seed: 8, year }));
  // The last minutes of a week, frame by frame: the rules are half an hour ahead of the clock.
  const s = newGame({ seed: 5 }); cmd.setCell(s, 'hem', 6, 30); cmd.startWeek(s); advance(s, 166); while (s.phase === 'spel') { advance(s, 0.04); everything(s); }
  const d = newGame({ mode: 'dagens', seed: 20270615 }); everything(d); cmd.applyPlan(d, see.suggest(d)); cmd.startWeek(d); while (d.phase === 'spel') { advance(d, 0.9); everything(d); } everything(d);
  // and suggesting is always harmless
  for (const x of [s, d]) assert.equal(see.suggest(x).length, 7);
});

test('a save file brings back the same game', () => {
  const r = rng(4); let checked = 0;
  play(newGame({ seed: 4 }), r, { look(s) {
    if (r() > 0.02) return;
    const t = save.load(save.dump(s));
    assert.deepEqual(plain(t), plain(s)); assert.deepEqual(plain(see.hud(t)), plain(see.hud(s))); assert.deepEqual(plain(see.plan(t)), plain(see.plan(s)));
    if (s.phase === 'spel') { const x = save.load(save.dump(s)), y = save.load(save.dump(s)); assert.deepEqual(advance(x, 30), advance(y, 30)); assert.deepEqual(plain(x), plain(y)); }
    checked++;
  } });
  assert.ok(checked > 20);
  for (const junk of ['', 'null', '{}', '{"v":1}', 'hej', '[]']) assert.equal(save.load(junk), null);
});

test('the story keeps its promises to the texts', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const s = newGame({ seed }), r = rng(seed);
    assert.equal(see.fields(s).length, 2); assert.ok(see.fields(s).some((f) => f.crop && f.dry > 0), 'someone is thirsty from the start'); assert.equal(see.orders(s).open.length, 0);
    play(s, r, { until: (g) => g.week === 1 }); assert.equal(see.fields(s).length, 3);
    play(s, r, { until: (g) => g.week === 2 && g.phase === 'plan' }); assert.ok(see.orders(s).open.length > 0);
    const h = see.hud(s).pond; assert.deepEqual([h.lo, h.hi, h.exact], [7, 13, false]); assert.equal(Math.round(s.p.pond / GIVA), 8); assert.equal(see.hud(s).coffee.max, 3);
    play(s, r, { until: (g) => g.week === 3 && g.phase === 'plan' }); assert.equal(see.fields(s).length, 4);
  }
  for (let seed = 1; seed <= 12; seed++) {                                  // waiting with the leak costs two givor
    const s = newGame({ seed, year: 2 }); play(s, rng(seed), { until: (g) => g.year === 2 && g.phase === 'handelse' && g.event.id === 'lacka' });
    s.p.led.start += 10 * GIVA - s.p.pond; s.p.pond = 10 * GIVA; s.plan = s.plan.map(() => ({}));     // enough in the pond for a leak to show
    const was = s.p.led.leak; cmd.choose(s, 1); play(s, rng(seed), { until: (g) => g.week === 2 });
    assert.ok(Math.abs(s.p.led.leak - was - 2 * GIVA) < 5, `leaked ${s.p.led.leak - was}`);
  }
});

test('a rest night never gives more than 600 m3', () => {
  const s = newGame({ seed: 3 }); s.p.pond = 1000; s.p.led.start = 1000;
  cmd.startWeek(s); let last = 0;
  while (s.phase === 'spel') { advance(s, 0.5); if (s.now % 24 === 0) { assert.ok(s.p.led.stream - last <= 600.001); assert.ok(s.p.led.stream - last > 300); last = s.p.led.stream; } }
});

test('commands refuse what cannot be done, and say why', () => {
  const s = newGame({ seed: 5 });
  for (const [r, why] of [[cmd.setCell(s, 'norr', 0, 20), 'not your field'], [cmd.setCell(s, 'hem', 9, 20), 'no such night'], [cmd.setCell(s, 'hem', 0, 25), 'odd dose'], [cmd.sow(s, 'hem', 'potatis'), 'already growing'], [cmd.harvest(s, 'hem'), 'not ripe'], [cmd.buy(s, 'katt'), 'not winter'], [cmd.nextYear(s), 'not winter']]) { assert.equal(r.ok, false, why); assert.ok(r.reason, why); }
  cmd.setCell(s, 'hem', 0, 20); cmd.setCell(s, 'stor', 0, 10);
  assert.ok(cmd.setOrder(s, 0, 'm1', ['stor', 'hem']).ok); assert.deepEqual(s.plan[0].m1.map((j) => j.field), ['stor', 'hem']);
  assert.equal(cmd.setOrder(s, 0, 'm1', ['stor']).ok, false);
  cmd.startWeek(s); advance(s, 17);
  assert.equal(cmd.setCell(s, 'hem', 0, 0).ok, false, 'the night has begun'); assert.ok(cmd.setCell(s, 'hem', 1, 20).ok);
});

test('every order, event and crop has its words, and every field its place', () => {
  for (const f of see.fields(newGame({ seed: 1, year: 5 }))) assert.ok(fieldById[f.id]);
  const orders = new Set(texts.BESTALLNINGAR.map((b) => b.id)), events = new Set(texts.HANDELSER.map((e) => e.id));
  for (let seed = 1; seed <= 10; seed++) play(newGame({ seed }), rng(seed + 9), { look(s) {
    for (const o of see.orders(s).open) { assert.ok(orders.has(o.id)); assert.ok(CROP[o.crop]); }
    const e = see.event(s); if (e) { assert.ok(events.has(e.id)); assert.equal(e.options.length, 2); assert.ok(!/[{}]|undefined/.test(e.text + e.title + e.options.map((x) => x.label + x.hint).join())); }
    if (s.phase === 'rapport') { const rep = see.report(s); assert.equal(rep.goals.length, 3); assert.equal(rep.drops, rep.goals.filter((g) => g.done).length); }
  } });
});

test('Dagens torka is the same for everyone and can be shared', () => {
  const a = newGame({ mode: 'dagens', seed: 20270714 }), b = newGame({ mode: 'dagens', seed: 20270714 });
  assert.deepEqual(plain(a.p), plain(b.p)); assert.ok([5, 6].includes(see.fields(a).length));
  cmd.applyPlan(a, see.suggest(a));
  for (const s of [a, b]) { cmd.startWeek(s); while (s.phase === 'spel') advance(s, 5); assert.equal(s.phase, 'dagensklar'); }
  const good = see.daily(a), none = see.daily(b);
  assert.ok(good.score > 60 && good.score <= 100); assert.equal(none.score, 0); assert.match(good.share, /^Dagens torka, 14 juli\n[●○]{3} \d+ %/); assert.ok(!/[{}]/.test(good.share));
});
