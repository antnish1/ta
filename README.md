# Frontier TA/DA List Builder

Compact, search-first list-preparation portal. **Scope:** search deputation calls → select entry → calculate TA/DA → save to numbered list → reopen, print or export. Verification, approval and payments are handled separately and are intentionally not part of this portal.

**Production frontend:** https://antnish1.github.io/ta/

## Architecture

- `index.html` — static, accessible page markup.
- `styles.css` — consolidated responsive design system, table, modal and hover styles.
- `core.js` — testable pure calculation rules, RowKey preservation and in-browser indexed search.
- `api.js` — isolated legacy-compatible Google Apps Script JSONP transport.
- `app.js` — user interface, data parsing, autocomplete, list management, print and Excel.
- `apps-script/Code.gs` — Apps Script source mirrored in GitHub. **Editing GitHub does not automatically deploy this backend.**
- `tests/` — calculation, search and Apps Script regression tests, run with `npm test`.

Data remains in the existing **Old TADA** Google Sheet. The `Lists` and `List_Items` headers, numbering and saved records are preserved.

## Supported workflows

1. Choose Prepared By and create the next server-confirmed numbered list, or load a prior list.
2. Search exact Machine Number, exact Call ID, or partial/exact Engineer Name. Engineer suggestions originate from the deputation CSV.
3. Optionally refine by Branch and From/To Date. Queries use an index cached for 2 minutes within the tab.
4. Results are sorted by date and paginated in groups of 40, with live server duplicate checks for each visible page.
5. Select an eligible onsite record to enter the travel details and save. Workshop calls stay ineligible.
6. Print the list or export Excel, with CSV fallback when the optional Excel library is unavailable.

### Preserved calculation rules

| Transport | TA calculation |
| --- | --- |
| Bike | ₹3.15 per km, rounded to nearest rupee |
| Car | ₹7.25 per km, rounded to nearest rupee |
| Bus / Train | Manual TA |

DA: Half ₹125, Full ₹250, Other manual, or No DA; hotel charges optional. Total = TA + DA + hotel charges.

**Historical duplicate identity:** `DATE + Engineer Name + Machine No.` (lowercase and trimmed, separated by `|`). Do not change this without a reviewed data migration.

## Saving and reliability

- List creation requires a server response before the UI opens.
- A row appears saved only after server confirmation or a successful server-side reconciliation after a lost response.
- The browser does not create standalone local-only lists.
- Unknown save status is shown explicitly; never assume a timeout means the server failed.
- Backend source includes request-ID deduplication for create-list requests, a guard against cross-list duplicates and callback validation. **These specific backend improvements work only after deploying that Apps Script version.**
- The current transport is still a public JSONP GET endpoint because the legacy deployment is not an authenticated API. This is a known limitation; do not describe it as access-controlled.

## Development

Use `npm test` for pure-core and backend-mock regression checks. `npm run check` also checks JS syntax. GitHub Actions runs the same checks on pull requests and pushes.

Do not run write operations against the production spreadsheet as part of automated tests. Use a copy of the spreadsheet for integration testing before deploying an Apps Script change.

## Deployment and rollback

See [docs/RELEASE.md](docs/RELEASE.md) for the required release checklist, manual Apps Script deployment instructions and smoke tests. GitHub Pages updates when `main` is published. The Apps Script project is separate and does **not** sync from GitHub automatically.

Legacy `redesign.css` is retained in the repository for historical reference only; the new page loads `styles.css`.
