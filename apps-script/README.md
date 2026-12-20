# Visit collector (Google Sheets)

Free, cookie-less visit counter for the site (no IP, no fingerprinting; one random
visitor ID per browser). `assets/analytics.js` sends events;
`Code.gs` stores them in a Google Sheet you own.

## Setup (once, about 5 minutes)

1. Create a new Google Sheet, e.g. "Portfolio visits".
2. Extensions > Apps Script. Replace the editor content with `Code.gs`. Save.
3. Select the `setup` function and click Run. Accept the permission prompt
   (it only asks for access to this spreadsheet).
4. Deploy > New deployment > type **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Copy the web app URL (`https://script.google.com/macros/s/.../exec`).
6. Put it in `ENDPOINT` in `assets/analytics.js`, commit, and publish.

Opening the URL in a browser shows "collector is running".

## Reading the numbers

| Tab | Answers |
|---|---|
| `by page` | visits per path |
| `time by page` | total visible seconds per path (divide by visits for the average) |
| `by source` | visits per source (instagram, linkedin, youtube, share-wa, any tag) |
| `page x source` | visits per path and source |
| `clicks` | contact, résumé and share clicks per path |
| `clicks by source` | which source brings people who click |
| `pages per visit` | views by position in the visit: the row for 1 counts visits, the row for 2 counts visits that opened a second page. `1 − (row 2 ÷ row 1)` is the share who left at once |
| `landing pages` | the page each visit started on |
| `visitors` | one row per visitor ID: first and last seen, views. The number of rows is the number of people (see limits below) |
| `people` | one row per person label (`?p=`) and device: first and last seen, views |

Every summary tab leaves out test traffic: any source starting with `teste`
(`teste-claude`, `teste-dono`, `teste-whatsapp`...). The `events` tab keeps every row.
`setup()` also sets the sheet's time zone to America/Sao_Paulo and builds the
`dashboard` tab (first tab): 5 numbers (visitors today, 7 and 30 days, contact clicks
in 30 days, last update) and 9 charts fed by the `dashboard data` tab. The data is
rewritten every hour and from the menu **Dashboard → Atualizar agora**. It counts real
traffic only (no `teste…` source, no `/tests/` path); a visitor is a distinct visitor
ID, and an old row without one counts once per landing view.

The `depth` column (G) holds the position of the page in the visit: 1 on arrival,
+1 for each page opened from inside the site in the same tab, unchanged on reload,
1 again when someone arrives from outside. Rows from before this column existed have it empty.

The `visitor` column (H) holds a random ID (UUID) the visitor's browser made on its
first visit and keeps in its local storage. It tells different people apart, also
people on the same Wi-Fi (a site cannot read a MAC address, and the collector never
sees the IP, which is shared by everyone on one Wi-Fi anyway). It says nothing about
who the person is. Limits: one person on two browsers or devices (for example
Instagram's in-app browser and Chrome) counts as two; clearing the site's data makes
a new ID. Rows from before 2026-12-19 have it empty.

The `person` column (I) holds the label of a person link (`?p=padaria-do-joao`): the
browser that opened it keeps it and sends it on every later visit. A forwarded link
labels whoever opens it; the `visitor` column shows it is another device.

A page view is counted once per page per tab: reloads, back/forward and the double
loads of in-app browsers send no new `view` row (time and click rows still come).

## Tagging links

**Your own visits.** Open any page once with `?src=teste-dono` (any source starting
with `teste` works) in each browser you use, including Instagram's in-app browser
(open the link from a DM to yourself). That browser is then marked as a test device:
every later visit from it is recorded as `teste-dono`, even through the bio link.

Add `?src=<anything>` to a shared link. Known short tags: `ig`, `li`, `yt`, `fb`,
`wa`, `gh`, `tw`. Any other value is recorded as written, lowercased, e.g.
`?src=influencer-joana`. Example: `https://vtvdevcoder.github.io/?src=ig`.

## Updating the code

After editing `Code.gs`, use Deploy > Manage deployments > edit > Version: New
version. The URL stays the same. Run `setup()` again after an update that adds
columns or tabs; it keeps existing rows.
