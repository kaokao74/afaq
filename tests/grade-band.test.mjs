import test from 'node:test';
import assert from 'node:assert/strict';
import { bandOf, gradeNumber, bandRules, longSentences, BANDS } from '../lib/grade-band.js';
import { lessonPrompt, examPrompt, worksheetPrompt, bankPrompt, storyPrompt } from '../lib/ai/prompts.js';

test('رقم الصف من الاسم أو الرقم', () => {
  assert.equal(gradeNumber('الثالث الابتدائي'), 3);
  assert.equal(gradeNumber('الأول'), 1);
  assert.equal(gradeNumber('السادس الابتدائي'), 6);
  assert.equal(gradeNumber('٥'), 5);
  assert.equal(gradeNumber(''), null);
});

test('١-٣ صغير و٤-٦ كبير', () => {
  assert.equal(bandOf('الأول الابتدائي'), 'lower');
  assert.equal(bandOf('الثالث الابتدائي'), 'lower');
  assert.equal(bandOf('الرابع الابتدائي'), 'upper');
  assert.equal(bandOf('السادس الابتدائي'), 'upper');
  assert.equal(bandOf(''), 'upper', 'صف مش معروف = الكبير');
});

test('قواعد الصغير فيها طول الجملة والأمثلة المحسوسة', () => {
  const rules = bandRules('الثاني الابتدائي').join(' ');
  assert.match(rules, /قصيرة/);
  assert.match(rules, /البيت|المدرسة/);
  assert.ok(BANDS.lower.rules.length >= 5);
  assert.ok(BANDS.upper.rules.length >= 3);
});

test('البرومبتات بتاخد قواعد الصف', () => {
  const low = lessonPrompt({ lesson: 'الكسور', subject: 'رياضيات', grade: 'الأول الابتدائي', duration: 45, ctx: null }).system;
  assert.match(low, /قواعد مستوى الصف/);
  assert.match(low, /٧ كلمات/);
  const high = lessonPrompt({ lesson: 'الكسور', subject: 'رياضيات', grade: 'الخامس الابتدائي', duration: 45, ctx: null }).system;
  assert.match(high, /مسموح مصطلحات الدرس/);
  assert.ok(!high.includes('٧ كلمات في المتوسط'), 'الصغير مايتطبقش على الكبير');
  for (const p of [examPrompt, worksheetPrompt, bankPrompt, storyPrompt]) {
    const built = p({ lesson: 'س', topic: 'س', subject: 'علوم', grade: 'الثاني الابتدائي', ctx: null });
    assert.match(built.system, /قواعد مستوى الصف/, p.name);
  }
});

test('فحص طول الجملة للصغير بس', () => {
  const long = 'الجملة دي طويلة جدا وفيها كلمات كتير جدا على الطفل في الصف الأول الابتدائي عشان كده لازم تتقصر.';
  assert.equal(longSentences(long, 'الأول الابتدائي').length, 1);
  assert.equal(longSentences(long, 'الخامس الابتدائي').length, 0);
  assert.equal(longSentences('الطفل بيلعب.', 'الأول الابتدائي').length, 0);
});
