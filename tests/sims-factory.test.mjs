import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { readSpecs, checkSpec, metaOf, build } from '../scripts/sims-build.mjs';
import { renderSim, TEMPLATES, TEMPLATE_NAMES, TEMPLATE_LABELS } from '../lib/sims/templates/index.js';
import { planLesson, planAll } from '../lib/sims/plan.js';
import { SIMS, simById } from '../lib/sims/manifest.js';
import { simsFor, simsForLesson } from '../lib/sims/match.js';
import { allLessons } from '../lib/curriculum-map.js';

// ===========================================================
// مصنع المحاكيات: مواصفة الدرس => صفحة HTML أوفلاين.
// الاختبارات هنا بتحمي الحاجتين اللي بيهمّوا المعلم:
//  ١) كل مواصفة بتطلع ملف شغّال ومربوط بدرس الكتاب.
//  ٢) كل درس في الخريطة إما ليه قالب أو ليه سبب مكتوب.
// ===========================================================

const specs = readSpecs();

test('كل قالب في السجل بيرجّع صفحة كاملة', () => {
  assert.deepEqual(TEMPLATE_NAMES.sort(), Object.keys(TEMPLATES).sort());
  for (const name of TEMPLATE_NAMES) assert.ok(TEMPLATE_LABELS[name], `قالب من غير اسم عربي: ${name}`);
  assert.equal(TEMPLATE_NAMES.length, 11);
});

test('كل مواصفة في lib/sims/specs كاملة ومربوطة بدرس', () => {
  assert.ok(specs.length >= 4, `عدد المواصفات ${specs.length}`);
  for (const spec of specs) {
    assert.deepEqual(checkSpec(spec), [], `مواصفة ناقصة: ${spec.id}`);
    assert.ok(spec.page > 0, `${spec.id}: مفيش رقم صفحة`);
    assert.ok(String(spec.lesson).length > 2, `${spec.id}: مفيش درس`);
    assert.ok(Array.isArray(spec.keywords) && spec.keywords.length, `${spec.id}: مفيش كلمات مفتاحية`);
  }
});

test('المصنع بيكتب HTML + JSON لكل مواصفة، والملفات على الديسك مطابقة', () => {
  for (const spec of specs) {
    const html = renderSim(spec);
    assert.match(html, /^<!DOCTYPE html>/);
    assert.ok(html.includes(spec.title), `${spec.id}: العنوان مش في الصفحة`);
    assert.ok(html.includes('تعمل بدون إنترنت'), `${spec.id}: مفيش شارة الأوفلاين`);
    assert.ok(html.includes(spec.lesson), `${spec.id}: اسم الدرس مش في الصفحة`);
    // الصفحة اللي على الديسك هي نفس اللي المصنع بيكتبه
    const onDisk = readFileSync(`public/sim-assets/${spec.id}.html`, 'utf8');
    assert.equal(onDisk, html, `${spec.id}: الملف على الديسك مش مطابق — شغّل npm run sims:build`);
    const meta = JSON.parse(readFileSync(`public/sim-assets/${spec.id}.json`, 'utf8'));
    assert.equal(meta.lesson, spec.lesson);
    assert.deepEqual(meta.grades, metaOf(spec).grades);
  }
});

test('المحاكيات المولّدة أوفلاين ومفيش فيها أي طلب شبكة', () => {
  for (const spec of specs) {
    const html = readFileSync(`public/sim-assets/${spec.id}.html`, 'utf8');
    const external = html.match(/(src|href)\s*=\s*["']https?:\/\//gi) || [];
    assert.equal(external.length, 0, `${spec.id}: بيطلب حاجة من النت`);
    assert.ok(!/fetch\(|XMLHttpRequest/.test(html), `${spec.id}: فيه طلب شبكة`);
  }
});

test('المحاكيات المولّدة داخلة السجل ومربوطة بالدرس', () => {
  for (const spec of specs) {
    const sim = simById(spec.id);
    assert.ok(sim, `${spec.id} مش في السجل — شغّل npm run sims:build`);
    assert.equal(sim.subject, spec.subject);
    assert.ok(sim.grades.length >= 1);
    // الدرس ممكن يخدمه أكتر من محاكاة (مفردات الوحدة + تهجّي)،
    // فالمطلوب إن محاكاة المواصفة تكون موجودة في قايمة الدرس.
    const hits = simsFor({ subject: spec.subject, grade: sim.grades[0], lesson: spec.lesson });
    assert.ok(hits.some((h) => h.id === spec.id), `${spec.id}: الدرس مش بيلاقي محاكاته`);
  }
});

test('خطة المناهج: كل درس ليه قالب أو سبب مكتوب، ومفيش سطر فاضي', () => {
  const lessons = allLessons();
  assert.ok(lessons.length >= 300, `عدد الدروس ${lessons.length}`);
  const report = planAll(lessons);
  assert.equal(report.total, lessons.length);
  assert.equal(report.can + report.cannot, report.total);
  for (const row of report.rows) {
    assert.ok(row.template || row.reason, `${row.title}: مفيش قرار ولا سبب`);
    if (row.template) assert.ok(TEMPLATE_NAMES.includes(row.template), `${row.title}: قالب غريب ${row.template}`);
  }
  assert.ok(report.can > 100, `القابل للمحاكاة ${report.can}`);
});

test('أمثلة من كل مادة بتاخد القالب الصح', () => {
  assert.equal(planLesson({ subject: 'علوم', grade: 'الخامس الابتدائي', title: 'دورة الماء' }).template, 'cycle');
  assert.equal(planLesson({ subject: 'علوم', grade: 'الخامس الابتدائي', title: 'شروط الإنبات' }).template, 'experiment');
  assert.equal(planLesson({ subject: 'رياضيات', grade: 'الرابع الابتدائي', title: 'إيجاد المحيط' }).template, 'geometry');
  assert.equal(planLesson({ subject: 'رياضيات', grade: 'الخامس الابتدائي', title: 'مقارنة الكسور العشرية' }).template, 'numberline');
  assert.equal(planLesson({ subject: 'رياضيات', grade: 'السادس الابتدائي', title: 'قابلية القسمة' }).template, 'classify');
  assert.equal(planLesson({ subject: 'دراسات اجتماعية', grade: 'الخامس الابتدائي', title: 'موقع مصر الفلكي' }).template, 'map');
  assert.equal(planLesson({ subject: 'دراسات اجتماعية', grade: 'السادس الابتدائي', title: 'إنجازات الخلفاء الراشدين' }).template, 'order');
  assert.equal(planLesson({ subject: 'لغة عربية', grade: 'الخامس الابتدائي', title: 'القواعد النحوية: المفعول به' }).template, 'grammar');
  assert.equal(planLesson({ subject: 'لغة عربية', grade: 'الخامس الابتدائي', title: 'القواعد الإملائية: همزة القطع وألف الوصل' }).template, 'classify');
});

test('الدرس اللي مش قابل بيقول ليه، مش بيسكت', () => {
  const reading = planLesson({ subject: 'لغة عربية', grade: 'الخامس الابتدائي', title: 'الدرس الثاني (القراءة): لم ألوث ماء النهر', type: 'lesson' });
  assert.equal(reading.template, null);
  assert.match(reading.reason, /قراءة/);
  const writing = planLesson({ subject: 'لغة عربية', grade: 'الخامس الابتدائي', title: 'الكتابة: رسالة رسمية', type: 'activity' });
  assert.equal(writing.template, null);
  assert.match(writing.reason, /نشاط/);
  const quiz = planLesson({ subject: 'رياضيات', grade: 'الخامس الابتدائي', title: 'تقييم الوحدة الأولى', type: 'assessment' });
  assert.equal(quiz.template, null);
  assert.match(quiz.reason, /تقويم/);
});

test('الفحص من غير كتابة مابيلمسش الملفات', () => {
  const before = readdirSync('public/sim-assets').length;
  const r = build({ check: true });
  assert.equal(r.problems.length, 0, r.problems.join(' | '));
  assert.equal(r.written.length, specs.length);
  assert.equal(readdirSync('public/sim-assets').length, before);
});

test('كل محاكاة مولّدة ليها ملف HTML وملف JSON على الديسك', () => {
  for (const spec of specs) {
    assert.ok(existsSync(`public/sim-assets/${spec.id}.html`), `${spec.id}.html`);
    assert.ok(existsSync(`public/sim-assets/${spec.id}.json`), `${spec.id}.json`);
  }
  const ids = new Set(SIMS.map((s) => s.id));
  assert.equal(ids.size, SIMS.length);
});

// ===========================================================
// المحرك: من درس في الخريطة لمواصفة، من غير نص الكتاب
// ===========================================================
import { topicFor, skeletonFor, specForLesson, coverage, completeness } from '../lib/sims/generate.js';

test('الدرس اللي ليه مواصفة جاهزة بيرجّعها بنفس الـ id', () => {
  const hit = topicFor({ subject: 'علوم', grade: 'الخامس الابتدائي', title: 'شروط الإنبات' });
  assert.equal(hit?.id, 'seed-germination');
  const ar = topicFor({ subject: 'لغة عربية', grade: 'الخامس الابتدائي', title: 'القواعد النحوية: المفعول به' });
  assert.equal(ar?.id, 'mafool-bihi');
  assert.equal(topicFor({ subject: 'علوم', grade: 'الخامس الابتدائي', title: 'دورة الماء' }), null);
});

test('الدرس اللي مالوش مواصفة بيرجّع هيكل بالقالب الصح وبيقول الناقص', () => {
  const sk = skeletonFor({ subject: 'رياضيات', grade: 'الرابع الابتدائي', title: 'إيجاد المحيط', page: 59 });
  assert.equal(sk.template, 'geometry');
  assert.ok(sk.missing.includes('dims'));
  assert.equal(sk.spec.page, 59);
  assert.equal(completeness(sk.spec).ready, false);
});

test('الدرس اللي مش قابل بيرجّع سبب مقروء مش هيكل', () => {
  const r = specForLesson({ subject: 'لغة عربية', grade: 'الرابع الابتدائي', title: 'الكتابة: رسالة شخصية', type: 'activity' });
  assert.equal(r.spec, null);
  assert.equal(r.template, null);
  assert.match(r.reason, /نشاط/);
});

test('تقرير التغطية بيحسب صح ومجموعه بيساوي عدد الدروس', () => {
  const lessons = allLessons().filter((l) => ['الرابع الابتدائي', 'الخامس الابتدائي', 'السادس الابتدائي'].includes(l.grade));
  const c = coverage(lessons);
  assert.equal(c.total, lessons.length);
  assert.ok(c.covered >= 40, `المغطى ${c.covered}`);
  assert.ok(c.withTemplate >= c.covered);
  for (const row of c.rows) {
    if (!row.covered && !row.template) assert.ok(row.reason, `${row.title}: مفيش سبب`);
  }
});
