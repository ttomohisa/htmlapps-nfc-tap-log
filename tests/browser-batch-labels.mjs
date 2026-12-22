import assert from 'node:assert/strict';

export async function checkBatchLabels(browser, base) {
  const context = await browser.newContext({ locale: 'en-US', viewport: { width: 320, height: 640 } });
  const page = await context.newPage();
  try {
    const t = '2026-01-01T12:00:00.000Z';
    const items = Array.from({length:25}, (_,i) => ({ id:'batch_id_' + String(i + 1).padStart(2, '0'), name:'Filter '+String(i+1).padStart(2, '0'), actionLabel:'Changed', memo:'PRIVATE_TEST_MEMO', createdAt:t, updatedAt:t }));
    const backup = {formatVersion:1,app:{slug:'nfc-tap-log',version:'1.0.3'},exportedAt:t,items,events:[]};
    await page.goto(base);
    await page.locator('#emptyCreateButton').waitFor({state:'visible'});
    await page.locator('#restoreFileInput').setInputFiles({name:'batch.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
    await page.locator('#applyRestoreButton').click();
    await page.locator('#restoreDialog').waitFor({state:'hidden'});
    await page.waitForFunction(() => document.querySelector('#dataItemCount').textContent === '25');
    await page.locator('#openBatchLabels').click();
    const choices = page.locator('#batchChoices input');
    assert.equal(await choices.count(),25);
    assert.equal(await page.locator('#printBatchLabels').isDisabled(),true);
    for(let i=0;i<24;i++) await choices.nth(i).check();
    assert.equal(await choices.nth(24).isDisabled(),true);
    await choices.nth(18).uncheck(); assert.equal(await choices.nth(24).isEnabled(),true);
    await page.keyboard.press('Escape');
    await page.locator('#openBatchLabels').click();
    assert.equal(await page.locator('#printBatchLabels').isDisabled(),true);
    for(let i=0;i<7;i++) await choices.nth(i).check();
    await page.locator('#batchSearch').fill('25');
    assert.equal(await choices.count(),1);
    assert.match(await page.locator('#batchCount').textContent(),/7.*2/);
    await page.evaluate(() => { window.print=()=>{window.__batchPrintCalls=(window.__batchPrintCalls||0)+1;}; });
    await page.locator('#printBatchLabels').click();
    await page.waitForFunction(()=>window.__batchPrintCalls===1);
    assert.equal(await page.locator('#batchLabelDialog').isVisible(),false);
    const pages=page.locator('.batch-print-page');
    assert.equal(await pages.count(),2);
    assert.equal(await pages.nth(0).locator('canvas').count(),6);
    assert.equal(await pages.nth(1).locator('canvas').count(),1);
    assert.equal((await page.locator('#batchPrintSheet').textContent()).includes('PRIVATE_TEST_MEMO'),false);
    assert.deepEqual(await page.locator('.batch-print-label strong').allTextContents(),items.slice(0,7).map(i=>i.name));
    await page.emulateMedia({media:'print'});
    // Use print CSS on a page-width viewport; the actual PDF page count is checked separately below.
    await page.setViewportSize({width:794,height:1123});
    const geometry=await pages.first().evaluate(sheet => {
      const origin=sheet.getBoundingClientRect();
      return Array.from(sheet.querySelectorAll('.batch-print-label'), label => {
        const { x,y,width,height }=label.getBoundingClientRect();
        return { x:x-origin.x,y:y-origin.y,width,height };
      });
    });
    for(let i=0;i<6;i++) {
      assert.ok(geometry[i].width>0 && geometry[i].height>0);
      if(i%2) assert.ok(geometry[i].x>=geometry[i-1].x+geometry[i-1].width, 'Columns do not overlap');
      if(i>=2) assert.ok(geometry[i].y>=geometry[i-2].y+geometry[i-2].height, 'Printed rows do not overlap');
    }
    await page.setViewportSize({width:320,height:640});
    const pdf=await page.pdf({path:'test-results/batch-labels.pdf',preferCSSPageSize:true,printBackground:true});
    assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,2,'7 QR labels fit two actual PDF pages');
    await page.emulateMedia({media:'screen'});
    await page.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
    assert.equal(await page.locator('.batch-print-label').count(),0);
    assert.equal(await page.locator('#itemsPanel').isVisible(),true);
    // Same input via a saved file: no suggestion that a local file URL works on another phone.
    await page.locator('#openBatchLabels').click();
    assert.equal(await page.locator('#batchLocalWarning').isVisible(),base.startsWith('file:'));
  } finally { await context.close(); }
}
