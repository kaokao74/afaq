// إنشاء توكن مؤقت لـLive API — المفتاح بيفضل على السيرفر
export const ALLOWED_LIVE_MODELS = [
  process.env.GEMINI_LIVE_STT_MODEL || 'gemini-transcribe-live-1',
  process.env.GEMINI_LIVE_MODEL || 'gemini-3.8-live',
];

export async function mintToken(key, model) {
  const now = Date.now();
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/auth_tokens', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      uses: 1,
      expireTime: new Date(now + 60 * 60 * 1000).toISOString(),
      newSessionExpireTime: new Date(now + 10 * 60 * 1000).toISOString(),
    }),
    signal: AbortSignal.timeout(15000),
  });

  const text = await res.text();
  if (!res.ok) return { error: `Google رفضت طلب التوكن (${res.status}): ${text.slice(0, 400)}` };

  let data = {};
  try { data = JSON.parse(text); } catch {}
  if (!data?.name) return { error: `رد غير متوقع من Google: ${text.slice(0, 300)}` };
  return { token: data.name, model };
}
