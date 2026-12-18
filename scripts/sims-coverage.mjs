// ===========================================================
// تقرير تغطية المحاكيات على المنهج (٤/٥/٦ × المواد):
//   node scripts/sims-coverage.mjs
//   node scripts/sims-coverage.mjs --json
// لكل درس بيقول: مغطى بمحاكاة مبنية؟ ولا ليه قالب بس محتاج محتوى؟
// ولا مش قابل للمحاكاة أصلًا (ومكتوب ليه).
// ===========================================================
import { allLessons } from '../lib/curriculum-map.js';
import { simsForLesson } from '../lib/sims/match.js';
import { specForLesson } from '../lib/sims/generate.js';
import { TEMPLATE_LABELS } from '../lib/sims/templates/index.js';
import { SIMS } from '../lib/sims/manifest.js';

const GRADES = ['الرابع الابتدائي', 'الخامس الابتدائي', 'السادس الابتدائي'];
const lessons = allLessons().filter((l) => GRADES.includes(l.grade));

const rows = lessons.map((l) => {
  const sim = simsForLesson({ subject: l.subject, grade: l.grade, lesson: l.title });
  const gen = specForLesson(l);
  return {
    ...l,
    sim: sim ? sim.id : null,
    template: sim ? null : gen.template,
    reason: sim ? '' : gen.reason || '',
    missing: sim ? [] : gen.missing || [],
    state: sim ? 'مبنية' : gen.template ? 'قالب جاهز' : 'مش قابل',
  };
});

const count = (state) => rows.filter((r) => r.state === state).length;
const bySubject = {};
for (const r of rows) {
  const s = (bySubject[r.subject] = bySubject[r.subject] || { total: 0, مبنية: 0, 'قالب جاهز': 0, 'مش قابل': 0 });
  s.total++;
  s[r.state]++;
}
const byTemplate = {};
for (const r of rows) {
  if (r.state === 'قالب جاهز') byTemplate[r.template] = (byTemplate[r.template] || 0) + 1;
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ total: rows.length, rows, bySubject, byTemplate }, null, 1));
} else {
  console.log('');
  console.log(`الصفوف ٤–٦ · عناصر المنهج: ${rows.length}`);
  console.log(`مغطاة بمحاكاة مبنية: ${count('مبنية')}   |   قالب جاهز ومحتاج محتوى: ${count('قالب جاهز')}   |   مش قابلة: ${count('مش قابل')}`);
  console.log(`المحاكيات المبنية كلها في المكتبة: ${SIMS.length}`);
  console.log('');
  console.log('بالمادة:');
  for (const [subject, s] of Object.entries(bySubject)) {
    console.log(`  ${subject.padEnd(18)} ${String(s.total).padStart(3)} — مبنية ${String(s['مبنية']).padStart(3)} · قالب جاهز ${String(s['قالب جاهز']).padStart(3)} · مش قابل ${String(s['مش قابل']).padStart(3)}`);
  }
  console.log('');
  console.log('القوالب اللي مستنية محتوى:');
  for (const [tpl, n] of Object.entries(byTemplate).sort((a, b) => b[1] - a[1])) {
    console.log(`  ${(TEMPLATE_LABELS[tpl] || tpl).padEnd(18)} ${n}`);
  }
  console.log('');
  const ready = rows.filter((r) => r.state === 'قالب جاهز').slice(0, 12);
  console.log('أمثلة جاهزة للبناء (قالب + صفحة):');
  for (const r of ready) console.log(`  - ${r.subject} / ${r.grade} / ${r.title} — ${TEMPLATE_LABELS[r.template]} (ص ${r.page})`);
}
