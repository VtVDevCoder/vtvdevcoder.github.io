#!/usr/bin/env node
// Runs apps-script/Code.gs against a fake Google Sheet and checks what it stores:
// every event type analytics.js sends (view, time, click, niche) lands with its
// source and target, unknown types and empty time events are ignored, and nothing
// beyond the allowed columns is written. `--self-test` proves the check fails on a
// collector that drops the niche events.
//   node scripts/check-collector.mjs [--self-test]
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = fs.readFileSync(path.join(ROOT, 'apps-script', 'Code.gs'), 'utf8');

function run(source) {
  const rows = [];
  const sheet = { appendRow: (r) => rows.push(r), getRange: () => ({ setValues: () => ({ setFontWeight() {} }), setFormula() {} }), setFrozenRows() {} };
  const book = { getSheetByName: (n) => (n === 'events' ? sheet : null), insertSheet: () => sheet };
  const ctx = { SpreadsheetApp: { getActive: () => book }, ContentService: { createTextOutput: (s) => ({ setMimeType: () => s }), MimeType: { TEXT: 'text' } } };
  vm.createContext(ctx);
  vm.runInContext(source, ctx);
  const post = (event) => ctx.doPost({ postData: { contents: JSON.stringify(event) } });
  const results = [];
  const expect = (name, pass, detail) => results.push({ name, pass, detail });
  const base = { v: 1, path: '/shop/', src: 'instagram', depth: 2 };
  expect('view stored with its source', post({ ...base, type: 'view' }) === 'ok' && rows.at(-1)[3] === 'instagram' && rows.at(-1)[1] === 'view', JSON.stringify(rows.at(-1)));
  expect('time stored with seconds', post({ ...base, type: 'time', seconds: 42 }) === 'ok' && rows.at(-1)[4] === 42, JSON.stringify(rows.at(-1)));
  expect('click stored with its target', post({ ...base, type: 'click', target: 'email' }) === 'ok' && rows.at(-1)[5] === 'email', JSON.stringify(rows.at(-1)));
  expect('niche stored with its target', post({ ...base, type: 'niche', target: 'outro-velas-aromaticas' }) === 'ok' && rows.at(-1)?.[1] === 'niche' && rows.at(-1)[5] === 'outro-velas-aromaticas', JSON.stringify(rows.at(-1)));
  expect('any source kept as written', post({ ...base, src: 'nome-qualquer-123', type: 'view' }) === 'ok' && rows.at(-1)[3] === 'nome-qualquer-123', JSON.stringify(rows.at(-1)));
  const before = rows.length;
  expect('unknown type ignored', post({ ...base, type: 'password', target: 'x' }) === 'ignored' && rows.length === before, `${rows.length - before} rows`);
  expect('empty time ignored', post({ ...base, type: 'time', seconds: 0 }) === 'ignored' && rows.length === before, `${rows.length - before} rows`);
  expect('only the 7 columns', rows.every((r) => r.length === 7), `${rows.map((r) => r.length).join(',')}`);
  return results;
}

const report = (results) => { for (const r of results) console.log(`${r.pass ? 'PASS' : 'FAIL'}  collector · ${r.name}${r.pass ? '' : ` (${r.detail})`}`); return results.every((r) => r.pass); };
if (process.argv.includes('--self-test')) {
  const good = run(SOURCE).every((r) => r.pass);
  const faulty = run(SOURCE.replace("'click', 'niche']", "'click'] /* FAULT: niche events dropped */")).every((r) => r.pass);
  const other = SOURCE.replace("const src = clean_(data.src, 32) || 'direct';", "const src = /^(instagram|linkedin|whatsapp|direct)$/.test(clean_(data.src, 32)) ? clean_(data.src, 32) : 'other'; // FAULT: unknown sources lumped");
  if (other === SOURCE) throw new Error('fault "unknown source" did not apply');
  const lumped = run(other).every((r) => r.pass);
  console.log(`${good ? 'OK ' : 'BAD'}  collector passes on Code.gs\n${faulty ? 'BAD' : 'OK '}  collector fails when niche events are dropped\n${lumped ? 'BAD' : 'OK '}  collector fails when unknown sources become "other"`);
  process.exit(good && !faulty && !lumped ? 0 : 1);
}
process.exit(report(run(SOURCE)) ? 0 : 1);
