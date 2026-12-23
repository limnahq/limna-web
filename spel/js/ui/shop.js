// Winter: the farm lies in snow behind, and this is the catalogue from the
// farmers' co-op. Everything can be undone until spring, so nobody has to be
// afraid of the buttons.

import { h, ikon, knapp, dialog, kr, ljud } from './screens.js';

const TAB_ICON = { vatten: 'droppe', maskiner: 'traktor', veta: 'sensor', garden: 'hus' };
// Icons per item id. Unknown ids fall back to the icon of their tab.
const ITEM_ICON = {
  djupdamm: 'damm', kantzon: 'alg', tradrida: 'vind', luftare: 'damm', brunn: 'droppe', tillstand: 'lapp',
  kanon2: 'kanon', maskin2: 'kanon', kanon: 'kanon', ramp: 'ramp', dropp: 'dropp', termos: 'kaffe', filter: 'dropp',
  boj: 'boj', pegel: 'pegel', markfukt: 'sensor', sensorer: 'sensor', sensor: 'sensor', prognos: 'moln', foresla: 'plan', forslag: 'plan',
  arrende: 'skylt', norr: 'skylt', sand: 'skylt', soder: 'skylt', mosse: 'skylt',
  katt: 'hjarta', hons: 'hjarta', bikupor: 'hjarta', butik: 'kr', flagga: 'hjarta', majstang: 'hjarta',
};
const iconFor = (tab, item) => item.icon || ITEM_ICON[item.id] || ITEM_ICON[item.id.split(/[-:_]/)[0]] || TAB_ICON[tab.id] || 'stjarna';

export function mount(root, game) {
  let d = null, tab = null, asking = null;                // asking = item id waiting for a field

  const see = () => game.sim.see.shop(game.state);
  const fieldName = (id) => game.sim.see.fields(game.state).find((f) => f.id === id)?.name || id;

  function buy(item, field) {
    const res = game.do('buy', item.id, field);
    if (res && res.ok === false) { say(res.reason || 'Det gick inte att köpa.'); return; }
    asking = null;
    ljud('kop');
    draw(item.id);
    say(`${item.name}${field ? ` till ${fieldName(field)}` : ''} är köpt. ${kr(see().kr)} kvar.`);
  }
  function undo(item) {
    const res = game.do('undoBuy', item.id);
    if (res && res.ok === false) { say(res.reason || 'Det gick inte att ångra.'); return; }
    ljud('klick');
    draw(item.id);
    say(`Köpet är ångrat. ${kr(see().kr)} kvar.`);
  }
  const say = (text) => { d?.saj(text); const n = d?.panel.querySelector('.butik-svar'); if (n) n.textContent = text; };

  function row(t, it) {
    const open = asking === it.id;
    const right = [];
    if (it.locked) right.push(h('span.vara-lage', ikon('las', 'pf-ikon-1'), it.locked));
    else if (it.bought) right.push(h('span.vara-lage.ja', ikon('bock', 'pf-ikon-1'), 'Köpt'), knapp('Ångra köp', () => undo(it), { attrs: { 'data-id': it.id, 'aria-label': `Ångra köp av ${it.name}` } }));
    else if (it.owned) right.push(h('span.vara-lage.ja', ikon('bock', 'pf-ikon-1'), 'Har du'));
    else {
      right.push(h('b.vara-pris.pf-siffra', kr(it.kr)));
      if (it.short) right.push(h('span.vara-lage', `Fattas ${kr(it.short)}`));
      else right.push(knapp('Köp', () => { if (it.perField) { asking = open ? null : it.id; draw(it.id); } else buy(it); },
        { gron: true, attrs: { 'data-id': it.id, 'data-primar': null, 'aria-label': `Köp ${it.name}, ${kr(it.kr)}`, 'aria-expanded': it.perField ? String(open) : null } }));
    }
    return h('li.vara' + (it.locked ? '.last' : it.owned || it.bought ? '.agd' : it.short ? '.dyr' : ''),
      h('span.pf-ruta.vara-ikon', ikon(iconFor(t, it), 'pf-ikon-2')),
      h('div.vara-text', h('h3', it.name), h('p', it.desc), it.effect && h('p.vara-effekt', effect(it.effect))),
      h('div.vara-kop', right),
      open && h('div.vara-falt', { role: 'group', 'aria-label': 'Välj fält' }, h('p', 'Vilket fält ska få slangarna?'),
        h('div', it.perField.map((f) => knapp(fieldName(f), () => buy(it, f)))),
        !it.perField.length && h('p', 'Alla dina fält har redan dropp.')));
  }
  /** "10 → 14 givor" with the new value emphasised. */
  const effect = (text) => {
    const m = text.split(/\s*→\s*/);
    return m.length === 2 ? [h('span', m[0]), ikon('hoger', 'pf-ikon-1'), h('span.pf-dold', 'blir'), h('b', m[1])] : h('b', text);
  };

  function draw(focusId = null) {
    if (!d) return;
    const s = see(), t = s.tabs.find((x) => x.id === tab) || s.tabs[0];
    tab = t.id;
    const p = d.panel;
    p.querySelector('.butik-kassa b').textContent = kr(s.kr);
    p.querySelector('.butik-flikar').replaceChildren(...s.tabs.map((x) => h('button.flik', {
      type: 'button', role: 'tab', id: `flik-${x.id}`, 'aria-selected': String(x.id === tab), 'aria-controls': 'butik-lista', tabindex: x.id === tab ? '0' : '-1',
      onclick: () => { tab = x.id; asking = null; ljud('klick'); draw(); p.querySelector(`#flik-${x.id}`).focus(); list.scrollTop = 0; },
    }, ikon(TAB_ICON[x.id] || 'stjarna', 'pf-ikon-2'), h('span', x.name))));
    const list = p.querySelector('#butik-lista');
    list.setAttribute('aria-labelledby', `flik-${tab}`);
    list.replaceChildren(h('ul', t.items.map((it) => row(t, it))));
    if (focusId) (list.querySelector('.vara-falt button') || list.querySelector(`[data-id="${focusId}"]`) || p.querySelector(`#flik-${tab}`)).focus({ preventScroll: true });
  }

  function show() {
    if (d) return;
    tab = asking = null;
    const { year } = game.sim.see.world(game.state);
    const panel = h('article.butik.pf-tra',
      h('header.butik-huvud',
        h('div', h('h2', { id: 'vin-h' }, 'Vinter'), h('p', `Dammen vilar och katalogen har kommit. Vad behöver gården till år ${year + 1}?`)),
        h('p.butik-kassa.pf-chip', ikon('kr', 'pf-ikon-1'), h('span.pf-dold', 'Du har '), h('b.pf-siffra', ''))),
      h('div.butik-flikar', {
        role: 'tablist', 'aria-label': 'Avdelningar',
        onkeydown: (e) => {
          const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
          if (!step) return;
          e.preventDefault();
          const all = [...panel.querySelectorAll('.flik')], i = all.indexOf(document.activeElement);
          all[(i + step + all.length) % all.length].click();
        },
      }),
      h('div.pf-dialog-kropp.butik-lista', { id: 'butik-lista', role: 'tabpanel', tabindex: '0' }),
      h('div.pf-dialog-fot', h('p.butik-svar', { 'aria-hidden': 'true' }), knapp('Till våren', () => { d.close(); d = null; game.do('nextYear'); }, { gron: true })));
    d = dialog({ name: 'butik', label: 'vin-h', panel, ljus: true });
    d.done.then(() => { d = null; });
    draw();
  }

  game.on('phase', (p) => { if ((p?.to ?? game.state?.phase) === 'vinter' && game.state) show(); });
  return { refresh() { draw(); } };
}
