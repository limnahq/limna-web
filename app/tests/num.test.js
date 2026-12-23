import { parseNum } from '../js/util.js';
import { logVolume } from '../js/views.js';

const same = (a, b, what) => { if (!Object.is(a, b)) throw new Error(`${what}: ${a}, expected ${b}`); };

export const numbers_are_read_with_comma_or_point = () => {
  same(parseNum('2,5'), 2.5, 'comma');
  same(parseNum('2.5'), 2.5, 'point');
  same(parseNum(' 1 200 '), 1200, 'thousands');
  same(parseNum('0'), 0, 'zero');
};

export const what_is_not_a_number_is_NaN = () => {
  for (const t of ['', ' ', ',', 'abc', '2,5,1', '1.200,5', '25 mm', '1e3']) same(parseNum(t), NaN, `"${t}"`);
};

export const the_logged_volume_needs_a_field_and_a_dose = () => {
  const fields = [{ id: 'a', areaHa: 10 }, { id: 'b', areaHa: 5 }];
  same(logVolume(fields, { fields: ['a'], mm: '' }), '', 'no dose');
  same(logVolume(fields, { fields: [], mm: '25' }), '', 'no field');
  if (!logVolume(fields, { fields: ['a'], mm: '2,5' }).includes('250 m³')) throw new Error('2,5 mm on 10 ha is 250 m³');
};
