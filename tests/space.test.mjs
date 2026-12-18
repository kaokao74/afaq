import test from 'node:test';
import assert from 'node:assert/strict';
import { spaceSettings, buildSpaceQuestions, asteroidChoices, ASTEROID_SLOTS, shieldAfter, spaceSummary } from '../lib/games/space.js';

const items = (n) => Array.from({ length: n }, (_, i) => ({ prompt: `سؤال ${i + 1}`, answer: `إجابة ${i + 1}` }));

test('إعدادات الفضاء بتتقصّ على حدود معقولة', () => {
  const s = spaceSettings({ settings: { count: 99, shields: 99, levelMin: 30, levelMax: 5 } });
  assert.equal(s.count, 12);
  assert.equal(s.shields, 5);
  assert.deepEqual(s.range, { min: 5, max: 30 });
  assert.equal(spaceSettings({}).shields, 3);
});

test('كل سؤال بياخد مستواه من الرينج ونقطته من مستواه', () => {
  const qs = buildSpaceQuestions({ settings: { count: 6, levelMin: 10, levelMax: 20 }, items: items(6) });
  assert.equal(qs.length, 6);
  assert.ok(qs.every((q) => q.level >= 10 && q.level <= 20 && q.points === q.level));
});

test('٤ كويكبات وفيها الإجابة الصح مرة واحدة', () => {
  const qs = buildSpaceQuestions({ settings: { count: 8 }, items: items(8) });
  qs.forEach((q, i) => {
    const ch = asteroidChoices(q, qs, i + 1);
    assert.equal(ch.length, 4);
    assert.equal(ch.filter((c) => c === q.answer).length, 1);
    assert.equal(new Set(ch).size, 4);
  });
});

test('مواضع الكويكبات داخل الكادر', () => {
  assert.equal(ASTEROID_SLOTS.length, 4);
  ASTEROID_SLOTS.forEach((s) => {
    assert.ok(Math.abs(s.x) < 1.7, 'مش برّه الكادر أفقيًا');
    assert.ok(s.z < 0, 'قدام الكاميرا');
  });
});

test('الدرع بينكسر بالغلط بس، والنتيجة بتتحسب صح', () => {
  assert.equal(shieldAfter(3, true), 3);
  assert.equal(shieldAfter(3, false), 2);
  assert.equal(shieldAfter(0, false), 0);
  const s = spaceSummary({ score: 60, correct: 6, total: 6, shields: 2, shieldsMax: 3 });
  assert.equal(s.percent, 100);
  assert.equal(s.stars, 3);
});
