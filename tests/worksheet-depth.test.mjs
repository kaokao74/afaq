import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeWorksheet } from '../lib/worksheet-depth.js';

const out = {
  instructions: 'استخدم خريطة صفحة ٢٤ لو احتجت، واكتب الإجابة كاملة في المساحة.',
  duration: '٢٠ دقيقة',
  exercises: [
    { text: '١) سؤال سهل', level: 'easy', hint: 'افتكر الخريطة', answer: 'أ', page: 12, space: 2 },
    { text: '٢) سؤال متوسط', level: 'medium', answer: 'ب', page: 14 },
    { text: '٣) سؤال صعب', level: 'hard', hint: 'قارن', answer: 'ج' },
  ],
  answer_key: ['أ', 'ب', 'ج'],
};

test('كل تمرين بمستواه وتلميحه وإجابته', () => {
  const w = normalizeWorksheet(out);
  assert.equal(w.total, 3);
  assert.equal(w.exercises[0].level, 'easy');
  assert.equal(w.exercises[0].hint, 'افتكر الخريطة');
  assert.equal(w.exercises[1].answer, 'ب');
  assert.equal(w.exercises[0].page, 12);
  assert.equal(w.hasDepth, true);
});

test('التدرّج بيتحسب من التمارين', () => {
  const w = normalizeWorksheet(out);
  assert.deepEqual(w.byLevel, { easy: 1, medium: 1, hard: 1 });
  assert.equal(w.withPages, 2);
});

test('الإجابة من مفتاح الإجابة القديم لو مش في التمرين', () => {
  const w = normalizeWorksheet({ exercises: [{ text: 'س' }], answer_key: ['الإجابة القديمة'] });
  assert.equal(w.exercises[0].answer, 'الإجابة القديمة');
  assert.equal(w.completeAnswers, true);
});

test('تمرين من غير إجابة بيبان', () => {
  const w = normalizeWorksheet({ exercises: [{ text: 'س', answer: 'أ' }, { text: 'ص' }] });
  assert.equal(w.completeAnswers, false);
});

test('التمارين الفاضية بتتشال', () => {
  const w = normalizeWorksheet({ exercises: [{ text: '' }, { text: 'س', answer: 'أ' }] });
  assert.equal(w.total, 1);
});

test('المدة: رقم الموديل لو منطقي، والمحسوب لو مش منطقي', async () => {
  const { resolveDuration, estimateMinutes } = await import('../lib/worksheet-depth.js');
  const ex = [{ level: 'easy' }, { level: 'medium' }, { level: 'hard' }, { level: 'hard' }];
  assert.equal(estimateMinutes(ex), 19);
  assert.equal(resolveDuration({ duration: '٢ دقيقة' }, ex).minutes, 19, 'رقم غير منطقي → المحسوب');
  assert.equal(resolveDuration({ duration: '٢٠ دقيقة' }, ex).minutes, 20);
  assert.equal(resolveDuration({ duration: '20' }, ex).minutes, 20);
  assert.equal(resolveDuration({}, ex).source, 'computed');
  assert.equal(resolveDuration({ duration: '٩٠ دقيقة' }, ex).minutes, 19, 'مدة ورقة عمل مش ٩٠');
});

test('التعليمة العامة بتختفي، وتعليمة الدرس بتفضل', async () => {
  const { specificInstructions } = await import('../lib/worksheet-depth.js');
  assert.equal(specificInstructions('اقرأ السؤال ثم أجب في المساحة'), '');
  assert.equal(specificInstructions(''), '');
  assert.match(specificInstructions('ارجع لخريطة صفحة ٢٤ واكتب الإجابة كاملة'), /صفحة ٢٤/);
});

test('الورقة النهائية: مدة معقولة وتعليمة حقيقية', () => {
  const w = normalizeWorksheet(out);
  assert.equal(w.duration.minutes, 20, 'مدة الموديل منطقية فبتفضل');
  assert.match(w.instructions, /صفحة ٢٤/);
  const generic = normalizeWorksheet({ instructions: 'اقرأ السؤال ثم أجب في المساحة', exercises: out.exercises, duration: '٢ دقيقة' });
  assert.equal(generic.instructions, '', 'التعليمة العامة بتختفي');
  assert.equal(generic.duration.minutes, 13, 'محسوبة من ٣ تمارين: ٣+٤+٦');
  assert.equal(generic.duration.source, 'computed');
});
