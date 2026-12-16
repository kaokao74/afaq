import test from 'node:test';
import assert from 'node:assert/strict';
import { lessonKey, contentHash, specHash, stripAr } from '../lib/prebuild.js';

test('اسم الدرس بيتطبع: بادئة الوحدة والدرس بتتشال', () => {
  const a = lessonKey('الدرس الأول: الكسور');
  const b = lessonKey('الكسور');
  assert.equal(a, b);
  assert.equal(lessonKey('الوحدة الأولى - الدرس الثاني: الجمع'), lessonKey('الجمع'));
});

test('المفتاح مش بيتأثر بعلامات الترقيم أو المسافات الزيادة', () => {
  assert.equal(lessonKey('  الكسور  '), lessonKey('الكسور'));
  assert.equal(stripAr('أَحْمَد'), stripAr('احمد'));
});

test('بصمة المحتوى بتتغير لما الصفحات تتغير', () => {
  const p1 = [{ page_number: 1, content: 'أ' }, { page_number: 2, content: 'ب' }];
  const p2 = [{ page_number: 1, content: 'أ' }, { page_number: 2, content: 'ب' }];
  const p3 = [{ page_number: 1, content: 'أ' }, { page_number: 2, content: 'ج' }];
  assert.equal(contentHash(p1), contentHash(p2));
  assert.notEqual(contentHash(p1), contentHash(p3));
});

test('بصمة المواصفات: نفس المواصفات = نفس البصمة، وترتيب المفاتيح مش مهم', () => {
  assert.equal(specHash({ mcq: 5, tf: 2 }), specHash({ tf: 2, mcq: 5 }));
  assert.notEqual(specHash({ mcq: 5 }), specHash({ mcq: 10 }));
  assert.equal(specHash({}), specHash({}));
});
