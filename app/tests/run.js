// A tiny test runner: each file exports tests as { name: fn }. A test throws to fail.
const FILES = ['./soil.test.js', './weather.test.js', './edge.test.js', './num.test.js', './patch.test.js', './water.test.js', './crops.test.js', './store.test.js', './hjarna.test.js'];

const out = document.getElementById('out');
const lines = [];
let failed = 0;
let passed = 0;
for (const file of FILES) {
  const tests = await import(file);
  for (const [name, fn] of Object.entries(tests)) {
    try {
      await fn();
      passed++;
      lines.push(`<span class="ok">✓</span> ${name}`);
    } catch (err) {
      failed++;
      lines.push(`<span class="fail">✗ ${name}\n    ${String(err.message).replace(/</g, '&lt;')}</span>`);
    }
  }
}
lines.unshift(`<b class="${failed ? 'fail' : 'ok'}">${passed} gick igenom, ${failed} misslyckades</b>\n`);
out.innerHTML = lines.join('\n');
document.body.dataset.done = failed ? 'fail' : 'ok';
