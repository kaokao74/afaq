import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeGame, DEFAULT_POINTS, DEFAULT_TIME } from '../lib/game-depth.js';

const q = (over = {}) => ({
  q: 'إيه أطول نهر في العالم؟',
  options: ['النيل', 'الأمازون', 'الفرات', 'دجلة'],
  answer: 0,
  why: 'لأن النيل أطول نهر، وده مذكور في صفحة ١٢.',
  points: 10,
  time: 20,
  page: 12,
  ...over,
});

test('اللعبة بتتقرا بأسئلتها ونقطها', () => {
  const g = normalizeGame({
    title: 'لعبة الأنهار',
    howToPlay: ['قسّم الفصل مجموعتين', 'اسأل سؤال لكل مجموعة', 'احسب النقط في الآخر'],
    teams: 2,
    minutes: 15,
    materials: ['سبورة'],
    questions: [q(), q({ points: 20, time: 30 })],
  });
  assert.equal(g.count, 2);
  assert.equal(g.totalPoints, 30);
  assert.equal(g.withWhy, 2);
  assert.equal(g.teams, 2);
  assert.equal(g.minutes, 15);
  assert.equal(g.complete, true);
  assert.equal(g.answerOf(g.questions[0]), 'النيل');
});

test('سؤال من غير «ليه» = اللعبة مش مكتملة', () => {
  const g = normalizeGame({ questions: [q(), q({ why: '' })] });
  assert.equal(g.withWhy, 1);
  assert.equal(g.complete, false);
});

test('الوقت بيتحسب من الأسئلة: إجابة + شرح + تحضير', () => {
  const g = normalizeGame({ questions: [q({ time: 20 }), q({ time: 30 }), q({ time: 20 })] });
  assert.equal(g.minutes, 8, '٧٠ ثانية إجابة + ٩٠ ثانية شرح = ٣ دقايق، + ٥ تحضير');
  assert.ok(g.minutes >= 5 && g.minutes <= 45);
});

test('الوقت اللي الموديل رجّعه بيتحترم لو موجود', () => {
  const g = normalizeGame({ minutes: 15, questions: [q()] });
  assert.equal(g.minutes, 15);
});

test('نقط ووقت افتراضيين لما الموديل ميرجّعهمش', () => {
  const g = normalizeGame({ questions: [q({ points: 0, time: 0 })] });
  assert.equal(g.questions[0].points, DEFAULT_POINTS);
  assert.equal(g.questions[0].time, DEFAULT_TIME);
});

test('لعبة المطابقة بتتحسب بالنقط الافتراضية', () => {
  const g = normalizeGame({ type: 'match', pairs: [{ left: 'النيل', right: 'نهر' }, { left: 'البحر', right: 'مالح' }] });
  assert.equal(g.isMatch, true);
  assert.equal(g.count, 2);
  assert.equal(g.totalPoints, 2 * DEFAULT_POINTS);
  assert.ok(g.minutes >= 5);
});

test('لعبة فاضية مابتكسرش', () => {
  const g = normalizeGame({});
  assert.equal(g.count, 0);
  assert.equal(g.complete, false);
});
