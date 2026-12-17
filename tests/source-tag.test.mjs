import test from 'node:test';
import assert from 'node:assert/strict';
import { tagItem, tagQuestion, tagQuestions, tagObjectives, sourceStats, sourceLabel, isFromCurriculum, pageText, normAr, SOURCE_EXPLAIN, SOURCE_TAGS } from '../lib/source-tag.js';

const PAGES = [
  { page_number: 22, text: 'مناخ مصر هو حالة الجو السائدة في منطقة ما على مدى فترة طويلة من الزمن، أما الطقس فهو حالة الجو في مكان معين في وقت قصير.' },
];
const BOOK = pageText(PAGES);

test('جملة من الكتاب بتتوسم «من المنهج»', () => {
  assert.equal(tagItem('مناخ مصر هو حالة الجو السائدة في منطقة ما', BOOK), 'curriculum');
  assert.equal(isFromCurriculum('مناخ مصر هو حالة الجو السائدة في منطقة ما', BOOK), true);
});

test('صياغة الموديل بتتوسم «استرشادي»', () => {
  assert.equal(tagItem('اذكر ثلاثة عوامل تؤثر في مناخ مصر', BOOK), 'generated');
  assert.equal(tagItem('', BOOK), 'generated');
  assert.equal(isFromCurriculum('مناخ مصر هو حالة الجو السائدة في منطقة ما', ''), false);
});

test('التطبيع بيتجاهل التشكيل والهمزات', () => {
  assert.equal(normAr('مِصْر'), normAr('مصر'));
  assert.equal(normAr('إقليم'), normAr('اقليم'));
  assert.equal(normAr('مناخة'), normAr('مناخه'));
});

test('السؤال بيتوسم من نصه وإجابته وفكرته', () => {
  const q1 = tagQuestion({ prompt: 'مناخ مصر هو حالة الجو السائدة في منطقة ما', answer: 'صح' }, BOOK);
  const q2 = tagQuestion({ prompt: 'سؤال من عند الموديل خالص عن حاجة تانية', answer: 'لا' }, BOOK);
  assert.equal(q1.source, 'curriculum');
  assert.equal(q2.source, 'generated');
});

test('العدّادات والوسم بالعربي', () => {
  const list = tagQuestions([{ prompt: 'مناخ مصر هو حالة الجو السائدة في منطقة ما' }, { prompt: 'سؤال تاني مختلف تمامًا' }], BOOK);
  const s = sourceStats(list);
  assert.equal(s.curriculum, 1);
  assert.equal(s.generated, 1);
  assert.equal(s.total, 2);
  assert.equal(sourceLabel('curriculum'), SOURCE_TAGS.curriculum);
  assert.equal(sourceLabel('أي حاجة'), SOURCE_TAGS.generated);
  assert.ok(SOURCE_EXPLAIN.includes('استرشادي'));
});

test('أهداف الخطة بترجع مصفوفة موازية بنفس الطول', () => {
  const objs = ['مناخ مصر هو حالة الجو السائدة في منطقة ما', 'هدف من الموديل'];
  const tags = tagObjectives(objs, BOOK);
  assert.equal(tags.length, 2);
  assert.deepEqual(tags, ['curriculum', 'generated']);
  assert.deepEqual(tagObjectives([], BOOK), []);
  assert.deepEqual(tagObjectives(null, BOOK), []);
});
