# Visit collector (Google Sheets)

Free, cookie-less visit counter for the site. `assets/analytics.js` sends events;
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

The `depth` column (G) holds the position of the page in the visit: 1 on arrival,
+1 for each page opened from inside the site in the same tab, unchanged on reload,
1 again when someone arrives from outside. There is no visitor id: two rows are
never linked to the same person. Rows from before this column existed have it empty.

## Tagging links

Add `?src=<anything>` to a shared link. Known short tags: `ig`, `li`, `yt`, `fb`,
`wa`, `gh`, `tw`. Any other value is recorded as written, lowercased, e.g.
`?src=influencer-joana`. Example: `https://vtvdevcoder.github.io/?src=ig`.

## Updating the code

After editing `Code.gs`, use Deploy > Manage deployments > edit > Version: New
version. The URL stays the same. Run `setup()` again after an update that adds
columns or tabs; it keeps existing rows.
