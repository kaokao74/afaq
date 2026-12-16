import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeTf, TF_OPTIONS } from '../lib/questions.js';

test('سؤال صح/خطأ بيطلع اختيارين بس', () => {
  const q = normalizeTf({ type: 'tf', text: 'الشمس نجم؟', options: ['صواب', 'خطأ', 'ربما', 'غير ذلك'], answer: 'صواب' });
  assert.equal(q.options.length, 2);
  assert.deepEqual(q.options, TF_OPTIONS);
});

test('سؤال مش صح/خطأ مبيتلمسش', () => {
  const q = { type: 'mcq', text: 'س', options: ['أ', 'ب', 'ج'], answer: 'أ' };
  const out = normalizeTf({ ...q });
  assert.deepEqual(out.options, q.options);
});
