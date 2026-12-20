/**
 * Visit collector for assets/analytics.js. Paste into the Apps Script editor of
 * a Google Sheet (Extensions > Apps Script), run setup() once, then deploy as a
 * web app (Execute as: Me, Who has access: Anyone). See apps-script/README.md.
 *
 * Stores: time received, event type, path, source, seconds, target (the link
 * clicked, or the niche chosen or typed in a demo's brand preview), page depth
 * (position of the page in the visit), visitor (random ID kept in the visitor's
 * browser; tells people apart, one per browser) and person (label from a
 * personalised ?p= link, empty otherwise).
 * Apps Script does not expose the sender's IP to this code, so none is stored.
 * Any source starting with "teste" is test traffic and is left out of the summaries.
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

  // Summaries leave out test traffic (any source starting with "teste").
  const summaries = {
    'by page': '=QUERY(events!A:I, "select C, count(B) where B = \'view\' and not D starts with \'teste\' group by C order by count(B) desc label C \'path\', count(B) \'views\'", 1)',
    'time by page': '=QUERY(events!A:I, "select C, sum(E), count(E) where B = \'time\' and not D starts with \'teste\' group by C order by sum(E) desc label C \'path\', sum(E) \'visible seconds\', count(E) \'time events\'", 1)',
    'by source': '=QUERY(events!A:I, "select D, count(B) where B = \'view\' and not D starts with \'teste\' group by D order by count(B) desc label D \'source\', count(B) \'views\'", 1)',
    'page x source': '=QUERY(events!A:I, "select C, count(B) where B = \'view\' and not D starts with \'teste\' group by C pivot D label C \'path\'", 1)',
    'clicks': '=QUERY(events!A:I, "select C, F, count(B) where B = \'click\' and not D starts with \'teste\' group by C, F order by count(B) desc label C \'path\', F \'target\', count(B) \'clicks\'", 1)',
    // Niches chosen in the demos' brand preview; "outro-…" is what the visitor typed under "Other".
    'niches': '=QUERY(events!A:I, "select F, count(B) where B = \'niche\' and not D starts with \'teste\' group by F order by count(B) desc label F \'niche\', count(B) \'times\'", 1)',
    'clicks by source': '=QUERY(events!A:I, "select D, count(B) where B = \'click\' and not D starts with \'teste\' group by D pivot F label D \'source\'", 1)',
    // Views by position in the visit: row 1 = visits, row 2 = visits that opened a
    // second page. 1 - (row 2 / row 1) is the share of visitors who left at once.
    'pages per visit': '=QUERY(events!A:I, "select G, count(B) where B = \'view\' and G is not null and not D starts with \'teste\' group by G order by G label G \'page in visit\', count(B) \'views\'", 1)',
    'landing pages': '=QUERY(events!A:I, "select C, count(B) where B = \'view\' and G = 1 and not D starts with \'teste\' group by C order by count(B) desc label C \'landing path\', count(B) \'visits\'", 1)',
    // One row per browser: number of rows = distinct visitors.
    'visitors': '=QUERY(events!A:I, "select H, min(A), max(A), count(B) where B = \'view\' and H is not null and not D starts with \'teste\' group by H order by max(A) desc label H \'visitor\', min(A) \'first seen\', max(A) \'last seen\', count(B) \'views\'", 1)',
    // Personalised links (?p=): who opened, on which browser, when and how much.
    'people': '=QUERY(events!A:I, "select I, H, min(A), max(A), count(B) where B = \'view\' and I is not null and not D starts with \'teste\' group by I, H order by max(A) desc label I \'person\', H \'visitor\', min(A) \'first seen\', max(A) \'last seen\', count(B) \'views\'", 1)',
  };
  Object.keys(summaries).forEach(function (name) {
    let sheet = book.getSheetByName(name);
    if (!sheet) sheet = book.insertSheet(name);
    sheet.getRange('A1').setFormula(summaries[name]);
  });
  book.setSpreadsheetTimeZone('America/Sao_Paulo');
  setupDashboard_();
}

/* ---------------------------------------------------------------------------
 * Dashboard: charts on the "dashboard" tab, fed by tables that
 * refreshDashboard() writes to the hidden "dashboard data" tab.
 * Real traffic only: sources starting with "teste" and /tests/ paths are left out.
 * A visitor is a distinct `visitor` ID; old rows without one count once per landing view.
 * setup() builds the tab, an hourly refresh and a "Dashboard" menu (Atualizar agora).
 * ------------------------------------------------------------------------- */

const DASH_SHEET = 'dashboard';
const DASH_DATA_SHEET = 'dashboard data';
const WEEKDAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const CONTACT_TARGET = /whatsapp|email|mailto|contact|contato/;

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Dashboard').addItem('Atualizar agora', 'refreshDashboard').addToUi();
}

function isReal_(src, path) {
  return String(src).indexOf('teste') !== 0 && String(path).indexOf('/tests/') !== 0;
}

/** Reads events and returns rows {date, type, path, src, target, depth, key}. */
function realEvents_() {
  const sheet = SpreadsheetApp.getActive().getSheetByName(EVENTS_SHEET);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, HEADERS.length).getValues();
  const rows = [];
  values.forEach(function (r, i) {
    if (!(r[0] instanceof Date) || !isReal_(r[3], r[2])) return;
    const visitor = String(r[7] || '');
    const depth = Number(r[6]) || 0;
    // Without a visitor ID, only landing views (depth 1) can stand for a visitor.
    const key = visitor || (r[1] === 'view' && depth <= 1 ? 'row-' + i : '');
    rows.push({ date: r[0], type: r[1], path: String(r[2]), src: String(r[3]), target: String(r[5]), depth: depth, key: key });
  });
  return rows;
}

function refreshDashboard() {
  const book = SpreadsheetApp.getActive();
  const tz = book.getSpreadsheetTimeZone();
  const fmt = function (d, p) { return Utilities.formatDate(d, tz, p); };
  const rows = realEvents_();
  const views = rows.filter(function (r) { return r.type === 'view'; });
  const now = new Date();
  const day = function (d) { return fmt(d, 'yyyy-MM-dd'); };
  const today = day(now);
  const yesterday = day(new Date(now.getTime() - 864e5));
  const thisMonth = fmt(now, 'yyyy-MM');
  const lastMonthDate = new Date(Number(fmt(now, 'yyyy')), Number(fmt(now, 'MM')) - 2, 15);
  const lastMonth = fmt(lastMonthDate, 'yyyy-MM');
  const thisYear = Number(fmt(now, 'yyyy'));
  const distinct = function (list) {
    const s = {};
    list.forEach(function (r) { if (r.key) s[r.key] = true; });
    return Object.keys(s).length;
  };
  const daysAgo = function (r) { return (now.getTime() - r.date.getTime()) / 864e5; };

  // KPIs
  const last = function (n) { return views.filter(function (r) { return daysAgo(r) < n; }); };
  const clicks30 = rows.filter(function (r) { return r.type === 'click' && daysAgo(r) < 30 && CONTACT_TARGET.test(r.target); });
  const kpis = [
    ['Visitantes hoje', distinct(views.filter(function (r) { return day(r.date) === today; }))],
    ['Visitantes 7 dias', distinct(last(7))],
    ['Visitantes 30 dias', distinct(last(30))],
    ['Cliques de contato 30 dias', clicks30.length],
    ['Atualizado em', fmt(now, 'dd/MM HH:mm')],
  ];

  // 1. Last 30 days: views and visitors per day
  const daily = [['Dia', 'Visualizações', 'Visitantes']];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 864e5);
    const k = day(d);
    const list = views.filter(function (r) { return day(r.date) === k; });
    daily.push([fmt(d, 'dd/MM'), list.length, distinct(list)]);
  }

  // 2. Overlay by hour: today vs yesterday vs average of the previous 7 days (views)
  const hourly = [['Hora', 'Hoje', 'Ontem', 'Média 7 dias']];
  for (let h = 0; h < 24; h++) {
    const at = function (r) { return Number(fmt(r.date, 'H')) === h; };
    const t = views.filter(function (r) { return at(r) && day(r.date) === today; }).length;
    const y = views.filter(function (r) { return at(r) && day(r.date) === yesterday; }).length;
    const w = views.filter(function (r) { return at(r) && daysAgo(r) >= 1 && daysAgo(r) < 8; }).length / 7;
    hourly.push([h + 'h', t, y, Math.round(w * 10) / 10]);
  }

  // 3. Overlay by day of month: this month vs last month (visitors)
  const monthly = [['Dia do mês', 'Este mês', 'Mês passado']];
  for (let d = 1; d <= 31; d++) {
    const on = function (m) {
      return distinct(views.filter(function (r) { return fmt(r.date, 'yyyy-MM') === m && Number(fmt(r.date, 'd')) === d; }));
    };
    monthly.push([d, on(thisMonth), on(lastMonth)]);
  }

  // 4. Overlay by month: this year vs last year (visitors)
  const yearly = [['Mês', String(thisYear), String(thisYear - 1)]];
  for (let m = 1; m <= 12; m++) {
    const on = function (y) {
      return distinct(views.filter(function (r) { return Number(fmt(r.date, 'yyyy')) === y && Number(fmt(r.date, 'M')) === m; }));
    };
    yearly.push([MONTHS[m - 1], on(thisYear), on(thisYear - 1)]);
  }

  // 5. Weekdays and 6. hours of day (views, last 90 days)
  const recent = views.filter(function (r) { return daysAgo(r) < 90; });
  const weekdays = [['Dia da semana', 'Visualizações']];
  for (let w = 1; w <= 7; w++) {
    weekdays.push([WEEKDAYS[w - 1], recent.filter(function (r) { return Number(fmt(r.date, 'u')) === w; }).length]);
  }
  const hours = [['Hora', 'Visualizações']];
  for (let h = 0; h < 24; h++) {
    hours.push([h + 'h', recent.filter(function (r) { return Number(fmt(r.date, 'H')) === h; }).length]);
  }

  // 7. Sources (visitors, last 30 days), top 8
  const bySrc = {};
  last(30).forEach(function (r) { (bySrc[r.src] = bySrc[r.src] || []).push(r); });
  const sources = [['Origem', 'Visitantes']].concat(Object.keys(bySrc)
    .map(function (s) { return [s, distinct(bySrc[s])]; })
    .sort(function (a, b) { return b[1] - a[1]; }).slice(0, 8));
  while (sources.length < 9) sources.push(['', 0]);

  // 8. Funnel (last 30 days): visitors -> opened a 2nd page -> tried a demo -> contact click
  const recent30 = rows.filter(function (r) { return daysAgo(r) < 30; });
  const funnel = [['Etapa', 'Visitantes'],
    ['Visitaram', distinct(recent30.filter(function (r) { return r.type === 'view'; }))],
    ['Abriram 2ª página', distinct(recent30.filter(function (r) { return r.type === 'view' && r.depth >= 2; }))],
    ['Testaram uma demo', distinct(recent30.filter(function (r) { return r.type === 'niche'; }))],
    ['Clicaram em contato', distinct(recent30.filter(function (r) { return r.type === 'click' && CONTACT_TARGET.test(r.target); }))]];

  // 9. Top pages (views, last 30 days), top 10
  const byPath = {};
  last(30).forEach(function (r) { byPath[r.path] = (byPath[r.path] || 0) + 1; });
  const pages = [['Página', 'Visualizações']].concat(Object.keys(byPath)
    .map(function (p) { return [p, byPath[p]]; })
    .sort(function (a, b) { return b[1] - a[1]; }).slice(0, 10));
  while (pages.length < 11) pages.push(['', 0]);

  const data = book.getSheetByName(DASH_DATA_SHEET) || book.insertSheet(DASH_DATA_SHEET);
  data.clear();
  const tables = dashTables_();
  const content = { daily: daily, hourly: hourly, monthly: monthly, yearly: yearly, weekdays: weekdays,
    hours: hours, sources: sources, funnel: funnel, pages: pages };
  tables.forEach(function (t) {
    const v = content[t.name];
    data.getRange(1, t.col, v.length, v[0].length).setValues(v);
  });


  const dash = book.getSheetByName(DASH_SHEET);
  if (dash) dash.getRange(2, 1, kpis.length, 2).setValues(kpis);
}

/** Fixed layout of the data tab: one table per chart, side by side. */
function dashTables_() {
  return [
    { name: 'daily', col: 1, rows: 31, cols: 3, type: Charts.ChartType.COLUMN, title: 'Últimos 30 dias: visualizações e visitantes' },
    { name: 'hourly', col: 5, rows: 25, cols: 4, type: Charts.ChartType.LINE, title: 'Hoje x ontem x média de 7 dias, por hora (visualizações)' },
    { name: 'monthly', col: 10, rows: 32, cols: 3, type: Charts.ChartType.LINE, title: 'Este mês x mês passado, por dia (visitantes)' },
    { name: 'yearly', col: 14, rows: 13, cols: 3, type: Charts.ChartType.COLUMN, title: 'Este ano x ano passado, por mês (visitantes)' },
    { name: 'weekdays', col: 18, rows: 8, cols: 2, type: Charts.ChartType.COLUMN, title: 'Dias da semana (visualizações, 90 dias)' },
    { name: 'hours', col: 21, rows: 25, cols: 2, type: Charts.ChartType.COLUMN, title: 'Horários mais frequentes (visualizações, 90 dias)' },
    { name: 'sources', col: 24, rows: 9, cols: 2, type: Charts.ChartType.BAR, title: 'Origem dos visitantes (30 dias)' },
    { name: 'funnel', col: 27, rows: 5, cols: 2, type: Charts.ChartType.BAR, title: 'Funil de 30 dias: da visita ao contato' },
    { name: 'pages', col: 30, rows: 11, cols: 2, type: Charts.ChartType.BAR, title: 'Páginas mais vistas (30 dias)' },
  ];
}

/** Builds the dashboard tab, its charts and the hourly refresh. Safe to re-run. */
function setupDashboard_() {
  const book = SpreadsheetApp.getActive();
  refreshDashboard();
  const data = book.getSheetByName(DASH_DATA_SHEET);
  const dash = book.getSheetByName(DASH_SHEET) || book.insertSheet(DASH_SHEET, 0);
  dash.getCharts().forEach(function (c) { dash.removeChart(c); });
  dash.clear();
  dash.getRange('A1').setValue('Visitas reais ao site (sem tráfego de teste)').setFontWeight('bold').setFontSize(14);
  dash.setColumnWidth(1, 220);
  dashTables_().forEach(function (t, i) {
    const chart = dash.newChart()
      .setChartType(t.type)
      .addRange(data.getRange(1, t.col, t.rows, t.cols))
      .setNumHeaders(1)
      .setOption('title', t.title)
      .setOption('legend', { position: t.cols > 2 ? 'top' : 'none' })
      .setOption('width', 620)
      .setOption('height', 320)
      .setPosition(9 + Math.floor(i / 2) * 17, 1 + (i % 2) * 7, 0, 0)
      .build();
    dash.insertChart(chart);
  });
  refreshDashboard();
  const exists = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'refreshDashboard'; });
  if (!exists) ScriptApp.newTrigger('refreshDashboard').timeBased().everyHours(1).create();
}
