// ===========================================================
// حالة صوت TTS — بنسجّل لو الحصة اليومية خلصت عشان ننبّه قبل أي تصدير
// (في الذاكرة: بيشتغل على سيرفر واحد زي npm run dev أو instance واحد على Vercel)
// ===========================================================

let state = { exhausted: false, at: null, message: '', retryAt: null };

export function markQuotaExceeded(message) {
  const now = new Date();
  // حصة جوجل اليومية بترجع غالبًا بعد نص الليل بتوقيت المحيط الهادي
  const retry = new Date(now);
  retry.setUTCHours(8, 0, 0, 0);
  if (retry <= now) retry.setUTCDate(retry.getUTCDate() + 1);
  state = { exhausted: true, at: now.toISOString(), message: String(message || '').slice(0, 200), retryAt: retry.toISOString() };
  return state;
}

export function clearQuota() {
  state = { exhausted: false, at: null, message: '', retryAt: null };
}

export function ttsState() {
  return { ...state };
}
