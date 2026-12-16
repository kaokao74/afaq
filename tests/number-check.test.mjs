import test from 'node:test';
import assert from 'node:assert/strict';
import { findFigures, checkNumbers, numbersNote, factKey, sentencesOf, applyRewrites } from '../lib/number-check.js';

test('بيمسك الأرقام اللي ليها وحدة، وبيسيب ترقيم الخطوات', () => {
  assert.equal(findFigures('مساحة الوطن العربي ١٣ مليون كم٢').length, 1);
  assert.equal(findFigures('الخطوة ١: نحدد المعطيات').length, 0);
  assert.equal(findFigures('سؤال ٣ من ١٠').length, 0);
  assert.equal(findFigures('نسبة ٤٥٪ من السكان').length, 1);
});

test('رقم من غير صفحة: الجملة بتتجمع لإعادة الصياغة والباقي بيفضل', () => {
  const out = {
    steps: [
      { title: 'تعريف', detail: 'تبلغ مساحة الوطن العربي ١٣ مليون كم٢. وهو يقع في الجنوب الغربي من آسيا.', page: null },
      { title: 'موقع', detail: 'يقع بين دائرتي عرض ٢٢ و ٣١ شمالًا.', page: 12 },
    ],
  };
  const r = checkNumbers(out);
  assert.equal(r.removed.length, 1);
  assert.ok(!/مليون/.test(r.output.steps[0].detail));
  assert.ok(/الجنوب الغربي/.test(r.output.steps[0].detail));
  assert.match(r.output.steps[1].detail, /٢٢/);
  assert.equal(r.droppedSentences.length, 1, 'الجملة اللي فيها الرقم بتتجمع لصياغة جديدة');
  assert.match(r.droppedSentences[0].sentence, /مليون/);
  assert.match(numbersNote(r), /شيلت ١/);
});

test('رقم بصفحة بيفضل زي ما هو', () => {
  const out = { questions: [{ text: 'تبلغ مساحة الوطن العربي ١٤ مليون كم٢.', options: ['أ', 'ب', 'ج', 'د'], answer: 'أ', page: 12 }] };
  const r = checkNumbers(out);
  assert.equal(r.removed.length, 0);
  assert.match(r.output.questions[0].text, /١٤/);
  assert.equal(numbersNote(r), null);
});

test('نفس المعلومة برقمين: اللي من غير صفحة بيتشال، ومش بنختار', () => {
  const out = {
    questions: [
      { text: 'تبلغ مساحة الوطن العربي ١٣ مليون كم٢.', options: ['أ', 'ب', 'ج', 'د'], answer: 'أ', page: null },
      { text: 'تبلغ مساحة الوطن العربي ١٤ مليون كم٢.', options: ['أ', 'ب', 'ج', 'د'], answer: 'أ', page: 12 },
    ],
  };
  const r = checkNumbers(out);
  assert.equal(r.conflicts.length, 1);
  assert.deepEqual(r.conflicts[0].dropped, ['13']);
  assert.deepEqual(r.conflicts[0].kept, ['14']);
  assert.equal(r.output.questions.length, 1);
  assert.match(r.output.questions[0].text, /١٤/);
  assert.match(numbersNote(r), /أرقام مختلفة/);
});

test('الاتنين بصفحة: بنسيبهم وب نقول للمعلم، مش بنختار', () => {
  const out = {
    questions: [
      { text: 'مساحة الوطن العربي ١٣ مليون كم٢.', options: ['أ'], answer: 'أ', page: 11 },
      { text: 'مساحة الوطن العربي ١٤ مليون كم٢.', options: ['أ'], answer: 'أ', page: 12 },
    ],
  };
  const r = checkNumbers(out);
  assert.equal(r.output.questions.length, 2, 'مفيش حذف لما الاتنين ليهم صفحة');
  assert.equal(r.conflicts[0].dropped.length, 0);
  assert.match(numbersNote(r), /مش هختار/);
});

test('نص من غير أرقام مبيتغيرش', () => {
  const out = { summary: 'الموقع الفلكي بيحدد المناخ.' };
  const r = checkNumbers(out);
  assert.equal(r.output.summary, out.summary);
  assert.equal(r.removed.length, 0);
});

test('تقسيم الجمل وبناء مفتاح المعلومة', () => {
  assert.equal(sentencesOf('أ. ب؟ ج!').length, 3);
  assert.equal(factKey('مساحة ١٣ مليون كم٢'), factKey('مساحة 14 مليون كم٢'));
});

test('الصياغة الجديدة بتحل مكان القديمة، واللي فيه رقم بيترفض', () => {
  const out = { steps: [{ title: 'مساحة', detail: 'تبلغ مساحة الوطن العربي ١٣ مليون كم٢. وهو في آسيا.', page: null }] };
  const r = applyRewrites(out, [
    { original: 'تبلغ مساحة الوطن العربي ١٣ مليون كم٢.', rewritten: 'مساحة الوطن العربي واسعة جدًا.' },
    { original: 'وهو في آسيا.', rewritten: 'وهو في آسيا ٣ دول.' },
  ]);
  assert.equal(r.applied, 1, 'الصياغة اللي فيها رقم مش بتتحسب');
  assert.match(r.output.steps[0].detail, /واسعة جدًا/);
  assert.ok(!/مليون/.test(r.output.steps[0].detail));
  const after = checkNumbers(r.output);
  assert.equal(after.removed.length, 0);
  assert.equal(after.droppedSentences.length, 0);
  assert.equal(applyRewrites(out, []).applied, 0);
});
