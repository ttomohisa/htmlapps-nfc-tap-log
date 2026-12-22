const { test } = require('node:test');
const assert = require('node:assert/strict');
const source = require('node:fs').readFileSync(require('node:path').join(__dirname, '../src/index.template.html'), 'utf8');
const header = source.match(/<header class="app-header">([\s\S]*?)<\/header>/)[1];
const help = source.match(/<dialog id="helpDialog"[\s\S]*?<\/dialog>/)[0];
test('the English brand keeps its language and typography when the interface language changes', () => {
  assert.match(header, /<h1\b(?=[^>]*id="brandName")(?=[^>]*lang="en")[^>]*>NFC Tap Log<\/h1>/);
  const rule = source.match(/\.brand-name \{([^}]*)\}/)[1];
  assert.match(rule, /font-family:/);
  assert.doesNotMatch(rule, /text-overflow:\s*ellipsis|overflow:\s*hidden/);
});
test('the processing badge is in the main introduction slot, outside the sticky header', () => {
  assert.doesNotMatch(header, /class="local-badge"/);
  assert.match(source, /<main class="main">\s*<div class="privacy-position">\s*<div class="local-badge">/);
});
test('storage and data-retention explanations are in Help rather than repeated on Home', () => {
  assert.doesNotMatch(source.match(/<section class="view" id="homeView"[\s\S]*?(?=<section class="view" id="createView")/)[0], /localCard|scopeCard|privacy-grid/);
  assert.match(help, /data-i18n="helpPrivacyBody"/);
  assert.match(help, /data-i18n="helpNoteStorage"/);
});
