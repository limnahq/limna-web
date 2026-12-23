import { patchHtml } from '../js/patch.js';

const box = (html) => { const el = document.createElement('div'); el.innerHTML = html; return el; };
const ok = (cond, what) => { if (!cond) throw new Error(what); };

export const elements_that_are_still_there_are_kept = () => {
  const el = box('<p>1</p><button class="a">Spara</button>');
  const button = el.querySelector('button');
  patchHtml(el, '<p>2</p><button class="b">Spara</button>');
  ok(el.querySelector('button') === button, 'the button was replaced');
  ok(el.innerHTML === '<p>2</p><button class="b">Spara</button>', el.innerHTML);
};

export const what_comes_and_goes_follows_the_new_page = () => {
  const el = box('<p>1</p><p>2</p><b>x</b>');
  patchHtml(el, '<p>1</p><i>2</i>');
  ok(el.innerHTML === '<p>1</p><i>2</i>', el.innerHTML);
  patchHtml(el, '<p>1</p><i>2</i><p>3</p>');
  ok(el.innerHTML === '<p>1</p><i>2</i><p>3</p>', el.innerHTML);
};

export const settings_show_the_saved_value_and_other_fields_keep_the_typed_one = () => {
  const html = '<details><input data-path="a" value="3"><input name="email" value=""></details>';
  const el = box(html);
  el.querySelector('details').open = true;
  const [saved, other] = el.querySelectorAll('input');
  saved.value = 'abc';
  other.value = 'typed';
  patchHtml(el, html);
  ok(saved.value === '3', saved.value);
  ok(other.value === 'typed', other.value);
  ok(el.querySelector('details').open, 'the section was folded');
};
