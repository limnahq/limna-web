// Avstånd (vägda rutor) mellan nod 0 = gården och nod 1..8 = fältens grindar, mätta på spelets riktiga vägar.
import { route, FIELDS, HOME } from '/home/user/limna-web/spel/js/data/map.js';
export const ID = FIELDS.map(f => f.id), RUTOR = FIELDS.map(f => f.rect.w * f.rect.h);
const P = [HOME, ...FIELDS.map(f => f.gate)];
export const LEN = P.map(a => P.map(b => a === b ? 0 : route(a, b).len));
if (process.argv[1]?.endsWith('karta.js')) { console.log('rutor', ID.map((x, i) => x + ':' + RUTOR[i]).join(' ')); console.log(['', 'hem0', ...ID].join('\t')); LEN.forEach((r, i) => console.log([i ? ID[i - 1] : 'HOME', ...r.map(x => x.toFixed(0))].join('\t'))); }
