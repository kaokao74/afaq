import test from 'node:test';
import assert from 'node:assert/strict';
import { coverageFor, coverageLine, missingList, kindTotalsLine, MAP_KINDS, mapKindName } from '../lib/coverage.js';

const lessons = [
  { lesson_key: 'fractions', title: 'الكسور', ord: 2 },
  { lesson_key: 'adding', title: 'الجمع', ord: 1 },
  { lesson_key: 'shapes', title: 'الأشكال', ord: 3 },
];
const items = [
  { lesson_key: 'fractions', kind: 'lesson', status: 'ready' },
  { lesson_key: 'fractions', kind: 'exam', status: 'ready' },
  { lesson_key: 'adding', kind: 'lesson', status: 'ready' },
  { lesson_key: 'adding', kind: 'deck', status: 'ready' },
  { lesson_key: 'adding', kind: 'prep', status: 'ready' },
  { lesson_key: 'adding', kind: 'exam', status: 'ready' },
  { lesson_key: 'adding', kind: 'game', status: 'ready' },
  { lesson_key: 'adding', kind: 'worksheet', status: 'ready' },
  { lesson_key: 'shapes', kind: 'lesson', status: 'pending' },
];

test('المصفوفة: جاهز ولا لأ، والناقص لكل درس', () => {
  const cov = coverageFor(lessons, items);
  assert.equal(cov.lessons, 3);
  assert.equal(cov.total, 3 * MAP_KINDS.length);
  const adding = cov.rows.find((r) => r.lessonKey === 'adding');
  assert.equal(adding.done, MAP_KINDS.length);
  assert.deepEqual(adding.missing, []);
  const fractions = cov.rows.find((r) => r.lessonKey === 'fractions');
  assert.equal(fractions.cells.lesson, true);
  assert.equal(fractions.cells.exam, true);
  assert.equal(fractions.cells.deck, false);
  assert.deepEqual(fractions.missing, ['deck', 'prep', 'game', 'worksheet']);
  const shapes = cov.rows.find((r) => r.lessonKey === 'shapes');
  assert.equal(shapes.done, 0, 'المخزون اللي لسه بيتعمل مش جاهز');
  assert.equal(cov.complete, 1);
  assert.equal(cov.missingLessons, 2);
  assert.equal(cov.ready, MAP_KINDS.length + 2);
  assert.equal(cov.totals.lesson, 2);
});

test('الترتيب بالـord مش بترتيب الإدخال', () => {
  const cov = coverageFor(lessons, items);
  assert.deepEqual(cov.rows.map((r) => r.lessonKey), ['adding', 'fractions', 'shapes']);
});

test('الملخص والقوايم', () => {
  const cov = coverageFor(lessons, items);
  assert.match(coverageLine(cov), /١ من ٣ درس مكتمل/);
  assert.match(coverageLine(cov), /٨ من ١٨ مخرج جاهز/);
  assert.equal(coverageLine(null), 'مفيش دروس متجهزة للمنهج ده');
  const missing = missingList(cov);
  assert.match(missing, /الكسور: عرض، تحضير، لعبة، ورقة/);
  assert.match(missing, /الأشكال: خطة/);
  assert.equal(missing.split('\n').length, 2, 'الجمع مكتمل فمش بيظهر');
  assert.match(kindTotalsLine(cov), /خطة ٢/);
  assert.equal(mapKindName('worksheet'), 'ورقة');
  assert.equal(mapKindName('nope'), 'nope');
});

test('منهج فاضي: مفيش انهيار', () => {
  const cov = coverageFor([], []);
  assert.equal(cov.lessons, 0);
  assert.equal(cov.ready, 0);
  assert.equal(missingList(cov), '');
});
