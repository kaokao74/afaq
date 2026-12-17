import { NextResponse } from 'next/server';
import { busyBody, isTimeoutError } from '@/lib/ai/budget';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { checkRateLimit, refundRateLimit } from '@/lib/rate-limit';
import { getOrCreatePrep, normalizePrep } from '@/lib/prep';
import { unavailableBody } from '@/lib/ai/guard';
import { searchCurriculum } from '@/lib/retrieval';
import { lessonKey, contentHash, getPrepared, savePrepared } from '@/lib/prebuild';

export const runtime = 'nodejs';
export const maxDuration = 60;

async function loadGen(supabase, id) {
  const { data } = await supabase
    .from('generations')
    .select('id, kind, title, subject, grade, output, curriculum_id, inputs')
    .eq('id', id)
    .maybeSingle();
  return data || null;
}

// توليد (أو جلب من الكاش) ملاحظات التحضير
async function handle(request, box) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }
  if (!body.generationId) return NextResponse.json({ error: 'مفيش درس محدد.' }, { status: 400 });

  const supabase = await createClient();
  const gen = await loadGen(supabase, body.generationId);
  if (!gen) return NextResponse.json({ error: 'الدرس مش موجود في أعمالك.' }, { status: 404 });

  // ---------- الأول: التحضير الجاهز من التجهيز المسبق ----------
  let key = null;
  let hash = null;
  const lessonName = gen.inputs?.lesson || gen.title;
  if (gen.curriculum_id && lessonName) {
    key = lessonKey(lessonName);
    const pages = await searchCurriculum(supabase, { curriculumId: gen.curriculum_id, query: lessonName, limit: 5 });
    hash = contentHash(pages);
    const prepared = await getPrepared(supabase, {
      curriculumId: gen.curriculum_id, lessonKey: key, kind: 'prep', hash,
    });
    if (prepared) {
      return NextResponse.json({
        prep: prepared.payload, cached: true, prebuilt: true, preparedAt: prepared.createdAt,
      });
    }
  }

  const quota = await checkRateLimit(supabase, 'generate');
  const refund = () => refundRateLimit(supabase, 'generate');
  if (box) box.refund = refund;
  let got;
  try {
    got = await getOrCreatePrep(supabase, gen, { allowCache: quota.allowed });
  } catch (e) {
    await refund();
    if (e.code === 'ai_unavailable') return NextResponse.json(unavailableBody(e), { status: 503 });
    throw e;
  }
  const { prep, cached, warning } = got;

  if (!prep) {
    return NextResponse.json({
      error: warning || 'ماحصلش تجهيز الملاحظات. جرّب تاني.',
    }, { status: 502 });
  }
  // بنخزن التحضير عشان الجاي ياخده على طول
  let prebuilt = false;
  if (key && hash) {
    const put = await savePrepared(supabase, {
      curriculumId: gen.curriculum_id, lessonKey: key, lessonTitle: lessonName,
      kind: 'prep', hash, payload: prep, title: lessonName, model: 'prep',
    });
    prebuilt = Boolean(put?.ok);
  }

  return NextResponse.json({ prep, cached: Boolean(cached), prebuilt });
}

// حفظ التعديلات اللي المعلم عملها
export async function PUT(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }
  if (!body.generationId) return NextResponse.json({ error: 'مفيش درس محدد.' }, { status: 400 });

  const prep = normalizePrep(body.prep || {});
  const supabase = await createClient();
  const { error } = await supabase.from('generations').update({ prep }).eq('id', body.generationId);
  if (error) {
    const msg = /prep/i.test(error.message)
      ? 'التخزين محتاج تحديث السكيما (عمود prep). شغّل آخر نسخة من supabase/schema.sql.'
      : 'ماحصلش حفظ الملاحظات. جرّب تاني.';
    console.error('[afaq] save prep:', error.message);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
  return NextResponse.json({ ok: true, prep });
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
