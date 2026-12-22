const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../src/index.template.html'), 'utf8');
function getFn(name) {
  const from = source.indexOf('      function '+name+'(');
  assert.notEqual(from,-1, 'Missing '+name);
  const end = source.indexOf('\n      }',from);
  return source.slice(from,end+8);
}
test('A4 batches contain six unique labels per page, reject empty/oversize/stale choices and preserve list order', () => {
  const ctx=vm.createContext({});
  vm.runInContext(getFn('batchPrintPages'),ctx);
  const items=Array.from({length:25},(_,i)=>({id:'id'+i,name:'Filter '+i}));
  function result(keys) { return Array.from(ctx.batchPrintPages(items, new Set(keys)), page=>Array.from(page, x=>x.id)); }
  const seven=items.slice(0,7).map(x=>x.id);
  assert.deepEqual(result(seven.slice().reverse()),[seven.slice(0,6),[seven[6]]]);
  assert.deepEqual(result([seven[2],seven[2]]),[[seven[2]]]);
  assert.equal(result(items.slice(0,24).map(x=>x.id)).length,4);
  for(const ids of [[],['missing'],items.map(x=>x.id)]) assert.throws(()=>result(ids));
});
test('A print label contains only a name, action and local QR with a four-module quiet zone', () => {
  const element=tag=>({tag,children:[],append(...children){this.children.push(...children)}});
  const calls=[];
  const ctx=vm.createContext({document:{createElement:element},buildTagUrl:item=>'https://example.invalid/#'+item.id,drawQrCanvas:(cv,url,options)=>calls.push([cv,url,options])});
  vm.runInContext(getFn('buildBatchPrintLabel'),ctx);
  const item={id:'id1',name:'The filter',actionLabel:'Changed',memo:'not on paper',eventNote:'not either'};
  const label=ctx.buildBatchPrintLabel(item);
  assert.deepEqual(label.children.filter(c=>c.tag!=='canvas').map(c=>c.textContent),[item.name,item.actionLabel]);
  assert.deepEqual(calls.map(([cv,url,opts])=>[cv.tag,url,opts.marginModules]),[['canvas','https://example.invalid/#id1',4]]);
});
