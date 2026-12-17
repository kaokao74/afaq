import { NextResponse } from 'next/server';
import { saveWork } from '@/lib/save-work';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { resolveCurriculum, searchCurriculum } from '@/lib/retrieval';
import { runJSON } from '@/lib/ai';
import { isFallback, unavailableBody } from '@/lib/ai/guard';
import { busyBody, isTimeoutError } from '@/lib/ai/budget';
import { checkRateLimit, refundRateLimit } from '@/lib/rate-limit';
import { levelsPrompt, normalizeLevels } from '@/lib/text-levels';

export const runtime = 'nodejs';
export const maxDuration = 60;

// ===========================================================
// تدرّج النص: نص من كتاب الوزارة ← تلات نسخ (مبسّط / متوسط / أصلي)
// الأصل بيتاخد حرفيًا من صفحات المنهج، والموديل بيكتب النسختين التانيين بس.
// ===========================================================

async function handle(request, box) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }

  const lesson = String(body.lesson || '').trim();
  const subject = String(body.subject || '').trim() || null;
  const grade = String(body.grade || '').trim() || null;
  if (!lesson) return NextResponse.json({ error: 'اكتب اسم الدرس الأول.' }, { status: 400 });

  const supabase = await createClient();
  const curriculum = await resolveCurriculum(supabase, { subject, grade, curriculumId: body.curriculumId || null });
  if (!curriculum) {
    return NextResponse.json({
      error: `مفيش منهج مفهرس لـ${subject || 'المادة'} — ${grade || 'الصف'} ده، فمش هقدر أجيب نص الكتاب.`,
      reason: 'no_curriculum',
    }, { status: 409 });
  }

  const pages = await searchCurriculum(supabase, { curriculumId: curriculum.id, query: lesson, limit: 3 });
  if (!pages.length) {
    return NextResponse.json({
      error: `مالقيتش الدرس «${lesson}» في منهج ${curriculum.subject}. جرّب اسم الدرس زي ما هو في الكتاب.`,
      reason: 'no_pages',
    }, { status: 409 });
  }

  const original = pages.map((p) => String(p.content || '').trim()).filter(Boolean).join('\n\n');
  if (original.length < 120) {
    return NextResponse.json({ error: 'نص الدرس في الكتاب قصير جدًا عشان يتقسم لمستويات. جرّب درس تاني.' }, { status: 422 });
  }

  const quota = await checkRateLimit(supabase, 'generate');
  const refund = () => refundRateLimit(supabase, 'generate');
  if (box) box.refund = refund;
  if (!quota.allowed) return NextResponse.json({ error: quota.message, reason: quota.reason }, { status: 429 });

  let result;
  try {
    result = await runJSON({ kind: 'levels', prompt: levelsPrompt({ text: original, subject, grade }) });
  } catch (e) {
    const refunded = await refund();
    if (e.code === 'ai_unavailable') return NextResponse.json(unavailableBody(e), { status: 503 });
    throw e;
  }

  if (isFallback(result)) {
    return NextResponse.json({ ...busyBody({ timedOut: false }), warning: result.warning || null }, { status: 503 });
  }

  const out = normalizeLevels(result.data, original);
  const pagesList = pages.map((p) => p.page_number).filter(Boolean);

  // الحفظ في «أعمالي» — best effort: لو السكيما لسه قديمة التوليد بيكمل عادي
  const save = await saveWork(supabase, {
    user,
    kind: 'levels',
    title: lesson,
    subject,
    grade,
    curriculumId: curriculum?.id || null,
    inputs: { lesson, subject, grade },
    output: { title: lesson, levels: out.levels, check: out.check },
    sources: pagesList,
    model: result.model,
  });

  return NextResponse.json({
    lesson,
    subject,
    grade,
    levels: out.levels,
    check: out.check,
    pages: pagesList,
    saved: save.saved,
    id: save.id || null,
    saveNote: save.note || null,
    warning: out.check.ok ? null : 'فيه ملاحظة على النسخ: ' + out.check.issues.join(' '),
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
