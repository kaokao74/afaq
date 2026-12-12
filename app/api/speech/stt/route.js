import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/supabase/server';
import { stt, speechMode } from '@/lib/speech-server';

export const runtime = 'nodejs';
export const maxDuration = 60;

const MAX_BYTES = 12 * 1024 * 1024; // ~دقيقة ونص من الصوت

export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });
  if (speechMode() !== 'gemini') return NextResponse.json({ error: 'مفيش مزوّد صوت', mode: 'browser' }, { status: 501 });

  let form;
  try { form = await request.formData(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }

  const file = form.get('audio');
  if (!file || typeof file === 'string') return NextResponse.json({ error: 'مفيش تسجيل' }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: 'التسجيل طويل أوي، خلّيه أقصر من دقيقة ونص.' }, { status: 413 });

  const buffer = Buffer.from(await file.arrayBuffer());
  const mimeType = (file.type || 'audio/webm').split(';')[0];

  try {
    const text = await stt(buffer, mimeType);
    return NextResponse.json({ text });
  } catch (e) {
    console.error('[afaq] stt failed:', e.message);
    return NextResponse.json({ error: 'مقدرتش أسمع التسجيل. جرّب تاني.', detail: e.message }, { status: 502 });
  }
}
