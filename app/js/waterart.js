// Pictures for the water cards: the pond and a well in section, drawn to the
// level the buoy measures. Colours come from the stylesheet (.wart__*).

const r1 = (x) => Math.round(x * 10) / 10;
const clamp01 = (x) => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0));

/**
 * The pond seen from the side: banks, a sloped bowl, water up to the level and the buoy on it.
 * @param share  level as a share of the depth when full (0–1)
 * @param minShare  the lowest level the pump can draw from, as a share of the depth
 */
export function pondArt(share, minShare = 0, { w = 440, h = 150 } = {}) {
  const top = h * 0.38;
  const bot = h * 0.92;
  const xl = w * 0.08, xr = w * 0.92, bl = w * 0.3, br = w * 0.7;
  const at = (s) => bot - (bot - top) * clamp01(s);
  const lvl = at(share);
  const k = (y) => (y - top) / (bot - top);
  const xa = xl + (bl - xl) * k(lvl);
  const xb = xr - (xr - br) * k(lvl);
  const min = at(minShare);
  const kmin = k(min);
  return `<svg class="wart" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect class="wart__sky" width="${w}" height="${h}"/>
    <path class="wart__soil" d="M0 ${r1(top)} H${r1(xl)} L${r1(bl)} ${r1(bot)} H${r1(br)} L${r1(xr)} ${r1(top)} H${w} V${h} H0Z"/>
    <rect class="wart__grass" y="${r1(top - 5)}" width="${r1(xl + 2)}" height="6"/>
    <rect class="wart__grass" x="${r1(xr - 2)}" y="${r1(top - 5)}" width="${r1(w - xr + 2)}" height="6"/>
    <path class="wart__water" d="M${r1(xa)} ${r1(lvl)} L${r1(bl)} ${r1(bot)} H${r1(br)} L${r1(xb)} ${r1(lvl)}Z"/>
    <path class="wart__bank" d="M${r1(xl)} ${r1(top)} L${r1(bl)} ${r1(bot)} H${r1(br)} L${r1(xr)} ${r1(top)}"/>
    <line class="wart__full" x1="${r1(xl)}" x2="${r1(xr)}" y1="${r1(top)}" y2="${r1(top)}"/>
    ${minShare > 0 ? `<line class="wart__min" x1="${r1(xl + (bl - xl) * kmin)}" x2="${r1(xr - (xr - br) * kmin)}" y1="${r1(min)}" y2="${r1(min)}"/>` : ''}
    <g transform="translate(${r1(w / 2)} ${r1(lvl)})"><rect class="wart__mast" x="-3" y="-22" width="6" height="14" rx="2"/><path class="wart__buoy" d="M-12 -8 H12 L8 2 H-8Z"/><rect class="wart__panel" x="-9" y="-26" width="18" height="4" rx="1"/></g>
  </svg>`;
}

/**
 * A well in section: ground, the casing down to the pump, water from the level down.
 * @param share  water over the pump as a share of the pump's depth (0–1)
 */
export function wellArt(share, { w = 440, h = 150 } = {}) {
  const g = h * 0.22;
  const bot = h * 0.94;
  const cx = w / 2;
  const sw = Math.min(46, w * 0.16);
  const pumpY = bot - 16;
  const lvl = pumpY - (pumpY - g - 6) * clamp01(share);
  const layers = [0.45, 0.65, 0.82].map((t) => `<line class="wart__layer" x1="0" x2="${w}" y1="${r1(g + (h - g) * t)}" y2="${r1(g + (h - g) * t)}"/>`).join('');
  return `<svg class="wart" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect class="wart__sky" width="${w}" height="${h}"/>
    <rect class="wart__soil" y="${r1(g)}" width="${w}" height="${r1(h - g)}"/>
    ${layers}
    <rect class="wart__grass" y="${r1(g - 5)}" width="${w}" height="6"/>
    <rect class="wart__shaft" x="${r1(cx - sw / 2)}" y="${r1(g - 10)}" width="${r1(sw)}" height="${r1(bot - g + 10)}"/>
    <rect class="wart__water" x="${r1(cx - sw / 2 + 1.5)}" y="${r1(lvl)}" width="${r1(sw - 3)}" height="${r1(Math.max(0, bot - lvl - 1))}"/>
    <line class="wart__pipe" x1="${r1(cx + 3)}" x2="${r1(cx + 3)}" y1="${r1(g - 10)}" y2="${r1(pumpY - 4)}"/>
    <rect class="wart__pump" x="${r1(cx - 7)}" y="${r1(pumpY - 4)}" width="14" height="16" rx="3"/>
    <path class="wart__buoy" transform="translate(${r1(cx - 9)} ${r1(lvl)})" d="M-6 -5 H6 L4 2 H-4Z"/>
  </svg>`;
}
