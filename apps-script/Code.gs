/**
 * Visit collector for assets/analytics.js. Paste into the Apps Script editor of
 * a Google Sheet (Extensions > Apps Script), run setup() once, then deploy as a
 * web app (Execute as: Me, Who has access: Anyone). See apps-script/README.md.
 *
 * Stores only: time received, event type, path, source, seconds, target (the link
 * clicked, or the niche chosen or typed in a demo's brand preview), page depth
 * (position of the page in the visit), visitor (random ID kept in the browser, one
 * per browser) and person (label from a ?p= link).
 * Apps Script does not expose the sender's IP to this code, so none is stored.
 * Sources starting with "teste" are test traffic and are left out of the summaries.
 */

const EVENTS_SHEET = 'events';
const HEADERS = ['received_at', 'type', 'path', 'src', 'seconds', 'target', 'depth', 'visitor', 'person'];
const TYPES = ['view', 'time', 'click', 'niche'];
const MAX_SECONDS = 4 * 60 * 60;
const MAX_DEPTH = 99;

function clean_(value, max) {
  return String(value == null ? '' : value).toLowerCase().replace(/[^a-z0-9\-\/._]/g, '').slice(0, max);
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    if (data.v !== 1 || TYPES.indexOf(data.type) === -1) return text_('ignored');
    const path = clean_(data.path, 80) || '/';
    const src = clean_(data.src, 32) || 'direct';
    const seconds = data.type === 'time' ? Math.max(0, Math.min(MAX_SECONDS, Math.round(Number(data.seconds) || 0))) : '';
    const target = data.type === 'click' || data.type === 'niche' ? clean_(data.target, 32) : '';
    const depth = Math.max(0, Math.min(MAX_DEPTH, Math.round(Number(data.depth) || 0))) || '';
    const visitor = clean_(data.visitor, 40);
    const person = clean_(data.person, 32);
    if (data.type === 'time' && !seconds) return text_('ignored');
    const book = SpreadsheetApp.getActive();
    if (!book) return text_('error: script is not attached to a sheet (create it from the sheet: Extensions > Apps Script)');
    const sheet = book.getSheetByName(EVENTS_SHEET);
    if (!sheet) return text_('error: no "events" tab, run setup() once in the editor');
    sheet.appendRow([new Date(), data.type, path, src, seconds, target, depth, visitor, person]);
    return text_('ok');
  } catch (err) {
    // The message names the failing step (e.g. a missing permission); it holds no visitor data.
    return text_('error: ' + String(err && err.message ? err.message : err).slice(0, 160));
  }
}

function doGet() {
  return text_('collector is running');
}

function text_(s) {
  return ContentService.createTextOutput(s).setMimeType(ContentService.MimeType.TEXT);
}

/** Run once: creates the events sheet and summary tabs. Safe to re-run. */
function setup() {
  const book = SpreadsheetApp.getActive();
  let events = book.getSheetByName(EVENTS_SHEET);
  if (!events) events = book.insertSheet(EVENTS_SHEET);
  events.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
  events.setFrozenRows(1);

  const summaries = {
    'by page': '=QUERY(events!A:I, "select C, count(B) where B = \'view\' and not D starts with \'teste\' group by C order by count(B) desc label C \'path\', count(B) \'visits\'", 1)',
    'time by page': '=QUERY(events!A:I, "select C, sum(E), count(E) where B = \'time\' and not D starts with \'teste\' group by C order by sum(E) desc label C \'path\', sum(E) \'visible seconds\', count(E) \'time events\'", 1)',
    'by source': '=QUERY(events!A:I, "select D, count(B) where B = \'view\' and not D starts with \'teste\' group by D order by count(B) desc label D \'source\', count(B) \'visits\'", 1)',
    'page x source': '=QUERY(events!A:I, "select C, count(B) where B = \'view\' and not D starts with \'teste\' group by C pivot D label C \'path\'", 1)',
    'clicks': '=QUERY(events!A:I, "select C, F, count(B) where B = \'click\' and not D starts with \'teste\' group by C, F order by count(B) desc label C \'path\', F \'target\', count(B) \'clicks\'", 1)',
    // Niches chosen in the demos' brand preview; "outro-…" is what the visitor typed under "Other".
    'niches': '=QUERY(events!A:I, "select F, count(B) where B = \'niche\' and not D starts with \'teste\' group by F order by count(B) desc label F \'niche\', count(B) \'times\'", 1)',
    'clicks by source': '=QUERY(events!A:I, "select D, count(B) where B = \'click\' and not D starts with \'teste\' group by D pivot F label D \'source\'", 1)',
    // Views by position in the visit: row 1 = visits, row 2 = visits that opened a
    // second page. 1 - (row 2 / row 1) is the share of visitors who left at once.
    'pages per visit': '=QUERY(events!A:I, "select G, count(B) where B = \'view\' and not D starts with \'teste\' and G is not null group by G order by G label G \'page in visit\', count(B) \'views\'", 1)',
    // One row per visitor (a random ID per browser): first and last visit, views.
    'visitors': '=QUERY(events!A:I, "select H, min(A), max(A), count(B) where B = \'view\' and H is not null and not D starts with \'teste\' group by H order by max(A) desc label H \'visitor\', min(A) \'first seen\', max(A) \'last seen\', count(B) \'views\'", 1)',
    // Person links (?p=): one row per label and device.
    'people': '=QUERY(events!A:I, "select I, H, min(A), max(A), count(B) where B = \'view\' and I is not null and not D starts with \'teste\' group by I, H order by max(A) desc label I \'person\', H \'visitor\', min(A) \'first seen\', max(A) \'last seen\', count(B) \'views\'", 1)',
    'landing pages': '=QUERY(events!A:I, "select C, count(B) where B = \'view\' and not D starts with \'teste\' and G = 1 group by C order by count(B) desc label C \'landing path\', count(B) \'visits\'", 1)',
  };
  Object.keys(summaries).forEach(function (name) {
    let sheet = book.getSheetByName(name);
    if (!sheet) sheet = book.insertSheet(name);
    sheet.getRange('A1').setFormula(summaries[name]);
  });
}
