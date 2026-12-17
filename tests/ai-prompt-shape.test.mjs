import test from 'node:test';
import assert from 'node:assert/strict';
import { asPrompt } from '../lib/ai/index.js';

test('البرومبت النصي بيتحول لـ{system, user} — مش يتبعت فاضي', () => {
  const p = asPrompt('اعمل ثلاث نسخ من النص');
  assert.equal(typeof p, 'object');
  assert.ok(p.system.length > 10, 'system');
  assert.equal(p.user, 'اعمل ثلاث نسخ من النص');
});

test('البرومبت الكائن بيفضل زي ما هو', () => {
  const obj = { system: 'أ', user: 'ب' };
  assert.deepEqual(asPrompt(obj), obj);
});

test('الفاضي مبيضربش', () => {
  const p = asPrompt(undefined);
  assert.equal(typeof p, 'object');
  assert.equal(p.user, '');
  assert.ok(p.system.length > 10);
});
