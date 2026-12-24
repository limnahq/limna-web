# Module contract

Vanilla ES modules, no build step, no dependencies, no network calls. Everything under `spel/`.
Code and comments in English, everything the player reads in Swedish. Comments explain why, briefly.
Every file has ONE owner. Do not edit files you do not own; if you need a change, say so in your final report.
Nobody but the lead runs git. Dev server: http://localhost:8123/spel/ (already running, serves the repo root).
Screenshots: `node /tmp/claude-0/s/959465641085/scratchpad/shot.mjs '<path from repo root>' out.png [w] [h] [waitMs]` (prints console errors).
Contact sheet: `spel/tests/studio.html?m=<gfx module>&scale=4&f=<name filter>&bg=69a644` shows whatever `catalog()` returns: `[{name, sprite}]`.

## Files and owners
| Owner | Files |
|---|---|
| lead | `js/main.js`, `index.html`, `js/data/map.js`, `js/gfx/px.js`, `js/gfx/palette.js` |
| motorn | `js/sim/*`, `js/data/balance.js`, `tests/sim.test.js` |
| texter | `js/data/texts.js` |
| regissoren | `js/gfx/scene.js`, `js/gfx/camera.js`, `js/gfx/traffic.js`, `js/gfx/ambient.js`, `tests/scen.html`, `tests/mockworld.js` |
| marken | `js/gfx/terrain.js` |
| grodorna | `js/gfx/crops.js`, `js/gfx/icons.js` |
| byggmastaren | `js/gfx/buildings.js` |
| mekanikern | `js/gfx/vehicles.js` |
| skogvaktaren | `js/gfx/nature.js` |
| portrattoren | `js/gfx/people.js` |
| ljusmastaren | `js/gfx/fx.js` |
| ljudteknikern | `js/audio/audio.js` (+ `js/audio/*`) |
| planritaren | `js/ui/plan.js`, `js/ui/hud.js`, `js/ui/field.js`, `js/ui/tutorial.js`, `css/plan.css` |
| tryckaren | `js/ui/screens.js`, `js/ui/title.js`, `js/ui/shop.js`, `css/screens.css` |

## Projection, light, sprites
See the header of `js/gfx/px.js`. Tile = 32x16 art px, x down-right, y down-left, z up. Light from upper left.
Sprite = `{img, ox, oy, shadow?}`, anchored at the ground centre of the thing. Draw with `drawSprite(g, sprite, wx, wy)` where (wx, wy) = `iso(x, y, z)` in world pixels.
Only colours from `palette.js`. Outlines `PAL.ink`. Sprites are cached (memo), never built per frame. The whole art set must build in < 1.5 s on a phone: build lazily.
The world is drawn at art resolution into a small canvas and scaled up by an integer, so NO anti-aliasing, NO sub-pixel drawing, NO ctx.arc/strokes on sprites (Px only).

Directions: 0 = +x (down-right), 1 = +y (down-left), 2 = -x (up-left), 3 = -y (up-right).

## Ids
Fields: `hem` Storevång (lera), `stor` Fem tunnor (mo), `backe` Kaninbacken (sand), `pil` Snoken (mo) from the start. Lease: `norr` Prästajorden (lera), `sand` Mölleskiftet (sand), `soder` Tvisten (lera), `mosse` Kärralyckan (mull).
Crops: `korn` `morot` `potatis` `sallad` `beta` (and `raps` on the neighbour's field).
Machines: `kanon` `ramp`; `dropp` is fixed on a field.
Seasons for art: `sommar` (default), `vinter`.

## world (what the scene draws), produced by `see.world(state)` each frame
```js
{
  mode, year, week, night,           // week 0..3, night 0..6 (index of the day/night within the week)
  hour,                              // 0..24 float, clock time
  time,                              // hours since week start 05:00, float, monotonic within a week
  season: 'sommar' | 'vinter',
  weather: { rain: 0..1, wind: m/s, windDir: 1 | -1, cloud: 0..1, temp, storm: bool, fog: 0..1 },
  dryness: 0..1,                     // how yellow the landscape is
  river: 0..1,                       // flow
  riverOpen: bool,
  pond: { level: 0..1, algae: 0..1, filling: bool, leak: bool },
  buoy: bool, gauge: bool,           // Limna buoy in place, pegel in place
  finds: ['cykel','kanna','sten'],   // exposed when the level is low
  fields: [{ id, owned, crop: null | cropId, stage: 0..5, ripe: bool, blooming: bool,   // blooming = in its sensitive period
             dry: 0 | 1 | 2, moisture: 0..1, water: null | { p: 0..1 },  // p = progress of the run being watered now
             drip: bool, cut: 0..1 }],                                    // cut = share already harvested in the sweep
  tractors: [{ id, x, y, dir, moving, tow: null | 'kanon' | 'ramp', job: null | 'sa' | 'skorda' | 'flytt' }],
  machines: [{ id, kind: 'kanon' | 'ramp', x, y, dir, towed: bool, field: null | id, out: 0..1, spraying: bool }],
                                     // out = how far the cart is pulled out from the reel (1 at start, 0 when reeled in)
  neighbour: { crop, stage, dry, spraying: bool, out: 0..1 },
  owned: ['djupdamm','kantzon','tradrida','luftare','brunn','hons','bikupor','butik','flagga','majstang','katt', ...],
  dance: bool                        // midsummer eve party in the meadow
}
```

## sim API (`js/sim/index.js`), pure JS, runs in node, state is plain JSON
```js
newGame({ mode: 'kampanj' | 'dagens', seed, year })  -> state
advance(state, dtHours) -> events[]        // only in phase 'spel'; fixed inner step, deterministic for a seed
cmd.setCell(state, fieldId, night, mm, machineId?) -> { ok, reason? }   // mm 0/10/20/30, only nights not yet started
cmd.setOrder(state, night, machineId, fieldIds)
cmd.clearPlan(state); cmd.applyPlan(state, plan)      // plan = result of see.suggest
cmd.sow(state, fieldId, crop) -> { ok, reason? }      // in plan phase or while playing when the field is empty
cmd.harvest(state, fieldId) -> { ok, result: { crop, ton, kr, pct, top: bool, order: bool } }
cmd.setCut(state, fieldId, 0..1)                      // sweep progress, harvest() is called at 1
cmd.startWeek(state); cmd.chooseOrder(state, orderId); cmd.choose(state, 0 | 1) -> { text, effects }
cmd.buy(state, id, fieldId?) ; cmd.undoBuy(state, id) ; cmd.nextYear(state)
see.world(state), see.suggest(state) -> plan
save.dump(state) -> string ; save.load(string) -> state | null
```
Phases: `plan` (Monday, or player opened a new week) → `spel` → (`handelse` while an event waits) → `spel` → … → `plan` (next week) … after week 4: `rapport` → `vinter` → `nextYear` → `plan`. After year 5: `slut`. Dagens: `plan` → `spel` → `dagensklar`.

### see.* view models: the ONLY thing the UI reads. They never reveal what the player cannot know.
```js
see.hud(state) -> { year, yearName, week, month: 'juni', dayName: 'tis', hour, clock: '19:20', phase, kr, drops,   // drops = stars so far
                    pond: { exact: bool, givor, lo, hi, cap, word: 'ungefär halvfull', m3Text, trend: -1|0|1, level01, lo01, hi01, alarms: [{id, text}] },
                    coffee: { left, max }, wind: { now, windy: bool }, rain: bool, riverOpen: bool, now: 'Vattnar Storevång, 20 mm' | null, forecastChanged: bool }
see.fields(state) -> [{ id, name, soil, soilName, soilHint, owned, crop, cropName, weeksTotal, weeksLeft, stage, ripe, sensitive: null | {name: 'knölsättning', now: bool, inDays},
                        exact: bool, feel: 'Känns torr', pct: null | 0..100, hoursToDry: null | n, dry: 0|1|2, potential: null | 0..100, drip: bool,
                        order: null | {id, sender}, canSow: [{ crop, name, weeks, kr, seedKr, thirst: 1..3, note, disabled?: reason }] }]
see.plan(state) -> {
  nights: [{ i, label: 'mån', date, past: bool, now: bool, sky: 'sol'|'moln'|'regn'|'aska', temp, wind, windy, rainP: 0..100, rainMm: [lo, hi], sure: 0..1,
             rows: [{ machine, jobs: [{ field, mm, start, end, moveH, coffee: bool, late: bool }], hours, over: bool }],   // start/end = clock hours, 21..29+
             rest: bool, fillGivor, pondAfter: { givor, lo, hi, level01, short: bool }, locked: null | 'midsommar' }],
  cells: { [fieldId]: [{ mm, order, machine, tone: 'torr'|'grans'|'bra'|'blot', pct: null|n, waste: bool, sensitive: bool, ripe: bool, empty: bool }] },  // 7 per field, tone = forecast soil state the morning after
  coffee: { used, max }, warnings: [{ id, night?, field?, text }], machines: [{ id, kind, name }], canSuggest: bool }
see.paper(state) -> { title, lead, items: [{ head, body }], forecast: nights[] (as above), rival: { you, him }, tip }
see.orders(state) -> { open: [{ id, sender, who, text, crop, need: '2 skördar potatis, minst 70 %', by: 'vecka 4', kr, }], active: [{..., progress: '1 av 2', status }] }
see.event(state) -> null | { id, title, text, who, options: [{ label, hint }] }
see.report(state) -> { yearName, closing, ton, kr, m3, kgPerM3, drops: 0..3, goals: [{ text, done }], harvests: [{ field, crop, pct, kr, top, order }], rival, best }
see.shop(state) -> { kr, tabs: [{ id, name, items: [{ id, name, desc, kr, owned, bought, locked: null | 'Kommer år 3', short: null | n, perField: null | [fieldId], effect: '10 → 14 givor' }] }] }
see.ending(state) -> { tier: 'dalig'|'okej'|'lysande', text, extra, total }
see.daily(state) -> { score: 0..100, drops: 0..3, line, share }
```
### Events returned by advance (consumed by scene, audio, ui)
`{ type, ...data }` with type one of: `gryning` `skymning` `flytt` {field} `vatten-start` {field, mm} `vatten-slut` {field} `kaffe` {left} `torr` {field} `mogen` {field} `skordad` {field,...result} `regn-start` `regn-slut` `aska` `lacka` `alger` `an-stangd` `an-oppen` `fynd` {id} `prognos` `handelse` {id} `bestallning` {id, ok} `vecka-slut` `sasong-slut` `bil-blot`

## scene API (`js/gfx/scene.js`)
```js
const scene = createScene(canvas, { onTap(hit), onSweep(fieldId, cut01), onSweepEnd(fieldId), reduced: bool })
scene.frame(dtRealSeconds, world)        // update + draw. Handles DPR, integer zoom, resize.
scene.event(ev)                          // sim events -> particles, honks, small stories
scene.select(fieldId | null)             // pulsing outline
scene.setPlanRoute(list | null)          // [{ field, n }] dashed route with number flags, from machine's position
scene.setMarkers([{ field, icon, bounce }])   // floating 16x16 icons above fields (icons.js names)
scene.focus({ field } | { x, y } | { pond: true }, { zoom?, ms? })
scene.setInsets({ top, right, bottom, left })  // css px covered by panels: focus centres in what is left
scene.toScreen(x, y, z) -> { x, y }      // css px, for DOM bubbles
scene.say(target, text)                  // small speech bubble above a thing: 'garda' | 'bengt' | 'katt' | {x, y}
scene.zoomBy(f), scene.panBy(dx, dy)
hit = { type: 'falt', id } | { type: 'damm' } | { type: 'sak', id } | { type: 'granne' } | { type: 'mark', x, y }
```
Gestures: drag pans always, except when it starts on a ripe owned field: then it sweeps (harvest) and tiles under the finger are cut. Pinch/wheel zooms. Tap selects. Nothing on long press or double tap.

## game controller (`js/main.js`), passed to every UI module
```js
game = { state, sim: { cmd, see }, scene, audio, texts,
  speed, setSpeed(0|1|2|4), paused, hold(reason), release(reason),   // holds stack: any hold = time stands still
  do(name, ...args),        // runs sim.cmd[name], saves, refreshes UI, returns the result. UI never calls cmd directly.
  on(type, fn), emit(type, data),   // 'change' after any do(), 'event' for sim events, 'phase' when phase changes, 'tap' for scene hits
  start(mode), quit(), resume(), hasSave, reduced, settings: { ljud, musik, mindreRorelse } }
```
UI modules export `mount(root, game)` and return `{ refresh() }`. planritaren owns HUD/field/plan/tutorial, tryckaren owns full-screen dialogs. Both use the shared CSS variables and `.pf-*` frame classes from `css/screens.css` (owned by tryckaren), documented at the top of that file.

## UI look
Pixel frames from `icons.js`: `frame(name) -> data URL` for `border-image` 9-slice (names: `papper` `tra` `knapp` `knapp-ned` `knapp-gron` `chip` `ruta`), `icon(name) -> canvas 16x16`. Heading/number font "Pixelify Sans" (`spel/fonts/pixelify-latin.woff2`), body "Albert Sans" (`fonts/albert-latin.woff2`).
Colours from the palette: paper cream, wood brown, Limna teal, gold accent, tegelröd only for alarms.
Tap targets >= 44 css px. Works at 360x640 portrait, 740x360 landscape, 1440x900. `prefers-reduced-motion`. Dialogs trap and return focus. Canvas is aria-hidden; planning is fully usable by keyboard and screen reader.

Icon names (16x16): `droppe` `droppe-tom` `kaffe` `kaffe-tom` `sol` `moln` `regn` `aska` `vind` `mane` `boj` `pegel` `sensor` `korn` `morot` `potatis` `sallad` `beta` `raps` `kr` `stjarna` `lie` `traktor` `kanon` `ramp` `dropp` `damm` `alg` `lacka` `varning` `lapp` (order) `tidning` `plan` `paus` `spela` `fart1` `fart2` `fart4` `meny` `ljud` `ljud-av` `musik` `kryss` `bock` `ner` `upp` `vanster` `hoger` `flytt` `las` `fro` `dela` `hjarta` `hus` `skylt`.
