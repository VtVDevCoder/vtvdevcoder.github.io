#!/usr/bin/env node
// Runs apps-script/Code.gs against a fake Google Sheet and checks what it stores:
// every event type analytics.js sends (view, time, click, niche) lands with its
// source and target, the visitor ID and the person label land in columns H and I
// (cleaned; missing fields leave empty cells), test sources ("teste…") are kept as written and
// left out of every summary tab, unknown types and empty time events are ignored,
// and nothing beyond the allowed columns is written. `--self-test` proves the check
// fails on collectors that drop niche events, lump unknown sources, drop the
// visitor or count test traffic in the summaries.
//   node scripts/check-collector.mjs [--self-test]
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = fs.readFileSync(path.join(ROOT, 'apps-script', 'Code.gs'), 'utf8');

function run(source) {
  const rows = [];
  const formulas = {};
  let headers = [];
  let current = '';
  const sheet = { appendRow: (r) => rows.push(r), getRange: () => ({ setValues: (v) => { headers = v[0]; return { setFontWeight() {} }; }, setFormula: (f) => { formulas[current] = f; } }), setFrozenRows() {} };
  const book = { getSheetByName: (n) => { current = n; return n === 'events' ? sheet : null; }, insertSheet: (n) => { current = n; return sheet; } };
  const ctx = { SpreadsheetApp: { getActive: () => book }, ContentService: { createTextOutput: (s) => ({ setMimeType: () => s }), MimeType: { TEXT: 'text' } } };
  vm.createContext(ctx);
  vm.runInContext(source, ctx);
  const post = (event) => ctx.doPost({ postData: { contents: JSON.stringify(event) } });
  const results = [];
  const expect = (name, pass, detail) => results.push({ name, pass, detail });
  const VISITOR = '3f2b8c1e-7d4a-4e9b-a1c2-5d6e7f8a9b0c';
  const base = { v: 1, path: '/shop/', src: 'instagram', depth: 2, visitor: VISITOR, person: 'padaria-do-joao' };
  expect('view stored with its source', post({ ...base, type: 'view' }) === 'ok' && rows.at(-1)[3] === 'instagram' && rows.at(-1)[1] === 'view', JSON.stringify(rows.at(-1)));
  expect('time stored with seconds', post({ ...base, type: 'time', seconds: 42 }) === 'ok' && rows.at(-1)[4] === 42, JSON.stringify(rows.at(-1)));
  expect('click stored with its target', post({ ...base, type: 'click', target: 'email' }) === 'ok' && rows.at(-1)[5] === 'email', JSON.stringify(rows.at(-1)));
  expect('niche stored with its target', post({ ...base, type: 'niche', target: 'outro-velas-aromaticas' }) === 'ok' && rows.at(-1)?.[1] === 'niche' && rows.at(-1)[5] === 'outro-velas-aromaticas', JSON.stringify(rows.at(-1)));
  expect('any source kept as written', post({ ...base, src: 'nome-qualquer-123', type: 'view' }) === 'ok' && rows.at(-1)[3] === 'nome-qualquer-123', JSON.stringify(rows.at(-1)));
  expect('visitor stored in column H', post({ ...base, type: 'view' }) === 'ok' && rows.at(-1)[7] === VISITOR, JSON.stringify(rows.at(-1)));
  expect('person stored in column I', rows.at(-1)[8] === 'padaria-do-joao', JSON.stringify(rows.at(-1)));
  expect('visitor and person cleaned', post({ ...base, type: 'view', visitor: '<b>X</b> 1', person: 'Padaria <Joao>' }) === 'ok' && rows.at(-1)[7] === 'bx/b1' && rows.at(-1)[8] === 'padariajoao', JSON.stringify(rows.at(-1)));
  expect('old client without visitor/person', post({ v: 1, path: '/', src: 'direct', depth: 1, type: 'view' }) === 'ok' && rows.at(-1)[7] === '' && rows.at(-1)[8] === '', JSON.stringify(rows.at(-1)));
  expect('test source kept as written', post({ ...base, type: 'view', src: 'teste-dono' }) === 'ok' && rows.at(-1)[3] === 'teste-dono', JSON.stringify(rows.at(-1)));
  const before = rows.length;
  expect('unknown type ignored', post({ ...base, type: 'password', target: 'x' }) === 'ignored' && rows.length === before, `${rows.length - before} rows`);
  expect('empty time ignored', post({ ...base, type: 'time', seconds: 0 }) === 'ignored' && rows.length === before, `${rows.length - before} rows`);
  expect('only the 9 columns', rows.every((r) => r.length === 9), `${rows.map((r) => r.length).join(',')}`);
  ctx.setup();
  expect('header has visitor in H and person in I', headers.length === 9 && headers[7] === 'visitor' && headers[8] === 'person', JSON.stringify(headers));
  const summaries = Object.entries(formulas);
  const counting = summaries.filter(([, f]) => !/not D starts with \\?'teste\\?'/.test(f));
  expect('summaries leave test traffic out', summaries.length >= 10 && counting.length === 0, `${counting.length} of ${summaries.length} tabs count tests: ${counting.map(([n]) => n).join(', ')}`);
  expect('visitors and people tabs', /select H, min\(A\)/.test(formulas.visitors || '') && /select I, H,/.test(formulas.people || ''), `${formulas.visitors ? 'visitors' : 'no visitors'}, ${formulas.people ? 'people' : 'no people'}`);
  return results;
}

const report = (results) => { for (const r of results) console.log(`${r.pass ? 'PASS' : 'FAIL'}  collector · ${r.name}${r.pass ? '' : ` (${r.detail})`}`); return results.every((r) => r.pass); };
if (process.argv.includes('--self-test')) {
  const good = run(SOURCE).every((r) => r.pass);
  const faulty = run(SOURCE.replace("'click', 'niche']", "'click'] /* FAULT: niche events dropped */")).every((r) => r.pass);
  const other = SOURCE.replace("const src = clean_(data.src, 32) || 'direct';", "const src = /^(instagram|linkedin|whatsapp|direct)$/.test(clean_(data.src, 32)) ? clean_(data.src, 32) : 'other'; // FAULT: unknown sources lumped");
  if (other === SOURCE) throw new Error('fault "unknown source" did not apply');
  const lumped = run(other).every((r) => r.pass);
  const fault = (from, to) => { if (!SOURCE.includes(from)) throw new Error(`fault anchor not found: ${from}`); return SOURCE.split(from).join(to); };
  const noVisitor = run(fault('seconds, target, depth, visitor, person]', 'seconds, target, depth, visitor] /* FAULT: person dropped */')).every((r) => r.pass);
  const countsTests = run(fault(" and not D starts with \\'teste\\'", '')).every((r) => r.pass);
  console.log(`${good ? 'OK ' : 'BAD'}  collector passes on Code.gs
${faulty ? 'BAD' : 'OK '}  collector fails when niche events are dropped
${lumped ? 'BAD' : 'OK '}  collector fails when unknown sources become "other"
${noVisitor ? 'BAD' : 'OK '}  collector fails when the person is not stored
${countsTests ? 'BAD' : 'OK '}  collector fails when summaries count test traffic`);
  process.exit(good && !faulty && !lumped && !noVisitor && !countsTests ? 0 : 1);
}
process.exit(report(run(SOURCE)) ? 0 : 1);
