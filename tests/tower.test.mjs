import test from 'node:test';
import assert from 'node:assert/strict';
import { towerSettings, buildTowerQuestions, PATH, TOWER_SLOTS, pathLength, pointAt, towerChoices, towerSummary } from '../lib/games/tower.js';

const items = (n) => Array.from({ length: n }, (_, i) => ({ prompt: `سؤال ${i + 1}`, answer: `إجابة ${i + 1}` }));

test('إعدادات البرج بتتقصّ على حدود معقولة', () => {
  const s = towerSettings({ settings: { count: 40, lives: 12, speed: 9, levelMin: 30, levelMax: 5 } });
  assert.equal(s.count, 10);
  assert.equal(s.lives, 9);
  assert.equal(s.speed, 2.4);
  assert.deepEqual(s.range, { min: 5, max: 30 });
});

test('كل عدو شايل سؤال بمستوى من الرينج ونقط = المستوى', () => {
  const qs = buildTowerQuestions({ settings: { count: 6, levelMin: 10, levelMax: 20 }, items: items(6) });
  assert.equal(qs.length, 6);
  assert.ok(qs.every((q) => q.level >= 10 && q.level <= 20 && q.points === q.level));
});

test('الطريق والأبراج مواضعهم ثابتة ومنطقية', () => {
  assert.ok(PATH.length >= 4);
  assert.ok(TOWER_SLOTS.length === 3);
  assert.ok(pathLength(PATH) > 10);
  const p0 = pointAt(0);
  assert.equal(Math.round(p0.x), Math.round(PATH[0].x));
  const end = pointAt(9999);
  assert.equal(Math.round(end.x), Math.round(PATH[PATH.length - 1].x));
});

test('الاختيارات فيها الصح مرة واحدة و٤ عناصر', () => {
  const qs = buildTowerQuestions({ settings: { count: 5 }, items: items(5) });
  qs.forEach((q, i) => {
    const ch = towerChoices(q, qs, i);
    assert.equal(ch.length, 4);
    assert.equal(ch.filter((c) => c === q.answer).length, 1);
  });
});

test('الصمود والنتيجة', () => {
  assert.equal(towerSummary({ score: 60, correct: 6, total: 6, lives: 3, livesMax: 5 }).stars, 3);
  assert.equal(towerSummary({ score: 20, correct: 2, total: 6, lives: 0, livesMax: 5 }).stars, 0);
});
