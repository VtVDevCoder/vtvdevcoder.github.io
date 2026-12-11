#!/usr/bin/env node
// Builds the résumé PDFs (one per language) from scripts/resume-text.mjs, and
// writes the English data into /story/ (its résumé section and preview).
//
//   node scripts/build-resume.mjs           # write the PDFs and /story/
//   node scripts/build-resume.mjs --check   # exit 1 if any of them is out of date
//
// Same layout as the PDF the story page used to build in the browser: jsPDF
// (vendor/jspdf.umd.min.js, no new dependency), A4, Helvetica, real text that
// applicant tracking systems can read. The output is byte-for-byte repeatable:
// fixed creation date (UPDATED) and a file ID hashed from the text.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { FILES, PERSON, RESUME, UPDATED } from './resume-text.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STORY = path.join(ROOT, 'story/index.html');
const BEGIN = '/* RESUME:BEGIN (written by scripts/build-resume.mjs from scripts/resume-text.mjs; do not edit by hand) */';
const END = '/* RESUME:END */';

function loadJsPDF() {
  // The UMD build attaches itself to `self` when there is no CommonJS module.
  globalThis.self ??= globalThis;
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'vendor/jspdf.umd.min.js'), 'utf8'), { filename: 'jspdf.umd.min.js' });
  return globalThis.jspdf.jsPDF;
}

export function buildPdf(jsPDF, lang, data = RESUME[lang]) {
  const CV = { ...PERSON, ...data };
  const L = CV.labels;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const PW = 595.28, PH = 841.89, M = 50, W = PW - 2 * M, BLUE = [30, 58, 138], INK = [26, 26, 26], GRAY = [90, 90, 90];
  let y = M;
  const font = (size, style = 'normal', color = INK) => { doc.setFont('helvetica', style); doc.setFontSize(size); doc.setTextColor(...color); };
  const need = (h) => { if (y + h > PH - M) { doc.addPage(); y = M; } };
  const para = (t, size, style, color, indent = 0, lh = 1.38) => { font(size, style, color); doc.splitTextToSize(t, W - indent).forEach((l) => { need(size * lh); doc.text(l, M + indent, y + size); y += size * lh; }); };
  const section = (t) => { need(48); y += 12; font(10.5, 'bold', BLUE); doc.text(t.toUpperCase(), M, y + 10.5, { charSpace: 1 }); y += 15; doc.setDrawColor(...BLUE); doc.setLineWidth(1); doc.line(M, y, M + W, y); y += 8; };
  const bullets = (arr, size = 9.8) => arr.forEach((b) => {
    font(size, 'normal', INK);
    const ls = doc.splitTextToSize(b, W - 12);
    need(size * 1.38 * Math.min(ls.length, 2));
    ls.forEach((l, i) => { need(size * 1.38); if (i === 0) doc.text('•', M + 2, y + size); doc.text(l, M + 12, y + size); y += size * 1.38; });
    y += 1.5;
  });
  // Role or degree on the left, dates on the right; a left text that would run
  // into the dates wraps instead (longer in Portuguese and Spanish).
  const headRow = (left, right, size = 11) => {
    font(9.5, 'normal', GRAY); const rightW = doc.getTextWidth(right); doc.text(right, M + W, y + size, { align: 'right' });
    font(size, 'bold', INK); doc.splitTextToSize(left, W - rightW - 12).forEach((l, i) => { if (i) y += size * 1.25; doc.text(l, M, y + size); });
    y += size * 1.4;
  };

  font(23, 'bold', INK); doc.text(CV.name, M, y + 23); y += 31;
  para(CV.title, 11.5, 'bold', BLUE);
  y += 2; font(9.5, 'normal', GRAY);
  let x = M;
  const piece = (t, url) => { if (url) { doc.setTextColor(...BLUE); doc.textWithLink(t, x, y + 9.5, { url }); } else { doc.setTextColor(...GRAY); doc.text(t, x, y + 9.5); } x += doc.getTextWidth(t); };
  piece(CV.location); piece('   |   '); piece(CV.email, `mailto:${CV.email}`); piece('   |   '); piece(CV.linkedinLabel, CV.linkedin);
  y += 16;

  section(L.summary); para(CV.summary, 10, 'normal', INK);
  section(L.skills);
  font(9.8, 'bold', INK);
  const KEY = Math.max(110, Math.ceil(Math.max(...CV.skills.map(([k]) => doc.getTextWidth(k)))) + 12); // label column: 110 pt unless a label is longer
  CV.skills.forEach(([k, v]) => {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.8);
    const ls = doc.splitTextToSize(v, W - KEY);
    need(ls.length * 13.5);
    font(9.8, 'bold', INK); doc.text(k, M, y + 9.8);
    font(9.8, 'normal', INK); ls.forEach((l, i) => doc.text(l, M + KEY, y + 9.8 + i * 13.5));
    y += ls.length * 13.5 + 1.5;
  });
  section(L.experience);
  CV.experience.forEach((j, idx) => {
    need(70); headRow(j.role, j.dates);
    para(j.company + (j.location ? ` — ${j.location}` : ''), 10, 'italic', GRAY); y += 1;
    para(j.desc, 9.8, 'normal', INK); y += 2;
    bullets(j.bullets);
    if (j.note) para(j.note, 9, 'italic', GRAY);
    y += idx < CV.experience.length - 1 ? 8 : 0;
  });
  section(L.education);
  CV.education.forEach((e) => { headRow(e.degree, e.dates, 10.5); para(e.school, 10, 'italic', GRAY); });
  section(L.certifications); bullets(CV.certifications);
  section(L.languages); bullets(CV.languages.map(([l, v]) => `${l} — ${v}`));

  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); font(8, 'normal', [150, 150, 150]); doc.text(`${CV.name} — ${L.page(i, n)}`, PW / 2, PH - 24, { align: 'center' }); }
  doc.setProperties({ title: `${CV.name} — ${CV.docName}`, author: CV.name, subject: CV.docName, keywords: CV.keywords });
  doc.setLanguage(CV.htmlLang);
  doc.setCreationDate(`D:${UPDATED.replaceAll('-', '')}000000+00'00'`); // a string, so the build machine's time zone does not leak in
  doc.setFileId(crypto.createHash('md5').update(JSON.stringify(data) + UPDATED).digest('hex'));
  return Buffer.from(doc.output('arraybuffer'));
}

// The English résumé as the story page uses it (same shape as before), plus the
// file of each language for its download button.
function storyBlock() {
  const { labels, htmlLang, docName, keywords, ...en } = RESUME.en;
  const cv = { name: PERSON.name, title: en.title, location: en.location, email: PERSON.email, linkedin: PERSON.linkedin, linkedinLabel: PERSON.linkedinLabel, summary: en.summary, skills: en.skills, experience: en.experience, education: en.education, certifications: en.certifications, languages: en.languages };
  const files = Object.fromEntries(Object.entries(FILES).map(([l, f]) => [l, `/${f}`]));
  return `${BEGIN}\nconst CV=${JSON.stringify(cv)};\nconst RESUME_FILES=${JSON.stringify(files)};\n${END}`;
}

function storyWithBlock(html) {
  const a = html.indexOf(BEGIN), b = html.indexOf(END);
  if (a < 0 || b < a) throw new Error(`story/index.html: résumé markers not found (${BEGIN} … ${END})`);
  return html.slice(0, a) + storyBlock() + html.slice(b + END.length);
}

// Negative controls for check M8 (scripts/check-site.mjs --self-test): each is
// a Portuguese résumé with one fault the check must catch.
const FIXTURES = {
  'tests/fixtures/resume/pt-english-text.pdf': () => ({ ...RESUME.en, htmlLang: RESUME.pt.htmlLang, docName: RESUME.pt.docName }), // right title and language tag, English text
  'tests/fixtures/resume/pt-three-pages.pdf': () => ({ ...RESUME.pt, experience: [...RESUME.pt.experience, RESUME.pt.experience[0]] }), // one job too many: a third page
};

function main() {
  const check = process.argv.includes('--check');
  const jsPDF = loadJsPDF();
  const outputs = Object.keys(FILES).map((lang) => ({ file: path.join(ROOT, FILES[lang]), data: buildPdf(jsPDF, lang) }));
  for (const [rel, make] of Object.entries(FIXTURES)) outputs.push({ file: path.join(ROOT, rel), data: buildPdf(jsPDF, 'pt', make()) });
  const story = fs.readFileSync(STORY, 'utf8');
  outputs.push({ file: STORY, data: Buffer.from(storyWithBlock(story)) });

  const stale = outputs.filter(({ file, data }) => !fs.existsSync(file) || !fs.readFileSync(file).equals(data));
  if (check) {
    if (stale.length) {
      console.error(`Out of date: ${stale.map((o) => path.relative(ROOT, o.file)).join(', ')}. Run: node scripts/build-resume.mjs`);
      process.exit(1);
    }
    console.log(`Résumé up to date (${Object.keys(FILES).length} PDFs, /story/ and ${Object.keys(FIXTURES).length} check fixtures).`);
    return;
  }
  for (const { file, data } of stale) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, data); }
  for (const { file, data } of outputs) console.log(`${stale.some((s) => s.file === file) ? 'wrote' : 'same '} ${path.relative(ROOT, file)} (${data.length} bytes)`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
