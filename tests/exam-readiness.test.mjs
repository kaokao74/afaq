import test from 'node:test';
import assert from 'node:assert/strict';
import { examReadiness, questionGaps, answerOf, marksOf } from '../lib/exam-depth.js';

const good = {
  questions: [
    { type: 'mcq', text: 'إيه عاصمة مصر؟', options: ['القاهرة', 'الجيزة', 'أسوان'], answer: 'القاهرة', marks: 1, idea: 'العاصمة' },
    { type: 'tf', text: 'النيل بيصب في البحر المتوسط', answer: 'صح', marks: 1, idea: 'مصب النيل' },
    { type: 'essay', text: 'اشرح أثر المناخ على الزراعة في مصر', answer: 'الحرارة والأمطار وتوزيع المحاصيل', marks: 3, idea: 'أثر المناخ' },
  ],
  blueprint: { skills: { recall: 1, understanding: 1, analysis: 1 } },
};

test('امتحان سليم بيعدي', () => {
  const r = examReadiness(good, { want: { mcq: 1, tf: 1, essay: 1 } });
  assert.equal(r.ready, true, r.gaps.join(' | '));
  assert.equal(r.totalMarks, 5);
  assert.equal(r.questions, 3);
});

test('سؤال بلا إجابة أو بإجابة مش من الاختيارات', () => {
  assert.ok(questionGaps({ type: 'mcq', text: 'س', options: ['أ', 'ب', 'ج'], answer: 'د', marks: 1 }, 0).some((g) => g.includes('مش واحدة من الاختيارات')));
  assert.ok(questionGaps({ type: 'mcq', text: 'س', options: ['أ', 'ب'], answer: 'أ', marks: 1 }, 0).some((g) => g.includes('أقل من ٣')));
  assert.ok(questionGaps({ type: 'tf', text: 'س', answer: 'أيوه', marks: 1 }, 0).some((g) => g.includes('صح/خطأ')));
  assert.ok(questionGaps({ type: 'essay', text: 'س', answer: 'قصير', marks: 3 }, 0).some((g) => g.includes('نموذجية')));
});

test('درجة لكل سؤال', () => {
  assert.equal(marksOf({ type: 'essay' }), 3);
  assert.equal(marksOf({ type: 'mcq' }), 1);
  assert.equal(marksOf({ type: 'mcq', marks: 2 }), 2);
  // الدرجة دايمًا موجودة: لو الموديل مبعتهاش بنحسبها من نوع السؤال
  assert.equal(questionGaps({ type: 'mcq', text: 'س', options: ['أ', 'ب', 'ج'], answer: 'أ' }, 0).length, 0);
});

test('إجابة الاختيار ممكن تيجي رقم', () => {
  assert.equal(answerOf({ options: ['القاهرة', 'الجيزة'], answer: 1 }), 'الجيزة');
  assert.equal(answerOf({ answer: 'نص' }), 'نص');
});

test('فكرة مكررة وجدول مش مطابق بيتقالوا', () => {
  const r = examReadiness({
    questions: [
      { type: 'mcq', text: 'س ١', options: ['أ', 'ب', 'ج'], answer: 'أ', marks: 1, idea: 'نفس الفكرة' },
      { type: 'mcq', text: 'س ٢', options: ['أ', 'ب', 'ج'], answer: 'ب', marks: 1, idea: 'نفس الفكرة' },
    ],
    blueprint: { skills: { recall: 3 } },
  }, {});
  assert.equal(r.ready, false);
  assert.ok(r.gaps.some((g) => g.includes('فكرة مكررة')));
  assert.ok(r.gaps.some((g) => g.includes('جدول المواصفات')));
});

test('امتحان فاضي بيتقال', () => {
  const r = examReadiness({}, {});
  assert.equal(r.ready, false);
  assert.ok(r.gaps.some((g) => g.includes('مفيهوش أسئلة')));
});
