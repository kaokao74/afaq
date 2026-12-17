import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSchool, schoolError, academicYear, yearOptions, schoolHeader, headerText, worksLine, MAX_SCHOOL } from '../lib/school.js';

test('تنظيف اسم المدرسة والتحقق منه', () => {
  assert.equal(normalizeSchool('  مدرسة   النور   الابتدائية '), 'مدرسة النور الابتدائية');
  assert.equal(normalizeSchool('مدرسة ' + 'x'.repeat(300)).length, MAX_SCHOOL);
  assert.match(schoolError(''), /اكتب اسم المدرسة/);
  assert.match(schoolError('   '), /اكتب اسم المدرسة/);
  assert.match(schoolError('أب'), /قصير/);
  assert.equal(schoolError('مدرسة النور الابتدائية'), null);
});

test('السنة الدراسية بتبدأ في أغسطس', () => {
  assert.equal(academicYear(new Date('2026-09-01T00:00:00')), '2026/2027');
  assert.equal(academicYear(new Date('2026-03-01T00:00:00')), '2025/2026');
  assert.equal(academicYear(new Date('2026-08-01T00:00:00')), '2026/2027');
  assert.equal(academicYear(new Date('2026-07-31T00:00:00')), '2025/2026');
  const opts = yearOptions(new Date('2026-09-01T00:00:00'));
  assert.deepEqual(opts, ['2025/2026', '2026/2027', '2027/2028']);
});

test('ترويسة المدرسة: نص مرتب للنسخ', () => {
  const h = schoolHeader({ school: ' مدرسة النور ', teacher: 'كريم عادل', year: '2026/2027', term: 'الترم الأول' });
  assert.equal(h.school, 'مدرسة النور');
  const text = headerText(h);
  assert.match(text, /المدرسة: مدرسة النور/);
  assert.match(text, /المعلم: كريم عادل/);
  // السنة بتتطبع عربي-هندي زي باقي التطبيق (كانت لاتيني لحد v108)
  assert.match(text, /السنة الدراسية: ٢٠٢٦\/٢٠٢٧ — الترم الأول/);
  assert.equal(headerText({}), '');
  assert.equal(headerText({ school: 'مدرسة النور' }), 'المدرسة: مدرسة النور');
});

test('سطر الأعمال', () => {
  assert.equal(worksLine({ total: 0 }), 'لسه مفيش أعمال محفوظة');
  assert.match(worksLine({ total: 12, approved: 0 }), /١٢ عمل محفوظ · مفيش حاجة معتمدة لسه/);
  assert.match(worksLine({ total: 12, approved: 5 }), /١٢ عمل محفوظ · ٥ معتمد/);
});
