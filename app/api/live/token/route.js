import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/supabase/server';

export const runtime = 'nodejs';

// موديلات مسموحة للتوكن (تفريغ مباشر / محادثة صوتية)
const ALLOWED = [
  process.env.GEMINI_LIVE_STT_MODEL || 'gemini-transcribe-live-1',
  process.env.GEMINI_LIVE_MODEL || 'gemini-4-live',
];

// بنعمل توكن مؤقت للمتصفح — المفتاح الحقيقي بيفضل على السيرفر
// https://ai.google.dev/gemini-api/docs/ephemeral-tokens
export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  const key = process.env.GEMINI_API_KEY;
  if (!key) return NextResponse.json({ error: 'مفيش مفتاح Gemini', mode: 'fallback' }, { status: 501 });

  let wanted = ALLOWED[0];
  try {
    const body = await request.json();
    if (body?.model && ALLOWED.includes(body.model)) wanted = body.model;
  } catch {}

  const now = Date.now();
  const body = {
    uses: 1,
    expireTime: new Date(now + 30 * 60 * 1000).toISOString(),
    newSessionExpireTime: new Date(now + 2 * 60 * 1000).toISOString(),
  };

  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/auth_tokens', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      const text = await res.text();
      console.error('[afaq] live token failed:', res.status, text.slice(0, 200));
      return NextResponse.json({ error: 'مقدرتش أفتح جلسة صوت مباشرة', mode: 'fallback' }, { status: 502 });
    }

    const data = await res.json();
    const token = data?.name;
    if (!token) return NextResponse.json({ error: 'رد غير متوقع', mode: 'fallback' }, { status: 502 });

    return NextResponse.json({ token, model: wanted });
  } catch (e) {
    console.error('[afaq] live token error:', e.message);
    return NextResponse.json({ error: 'مقدرتش أفتح جلسة صوت مباشرة', mode: 'fallback' }, { status: 502 });
  }
}
