# TA-DA Calculation System (Google Sheet)

Simple production-ready web page for two users to:
- create a unique TA/DA List No.,
- choose **Prepared By** without login,
- view previous lists by List No.,
- search Google Sheet rows by exact `Machine No.`,
- add available rows with a `+` button,
- block rows already saved in any list using `DATE + Engineer Name + Machine No.` as `RowKey`,
- enter Total KM, DA type, editable site location, and hotel charges in a modal,
- calculate rounded TA/DA totals automatically,
- print or download the list.

## Engineer autocomplete + minimal summary (December 2026)

- Engineer Name search now offers a keyboard-accessible dropdown populated from **unique names in the current deputation CSV**. Suggestions filter as you type, select a name to run an exact-name search, and support Arrow Up/Down, Enter and Escape.
- Full search history is **paginated 40 results at a time**, with server duplicate checks for visible entries. No fixed 60-record rejection.
- TA/DA figures use a **flat, borderless summary strip** instead of three oversized cards; buttons use more distinctive shapes with restrained hover motion.
- The existing Google Sheet, Apps Script, calculations, duplicate rules, saved lists, printing and Excel exports remain unchanged.
- Suggestions depend on successful access to the source CSV; if it is unavailable, manual name search remains available once the source is reachable.

## Visual redesign + Car transport (December 2026)

- Full-screen visual refresh with external `redesign.css`: corporate navy header, compact list workspace, responsive controls, new landing panel, and a rebuilt white calculation dialog.
- Added **Car** to transport options. **Bike = ₹3.15/km**, **Car = ₹7.25/km** (rounded to the nearest rupee, consistent with the current Bike method).
- Bus and Train retain **manual TA entry**; DA amounts and hotel charges remain unchanged.
- The chosen mode, per-kilometre rate, TA, DA and total are saved through the existing Apps Script fields; **no database changes required**.
- Switching transport resets the previous TA input to avoid carrying calculated rates into a manual entry.
- Verification, approval and payment workflows have intentionally **not** been added.

## Updated builder (December 2026)

The frontend has been refreshed into a compact navy/teal interface while retaining the existing Google Sheets + Apps Script backend.

- Search deputation entries by **exact Machine Number**, **exact Call ID**, or **partial Engineer Name**.
- Source CSV is cached for 2 minutes in the current page to speed up repeat searches; each search still checks saved RowKeys against the server.
- List numbers are created by Apps Script before opening the entry builder.
- An entry is shown as saved **only after the Google Sheet confirms the save**. A failed save remains in the form for retry, rather than silently becoming a browser-only entry.
- Existing workshop restriction, Bike TA rate (3.15/km), DA types (Half 125 / Full 250 / Other), manual Bus/Train TA, hotel charges, historical lists, printing and Excel export are retained.
- Search results are capped at 60 to avoid excessively long legacy JSONP requests.

**Scope:** list preparation only. Verification and approval remain in another system.

**Operational note:** The GitHub Pages interface relies on the preexisting Apps Script Web App URL in `index.html` and the source sheet CSV export. Both must remain reachable. Browser storage is *not* a substitute for the authoritative Google Sheet.

## Run

Open `index.html` in a browser. The first screen shows **Prepared By**, **Create List**, and **View Previous List**.

## Important Apps Script note

The deployed Apps Script Web App URL is built into `index.html` as `DEFAULT_APPS_SCRIPT_URL`, so users do not see or enter it on the frontend.

Because backend logic checks duplicate `RowKey` values before saving, redeploy `apps-script/Code.gs` after changing it:

1. Open the Google Sheet.
2. Go to **Extensions > Apps Script**.
3. Paste the contents of `apps-script/Code.gs`.
4. Click **Deploy > Manage deployments**.
5. Edit the current Web App deployment or create a new deployment.
6. Set **Execute as** to yourself.
7. Set **Who has access** to the users who need to save rows.
8. If you create a new deployment URL, replace `DEFAULT_APPS_SCRIPT_URL` in `index.html`.

## Google Sheet tabs used

The Apps Script creates/uses:
- `Lists` for List No., Prepared By, and Created At.
- `List_Items` for selected TA/DA rows and duplicate RowKey checks.

## Local fallback

If Apps Script is unavailable, the page can still add rows locally in the current browser, but those rows are not shared with the other user and are not protected by backend duplicate checks.
