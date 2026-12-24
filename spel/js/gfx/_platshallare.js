import { Px, box } from './px.js';
import { PAL } from './palette.js';
/** Grey-box stand-in: a w x d tile box, h px high. */
export function placeholder(w, d, h, rampName = 'stone') {
  const px = new Px((w + d) * 16 + 4, (w + d) * 8 + h + 4), ox = d * 16 + 2, oy = h + 2, r = PAL[rampName];
  box(px, ox, oy, 0, 0, 0, w, d, h, { top: r[3], left: r[2], right: r[1] });
  px.outline();
  return px.sprite(ox + (w - d) * 8, oy + (w + d) * 4);   // anchored at the footprint's centre
}
