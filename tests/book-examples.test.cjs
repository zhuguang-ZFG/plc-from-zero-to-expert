// Run the published recovery trace against the engine used in the browser.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { createRequire } = require('node:module');

test('published recovery example agrees with the browser state model', () => {
  const root = join(__dirname, '..');
  const text = readFileSync(join(root, 'manuscript/worked-examples.md'), 'utf8');
  const snippets = [...text.matchAll(/^~~~javascript\n([\s\S]*?)^~~~\s*$/gm)];
  assert.equal(snippets.length, 1);
  const run = new Function('require', snippets[0][1]);
  run(createRequire(join(root, 'book-example.cjs')));
});
