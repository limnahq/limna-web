// Interface icons and frames.
//
// icon(name)  -> 16 x 16 canvas, cached. Show it at whole multiples only:
//                canvas/img { width: 32px; height: 32px; image-rendering: pixelated }
//                (a canvas can sit in ONE place in the DOM: clone with iconUrl(name) or copy it)
// iconUrl(name) -> data URL of the same picture, for <img> and CSS.
// frame(name) -> data URL (PNG, 24 x 24, 8 px slices) for border-image. In CSS, at 2x:
//
//   .panel {
//     border: 16px solid transparent;                       /* 8 px slice x 2 */
//     border-image: var(--f-papper) 8 fill / 16px repeat;   /* --f-papper: url(<frame('papper')>) */
//     image-rendering: pixelated;
//   }
//   papper, tra                                 edges and centre tile every 8 px: use `repeat` (or `round`)
//   knapp, knapp-ned, knapp-gron, chip, ruta    even along every edge: use `stretch`
//
//   For low buttons a thinner border works too, since the corner detail stays inside
//   the outer 5 px: border-image: var(--f-knapp) 5 fill / 10px stretch.
//   FRAME_SLICE holds the slice per name. Text: PAL.ink on papper, knapp, knapp-ned,
//   chip and ruta; cream on tra and knapp-gron.

import { Px, makeCanvas } from './px.js';
import { PAL, mix } from './palette.js';
import { producePx, CROPS } from './crops.js';

const { water, wood, leaf, yellow, orange, red, metal, limna, cream, purple, algae, white, straw, stone, blue, path } = PAL;

/** Letters used by the drawings below. Space and '.' are see-through. */
const L = {
  X: PAL.ink,
  0: water[0], 1: water[1], 2: water[2], 3: water[3], 4: water[4], 5: water[5],
  a: wood[1], b: wood[2], c: wood[3], d: wood[4], e: wood[5],
  f: leaf[1], g: leaf[2], h: leaf[3], j: leaf[4], k: leaf[5],
  n: yellow[0], y: yellow[1], u: yellow[2], i: yellow[3], o: yellow[4],
  q: orange[1], r: orange[2], t: orange[3], p: orange[4],
  R: red[1], S: red[2], T: red[3], U: red[4],
  l: metal[1], m: metal[2], v: metal[3], w: metal[4], z: metal[5],
  A: limna[2], B: limna[3], C: limna[4], D: limna[5],
  H: cream[0], E: cream[1], F: cream[2], G: cream[3],
  s: white[1], x: white[2], V: white[3], W: white[5],
  J: purple[2], K: purple[3], M: algae[1], N: algae[2], O: algae[3], P: algae[4],
  Q: straw[2], Y: straw[3], Z: straw[1],
};

// Art is at most 14 x 14 and lands on (1, 1), so the outline always fits.
// after: drawn on top once the outline is there (steam, rain, rays), at (0, 0).
const ART = {
  droppe: { rows: [
    '......44......', '......44......', '.....4544.....', '.....4543.....', '....445433....', '....454433....', '...44544333...',
    '..4454443332..', '..4554443332..', '..4554433322..', '..4444333322..', '..3433333222..', '...33332222...', '....222222....'] },
  'droppe-tom': { rows: [
    '......HH......', '......HH......', '.....HEEH.....', '.....HEEH.....', '....HEEEEH....', '....HEEEEH....', '...HEEEEEEH...',
    '..HEEEEEEEEH..', '..HEEEEEEEEH..', '..HEEEEEEEEH..', '..HEEEEEEEEH..', '..HHEEEEEEHH..', '...HHEEEEHH...', '....HHHHHH....'] },
  kaffe: { rows: [
    '', '', '', '', '.GGGGGGGGE....', '.GabbbbbaEFF..', '.GGaaaaaEE.FE.', '.GGGFFFFEE..E.', '.GDDDCCCBE.EE.', '.GGGFFFFEEEE..', '.GGFFFFFEE....', '..GFFFFEE.....', 'GGFFFFFEEEHH..', '.HHHHHHHHHH...'],
    after: { rows: ['', '....s.....s....', '.....s...s.....', '....s.....s....', '....s.....s....'], map: { s: stone[2] } } },
  'kaffe-tom': { rows: [
    '', '', '', '', '.HHHHHHHHH....', '.HssssssxHHH..', '.HHxxxxxHH.HH.', '.HEEEHHHHs..s.', '.HEEEHHHHs.ss.', '.HEEHHHHHsss..', '.HEEHHHHss....', '..HEHHHss.....', 'HHHHHHHsssss..', '.ssssssssss...'] },
  sol: { draw(p) {
    p.ellipse(8, 8, 4.4, 4.4, (a, b) => { const k = -a - b; return k > 0.75 ? yellow[4] : k > -0.55 ? yellow[3] : yellow[2]; });
    p.outline(yellow[0]);
    for (const [x, y, w, h] of [[7, 0, 2, 2], [7, 14, 2, 2], [0, 7, 2, 2], [14, 7, 2, 2], [2, 2, 2, 2], [12, 2, 2, 2], [2, 12, 2, 2], [12, 12, 2, 2]]) p.rect(x, y, w, h, (i, j) => (i + j ? orange[2] : orange[3]));
  } },
  moln: { rows: ['', '', '......WWWW....', '....WWWWWWV...', '...WWWWWWWVW..', '...WWWWWWVWWV.', '.WWWWWWWWWWWV.', 'WWWWWWWWWWWVVV', 'WWVWWWWWVWWVVx', 'VWWVVWWVVVVVxx', '.VVVVVVVVVxx..'] },
  regn: { rows: ['.....xxxx.....', '...xxVVVxx....', '..xVVVVVxxx...', '.xVVVVVxVVxx..', 'xVVVVVVVVVxxs.', 'xxVVxxVVxxxss.', '.sxxxxxxxsss..'],
    after: { rows: ['', '', '', '', '', '', '', '', '', '...3....3....', '..23...23...3', '..2....2...23', '.....3.....2.', '....23...3...', '....2...23...', '........2....'], map: {} } },
  aska: { rows: ['.....llll.....', '...llmmmll....', '..lmmmmmlll...', '.lmmmmmlmmll..', 'lmmmmmmmmmlll.', 'llmmllmmlllll.', '.llllllllll...', '.....oii......', '....oii.......', '...oiiiu......', '.....iu.......', '....iu........', '....u.........'] },
  vind: { rows: ['.....555......', '....5...5.....', '........5.....', '55555555......', '..............', '..........444.', '.........4...4', '.............4', '4444444444444.', '..............', '..............', '..3333333.....', '.........3....', '.......33.....'] },
  mane: { rows: ['.....ooo......', '...ooio.......', '..ooii........', '.ooii.........', '.oiii.........', 'ooiiu.........', 'oiiii.........', 'oiiiuu........', 'oiiiiu.....o..', '.iiiiiuu.uoi..', '.uiiiiiiiiiu..', '..uiiiiiiiu...', '...uuiiiuu....', '.....uuu......'] },
  boj: { rows: ['......v.......', '......T.......', '......v.......', '...lmmmmml....', '..l9808980l...', '...GGGGGFE....', '..GGGGGGFFE...', '..GGGGGFFFE...', '.CDDDCCCCBBB..', '.CDCCCCCBBBA..', '.BCCCCBBBBAA..', '34.BBBBBAA.43.', '.334444444433.', '..2233333322..'], map: { 9: blue[3], 8: blue[2], 0: blue[1] } },
  pegel: { rows: ['....GGGGGF....', '....GTTTFE....', '....GFFFFE....', '....GTTFFE....', '....GFFFFE....', '....GTTTFE....', '....GFFFFE....', '....GTTFFE....', '....GFFFFE....', '.34.GTTTFE.43.', '3443455443334.', '23333333333332', '.222332222222.', '...22222222...'] },
  sensor: { rows: ['......kj......', '.....kjjh.....', '....GGGGGE....', '....GDCCBE....', '....GGGGFE....', '....EEEEEH....', '......wv......', 'dddcccwvcccbbb', 'bbcbbbwvbbbbab', '.bbabbwvbbaab.', '..bbbawvabbb..', '...abbwvbbb...', '....aawmaa....', '......m.......'] },
  kr: { rows: ['....iiiiii....', '..iioooooiuu..', '.iooiiiiiiuuy.', '.ioinuiunniuy.', 'ioiinuinuiiuuy', 'ioiinunuiiiuuy', 'ioiinnniiiiuuy', 'ioiinunuiiiuuy', 'ioiinuinuiiuuy', 'iiiinuiinuiuuy', '.iiinuiinuuuy.', '.uiiiiiiiuuyy.', '..uuuuuuuyyy..', '....yyyyyy....'] },
  stjarna: { rows: ['......oi......', '......oi......', '.....ooii.....', '.....oiiu.....', 'ooooooiiiiiiuu', '.oooiiiiiiiuu.', '..oiiiiiiiuu..', '...iiiiiiuu...', '...oiiiiiuu...', '..ooiiiiiuuy..', '..oiiiuuuuuy..', '.oiiuu..yuuuy.', '.iuu......yyy.'] },
  lie: { rows: ['..zzwww....d..', '.zwwvvvww.dc..', 'zwv....vwwdc..', 'wv.......vdc..', 'v........dcb..', '.........dc...', '........dc....', '.....cb.dc....', '......cddb....', '.......dc.....', '......dcb.....', '......dc......', '.....dcb......', '.....cb.......'] },
  traktor: { rows: ['', '...hhhhhh.....', '...h55h4h..m..', '...h54h4h..m..', '...h44h4h..m..', '..jjjhhhjjjjj.', '..jhhhhhhhhhg.', '.llllhhhhhigg.', 'lmmmmlhhhhhgg.', 'lmiimllgglllg.', 'lmiimllgllmll.', 'lmmmml..lmiml.', '.llll...lmmml.', '.........lll..'], map: { h: PAL.green[3], j: PAL.green[4], g: PAL.green[2] } },
  kanon: { rows: ['..............', '..............', '.......ww.....', '......wwv.....', '.....wwvm.....', '....TTvm......', '...TTSm.......', '...lTSl.......', '...lmml.......', '.hhhhhhhhh....', '.hhhhhhhhhgg..', 'lll.gg.lll....', 'lml....lml....', 'lll....lll....'],
    after: { rows: ['...........33...', '.........33..33.', '...............3', '...........33..3', '.............3..', '..............3.', '..............3.'], map: {} } },
  ramp: { rows: ['..............', '......wv......', '......wv......', 'zzzzzzzwwwwwww', 'vvvvvvvmmmmmmm', '.l..l.wv.l..l.', '......wv......', '......wv......', '......wv......', '....hhhhhg....', '...lllhglll...', '...lml..lml...', '...lll..lll...'],
    after: { rows: ['', '', '', '', '', '', '', '..3..3....3..3..', '..3..3....3..3..', '................', '..3..........3..', '..3..........3..'], map: {} } },
  dropp: { rows: ['.....kj..jh...', '.....jjkjhh...', '......jjh.....', '.......g......', 'llllllllllllll', 'mvvmvvmvvmvvml', 'mmmmmmmmmmmmml', '..ll....ll....', '..............', '..4.....4.....', '.454...454....', '.443...443....', '.332...332....'] },
  damm: { rows: ['..........b...', '..j......cb...', '..jh..j..cb...', '...h.jh..h....', '...hhh...h....', '..33333333h...', '.3444433333h..', '344554443333..', '3455444433332.', '33444433343322', '.3333343333322', '..222333333222', '....22222222..'] },
  alg: { rows: ['', '......PP......', '....PPOON.....', '...POOONNN....', '..PPOONNOPP...', '.POONNNPOONN..', '.OONNPPOONNNM.', 'OONNPOOONNNMM.', '3NMNOONNNMMM33', '33MMMNNMMMM334', '433334433344..', '.3344433333...', '...3333333....'] },
  lacka: { rows: ['', 'vv..........vv', 'wvmvvvmvvvmvwm', 'zwwwwXwwwwwwwm', 'wvvvXvXvvvvvvm', 'vmmmmXmmmmmmml', 'll...4......ll', '....454.......', '....443...4...', '....332..454..', '.........443..', '..5......332..', '.4433333333...', '.32222222222..'] },
  varning: { rows: ['......ii......', '.....oiiu.....', '.....oiiu.....', '....oiiiiu....', '....oiXXiu....', '...oiiXXiiu...', '...oiiXXiiu...', '..oiiiXXiiiu..', '..oiiiXXiiiu..', '.oiiiiiiiiiiu.', '.oiiiiXXiiiiu.', 'oiiiiiXXiiiiuu', 'uuuuuuuuuuuuuy'] },
  lapp: { rows: ['......TU......', '.....STTU.....', '.GGGGGSTGGGG..', '.GFFFFFRFFFE..', '.GFsssssssFE..', '.GFFFFFFFFFE..', '.GFssssssFFE..', '.GFFFFFFFFFE..', '.GFsssssFFFE..', '.GFFFFFFFiiE..', '.GFsssFFiiiu..', '.GFFFFFFFiuE..', '.GFFFFFFHEEH..', '.EEEEEEEHH....'] },
  tidning: { rows: ['', '.GGGGGGGGGGG..', '.GXXXXXXXXXGE.', '.GXFXFXFXXXGE.', '.GGGGGGGGGGGEE', '.GCCCCCGsssGEE', '.GCDCCBGFFFGEE', '.GBBCBBGsssGEE', '.GBBBBBGFFFGEE', '.GGGGGGGsssGEE', '.GsssssssssGEE', '.GGGGGGGGGGGEE', '.GEEEEEEEEEEEH', '..HHHHHHHHHHH.'] },
  plan: { rows: ['..ll.....ll...', '..zl.....zl...', 'CCzlCCCCCzlCB.', 'CDlCCCCCClCBB.', 'BBBBBBBBBBBBA.', 'GGGGGGGGGGGGE.', 'G33G33GEEGEEE.', 'G34G34GEEGEEE.', 'GGGGGGGGGGGGE.', 'GEEG33GEEG33E.', 'GEEG34GEEG34E.', 'GGGGGGGGGGGGE.', 'EEEEEEEEEEEEH.'] },
  paus: { rows: ['', '', '..GGGG..GGGG..', '..GFFE..GFFE..', '..GFFE..GFFE..', '..GFFE..GFFE..', '..GFFE..GFFE..', '..GFFE..GFFE..', '..GFFE..GFFE..', '..GFFE..GFFE..', '..GFFE..GFFE..', '..EEEH..EEEH..'] },
  spela: { rows: ['', '...GG.........', '...GGGG.......', '...GFFFGG.....', '...GFFFFFGG...', '...GFFFFFFFG..', '...GFFFFFFFFE.', '...GFFFFFFFE..', '...GFFFFFEE...', '...GFFFEE.....', '...GFEE.......', '...EE.........'] },
  fart1: { rows: ['', '', '....GG........', '....GGGG......', '....GFFFGG....', '....GFFFFFG...', '....GFFFFFFE..', '....GFFFFFE...', '....GFFFEE....', '....GFEE......', '....EE........'] },
  fart2: { rows: ['', '', '.GG....GG.....', '.GGGG..GGGG...', '.GFFFG.GFFFG..', '.GFFFFGGFFFFG.', '.GFFFFFGFFFFFE', '.GFFFFEGFFFFE.', '.GFFFE.GFFFE..', '.GFEE..GFEE...', '.EE....EE.....'] },
  fart4: { rows: ['', '', 'GG...GG...GG..', 'GFG..GFG..GFG.', 'GFFG.GFFG.GFFG', 'GFFFGGFFFGGFFF', 'GFFFEGFFFEGFFE', 'GFFE.GFFE.GFFE', 'GFE..GFE..GFE.', 'EE...EE...EE..'] },
  meny: { rows: ['', '.GGGGGGGGGGGG.', '.GFFFFFFFFFFE.', '.EEEEEEEEEEEH.', '..............', '.GGGGGGGGGGGG.', '.GFFFFFFFFFFE.', '.EEEEEEEEEEEH.', '..............', '.GGGGGGGGGGGG.', '.GFFFFFFFFFFE.', '.EEEEEEEEEEEH.'] },
  ljud: { rows: ['..............', '.....GF.......', '....GFF.......', '...GFFF.......', 'GGGFFFF.......', 'GFFFFFF.......', 'GFFFFFE.......', 'GFFFFFE.......', 'EEEFFFE.......', '...EFFE.......', '....EFE.......', '.....EE.......'],
    after: { rows: ['', '............X...', '.............X..', '..........X...X.', '...........X..X.', '...........X...X', '...........X...X', '...........X...X', '...........X...X', '...........X...X', '...........X..X.', '..........X...X.', '.............X..', '............X...'], map: {} } },
  'ljud-av': { rows: ['', '.....GF.......', '....GFF.......', '...GFFF.......', 'GGGFFFF.TT..TT', 'GFFFFFF..TTTT.', 'GFFFFFE...TT..', 'GFFFFFE..STTS.', 'EEEFFFE.SS..SS', '...EFFE.......', '....EFE.......', '.....EE.......'] },
  musik: { rows: ['.....CCCCCCCC.', '.....DDCCCCBB.', '.....CCCCBBBB.', '.....CB....CB.', '.....CB....CB.', '.....CB....CB.', '.....CB....CB.', '.....CB....CB.', '..DCCCB.DCCCB.', '.DCCCBB.CCCBB.', '.CCCBB..CBBB..', '..BBB.........'] },
  kryss: { rows: ['', '.UU......UT..', '.UTT....UTTS..', '..TTT..TTTS...', '...TTTTTTS....', '....TTTTS.....', '....TTTTS.....', '...TTTTTTS....', '..TTTS.TTTS...', '.TTTS...TTTS..', '.TTS.....TSS..', '..S.......S...'] },
  bock: { rows: ['', '............kj', '...........kjj', '..........kjjh', '.........kjjh.', '.kk.....kjjh..', 'kjjj...kjjh...', '.jjjj.kjjh....', '..hjjkjjh.....', '...hjjjh......', '....hhg.......', '.....g........'] },
  ner: { rows: ['', '.....GGFE.....', '.....GFFE.....', '.....GFFE.....', '.....GFFE.....', '.....GFFE.....', '.GGGGGFFEEEEE.', '..GFFFFFFFFE..', '...GFFFFFFE...', '....GFFFFE....', '.....GFFE.....', '......EE......'] },
  upp: { rows: ['', '......GG......', '.....GFFE.....', '....GFFFFE....', '...GFFFFFFE...', '..GFFFFFFFFE..', '.EEEEGFFEEEEE.', '.....GFFE.....', '.....GFFE.....', '.....GFFE.....', '.....GFFE.....', '.....EEEE.....'] },
  vanster: { rows: ['', '......GE......', '.....GFE......', '....GFFE......', '...GFFFE......', '..GFFFFGGGGGG.', '.GFFFFFFFFFFE.', '.EFFFFFFFFFFE.', '..EFFFFEEEEEE.', '...EFFFE......', '....EFFE......', '.....EFE......', '......EE......'] },
  hoger: { rows: ['', '......GG......', '......GFG.....', '......GFFG....', '......GFFFG...', '.GGGGGGFFFFG..', '.GFFFFFFFFFFE.', '.GFFFFFFFFFFE.', '.EEEEEEFFFFE..', '......GFFFE...', '......GFFE....', '......GFE.....', '......EE......'] },
  flytt: { rows: ['......TT......', '....TTUTTS....', '...TTGGGTSS...', '...TTGGFTSS...', '...STTTTSSR...', '....STTSSR....', '.....STSR.....', '......SR......', '..............', '.ii......ii...', 'iu........uii.', '.uy.ii.ii..uy.', '..uiuuyuuiiy..'] },
  las: { rows: ['....wwwwv.....', '...wv...vm....', '..wv.....vm...', '..wv.....vm...', '..wv.....vm...', '.ooiiiiiiiuu..', '.oiiiiiiiiuy..', '.oiiiXXiiiuy..', '.oiiiXXiiiuy..', '.oiiiiXiiiuy..', '.oiiiXXiiiuy..', '.iiiiiiiiuuy..', '.uuuuuuuyyyy..'] },
  fro: { rows: ['..GGGGGGGGGE..', '..EGEGEGEGEH..', '..CCCCCCCCCB..', '..CGGGGGGGFB..', '..CGkjGjkGFB..', '..CGjjhjjGFB..', '..CGGjhjGGFB..', '..CGGGhGGGFB..', '..CGbbhbbGFB..', '..CGGbbbGGFB..', '..CCCCCCCCBB..', '..BBBBBBBBBA..', '..............', '.Q..Q..Q......'] },
  dela: { rows: ['', '.........CCC..', '........CDCCB.', '........CCCBB.', '......FEBBBB..', '..CCCFFE.BB...', '.CDCCBE.......', '.CCCBB........', '..BBBFE.CCC...', '.....FFCDCCB..', '......ECCCBB..', '.......CBBBB..', '........BBB...'] },
  hjarta: { rows: ['', '..TTT....TTT..', '.TUUTT..TTTTS.', 'TUUTTTTTTTTTSS', 'TUTTTTTTTTTTSS', 'TTTTTTTTTTTTSS', 'STTTTTTTTTTSSR', '.STTTTTTTTSSR.', '..STTTTTTSSR..', '...STTTTSSR...', '....STTSSR....', '.....SSSR.....', '......SR......'] },
  hus: { rows: ['...........m..', '......YQ...m..', '.....YYQQ..m..', '....YYQQQQ.m..', '...YYQQQQQQm..', '..YYQQQQQQQQ..', '.YYQQQQQQQQQZ.', 'YYQQQQQQQQQQZZ', '.ZWWWWWWWWWVZ.', '..W44WTSW44V..', '..W43WTSW43V..', '..WWWWTSWWWV..', '..WWWWTSWWWV..', '..ssssRRssss..'] },
  skylt: { rows: ['......cb......', '.eeeeedddddc..', '.dddddddddddc.', '.dbbbdbbdbddcb', '.ddddddddddddb', '.dbbdbbbbdddc.', '.cccccccccccc.', '.bbbbbbbbbbb..', '......cb......', '......cb......', '......cb......', '......cb......', '..j...cb..k...', '..hj.jcbhjh...'] },
};
/** Every icon name, crops included. */
export const ICONS = [...Object.keys(ART), ...CROPS];

const memo = new Map();
export function icon(name) {
  if (memo.has(name)) return memo.get(name);
  let px;
  if (CROPS.includes(name)) px = producePx(name);
  else {
    const a = ART[name];
    if (!a) throw new Error(`No icon called "${name}"`);
    px = new Px(16, 16);
    if (a.draw) a.draw(px);
    else px.text(1, 1, a.rows, a.map ? { ...L, ...a.map } : L).outline();
    if (a.after) px.text(0, 0, a.after.rows, { ...L, ...a.after.map });
  }
  const c = px.toCanvas();
  memo.set(name, c);
  return c;
}
export function iconUrl(name) {
  const k = `url|${name}`;
  if (!memo.has(k)) memo.set(k, icon(name).toDataURL());
  return memo.get(k);
}

// ---- frames ----------------------------------------------------------------
export const FRAME_SLICE = { papper: 8, tra: 8, knapp: 8, 'knapp-ned': 8, 'knapp-gron': 8, chip: 8, ruta: 8 };
const N = 24, ink = PAL.ink;

/**
 * Rounded slab in rings: rings[0] is the outermost line. cut = how many pixels
 * are nibbled off the corners. fill(x, y) paints what is inside the rings.
 */
function slab(rings, cut, fill, y0 = 0, y1 = N - 1) {
  const px = new Px(N, N);
  for (let y = y0; y <= y1; y++) for (let x = 0; x < N; x++) {
    const dx = Math.min(x, N - 1 - x), dy = Math.min(y - y0, y1 - y);
    if (dx + dy < cut) continue;
    const d = Math.min(dx, dy, dx + dy - cut);
    const ring = rings[d];
    px.set(x, y, ring ? (typeof ring === 'function' ? ring(x, y, x < N - 1 - x, y - y0 < y1 - y, dx, dy) : ring) : fill(x, y));
  }
  return px;
}

/** Raised button: lit line on top, three pixel lip below. down = pressed: the face sits 2 px lower and the lip is gone. */
function button(hi, face, lo, lip, line, down) {
  const y0 = down ? 2 : 0;
  const px = slab([line], 2, () => face, y0, N - 1);
  const inside = (x, y) => px.has(x, y) && x > 0 && x < N - 1 && y > y0 && y < N - 1 && !(Math.min(x, N - 1 - x) + Math.min(y - y0, N - 1 - y) < 3);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (!inside(x, y)) continue;
    if (down) { if (y === y0 + 1 || y === y0 + 2) px.set(x, y, lo); else if (x === 1) px.set(x, y, lo); }
    else if (y >= N - 4) px.set(x, y, y === N - 4 ? line : y === N - 2 ? lip[1] : lip[0]);
    else if (y === 1) px.set(x, y, hi);
    else if (x === 1) px.set(x, y, hi);
    else if (y === N - 5 || x === N - 2) px.set(x, y, lo);
  }
  return px;
}

const FRAMES = {
  papper() {
    // period 8 along the edges, so nibbles and stains repeat cleanly
    const worn = (x, y, dx, dy) => (dx < dy ? y : x) % 8;
    const px = slab([
      ink,
      (x, y, l, t, dx, dy) => ([2, 3].includes(worn(x, y, dx, dy)) ? path[1] : path[2]),
      (x, y, l, t, dx, dy) => ([2, 3, 6].includes(worn(x, y, dx, dy)) ? path[3] : cream[1]),
      (x, y, l, t, dx, dy) => (worn(x, y, dx, dy) === 2 ? cream[1] : path[4]),
    ], 3, () => cream[2]);
    return px;
  },
  tra() {
    const grain = (x, y) => (y % 8 === 4 ? wood[1] : y % 8 === 5 ? mix(wood[2], wood[3], 0.3) : wood[2]);       // board seams
    const px = slab([
      ink,
      (x, y, l, t, dx, dy) => (dy <= dx ? (t ? wood[5] : wood[1]) : l ? wood[4] : wood[2]),
      (x, y, l, t, dx, dy) => (dy <= dx ? (t ? wood[4] : wood[2]) : l ? wood[3] : wood[3]),
      (x, y, l, t, dx, dy) => (dy <= dx ? (t ? wood[3] : wood[3]) : l ? wood[3] : wood[3]),
      (x, y, l, t, dx, dy) => (dy <= dx && !t ? wood[3] : wood[0]),
    ], 2, grain);
    // pegs in the corners
    for (const x of [2, N - 5]) for (const y of [2, N - 5]) {
      px.rect(x, y, 3, 3, wood[0]); px.set(x, y, wood[2]); px.rect(x, y, 2, 2, PAL.gold[1]); px.set(x, y, PAL.gold[3]); px.set(x + 1, y + 1, PAL.gold[0]);
    }
    return px;
  },
  knapp: () => button(cream[3], wood[5], wood[4], [wood[3], wood[2]], ink, false),
  'knapp-ned': () => button(cream[3], mix(wood[4], wood[5], 0.6), wood[3], [wood[3], wood[2]], ink, true),
  'knapp-gron': () => button(limna[5], limna[3], limna[2], [limna[2], limna[1]], limna[0], false),
  chip: () => slab([wood[1], (x, y, l, t, dx, dy) => (dy <= dx && !t ? cream[1] : cream[3])], 3, () => cream[2]),
  ruta: () => slab([(x, y, l, t, dx, dy) => (dy <= dx ? (t ? wood[3] : cream[3]) : l ? wood[4] : cream[1]), (x, y, l, t, dx, dy) => (t && dy <= dx ? path[2] : l && dx < dy ? path[3] : path[4])], 1, () => path[4]),
};
const framePx = (name) => { if (!FRAMES[name]) throw new Error(`No frame called "${name}"`); return FRAMES[name](); };
export function frame(name) {
  const k = `ram|${name}`;
  if (!memo.has(k)) memo.set(k, framePx(name).toCanvas().toDataURL('image/png'));
  return memo.get(k);
}

// ---- contact sheet ---------------------------------------------------------
/** A frame blown up to w x h the way border-image does it, for the studio. */
function stretched(name, w, h) {
  const src = framePx(name).toCanvas(), c = makeCanvas(w, h), g = c.getContext('2d'), tile = name === 'papper' || name === 'tra';
  const cuts = (n) => [[0, 8, 0, 8], [8, 8, 8, n - 16], [16, 8, n - 8, 8]];
  for (const [sy, sh, dy, dh] of cuts(h)) for (const [sx, sw, dx, dw] of cuts(w)) {
    if (!tile) { g.drawImage(src, sx, sy, sw, sh, dx, dy, dw, dh); continue; }
    for (let y = 0; y < dh; y += 8) for (let x = 0; x < dw; x += 8) g.drawImage(src, sx, sy, 8, 8, dx + x, dy + y, 8, 8);
  }
  return c;
}
export function catalog() {
  const flat = (img) => ({ img, ox: 0, oy: 0 });
  return [
    ...ICONS.map((n) => ({ name: `ikon ${n}`, sprite: flat(icon(n)) })),
    ...Object.keys(FRAMES).flatMap((n) => [{ name: `ram ${n}`, sprite: flat(framePx(n).toCanvas()) }, { name: `ram ${n} stor`, sprite: flat(stretched(n, 64, n === 'papper' || n === 'tra' ? 48 : 24)) }]),
  ];
}
