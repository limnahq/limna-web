// Byter färg på luckorna i ritningarna. Utan skriptet är köket grönt och allt annat fungerar.
const farger = {
  gron: ['#55705f', '#7b9484', '#3a5043', '#4f6959', '#d9b777'],
  bla:  ['#4b647b', '#7189a0', '#324759', '#455d73', '#d9b777'],
  rod:  ['#8c4a3c', '#b0705f', '#642f25', '#834437', '#d9b777'],
  ljus: ['#d3d5cd', '#f1f2ec', '#6d736c', '#cccec6', '#6f552f'],
};
const namn = ['--front', '--front-ljus', '--front-mork', '--front-spegel', '--knopp'];
const falt = document.querySelector('.farger');
const satt = (id) => farger[id]?.forEach((v, i) => document.documentElement.style.setProperty(namn[i], v));
falt.addEventListener('change', (e) => satt(e.target.value));
satt(falt.querySelector('input:checked')?.value);
