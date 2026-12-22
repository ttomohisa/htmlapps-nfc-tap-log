// Runs in an isolated CI Chromium. Uses ordinary controls; never requests or simulates NFC hardware.
import assert from 'node:assert/strict';
import { checkRecordOptions } from './browser-record-options.mjs';
import { checkBatchLabels } from './browser-batch-labels.mjs';
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const appConfig = JSON.parse(await readFile(new URL('../app.config.json', import.meta.url), 'utf8'));
const readable = await readFile(new URL('../dist/index.html', import.meta.url));
const compressed = await readFile(new URL('../dist/index.self-extract.html', import.meta.url));
const server = http.createServer((request, response) => {
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  response.end(request.url === '/compressed' ? compressed : readable);
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch({ headless: true });
const base = `http://127.0.0.1:${server.address().port}`;
await mkdir('test-results', { recursive: true });
try {
  await checkBatchLabels(browser, base);
  await checkRecordOptions(browser, base);
  for (const viewport of [{ width: 1280, height: 900 }, { width: 320, height: 640 }]) {
    const context = await browser.newContext({ viewport, locale: 'en-US', acceptDownloads: true });
    const page = await context.newPage();
    const errors = [], externalRequests = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => { if (!request.url().startsWith(base) && !request.url().startsWith('data:') && !request.url().startsWith('blob:') && !request.url().startsWith('file:')) externalRequests.push(request.url()); });
    await page.goto(base, { waitUntil: 'networkidle' });
    await page.locator('#emptyCreateButton').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#footerVersion').textContent(), `v${appConfig.version}`);
    assert.equal(await page.locator('header #versionBadge').count(), 0);
    assert.equal(await page.locator('header h1').textContent(), 'NFC Tap Log');
    assert.equal(await page.locator('footer').isVisible(), viewport.width > 720);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    for (const id of ['languageButton', 'helpButton']) {
      const box = await page.locator(`#${id}`).boundingBox();
      assert.ok(box.width >= 44 && box.height >= 44, `${id}: 44px hit target`);
    }
    assert.equal(await page.locator('#languageButton').textContent(), 'JA');
    assert.equal(await page.locator('#languageButton').getAttribute('title'), 'Switch to Japanese');
    assert.equal(await page.locator('.local-badge').isVisible(), viewport.width > 720, 'Local badge hidden only on phones');
    assert.equal(await page.locator('#dataExportOptions').evaluate(node => node.open), false, 'Filename controls start collapsed');
    assert.equal(await page.locator('#dataDangerDetails').evaluate(node => node.open), false, 'Delete controls start collapsed');
    assert.equal(await page.locator('#dataBackupTask').isVisible(), false, 'No empty backup action');
    assert.equal(await page.locator('#dataCsvRow').isVisible(), false, 'No CSV action before recording');
    assert.equal(await page.locator('#dataDangerDetails').isVisible(), false, 'No delete action when nothing is saved');
    assert.equal(await page.locator('#restoreJsonButton').isVisible(), true, 'Restore stays available for an empty browser');
    await page.locator('#emptyCreateButton').click();
    await page.locator('#createSubmitButton').click();
    assert.ok(await page.locator('#nameError').textContent());
    await page.locator('#itemName').fill('=1+1');
    await page.locator('#actionLabel').fill('Cleaned');
    await page.locator('#intervalDays').fill('7');
    await page.locator('#itemMemo').fill('Synthetic CI fixture only');
    await page.locator('#createSubmitButton').click();
    await page.locator('#detailView').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#nfcWriteButton').isVisible(), false);
    // Run the following item switch inside one double-tap window, regardless of
    // runner speed. Date is fixed; browser events and timers still run normally.
    const firstRecordAt = Date.now();
    await page.clock.setFixedTime(firstRecordAt);
    await page.locator('#recordNote').fill('+SUM(A1)');
    // Tapping Record straight from a focused note must not lose the pointer-up.
    await page.locator('#recordButton').click();
    await page.locator('#historyList .history-row').waitFor({ state: 'visible' });
    await page.locator('#recordButton').click();
    const download = async (button, filename) => {
      const pending = page.waitForEvent('download'); await page.locator(button).click();
      const result = await pending; assert.equal(result.suggestedFilename(), filename);
      return readFile(await result.path());
    };
    await page.locator('#qrFilename').fill('台所QR.png');
    const png = await download('#saveQrButton', '台所QR.png');
    assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    await page.locator('#detailBackButton').click();
    await page.locator('#dataExportOptions summary').click();
    await page.locator('#csvFilename').fill('台所.CSV');
    const csv = await download('#exportCsvButton', '台所.csv');
    assert.ok(csv.toString('utf8').includes("'=1+1,Cleaned,"));
    assert.ok(csv.toString('utf8').includes("'+SUM(A1)"));
    assert.equal(await page.locator('#dataDangerDetails').evaluate(node => node.open), false, 'Delete section stays collapsed during export');
    await page.locator('#jsonFilename').fill('maintenance.json');
    const backup = JSON.parse((await download('#exportJsonButton', 'maintenance.json')).toString('utf8'));
    assert.equal(backup.events.length, 1, 'A second tap on the same item must not add another record');
    assert.equal(backup.items[0].name, '=1+1'); assert.equal(backup.events[0].note, '+SUM(A1)');
    const selectFile = async filename => page.locator('#restoreFileInput').setInputFiles(fileURLToPath(new URL(`fixtures/${filename}`, import.meta.url)));
    await selectFile('maintenance-backup.json');
    await page.locator('#restoreDialog').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#restoreItemCount').textContent(), '2');
    await page.locator('#applyRestoreButton').click();
    await page.locator('#restoreDialog').waitFor({ state: 'hidden' });
    assert.equal(await page.locator('#dataItemCount').textContent(), '3');
    if (viewport.width < 721) {
      assert.ok(await page.locator('#itemsPanel h2').evaluate(el => el.getBoundingClientRect().height <= parseFloat(getComputedStyle(el).lineHeight) + 1), 'Item list heading stays on one line');
    }
    // Compare two live tabs on the same origin, using only synthetic items.
    const tagB = page.locator('#itemList [data-item-id="fixture_item02"]');
    await tagB.click(); await page.locator('#detailName').filter({ hasText: 'Kitchen filter' }).waitFor(); const urlB = await page.locator('#tagUrlOutput').textContent();
    await page.locator('#detailBackButton').click();
    const tagA = page.locator('#itemList [data-item-id="fixture_item01"]');
    await tagA.click(); await page.locator('#detailName').filter({ hasText: '=1+1' }).waitFor();
    await page.locator('#recordNote').fill('A only');
    await page.evaluate(url => { location.hash = new URL(url).hash; }, urlB);
    await page.locator('#detailName').filter({ hasText: 'Kitchen filter' }).waitFor();
    assert.equal(await page.locator('#recordNote').inputValue(), '');
    assert.equal(await page.locator('.history-row').count(), 1, 'Opening a tag is not a record');
    const second = await context.newPage(); await second.goto(urlB);
    await second.bringToFront();
    await second.locator('#detailAction').filter({ hasText: 'Replaced' }).waitFor();
    // Select the second field before the first paint of the open dialog. Its
    // initial focus must not be deferred and steal subsequent typing.
    const chooseEditField = async (opener, inputId) => {
      await opener.evaluate((button, id) => button.addEventListener('click', () =>
        document.getElementById(id).focus(), { once: true }), inputId);
      await opener.click();
      assert.equal(await second.evaluate(() => new Promise(resolve =>
        requestAnimationFrame(() => resolve(document.activeElement.id)))), inputId);
    };
    await chooseEditField(second.locator('#historyList .history-action:not(.danger)').first(), 'eventNote');
    await second.locator('#cancelEventEditButton').click();
    await chooseEditField(second.locator('#editItemButton'), 'editActionLabel');
    await second.locator('#editActionLabel').fill('Changed from second tab');
    await second.locator('#itemEditForm [type=submit]').click(); await second.locator('#itemEditDialog').waitFor({ state: 'hidden' });
    await second.locator('#detailAction').filter({ hasText: 'Changed from second tab' }).waitFor();
    assert.equal(await second.locator('#detailName').textContent(), 'Kitchen filter');
    const expectStaleRecord = async () => {
      await page.bringToFront();
      if (viewport.width < 721) {
        await page.locator('#historyList').evaluate(el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
        await page.locator('#mobileRecordButton').click();
      } else await page.locator('#recordButton').click();
      try {
        await page.locator('#appToast.show #appToastMessage').filter({ hasText: 'Open it again' }).waitFor({ timeout: 5000 });
      } catch (cause) {
        const state = await page.evaluate(async () => {
          const req = r => new Promise((ok, fail) => { r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); });
          const db = await req(indexedDB.open('nfc-tap-log:db'));
          const tx = db.transaction(['items', 'events']);
          const [item, count] = await Promise.all([req(tx.objectStore('items').get('fixture_item02')),
            req(tx.objectStore('events').index('itemId').count('fixture_item02'))]);
          db.close();
          const text = id => document.getElementById(id).textContent;
          return { lang: document.documentElement.lang, focused: document.hasFocus(), detail: text('detailName'),
            action: text('detailAction'), toast: text('appToastMessage'), savedAction: item?.actionLabel ?? null, count };
        });
        throw new Error(`Missing stale-item warning at ${viewport.width}px: ${JSON.stringify(state)}`, { cause });
      }
    };
    assert.equal(await page.locator('#detailAction').textContent(), 'Replaced');
    await expectStaleRecord();
    assert.equal(await page.locator('.history-row').count(), 1);
    await page.locator('#detailBackButton').click();
    assert.equal(await page.locator('#recentRecordsList [data-item-id="fixture_item02"] .recent-action').textContent(), 'Replaced');
    await tagB.click();
    await page.locator('#detailAction').filter({ hasText: 'Changed from second tab' }).waitFor();
    await page.locator('#recordButton').click();
    await page.waitForFunction(() => document.querySelectorAll('#historyList .history-row').length === 2);
    // This different item really was recorded in the same instant as the first.
    // Start a new attempt after its own repeat-tap interval for the delete case.
    await page.clock.setFixedTime(firstRecordAt + 1500);
    await second.bringToFront();
    await second.locator('#editItemButton').click();
    await second.locator('#deleteItemButton').click(); await second.locator('#appConfirmOk').click();
    await second.locator('#homeView').waitFor(); await second.close();
    await expectStaleRecord();
    await page.clock.setSystemTime(new Date());
    await page.locator('#detailBackButton').click();
    await page.locator('#homeView').waitFor();
    assert.equal(await tagB.count(), 0, 'Recording in the original tab must not recreate a deleted item');
    await selectFile('maintenance-backup.json'); await page.locator('#applyRestoreButton').click();
    await page.locator('#restoreDialog').waitFor({ state: 'hidden' });
    await selectFile('maintenance-backup.json');
    await page.locator('#restoreModeReplace').check(); await page.locator('#applyRestoreButton').click();
    await page.locator('#appConfirmCancel').click();
    assert.equal(await page.locator('#restoreDialog').isVisible(), true);
    await page.locator('#cancelRestoreButton').click();
    await selectFile('invalid-backup.json');
    await page.locator('#appToastMessage').filter({ hasText: 'Could not read this backup' }).waitFor({ state: 'visible' });
    assert.equal(await page.locator('#restoreDialog').isVisible(), false);
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('#itemList .item-row').first().waitFor({ state: 'visible' });
    assert.equal(await page.locator('#dataItemCount').textContent(), '3');
    await page.locator('#languageButton').click();
    assert.equal(await page.locator('#languageButton').textContent(), 'EN');
    assert.equal(await page.locator('#languageButton').getAttribute('aria-label'), '英語に切り替え');
    await page.locator('#helpButton').click();
    await page.locator('#helpDialog [data-i18n=helpNoteStorage]').scrollIntoViewIfNeeded();
    const helpGeometry = await page.locator('#helpDialog').boundingBox();
    assert.ok(helpGeometry.y >= 0 && helpGeometry.y + helpGeometry.height <= viewport.height + 1);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#helpDialog').isVisible(), false);
    // In-browser reminder: generated test records only, no NFC hardware or network.
    await page.evaluate(async () => {
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open('nfc-tap-log:db');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const read = db.transaction('items', 'readonly').objectStore('items').getAll();
      const items = await new Promise((resolve, reject) => {
        read.onsuccess = () => resolve(read.result);
        read.onerror = () => reject(read.error);
      });
      const tx = db.transaction('events', 'readwrite');
      for (let i = 0; i < 12; i++) {
        const now = new Date().toISOString();
        tx.objectStore('events').put({
          id: 'event_reminder_' + String(i).padStart(2, '0'),
          itemId: items[0].id, performedAt: now, createdAt: now,
          note: 'Reminder regression', source: 'manual'
        });
      }
      await new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
      db.close();
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('#backupReminder').waitFor({ state: 'visible' });
    await page.locator('#backupReminderLaterButton').click();
    await page.locator('#backupReminder').waitFor({ state: 'hidden' });
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('#itemList .item-row').first().waitFor({ state: 'visible' });
    assert.equal(await page.locator('#backupReminder').isVisible(), false, '7-day snooze survives reload');
    await page.evaluate(() => {
      const key = 'nfc-tap-log:backup-reminder';
      const state = JSON.parse(localStorage.getItem(key));
      state.snoozedUntil = 0;
      localStorage.setItem(key, JSON.stringify(state));
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('#backupReminder').waitFor({ state: 'visible' });
    const reminderDownload = page.waitForEvent('download');
    await page.locator('#backupReminderSaveButton').click();
    assert.ok((await reminderDownload).suggestedFilename().endsWith('.json'));
    await page.locator('#backupReminder').waitFor({ state: 'hidden' });
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('#itemList .item-row').first().waitFor({ state: 'visible' });
    assert.equal(await page.locator('#backupReminder').isVisible(), false, 'Successful JSON export updates reminder baseline');
    await page.screenshot({ path: `test-results/home-${viewport.width}.png`, fullPage: true });
    assert.deepEqual(errors, []); assert.deepEqual(externalRequests, []);
    for (const url of [base + '/compressed', ...['../dist/index.html', '../nfc-tap-log.html', '../dist/index.self-extract.html'].map(relative => new URL(relative, import.meta.url).href)]) {
      await page.goto(url, { waitUntil: 'networkidle' });
      await page.locator('#homeView').waitFor({ state: 'visible' });
      assert.equal(await page.locator('#footerVersion').textContent(), `v${appConfig.version}`);
      assert.equal(await page.locator('#globalNotice').isVisible(), false);
      await page.locator('#helpButton').click();
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('#helpDialog').isVisible(), false);
    }
    assert.deepEqual(errors, []); assert.deepEqual(externalRequests, []);
    console.log(`Hardware-free UI passed at ${viewport.width}x${viewport.height}; readable/root/self-extract file:// loaded; no external requests or page errors`);
    await context.close();
  }
} finally {
  await browser.close(); await new Promise(resolve => server.close(resolve));
}
