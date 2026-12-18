import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { resolveCurriculum, searchCurriculum, listIndexedCurricula, availableLine } from '@/lib/retrieval';
import { runJSON } from '@/lib/ai';
import { isFallback, unavailableBody } from '@/lib/ai/guard';
import { busyBody, isTimeoutError } from '@/lib/ai/budget';
import { checkRateLimit, refundRateLimit } from '@/lib/rate-limit';
import { DOC_IDS, docPrompt, normalizeDoc, docsNote } from '@/lib/docs';

export const runtime = 'nodejs';
export const maxDuration = 60;

// مستند صفّي واحد: تذكرة خروج، رسالة لولي أمر، روبرك، أو ورقة عمل سريعة.
// كل مستند بياخد توليد واحد بس، وبيتحفظ في «أعمالي» عشان يتصدّر ويتعتمد.
async function handle(request, box) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }

  const type = String(body.docType || '').trim();
  if (!DOC_IDS.includes(type)) return NextResponse.json({ error: 'نوع المستند غير معروف' }, { status: 400 });

  const lesson = String(body.lesson || '').trim();
  const subject = body.subject || null;
  const grade = body.grade || null;
  if (!lesson) return NextResponse.json({ error: 'اكتب الدرس أو الموضوع الأول' }, { status: 400 });

  const supabase = await createClient();

  // مفيش منهج مفهرس للمادة/الصف: بنرفض قبل أي خصم، وبنقول إيه المتاح
  let ctx = null;
  try {
    const curriculum = await resolveCurriculum(supabase, { subject, grade, curriculumId: body.curriculumId || null });
    if (!curriculum) {
      const available = await listIndexedCurricula(supabase);
      return NextResponse.json({
        error: `مفيش منهج مفهرس لـ${subject || 'المادة'} — ${grade || 'الصف'} ده، فالمستند مش هيتولد من الكتاب. ${availableLine(available)}`,
        reason: 'no_curriculum',
      }, { status: 409 });
    }
    const pages = await searchCurriculum(supabase, { curriculumId: curriculum.id, query: lesson, limit: 4 });
    if (pages.length) ctx = { pages: pages.map((p) => ({ ...p, curriculum_title: curriculum.title })), curriculumId: curriculum.id };
  } catch { ctx = null; }

  const quota = await checkRateLimit(supabase, 'generate');
  const refund = () => refundRateLimit(supabase, 'generate');
  if (box) box.refund = refund;
  if (!quota.allowed) {
    return NextResponse.json({ error: quota.message, reason: quota.reason }, { status: 429 });
  }

  const prompt = docPrompt(type, { lesson, subject, grade, ctx, notes: body.notes });
  let result;
  try {
    result = await runJSON({ kind: 'doc', prompt, params: { lesson, subject, grade } });
  } catch (e) {
    const refunded = await refund();
    if (e.code === 'ai_unavailable') return NextResponse.json(unavailableBody(e), { status: 503 });
    throw e;
  }

  const output = normalizeDoc(result.data, type, { lesson, subject, grade });
  // عنوان المستخدم زي ما كتبه بالظبط؛ عنوان الموديل بيتحفظ كعنوان فرعي بس
  if (!output || typeof output !== 'object') {
    return NextResponse.json({
      error: 'المخرج رجع فاضي، فالمستند ماحصلش. جرّب تاني، ولو اتكرر ابعت الرسالة اللي في نافذة الأوامر.',
      reason: 'empty_output',
    }, { status: 503 });
  }

  const modelTitle = String(output.title || '').trim();
  if (lesson && modelTitle && modelTitle !== lesson) output.subtitle = modelTitle;
  if (lesson) output.title = lesson;
  if (isFallback(result) || !output) {
    console.error('[afaq] مستند مرفوض:', result.model, JSON.stringify(result.data || {}).slice(0, 200));
    return NextResponse.json({
      error: busyBody({ timedOut: false }).error,
      warning: result.warning || null,
    }, { status: 503 });
  }

  const grounded = Boolean(ctx);
  const warning = docsNote(grounded) || result.warning || null;

  const row = {
    user_id: user.id,
    kind: 'doc',
    title: output.title,
    subject,
    grade,
    curriculum_id: ctx?.curriculumId || null,
    inputs: { docType: type, lesson, subject, grade },
    output,
    sources: [],
    model: result.model,
    warning,
  };

  let { data: saved, error } = await supabase.from('generations').insert(row).select('id').single();
  if (error && /warning/i.test(error.message)) {
    const { warning: _w, ...legacy } = row;
    ({ data: saved, error } = await supabase.from('generations').insert(legacy).select('id').single());
  }
  if (error) {
    console.error('[afaq] doc insert:', error.message);
    const needsSql = /check constraint|violates check|kind/i.test(error.message);
    return NextResponse.json({
      error: needsSql
        ? 'التخزين لسه مش عارف نوع «مستند صفّي». شغّل خطوة الـSQL اللي في آخر باتش v54 في محرر SQL في Supabase، وبعدها جرّب تاني.'
        : 'المستند اتولد بس ماقدرتش أحفظه: ' + error.message,
    }, { status: 500 });
  }

  return NextResponse.json({
    id: saved?.id || null,
    title: output.title,
    output,
    warning,
    grounded,
    provider: result.provider,
  });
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
