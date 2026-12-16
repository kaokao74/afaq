import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TERMS, MODELS, MIN_WEEKS, MAX_WEEKS, parseLessons, clampWeeks, distribute,
  stageMinutes, planSummaryLine, planToCsv, modelById,
} from '../lib/plan.js';

test('الدروس: سطر أو فاصلة، بدون تكرار', () => {
  assert.deepEqual(parseLessons('الكسور\nالجمع\n\nالكسور\nالطرح، القسمة'), ['الكسور', 'الجمع', 'الطرح', 'القسمة']);
  assert.deepEqual(parseLessons(''), []);
  assert.deepEqual(parseLessons(null), []);
});

test('عدد الأسابيع بين الحدين', () => {
  assert.equal(clampWeeks(0), TERMS[0].weeks);
  assert.equal(clampWeeks(1), MIN_WEEKS);
  assert.equal(clampWeeks(12), 12);
  assert.equal(clampWeeks(99), MAX_WEEKS);
});

test('التوزيع: كل درس مرة واحدة، والفرق بين أي أسبوعين درس واحد بالكتير', () => {
  const lessons = Array.from({ length: 23 }, (_, i) => `درس ${i + 1}`);
  const rows = distribute(lessons, 15);
  assert.equal(rows.length, 15);
  const flat = rows.flatMap((r) => r.lessons);
  assert.equal(flat.length, 23);
  assert.deepEqual([...flat].sort(), [...lessons].sort());
  const sizes = rows.map((r) => r.lessons.length);
  assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1);
});

test('دروس أقل من الأسابيع: كل درس في أسبوع، والباقي فاضي', () => {
  const rows = distribute(['أ', 'ب', 'ج'], 10);
  assert.equal(rows.length, 10);
  assert.deepEqual(rows.slice(0, 3).map((r) => r.lessons[0]), ['أ', 'ب', 'ج']);
  assert.equal(rows.filter((r) => !r.lessons.length).length, 7);
  assert.equal(distribute([], 6).length, 6);
  assert.equal(distribute([], 6).every((r) => !r.lessons.length), true);
});

test('دقايق المراحل: مجموعها ٤٥ بالظبط في النموذجين', () => {
  for (const m of MODELS) {
    const stages = stageMinutes(m.id, 45);
    assert.equal(stages.length, m.stages.length);
    assert.equal(stages.reduce((a, s) => a + s.minutes, 0), 45, m.label);
    assert.ok(stages.every((s) => s.minutes > 0));
    const forty = stageMinutes(m.id, 40);
    assert.equal(forty.reduce((a, s) => a + s.minutes, 0), 40);
  }
  assert.equal(modelById('nope').id, 'fivee');
  assert.equal(stageMinutes('fivee')[0].name, 'تهيئة');
});

test('ملخص الخطة وملف CSV', () => {
  const rows = distribute(['الكسور', 'الجمع', 'الطرح'], 5);
  assert.match(planSummaryLine(rows), /٣ درس على ٥ أسبوع/);
  assert.match(planSummaryLine(rows), /٢ أسبوع فاضي/);
  assert.equal(planSummaryLine([]), 'لسه مفيش دروس');
  const csv = planToCsv([{ week: 1, lessons: ['أ', 'ب'] }, { week: 2, lessons: [] }]);
  assert.equal(csv.split('\n')[0], 'الأسبوع,الدروس');
  assert.match(csv, /1,"أ \/ ب"/);
  assert.match(csv, /2,""/);
  const quoted = planToCsv([{ week: 1, lessons: ['درس "خاص"'] }]);
  assert.match(quoted, /""خاص""/);
});
