const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '../src/index.template.html'), 'utf8');
const extract = (name) => html.match(new RegExp('^      function '+name+'\\([^]*?^      }','m'))?.[0];
function resolve(mode, input, now) {
  const code = extract('resolveRecordPerformedAt'); assert.ok(code, 'date resolver exists');
  return vm.runInNewContext(code+'; resolveRecordPerformedAt(mode, input, new Date(fixed))', { Date, mode, input, fixed: now });
}
test('ordinary record keeps its actual instant; yesterday is previous local calendar date, including month/year boundaries', () => {
  const fixed = new Date(2026,0,1,0,5,30,421);
  assert.equal(resolve('now', '', fixed), fixed.toISOString());
  assert.equal(resolve('yesterday','',fixed), new Date(2025,11,31,0,5,30,421).toISOString());
  assert.equal(resolve('custom','2025-12-20T23:50',fixed),new Date(2025,11,20,23,50).toISOString());
});
test('custom local times reject empty, future, invalid calendar dates, unexpected formats and unknown modes', () => {
  const fixed = new Date(2026,4,1,20,30,15);
  for (const s of ['', '2026-05-01T20:31','2026-04-31T10:00','2025-02-29T01:01','2026-04-01T25:03','2026-04-01T01:04Z']) assert.equal(resolve('custom',s,fixed),null,s);
  assert.equal(resolve('unknown','',fixed),null);
  assert.equal(resolve('custom','2024-02-29T11:11',fixed),new Date(2024,1,29,11,11).toISOString());
});
test('a skipped daylight saving time is not silently shifted; yesterday uses the wall clock',()=> {
  const before=process.env.TZ;try {
    process.env.TZ='America/New_York';
    assert.equal(resolve('custom','2026-03-08T02:30',new Date(2026,2,10)),null);
    assert.equal(resolve('yesterday','',new Date(2026,2,8,9,0)),new Date(2026,2,7,9,0).toISOString());
  } finally { if (before === undefined) delete process.env.TZ; else process.env.TZ=before; }
});
