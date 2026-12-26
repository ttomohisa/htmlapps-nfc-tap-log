const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { test } = require('node:test');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../src/index.template.html'), 'utf8');
function fn(name) {
  const start = source.search(new RegExp(`^      (?:async )?function ${name}\\(`, 'm'));
  assert.notEqual(start, -1, `Missing ${name}`);
  const tail = source.slice(start);
  const next = tail.slice(1).search(/^      (?:async )?function \w+\(/m);
  return next < 0 ? tail : tail.slice(0, next + 1);
}
function sandbox(names, extra = {}) {
  const context = vm.createContext({ console: { error() {} }, ...extra });
  vm.runInContext(names.map(fn).join('\n'), context);
  return context;
}

test('CSV neutralizes formula prefixes including leading whitespace, without changing stored values', () => {
  const c = sandbox(['csvCell', 'createBackupDocument'], { APP_CONFIG: { slug: 'nfc-tap-log', version: '1.0.1' } });
  for (const value of ['=1+1', '+SUM(A1)', '-1+2', '@SUM(A1)', '\t=1+1', '\r=1+1', '  =1+1']) {
    const result = c.csvCell(value);
    assert.ok(result.startsWith("'") || result.startsWith('"\''), result);
  }
  assert.equal(c.csvCell('お掃除'), 'お掃除');
  assert.equal(c.csvCell('a,"b"'), '"a,""b"""');
  const items = [{ name: '=1+1' }], events = [{ note: '+SUM(A1)' }];
  assert.equal(c.createBackupDocument(items, events).items[0].name, '=1+1');
  assert.equal(events[0].note, '+SUM(A1)');
});

test('Export filenames preserve Unicode and normalize blank, traversal, reserved names and extensions', () => {
  const c = sandbox(['safeExportFilename']);
  for (const [input, ext, expected] of [
    ['台所の記録', 'csv', '台所の記録.csv'], ['weekly.CSV', 'csv', 'weekly.csv'],
    ['backup.json', 'json', 'backup.json'], ['photo.png', 'png', 'photo.png'],
    ['report.txt', 'csv', 'report.csv'], ['../../daily\\log', 'csv', 'daily_log.csv'],
    ['  ', 'json', 'backup.json'], ['<>:"/\\|?*\u0000', 'json', 'backup.json'],
    ['CON', 'json', '_CON.json'], ['name.  ', 'csv', 'name.csv']
  ]) assert.equal(c.safeExportFilename(input, ext, 'backup'), expected);
  assert.ok(c.safeExportFilename('記'.repeat(200), 'csv', 'backup').length <= 124);
});

function restoreSandbox() {
  const elements = new Map();
  const $ = id => {
    if (!elements.has(id)) elements.set(id, { textContent: '', checked: false, disabled: false, open: false, showModal() { this.open = true; }, close() { this.open = false; }, focus() {} });
    return elements.get(id);
  };
  const toasts = [], writes = [];
  const c = sandbox(['loadRestoreFile', 'closeRestoreDialog', 'applyRestore'], {
    $, tr: key => key, showToast: message => toasts.push(message), requestAnimationFrame: cb => cb(),
    validateBackupDocument: value => { if (!value.valid) throw Error('Invalid backup'); return value; },
    renderRestorePreview() {}, document: { querySelector: () => ({ value: 'merge' }) },
    mergeBackupRecords: async (items, events) => { writes.push({ items, events }); return { itemsAdded: items.length, eventsAdded: events.length }; },
    refreshHomeSummary: async () => {},
  });
  vm.runInContext('let pendingRestore = null; let restoreGeneration = 0; let restoreBusy = false; let homeSearchQuery = "";', c);
  return { c, $, toasts, writes, pending: () => vm.runInContext('pendingRestore', c) };
}
const backup = name => JSON.stringify({ valid: true, name, items: [], events: [] });
const file = (name, text) => ({ name, size: 100, text: () => Promise.resolve(text) });

test('Older successful restore reads cannot replace a newer selected file', async () => {
  const { c, pending } = restoreSandbox();
  let resolveOld;
  const old = c.loadRestoreFile({ name: 'old.json', size: 100, text: () => new Promise(r => resolveOld = r) });
  await c.loadRestoreFile(file('new.json', backup('new')));
  resolveOld(backup('old')); await old;
  assert.equal(pending().fileName, 'new.json');
});

test('Stale restore errors cannot clear the newer valid backup', async () => {
  const { c, pending, toasts } = restoreSandbox();
  let rejectOld;
  const old = c.loadRestoreFile({ name: 'old.json', size: 100, text: () => new Promise((_, r) => rejectOld = r) });
  await c.loadRestoreFile(file('new.json', backup('new')));
  rejectOld(Error('old read failed')); await old;
  assert.equal(pending()?.fileName, 'new.json');
  assert.deepEqual(toasts, []);
});

test('Cancel invalidates pending restore reads and oversized selections clear stale previews', async () => {
  const { c, pending, $ } = restoreSandbox();
  let resolveOld;
  const old = c.loadRestoreFile({ name: 'old.json', size: 100, text: () => new Promise(r => resolveOld = r) });
  c.closeRestoreDialog(); resolveOld(backup('old')); await old;
  assert.equal(pending(), null);
  assert.equal($('#restoreDialog').open, false);
  await c.loadRestoreFile(file('valid.json', backup('valid')));
  await c.loadRestoreFile({ name: 'large.json', size: 26 * 1024 * 1024 });
  assert.equal(pending(), null);
  assert.equal($('#restoreDialog').open, false);
});

test('Repeated Restore clicks apply a backup only once', async () => {
  const { c, writes } = restoreSandbox();
  await c.loadRestoreFile(file('valid.json', backup('valid')));
  await Promise.all([c.applyRestore(), c.applyRestore()]);
  assert.equal(writes.length, 1);
});

test('Header toggles name target languages and localizes language title', () => {
  assert.match(fn('applyLanguage'), /language === 'ja' \? 'EN' : 'JA'/);
  assert.match(fn('applyLanguage'), /languageButton.*\.title\s*=/);
  assert.match(source, /localBadge: '完全ローカル処理'/);
  assert.match(source, /localBadge: 'Fully local processing'/);
});

test('Every file export uses an editable filename with a fixed extension', () => {
  for (const id of ['csvFilename', 'jsonFilename', 'qrFilename']) assert.match(source, new RegExp(`id="${id}"`));
  assert.match(fn('exportHistoryCsv'), /safeExportFilename\(\$\('#csvFilename'\)\.value/);
  assert.match(fn('exportJsonBackup'), /safeExportFilename\(\$\('#jsonFilename'\)\.value/);
  assert.match(fn('saveQrCode'), /safeExportFilename\(\$\('#qrFilename'\)\.value/);
});

test('CSV and JSON exports use custom filenames and preserve complete backup records', async () => {
  const records = [{ id: 'item_0001', name: '=1+1', actionLabel: '掃除した', memo: 'fixture' }];
  const events = [{ id: 'event_0001', itemId: 'item_0001', performedAt: '2026-10-08T00:00:00.000Z', note: '+SUM(A1)' }];
  const downloads = [], exportCounts = [];
  const c = sandbox(['safeExportFilename', 'csvCell', 'exportHistoryCsv', 'createBackupDocument', 'exportJsonBackup'], {
    APP_CONFIG: { slug: 'nfc-tap-log', version: '1.0.1' }, Blob,
    $: id => ({ value: id === '#csvFilename' ? '台所.CSV' : 'weekly.json' }),
    getAllItems: async () => records, getAllEvents: async () => events,
    tr: key => key, showToast() {}, downloadBlob: (blob, filename) => downloads.push({ blob, filename }),
    markBackupDownloadInitiated: count => exportCounts.push(count)
  });
  await c.exportHistoryCsv(); await c.exportJsonBackup();
  assert.equal(downloads[0].filename, '台所.csv');
  assert.equal(await downloads[0].blob.text(), "item,action,date,note\r\n'=1+1,掃除した,2026-10-08T00:00:00.000Z,'+SUM(A1)\r\n");
  assert.equal(downloads[1].filename, 'weekly.json');
  const backup = JSON.parse(await downloads[1].blob.text());
  assert.deepEqual(backup.items, records); assert.deepEqual(backup.events, events);
  assert.deepEqual(exportCounts, [1], 'Only a JSON download updates the reminder baseline');
});

test('QR export captures its custom filename before asynchronous PNG generation', async () => {
  let finish;
  const field = { value: '台所QR.png' }, downloads = [];
  const c = sandbox(['safeExportFilename', 'saveQrCode'], {
    currentItem: { id: 'item_0001' }, $: () => field,
    document: { createElement: () => ({}) }, singleQrUrl: () => 'https://example.test/#fixture', drawQrCanvas() {},
    canvasToBlob: () => new Promise(r => finish = r),
    downloadBlob: (_, filename) => downloads.push(filename), tr: key => key, showToast() {},
  });
  const pending = c.saveQrCode(); field.value = 'another item'; finish({}); await pending;
  assert.deepEqual(downloads, ['台所QR.png']);
});

test('A newer malformed restore clears the previous valid preview without writing', async () => {
  const { c, pending, $, writes } = restoreSandbox();
  await c.loadRestoreFile(file('valid.json', backup('valid')));
  await c.loadRestoreFile(file('invalid.json', 'not json'));
  assert.equal(pending(), null); assert.equal($('#restoreDialog').open, false);
  await c.applyRestore(); assert.deepEqual(writes, []);
});

test('Replace cancellation preserves the selected backup and unlocks restore controls', async () => {
  const { c, $, pending } = restoreSandbox();
  let writes = 0;
  c.document.querySelector = () => ({ value: 'replace' });
  c.AppConfirm = { ask: async () => false };
  c.replaceAllRecords = async () => { writes++; };
  await c.loadRestoreFile(file('valid.json', backup('valid')));
  await c.applyRestore();
  assert.equal(writes, 0); assert.equal(pending().fileName, 'valid.json');
  assert.equal($('#restoreDialog').open, true); assert.equal($('#applyRestoreButton').disabled, false);
});

test('Backup validation rejects duplicate/orphan data while preserving valid format 1 backups', () => {
  const c = sandbox(['validIsoDate', 'normalizeBackupItem', 'normalizeBackupEvent', 'validateBackupDocument'], {
    APP_CONFIG: { slug: 'nfc-tap-log' }, ITEM_NAME_MAX: 60, ACTION_MAX: 40,
  });
  const value = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/maintenance-backup.json'), 'utf8'));
  const parsed = c.validateBackupDocument(value);
  assert.equal(parsed.items.length, 2); assert.equal(parsed.events.length, 2);
  assert.equal(parsed.items[0].name, '=1+1');
  assert.throws(() => c.validateBackupDocument({ ...value, items: [value.items[0], value.items[0]] }), /Duplicate item/);
  assert.throws(() => c.validateBackupDocument({ ...value, events: [{ ...value.events[0], itemId: 'missing_item' }] }), /Orphan/);
  assert.throws(() => c.validateBackupDocument({ ...value, formatVersion: 2 }), /version/);
});

test('Inline app scripts parse and runtime network remains blocked', () => {
  const built = source.replace('__APP_CONFIG_JSON__', '{}').replace('__BUILD_MANIFEST_JSON__', '{}').replace('__EMBEDDED_ASSET_BUNDLE_JSON__', '{}');
  for (const match of built.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)) new vm.Script(match[1]);
  assert.match(source, /connect-src 'none'/);
  assert.doesNotMatch(source, /<script[^>]+src=["']https?:/);
  assert.match(source, /ndef\.scan\(\{ signal: controller\.signal \}\)/);
});

test('A pending summary refresh cannot unlock a later restore write', async () => {
  const { c, $ } = restoreSandbox();
  let finishRefresh, finishSecondWrite, markRefreshEntered;
  const refreshEntered = new Promise(resolve => { markRefreshEntered = resolve; });
  let writeCount = 0, refreshCount = 0;
  c.mergeBackupRecords = async () => {
    writeCount++;
    if (writeCount === 2) await new Promise(resolve => { finishSecondWrite = resolve; });
    return { itemsAdded: 0, eventsAdded: 0 };
  };
  c.refreshHomeSummary = async () => {
    refreshCount++;
    if (refreshCount === 1) await new Promise(resolve => { finishRefresh = resolve; markRefreshEntered(); });
  };
  await c.loadRestoreFile(file('first.json', backup('first')));
  const first = c.applyRestore();
  await refreshEntered;
  await c.loadRestoreFile(file('second.json', backup('second')));
  const overlapping = c.applyRestore();
  assert.equal(writeCount, 1, 'Restore remains single-flight until its summary is finalized');
  finishRefresh(); await first; await overlapping;
  await c.loadRestoreFile(file('second.json', backup('second')));
  const second = c.applyRestore();
  await Promise.resolve(); await Promise.resolve();
  assert.equal($('#applyRestoreButton').disabled, true);
  await c.applyRestore(); assert.equal(writeCount, 2);
  finishSecondWrite(); await second;
  assert.equal($('#applyRestoreButton').disabled, false);
});

test('Header keeps only the title and controls; footer and Help carry the version', () => {
  const header = source.match(/<header class="app-header">([\s\S]*?)<\/header>/)[1];
  assert.doesNotMatch(header, /versionBadge|version-badge/);
  assert.match(header, /<h1[^>]*class="brand-name"/);
  assert.match(source, /id="footerVersion"/);
  assert.match(source, /class="about-icon"/);
  assert.match(source, /\.language-button\s*\{[^}]*min-width:\s*44px;[^}]*min-height:\s*44px;/);
  assert.match(source, /\.header-icon-button\s*\{[^}]*min-width:\s*44px;[^}]*min-height:\s*44px;/);
});

test('Recent records keep saved labels with fallback for legacy events', () => {
  const document = { createElement: () => ({ dataset: {}, children: [], setAttribute() {}, addEventListener() {}, append(...children) { this.children.push(...children); } }) };
  const c = sandbox(['makeRecentRow'], { document, formatDate: String });
  const item = { id: 'item_0001', name: 'New name', actionLabel: 'Replaced' };
  const event = { performedAt: '2026-12-22' };
  const labels = e => c.makeRecentRow(e, item).children[0].children.map(n => n.textContent);
  assert.deepEqual(labels({ ...event, itemName: 'Original', actionLabel: 'Cleaned' }), ['Original', 'Cleaned']);
  assert.deepEqual(labels(event), ['New name', 'Replaced']);
});

test('Opening a different tag clears only the previous item’s unsaved record note', async () => {
  const note = { value: 'Filter A only', focused: true, blur() { this.focused = false; } };
  const c = sandbox(['openItem'], { currentItemId: 'A', currentItem: {}, currentOpenSource: '', portableJustImported: false,
    portableLocalPreferred: false, currentEvents: [], $: () => note, clearGlobalError() {}, resetRecordDate() {}, getItem: async id => ({ id }),
    getEventsForItem: async () => [], renderDetail() {}, showView() {} });
  await c.openItem('A'); assert.equal(note.value, 'Filter A only'); assert.equal(note.focused, true);
  await c.openItem('B'); assert.equal(note.value, ''); assert.equal(note.focused, false);
});

test('New records capture historical item/action labels and CSV uses them after an item edit', async () => {
  const items = [{ id: 'item_0001', name: 'New name', actionLabel: 'Replaced' }];
  const events = [
    { id: 'event_0001', itemId: 'item_0001', itemName: 'Original name', actionLabel: 'Cleaned', performedAt: '2026-10-08T00:00:00.000Z', note: '' },
    { id: 'event_0002', itemId: 'item_0001', performedAt: '2026-10-09T00:00:00.000Z', note: '' }
  ];
  const downloads = [];
  const c = sandbox(['csvCell', 'safeExportFilename', 'exportHistoryCsv'], {
    Blob, getAllItems: async () => items, getAllEvents: async () => events,
    $: () => ({ value: 'history.csv' }), downloadBlob: blob => downloads.push(blob),
    showToast() {}, tr: value => value
  });
  await c.exportHistoryCsv();
  const csv = await downloads[0].text();
  assert.ok(csv.includes('Original name,Cleaned,2026-10-08T00:00:00.000Z'), csv);
  assert.ok(csv.includes('New name,Replaced,2026-10-09T00:00:00.000Z'), csv);
  assert.match(fn('recordCurrentItem'), /itemName: item\.name, actionLabel: item\.actionLabel/);
});

test('A new record and item timestamp are written through one IndexedDB transaction', async () => {
  const original = { id: 'A', name: 'Filter', actionLabel: 'Cleaned', memo: '', intervalDays: 3 };
  for (const [saved, expected] of [[original, 2], [{ ...original, name: 'Changed' }, 0], [undefined, 0]]) {
    const operations = [], transactions = [];
    const db = { transaction(names, mode) {
      transactions.push({ names: [...names], mode });
      const tx = { objectStore(name) { return {
        get(id) { assert.equal(id, 'A'); const req = { result: saved }; queueMicrotask(() => { req.onsuccess(); queueMicrotask(() => tx.oncomplete?.()); }); return req; },
        add(value) { operations.push(['add', name, value]); }, put(value) { operations.push(['put', name, value]); }
      }; } };
      return tx;
    } };
    const c = sandbox(['txDone', 'addRecordAndUpdateItem'], { db });
    const attempt = c.addRecordAndUpdateItem({ ...original, updatedAt: 'now' }, { id: 'event_0001' });
    if (expected) { await attempt; assert.equal(operations[1][2].updatedAt, 'now'); }
    else await assert.rejects(attempt, error => error.code === 'ITEM_STALE');
    assert.deepEqual(transactions, [{ names: ['items', 'events'], mode: 'readwrite' }]);
    assert.equal(operations.length, expected);
  }
});

test('Editing an item freezes missing legacy labels before changing item settings', async () => {
  const updates = [], puts = [], transactions = [];
  const legacy = { id: 'event_old', itemId: 'item_0001', performedAt: '2026-11-01T00:00:00.000Z' };
  const complete = { id: 'event_new', itemId: 'item_0001', itemName: 'Already saved', actionLabel: 'Previously saved' };
  const db = { transaction(names, mode) {
    transactions.push([...names]);
    const tx = { objectStore(name) {
      if (name === 'items') return { put(item) { puts.push(item); } };
      return { index() { return { openCursor() {
        const request = { onsuccess: null, result: null };
        const records = [legacy, complete];
        function deliver(index) {
          if (index === records.length) {
            request.result = null;
            request.onsuccess?.();
            queueMicrotask(() => tx.oncomplete?.());
            return;
          }
          request.result = {
            value: records[index],
            update(record) { updates.push(record); },
            continue() { queueMicrotask(() => deliver(index + 1)); }
          };
          request.onsuccess?.();
        }
        queueMicrotask(() => deliver(0));
        return request;
      } }; } };
    } };
    return tx;
  } };
  const c = sandbox(['txDone', 'saveItemAndSnapshotLegacyHistory'], { db, IDBKeyRange: { only: value => value } });
  const previous = { id: 'item_0001', name: 'Old name', actionLabel: 'Cleaned', intervalDays: 30 };
  await c.saveItemAndSnapshotLegacyHistory({ ...previous, actionLabel: 'Replaced' }, previous);
  assert.deepEqual(transactions, [['items', 'events']]);
  assert.equal(puts[0].actionLabel, 'Replaced');
  assert.equal(updates.length, 1);
  assert.equal(updates[0].itemName, 'Old name');
  assert.equal(updates[0].actionLabel, 'Cleaned');
});

test('Merge restore refuses conflicting item IDs before any database write', async () => {
  const existing = { id: 'item_0001', name: 'Filter', actionLabel: 'Cleaned', intervalDays: 30 };
  let writes = 0;
  const db = { transaction() { writes++; throw Error('Should not start a write transaction'); } };
  const c = sandbox(['mergeBackupRecords'], {
    db, getAllItems: async () => [existing], getAllEvents: async () => []
  });
  await assert.rejects(
    c.mergeBackupRecords([{ ...existing, actionLabel: 'Replaced' }], []),
    error => error.code === 'BACKUP_ITEM_CONFLICT'
  );
  assert.equal(writes, 0);
  assert.match(fn('applyRestore'), /BACKUP_ITEM_CONFLICT/);
});

test('Backup format 1 keeps optional historical labels and rejects invalid labels', () => {
  const c = sandbox(['validIsoDate', 'normalizeBackupItem', 'normalizeBackupEvent', 'validateBackupDocument'], {
    APP_CONFIG: { slug: 'nfc-tap-log' }, ITEM_NAME_MAX: 60, ACTION_MAX: 40
  });
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/maintenance-backup.json'), 'utf8'));
  const legacy = c.validateBackupDocument(data);
  assert.equal(Object.hasOwn(legacy.events[0], 'actionLabel'), false);
  data.events[0].itemName = 'Past label';
  data.events[0].actionLabel = 'Cleaned';
  const parsed = c.validateBackupDocument(data);
  assert.equal(parsed.events[0].itemName, 'Past label');
  assert.equal(parsed.events[0].actionLabel, 'Cleaned');
  assert.throws(() => c.validateBackupDocument({ ...data, events: [{ ...data.events[0], actionLabel: 'x'.repeat(41) }] }), /Invalid event action/);
});

test('Intervals use local calendar days and opened tabs recognize tag hash navigation', () => {
  const c = sandbox(['daysBetween']);
  assert.equal(c.daysBetween(new Date(2026, 10, 15, 0, 5), new Date(2026, 10, 14, 23, 55)), 1);
  assert.equal(c.daysBetween(new Date(2026, 10, 15, 0, 5), new Date(2026, 10, 15, 0, 1)), 0);
  assert.equal(c.daysBetween(new Date(2026, 10, 14), new Date(2026, 10, 15)), 0);
  assert.match(fn('bindUi'), /addEventListener\('hashchange'/);
  assert.match(fn('bindUi'), /importPortableFromHash\(\)/);
});


test('Release workflow only publishes merged PR versions with built standalone assets', () => {
  const workflow = fs.readFileSync(path.join(__dirname, '../.github/workflows/release-on-merge.yml'), 'utf8');
  assert.match(workflow, /pull_request:\s*\n\s*types:\s*\[closed\]/);
  assert.match(workflow, /pull_request\.merged == true/);
  assert.match(workflow, /pull_request\.base\.ref == 'main'/);
  assert.match(workflow, /contents:\s*write/);
  assert.match(workflow, /scripts\/check-repository\.ps1/);
  assert.match(workflow, /app\.config\.json/);
  assert.match(workflow, /gh release view \$tag/);
  assert.match(workflow, /gh release create \$tag/);
  assert.match(workflow, /dist\/index\.html#nfc-tap-log\.html/);
  assert.match(workflow, /dist\/index\.self-extract\.html#nfc-tap-log\.self-extract\.html/);
});

test('Phone layouts prioritize transfer actions and collapse filename/deletion controls', () => {
  assert.match(source, /\.local-badge \{ display: none; \}/);
  assert.match(source, /<details class="data-options" id="dataExportOptions">/);
  assert.match(source, /<details class="data-danger-details" id="dataDangerDetails">/);
  assert.match(source, /id="exportCsvButton"/);
  assert.match(source, /id="exportJsonButton"/);
  assert.match(source, /id="restoreJsonButton"/);
  assert.match(source, /id="deleteAllDataButton"/);
  assert.match(source, /dataBackupTitle: '記録を保存'/);
  assert.match(source, /dataRestoreTitle: 'Restore a backup'/);
});


test('Backup reminder starts after 10 records or 30 days, not on an empty or fresh history', () => {
  const now = Date.UTC(2026, 10, 15, 0, 0);
  let stored = null;
  const c = sandbox(['readBackupReminderState', 'getBackupReminderStatus'], {
    storageKeys: { backupReminder: 'test:backup' },
    readStorage: () => stored
  });
  vm.runInContext('const BACKUP_REMINDER_DAYS = 30, BACKUP_REMINDER_EVENTS = 10, MS_PER_DAY = 86400000; let backupReminderDismissedThisSession = false;', c);
  const event = (createdAt = new Date(now).toISOString()) => ({ createdAt });
  assert.equal(c.getBackupReminderStatus([], now), null);
  assert.equal(c.getBackupReminderStatus(Array(9).fill(event()), now), null);
  assert.equal(c.getBackupReminderStatus(Array(10).fill(event()), now).key, 'backupReminderNoExport');
  assert.equal(c.getBackupReminderStatus([event(new Date(now - 31 * 86400000).toISOString())], now).key, 'backupReminderNoExportAge');
  assert.equal(c.getBackupReminderStatus([event(new Date(now + 31 * 86400000).toISOString())], now), null);

  stored = JSON.stringify({ lastExportAt: now - 3 * 86400000, eventCountAtExport: 2, snoozedUntil: 0 });
  assert.equal(c.getBackupReminderStatus(Array(11).fill(event()), now), null);
  assert.equal(c.getBackupReminderStatus(Array(12).fill(event()), now).key, 'backupReminderNewRecords');
  stored = JSON.stringify({ lastExportAt: now - 31 * 86400000, eventCountAtExport: 11, snoozedUntil: 0 });
  assert.equal(c.getBackupReminderStatus(Array(11).fill(event()), now).key, 'backupReminderElapsed');
  stored = JSON.stringify({ lastExportAt: now - 31 * 86400000, eventCountAtExport: 0, snoozedUntil: now + 7 * 86400000 });
  assert.equal(c.getBackupReminderStatus(Array(30).fill(event()), now), null);
  assert.equal(c.getBackupReminderStatus(Array(30).fill(event()), now + 8 * 86400000).key, 'backupReminderNewRecords');
  stored = '{not valid JSON';
  assert.equal(c.getBackupReminderStatus(Array(10).fill(event()), now).key, 'backupReminderNoExport');
});

test('Snoozing backup reminder is local, seven days long, and survives a refresh', () => {
  let saved = '', reminder = { hidden: false }, stateText = { textContent: '' };
  const c = sandbox(['readBackupReminderState', 'getBackupReminderStatus', 'renderBackupReminder', 'snoozeBackupReminder'], {
    storageKeys: { backupReminder: 'test:backup' },
    readStorage: () => saved,
    writeStorage: (_key, value) => { saved = value; },
    $: id => id === '#backupReminder' ? reminder : stateText,
    tr: key => key
  });
  vm.runInContext('const BACKUP_REMINDER_DAYS = 30, BACKUP_REMINDER_EVENTS = 10, BACKUP_REMINDER_SNOOZE_DAYS = 7, MS_PER_DAY = 86400000; let backupReminderDismissedThisSession = false; const homeSnapshot = { events: Array(10).fill({createdAt: new Date().toISOString()}) };', c);
  c.renderBackupReminder(Array(10).fill({ createdAt: new Date().toISOString() }));
  assert.equal(reminder.hidden, false);
  c.snoozeBackupReminder();
  assert.equal(reminder.hidden, true);
  assert.ok(JSON.parse(saved).snoozedUntil >= Date.now() + 6 * 86400000);
  vm.runInContext('backupReminderDismissedThisSession = false;', c);
  c.renderBackupReminder(Array(10).fill({ createdAt: new Date().toISOString() }));
  assert.equal(reminder.hidden, true, 'A new session still respects the stored snooze');
});

test('Failed JSON downloads do not change backup reminder state and CSV does not mark an export', async () => {
  const events = [{ id: 'event_0001' }], items = [{ id: 'item_0001' }];
  let marked = 0;
  const c = sandbox(['safeExportFilename', 'createBackupDocument', 'exportJsonBackup'], {
    APP_CONFIG: { slug: 'nfc-tap-log', version: '1.0.3' }, Blob,
    $: () => ({ value: 'test-backup' }), getAllItems: async () => items, getAllEvents: async () => events,
    markBackupDownloadInitiated: () => marked++, downloadBlob: () => { throw new Error('Download failed'); },
    tr: key => key, showToast() {}
  });
  await c.exportJsonBackup();
  assert.equal(marked, 0);
  assert.doesNotMatch(fn('exportHistoryCsv'), /markBackupDownloadInitiated/);
  assert.match(fn('deleteAllData'), /storageKeys\.backupReminder/);
  assert.match(source, /id="backupReminderSaveButton"/);
  assert.match(source, /id="backupReminderLaterButton"/);
});

test('offline QR links share only the portable fields unless local use was explicitly chosen', () => {
  const local = 'file:///private/user/label.html?private=1#old';
  const c = sandbox(['basePageUrl', 'buildTagUrl', 'buildQrUrl', 'singleQrUrl'], {
    URL, URLSearchParams, encodeText: s => s, location: new URL(local),
    currentItem: {id:'sample_item', name:'Kitty', actionLabel:'Test', intervalDays:7},
    $: () => ({checked: false})
  });
  const tag = new URL(c.buildTagUrl(c.currentItem));
  const publicUrl = 'https://ttomohisa.github.io/htmlapps-nfc-tap-log/' + tag.hash;
  assert.equal(c.singleQrUrl(), publicUrl);
  c.$ = () => ({checked: true});
  assert.equal(c.singleQrUrl(), tag.href);
  assert.equal(c.buildQrUrl(c.currentItem), publicUrl);
  c.location = new URL('https://example.test/subpath/');
  assert.equal(c.singleQrUrl(), 'https://example.test/subpath/' + tag.hash);
});
