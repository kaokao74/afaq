import test from 'node:test';
import assert from 'node:assert/strict';
import { hashBuffer, canReuse, isOwnPath, chunk } from '../lib/dedupe.js';

test('بصمة الملف: نفس البايتات = نفس البصمة', () => {
  const a = hashBuffer(Buffer.from('same book'));
  const b = hashBuffer(Buffer.from('same book'));
  const c = hashBuffer(Buffer.from('other book'));
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.equal(a.length, 64);
});

test('بصمة معروفة (sha256)', () => {
  assert.equal(hashBuffer(Buffer.from('abc')),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

test('نستخدم الصف الموجود بس لو مفهرس وفيه صفحات ومش صفنا', () => {
  const ready = { id: 'x', status: 'indexed', file_path: 'u/1.pdf', page_count: 10 };
  assert.equal(canReuse(ready, 'me'), true);
  assert.equal(canReuse(ready, 'x'), false, 'نفس الصف ميتخدمش');
  assert.equal(canReuse({ ...ready, status: 'indexing' }, 'me'), false);
  assert.equal(canReuse({ ...ready, page_count: 0 }, 'me'), false);
  assert.equal(canReuse({ ...ready, file_path: null }, 'me'), false);
  assert.equal(canReuse(null, 'me'), false);
});

test('الملف بتاعنا بس اللي بنمسحه من التخزين', () => {
  assert.equal(isOwnPath('me/1.pdf', 'me'), true);
  assert.equal(isOwnPath('other/1.pdf', 'me'), false);
  assert.equal(isOwnPath('', 'me'), false);
  assert.equal(isOwnPath('me/1.pdf', null), false);
});

test('تقسيم الصفحات دفعات', () => {
  assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.equal(chunk([], 100).length, 0);
  assert.equal(chunk(Array.from({ length: 250 }, (_, i) => i), 100).length, 3);
});
