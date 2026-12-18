import test from 'node:test';
import assert from 'node:assert/strict';
import {
  raceSettings, buildRaceQuestions, raceChoices, questionStops, positionOf,
  placeBonus, raceSummary, advance, RACE_SPEED, RIVAL_PACE,
} from '../lib/games/race.js';

const items = (n) => Array.from({ length: n }, (_, i) => ({ prompt: `سؤال ${i + 1}`, answer: `إجابة ${i + 1}` }));

test('إعدادات السباق بتتقصّ على حدود معقولة', () => {
  const s = raceSettings({ settings: { laps: 99, count: 99, rivals: 99, levelMin: 30, levelMax: 5 } });
  assert.equal(s.laps, 5);
  assert.equal(s.count, 12);
  assert.equal(s.rivals, 4);
  assert.deepEqual(s.range, { min: 5, max: 30 }, 'الرينج المقلوب بيتظبط');
  const d = raceSettings({});
  assert.equal(d.laps, 3);
  assert.equal(d.rivals, 3);
});

test('كل سؤال بياخد مستواه من رينج المعلم ونقطته من مستواه', () => {
  const qs = buildRaceQuestions({ settings: { count: 6, levelMin: 10, levelMax: 20 }, items: items(6) });
  assert.equal(qs.length, 6);
  assert.ok(qs.every((q) => q.level >= 10 && q.level <= 20));
  assert.ok(qs.every((q) => q.points === q.level), 'النقط = المستوى');
  assert.equal(Math.min(...qs.map((q) => q.level)), 10);
  assert.equal(Math.max(...qs.map((q) => q.level)), 20);
});

test('الأسئلة الفاضية بتتشال والعدد بيتحدد', () => {
  const raw = [...items(4), { prompt: '', answer: 'x' }, { prompt: 'بلا إجابة', answer: '' }];
  const qs = buildRaceQuestions({ settings: { count: 10 }, items: raw });
  assert.equal(qs.length, 4);
});

test('كل سؤال له ٤ اختيارات وفيها الإجابة الصح مرة واحدة', () => {
  const qs = buildRaceQuestions({ settings: { count: 8 }, items: items(8) });
  qs.forEach((q, i) => {
    const ch = raceChoices(q, qs, i + 1);
    assert.equal(ch.length, 4);
    assert.equal(ch.filter((c) => c === q.answer).length, 1);
    assert.equal(new Set(ch).size, 4, 'مفيش اختيار مكرر');
  });
});

test('علامات الأسئلة على المسار بتزيد وبتبدأ جوه أول لفة', () => {
  const stops = questionStops(3, 8);
  assert.equal(stops.length, 8);
  assert.ok(stops[0] > 0 && stops[0] < 1);
  assert.ok(stops.every((v, i) => i === 0 || v > stops[i - 1]));
  assert.ok(stops[stops.length - 1] < 3, 'آخر سؤال قبل نهاية السباق');
});

test('المركز بيتحسب من التقدّم الكلي', () => {
  assert.equal(positionOf(1.2, [{ progress: 1.1 }, { progress: 0.9 }]), 1);
  assert.equal(positionOf(1.2, [{ progress: 1.4 }, { progress: 0.9 }]), 2);
  assert.equal(positionOf(0.5, [{ progress: 0.9 }, { progress: 0.8 }, { progress: 0.7 }]), 4);
});

test('مكافأة المركز والنجوم', () => {
  assert.equal(placeBonus(1), 50);
  assert.equal(placeBonus(2), 30);
  assert.equal(placeBonus(3), 15);
  assert.equal(placeBonus(4), 0);

  const s1 = raceSummary({ score: 100, correct: 6, total: 6, position: 1, laps: 3 });
  assert.equal(s1.score, 150);
  assert.equal(s1.percent, 100);
  assert.equal(s1.stars, 3);

  const s2 = raceSummary({ score: 40, correct: 1, total: 6, position: 4, laps: 3 });
  assert.equal(s2.score, 40);
  assert.equal(s2.stars, 0);
});

test('التقدّم بيتحسب من السرعة والزمن وطول المسار', () => {
  assert.ok(Math.abs(advance(0, RACE_SPEED.base, 1, 56) - 0.1) < 1e-9);
  assert.ok(advance(0, RACE_SPEED.boost, 1, 56) > advance(0, RACE_SPEED.base, 1, 56));
  assert.equal(advance(0.5, RACE_SPEED.base, 1, 0), 0.5, 'مسار بطول صفر ميكسرش');
});

test('المنافسين أسرع من الأساسي وأبطأ من النيترو', () => {
  assert.ok(RIVAL_PACE.every((p) => p * RACE_SPEED.base < RACE_SPEED.boost), 'النيترو بيسبق الكل');
  assert.ok(RIVAL_PACE.some((p) => p * RACE_SPEED.base > RACE_SPEED.base), 'فيه منافس أسرع من غير نيترو');
});
