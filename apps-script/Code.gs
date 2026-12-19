const SPREADSHEET_ID = '1lXW_K5pN7kU4hThZI2u-5zWmnZFpvpjd0Xy9bvbcFhE';
const LISTS_SHEET_NAME = 'Lists';
const LIST_ITEMS_SHEET_NAME = 'List_Items';
const NEXT_LIST_ID_KEY = 'taDaNextListId';
const CREATE_REQUESTS_KEY = 'taDaCreateRequestsV2';

const LIST_HEADERS = ['List No.', 'Prepared By', 'Created At'];
const ITEM_HEADERS = [
  'List No.',
  'Prepared By',
  'RowKey',
  'S.No.',
  'Entry Date',
  'Engineer Name',
  'Call Type',
  'Complaint',
  'Customer Name',
  'Machine No.',
  'Call ID',
  'Labour Charge',
  "Site's Location",
  'Total KM',
  'TA Rate',
  'Total TA',
  'TA Amt.',
  'DA Type',
  'DA Amount',
  'Hotel Charges',
  'Total TA + DA',
  'Mode Of Transport',
];

function doGet(e) {
  const action = e.parameter.action;

  if (action === 'createList') {
    const payload = parsePayload_(e.parameter.payload);
    return sendJson(createList_(payload.preparedBy, payload.requestId), e.parameter.callback);
  }

  if (action === 'getList') {
    return sendJson(getList_(e.parameter.listId), e.parameter.callback);
  }

  if (action === 'getExistingRows') {
    const payload = parsePayload_(e.parameter.payload);
    return sendJson(getExistingRows_(payload.rowKeys || []), e.parameter.callback);
  }

  if (action === 'appendListItem') {
    const payload = parsePayload_(e.parameter.payload);
    return sendJson(appendListItem_(payload.item), e.parameter.callback);
  }

  return sendJson({ ok: false, error: 'Unknown action.' }, e.parameter.callback);
}

function doPost(e) {
  const payload = parsePayload_((e.parameter && e.parameter.payload) || (e.postData && e.postData.contents));

  if (payload.action === 'appendListItem') {
    return sendJson(appendListItem_(payload.item));
  }

  if (payload.action === 'appendSelectedRows') {
    const item = (payload.rows || [])[0];
    return sendJson(appendListItem_(item));
  }

  return sendJson({ ok: false, error: 'Unknown action.' });
}

function createList_(preparedBy, requestId) {
  preparedBy = String(preparedBy || '').trim();
  if (!preparedBy || preparedBy.length > 120) return { ok: false, error: 'A valid Prepared By is required.' };
  requestId = String(requestId || '').trim();
  if (requestId && !/^[a-zA-Z0-9_-]{8,100}$/.test(requestId)) {
    return { ok: false, error: 'Invalid request ID.' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    const listsSheet = ensureSheet_(LISTS_SHEET_NAME, LIST_HEADERS);
    ensureSheet_(LIST_ITEMS_SHEET_NAME, ITEM_HEADERS);

    const props = PropertiesService.getScriptProperties();
    const requests = loadRecentCreateRequests_(props);
    if (requestId && requests[requestId]) {
      return { ok: true, listId: requests[requestId].listId, preparedBy: requests[requestId].preparedBy, alreadyCreated: true };
    }

    // Match the sheet, even if script properties were restored from an older backup.
    const storedNextId = Number(props.getProperty(NEXT_LIST_ID_KEY)) || 1;
    const nextListId = Math.max(storedNextId, getHighestListId_(listsSheet) + 1);

    listsSheet.appendRow([nextListId, preparedBy, new Date()]);
    props.setProperty(NEXT_LIST_ID_KEY, String(nextListId + 1));
    if (requestId) {
      requests[requestId] = { listId: nextListId, preparedBy, at: Date.now() };
      saveRecentCreateRequests_(props, requests);
    }
    return { ok: true, listId: nextListId, preparedBy };
  } finally {
    lock.releaseLock();
  }
}

function appendListItem_(item) {
  if (!item || typeof item !== 'object') return { ok: false, error: 'No row received.' };
  if (!item.RowKey || typeof item.RowKey !== 'string' || item.RowKey.length > 300)
    return { ok: false, error: 'Valid RowKey is required.' };
  if (!Number.isSafeInteger(Number(item['List No.'])) || Number(item['List No.']) <= 0)
    return { ok: false, error: 'Valid List No. is required.' };

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    const sheet = ensureSheet_(LIST_ITEMS_SHEET_NAME, ITEM_HEADERS);
    const existing = findExistingRow_(sheet, item.RowKey);
    if (existing) {
      if (String(existing.listNo) === String(item['List No.'])) {
        return { ok: true, savedRows: 0, alreadySaved: true, existingListNo: existing.listNo, item };
      }
      return { ok: false, duplicate: true, existingListNo: existing.listNo, error: `Already added in List No. ${existing.listNo}` };
    }
    const listsSheet = ensureSheet_(LISTS_SHEET_NAME, LIST_HEADERS);
    if (!getListMetadata_(listsSheet, item['List No.']).found) {
      return { ok: false, error: 'List does not exist. Create or open a valid list first.' };
    }

    const values = ITEM_HEADERS.map(header => item[header] === undefined || item[header] === null ? '' : item[header]);
    sheet.getRange(sheet.getLastRow() + 1, 1, 1, ITEM_HEADERS.length).setValues([values]);
    return { ok: true, savedRows: 1, item };
  } finally {
    lock.releaseLock();
  }
}

function getExistingRows_(rowKeys) {
  const sheet = ensureSheet_(LIST_ITEMS_SHEET_NAME, ITEM_HEADERS);
  const existing = {};
  if (sheet.getLastRow() < 2) return { ok: true, existing };

  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 3).getValues();
  const wanted = Array.isArray(rowKeys) && rowKeys.length ? new Set(rowKeys.map(String)) : null;

  values.forEach(row => {
    const listNo = row[0];
    const rowKey = String(row[2] || '');
    if (!rowKey) return;
    if (!wanted || wanted.has(rowKey)) existing[rowKey] = listNo;
  });

  return { ok: true, existing };
}

function getList_(listId) {
  const listsSheet = ensureSheet_(LISTS_SHEET_NAME, LIST_HEADERS);
  const itemsSheet = ensureSheet_(LIST_ITEMS_SHEET_NAME, ITEM_HEADERS);
  const metadata = getListMetadata_(listsSheet, listId);
  const rows = [];

  if (itemsSheet.getLastRow() >= 2) {
    const values = itemsSheet.getRange(2, 1, itemsSheet.getLastRow() - 1, ITEM_HEADERS.length).getValues();
    values.forEach(row => {
      if (String(row[0]) !== String(listId)) return;
      const item = {};
      ITEM_HEADERS.forEach((header, index) => item[header] = row[index] === undefined || row[index] === null ? '' : row[index]);
      rows.push(item);
    });
  }

  return { ok: true, listId, preparedBy: metadata.preparedBy || '', createdAt: metadata.createdAt || '', rows };
}

function getListMetadata_(sheet, listId) {
  if (sheet.getLastRow() < 2) return {};
  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, LIST_HEADERS.length).getValues();
  const row = values.find(item => String(item[0]) === String(listId));
  return row ? { found: true, preparedBy: row[1], createdAt: row[2] } : {};
}

function findExistingRow_(sheet, rowKey) {
  if (sheet.getLastRow() < 2) return null;
  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 3).getValues();
  const match = values.find(row => String(row[2]) === String(rowKey));
  return match ? { listNo: match[0] } : null;
}

function ensureSheet_(name, headers) {
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = spreadsheet.getSheetByName(name) || spreadsheet.insertSheet(name);

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
  } else {
    const currentHeaders = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), headers.length)).getValues()[0];
    const needsHeader = headers.some((header, index) => currentHeaders[index] !== header);
    if (needsHeader) sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  }

  return sheet;
}

function getHighestListId_(sheet) {
  if (sheet.getLastRow() < 2) return 0;
  const ids = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues()
    .flat()
    .map(Number)
    .filter(id => !Number.isNaN(id));

  return ids.length ? ids.reduce((highest, id) => Math.max(highest, id), 0) : 0;
}

function parsePayload_(payloadText) {
  if (!payloadText) return {};
  try {
    return JSON.parse(payloadText);
  } catch (err) {
    return {};
  }
}

function loadRecentCreateRequests_(props) {
  try { return JSON.parse(props.getProperty(CREATE_REQUESTS_KEY) || '{}'); }
  catch (err) { return {}; }
}

function saveRecentCreateRequests_(props, requests) {
  // Keep only the most recent 80 operation IDs, to avoid script-properties growth.
  const recent = Object.entries(requests)
    .sort((a,b) => (b[1].at || 0) - (a[1].at || 0))
    .slice(0, 80);
  props.setProperty(CREATE_REQUESTS_KEY, JSON.stringify(Object.fromEntries(recent)));
}

function sendJson(data, callback) {
  const allowedCallback = typeof callback === 'string' &&
    /^[a-zA-Z_$][a-zA-Z0-9_$]{0,99}$/.test(callback) ? callback : '';
  const body = allowedCallback ? `${allowedCallback}(${JSON.stringify(data)});` : JSON.stringify(data);
  const mime = allowedCallback ? ContentService.MimeType.JAVASCRIPT : ContentService.MimeType.JSON;
  return ContentService.createTextOutput(body).setMimeType(mime);
}
