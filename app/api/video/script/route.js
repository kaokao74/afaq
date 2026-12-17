import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { getOrCreateScript } from '@/lib/lesson-script';
import { checkRateLimit, refundRateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const maxDuration = 60;

// نص الفيديو: المعلم بيشرح الدرس للطلاب (نداء واحد لكل فيديو)
export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }

  const generationId = String(body.generationId || '').trim();
  if (!generationId) return NextResponse.json({ error: 'مفيش درس محدد' }, { status: 400 });

  const supabase = await createClient();
  const { data: gen } = await supabase
    .from('generations')
    .select('id, kind, title, subject, grade, output, curriculum_id')
    .eq('id', generationId)
    .maybeSingle();

  if (!gen) return NextResponse.json({ error: 'الدرس مش موجود' }, { status: 404 });
  if (gen.kind !== 'lesson') return NextResponse.json({ error: 'الفيديو بيتبني من خطة درس بس' }, { status: 400 });

  const quota = await checkRateLimit(supabase, 'generate');
  const refund = () => refundRateLimit(supabase, 'generate');
  if (!quota.allowed) {
    return NextResponse.json({ error: quota.message, reason: quota.reason }, { status: 429 });
  }

  const { slides, model, warning, cached } = await getOrCreateScript(supabase, gen);

  if (!slides?.length) {
    await refund();
    return NextResponse.json({
      error: 'مقدرناش نجهّز شرح صالح للدرس دلوقتي، فمش هنعمل فيديو من غير شرح.',
      warning: warning || null,
    }, { status: 502 });
  }

  return NextResponse.json({ slides, model, warning: warning || null, cached });
}
