const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.join(__dirname, '..');
const context = { window: {} };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(root, 'core.js'), 'utf8'), context);
const core = context.window.TadaCore;
const calculate = (mode, kmText, daType='', otherDaText='', hotelText='', manualTaText='') =>
  core.calculate({mode,kmText,daType,otherDaText,hotelText,manualTaText});

test('Bike and Car rates retain rounded values', () => {
  assert.equal(calculate('Bike','82').totalTa,258);
  assert.equal(calculate('Bike','100').totalTa,315);
  assert.equal(calculate('Car','82').totalTa,595);
  assert.equal(calculate('Car','100').totalTa,725);
  assert.equal(calculate('Car','150').totalTa,1088);
});
test('Bus and Train continue using manual TA', () => {
  assert.equal(calculate('Bus','0','','','', '250').totalTa,250);
  assert.equal(calculate('Train','20','','','', '177').totalTa,177);
});
test('DA and hotel charges are included in the grand total', () => {
  assert.equal(calculate('Car','100','Full','','50').totalTaDa,1025);
  assert.equal(calculate('Bike','100','Half','','0').totalTaDa,440);
  assert.equal(calculate('Car','100','Other','175','42').totalTaDa,942);
});
test('Negative and malformed amounts are invalid', () => {
  assert.equal(calculate('Car','-1').validKm,false);
  assert.equal(calculate('Bike','not-a-number').validKm,false);
  assert.equal(calculate('Bus','4','','','', '-20').validManualTa,false);
  assert.equal(calculate('Bike','40','Other','-1').validDa,false);
  assert.equal(calculate('Car','40','','','-4').validHotel,false);
});
test('historic RowKey is unchanged', () => {
  const row = {DATE:'14/05/2026','Engineer Name':'BRAJENDRA KUMAR JOGI','Machine No.':'3531508'};
  assert.equal(core.rowKey(row),'14/05/2026|brajendra kumar jogi|3531508');
});
test('indexed search finds exact IDs and partial engineer names', () => {
  const rows = [
    {'Machine No.':'3460308','Call ID':'A-1','Engineer Name':'Piyush Patel'},
    {'Machine No.':'3460308','Call ID':'A-2','Engineer Name':'Piyush Patel'},
    {'Machine No.':'2833149','Call ID':'B-1','Engineer Name':'Rakesh Yadav'}
  ];
  const idx = core.createIndex(rows);
  assert.equal(core.search(idx,'machine','3460308').length,2);
  assert.equal(core.search(idx,'call','A-2').length,1);
  assert.equal(core.search(idx,'engineer','piyush',false).length,2);
  assert.equal(core.search(idx,'engineer','Piyush Patel',true).length,2);
  assert.equal(core.search(idx,'machine','9999999').length,0);
  assert.equal(idx.names.length,2);
});
test('UI files retain required hooks and script ordering', () => {
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
  const files=[...html.matchAll(/<script defer src="\.\/([^"?]+)/g)].map(m=>m[1]);
  assert.deepEqual(files,['core.js','api.js','app.js']);
  for (const [,id] of app.matchAll(/document\.getElementById\('([^']+)'\)/g)) {
    assert.ok(html.includes('id="'+id+'"'),'missing #'+id);
  }
  assert.ok(html.includes('styles.css'));
});
