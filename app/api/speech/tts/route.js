import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/supabase/server';
import { tts, speechMode } from '@/lib/speech-server';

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
    console.error('[afaq] tts failed:', e.message);
    return NextResponse.json({ error: 'مقدرتش أطلع الصوت دلوقتي. جرّب تاني.', detail: e.message }, { status: 502 });
  }
}
