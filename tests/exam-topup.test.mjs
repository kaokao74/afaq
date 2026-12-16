import test from 'node:test';
import assert from 'node:assert/strict';
import { missingCounts, appendQuestions, shortExamMessage, cleanExam, topUpExam } from '../lib/exam-quality.js';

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

test('الإكمال بيشتغل لما الموديل يرجّع عدد أقل من غير ما يشيل حاجة', async () => {
  const five = { questions: [q('mcq', 1), q('mcq', 2), q('mcq', 3), q('mcq', 4), q('mcq', 5)] };
  assert.deepEqual(missingCounts(five.questions, { mcq: 6 }), { mcq: 1 });
  const r = await topUpExam({ output: five, want: { mcq: 6 }, ask: async () => [q('mcq', 6)] });
  assert.equal(r.added, 1);
  assert.deepEqual(r.deficit, {});
  assert.equal(r.output.questions.length, 6);
});

test('محاولتين: لو الأولى رجعت فاضي، التانية بتكمّل', async () => {
  const out = { questions: [q('mcq', 1)] };
  let calls = 0;
  const r = await topUpExam({
    output: out,
    want: { mcq: 3 },
    ask: async () => { calls += 1; return calls === 1 ? [] : [q('mcq', 2), q('mcq', 3)]; },
  });
  assert.equal(calls, 2);
  assert.equal(r.added, 2);
  assert.deepEqual(r.deficit, {});
});

test('مفيش أكتر من محاولتين، والنقص الباقي بيتقال', async () => {
  const out = { questions: [q('mcq', 1)] };
  let calls = 0;
  let n = 2;
  const r = await topUpExam({
    output: out,
    want: { mcq: 5 },
    ask: async () => { calls += 1; return [q('mcq', n++)]; },
  });
  assert.equal(calls, 2, 'محاولتين بس');
  assert.equal(r.added, 2);
  assert.deepEqual(r.deficit, { mcq: 2 });
});

test('لو الطلب نفسه فشل: مفيش رمي ولا استثناء', async () => {
  const out = { questions: [q('mcq', 1)] };
  const r = await topUpExam({ output: out, want: { mcq: 3 }, ask: async () => { throw new Error('quota'); } });
  assert.equal(r.added, 0);
  assert.deepEqual(r.deficit, { mcq: 2 });
});

test('رسالة النقص مابتطلبش من المستخدم يدوس على أي زرار', () => {
  const msg = shortExamMessage({ mcq: 1 });
  assert.match(msg, /ناقص ١ اختيار من متعدد/);
  assert.doesNotMatch(msg, /اضغط|دوس|كمّل الناقص/);
});

test('٣ محاولات لما نطلبها، ومابتزيدش عن كده', async () => {
  const out = { questions: [q('mcq', 1)] };
  let calls = 0;
  let n = 2;
  const r = await topUpExam({
    output: out,
    want: { mcq: 9 },
    attempts: 3,
    ask: async () => { calls += 1; return [q('mcq', n++)]; },
  });
  assert.equal(calls, 3);
  assert.equal(r.added, 3);
  assert.deepEqual(r.deficit, { mcq: 5 });
});

test('تحذير النقص الحقيقي بس، مش رسالة الإكمال', async () => {
  const { isShortfallWarning } = await import('../lib/exam-quality.js');
  assert.equal(isShortfallWarning('كمّلنا الأسئلة الناقصة.'), false, 'رسالة الإكمال مش نقص');
  assert.equal(isShortfallWarning('الامتحان ناقص ١ اختيار من متعدد عن العدد المطلوب.'), true);
  assert.equal(isShortfallWarning('العدد اللي طلع أقل من المطلوب في اختيار من متعدد.'), true);
  assert.equal(isShortfallWarning('فاضل ٢ مقالي.'), true);
  assert.equal(isShortfallWarning(null), false);
  assert.equal(isShortfallWarning('أعدت صياغة ١ جملة من غير أرقام.'), false);
});

test('فلتر الأفكار المكررة: ٣ أسئلة عن البحيرات يفضل منهم واحد', async () => {
  const { dedupeIdeas } = await import('../lib/exam-quality.js');
  const qs = [
    { type: 'mcq', text: 'تشتهر مصر بوجود بحيرات طبيعية مثل بحيرة قارون في الفيوم', options: ['أ', 'ب', 'ج', 'د'], answer: 'أ' },
    { type: 'mcq', text: 'أي البحيرات الطبيعية موجودة في مصر مثل بحيرة قارون', options: ['أ', 'ب', 'ج', 'د'], answer: 'أ' },
    { type: 'mcq', text: 'بحيرة قارون من البحيرات الطبيعية في مصر وتشتهر بها', options: ['أ', 'ب', 'ج', 'د'], answer: 'أ' },
  ];
  const r = dedupeIdeas(qs);
  assert.equal(r.kept.length, 1);
  assert.equal(r.dropped.length, 2);
});

test('فلتر الأفكار بيسيب الأفكار المختلفة', async () => {
  const { dedupeIdeas } = await import('../lib/exam-quality.js');
  const qs = [
    { type: 'mcq', text: 'ما هو المناخ السائد في مصر في فصل الصيف', options: ['أ', 'ب', 'ج', 'د'], answer: 'أ' },
    { type: 'mcq', text: 'لماذا تختلف درجات الحرارة بين الساحل والداخل', options: ['أ', 'ب', 'ج', 'د'], answer: 'أ' },
    { type: 'mcq', text: 'اذكر أهمية نهر النيل للزراعة في مصر', options: ['أ', 'ب', 'ج', 'د'], answer: 'أ' },
  ];
  const r = dedupeIdeas(qs);
  assert.equal(r.kept.length, 3);
  assert.equal(r.dropped.length, 0);
});
