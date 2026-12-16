import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSchool, collapseRepeats, schoolHeader, headerText } from '../lib/school.js';

test('الاسم الملزوق ٣ مرات بيرجع مرة واحدة', () => {
  const one = 'مدرسة الأمل الابتدائية';
  assert.equal(collapseRepeats(one + one + one), one);
  assert.equal(normalizeSchool(one + one + one), one);
  assert.equal(normalizeSchool(one + one), one);
});

test('الاسم العادي مايتغيرش', () => {
  assert.equal(normalizeSchool('مدرسة النور الابتدائية'), 'مدرسة النور الابتدائية');
  assert.equal(normalizeSchool('  مدرسة   النور  '), 'مدرسة النور');
});

test('الحفظ idempotent: نفس القيمة لو اتحفظت مرتين', () => {
  const once = normalizeSchool('مدرسة الأمل الابتدائية');
  const twice = normalizeSchool(once);
  assert.equal(twice, once);
});

test('الترويسة بتعرض الاسم مرة واحدة بس', () => {
  const one = 'مدرسة الأمل الابتدائية';
  const h = schoolHeader({ school: one + one + one, teacher: 'user test', year: '2026/2027', term: 'الترم الأول' });
  assert.equal(h.school, one);
  const text = headerText(h);
  assert.equal(text.split(one).length - 1, 1, 'الاسم مرة واحدة في الترويسة');
});
