import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeExamDepth, marksOf, PTS } from '../lib/exam-depth.js';

const qs = [
  { type: 'mcq', difficulty: 'easy', skill: 'recall', idea: 'موقع مصر', text: 'س١', options: ['أ', 'ب', 'ج', 'د'], answer: 'أ', explain: 'لأن', page: 12 },
  { type: 'mcq', difficulty: 'medium', skill: 'understanding', idea: 'المناخ', text: 'س٢', options: ['أ', 'ب', 'ج', 'د'], answer: 'ب', page: 14 },
  { type: 'essay', difficulty: 'hard', skill: 'analysis', idea: 'المقارنة', text: 'س٣', answer: 'عناصر الإجابة', marks: 3, page: 15 },
];

test('الدرجات من الأسئلة نفسها: مقالي ٣ وغيره ١', () => {
  const d = normalizeExamDepth({ questions: qs, duration: '٤٥ دقيقة' });
  assert.equal(d.blueprint.totalQuestions, 3);
  assert.equal(d.blueprint.totalMarks, 5);
  assert.equal(d.blueprint.byType.mcq.count, 2);
  assert.equal(d.blueprint.byType.essay.marks, 3);
  assert.equal(d.blueprint.duration, '٤٥ دقيقة');
});

test('توزيع الصعوبة والمهارات وصفحات الكتاب', () => {
  const d = normalizeExamDepth({ questions: qs });
  assert.deepEqual(d.blueprint.byDifficulty, { easy: 1, medium: 1, hard: 1 });
  assert.deepEqual(d.blueprint.bySkill, { recall: 1, understanding: 1, analysis: 1 });
  assert.deepEqual(d.blueprint.pages, [12, 14, 15]);
});

test('مفتاح الإجابة كامل لكل الأسئلة', () => {
  const d = normalizeExamDepth({ questions: qs });
  assert.equal(d.answerKey.length, 3);
  assert.equal(d.answerKey[2].answer, 'عناصر الإجابة');
  assert.equal(d.answerKey[2].marks, 3);
  assert.equal(d.completeAnswers, true);
});

test('سؤال من غير إجابة بيبان في المفتاح', () => {
  const d = normalizeExamDepth({ questions: [{ type: 'mcq', text: 'س', options: ['أ', 'ب', 'ج', 'د'] }] });
  assert.equal(d.completeAnswers, false);
});

test('الدرجة الافتراضية حسب النوع', () => {
  assert.equal(PTS('mcq'), 1);
  assert.equal(PTS('essay'), 3);
  assert.equal(marksOf({ type: 'essay' }), 3);
  assert.equal(marksOf({ type: 'mcq', marks: 2 }), 2);
});

test('الجدول والكارت من نفس الحساب: أرقام واحدة', async () => {
  const { examSummary } = await import('../lib/exam-depth.js');
  const s = examSummary(qs, { mcq: 3, tf: 0, essay: 1 });
  assert.deepEqual(s.have, { count: 3, marks: 5 });
  assert.deepEqual(s.wanted, { count: 4, marks: 6 });
  assert.equal(s.byType.mcq.count, 2);
  assert.equal(s.byType.essay.marks, 3);
  assert.equal(s.wantByType.essay.marks, 3);
  assert.equal(s.have.marks, s.byType.mcq.marks + s.byType.essay.marks);
});

test('امتحان كامل: مفيش فرق بين الموجود والمطلوب', async () => {
  const { examSummary } = await import('../lib/exam-depth.js');
  const s = examSummary(qs, { mcq: 2, tf: 0, essay: 1 });
  assert.equal(s.have.count, s.wanted.count);
  assert.equal(s.have.marks, s.wanted.marks);
});
