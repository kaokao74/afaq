import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/supabase/server';
import { mintToken, ALLOWED_LIVE_MODELS } from '@/lib/live-token';

export const runtime = 'nodejs';

export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  const key = process.env.GEMINI_API_KEY;
  if (!key) return NextResponse.json({ error: 'مفيش مفتاح Gemini', mode: 'fallback' }, { status: 501 });

  let wanted = ALLOWED_LIVE_MODELS[0];
  try {
    const body = await request.json();
    if (body?.model && ALLOWED_LIVE_MODELS.includes(body.model)) wanted = body.model;
  } catch {}

  try {
    const out = await mintToken(key, wanted);
    if (out.error) {
      console.error('[afaq] live token failed:', out.error);
      return NextResponse.json({ error: out.error, mode: 'fallback' }, { status: 502 });
    }
    return NextResponse.json(out);
  } catch (e) {
    console.error('[afaq] live token error:', e.message);
    return NextResponse.json({ error: e.message, mode: 'fallback' }, { status: 502 });
  }
}
