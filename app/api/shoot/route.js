import { NextResponse } from 'next/server';
import { busyBody, isTimeoutError } from '@/lib/ai/budget';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { runJSON } from '@/lib/ai';
import { lessonPrompt } from '@/lib/ai/prompts';
import { ocrAvailable, ocrImageWithGemini, OCR_TIME_BUDGET_MS } from '@/lib/ocr';
import { checkRateLimit, refundRateLimit } from '@/lib/rate-limit';
import { ensureSteps } from '@/lib/lesson-depth';
import { pickImages, mergeTexts, titleFromText, MAX_PAGES } from '@/lib/shoot';
import { isFallback } from '@/lib/ai/guard';

export const runtime = 'nodejs';
export const maxDuration = 60;

// ===========================================================
// صوّر الدرس: صور صفحات من الموبايل → قراءة النص → خطة درس جاهزة.
// أسرع طريق للمعلم اللي معاه الكتاب ورقه: مصوّرة، مش PDF.
// ===========================================================

async function handle(request, box) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  if (!ocrAvailable()) {
    return NextResponse.json({
      error: 'خدمة قراءة الصور مش مربوطة. (مسؤول المنصة: ضيف مفتاح القراءة في إعدادات النشر وأعد النشر.)',
      reason: 'key_missing',
    }, { status: 400 });
  }

  let body = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }

  const images = pickImages(body.images, MAX_PAGES);
  if (!images.length) {
    return NextResponse.json({ error: 'مفيش صور واضحة. صوّر الصفحة تاني في نور كويس.' }, { status: 400 });
  }

  const subject = String(body.subject || '').trim() || null;
  const grade = String(body.grade || '').trim() || null;
  const typedLesson = String(body.lesson || '').trim();

  const supabase = await createClient();
  const quota = await checkRateLimit(supabase, 'generate');
  const refund = () => refundRateLimit(supabase, 'generate');
  if (box) box.refund = refund;
  if (!quota.allowed) return NextResponse.json({ error: quota.message, reason: quota.reason }, { status: 429 });

  // ---------- ١) قراءة الصور ----------
  const startedAt = Date.now();
  const texts = [];
  let unread = 0;
  for (const img of images) {
    if (texts.length && Date.now() - startedAt > OCR_TIME_BUDGET_MS) { unread += 1; continue; }
    try {
      const buf = Buffer.from(img.base64, 'base64');
      const text = await ocrImageWithGemini(buf);
      texts.push(text || '');
    } catch (e) {
      console.error('[afaq] shoot ocr:', e?.message || e);
      unread += 1;
    }
  }

  const merged = mergeTexts(texts);
  if (!merged.count) {
    await refundRateLimit(supabase, 'generate');
    return NextResponse.json({
      error: 'مقدرتش أقرا نص واضح من الصور. قرّب الكاميرا من الصفحة، وصوّر في نور كويس، وجرّب تاني.',
      reason: 'no_text',
    }, { status: 422 });
  }

  // ---------- ٢) خطة درس من النص اللي اتقرا ----------
  const lesson = typedLesson || titleFromText(merged.pages[0].content);
  const ctx = {
    pages: merged.pages.map((p) => ({ ...p, curriculum_title: 'صور المعلم' })),
  };

  let r;
  try {
    r = await runJSON({ kind: 'lesson', prompt: lessonPrompt({ lesson, subject, grade, duration: 45, notes: '', ctx }), params: { lesson, subject, grade } });
  } catch (e) {
    await refundRateLimit(supabase, 'generate');
    return NextResponse.json({ error: 'النص اتقرا، بس الخطة ماجهزتش. جرّب تاني.', reason: 'model_unavailable' }, { status: 503 });
  }
  if (isFallback(r)) {
    await refundRateLimit(supabase, 'generate');
    return NextResponse.json({ error: 'الخدمة مشغولة دلوقتي، فخطة الدرس ماجهزتش. جرّب تاني بعد شوية.', reason: 'model_unavailable' }, { status: 503 });
  }

  const output = ensureSteps(r.data || {});
  const title = String(output?.title || '').trim() || lesson;

  const { data: row, error } = await supabase.from('generations').insert({
    user_id: user.id,
    kind: 'lesson',
    title,
    subject,
    grade,
    curriculum_id: null,
    inputs: { lesson, subject, grade, from: 'shoot', pages: merged.count },
    output: { ...output, _srcv: 2 },
    sources: merged.pages.map((p) => ({ page: p.page_number, quote: p.content.slice(0, 160) })),
    model: r.model || 'shoot',
    warning: unread ? `قرأت ${merged.count} صفحة من ${images.length}. فيه صفحة مقدرتش أقراها — صوّرها تاني لو محتاجها.` : null,
  }).select('id').single();

  if (error) {
    console.error('[afaq] shoot insert:', error.message);
    await refundRateLimit(supabase, 'generate');
    return NextResponse.json({ error: 'الخطة اتولدت بس ماحصلش حفظ. جرّب تاني.' }, { status: 500 });
  }

  return NextResponse.json({
    id: row.id,
    title,
    pages: merged.count,
    unread,
    chars: merged.chars,
    warning: unread ? `قرأت ${merged.count} صفحة من ${images.length}.` : null,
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
