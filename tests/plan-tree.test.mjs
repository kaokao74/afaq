import test from 'node:test';
import assert from 'node:assert/strict';
import { parseChapters, treeSummary, lessonKeyOf } from '../lib/plan.js';

test('شجرة الخطة بتجمع الدروس تحت الفصل', () => {
  const ch = parseChapters('الفصل الأول: الكسور المتكافئة، جمع الكسور\nطرح الكسور\nالفصل الثاني: الهندسة\nالمحيط');
  assert.equal(ch.length, 2);
  assert.equal(ch[0].title, 'الفصل الأول');
  assert.deepEqual(ch[0].lessons, ['الكسور المتكافئة', 'جمع الكسور', 'طرح الكسور']);
  assert.deepEqual(ch[1].lessons, ['الهندسة', 'المحيط']);
});

test('من غير فصول: كله تحت فصل واحد', () => {
  const ch = parseChapters('درس أ\nدرس ب\nدرس أ');
  assert.equal(ch.length, 1);
  assert.equal(ch[0].title, 'دروس الترم');
  assert.equal(ch[0].lessons.length, 2, 'مفيش تكرار');
});

test('الاعتماد بيتحسب صح ومابيخلطش بين فصلين', () => {
  const ch = [{ title: 'ف١', lessons: ['أ', 'ب'] }, { title: 'ف٢', lessons: ['أ'] }];
  const s = treeSummary(ch, { [lessonKeyOf('ف١', 'أ')]: true });
  assert.equal(s.total, 3);
  assert.equal(s.approved, 1);
  assert.equal(s.complete, false);
});

test('كل الدروس معتمدة = الشجرة مكتملة', () => {
  const ch = [{ title: 'ف١', lessons: ['أ'] }];
  const s = treeSummary(ch, { [lessonKeyOf('ف١', 'أ')]: true });
  assert.equal(s.complete, true);
});

test('خطة فاضية مابتكسرش', () => {
  const s = treeSummary(parseChapters(''), {});
  assert.equal(s.total, 0);
  assert.equal(s.complete, false);
});
