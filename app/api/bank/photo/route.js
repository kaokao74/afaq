import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { runJSON } from '@/lib/ai';
import { isFallback, unavailableBody } from '@/lib/ai/guard';
import { busyBody, isTimeoutError } from '@/lib/ai/budget';
import { checkRateLimit, refundRateLimit } from '@/lib/rate-limit';
import { ocrAvailable, ocrImageWithGemini } from '@/lib/ocr';
import { normalizeBank } from '@/lib/question-bank';
import { readQuality, relatedQuestions, photoBankPrompt } from '@/lib/photo-bank';
import { tagQuestions, sourceStats, SOURCE_EXPLAIN } from '@/lib/source-tag';

export const runtime = 'nodejs';
export const maxDuration = 60;

// ===========================================================
// أسئلة من صورة صفحة كتاب: صورة ← نص ← أسئلة
// الصورة بتتعالج في الذاكرة وبس: مفيش تخزين ولا رفع لمكان دائم.
// لو النص اللي اتقرأ وحش، بنرفض ونقول — مفيش أسئلة من نص مش مقروء.
// ===========================================================

async function handle(request, box) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  if (!ocrAvailable()) {
    return NextResponse.json({
      error: 'قراءة الصور مش مربوطة على السيرفر. (مسؤول المنصة: ضيف مفتاح القراءة وأعد النشر.)',
      reason: 'key_missing',
    }, { status: 400 });
  }

  let body = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }

  const image = String(body.image || '').replace(/^data:[^,]+,/, '');
  if (!image || image.length < 500) return NextResponse.json({ error: 'مفيش صورة واضحة. صوّر الصفحة تاني.' }, { status: 400 });

  const subject = String(body.subject || '').trim() || null;
  const grade = String(body.grade || '').trim() || null;
  const count = Math.max(10, Math.min(20, Number(body.count) || 15));

  const supabase = await createClient();
  const quota = await checkRateLimit(supabase, 'generate');
  const refund = () => refundRateLimit(supabase, 'generate');
  if (box) box.refund = refund;
  if (!quota.allowed) return NextResponse.json({ error: quota.message, reason: quota.reason }, { status: 429 });

  let text = '';
  try {
    const buf = Buffer.from(image, 'base64');
    text = await ocrImageWithGemini(buf);
  } catch (e) {
    console.error('[afaq] bank photo ocr:', e?.message || e);
    const refunded = await refund();
    return NextResponse.json({ ...busyBody({ timedOut: true, refunded }), reason: 'ocr_failed' }, { status: 503 });
  }

  const quality = readQuality(text);
  if (!quality.ok) {
    await refund();
    return NextResponse.json({
      error: `الصورة مش مقروءة كفاية فمش هعمل أسئلة منها. (${quality.issues.join('، ')}) صوّر الصفحة في نور كويس ومن فوق، وخلي النص كله في الكادر.`,
      reason: 'bad_read',
      read: quality.stats,
    }, { status: 422 });
  }

  let result;
  try {
    result = await runJSON({ kind: 'bank', prompt: photoBankPrompt({ text: quality.text, subject, grade, count }) });
  } catch (e) {
    const refunded = await refund();
    if (e.code === 'ai_unavailable') return NextResponse.json(unavailableBody(e), { status: 503 });
    return NextResponse.json(busyBody({ timedOut: false }), { status: 503 });
  }

  if (isFallback(result)) {
    const refunded = await refund();
    return NextResponse.json({ ...busyBody({ timedOut: false, refunded }), reason: 'no_output' }, { status: 503 });
  }

  const norm = normalizeBank(result.data, { count });
  const related = relatedQuestions(norm.questions, quality.text);
  if (!related.kept.length) {
    await refund();
    return NextResponse.json({
      error: 'الأسئلة اللي طلعت مش من نص الصورة، فمش هعرضها. جرّب صورة أوضح أو صفحة تانية.',
      reason: 'unrelated',
      dropped: related.dropped.slice(0, 5),
    }, { status: 422 });
  }

  const tagged = tagQuestions(related.kept, quality.text);
  return NextResponse.json({
    questions: tagged,
    stats: normalizeBank({ questions: tagged }, { count }).stats,
    sources: { ...sourceStats(tagged), explain: SOURCE_EXPLAIN },
    read: quality.stats,
    textPreview: quality.text.slice(0, 400),
    dropped: [...norm.dropped.slice(0, 5), ...related.dropped].slice(0, 8),
    modelCalls: 1,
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
