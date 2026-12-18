import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeSettings, buildEscapeQuestions, buildLocks, LOCK_SPOTS, lockChoices, applyEscapeAnswer, escapeSummary } from '../lib/games/escape.js';

const items = (n) => Array.from({ length: n }, (_, i) => ({ prompt: `سؤال ${i + 1}`, answer: `إجابة ${i + 1}` }));
const baseState = (totalLocks, attemptsLeft = 3) => ({ open: [], attemptsLeft, score: 0, correct: 0, wrong: 0, done: false, escaped: false, totalLocks });

test('إعدادات الغرفة بتتقصّ على حدود معقولة', () => {
  const s = escapeSettings({ settings: { count: 40, attempts: 9, levelMin: 30, levelMax: 5 } });
  assert.equal(s.count, 8);
  assert.equal(s.attempts, 5);
  assert.deepEqual(s.range, { min: 5, max: 30 });
});

test('كل قفل ليه سؤال بمستوى من الرينج ونقط = المستوى', () => {
  const qs = buildEscapeQuestions({ settings: { count: 5, levelMin: 10, levelMax: 20 }, items: items(5) });
  assert.equal(qs.length, 5);
  assert.ok(qs.every((q) => q.level >= 10 && q.level <= 20 && q.points === q.level));
});

test('الأقفال على الحيطة ومفيش اتنين على نفس النقطة', () => {
  const locks = buildLocks(5);
  assert.equal(locks.length, 5);
  locks.forEach((l) => {
    assert.ok(l.x > 0.1 && l.x < 0.9);
    assert.ok(l.y > 0.1 && l.y < 0.95);
  });
  assert.equal(new Set(locks.map((l) => `${l.x}:${l.y}`)).size, locks.length);
  assert.ok(LOCK_SPOTS.length >= 8);
});

test('الاختيارات فيها الصح مرة واحدة و٤ عناصر', () => {
  const qs = buildEscapeQuestions({ settings: { count: 5 }, items: items(5) });
  qs.forEach((q, i) => {
    const ch = lockChoices(q, qs, i);
    assert.equal(ch.length, 4);
    assert.equal(ch.filter((c) => c === q.answer).length, 1);
  });
});

test('الصح بيفتح القفل، والغلط بيضيّع محاولة، وكل الأقفال = هروب', () => {
  let s = baseState(2, 3);
  s = applyEscapeAnswer(s, { lockIndex: 0, correct: true, points: 10 });
  assert.deepEqual(s.open, [0]);
  assert.equal(s.score, 10);
  assert.equal(s.done, false);
  s = applyEscapeAnswer(s, { lockIndex: 1, correct: false, points: 10 });
  assert.equal(s.attemptsLeft, 2);
  assert.equal(s.wrong, 1);
  s = applyEscapeAnswer(s, { lockIndex: 1, correct: true, points: 15 });
  assert.equal(s.done, true);
  assert.equal(s.escaped, true);
  assert.equal(s.score, 25);
});

test('خلاص المحاولات = خروج من غير هروب', () => {
  let s = baseState(2, 1);
  s = applyEscapeAnswer(s, { lockIndex: 0, correct: false, points: 5 });
  assert.equal(s.done, true);
  assert.equal(s.escaped, false);
  const sum = escapeSummary({ score: 0, correct: 0, total: 2, attemptsLeft: 0, escaped: false });
  assert.equal(sum.stars, 0);
});
