// ===========================================================
// مصنع المحاكيات: بيقرا مواصفات الدروس من lib/sims/specs/*.json
// وبيكتب public/sim-assets/<id>.html + <id>.json، وبعدين بيجدّد
// السجل. مفيش أي موديل ومفيش أي شبكة: المحاكاة HTML/JS/SVG محلي.
//
//   node scripts/sims-build.mjs          (كل المواصفات)
//   node scripts/sims-build.mjs --check  (يتأكد من غير ما يكتب)
// ===========================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderSim, TEMPLATE_NAMES } from '../lib/sims/templates/index.js';
import { writeManifest } from './gen-sims-manifest.mjs';

const root = process.cwd();
const specsDir = path.join(root, 'lib', 'sims', 'specs');
const outDir = path.join(root, 'public', 'sim-assets');

export function readSpecs(dir = specsDir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.toLowerCase().endsWith('.json'))
    .sort()
    .map((file) => {
      const raw = fs.readFileSync(path.join(dir, file), 'utf8');
      const spec = JSON.parse(raw);
      if (!spec.id) spec.id = file.replace(/\.json$/i, '');
      return spec;
    });
}

const REQUIRED = ['id', 'template', 'title', 'subject', 'gradesText', 'lesson', 'page'];

export function checkSpec(spec) {
  const gaps = [];
  for (const key of REQUIRED) if (spec[key] === undefined || spec[key] === '') gaps.push(key);
  if (spec.template && !TEMPLATE_NAMES.includes(spec.template)) gaps.push(`قالب مش معروف: ${spec.template}`);
  if (spec.gradesText && !/الابتدائي/.test(spec.gradesText)) gaps.push('gradesText لازم ينتهي بـ «الابتدائي»');
  return gaps;
}

export function metaOf(spec) {
  return {
    order: Number.isFinite(Number(spec.order)) ? Number(spec.order) : 900,
    subject: spec.subject,
    grades: spec.grades && spec.grades.length ? spec.grades : [spec.gradesText],
    lesson: spec.lesson,
    about: spec.about || '',
    keywords: spec.keywords || [],
    tags: spec.tags || [],
    template: spec.template,
    page: spec.page,
    matches: spec.matches || [],
  };
}

// فهرس المواصفات كملف جافاسكريبت: التطبيق بيقراه من غير fs
export function writeSpecsIndex(specs, file = path.join(root, 'lib', 'sims', 'specs', 'index.generated.js')) {
  const body = JSON.stringify(specs, null, 1);
  fs.writeFileSync(
    file,
    `// مولَّد آليًا من lib/sims/specs — متعدّلش الملف ده بإيدك.\n// بيتولّد بـ npm run sims:build.\nexport const SPECS = ${body};\n`,
    'utf8'
  );
}

export function build({ dir = specsDir, out = outDir, check = false } = {}) {
  const specs = readSpecs(dir);
  const problems = [];
  const written = [];
  for (const spec of specs) {
    const gaps = checkSpec(spec);
    if (gaps.length) {
      problems.push(`${spec.id || '(بدون id)'}: ${gaps.join('، ')}`);
      continue;
    }
    const html = renderSim(spec);
    if (!check) {
      fs.mkdirSync(out, { recursive: true });
      fs.writeFileSync(path.join(out, `${spec.id}.html`), html, 'utf8');
      fs.writeFileSync(path.join(out, `${spec.id}.json`), JSON.stringify(metaOf(spec), null, 1), 'utf8');
    }
    written.push({ id: spec.id, template: spec.template, bytes: Buffer.byteLength(html, 'utf8') });
  }
  if (!check && written.length) {
    writeSpecsIndex(specs.filter((spec) => !checkSpec(spec).length));
    writeManifest(out);
  }
  return { specs: specs.length, written, problems };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const check = process.argv.includes('--check');
  const r = build({ check });
  for (const w of r.written) console.log(`  ${w.id.padEnd(34)} ${w.template.padEnd(11)} ${w.bytes} bytes`);
  if (r.problems.length) {
    console.log('');
    console.log('مواصفات ناقصة:');
    for (const p of r.problems) console.log('  - ' + p);
    process.exitCode = 1;
  }
  console.log('');
  console.log(`[afaq] sims build${check ? ' (check)' : ''}: ${r.written.length} of ${r.specs} spec(s)`);
}
