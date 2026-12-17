import test from 'node:test';
import assert from 'node:assert/strict';
import { storyReadiness } from '../lib/story-depth.js';

const scene = (over = {}) => ({
  text: 'مشهد من الحكاية',
  teacherLine: 'جملة كاملة يقولها المعلم للفصل قبل ما يقرا المشهد ده',
  ask: 'إيه اللي حصل في المشهد؟',
  answer: 'حصل كذا',
  word: 'ماء',
  wordMeaning: 'سائل نشربه',
  ...over,
});

test('حكاية كاملة بتعدي', () => {
  const r = storyReadiness({ title: 'حكاية', moral: 'الاهتمام', scenes: [
    scene({ word: 'ماء' }), scene({ word: 'هواء' }), scene({ word: 'شمس' }), scene({ word: 'نبات' }), scene({ word: 'أرض' }),
  ] });
  assert.equal(r.ready, true, r.gaps.join(' | '));
  assert.equal(r.summary.scenes, 5);
});

test('مشهد ناقص بيتقال رقمه والناقص فيه', () => {
  const r = storyReadiness({ title: 'ح', moral: 'م', scenes: [
    scene(), scene({ word: 'هواء' }), { text: 'مشهد فاضي' }, scene({ word: 'شمس' }), scene({ word: 'نبات' }),
  ] });
  assert.equal(r.ready, false);
  const third = r.gaps.find((g) => g.startsWith('مشهد 3'));
  assert.ok(third, 'مشهد ٣ لازم يتقال');
  assert.match(third, /كلام المعلم/);
  assert.match(third, /سؤال/);
  assert.match(third, /كلمة جديدة/);
});

test('كلمة جديدة مكررة وكلام معلم قصير', () => {
  const r = storyReadiness({ title: 'ح', moral: 'م', scenes: [
    scene({ word: 'ماء', teacherLine: 'قصير' }), scene({ word: 'ماء' }), scene({ word: 'شمس' }), scene({ word: 'نبات' }), scene({ word: 'أرض' }),
  ] });
  assert.ok(r.gaps.some((g) => g.includes('متكررة')));
  assert.ok(r.gaps.some((g) => g.includes('كلام المعلم')));
});

test('حكاية قصيرة أو بلا عنوان أو درس مستفاد', () => {
  const r = storyReadiness({ scenes: [scene(), scene({ word: 'هواء' })] });
  assert.ok(r.gaps.some((g) => g.includes('أقل من ٥')));
  assert.ok(r.gaps.some((g) => g.includes('عنوان')));
  assert.ok(r.gaps.some((g) => g.includes('درس مستفاد')));
});

test('حكاية فاضية ماتكسرش', () => {
  const r = storyReadiness({});
  assert.equal(r.ready, false);
  assert.equal(r.summary.scenes, 0);
});
