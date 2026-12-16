import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeLesson, ensureSteps, normalizeConcept } from '../lib/lesson-depth.js';

const rich = {
  title: 'خطة درس: مناخ مصر',
  objectives: ['يتعرف على مناخ مصر'],
  concept: { idea: 'مناخ مصر حار جاف صيفًا', example: 'جو أسوان في يوليو' },
  sections: [
    { title: 'التهيئة', minutes: 5, teacherScript: 'أسأل الطلبة عن جو النهاردة', studentAction: 'يجاوبوا', successCriteria: 'مشاركة ٥ طلبة', materials: ['خريطة'] },
    { title: 'الشرح', minutes: 25, teacherScript: 'أشرح الإقليمين', studentAction: 'يدوّنوا', successCriteria: 'يسمّوا الإقليمين' },
    { title: 'التقويم', minutes: 10, teacherScript: 'أسئلة ختامية', studentAction: 'يجاوبوا', successCriteria: '٣ إجابات صح' },
  ],
  misconceptions: [{ wrong: 'مصر كلها مناخ واحد', why: 'لأنهم بيسمعوا عن القاهرة بس', correct: 'فيه إقليمين' }],
  differentiation: { weak: ['خريطة مبسطة'], advanced: ['يقارن مدينتين'] },
};

test('الأقسام بتتقري بكل حقولها', () => {
  const d = normalizeLesson(rich);
  assert.equal(d.sections.length, 3);
  assert.equal(d.totalMinutes, 40);
  assert.equal(d.sections[0].successCriteria, 'مشاركة ٥ طلبة');
  assert.deepEqual(d.sections[0].materials, ['خريطة']);
  assert.equal(d.hasDepth, true);
});

test('الأخطاء الشائعة والتمييز والمفهوم', () => {
  const d = normalizeLesson(rich);
  assert.equal(d.misconceptions.length, 1);
  assert.equal(d.misconceptions[0].correct, 'فيه إقليمين');
  assert.deepEqual(d.weak, ['خريطة مبسطة']);
  assert.deepEqual(d.advanced, ['يقارن مدينتين']);
  assert.equal(d.concept.example, 'جو أسوان في يوليو');
});

test('المخرج القديم (steps بس) لسه بيتعرض', () => {
  const old = { steps: [{ title: 'تهيئة', minutes: 5, detail: 'كلام' }], objectives: ['هدف'] };
  const d = normalizeLesson(old);
  assert.equal(d.sections.length, 0);
  assert.equal(d.steps.length, 1);
  assert.equal(d.hasDepth, false);
});

test('التصدير القديم: steps بتتولّد من الأقسام لو مش موجودة', () => {
  const out = ensureSteps(rich);
  assert.equal(out.steps.length, 3);
  assert.equal(out.steps[1].detail, 'أشرح الإقليمين');
  assert.equal(out.steps[1].minutes, 25);
});

test('ensureSteps مابتلمسش steps الموجودة', () => {
  const withSteps = { ...rich, steps: [{ title: 'قديم', minutes: 5, detail: 'قديم' }] };
  const out = ensureSteps(withSteps);
  assert.equal(out.steps.length, 1);
  assert.equal(out.steps[0].title, 'قديم');
});

test('شرح المفهوم ممكن ييجي نص', () => {
  assert.deepEqual(normalizeConcept('شرح بسيط'), { idea: 'شرح بسيط', example: '' });
  assert.equal(normalizeConcept(''), null);
  assert.equal(normalizeConcept(null), null);
});

test('قوالب التحضير: ٣ قوالب وأسماؤها بالترتيب', async () => {
  const { LESSON_TEMPLATES, templateOf } = await import('../lib/lesson-depth.js');
  assert.equal(LESSON_TEMPLATES.length, 3);
  assert.deepEqual(templateOf('standard').sections, ['التهيئة / المراجعة', 'الشرح والعرض', 'نشاط الطالب', 'التقويم الختامي']);
  assert.equal(templateOf('e5').sections.length, 5);
  assert.equal(templateOf('gagne').sections.length, 9);
  assert.equal(templateOf('حاجة مش موجودة').key, 'standard', 'الافتراضي قياسي');
});
