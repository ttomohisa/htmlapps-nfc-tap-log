import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// Exercise both record options together. Backfilling yesterday's job must not
// supersede today's handover or change the date the next interval is based on.
export async function checkRecordOptions(browser, base) {
  const context = await browser.newContext({locale:'ja-JP', timezoneId:'Asia/Tokyo', viewport:{width:393,height:740}, acceptDownloads:true});
  try {
    const page = await context.newPage();
    const errors = []; page.on('pageerror', err => errors.push(err.message));
    const link = base + '/#v=1&i=fixture_combo&n=RmlsdGVy&a=V2FzaA&d=7';
    await page.goto(link);
    await page.locator('#detailName').filter({hasText:'Filter'}).waitFor();
    const save = async (note, mode, count) => {
      await page.locator('#nextNoteOptions summary').click();
      await page.locator('#recordNextNote').fill(note);
      if (mode !== 'now') {
        await page.locator('#recordDateSummary').click();
        await page.locator('#recordDateMode').selectOption(mode);
      }
      await page.locator('#recordButton').click();
      await page.waitForFunction(n=>document.querySelectorAll('.history-row').length===n,count);
      // Wait beyond the duplicate-tap guard before making another real record.
      await page.waitForTimeout(1250);
    };
    await save('Replacement part B','now',1);
    const latest = await page.locator('#lastRecordValue').textContent();
    await save('Earlier preparation','yesterday',2);
    assert.equal(await page.locator('#lastRecordValue').textContent(),latest);
    assert.equal(await page.locator('#activeNextNoteText').textContent(),'Replacement part B');
    assert.equal(await page.locator('#recordDateMode').inputValue(),'now');
    await page.locator('#appToastAction').click();
    await page.waitForFunction(()=>document.querySelectorAll('.history-row').length===1);
    assert.equal(await page.locator('#activeNextNoteText').textContent(),'Replacement part B');
    await page.reload(); await page.locator('#homeView').waitFor();
    await page.goto(link); await page.locator('#activeNextNote').waitFor();
    await page.locator('#finishNextNoteButton').click();
    await page.locator('#activeNextNote').waitFor({state:'hidden'});
    assert.ok((await page.locator('#historyList').textContent()).includes('Replacement part B'));
    await page.locator('#detailBackButton').click();
    const pending=page.waitForEvent('download'); await page.locator('#exportJsonButton').click();
    const bytes=await readFile(await (await pending).path());
    const backup=JSON.parse(bytes); assert.equal(backup.events.length,1);
    assert.equal(backup.events[0].nextNoteDone,true); assert.equal(backup.events[0].nextNote,'Replacement part B');
    const fresh=await browser.newContext({locale:'en-US'});
    try {
      const restore=await fresh.newPage(); await restore.goto(base);
      await restore.locator('#restoreFileInput').setInputFiles({name:'handover.json',mimeType:'application/json',buffer:bytes});
      await restore.locator('#applyRestoreButton').click(); await restore.locator('#restoreDialog').waitFor({state:'hidden'});
      await restore.locator('[data-item-id="fixture_combo"]').first().click(); await restore.locator('#detailView').waitFor();
      assert.equal(await restore.locator('#activeNextNote').isVisible(),false);
      assert.match(await restore.locator('#historyList').textContent(),/For next time \(done\): Replacement part B/);
      assert.ok(!(await restore.locator('#tagUrlOutput').textContent()).includes('Replacement'));
    } finally { await fresh.close(); }
    assert.deepEqual(errors,[]);
  } finally { await context.close(); }
}
