import test from 'node:test';
import assert from 'node:assert/strict';
import { createBudget, isTimeoutError, isBusyError, busyBody, failureBody, BUSY_MESSAGE, TIMEOUT_MESSAGE, CALL_TIMEOUT_MS, CHAIN_BUDGET_MS } from '../lib/ai/budget.js';

test('الميزانية بتخلص بعد الوقت المحدد', () => {
  const b = createBudget(Date.now() - 90000);
  assert.equal(b.expired(), true);
  assert.equal(b.left(), 0);
  const ok = createBudget(Date.now() - 1000);
  assert.equal(ok.expired(), false);
  assert.ok(ok.left() > 0);
  assert.ok(CALL_TIMEOUT_MS <= 45000 && CALL_TIMEOUT_MS >= 30000);
  assert.ok(CHAIN_BUDGET_MS <= 55000 && CHAIN_BUDGET_MS > CALL_TIMEOUT_MS);
});

test('بيفرّق بين timeout و busy', () => {
  assert.equal(isTimeoutError({ name: 'AbortError' }), true);
  assert.equal(isTimeoutError({ name: 'TimeoutError' }), true);
  assert.equal(isTimeoutError({ message: 'The operation was aborted' }), true);
  assert.equal(isTimeoutError({ message: 'bad input' }), false);
  assert.equal(isBusyError({ status: 503 }), true);
  assert.equal(isBusyError({ status: 429 }), true);
  assert.equal(isBusyError({ code: 'ai_unavailable' }), true);
  assert.equal(isBusyError({ status: 400 }), false);
});

test('رسالة واحدة واضحة', () => {
  const b = busyBody({});
  assert.equal(b.error, BUSY_MESSAGE);
  assert.ok(b.error.includes('حصتك ما اتخصمتش'));
  assert.ok(b.error.includes('مش عيب في أفق'));
  assert.equal(b.refunded, true);
  assert.equal(b.notAppFault, true);
  const t = busyBody({ timedOut: true });
  assert.equal(t.error, TIMEOUT_MESSAGE);
  assert.equal(t.reason, 'provider_timeout');
});

test('failureBody بيختار الرسالة الصح من الخطأ', () => {
  assert.equal(failureBody({ name: 'AbortError' }).reason, 'provider_timeout');
  assert.equal(failureBody({ status: 503 }).reason, 'provider_busy');
  assert.equal(failureBody(new Error('x')).refunded, true);
});
