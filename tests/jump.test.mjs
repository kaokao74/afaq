import test from 'node:test';
import assert from 'node:assert/strict';
import { jumpSettings, buildJumpQuestions, buildTrack, stepPlayer, tryJump, gateAt, jumpSummary } from '../lib/games/jump.js';

const items = (n) => Array.from({ length: n }, (_, i) => ({ prompt: `سؤال ${i + 1}`, answer: `إجابة ${i + 1}` }));

test('إعدادات القفز بتتقصّ على حدود معقولة', () => {
  const s = jumpSettings({ settings: { count: 40, lives: 9, levelMin: 30, levelMax: 5 } });
  assert.equal(s.count, 10);
  assert.equal(s.lives, 5);
  assert.deepEqual(s.range, { min: 5, max: 30 });
});

test('كل بوابة ليها سؤال بمستوى من الرينج ونقط = المستوى', () => {
  const qs = buildJumpQuestions({ settings: { count: 6, levelMin: 10, levelMax: 20 }, items: items(6) });
  assert.equal(qs.length, 6);
  assert.ok(qs.every((q) => q.level >= 10 && q.level <= 20 && q.points === q.level));
});

test('المسار فيه منصّة بداية وبوابة لكل سؤال وخط نهاية', () => {
  const t = buildTrack(6);
  assert.equal(t.gates.length, 6);
  assert.equal(t.coins.length, 12);
  assert.ok(t.finishX > t.gates[5].x);
  assert.ok(t.platforms.every((p) => p.w > 0 && p.h > 0));
});

test('اللاعب بيقع على المنصّة وبيرتد للأرض', () => {
  const t = buildTrack(2);
  const start = { x: 0, y: 2.2, vy: 0, dir: 0, grounded: false };
  let p = start;
  for (let i = 0; i < 120; i += 1) p = stepPlayer(p, 1 / 60, t, {});
  assert.ok(p.grounded, 'بيقف على منصّة البداية');
  assert.equal(p.vy, 0);
});

test('القفز بيشتغل من الأرض بس', () => {
  const air = tryJump({ x: 0, y: 3, vy: -1, grounded: false }, {});
  assert.equal(air.vy, -1);
  const ground = tryJump({ x: 0, y: 0.4, vy: 0, grounded: true }, {});
  assert.ok(ground.vy > 0);
});

test('بوابة السؤال بتتفتح عند المسافة الصح والنتيجة بتتحسب', () => {
  const t = buildTrack(3);
  assert.equal(gateAt(t.gates[0].x + 0.2, t.gates).i, 0);
  assert.equal(gateAt(t.gates[0].x + 4, t.gates), null);
  const s = jumpSummary({ score: 40, correct: 4, total: 6, lives: 2 });
  assert.equal(s.percent, 67);
  assert.equal(s.stars, 2);
});
