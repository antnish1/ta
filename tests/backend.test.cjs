const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function loadBackend() {
  const sheets = new Map();
  const props = new Map();
  function sheet(name) {
    if (!sheets.has(name)) sheets.set(name, { rows: [] });
    const db = sheets.get(name);
    return {
      getLastRow: () => db.rows.length,
      getLastColumn: () => Math.max(1, ...(db.rows.map(row=>row.length))),
      appendRow: row => db.rows.push([...row]),
      getRange: (row, col, n = 1, m = 1) => ({
        getValues: () => Array.from({length:n},(_,i)=>
          Array.from({length:m},(_,j)=>db.rows[row-1+i]?.[col-1+j] ?? '')),
        setValues: values => values.forEach((valuesRow,i) => {
          const rowIndex = row-1+i;
          while (db.rows.length<=rowIndex) db.rows.push([]);
          valuesRow.forEach((value,j)=>db.rows[rowIndex][col-1+j]=value);
        })
      })
    };
  }
  const context = {
    Date, Number, String, JSON, Math, Object, Array, Set, Map,
    SpreadsheetApp: {openById:()=>({getSheetByName:name=>sheets.has(name)?sheet(name):null,insertSheet:name=>sheet(name)})},
    PropertiesService: {getScriptProperties:()=>({
      getProperty:key=>props.get(key)??null,
      setProperty:(key,value)=>props.set(key,String(value))
    })},
    LockService: {getScriptLock:()=>({waitLock:()=>{},releaseLock:()=>{}})},
    ContentService: {MimeType:{JAVASCRIPT:'javascript',JSON:'json'},
      createTextOutput: body=>({body,setMimeType(mime){this.mime=mime;return this;}})}
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..','apps-script','Code.gs'),'utf8'),context);
  return {context,sheets,props};
}
test('createList is sequential and same requestId is idempotent',()=>{
  const {context}=loadBackend();
  const a=context.createList_('Ashish','request_00000001');
  const b=context.createList_('Ashish','request_00000001');
  const c=context.createList_('Ankita','request_00000002');
  assert.equal(a.listId,b.listId);
  assert.equal(b.alreadyCreated,true);
  assert.equal(c.listId,a.listId+1);
});
test('existing row cannot be inserted into another list',()=>{
  const {context}=loadBackend();
  const a=context.createList_('Ashish','request_00000001');
  const b=context.createList_('Ankita','request_00000002');
  const item = {'List No.':a.listId,'Prepared By':'Ashish',RowKey:'01/12/2026|engineer|123'};
  assert.equal(context.appendListItem_(item).savedRows,1);
  assert.equal(context.appendListItem_(item).alreadySaved,true);
  const duplicate=context.appendListItem_({...item,'List No.':b.listId});
  assert.equal(duplicate.duplicate,true);
  assert.equal(duplicate.existingListNo,a.listId);
  assert.equal(context.getExistingRows_([item.RowKey]).existing[item.RowKey],a.listId);
});
test('unknown list and invalid RowKey are rejected',()=>{
  const {context}=loadBackend();
  assert.equal(context.appendListItem_({'List No.':999,RowKey:'A'}).ok,false);
  assert.equal(context.appendListItem_({'List No.':12,RowKey:''}).ok,false);
});
test('JSONP callback is validated before embedding into response',()=>{
  const {context}=loadBackend();
  const valid=context.sendJson({ok:true},'tadaApiCallback_20_2');
  assert.equal(valid.mime,'javascript');
  const invalid=context.sendJson({ok:true},'alert(1)//');
  assert.equal(invalid.mime,'json');
  assert.ok(!invalid.body.includes('alert'));
});
