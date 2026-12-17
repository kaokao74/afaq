import test from 'node:test';
import assert from 'node:assert/strict';
import { examFromBank, gameItemsFromBank, examQuestionFromBank, mergeBankQuestions } from '../lib/bank-source.js';
import { normalizeBank } from '../lib/question-bank.js';

const raw = { questions: [
  { type: 'mcq', text: 'إيه عاصمة مصر؟', options: ['القاهرة', 'الجيزة', 'أسوان'], answer: 'القاهرة', level: 1, page: 12, idea: 'العاصمة', why: 'القاهرة هي العاصمة' },
  { type: 'mcq', text: 'إيه أطول نهر في مصر؟', options: ['النيل', 'الأمازون', 'الكونغو'], answer: 'النيل', level: 2, page: 13, idea: 'النهر' },
  { type: 'mcq', text: 'فين بيصب النيل؟', options: ['البحر المتوسط', 'الأحمر', 'العربي'], answer: 'البحر المتوسط', level: 3, page: 14, idea: 'المصب' },
  { type: 'tf', text: 'النيل أطول نهر في العالم', answer: 'صح', level: 2, idea: 'طول النيل' },
  { type: 'essay', text: 'اكتب فقرة عن أهمية النيل لمصر', answer: 'المياه والزراعة والنقل', level: 4, idea: 'أهمية النيل' },
]};
const bank = normalizeBank(raw).questions;

test('الامتحان بيتسحب من البنك بنفس التوزيع', () => {
  const r = examFromBank(bank, { mcq: 2, tf: 1, essay: 1 });
  assert.equal(r.questions.length, 4);
  assert.equal(r.complete, true, JSON.stringify(r.missing));
  const types = r.questions.map((q) => q.type).sort();
  assert.deepEqual(types, ['essay', 'mcq', 'mcq', 'tf']);
});

test('الامتحان بيطلب أكتر من اللي في البنك فيقول الناقص', () => {
  const r = examFromBank(bank, { mcq: 6, tf: 1, essay: 1 });
  assert.equal(r.complete, false);
  assert.equal(r.missing.mcq, 3);
  assert.ok(r.questions.length >= 3);
});

test('سؤال البنك بيتحول لشكل سؤال الامتحان', () => {
  const q = examQuestionFromBank(bank[0]);
  assert.equal(q.type, 'mcq');
  assert.equal(q.text, 'إيه عاصمة مصر؟');
  assert.ok(q.options.includes(q.answer));
  assert.equal(q.difficulty, 'easy');
  assert.equal(q.page, 12);
  assert.equal(q.marks, 1);
});

test('اللعبة بتاخد أسئلة اختيار من متعدد بس', () => {
  const r = gameItemsFromBank(bank, { count: 2 });
  assert.equal(r.items.length, 2);
  assert.ok(r.items.every((it) => it.options.length >= 2 && it.answer >= 0));
  assert.equal(r.items[0].answer, 0, 'الإجابة الصح في أول الاختيارات في البنك');
  const tooMany = gameItemsFromBank(bank, { count: 8 });
  assert.equal(tooMany.complete, false);
  assert.equal(tooMany.items.length, 3);
});

test('بنك فاضي مابيكسرش حاجة', () => {
  assert.equal(examFromBank([], { mcq: 2 }).complete, false);
  assert.deepEqual(gameItemsFromBank([], { count: 4 }).items, []);
  assert.equal(examFromBank(null, {}).questions.length, 0);
});

test('دمج البنك مع الموديل من غير تكرار فكرة', () => {
  const bankQs = [
    { type: 'mcq', text: 'سؤال من البنك', idea: 'فكرة أ', level: 2 },
    { type: 'tf', text: 'سؤال تاني من البنك', idea: 'فكرة ب', level: 3 },
  ];
  const modelQs = [
    { type: 'mcq', text: 'سؤال من الموديل بنفس الفكرة', idea: 'فكرة أ', level: 4 },
    { type: 'essay', text: 'سؤال مقالي جديد', idea: 'فكرة ج', level: 5 },
  ];
  const merged = mergeBankQuestions(bankQs, modelQs);
  assert.equal(merged.questions.length, 3, 'التكرار اتشال');
  assert.equal(merged.fromBank, 2);
  assert.equal(merged.fromModel, 1);
  assert.ok(merged.questions.some((q) => q.idea === 'فكرة ج'));
});

test('الدمج بحد أقصى للعدد', () => {
  const merged = mergeBankQuestions([{ idea: 'أ' }, { idea: 'ب' }], [{ idea: 'ج' }], { limit: 2 });
  assert.equal(merged.questions.length, 2);
  assert.equal(merged.fromModel, 0);
});
