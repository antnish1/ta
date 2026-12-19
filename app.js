/* Frontier TA/DA application. Operational behavior extracted from index.html. */

    const SHEET_CSV_URL = 'https://docs.google.com/spreadsheets/d/1lXW_K5pN7kU4hThZI2u-5zWmnZFpvpjd0Xy9bvbcFhE/export?format=csv&gid=0';
    const DEFAULT_APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbw2AjPYajbXUv9C9JJenKhs-1GyCJuBO6LstQuOjKk6rjw2ZkwajVecJgoDGmENzXJ-JQ/exec';
    const XLSX_CDN_URL = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
    const TA_RATE = TadaCore.rates.Bike;
    const CAR_TA_RATE = TadaCore.rates.Car;
    const csvCache = { value:null, index:null, fetchedAt:0, promise:null };
    const CSV_CACHE_MS = 120000;
    const searchTypeInput = document.getElementById('searchType');
    const branchFilter = document.getElementById('branchFilter');
    const dateFromInput = document.getElementById('dateFrom');
    const dateToInput = document.getElementById('dateTo');
    const clearSearchFilters = document.getElementById('clearSearchFilters');
    const engineerSuggestions = document.getElementById('engineerSuggestions');
    const resultPager = document.getElementById('resultPager');
    const resultRange = document.getElementById('resultRange');
    const prevResultPage = document.getElementById('prevResultPage');
    const nextResultPage = document.getElementById('nextResultPage');
    const resultPageLabel = document.getElementById('resultPageLabel');
    const RESULTS_PER_PAGE = 40;
    let resultPage = 0;
    let engineerNames = [];
    let selectedEngineer = '';
    let activeSuggestion = -1;
    let engineerNamePromise = null;
    let showingSuggestions = false;
    function normalizedText(value) { return TadaCore.normalize(value); }
        function hideEngineerSuggestions() {
      engineerSuggestions.hidden = true;
      engineerSuggestions.replaceChildren();
      machineInput.setAttribute('aria-expanded','false');
      machineInput.removeAttribute('aria-activedescendant');
      activeSuggestion = -1;
      showingSuggestions = false;
    }
    async function loadEngineerNames() {
      if (engineerNames.length) return engineerNames;
      const index = await loadSourceIndex();
      engineerNames = index.names;
      return engineerNames;
    }
        function showEngineerSuggestions() {
      if(searchTypeInput.value!=='engineer') {hideEngineerSuggestions();return;}
      const q = normalizedText(machineInput.value);
      const matches = engineerNames.filter(name=>normalizedText(name).includes(q)).slice(0,60);
      engineerSuggestions.replaceChildren();
      if (!matches.length) {
        const empty=document.createElement('div');empty.className='suggestion-empty';
        empty.textContent=engineerNames.length?'No matching engineer. Try a different name.':'No engineer names available.';
        engineerSuggestions.appendChild(empty);
      } else matches.forEach((name,index)=>{
        const btn=document.createElement('button');btn.type='button';btn.className='suggestion-item';btn.role='option';
        btn.id='engineer-option-'+index;btn.setAttribute('aria-selected','false');
        btn.textContent=name;
        btn.addEventListener('mousedown',event=>event.preventDefault());
        btn.addEventListener('click',()=>chooseEngineer(name));
        engineerSuggestions.appendChild(btn);
      });
      engineerSuggestions.hidden=false;showingSuggestions=true;
      machineInput.setAttribute('aria-expanded','true');activeSuggestion=-1;
    }
    function chooseEngineer(name) {
      machineInput.value=name;
      selectedEngineer=name;
      hideEngineerSuggestions();
      machineInput.focus();
      searchRows();
    }
    async function prepareEngineerSuggestions() {
      if(searchTypeInput.value!=='engineer')return;
      try {
        await loadEngineerNames();
        if(searchTypeInput.value==='engineer' && document.activeElement===machineInput)showEngineerSuggestions();
      } catch(err) {
        hideEngineerSuggestions();
        statusEl.textContent='Could not load engineer names. You can still enter a name and search.';
        statusEl.className='status error-text';
      }
    }
    function handleSuggestionKeys(event) {
      if (searchTypeInput.value!=='engineer')return false;
      if(event.key==='Escape' && showingSuggestions) {event.preventDefault();hideEngineerSuggestions();return true;}
      if(!showingSuggestions)return false;
      const options=[...engineerSuggestions.querySelectorAll('.suggestion-item')];
      if((event.key==='ArrowDown'||event.key==='ArrowUp')&&options.length) {
        event.preventDefault();
        activeSuggestion=(activeSuggestion+(event.key==='ArrowDown'?1:-1)+options.length)%options.length;
        options.forEach((option,index)=>option.setAttribute('aria-selected',String(index===activeSuggestion)));
        machineInput.setAttribute('aria-activedescendant',options[activeSuggestion].id);
        options[activeSuggestion].scrollIntoView({block:'nearest'});
        return true;
      }
      if(event.key==='Enter' && activeSuggestion>=0 && options[activeSuggestion]){
        event.preventDefault();chooseEngineer(options[activeSuggestion].textContent);return true;
      }
      return false;
    }
    async function loadSourceIndex() {
      if (csvCache.index && Date.now() - csvCache.fetchedAt < CSV_CACHE_MS) return csvCache.index;
      if (csvCache.promise) return csvCache.promise;
      csvCache.promise = (async () => {
        const response = await fetch(SHEET_CSV_URL, {cache:'no-store'});
        if (!response.ok) throw new Error('Could not access deputation source data.');
        const rows = parseRows(await response.text());
        const index = TadaCore.createIndex(rows);
        csvCache.value = rows;
        csvCache.index = index;
        csvCache.fetchedAt = Date.now();
        engineerNames = index.names;
        const oldBranch = branchFilter.value;
        const branches = [...new Set(rows.map(row=>String(row.Location || '').trim()).filter(Boolean))]
          .sort((a,b)=>a.localeCompare(b));
        branchFilter.replaceChildren(new Option('All branches',''), ...branches.map(name=>new Option(name,name)));
        branchFilter.value = oldBranch;
        return index;
      })();
      try { return await csvCache.promise; } finally { csvCache.promise = null; }
    }
    async function loadSourceRows() {
      return (await loadSourceIndex()).rows;
    }
        const LIST_HEADERS = ['S.No.', 'Date', 'Engineer Name', 'Call Type', 'Complaint', 'Customer Name', 'Machine No.', "Site's Location", 'Mode Of Transport', 'Total KM', 'TA Amt.', 'DA Amount', 'Hotel Charges', 'Total TA + DA'];

    const landingPage = document.getElementById('landingPage');
    const appPage = document.getElementById('appPage');
    const preparedByInput = document.getElementById('preparedBy');
    const previousListNoInput = document.getElementById('previousListNo');
    const viewPreviousListBtn = document.getElementById('viewPreviousListBtn');
    const previousListStatus = document.getElementById('previousListStatus');
    const createListBtn = document.getElementById('createListBtn');
    const newListBtn = document.getElementById('newListBtn');
    const currentListInfo = document.getElementById('currentListInfo');
    const machineInput = document.getElementById('machineNo');
    const searchBtn = document.getElementById('searchBtn');
    const statusEl = document.getElementById('status');
    const resultTable = document.getElementById('resultTable');
    const resultTbody = resultTable.querySelector('tbody');
    const currentListTable = document.getElementById('currentListTable');
    const currentListTbody = currentListTable.querySelector('tbody');
    const emptyListMessage = document.getElementById('emptyListMessage');
    const totalTaEl = document.getElementById('totalTa');
    const totalDaEl = document.getElementById('totalDa');
    const grandTotalEl = document.getElementById('grandTotal');
    const printBtn = document.getElementById('printBtn');
    const downloadBtn = document.getElementById('downloadBtn');
    const loaderOverlay = document.getElementById('loaderOverlay');
    const loaderText = document.getElementById('loaderText');
    const landingStatus = document.getElementById('landingStatus');
    const toastWrap = document.getElementById('toastWrap');
    const rowModal = document.getElementById('rowModal');
    const modalDetails = document.getElementById('modalDetails');
    const closeModalBtn = document.getElementById('closeModalBtn');
    const cancelModalBtn = document.getElementById('cancelModalBtn');
    const saveModalBtn = document.getElementById('saveModalBtn');
    const siteLocationInput = document.getElementById('siteLocationInput');
    const modeOfTransportInput = document.getElementById('modeOfTransportInput');
    const totalKmInput = document.getElementById('totalKmInput');
    const totalTaInput = document.getElementById('totalTaInput');
    const daTypeInput = document.getElementById('daTypeInput');
    const daAmountInput = document.getElementById('daAmountInput');
    const hotelChargesInput = document.getElementById('hotelChargesInput');
    const totalTaDaInput = document.getElementById('totalTaDaInput');
    const modalGrandTotal = document.getElementById('modalGrandTotal');
    const rateHint = document.getElementById('rateHint');
    const modalError = document.getElementById('modalError');

    let currentListId = null;
    let currentPreparedBy = '';
    let searchRowsCache = [];
    let currentListRows = [];
    let selectedModalRow = null;
    let saveInFlight = false;

    let xlsxLoadPromise = null;

    function setLoading(isLoading, message = 'Loading...') {
      loaderText.textContent = message;
      loaderOverlay.classList.toggle('active', isLoading);
    }

    function showToast(message, type = 'success') {
      const toast = document.createElement('div');
      toast.className = `toast ${type}`;
      toast.textContent = message;
      toastWrap.appendChild(toast);
      setTimeout(() => toast.remove(), 3200);
    }

    function todayDisplay() {
      const today = new Date();
      return `${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}/${today.getFullYear()}`;
    }

    function escapeHtml(value) {
      return String(value ?? '').replace(/[&<>"']/g, ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
    }
    function formatAmount(value) {
      return String(Math.round(Number(value || 0)));
    }

    const callAppsScriptJsonp = params => TadaApi.call(params, DEFAULT_APPS_SCRIPT_URL);
        function cleanHeader(value) {
      return String(value ?? '').toLowerCase().replace(/\s+/g, ' ').replace(/[.]/g, '').trim();
    }

    function formatDateValue(value) {
      if (value === null || value === undefined) return '';
      const text = String(value).trim();
      if (!text) return '';
      const numeric = Number(text);
      if (!Number.isNaN(numeric) && /^\d+(\.\d+)?$/.test(text)) {
        const excelEpoch = new Date(Date.UTC(1899, 11, 30));
        const parsedDate = new Date(excelEpoch.getTime() + Math.floor(numeric) * 86400000);
        return `${String(parsedDate.getUTCDate()).padStart(2, '0')}/${String(parsedDate.getUTCMonth() + 1).padStart(2, '0')}/${parsedDate.getUTCFullYear()}`;
      }
      const parts = text.split(/[\/-]/).map(part => part.trim());
      if (parts.length === 3 && parts[2].length === 4) return `${parts[0].padStart(2, '0')}/${parts[1].padStart(2, '0')}/${parts[2]}`;
      const jsDate = new Date(text);
      if (!Number.isNaN(jsDate.getTime())) return `${String(jsDate.getDate()).padStart(2, '0')}/${String(jsDate.getMonth() + 1).padStart(2, '0')}/${jsDate.getFullYear()}`;
      return text;
    }

    function parseDisplayDateForSort(value) {
      const parts = String(value || '').split('/').map(Number);
      if (parts.length === 3 && parts.every(part => !Number.isNaN(part))) {
        return new Date(parts[2], parts[1] - 1, parts[0]).getTime();
      }
      const parsed = new Date(value).getTime();
      return Number.isNaN(parsed) ? 0 : parsed;
    }

    function findHeaderRowIndex(rows2d) {
      return rows2d.findIndex(row => row.some(cell => cleanHeader(cell).includes('machine no')));
    }

    function mapHeadersToIndex(headerRow) {
      const map = {};
      headerRow.forEach((header, index) => {
        const key = cleanHeader(header);
        if (key) map[key] = index;
      });
      return map;
    }

    function pick(row, headerMap, aliases) {
      for (const alias of aliases) {
        const index = headerMap[cleanHeader(alias)];
        if (index !== undefined) return row[index] ?? '';
      }
      return '';
    }

    function buildRowKey(row) { return TadaCore.rowKey(row); }
        function parseCsvRows(csvText) {
      const rows = [];
      let row = [];
      let value = '';
      let inQuotes = false;

      for (let i = 0; i < csvText.length; i += 1) {
        const char = csvText[i];
        const next = csvText[i + 1];

        if (char === '"' && inQuotes && next === '"') {
          value += '"';
          i += 1;
        } else if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          row.push(value);
          value = '';
        } else if ((char === '\n' || char === '\r') && !inQuotes) {
          if (char === '\r' && next === '\n') i += 1;
          row.push(value);
          rows.push(row);
          row = [];
          value = '';
        } else {
          value += char;
        }
      }

      if (value || row.length) {
        row.push(value);
        rows.push(row);
      }

      return rows;
    }

    function parseRows(csvText) {
      const rows2d = parseCsvRows(csvText);
      const headerIndex = findHeaderRowIndex(rows2d);
      if (headerIndex === -1) throw new Error('Header row not found in sheet.');
      const headerMap = mapHeadersToIndex(rows2d[headerIndex]);
      const dataRows = rows2d.slice(headerIndex + 1).filter(row => row.some(value => String(value).trim() !== ''));

      return dataRows.map(row => {
        const parsed = {
          DATE: formatDateValue(pick(row, headerMap, ['Date', 'DATE', 'Entry Date'])),
          Location: pick(row, headerMap, ['Location', 'Branch', "Site's Location", 'Target Place']),
          "Site's Location": pick(row, headerMap, ["Site's Location", 'Site Location', 'Target Place', 'Location', 'Branch']),
          'Engineer Name': pick(row, headerMap, ['Engineer Name', 'Name']),
          'Workshop/Onsite': pick(row, headerMap, ['Workshop/Onsite', 'Workshop Onsite', 'Workshop', 'Onsite']),
          'Call Type': pick(row, headerMap, ['Call Type', 'Type of Call']),
          Complaint: pick(row, headerMap, ['Complaint', 'Camplaint']),
          'Customer Name': pick(row, headerMap, ['Customer Name', 'Customer']),
          'Machine No.': pick(row, headerMap, ['Machine No.', 'Machine No', 'Machine Number']),
          'Call ID': pick(row, headerMap, ['Call ID', 'call id']),
          'Labour Charge': pick(row, headerMap, ['Labour Charge', 'Labor Charge', 'Labour', 'Labor'])
        };
        parsed.RowKey = buildRowKey(parsed);
        return parsed;
      });
    }

    async function getExistingRows(rowKeys) {
      const data = await callAppsScriptJsonp({ action: 'getExistingRows', payload: JSON.stringify({ rowKeys }) });
      if (!data || data.ok !== true) throw new Error('Duplicate check failed.');
      return data.existing || {};
    }

    async function createNewList() {
      const preparedBy = preparedByInput.value.trim();
      if (!preparedBy) {
        landingStatus.textContent = 'Please select Prepared By.';
        landingStatus.className = 'status error-text';
        return;
      }
      createListBtn.disabled = true;
      setLoading(true, 'Creating list in Google Sheet...');
      landingStatus.textContent = '';
      try {
        const requestId = 'tada_' + Date.now() + '_' + Math.floor(Math.random() * 1000000);
        const data = await callAppsScriptJsonp({ action: 'createList', payload: JSON.stringify({ preparedBy, requestId }) });
        if (!data || data.ok !== true || !data.listId) throw new Error('Server did not confirm the list number.');
        openList(data.listId, preparedBy);
        showToast('List No. ' + data.listId + ' created successfully.');
      } catch (err) {
        landingStatus.textContent = 'List creation was not confirmed. It may have succeeded; check the Lists sheet before creating another list.';
        landingStatus.className = 'status error-text';
        showToast('Cannot confirm list creation. Check the list history before retrying.', 'error');
      } finally {
        createListBtn.disabled = false;
        setLoading(false);
      }
    }

    function openList(listId, preparedBy) {
      currentListId = listId;
      currentPreparedBy = preparedBy;
      currentListRows = [];
      currentListInfo.textContent = `List No: ${listId} | Prepared By: ${preparedBy}`;
      landingPage.hidden = true;
      appPage.hidden = false;
      renderCurrentList();
      machineInput.focus();
    }

    function normalizeListItem(row) {
      return {
        ...row,
        Date: row.Date || row['Entry Date'] || row.DATE || '',
        "Site's Location": row["Site's Location"] || row['Site Location'] || row.Location || '',
        'Mode Of Transport': row['Mode Of Transport'] || row['Mode of Transport'] || row.Transport || '',
        'TA Amt.': row['TA Amt.'] || row['Total TA'] || '0',
        'Hotel Charges': row['Hotel Charges'] || row['Hotel Charge'] || '0',
        'Total TA + DA': row['Total TA + DA'] || '0'
      };
    }

    function openExistingList(listId, preparedBy, rows) {
      currentListId = listId;
      currentPreparedBy = preparedBy || '';
      currentListRows = (rows || []).map(normalizeListItem);
      currentListInfo.textContent = `List No: ${listId} | Prepared By: ${currentPreparedBy || '-'}`;
      landingPage.hidden = true;
      appPage.hidden = false;
      renderCurrentList();
      machineInput.focus();
    }

    async function loadPreviousList() {
      const listId = previousListNoInput.value.trim();
      if (!listId) {
        previousListStatus.textContent = 'Please enter a List No.';
        previousListStatus.className = 'status error-text';
        return;
      }
      setLoading(true, 'Loading previous list...');
      previousListStatus.textContent = '';
      try {
        const data = await callAppsScriptJsonp({ action: 'getList', listId });
        if (!data || data.ok !== true || !Array.isArray(data.rows) || data.rows.length === 0) {
          previousListStatus.textContent = 'No saved rows found for List No. ' + listId + '.';
          previousListStatus.className = 'status error-text';
          return;
        }
        openExistingList(listId, data.preparedBy, data.rows);
        showToast('List No. ' + listId + ' loaded.');
      } catch (err) {
        previousListStatus.textContent = 'Could not load this list from Google Sheet. Retry when connected.';
        previousListStatus.className = 'status error-text';
      } finally {
        setLoading(false);
      }
    }

    async function searchRows() {
      const query=machineInput.value.trim();
      hideEngineerSuggestions();
      if (!query) {
        statusEl.textContent='Please enter a search value.';
        statusEl.className='status error-text';
        return;
      }
      setLoading(true, 'Searching deputation records...');
      resultTable.hidden=true;
      resultPager.hidden=true;
      resultTbody.replaceChildren();
      searchRowsCache=[];
      resultPage=0;
      statusEl.textContent='';
      statusEl.className='status muted';
      searchBtn.disabled=true;
      try {
        const index = await loadSourceIndex();
        const type=searchTypeInput.value;
        const nameQuery=normalizedText(query);
        const exactName=type==='engineer' && selectedEngineer && normalizedText(selectedEngineer)===nameQuery;
        const from = dateFromInput.value ? new Date(dateFromInput.value + 'T00:00:00').getTime() : null;
        const to = dateToInput.value ? new Date(dateToInput.value + 'T23:59:59').getTime() : null;
        if (from !== null && to !== null && from > to)
          throw new Error('From Date cannot be later than To Date.');
        const matching=[...TadaCore.search(index,type,query,exactName)]
          .filter(row => {
            if (branchFilter.value && row.Location !== branchFilter.value) return false;
            if (from === null && to === null) return true;
            const date = parseDisplayDateForSort(row.DATE);
            return date && (from === null || date >= from) && (to === null || date <= to);
          })
          .sort((a,b)=>parseDisplayDateForSort(b.DATE)-parseDisplayDateForSort(a.DATE));
        searchRowsCache=matching.map(row=>({...row,existingListNo:null,addedToCurrent:currentListRows.some(x=>x.RowKey===row.RowKey)}));
        if(!searchRowsCache.length){
          statusEl.textContent='No matching records found.';
          statusEl.className='status muted';
          return;
        }
        await loadResultPage(0);
        statusEl.textContent=searchRowsCache.length+' matching record(s). Select an entry to calculate TA/DA.';
        statusEl.className='status success-text';
      } catch(err){
        statusEl.textContent='Search unavailable: '+(err.message||'Please retry.');
        statusEl.className='status error-text';
        resultTable.hidden=true;
        resultPager.hidden=true;
      } finally { searchBtn.disabled=false;setLoading(false); }
    }

    async function loadResultPage(page) {
      const pageCount=Math.ceil(searchRowsCache.length/RESULTS_PER_PAGE);
      if(!pageCount)return;
      const nextPage=Math.min(Math.max(0,page),pageCount-1);
      prevResultPage.disabled=true;nextResultPage.disabled=true;
      const first=nextPage*RESULTS_PER_PAGE;
      const visible=searchRowsCache.slice(first,first+RESULTS_PER_PAGE);
      // Only check RowKeys on the visible page to keep JSONP URLs safely small.
      const existing=await getExistingRows([...new Set(visible.map(row=>row.RowKey).filter(Boolean))]);
      const currentKeys=new Set(currentListRows.map(row=>row.RowKey));
      visible.forEach(row=>{
        row.existingListNo=existing[row.RowKey]||null;
        row.addedToCurrent=currentKeys.has(row.RowKey);
      });
      resultPage=nextPage;
      renderSearchRows();
      resultPager.hidden=pageCount<=1;
      resultRange.textContent='Showing '+(first+1)+'–'+Math.min(first+RESULTS_PER_PAGE,searchRowsCache.length)+' of '+searchRowsCache.length;
      resultPageLabel.textContent='Page '+(nextPage+1)+' / '+pageCount;
      prevResultPage.disabled=nextPage===0;nextResultPage.disabled=nextPage>=pageCount-1;
    }

    async function changeResultPage(direction) {
      prevResultPage.disabled=true;nextResultPage.disabled=true;
      try {await loadResultPage(resultPage+direction);}
      catch(err) {statusEl.textContent='Could not check duplicate records. Please retry.';statusEl.className='status error-text';}
    }

        function renderSearchRows() {
      resultTbody.innerHTML = '';
      searchRowsCache.slice(resultPage * RESULTS_PER_PAGE, (resultPage+1) * RESULTS_PER_PAGE).forEach((row, index) => {
        const tr = document.createElement('tr');
        const actionTd = document.createElement('td');
        const btn = document.createElement('button');
        btn.type = 'button';

        if (row.addedToCurrent) {
          tr.className = 'added-row';
          btn.className = 'btn-added';
          btn.textContent = '✓';
          btn.disabled = true;
        } else if (row.existingListNo) {
          tr.className = 'duplicate-row';
          btn.className = 'btn-duplicate';
          btn.textContent = '✓';
          btn.disabled = true;
        } else {
          btn.className = 'btn-add';
          btn.textContent = '+';
          btn.addEventListener('click', () => openRowModal(resultPage * RESULTS_PER_PAGE + index));
        }

        actionTd.appendChild(btn);
        tr.appendChild(actionTd);
        ['DATE', "Site's Location", 'Engineer Name', 'Call Type', 'Complaint', 'Customer Name', 'Machine No.'].forEach(header => {
          const td = document.createElement('td');
          td.textContent = row[header] || '';
          tr.appendChild(td);
        });
        resultTbody.appendChild(tr);
      });
      resultTable.hidden = false;
    }

    function openRowModal(index) {
      selectedModalRow = searchRowsCache[index];
      if (String(selectedModalRow['Workshop/Onsite'] || '').trim().toLowerCase() === 'workshop') {
        window.alert('Workshop call is not eligible for TA-DA');
        showToast('Workshop call is not eligible for TA-DA.', 'error');
        selectedModalRow = null;
        return;
      }
      modalDetails.innerHTML = '';
      [
        ['Machine No.', selectedModalRow['Machine No.']],
        ['Customer Name', selectedModalRow['Customer Name']],
        ['Engineer Name', selectedModalRow['Engineer Name']],
        ['Call ID', selectedModalRow['Call ID']],
        ['Complaint', selectedModalRow.Complaint]
      ].forEach(([label, value]) => {
        const item = document.createElement('div');
        item.className = 'detail-item';
        item.innerHTML = `<span>${escapeHtml(label)}</span>${escapeHtml(value || '-')}`;
        modalDetails.appendChild(item);
      });
      siteLocationInput.value = selectedModalRow["Site's Location"] || '';
      modeOfTransportInput.value = 'Bike';
      totalKmInput.value = '';
      daTypeInput.value = '';
      daAmountInput.value = '0';
      hotelChargesInput.value = '';
      updateModalCalculations();
      modalError.textContent = '';
      rowModal.classList.add('active');
      document.body.classList.add('modal-open');
      totalKmInput.focus();
    }

    function closeModal() {
      rowModal.classList.remove('active');
      document.body.classList.remove('modal-open');
      selectedModalRow = null;
    }

    function getModalAmounts() {
      return TadaCore.calculate({
        mode: modeOfTransportInput.value,
        kmText: totalKmInput.value,
        manualTaText: totalTaInput.value,
        daType: daTypeInput.value,
        otherDaText: daAmountInput.value,
        hotelText: hotelChargesInput.value
      });
    }
        function updateModalCalculations() {
      const amounts = getModalAmounts();
      const isOtherDa = daTypeInput.value === 'Other';
      totalTaInput.readOnly = amounts.isPerKm;
      if (amounts.isPerKm) totalTaInput.value = formatAmount(amounts.totalTa);
      rateHint.textContent = amounts.isCar ? 'Car: ₹7.25 per km · rounded to nearest rupee' : amounts.isBike ? 'Bike: ₹3.15 per km · rounded to nearest rupee' : 'Enter TA manually for bus/train';
      modalGrandTotal.textContent = '₹' + Number(amounts.totalTaDa).toLocaleString('en-IN');
      daAmountInput.readOnly = !isOtherDa;
      if (!isOtherDa) daAmountInput.value = formatAmount(amounts.daAmount);
      totalTaDaInput.value = formatAmount(amounts.totalTaDa);
      saveModalBtn.disabled = !amounts.validKm || !amounts.validManualTa || !amounts.validHotel || !amounts.validDa;
      if (!amounts.validKm && totalKmInput.value !== '') modalError.textContent = 'Total KM must be greater than or equal to 0.';
      else if (!amounts.validManualTa) modalError.textContent = 'TA Amt. must be greater than or equal to 0.';
      else if (!amounts.validDa) modalError.textContent = 'Other DA must be a non-negative amount.';
      else if (!amounts.validHotel) modalError.textContent = 'Hotel Charges must be greater than or equal to 0.';
      else modalError.textContent = '';
    }

    async function saveModalRow() {
      if (!selectedModalRow) return;
      const amounts = getModalAmounts();
      if (!amounts.validKm) {
        modalError.textContent = 'Total KM is required and must be greater than or equal to 0.';
        return;
      }
      if (!amounts.validManualTa) {
        modalError.textContent = 'TA Amt. must be greater than or equal to 0.';
        return;
      }
      if (!amounts.validHotel || !amounts.validDa) {
        modalError.textContent = 'DA and hotel charges must be valid non-negative amounts.';
        return;
      }

      if (saveInFlight) return;
      saveInFlight = true;
      saveModalBtn.disabled = true;
      setLoading(true, 'Saving row...');
      // List numbers are now server-confirmed before the builder opens.

      const item = {
        'List No.': currentListId,
        'Prepared By': currentPreparedBy,
        RowKey: selectedModalRow.RowKey,
        'S.No.': currentListRows.length + 1,
        'Entry Date': selectedModalRow.DATE,
        Date: selectedModalRow.DATE,
        'Engineer Name': selectedModalRow['Engineer Name'],
        'Call Type': selectedModalRow['Call Type'],
        Complaint: selectedModalRow.Complaint,
        'Customer Name': selectedModalRow['Customer Name'],
        'Machine No.': selectedModalRow['Machine No.'],
        'Call ID': selectedModalRow['Call ID'],
        'Labour Charge': selectedModalRow['Labour Charge'],
        "Site's Location": siteLocationInput.value.trim(),
        'Mode Of Transport': amounts.modeOfTransport,
        'Total KM': formatAmount(amounts.km),
        'TA Rate': amounts.isPerKm ? amounts.applicableRate.toFixed(2) : '',
        'Total TA': formatAmount(amounts.totalTa),
        'TA Amt.': formatAmount(amounts.totalTa),
        'DA Type': amounts.daType,
        'DA Amount': formatAmount(amounts.daAmount),
        'Hotel Charges': formatAmount(amounts.hotelCharges),
        'Total TA + DA': formatAmount(amounts.totalTaDa)
      };

      try {
        const data = await callAppsScriptJsonp({ action: 'appendListItem', payload: JSON.stringify({ item }) });
        if (data.duplicate) throw data;
        addItemLocally(item);
        markSearchRowAdded(item.RowKey);
        closeModal();
        showToast('Entry saved to Google Sheet.');
      } catch (err) {
        // A lost response does not mean the server failed. Reconcile before suggesting a retry.
        let reconciliation = 'unknown';
        try {
          const existing = await getExistingRows([item.RowKey]);
          const foundList = existing[item.RowKey];
          if (foundList) {
            if (String(foundList) === String(currentListId)) {
              const savedList = await callAppsScriptJsonp({ action:'getList', listId: currentListId });
              const confirmed = savedList.rows?.find(row => row.RowKey === item.RowKey);
              if (confirmed) {
                reconciliation = 'saved';
                if (!currentListRows.some(row => row.RowKey === item.RowKey))
                  addItemLocally(normalizeListItem(confirmed));
              }
            } else {
              reconciliation = 'duplicate';
              markSearchRowDuplicate(item.RowKey, foundList);
              showToast('Already saved in List No. '+foundList+'.', 'error');
            }
          } else reconciliation = 'not-saved';
        } catch (_) {
          // Keep the editor open when we cannot determine the server's state.
        }
        if (reconciliation === 'saved') {
          markSearchRowAdded(item.RowKey);
          closeModal();
          showToast('Entry confirmed saved in Google Sheet.');
        } else if (reconciliation === 'duplicate') {
          closeModal();
        } else {
          modalError.textContent = reconciliation === 'not-saved'
            ? 'Entry was not saved. Review the details and try again.'
            : 'Save status could not be confirmed. Check your connection before retrying to avoid duplicates.';
          showToast('Unable to confirm entry save.', 'error');
        }
      } finally {
        saveInFlight = false;
        setLoading(false);
        if (selectedModalRow) updateModalCalculations();
      }
    }

    
    function addItemLocally(item) {
      // The server has already confirmed this entry. Browser state is only the current view.
      if (!currentListRows.some(row => row.RowKey === item.RowKey)) currentListRows.push(item);
      renderCurrentList();
    }

        function markSearchRowAdded(rowKey) {
      searchRowsCache = searchRowsCache.map(row => row.RowKey === rowKey ? { ...row, addedToCurrent: true } : row);
      renderSearchRows();
    }

    function markSearchRowDuplicate(rowKey, listNo) {
      searchRowsCache = searchRowsCache.map(row => row.RowKey === rowKey ? { ...row, existingListNo: listNo } : row);
      renderSearchRows();
    }

    function renderCurrentList() {
      currentListTbody.innerHTML = '';
      currentListRows.forEach((row, index) => {
        row['S.No.'] = index + 1;
        const tr = document.createElement('tr');
        LIST_HEADERS.forEach(header => {
          const td = document.createElement('td');
          td.textContent = row[header] || '';
          tr.appendChild(td);
        });
        currentListTbody.appendChild(tr);
      });
      currentListTable.hidden = currentListRows.length === 0;
      emptyListMessage.hidden = currentListRows.length > 0;
      printBtn.disabled = currentListRows.length === 0;
      downloadBtn.disabled = currentListRows.length === 0;
      renderTotals();
    }

    function calculateTotals() {
      return currentListRows.reduce((totals, row) => {
        totals.ta += Number(row['TA Amt.'] || row['Total TA'] || 0);
        totals.da += Number(row['DA Amount'] || 0);
        totals.grand += Number(row['Total TA + DA'] || 0);
        return totals;
      }, { ta: 0, da: 0, grand: 0 });
    }

    function renderTotals() {
      const totals = calculateTotals();
      totalTaEl.textContent = formatAmount(totals.ta);
      totalDaEl.textContent = formatAmount(totals.da);
      grandTotalEl.textContent = formatAmount(totals.grand);
    }

    function buildPrintableHtml() {
      const totals = calculateTotals();
      const hotel = currentListRows.reduce((sum,row)=>sum+Number(row['Hotel Charges'] || 0),0);
      const rowsHtml = currentListRows.map(row =>
        '<tr>' + LIST_HEADERS.map(header=>'<td>'+escapeHtml(row[header] ?? '')+'</td>').join('') + '</tr>'
      ).join('');
      const printCss = `
        @page{size:A4 landscape;margin:10mm}
        body{font:9px Arial,sans-serif;color:#172e3f;margin:0}
        header{display:flex;align-items:flex-end;justify-content:space-between;padding:0 0 9px;border-bottom:2px solid #1c6676;margin-bottom:12px}
        h1{font-size:16px;letter-spacing:-.2px;margin:0}
        .subtitle{font-size:9px;color:#586f7e;margin-top:4px}
        .date{color:#456577;font-weight:bold}
        table{width:100%;border-collapse:collapse;table-layout:fixed}
        th,td{border:1px solid #bacbd5;padding:5px 4px;text-align:left;vertical-align:top;overflow-wrap:anywhere}
        th{background:#eaf2f5;color:#254e63;font-size:8px}
        tfoot td{background:#ecf6f4;font-weight:800}
        tr{break-inside:avoid}
        .sign{display:flex;justify-content:space-between;margin-top:36px;font-size:10px;font-weight:700}
        .footer{border-top:1px solid #d9e4e9;padding-top:8px;color:#748894;margin-top:25px;font-size:8px}
      `;
      return '<!doctype html><html><head><meta charset="utf-8"><title>TA/DA List '+escapeHtml(currentListId)+'</title><style>'
        +printCss+'</style></head><body>'
        +'<header><div><h1>FRONTIER · TA/DA LIST #'+escapeHtml(currentListId)+'</h1><div class="subtitle">Engineer Tour Allowance · Prepared By: '+escapeHtml(currentPreparedBy)+'</div></div><div class="date">Printed: '+todayDisplay()+'</div></header>'
        +'<table><thead><tr>'+LIST_HEADERS.map(header=>'<th>'+escapeHtml(header)+'</th>').join('')+'</tr></thead><tbody>'+rowsHtml+'</tbody>'
        +'<tfoot><tr><td colspan="10">TOTAL · '+currentListRows.length+' entries</td><td>'+formatAmount(totals.ta)+'</td><td>'+formatAmount(totals.da)+'</td><td>'+formatAmount(hotel)+'</td><td>'+formatAmount(totals.grand)+'</td></tr></tfoot></table>'
        +'<div class="sign"><span>Prepared By: '+escapeHtml(currentPreparedBy)+'</span><span>Posted By: __________________</span></div>'
        +'<div class="footer">Generated from Frontier TA/DA List Builder</div></body></html>';
    }

    function printList() {
      const win = window.open('', '_blank');
      if (!win) {
        showToast('Popup blocked. Allow popups for this site to print the list.', 'error');
        return;
      }
      win.document.write(buildPrintableHtml());
      win.document.close();
      win.focus();
      win.print();
    }

    function loadXlsxLibrary() {
      if (window.XLSX) return Promise.resolve(window.XLSX);
      if (xlsxLoadPromise) return xlsxLoadPromise;

      xlsxLoadPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        const timeout = setTimeout(() => reject(new Error('Excel library load timed out.')), 12000);
        script.src = XLSX_CDN_URL;
        script.onload = () => {
          clearTimeout(timeout);
          resolve(window.XLSX);
        };
        script.onerror = () => {
          clearTimeout(timeout);
          reject(new Error('Excel library could not be loaded.'));
        };
        document.head.appendChild(script);
      });

      xlsxLoadPromise = xlsxLoadPromise.catch(error => {
        xlsxLoadPromise = null;
        throw error;
      });
      return xlsxLoadPromise;
    }

    function escapeCsvValue(value) {
      // Protect spreadsheet applications from evaluating imported customer strings as formulas.
      const original = String(value ?? '');
      const text = /^[=+@\-\t\r]/.test(original.trimStart()) ? "'" + original : original;
      return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    }

    function downloadCsvFallback(aoa) {
      const csv = aoa.map(row => row.map(escapeCsvValue).join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `ta_da_list_${currentListId}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    }

    async function downloadExcel() {
      setLoading(true, 'Preparing download...');
      const aoa = [
        [`TA-DA List No. - ${currentListId}`, `Date : ${todayDisplay()}`],
        [],
        LIST_HEADERS,
        ...currentListRows.map(row => LIST_HEADERS.map(header => {
          const value = row[header] ?? '';
          return ['S.No.', 'Total KM', 'TA Amt.', 'DA Amount', 'Hotel Charges', 'Total TA + DA'].includes(header)
            && value !== '' && Number.isFinite(Number(value)) ? Number(value) : value;
        })),
        [],
        ['Prepared By:', currentPreparedBy, 'Posted By:', '___________']
      ];

      try {
        const xlsx = await loadXlsxLibrary();
        const worksheet = xlsx.utils.aoa_to_sheet(aoa);
        // Readable column widths; preserve historic columns and export order.
        worksheet['!cols'] = LIST_HEADERS.map(header => ({ wch: ({
          'S.No.':7, 'Date':14, 'Engineer Name':25, 'Call Type':12,
          'Complaint':33, 'Customer Name':31, 'Machine No.':17,
          "Site's Location":24, 'Mode Of Transport':20,
          'Total KM':13, 'TA Amt.':14, 'DA Amount':14,
          'Hotel Charges':17, 'Total TA + DA':19
        })[header] || 16 }));
        worksheet['!autofilter'] = { ref: 'A3:N' + (3 + currentListRows.length) };
        const workbook = xlsx.utils.book_new();
        xlsx.utils.book_append_sheet(workbook, worksheet, 'TA_DA_List');
        xlsx.writeFile(workbook, `ta_da_list_${currentListId}.xlsx`);
        showToast('Excel downloaded.');
      } catch (err) {
        downloadCsvFallback(aoa);
        showToast('CSV downloaded because Excel library is unavailable.', 'error');
      } finally {
        setLoading(false);
      }
    }


    createListBtn.addEventListener('click', createNewList);
    viewPreviousListBtn.addEventListener('click', loadPreviousList);
    previousListNoInput.addEventListener('keydown', event => { if (event.key === 'Enter') loadPreviousList(); });
    newListBtn.addEventListener('click', () => {
      appPage.hidden = true;
      landingPage.hidden = false;
      preparedByInput.focus();
    });
    searchTypeInput.addEventListener('change', () => {
      hideEngineerSuggestions();
      selectedEngineer='';
      machineInput.value='';
      machineInput.placeholder = searchTypeInput.value === 'engineer' ? 'Type to find an engineer…' : searchTypeInput.value === 'call' ? 'Enter call ID' : 'Enter machine number';
      resultTable.hidden=true;resultPager.hidden=true;statusEl.textContent='';
      if(searchTypeInput.value==='engineer')prepareEngineerSuggestions();
    });
    machineInput.addEventListener('focus',prepareEngineerSuggestions);
    machineInput.addEventListener('input',()=>{
      selectedEngineer='';
      if(searchTypeInput.value==='engineer')prepareEngineerSuggestions();
      else hideEngineerSuggestions();
    });
    machineInput.addEventListener('keydown',event=>{
      if(handleSuggestionKeys(event))return;
      if(event.key==='Enter') {event.preventDefault();searchRows();}
    });
    document.addEventListener('pointerdown',event=>{
      if(!engineerSuggestions.contains(event.target)&&event.target!==machineInput)hideEngineerSuggestions();
    });
    prevResultPage.addEventListener('click',()=>changeResultPage(-1));
    nextResultPage.addEventListener('click',()=>changeResultPage(1));
    clearSearchFilters.addEventListener('click',()=>{
      branchFilter.value=''; dateFromInput.value=''; dateToInput.value='';
      if(machineInput.value.trim()) searchRows();
    });
    searchBtn.addEventListener('click', searchRows);

    modeOfTransportInput.addEventListener('change', () => {
      // Never carry a calculated Bike/Car amount into a manually entered Bus/Train claim.
      totalTaInput.value = '';
      updateModalCalculations();
    });
    totalKmInput.addEventListener('input', updateModalCalculations);
    totalTaInput.addEventListener('input', updateModalCalculations);
    daTypeInput.addEventListener('change', updateModalCalculations);
    daAmountInput.addEventListener('input', updateModalCalculations);
    hotelChargesInput.addEventListener('input', updateModalCalculations);
    saveModalBtn.addEventListener('click', saveModalRow);
    closeModalBtn.addEventListener('click', closeModal);
    cancelModalBtn.addEventListener('click', closeModal);
    rowModal.addEventListener('click', event => { if (event.target === rowModal) closeModal(); });
    printBtn.addEventListener('click', printList);
    downloadBtn.addEventListener('click', downloadExcel);
  
