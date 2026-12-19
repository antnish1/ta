# TA/DA safe release checklist

## Scope and invariants
- Only search, selection, calculation, list preparation, saved-list recall, print and export.
- Keep the existing spreadsheet ID, column headers, historical rows, list numbers, and RowKey format.
- Preserve Bike ₹3.15/km, Car ₹7.25/km, manual Bus/Train TA, Half DA ₹125, Full DA ₹250, custom DA and hotel totals.

## Before merging frontend
1. Run `npm run check` and review the pull-request diff.
2. Confirm the site references `styles.css`, `core.js`, `api.js`, `app.js` in order.
3. Test a source CSV export in a browser; engineer names and branches must populate.
4. Test a machine search, call ID search, engineer autocomplete and >40 result pagination.
5. Test date and branch filters and clearing them.
6. Test an *existing* list ID using `getList`, then print/Excel; do not create production records only to test the UI.
7. Confirm all working buttons function on mobile and desktop.

## Back-end: deploy manually only after testing
The GitHub `apps-script/Code.gs` file is **not** automatically published to Apps Script.

1. Make a backup copy of the **Old TADA** spreadsheet, including `Lists` and `List_Items`.
2. Create a *separate test Apps Script project and test spreadsheet*. Set the copied script's `SPREADSHEET_ID` to that test spreadsheet.
3. Execute the backend tests with mock services (`npm run check`) and exercise createList, appendListItem, getExistingRows, getList with test records on the test spreadsheet.
4. Verify repeated `createList` calls with the same `requestId` return the same number. Verify a repeated item in its own list returns `alreadySaved`, and another list rejects that RowKey.
5. In the production Apps Script editor, back up the current deployed `Code.gs` and **only then** paste the reviewed version of `apps-script/Code.gs` from GitHub.
6. Use **Deploy → Manage deployments → Edit** and publish the updated version to the same Web App URL. Verify deployment permissions remain unchanged.
7. If you instead create a new Web App URL, edit the frontend's `DEFAULT_APPS_SCRIPT_URL` before publishing it.
8. On production, perform read-only checks first (getList and getExistingRows). Perform a new write only under an approved operational test procedure, avoiding dummy financial records.

## Regression tests
- Previous-list lookup and numbering, including a list containing no rows.
- Bike/Car at 82 km, 100 km and 150 km; manual Bus/Train; Half/Full/Other DA and hotel charges.
- Duplicate in same list versus different list.
- Disconnected/slow connection and lost response: ensure no false success.
- Engineer name with many calls, exact vs partial matching, date filters and pagination.
- Print A4 landscape and Excel/CSV using an existing list.
- Mobile viewport, keyboard navigation and accessible focus indicators.

## Rollback
- Frontend: revert the merge commit on GitHub `main`, or restore the pre-release version of the static site files.
- Backend: select the previous Apps Script deployment version (or restore the backed-up Code.gs and redeploy).
- Never roll back by deleting existing `Lists` or `List_Items` rows.
- If data changed during deployment, reconcile it before changing anything else.

## Known limitations
- Apps Script is called via JSONP GET for legacy browser compatibility. This is not authentication.
- The CSV search still requires the Google Sheet to be accessible to the browser. A cached in-tab index improves repeated searches but does not remove the initial download.
- There is no automated real-browser integration environment wired to the Apps Script deployment; manual smoke testing is required.
- Apps Script and Sheets do not provide a cross-service transaction, so a failure between writing a row and recording an idempotency key can still require human reconciliation.
