import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeStory, SCENES } from '../lib/story-depth.js';

const scene = (over = {}) => ({
  text: 'أحمد فتح الحنفية ولقى المية بتنزل.',
  scene: 'river',
  teacherLine: 'بصوا معايا، المية دي جاية منين يا ولاد؟ من النيل اللي جنب بيتنا.',
  ask: 'المية اللي في الحنفية جاية منين؟',
  answer: 'من نهر النيل.',
  word: 'الحنفية',
  wordMeaning: 'الصنبور اللي بينزل منه المية.',
  ...over,
});

test('الحكاية بتتقرا بمشاهدها وأسئلتها', () => {
  const s = normalizeStory({ title: 'المية في بيتنا', moral: 'نحافظ على المية', scenes: [scene(), scene(), scene()] });
  assert.equal(s.total, 3);
  assert.equal(s.withAsk, 3);
  assert.equal(s.words, 3);
  assert.equal(s.complete, true);
  assert.equal(s.scenes[0].index, 1);
});

test('مشهد من غير سؤال = الحكاية مش مكتملة', () => {
  const s = normalizeStory({ scenes: [scene(), scene({ ask: '', answer: '' })] });
  assert.equal(s.withAsk, 1);
  assert.equal(s.complete, false);
});

test('سؤال إجابته نعم أو لا مش بيتحسب تقييم', () => {
  const s = normalizeStory({ scenes: [scene({ ask: 'هل المية مهمة؟', answer: 'أيوه' })] });
  assert.equal(s.withAsk, 0);
  assert.equal(s.complete, false);
});

test('مشهد غلط بيتحول لمشهد افتراضي، ومفيش مشهد فاضي', () => {
  const s = normalizeStory({ scenes: [scene({ scene: 'castle' }), scene({ text: '   ' })] });
  assert.equal(s.total, 1);
  assert.ok(SCENES.includes(s.scenes[0].scene));
  assert.equal(s.scenes[0].scene, 'sun');
});

test('حكاية فاضية مابتكسرش', () => {
  const s = normalizeStory({});
  assert.equal(s.total, 0);
  assert.equal(s.complete, false);
});
