import test from 'node:test';
import assert from 'node:assert/strict';
import { validateQuestion, cleanExam, droppedMessage, stemProblems } from '../lib/exam-quality.js';
import { fixTypos, fixExamText } from '../lib/typos.js';

const REPORTED = {
  type: 'mcq',
  text: 'تقع دولة جزر القمر ... وهي الدولة العربية الوحيدة...',
  options: ['خارج الإطار الفلكي', 'تطل على المتوسط', 'ليس لها حدود مائية', 'تقع في الجناح الآسيوي'],
  answer: 'تقع في الجناح الآسيوي',
};

test('السؤال اللي نصه ناقص بيترفض', () => {
  const v = validateQuestion(REPORTED);
  assert.equal(v.ok, false);
  assert.ok(v.reasons.includes('stem_has_ellipsis'));
});

test('سؤال مكتمل بيعدي', () => {
  const q = { type: 'mcq', text: 'كم عدد محافظات مصر؟', options: ['٢٧', '٢٨', '٢٦', '٢٥'], answer: '٢٧' };
  assert.equal(validateQuestion(q).ok, true);
});

test('الإجابة لازم تكون من الاختيارات', () => {
  const q = { type: 'mcq', text: 'كم عدد محافظات مصر؟', options: ['٢٧', '٢٨', '٢٦', '٢٥'], answer: '٢٩' };
  assert.ok(validateQuestion(q).reasons.includes('answer_not_in_options'));
});

test('اختيارات مكررة أو مش أربعة بتترفض', () => {
  const dup = { type: 'mcq', text: 'إيه عاصمة مصر؟', options: ['القاهرة', 'القاهرة', 'الجيزة', 'أسوان'], answer: 'القاهرة' };
  assert.ok(validateQuestion(dup).reasons.includes('duplicate_options'));
  const three = { type: 'mcq', text: 'إيه عاصمة مصر؟', options: ['القاهرة', 'الجيزة', 'أسوان'], answer: 'القاهرة' };
  assert.ok(validateQuestion(three).reasons.includes('mcq_needs_four_options'));
});

test('صح/خطأ: اختيارين بالظبط', () => {
  assert.equal(validateQuestion({ type: 'tf', text: 'القاهرة عاصمة مصر.', options: ['صح', 'خطأ'], answer: 'صح' }).ok, true);
  assert.ok(validateQuestion({ type: 'tf', text: 'القاهرة عاصمة مصر.', options: ['صح', 'خطأ', 'ربما'], answer: 'صح' }).reasons.includes('tf_needs_two_options'));
});

test('نص بيخلص بحرف جر بيتعلّم كناقص', () => {
  assert.ok(stemProblems('تقع دولة جزر القمر في').includes('stem_dangling'));
  assert.equal(stemProblems('تقع دولة جزر القمر في المحيط الهندي.').length, 0);
});

test('الامتحان كله: بيشيل الناقص ويسيب السليم ويقول العدد', () => {
  const out = cleanExam({ questions: [REPORTED, { type: 'mcq', text: 'كم عدد محافظات مصر؟', options: ['٢٧', '٢٨', '٢٦', '٢٥'], answer: '٢٧' }] });
  assert.equal(out.kept, 1);
  assert.equal(out.dropped.length, 1);
  assert.match(droppedMessage(out.dropped), /شيلت 1 سؤال/);
  assert.equal(droppedMessage([]), null);
});

test('قاموس التصحيحات: «ديرتي عرض» بتبقى «دائرتي عرض»', () => {
  assert.equal(fixTypos('تقع بين ديرتي عرض ٣٠ و ٦٠'), 'تقع بين دائرتي عرض ٣٠ و ٦٠');
  assert.equal(fixTypos('ومساحه الوطن العربي'), 'ومساحة الوطن العربي');
});

test('التصحيح مبيلمسش كلمة سليمة شبهها', () => {
  assert.equal(fixTypos('قديرتي مش كلمة'), 'قديرتي مش كلمة');
  assert.equal(fixTypos('مساحة الوطن العربي'), 'مساحة الوطن العربي');
});

test('التصحيح بيمشي على نص السؤال والاختيارات', () => {
  const fixed = fixExamText({ title: 'امتحان', questions: [{ text: 'بين ديرتي عرض', options: ['ديرتي عرض ٣٠', 'ب', 'ج', 'د'], answer: 'ديرتي عرض ٣٠', explain: '' }] });
  assert.match(fixed.questions[0].text, /دائرتي/);
  assert.match(fixed.questions[0].options[0], /دائرتي/);
  assert.match(fixed.questions[0].answer, /دائرتي/);
});
