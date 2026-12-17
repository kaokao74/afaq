import { NextResponse } from 'next/server';
import { busyBody, isTimeoutError } from '@/lib/ai/budget';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { getOrCreateScript } from '@/lib/lesson-script';
import { checkRateLimit, refundRateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const maxDuration = 60;

// نص الفيديو: المعلم بيشرح الدرس للطلاب (نداء واحد لكل فيديو)
async function handle(request, box) {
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
  if (box) box.refund = refund;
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

// أي استثناء غير متوقع: استرجاع الحصة (لو اتخصمت) ورد عربي واضح — مش 500 صامت
export async function POST(request) {
  const box = { refund: null };
  try {
    return await handle(request, box);
  } catch (e) {
    console.error('[afaq] unhandled route error:', (e && e.stack) || (e && e.message) || e);
    let refunded = false;
    try {
      if (typeof box.refund === 'function') refunded = Boolean(await box.refund());
    } catch (re) {
      console.error('[afaq] refund after crash failed:', re && re.message);
    }
    return NextResponse.json({
      ...busyBody({ timedOut: isTimeoutError(e), refunded }),
      detail: String((e && e.message) || e).slice(0, 200),
    }, { status: 503 });
  }
}
