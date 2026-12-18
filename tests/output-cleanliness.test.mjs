// نظافة المخرج: أهداف بدون كلمات التصنيف، نشاط عن الدرس، تكرار أقوى،
// وأرقام الكتاب بتفضل في الشرح بدل ما تتشال.
import test from 'node:test';
import assert from 'node:assert/strict';

import { cleanObjective, cleanObjectives, objectivesDetailed } from '../lib/lesson-depth.js';
import { dedupeIdeas, appendQuestions, sameQuestion } from '../lib/exam-quality.js';
import { checkNumbers, applyRewrites } from '../lib/number-check.js';
import { lessonTerms, activityProblems, safeActivity, vagueSpots } from '../lib/lesson-focus.js';

test('كلمة المستوى بتتشال من نص الهدف وتبقى وسم لوحده', () => {
  assert.deepEqual(cleanObjective('أن يعدد الطالب أنواع البحيرات (تذكر)'), { text: 'أن يعدد الطالب أنواع البحيرات', level: 'تذكر' });
  assert.deepEqual(cleanObjective('تذكر: أن يوضح الطالب أهمية الماء'), { text: 'أن يوضح الطالب أهمية الماء', level: 'تذكر' });
  assert.deepEqual(cleanObjective('أن يقارن بين نوعين - تحليل'), { text: 'أن يقارن بين نوعين', level: 'تحليل' });
  assert.deepEqual(cleanObjective('أن يستنتج العلاقة [استرشادي]'), { text: 'أن يستنتج العلاقة', level: 'استرشادي' });
  const c = cleanObjectives(['أن يعدد أنواع (تذكر)', 'أن يوضح أهمية الماء']);
  assert.deepEqual(c.texts, ['أن يعدد أنواع', 'أن يوضح أهمية الماء']);
  assert.deepEqual(c.levels, ['تذكر', '']);
  const d = objectivesDetailed(['أن يعدد أنواع (تذكر)']);
  assert.equal(d[0].text, 'أن يعدد أنواع');
  assert.equal(d[0].skill, 'تذكر');
});

test('الامتحان مايفضلش فيه سؤالين عن نفس الفكرة بصياغتين', () => {
  const qs = [
    { type: 'mcq', text: 'أين توجد البحيرات المالحة في مصر؟', options: ['أ', 'ب', 'ج', 'د'], answer: 'أ' },
    { type: 'mcq', text: 'بماذا تتميز البحيرات المالحة في مصر؟', options: ['أ', 'ب', 'ج', 'د'], answer: 'ب' },
    { type: 'mcq', text: 'إيه أهمية البحيرات المالحة في مصر؟', options: ['أ', 'ب', 'ج', 'د'], answer: 'ج' },
    { type: 'mcq', text: 'أنهي كائن بيعيش في نهر النيل؟', options: ['أ', 'ب', 'ج', 'د'], answer: 'د' },
  ];
  const { kept, dropped } = dedupeIdeas(qs);
  assert.equal(kept.length, 2, 'لازم يفضل سؤال بحيرات واحد + سؤال النيل');
  assert.equal(dropped.length, 2);
  assert.ok(kept.some((q) => q.text.includes('النيل')));
});

test('الإكمال مابيضيفش سؤال مكرر', () => {
  const output = { questions: [{ type: 'mcq', text: 'أين توجد البحيرات المالحة في مصر؟', options: ['أ', 'ب', 'ج', 'د'], answer: 'أ' }] };
  const extra = [{ type: 'mcq', text: 'أين توجد البحيرات المالحة في مصر؟', options: ['١', '٢', '٣', '٤'], answer: '١' }];
  const merged = appendQuestions(output, extra, { mcq: 2 });
  assert.equal(merged.added.length, 0);
  assert.equal(merged.output.questions.length, 1);
});

test('سؤالين بنفس الإجابة ونفس الكلمات = نفس السؤال', () => {
  const a = { text: 'أين توجد البحيرات المالحة؟', answer: 'في وادي النطرون' };
  const b = { text: 'أين تتواجد البحيرات المالحة؟', answer: 'في وادي النطرون' };
  assert.equal(sameQuestion(a, b), true);
});

test('رقم من الكتاب بيفضل في الشرح حتى لو الحقل مش عامل صفحة', () => {
  const pages = [{ page: 12, content: 'تقع مصر بين خط طول ١٧° غربًا و٦٠° شرقًا، وبين دائرتي عرض ٢° جنوبًا و٣٧.٥° شمالًا.' }];
  const output = { concept: { idea: 'يقع الموقع الفلكي بين خط طول ١٧ درجة غربًا و٦٠ درجة شرقًا.' } };
  const r = checkNumbers(output, { pages });
  assert.equal(r.output.concept.idea, output.concept.idea, 'الرقم موجود في الكتاب فالجملة بتفضل');
  assert.ok(r.grounded.length >= 1);
});

test('رقم مش في الكتاب لسه بيتشال', () => {
  const pages = [{ page: 12, content: 'تقع مصر بين خط طول ١٧ درجة غربًا.' }];
  const output = { concept: { idea: 'المسافة بين القاهرة وأسوان ٩٠٠ كيلومتر تقريبًا.' } };
  const r = checkNumbers(output, { pages });
  assert.equal(r.output.concept.idea, '', 'الجملة اللي فيها رقم مش في الكتاب بتتشال');
});

test('إعادة الصياغة بتحافظ على الأرقام لما نسمح', () => {
  const out = { concept: { idea: 'يقع في نطاق محدد.' } };
  const r = applyRewrites(out, [{ original: 'يقع في نطاق محدد.', rewritten: 'يقع بين ١٧° و٦٠° شرقًا.' }], { allowDigits: true });
  assert.equal(r.applied, 1);
  assert.match(r.output.concept.idea, /١٧/);
});

test('النشاط اللي خرج عن الدرس بيتكشف وبيتبدل بنشاط من الدرس', () => {
  const pages = [{ page: 12, content: 'الموقع الفلكي لمصر بين خطوط الطول ودوائر العرض، وتقع مصر في قارة أفريقيا.' }];
  const terms = lessonTerms({ topic: 'الموقع الفلكي لمصر', pages });
  const output = {
    title: 'خطة درس: الموقع الفلكي لمصر',
    vocab: [{ term: 'خطوط الطول' }, { term: 'دوائر العرض' }],
    activity: { title: 'بحث', detail: 'بحث عن الحضارات القديمة في مصر وكتابة تقرير عنها.' },
  };
  const off = activityProblems(output, terms);
  assert.equal(off.length, 1);
  assert.equal(off[0].path, 'activity');
  const safe = safeActivity(output, { lesson: 'الموقع الفلكي لمصر' });
  assert.match(safe.detail, /خطوط الطول/);
  assert.equal(activityProblems({ ...output, activity: safe }, terms).length, 0, 'النشاط البديل لازم يبقى عن الدرس');
});

test('الشرح اللي بيقول «نطاق محدد» والكتاب فيه أرقام بيتبلّغ عنه', () => {
  const pages = [{ page: 12, content: 'تقع مصر بين خط طول ١٧° غربًا و٦٠° شرقًا.' }];
  const vg = vagueSpots({ concept: { idea: 'يقع في نطاق فلكي محدد بين خطي طول ودائرتي عرض معينة.' } }, { pages });
  assert.equal(vg.spots.length, 1);
  assert.ok(vg.figures.length >= 2);
  const ok = vagueSpots({ concept: { idea: 'يقع بين ١٧° غربًا و٦٠° شرقًا.' } }, { pages });
  assert.equal(ok.spots.length, 0);
});
