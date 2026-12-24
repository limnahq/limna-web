// The one palette. Every sprite, tile and UI frame picks from these ramps, so
// art made by different hands still belongs to the same farm.
//
// Ramps go dark -> light and shift hue: shadows lean blue/plum, lights lean
// yellow. Never shade by just adding black or white.

export const PAL = {
  ink:      '#2a1a2e',                                                            // outlines, never pure black
  grass:    ['#1f4032', '#2f6138', '#48843c', '#69a644', '#93c453', '#c6df78'],
  dry:      ['#5b4a26', '#86692e', '#b18f3f', '#d2b557', '#e9d680', '#f7ecb0'],   // drought grass
  leaf:     ['#15302b', '#1f4c3c', '#2f6e45', '#4a934a', '#7bb858', '#b5da77'],
  pine:     ['#12262d', '#1a3d3d', '#275a4a', '#3f7a55', '#68a068'],
  soilDry:  ['#6f4634', '#93633f', '#b38252', '#cda06b', '#e2c08c'],
  soilWet:  ['#2b1a26', '#40262b', '#573431', '#70483a', '#8a5f47'],
  path:     ['#7d6148', '#a5855c', '#c7a877', '#dfc899', '#f0e0bb'],              // gravel
  asphalt:  ['#33344a', '#4a4c61', '#62657a', '#7e8294', '#a3a6b0'],
  wood:     ['#3a2030', '#5a3135', '#814a32', '#a96b3d', '#cf9652', '#eec27e'],
  falu:     ['#43152a', '#6d2033', '#9b3437', '#c45343', '#e3805c'],              // red barn paint
  white:    ['#565672', '#8587a0', '#b4b5c0', '#dcd8cf', '#f3ecdc', '#fffaf0'],   // whitewash, snow, clouds
  stone:    ['#3c3d55', '#5b5d74', '#7f8293', '#a6a8b0', '#cbcac8'],
  thatch:   ['#4c3a35', '#6f5641', '#947650', '#b8996a', '#d7bd8b'],
  tile:     ['#5a2333', '#8a3538', '#b9523f', '#dc7a4d', '#f0a469'],              // roof tiles
  straw:    ['#6e4b2a', '#a67b36', '#d4aa4b', '#f0d074', '#fcebaa'],
  water:    ['#10293b', '#184657', '#26697a', '#409a9d', '#77c8bc', '#c6efe0'],
  algae:    ['#1d3b2c', '#33602f', '#578536', '#86ab42', '#b9cf62'],
  mud:      ['#3b2a30', '#59423d', '#7b6050', '#a08468', '#c2a988'],              // exposed pond bed
  metal:    ['#2f3145', '#4d5168', '#757b90', '#a5abb8', '#d6d9dc', '#f6f6f2'],
  green:    ['#12332f', '#1b5546', '#2a7d58', '#4ba765', '#86cc78'],              // tractor
  blue:     ['#1a2448', '#26407a', '#3568a8', '#5595cc', '#93c6e2'],
  red:      ['#4a1230', '#7f1d38', '#b72f3c', '#df5548', '#f58e66'],
  orange:   ['#6b2a2c', '#a8452c', '#dd712f', '#f59f45', '#fccb75'],
  yellow:   ['#7a4a22', '#b87a26', '#e6ad30', '#f9d552', '#fdf09a'],
  pink:     ['#6b2850', '#a33f6b', '#d7668a', '#f097a6', '#fbcac7'],
  purple:   ['#2f2150', '#4c3478', '#74539f', '#a07fc2', '#cdb2df'],
  skin:     ['#7a4440', '#b06f55', '#dc9f77', '#f3c79c', '#fce3c3'],
  limna:    ['#102b2a', '#163a37', '#1d4743', '#2e6e6a', '#4f9a90', '#9fd0c4'],   // brand teal
  gold:     ['#8a6426', '#bd9238', '#e3c567', '#f4e19a'],                         // brand gold
  cream:    ['#c9b48c', '#e2d3b0', '#f2efe7', '#fbf8ef'],
  alarm:    ['#7e2c2a', '#c4553b', '#e58560'],
};

/** Ramp lookup that clamps: ramp('grass', 3). */
export function ramp(name, i) {
  const r = PAL[name];
  if (typeof r === 'string') return r;
  return r[Math.max(0, Math.min(r.length - 1, Math.round(i)))];
}

const cache = new Map();
/** '#rrggbb' or '#rrggbbaa' -> packed little-endian ABGR for ImageData Uint32 views. 0 = transparent. */
export function pack(c) {
  if (c == null || c === 0) return 0;
  if (typeof c === 'number') return c;
  let v = cache.get(c);
  if (v === undefined) {
    const h = c.slice(1);
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    const a = h.length >= 8 ? parseInt(h.slice(6, 8), 16) : 255;
    v = ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
    cache.set(c, v);
  }
  return v;
}

/** Mix two hex colours, t 0..1. For in-between tones only; prefer the ramps. */
export function mix(a, b, t) {
  const p = (c, i) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  const q = (i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t).toString(16).padStart(2, '0');
  return `#${q(0)}${q(1)}${q(2)}`;
}
