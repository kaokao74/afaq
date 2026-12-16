import test from 'node:test';
import assert from 'node:assert/strict';
import { usageState, usageLine, usageSummary, canGenerate, KIND_NAME } from '../lib/usage.js';

test('الحالة: فاضل، قرب يخلص، خلص', () => {
  assert.equal(usageState(2, 10).remaining, 8);
  assert.equal(usageState(2, 10).level, 'ok');
  assert.equal(usageState(9, 10).level, 'low');
  assert.equal(usageState(10, 10).level, 'out');
  assert.equal(usageState(15, 10).remaining, 0);
});

test('السطر بيقول الأرقام بالعربي قبل ما يبدأ', () => {
  assert.equal(usageLine('generate', 3, 10), 'توليد: استهلكت ٣ من ١٠ النهاردة، فاضل ٧');
  assert.match(usageLine('generate', 10, 10), /خلص حدك النهاردة/);
  assert.match(usageLine('chat', 0, 8), /رسالة للمساعد: استهلكت ٠ من ٨/);
});

test('مفيش حد محدد: بنقولها صريحة', () => {
  assert.match(usageLine('generate', 0, 0), /مفيش حد محدد/);
});

test('الملخص المضغوط', () => {
  const line = usageSummary({ generate: { used: 2, limit: 10 }, chat: { used: 1, limit: 8 } });
  assert.equal(line, 'توليد ٢/١٠ · رسالة للمساعد ١/٨');
  assert.equal(usageSummary({}), '');
});

test('هل ينفع يولد؟', () => {
  assert.equal(canGenerate({ generate: { used: 0, limit: 3 } }), true);
  assert.equal(canGenerate({ generate: { used: 3, limit: 3 } }), false);
  assert.equal(canGenerate({}), true);
});

test('أسماء الأنواع', () => {
  assert.equal(KIND_NAME.generate, 'توليد');
});
