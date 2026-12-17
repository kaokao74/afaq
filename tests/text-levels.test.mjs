import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, textStats, keyTerms, levelsPrompt, checkLevels, normalizeLevels, levelById } from '../lib/text-levels.js';

const ORIGINAL = 'مناخ مصر هو حالة الجو السائدة في منطقة ما على مدى فترة طويلة من الزمن. ويختلف المناخ عن الطقس الذي يعبر عن حالة الجو في مكان معين في وقت قصير. ويتأثر مناخ مصر بموقعها الجغرافي وقربها من البحر المتوسط.';

test('تلات مستويات بالترتيب', () => {
  assert.deepEqual(LEVELS.map((l) => l.id), ['simple', 'mid', 'original']);
  assert.equal(levelById('mid').label, 'متوسط');
  assert.equal(levelById('xxx').id, 'simple');
});

test('إحصاء النص: كلمات وجمل ومتوسط', () => {
  const s = textStats(ORIGINAL);
  assert.ok(s.words > 20, String(s.words));
  assert.equal(s.sentences, 3);
  assert.ok(s.avgSentence > 5);
  assert.equal(textStats('').words, 0);
});

test('المصطلح الأساسي بيتلقط', () => {
  const terms = keyTerms(ORIGINAL, 5);
  assert.ok(terms.some((t) => t.includes('المناخ') || t.includes('مناخ')), terms.join(','));
});

test('البرومبت بيطلب نسختين بس والأصل حرفي', () => {
  const p = levelsPrompt({ text: ORIGINAL, subject: 'دراسات اجتماعية', grade: 'الخامس الابتدائي' });
  assert.ok(p.includes('simple') && p.includes('mid'));
  assert.ok(p.includes('ممنوع تضيف معلومة'));
  assert.ok(p.includes('دراسات اجتماعية'));
});

test('الفحص بيرفض نسخة مش أقصر أو من غير المصطلح', () => {
  const bad = checkLevels({ original: ORIGINAL, simple: ORIGINAL, mid: ORIGINAL });
  assert.equal(bad.ok, false);
  assert.ok(bad.issues.some((i) => i.includes('مش أقصر')));
  const noTerms = checkLevels({ original: ORIGINAL, simple: 'كلام تاني خالص عن حاجة مش موجودة', mid: 'كلام تاني برضه' });
  assert.equal(noTerms.ok, false);
});

test('نسخة سليمة بتعدي، والأصل بيتحفظ زي ما هو', () => {
  const simple = 'الجو في مصر بيتغير. المناخ حالة الجو على سنين. الطقس حالة الجو في يوم واحد.';
  const mid = 'مناخ مصر هو حالة الجو في منطقة على سنين طويلة. والطقس حالة الجو في وقت قصير. ويتأثر المناخ بالموقع والبحر.';
  const out = normalizeLevels({ simple, mid }, ORIGINAL);
  assert.equal(out.levels.length, 3);
  assert.equal(out.levels[2].text, ORIGINAL.trim());
  assert.equal(out.check.ok, true, out.check.issues.join(' | '));
  assert.ok(out.check.stats.simple.words < out.check.stats.mid.words);
});

test('رد الموديل الناقص مبيضربش', () => {
  const out = normalizeLevels(null, ORIGINAL);
  assert.equal(out.check.ok, false);
  assert.equal(out.levels[0].text, '');
});
