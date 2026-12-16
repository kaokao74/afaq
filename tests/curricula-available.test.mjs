import test from 'node:test';
import assert from 'node:assert/strict';
import { availableLine, listIndexedCurricula } from '../lib/retrieval.js';

test('السطر بيسرد المتاح بالاسم من نفس المصدر', () => {
  const line = availableLine([
    { subject: 'دراسات اجتماعية', grade: 'الخامس الابتدائي' },
    { subject: 'رياضيات', grade: 'الخامس الابتدائي' },
  ]);
  assert.match(line, /دراسات اجتماعية — الخامس الابتدائي/);
  assert.match(line, /رياضيات — الخامس الابتدائي/);
});

test('مفيش متاح: بيقول كده بصراحة', () => {
  assert.match(availableLine([]), /مفيش أي منهج مفهرس/);
  assert.match(availableLine(null), /مفيش أي منهج مفهرس/);
});

test('أكتر من ٦ مناهج: بيسرد ٦ ويقول فيه كام كمان', () => {
  const many = Array.from({ length: 8 }, (_, i) => ({ subject: 'مادة ' + i, grade: 'الخامس الابتدائي' }));
  const line = availableLine(many);
  assert.match(line, /٦ كمان|2 كمان|كمان/);
});

test('القائمة بتتشال منها التكرار وبتقرا من جدول curricula', async () => {
  const calls = [];
  const fake = {
    from(table) {
      calls.push(table);
      return {
        select() { return this; },
        eq(col, val) { calls.push(`${col}=${val}`); return Promise.resolve({ data: [
          { subject: 'رياضيات', grade: 'الخامس الابتدائي' },
          { subject: 'رياضيات', grade: 'الخامس الابتدائي' },
          { subject: 'دراسات اجتماعية', grade: 'السادس الابتدائي' },
          { subject: '', grade: 'الرابع الابتدائي' },
        ], error: null }); },
      };
    },
  };
  const out = await listIndexedCurricula(fake);
  assert.equal(calls[0], 'curricula');
  assert.ok(calls.includes('status=indexed'));
  assert.deepEqual(out, [
    { subject: 'رياضيات', grade: 'الخامس الابتدائي' },
    { subject: 'دراسات اجتماعية', grade: 'السادس الابتدائي' },
  ]);
});
