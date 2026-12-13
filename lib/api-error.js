// ===========================================================
// أخطاء الـAPI بشكل ثابت: كل فشل بيرجع JSON فيه
//   ok:false، error (عربي)، reason (كود ثابت)، upstream_status، detail
// مفيش أي مسار بيرجّع صفحة HTML، والعميل مابيقعش في JSON.parse
// ===========================================================
import { NextResponse } from 'next/server';

export const REASON = {
  KEY_MISSING: 'key_missing',
  KEY_REJECTED: 'key_rejected',
  QUOTA: 'quota',
  TOO_LARGE: 'too_large',
  TIMEOUT: 'timeout',
  UPSTREAM: 'upstream_error',
  UPSTREAM_NON_JSON: 'upstream_non_json',
  AUTH: 'auth',
  NOT_FOUND: 'not_found',
  BAD_INPUT: 'bad_input',
  INTERNAL: 'internal',
};

export const REASON_AR = {
  key_missing: 'مفتاح Gemini مش موجود على السيرفر',
  key_rejected: 'مفتاح Gemini مرفوض',
  quota: 'حصة الذكاء الاصطناعي خلصت',
  too_large: 'الملف أكبر من الحد',
  timeout: 'السيرفر أخد وقت أطول من المسموح',
  upstream_error: 'خدمة Gemini رجّعت خطأ',
  upstream_non_json: 'رد مش JSON',
  auth: 'مش مسجل دخول',
  not_found: 'مش موجود',
  bad_input: 'طلب غير صالح',
  internal: 'خطأ داخلي',
};

// بيرجّع رد فشل ثابت الشكل
export function fail(reason, message, { status = 500, upstreamStatus = null, detail = '' } = {}) {
  return NextResponse.json({
    ok: false,
    error: message,
    reason,
    reason_ar: REASON_AR[reason] || '',
    upstream_status: upstreamStatus,
    detail: String(detail || '').slice(0, 400),
  }, { status });
}

// بيحوّل أي خطأ لأحد الأكواد الثابتة + رسالة عربية واضحة
export function classifyError(e) {
  const msg = String(e?.message || e || '');
  const status = Number(e?.upstreamStatus || e?.status || 0) || null;
  const detail = String(e?.detail || msg).slice(0, 400);

  if (e?.name === 'TimeoutError' || e?.name === 'AbortError' || /timeout|timed out|ETIMEDOUT|aborted/i.test(msg) || status === 504 || status === 408) {
    return {
      reason: REASON.TIMEOUT,
      message: 'السيرفر أخد وقت أطول من المسموح (٦٠ ثانية على Vercel). جرّب تاني، ولو الكتاب كبير قسّمه لأجزاء أصغر.',
      status: 504, upstreamStatus: status, detail,
    };
  }
  if (/مفتاح Gemini|GEMINI_API_KEY|no key|missing key/i.test(msg) && !/invalid|not valid/i.test(msg)) {
    return {
      reason: REASON.KEY_MISSING,
      message: 'مفيش مفتاح Gemini على السيرفر، فمش ممكن نقرا الكتب المصوّرة. ضيف GEMINI_API_KEY في إعدادات Vercel وأعد النشر.',
      status: 400, upstreamStatus: status, detail,
    };
  }
  if (/API_KEY_INVALID|API key not valid|invalid api key|401|403|منتهي|مش صالح|مش مسموح/i.test(msg)) {
    return {
      reason: REASON.KEY_REJECTED,
      message: 'مفتاح Gemini مرفوض أو منتهي. اعمل مفتاح جديد من aistudio.google.com وحطه في GEMINI_API_KEY.',
      status: 502, upstreamStatus: status, detail,
    };
  }
  if (/429|RESOURCE_EXHAUSTED|quota|حصة|rate limit/i.test(msg)) {
    return {
      reason: REASON.QUOTA,
      message: 'خلصت حصة الذكاء الاصطناعي المجانية (أو وصلت لحد الطلبات في الدقيقة). استنى شوية أو جرّب بكرة — اللي اتقرا اتحفظ.',
      status: 429, upstreamStatus: status || 429, detail,
    };
  }
  if (/413|too large|payload|maximum allowed size|exceeded/i.test(msg)) {
    return {
      reason: REASON.TOO_LARGE,
      message: 'الملف أو الطلب أكبر من الحد المسموح. اضغط الـPDF أو قسّمه لأجزاء.',
      status: 413, upstreamStatus: status, detail,
    };
  }
  if (/Unexpected token|JSON.parse|not valid JSON|Unexpected end of JSON/i.test(msg)) {
    return {
      reason: REASON.UPSTREAM_NON_JSON,
      message: 'الخدمة اللي فوق رجّعت رد مش JSON. غالبًا بوابة أو صفحة خطأ من المزوّد.',
      status: 502, upstreamStatus: status, detail,
    };
  }
  return { reason: REASON.INTERNAL, message: msg || 'حصل خطأ غير متوقع.', status: 500, upstreamStatus: status, detail };
}

// بيلف أي معالج: أي throw بيرجع JSON ثابت بدل صفحة HTML
export function withJsonErrors(handler) {
  return async function wrapped(request, ctx) {
    try {
      return await handler(request, ctx);
    } catch (e) {
      const c = classifyError(e);
      console.error('[afaq] route failed:', c.reason, c.detail);
      return fail(c.reason, c.message, { status: c.status, upstreamStatus: c.upstreamStatus, detail: c.detail });
    }
  };
}
