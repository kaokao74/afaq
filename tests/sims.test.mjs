import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { readdirSync } from 'node:fs';
import { SIMS, simById, simUrl, simGrades, SIM_GRADES } from '../lib/sims/manifest.js';
import { simFromFile, gradesFromText, subjectFromText, titleFromHtml } from '../lib/sims/parse.js';
import { readSims } from '../scripts/gen-sims-manifest.mjs';
import { simsFor, simsForLesson, filterSims, norm } from '../lib/sims/match.js';

// المحاكيات: ملف HTML في public/sims + سطر في السجل. مفيش كود بيتعدّل
// عشان تضيف واحدة، والسجل لازم يستحمل لحد ٢٨ من غير أي تغيير في الكود.

test('كل محاكاة في السجل ليها ملفها ولها عنوان ومادة وصف', () => {
  assert.ok(SIMS.length >= 20, `العدد ${SIMS.length}`);
  for (const sim of SIMS) {
    assert.ok(sim.id && sim.file && sim.title, `سطر ناقص: ${JSON.stringify(sim)}`);
    assert.ok(existsSync(`public/sim-assets/${sim.file}`), `الملف مش موجود: ${sim.file}`);
    assert.ok(['علوم', 'رياضيات', 'دراسات اجتماعية', 'لغة عربية', 'اللغة الإنجليزية', 'لغة إنجليزية', 'حاسب آلي', 'مهارات'].includes(sim.subject), `مادة غريبة: ${sim.subject}`);
    assert.ok(simGrades(sim).length >= 1, `مفيش صف لـ ${sim.id}`);
    assert.ok(sim.about && sim.about.length > 10, `شرح قصير لـ ${sim.id}`);
  }
  // أرقام صحيحة ومفيش تكرار
  const ids = new Set(SIMS.map((s) => s.id));
  assert.equal(ids.size, SIMS.length, 'فيه id مكرر');
});

test('الملفات نفسها مابتطلبش نت (أوفلاين زي ما هي)', () => {
  for (const sim of SIMS) {
    const html = readFileSync(`public/sim-assets/${sim.file}`, 'utf8');
    const external = html.match(/(src|href)\s*=\s*["']https?:\/\//gi) || [];
    assert.equal(external.length, 0, `${sim.file} بيطلب حاجة من النت: ${external[0]}`);
    assert.ok(!/fetch\(|XMLHttpRequest/.test(html), `${sim.file} فيه طلب شبكة`);
  }
});

test('مطابقة الدرس: درس ليه محاكاة بيتلاقى، ودرس مالوش مابيغلطش', () => {
  const hit = simsForLesson({ subject: 'علوم', grade: 'الخامس الابتدائي', lesson: 'دورة الماء في الطبيعة' });
  assert.equal(hit?.id, 'water-cycle');
  const kw = simsForLesson({ subject: 'علوم', lesson: 'التبخر والتكاثف' });
  assert.equal(kw?.id, 'water-cycle', 'الكلمات المفتاحية لازم تلاقي');
  // الدرس ده بقى ليه محاكاة، فلازم تتلاقى
  assert.equal(simsForLesson({ subject: 'علوم', lesson: 'الجهاز الهضمي' })?.id, 'digestion');
  // درس من مادة مالهاش محاكيات خالص
  const miss = simsForLesson({ subject: 'لغة عربية', lesson: 'الحروف الشمسية والقمرية' });
  assert.equal(miss, null, 'درس مالوش محاكاة مابيرجّعش حاجة');
  // مادة غلط مابترجّعش
  assert.equal(simsForLesson({ subject: 'رياضيات', lesson: 'دورة الماء' }), null);
});

test('الفلترة: بحث + مادة + صف', () => {
  assert.ok(filterSims({ subject: 'رياضيات' }).every((s) => s.subject === 'رياضيات'));
  const g5 = filterSims({ grade: 'الخامس الابتدائي' });
  assert.ok(g5.length >= 8, `الخامس: ${g5.length}`);
  assert.ok(g5.every((s) => simGrades(s).includes('الخامس الابتدائي')));
  assert.ok(filterSims({ q: 'الكسور' }).some((s) => s.id === 'fractions'));
  assert.equal(filterSims({ q: 'حاجة مش موجودة خالص' }).length, 0);
  assert.equal(filterSims({}).length, SIMS.length);
});

test('التطبيع العربي بيمسك الفروق', () => {
  assert.equal(norm('الطَّقْس'), norm('الطقس'));
  assert.ok(simsForLesson({ subject: 'علوم', lesson: 'الدارة الكهربائية' }));
  assert.ok(simsForLesson({ subject: 'رياضيات', lesson: 'تحويل الوحدات' }));
});

test('الصفحات موجودة وبتستخدم السجل من غير كود مكرر', () => {
  const page = readFileSync('app/(app)/sims/page.js', 'utf8');
  assert.match(page, /SimsClient/);
  assert.match(page, /SIMS\.length/);
  const client = readFileSync('components/SimsClient.js', 'utf8');
  assert.match(client, /filterSims/);
  assert.match(client, /simUrl/);
  assert.match(readFileSync('lib/sims/manifest.js','utf8'), /\/sim-assets\//, 'مسار الملفات لازم يبقى مختلف عن مسار الصفحة');
  assert.match(client, /sim-frame/, 'مودال المحاكاة مش موجود');
  const one = readFileSync('app/(app)/sims/[id]/page.js', 'utf8');
  assert.match(one, /generateStaticParams/);
  const lesson = readFileSync('app/(app)/lesson/page.js', 'utf8');
  assert.match(lesson, /simsForLesson/, 'زر المحاكاة في صفحة الدرس مش موجود');
  assert.match(lesson, /جرّب المحاكاة/);
  const home = readFileSync('app/(app)/home/HomeClient.js', 'utf8');
  assert.match(home, /href: '\/sims'/, 'اختصار المحاكيات في الرئيسية مش موجود');
});

test('صفر موديل وصفر شبكة في مسار المحاكيات', () => {
  for (const f of ['components/SimsClient.js', 'lib/sims/match.js', 'lib/sims/manifest.js', 'app/(app)/sims/page.js']) {
    const s = readFileSync(f, 'utf8');
    assert.doesNotMatch(s, /runJSON|runChat|from '@\/lib\/ai'/, `${f}: بيستخدم الموديل`);
    assert.doesNotMatch(s, /fetch\(['"`]\/api\//, `${f}: بينادي API`);
  }
});

// ===========================================================
// السجل بيتولّد من الملفات: محاكاة جديدة = ملفين وبس
// ===========================================================

test('السجل المولّد مطابق للملفات اللي على الديسك', () => {
  const fromDisk = readSims();
  assert.equal(fromDisk.length, SIMS.length, 'السجل مش متولّد من جديد — شغّل npm run sims:manifest');
  for (const sim of fromDisk) {
    const inManifest = simById(sim.id);
    assert.ok(inManifest, `${sim.id} على الديسك ومش في السجل`);
    assert.equal(inManifest.title, sim.title, `${sim.id}: العنوان`);
    assert.equal(inManifest.subject, sim.subject, `${sim.id}: المادة`);
    assert.deepEqual(inManifest.grades, sim.grades, `${sim.id}: الصفوف`);
  }
  // مفيش سطر في السجل مالوش ملف
  for (const sim of SIMS) {
    assert.ok(fromDisk.some((x) => x.id === sim.id), `${sim.id} في السجل ومفيش ملف`);
  }
});

test('ملف محاكاة جديد من غير أي JSON بيتقري لوحده', () => {
  const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
    <title>البراكين — محاكاة تفاعلية</title></head><body>
    <h1>البراكين</h1><p>علوم — الصف الخامس والسادس الابتدائي</p>
    <p>تعمل بدون إنترنت</p></body></html>`;
  const sim = simFromFile('volcano', html, {});
  assert.equal(sim.id, 'volcano');
  assert.equal(sim.file, 'volcano.html');
  assert.equal(sim.title, 'البراكين');
  assert.equal(sim.subject, 'علوم');
  assert.deepEqual(sim.grades, ['الخامس الابتدائي', 'السادس الابتدائي']);
  assert.equal(sim.order, 999, 'من غير ترتيب بيروح الآخر');
});

test('قراءة العنوان والمادة والصفوف من نص الصفحة', () => {
  assert.equal(titleFromHtml('<title>الزوايا وقياسها — محاكاة تفاعلية</title>'), 'الزوايا وقياسها');
  assert.equal(titleFromHtml('<title>الطاقة</title>'), 'الطاقة');
  assert.equal(subjectFromText('رياضيات — الصف الرابع الابتدائي'), 'رياضيات');
  assert.equal(subjectFromText('مفيش مادة هنا'), '');
  assert.deepEqual(gradesFromText('علوم — الصف الرابع الابتدائي'), ['الرابع الابتدائي']);
  assert.deepEqual(gradesFromText('الصف الأول والثاني والثالث الابتدائي'),
    ['الأول الابتدائي', 'الثاني الابتدائي', 'الثالث الابتدائي']);
  assert.deepEqual(gradesFromText('مفيش صف'), []);
});

test('كل ملف على الديسك ليه صفوف ومادة (مفيش محاكاة معلّقة)', () => {
  for (const sim of SIMS) {
    assert.ok(sim.subject, `${sim.id}: مادة فاضية`);
    assert.ok(sim.grades.length >= 1, `${sim.id}: صفوف فاضية`);
    assert.ok(GRADE_OK.includes(sim.subject), `${sim.id}: مادة مش معروفة ${sim.subject}`);
  }
  const files = readdirSync('public/sim-assets').filter((f) => f.endsWith('.html'));
  assert.equal(files.length, SIMS.length, 'فيه ملف HTML مش داخل السجل');
});

const GRADE_OK = ['علوم', 'رياضيات', 'دراسات اجتماعية', 'لغة عربية', 'اللغة الإنجليزية', 'لغة إنجليزية', 'حاسب آلي', 'مهارات'];
