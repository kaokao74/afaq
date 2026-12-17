// ===========================================================
// ميزانية الوقت ورسالة الفشل الموحّدة لكل نداءات الموديل
//   نداء واحد: ٣٨ ثانية كحد أقصى
//   السلسلة كلها (محاولات وبدائل): ٥٠ ثانية — Vercel Hobby بيقفل الدالة عند ٦٠
// بعد كده بنقطع ونقول للمعلم إن الخدمة مشغولة — مش إن الموقع واقع.
// ===========================================================

export const CALL_TIMEOUT_MS = 38000;
export const CHAIN_BUDGET_MS = 50000;

export function createBudget(startedAt = Date.now(), budgetMs = CHAIN_BUDGET_MS) {
  const start = Number(startedAt) || Date.now();
  return {
    startedAt: start,
    budgetMs,
    elapsed: () => Date.now() - start,
    left: () => Math.max(0, budgetMs - (Date.now() - start)),
    expired: () => Date.now() - start >= budgetMs,
  };
}

export function isTimeoutError(err) {
  const name = String(err?.name || '');
  const code = String(err?.code || '');
  const msg = String(err?.message || '');
  return name === 'AbortError' || name === 'TimeoutError' || code === 'ETIMEDOUT' || /aborted|timeout|timed out/i.test(msg);
}

export function isBusyError(err) {
  const status = Number(err?.status || err?.statusCode || 0);
  if (status === 429 || status === 503 || status === 502 || status === 504) return true;
  const code = String(err?.code || '');
  if (code === 'ai_unavailable' || code === 'chain_timeout' || code === 'provider_busy') return true;
  return isTimeoutError(err);
}

export const BUSY_MESSAGE =
  'خدمة الموديل مشغولة دلوقتي، فماحصلش توليد. حصتك ما اتخصمتش. جرّب تاني بعد دقيقة. ده مش عيب في أفق.';

export const TIMEOUT_MESSAGE =
  'التوليد عدّى الوقت المسموح فقفلناه. حصتك ما اتخصمتش. جرّب تاني — ولو الدرس طويل، جرّبه على جزء صغير. ده مش عيب في أفق.';

export function busyBody({ timedOut = false, refunded = true } = {}) {
  return {
    error: timedOut ? TIMEOUT_MESSAGE : BUSY_MESSAGE,
    reason: timedOut ? 'provider_timeout' : 'provider_busy',
    refunded,
    retry_after: 60,
    notAppFault: true,
  };
}

export function failureBody(err) {
  return busyBody({ timedOut: isTimeoutError(err), refunded: true });
}
