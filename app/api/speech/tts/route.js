import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/supabase/server';
import { tts, speechMode } from '@/lib/speech-server';
import { markQuotaExceeded, ttsState } from '@/lib/tts-state';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });
  if (speechMode() !== 'gemini') return NextResponse.json({ error: 'مفيش مزوّد صوت', mode: 'browser' }, { status: 501 });

  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }

  const text = String(body.text || '').trim();
  if (!text) return NextResponse.json({ error: 'مفيش نص' }, { status: 400 });

  try {
    const { buffer, mime } = await tts(text);
    return new Response(buffer, {
      headers: { 'Content-Type': mime, 'Cache-Control': 'no-store' },
    });
  } catch (e) {
    const msg = String(e.message || '');
    const quota = /429|quota|exceeded|RESOURCE_EXHAUSTED/i.test(msg);
    if (quota) {
      const st = markQuotaExceeded(msg);
      console.error('[afaq] tts quota exhausted:', msg);
      return NextResponse.json({
        error: 'حصة الصوت اليومية خلصت.',
        reason: 'quota',
        retryAt: st.retryAt,
        detail: msg.slice(0, 200),
      }, { status: 429 });
    }
    console.error('[afaq] tts failed:', msg);
    return NextResponse.json({ error: 'مقدرتش أطلع الصوت دلوقتي. جرّب تاني.', detail: msg.slice(0, 200) }, { status: 502 });
  }
}
