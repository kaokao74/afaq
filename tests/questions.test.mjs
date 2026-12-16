import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeTf, tfAnswerOf, TF_OPTIONS } from '../lib/questions.js';

test('سؤال صح/خطأ بيطلع اختيارين بس', () => {
  const q = normalizeTf({ type: 'tf', text: 'الشمس نجم؟', options: ['صواب', 'خطأ', 'ربما', 'غير ذلك'], answer: 'صواب' });
  assert.equal(q.options.length, 2);
  assert.deepEqual(q.options, TF_OPTIONS);
});

test('إجابة صح/خطأ بتطلع كلمة واحدة: صح أو خطأ', () => {
  assert.equal(tfAnswerOf({ type: 'tf', text: 'استمرت دولة البطالمة حوالي أربعة قرون.', answer: 'ثلاثة قرون من الزمان' }), 'خطأ');
  assert.equal(tfAnswerOf({ type: 'tf', text: 'نهر النيل أطول نهر في العالم.', answer: 'صواب' }), 'صح');
  assert.equal(tfAnswerOf({ type: 'tf', text: 'بحيرة ناصر بحيرة مالحة.', answer: 'خطأ لأنها عذبة' }), 'خطأ');
  assert.equal(tfAnswerOf({ type: 'tf', text: 'القاهرة عاصمة مصر.', correct: true }), 'صح');
  assert.equal(tfAnswerOf({ type: 'tf', text: 'القاهرة عاصمة مصر.', answer: 'عاصمة مصر' }), 'صح');
});

test('سؤال مش صح/خطأ مبيتلمسش', () => {
  const q = { type: 'mcq', text: 'س', options: ['أ', 'ب', 'ج'], answer: 'أ' };
  const out = normalizeTf({ ...q });
  assert.deepEqual(out.options, q.options);
});
