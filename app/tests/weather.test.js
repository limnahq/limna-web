import { placeFromNominatim } from '../js/weather.js';
import { et0Hargreaves } from '../js/sim.js';

const eq = (a, b) => {
  const [x, y] = [JSON.stringify(a), JSON.stringify(b)];
  if (x !== y) throw new Error(`${x} != ${y}`);
};

export const place_name_is_the_village_with_its_municipality = () => {
  eq(placeFromNominatim({ address: { hamlet: 'Sjöstorp', village: 'Dalby', municipality: 'Lunds kommun' } }), { name: 'Dalby', municipality: 'Lunds kommun' });
  eq(placeFromNominatim({ address: { town: 'Höör', municipality: 'Höörs kommun' } }), { name: 'Höör', municipality: null });
  // Only the farm and the municipality: name the municipality, once.
  eq(placeFromNominatim({ address: { farm: 'Beragården', municipality: 'Lunds kommun' } }), { name: 'Lunds kommun', municipality: null });
  eq(placeFromNominatim({ address: {} }), null);
  eq(placeFromNominatim(null), null);
};

export const evaporation_depends_on_the_farms_latitude = () => {
  const doy = 190; // early July
  const skane = et0Hargreaves(12, 24, 55.7, doy);
  const norrland = et0Hargreaves(12, 24, 63.8, doy);
  if (!(skane > 0 && norrland > 0)) throw new Error('ET0 must be positive');
  if (Math.abs(skane - norrland) < 0.05) throw new Error(`latitude should matter: ${skane} vs ${norrland}`);
};

export const evaporation_is_a_number_north_of_the_arctic_circle = () => {
  for (const doy of [172, 355]) {
    const v = et0Hargreaves(5, 15, 68.0, doy); // Kiruna, midnight sun and polar night
    if (!Number.isFinite(v)) throw new Error(`ET0 was ${v} on day ${doy}`);
  }
};
