import test from 'node:test';
import assert from 'node:assert/strict';
import { missingCounts, appendQuestions, shortExamMessage, cleanExam } from '../lib/exam-quality.js';

const q = (type, n) => ({ type, text: `سؤال رقم ${n} نصه كامل ومفيد للطالب`, options: type === 'tf' ? ['صح', 'خطأ'] : type === 'mcq' ? ['أ', 'ب', 'ج', 'د'] : undefined, answer: 'أ' });

test('الناقص لكل نوع', () => {
  const have = [q('mcq', 1), q('mcq', 2), q('tf', 3)];
  assert.deepEqual(missingCounts(have, { mcq: 4, tf: 2, essay: 1 }), { mcq: 2, tf: 1, essay: 1 });
  assert.deepEqual(missingCounts(have, { mcq: 2, tf: 1, essay: 0 }), {});
  assert.deepEqual(missingCounts([], { mcq: 2 }), { mcq: 2 });
});

test('الضم بالعدد الناقص بس، والسؤال البايظ بيتجاهل', () => {
  const out = { questions: [q('mcq', 1)] };
  const extra = [q('mcq', 2), q('mcq', 3), q('mcq', 4), { type: 'mcq', text: 'قصير...', options: ['أ'] }];
  const r = appendQuestions(out, extra, { mcq: 3 });
  assert.equal(r.added.length, 2, 'مش بياخد أكتر من الناقص');
  assert.equal(r.output.questions.length, 3);
  assert.deepEqual(r.deficit, {});
  const short = appendQuestions(out, [], { mcq: 3 });
  assert.deepEqual(short.deficit, { mcq: 2 });
  assert.equal(short.added.length, 0);
});

test('رسالة الناقص بتقول العدد والنوع', () => {
  assert.match(shortExamMessage({ mcq: 2, essay: 1 }), /٢ اختيار من متعدد و ١ مقالي/);
  assert.equal(shortExamMessage({}), null);
  assert.equal(shortExamMessage(null), null);
});

test('الضم بعد الفحص البنيوي بيدي امتحان كامل', () => {
  const first = cleanExam({ questions: [q('mcq', 1), { type: 'mcq', text: 'ناقص...', options: ['أ', 'ب'] }] });
  assert.equal(first.output.questions.length, 1);
  assert.equal(first.dropped.length, 1);
  const merged = appendQuestions(first.output, [q('mcq', 2), q('mcq', 3)], { mcq: 3 });
  const final = cleanExam(merged.output);
  assert.equal(final.output.questions.length, 3);
  assert.equal(final.dropped.length, 0);
});
