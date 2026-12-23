// Updates a page in place instead of replacing it. Leaving a field saves it, and that happens
// in the middle of the press on the next field or button. If the page were rebuilt then, what
// is being pressed would be gone, and the press lost.

/** Make `el` show `html`, keeping every element that is still there. */
export function patchHtml(el, html) {
  const next = document.createElement('template');
  next.innerHTML = html;
  patchChildren(el, next.content);
}

function patchChildren(old, next) {
  const before = [...old.childNodes];
  const after = [...next.childNodes];
  after.forEach((node, i) => {
    const was = before[i];
    if (!was) old.append(node);
    else if (was.nodeType !== node.nodeType || was.nodeName !== node.nodeName) was.replaceWith(node);
    else if (node.nodeType !== Node.ELEMENT_NODE) {
      if (was.data !== node.data) was.data = node.data;
    } else patchElement(was, node);
  });
  before.slice(after.length).forEach((node) => node.remove());
}

function patchElement(was, node) {
  for (const { name } of [...was.attributes]) {
    if (name !== 'open' && !node.hasAttribute(name)) was.removeAttribute(name); // what is folded out stays out
  }
  for (const { name, value } of node.attributes) {
    if (was.getAttribute(name) !== value) was.setAttribute(name, value);
  }
  patchChildren(was, node);
  // Settings fields show the saved value. Others, like the login, keep what is being typed.
  if ('path' in was.dataset && was.value !== node.value) was.value = node.value;
}
