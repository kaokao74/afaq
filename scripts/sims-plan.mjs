// ===========================================================
// تقرير تغطية المحاكيات على خريطة المناهج:
//   node scripts/sims-plan.mjs            (ملخص + الدروس اللي مش قابلة)
//   node scripts/sims-plan.mjs --json     (كل سطر JSON)
//   node scripts/sims-plan.mjs --grades=رابع,خامس,سادس
// ===========================================================
import { allLessons } from '../lib/curriculum-map.js';
import { planAll } from '../lib/sims/plan.js';
import { TEMPLATE_LABELS } from '../lib/sims/templates/index.js';
import { readSpecs } from './sims-build.mjs';

const arg = (name) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.split('=')[1] : '';
};

const gradesWanted = arg('grades')
  ? arg('grades').split(',').map((g) => g.trim())
  : ['الرابع الابتدائي', 'الخامس الابتدائي', 'السادس الابتدائي'];

const lessons = allLessons().filter((l) => gradesWanted.includes(l.grade));
const report = planAll(lessons);
const specs = readSpecs();
const builtBySubject = {};
for (const s of specs) builtBySubject[s.subject] = (builtBySubject[s.subject] || 0) + 1;

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ ...report, built: specs.map((s) => ({ id: s.id, subject: s.subject, template: s.template })) }, null, 1));
} else {
  console.log('');
  console.log(`الصفوف: ${gradesWanted.join(' · ')}`);
  console.log(`إجمالي عناصر المنهج: ${report.total}`);
  console.log(`قابل للمحاكاة: ${report.can}   |   مش قابل (بصراحة): ${report.cannot}`);
  console.log('');
  console.log('بالمادة:');
  for (const [subject, s] of Object.entries(report.bySubject)) {
    console.log(`  ${subject.padEnd(18)} ${String(s.total).padStart(3)} عنصر — قابل ${String(s.can).padStart(3)} · مش قابل ${String(s.cannot).padStart(3)}   (مبني دلوقتي: ${builtBySubject[subject] || 0})`);
  }
  console.log('');
  console.log('بالقالب:');
  for (const [tpl, count] of Object.entries(report.byTemplate).sort((a, b) => b[1] - a[1])) {
    console.log(`  ${(TEMPLATE_LABELS[tpl] || tpl).padEnd(18)} ${count}`);
  }
  console.log('');
  console.log('الدروس اللي مش قابلة للمحاكاة (أول ٢٥):');
  const no = report.rows.filter((r) => !r.template).slice(0, 25);
  for (const r of no) console.log(`  - ${r.subject} / ${r.grade} / ${r.title}\n      ${r.reason}`);
  console.log('');
  const ready = report.rows.filter((r) => r.template && !r.fallback);
  console.log(`جاهز للبناء فورًا: ${ready.length} درس (بعد ما توصل نصوص الصفحات لأرقام ومصطلحات كل درس).`);
}
