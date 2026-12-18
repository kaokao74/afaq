import test from 'node:test';
import assert from 'node:assert/strict';
import { mapSettings, buildMapQuestions, buildMap, MAP_SPOTS, markerChoices, mapSummary } from '../lib/games/map.js';

const items = (n) => Array.from({ length: n }, (_, i) => ({ prompt: `سؤال ${i + 1}`, answer: `إجابة ${i + 1}` }));

test('إعدادات الخريطة بتتقصّ على حدود معقولة', () => {
  const s = mapSettings({ settings: { count: 40, mistakes: 9, levelMin: 30, levelMax: 5 } });
  assert.equal(s.count, 10);
  assert.equal(s.mistakes, 5);
  assert.deepEqual(s.range, { min: 5, max: 30 });
});

test('كل علامة ليها سؤال بمستوى من الرينج ونقط = المستوى', () => {
  const qs = buildMapQuestions({ settings: { count: 6, levelMin: 10, levelMax: 20 }, items: items(6) });
  assert.equal(qs.length, 6);
  assert.ok(qs.every((q) => q.level >= 10 && q.level <= 20 && q.points === q.level));
});

test('العلامات جوه الخريطة ومفيش اتنين على نفس النقطة', () => {
  const marks = buildMap(6);
  assert.equal(marks.length, 6);
  marks.forEach((m) => {
    assert.ok(m.x > 0.1 && m.x < 0.9, 'أفقيًا جوه الخريطة');
    assert.ok(m.y > 0.1 && m.y < 0.95, 'رأسيًا جوه الخريطة');
  });
  const keys = new Set(marks.map((m) => `${Math.round(m.x * 20)}:${Math.round(m.y * 20)}`));
  assert.equal(keys.size, marks.length, 'مفيش تراكب');
  assert.ok(MAP_SPOTS.length >= 8);
});

test('الاختيارات فيها الصح مرة واحدة و٤ عناصر', () => {
  const qs = buildMapQuestions({ settings: { count: 6 }, items: items(6) });
  qs.forEach((q, i) => {
    const ch = markerChoices(q, qs, i);
    assert.equal(ch.length, 4);
    assert.equal(ch.filter((c) => c === q.answer).length, 1);
    assert.equal(new Set(ch).size, 4);
  });
});

test('النتيجة بتتحسب بالنجوم', () => {
  assert.equal(mapSummary({ score: 50, correct: 6, total: 6, mistakes: 0, mistakesMax: 3 }).stars, 3);
  assert.equal(mapSummary({ score: 30, correct: 4, total: 6, mistakes: 1, mistakesMax: 3 }).stars, 2);
  assert.equal(mapSummary({ score: 10, correct: 2, total: 6, mistakes: 2, mistakesMax: 3 }).stars, 1);
});
