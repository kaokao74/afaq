import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseNames, shuffle, pickStudent, splitGroups, clampGroups,
  formatClock, decTimer, minutesLabel, studentsLine,
} from '../lib/classroom.js';

test('الأسماء: سطر أو فاصلة، ونشيل التكرار والمسافات الزايدة', () => {
  assert.deepEqual(parseNames('أحمد\nمنى\n  أحمد  \n\nسيد، ليلى'), ['أحمد', 'منى', 'سيد', 'ليلى']);
  assert.deepEqual(parseNames(''), []);
  assert.deepEqual(parseNames(null), []);
  assert.deepEqual(parseNames('أحمد على\nأحمد  على'), ['أحمد على']);
});

test('الخلط: مش بيعدّل الأصل وبيحافظ على نفس العناصر', () => {
  const src = ['a', 'b', 'c', 'd'];
  let i = 0;
  const fake = () => [0.9, 0.1, 0.5, 0.3][(i++) % 4];
  const out = shuffle(src, fake);
  assert.deepEqual(src, ['a', 'b', 'c', 'd']);
  assert.deepEqual(out.slice().sort(), ['a', 'b', 'c', 'd']);
});

test('اختيار الطالب: جولة كاملة من غير تكرار', () => {
  const names = ['أحمد', 'منى', 'سيد'];
  let picked = [];
  const seen = [];
  for (let i = 0; i < 3; i++) {
    const r = pickStudent(names, picked, () => 0);
    picked = r.picked;
    seen.push(r.name);
    assert.equal(r.roundDone, i === 2);
  }
  assert.deepEqual(seen.slice().sort(), ['أحمد', 'سيد', 'منى']);
  const after = pickStudent(names, picked, () => 0);
  assert.equal(after.roundDone, true);
  assert.equal(after.name, '');
  assert.deepEqual(after.picked, []);
});

test('اختيار الطالب: قائمة فاضية مش بتنهار', () => {
  const r = pickStudent([], [], () => 0);
  assert.equal(r.name, '');
  assert.equal(r.left, 0);
  assert.equal(r.roundDone, false);
});

test('تقسيم المجموعات: الكل موجود والفرق طالب واحد بالكتير', () => {
  const names = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
  const g = splitGroups(names, 3, () => 0.4);
  assert.equal(g.length, 3);
  const flat = g.flat();
  assert.deepEqual(flat.slice().sort(), names.slice().sort());
  const sizes = g.map((x) => x.length);
  assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1);
  assert.deepEqual(splitGroups([], 3), []);
  assert.equal(splitGroups(['a'], 4).length, 1);
  assert.equal(splitGroups(names, 50).length, 7);
});

test('عدد المجموعات: أقل حاجة ٢، وأكتر حاجة ٨', () => {
  assert.equal(clampGroups(1, 20), 2);
  assert.equal(clampGroups(0, 20), 2);
  assert.equal(clampGroups(4, 20), 4);
  assert.equal(clampGroups(30, 20), 8);
  assert.equal(clampGroups(5, 3), 3);
  assert.equal(clampGroups(5, 1), 1);
});

test('المؤقّت: العرض والنقص', () => {
  assert.equal(formatClock(0), '0:00');
  assert.equal(formatClock(59), '0:59');
  assert.equal(formatClock(60), '1:00');
  assert.equal(formatClock(605), '10:05');
  assert.equal(formatClock(-5), '0:00');
  assert.deepEqual(decTimer(10), { left: 9, finished: false });
  assert.deepEqual(decTimer(1), { left: 0, finished: true });
  assert.deepEqual(decTimer(0), { left: 0, finished: true });
});

test('كلام عربي سليم للأزمنة والعدد', () => {
  assert.equal(minutesLabel(60), 'دقيقة');
  assert.equal(minutesLabel(120), 'دقيقتين');
  assert.equal(minutesLabel(300), '٥ دقايق');
  assert.equal(minutesLabel(900), '١٥ دقيقة');
  assert.equal(studentsLine(0), 'مفيش أسماء محفوظة');
  assert.equal(studentsLine(2), 'طالبين');
  assert.equal(studentsLine(25), '٢٥ طالب');
});
