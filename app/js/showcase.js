// The made-up farm as it looks in the phone on limna.se's front page. Its fields lie on an
// aerial photo kept on our own server, because satellite tiles would send every visitor's
// address to Esri. The photo is from Canterbury, New Zealand, not Skåne: sourced from LINZ,
// licensor Environment Canterbury, CC BY 4.0, colours adjusted. See _verktyg/bildkallor.md.

import { projector } from './map.js';

// Metres in the photo's own grid, whose top left corner is PHOTO.x, PHOTO.y.
const CENTRE = [745, 2715];
const PHOTO = { x: 100, y: 1900, w: 1350, h: 1600 };
const FIELDS = {
  f4: [[366, 2328], [788, 2192], [866, 2392], [444, 2527]],
  f1: [[446, 2541], [874, 2400], [958, 2604], [517, 2764]],
  f2: [[519, 2780], [962, 2618], [1066, 2852], [604, 3008]],
  f3: [[613, 3022], [1070, 2868], [1150, 3088], [664, 3238]],
};

/** The demo farm's settings with its fields moved onto the photo. */
export function phoneFarm(config) {
  const { lat, lon } = config.farm.location;
  const pr = projector(lat, lon);
  const place = ([x, y]) => pr.toLatLon([x - CENTRE[0], y - CENTRE[1]]);
  return {
    ...config,
    farm: { ...config.farm, photo: { ...PHOTO, x: PHOTO.x - CENTRE[0], y: PHOTO.y - CENTRE[1], href: 'bilder/demogard.webp' } },
    // The photo has no pond or wells, so they are shown under Vatten but not marked on the map.
    pond: { ...config.pond, location: null },
    wells: config.wells.map((w) => ({ ...w, location: null })),
    fields: config.fields.map((f) => (FIELDS[f.id] ? { ...f, polygon: FIELDS[f.id].map(place) } : f)),
  };
}
