import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCube, cubeScore, scoreLine, yawFor, nextIndex, faceTone, SIDE_FACES, MAX_OPTIONS } from '../lib/cube3d.js';

test('التحليل: أول اختيار هو الصح، والزيادة بتتشال', () => {
  const qs = parseCube('ما هو ٢+٢؟ | ٤ | ٣ | ٥ | ٦ | ٧\n\nسطر ناقص\nمكعب كم وش؟ | ستة | خمسة');
  assert.equal(qs.length, 2);
  assert.equal(qs[0].prompt, 'ما هو ٢+٢؟');
  assert.equal(qs[0].options.length, MAX_OPTIONS);
  assert.deepEqual(qs[0].options.map((o) => o.correct), [true, false, false, false]);
  assert.equal(qs[1].options.length, 2);
  assert.equal(parseCube('').length, 0);
  assert.equal(parseCube(null).length, 0);
});

test('النقاط: بتتحسب على الاختيار الصح بس', () => {
  const qs = parseCube('س١ | صح | غلط\nس٢ | صح | غلط');
  assert.deepEqual(cubeScore(qs, [0, 1]), { right: 1, total: 2 });
  assert.deepEqual(cubeScore(qs, [0, 0]), { right: 2, total: 2 });
  assert.deepEqual(cubeScore(qs, []), { right: 0, total: 2 });
  assert.deepEqual(cubeScore([], []), { right: 0, total: 0 });
  assert.match(scoreLine({ right: 1, total: 2 }), /١ من ٢ · ٥٠%/);
  assert.equal(scoreLine({ right: 0, total: 0 }), 'مفيش أسئلة لسه');
});

test('الهندسة: زاوية كل وش، والدوران بيلف ويرجع', () => {
  assert.equal(SIDE_FACES.length, 4);
  assert.equal(yawFor(0), 0);
  assert.equal(yawFor(1), -90);
  assert.equal(yawFor(2), 180);
  assert.equal(yawFor(3), 90);
  assert.equal(yawFor(7), 90, 'أي رقم أكبر بيلف على الأوش الأربعة');
  assert.equal(nextIndex(0, 3), 1);
  assert.equal(nextIndex(2, 3), 0);
  assert.equal(nextIndex(0, 0), 0);
  assert.equal(faceTone(0), 'rose');
  assert.equal(faceTone(4), 'rose');
});
