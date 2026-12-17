import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { runJSON } from '@/lib/ai';
import { isFallback, unavailableBody } from '@/lib/ai/guard';
import { busyBody, isTimeoutError } from '@/lib/ai/budget';
import { checkRateLimit, refundRateLimit } from '@/lib/rate-limit';
import { ocrAvailable, ocrImageWithGemini } from '@/lib/ocr';
import { ensureSteps } from '@/lib/lesson-depth';
import { handwritingQuality, paperPrompt, paperObjectiveSources } from '@/lib/paper-lesson';
import { titleFromText } from '@/lib/shoot';

export const runtime = 'nodejs';
export const maxDuration = 60;

// ===========================================================
// حضّر من ورق مكتوب: صورة كشكول المعلم ← تحضير بشكل دفتر المدرسة
// الورق مصدره المعلم مش المنهج، فكل هدف بيتوسم «من ورقك».
// لو خط الإيد مش مقروء، بنرفض ونرجّع الحصة — مفيش تحضير من تخمين.
// الصورة بتتعالج في الذاكرة وبس، ومبتتخزنش.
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
  if (!image || image.length < 500) return NextResponse.json({ error: 'مفيش صورة واضحة. صوّر الورقة تاني في نور كويس.' }, { status: 400 });

  const subject = String(body.subject || '').trim() || null;
  const grade = String(body.grade || '').trim() || null;
  const duration = Math.max(20, Math.min(90, Number(body.duration) || 45));
  const notes = String(body.notes || '').trim();

  // وضع المعاينة: نقرا الورق ونعرض النص للمعلم قبل أي تحضير أو خصم
  if (body.previewOnly) {
    let previewText = '';
    try {
      previewText = await ocrImageWithGemini(Buffer.from(image, 'base64'), { mode: 'handwriting' });
    } catch (e) {
      console.error('[afaq] paper preview ocr:', e?.message || e);
      return NextResponse.json({ ...busyBody({ timedOut: true }), reason: 'ocr_failed' }, { status: 503 });
    }
    const previewQuality = handwritingQuality(previewText);
    return NextResponse.json({
      ok: previewQuality.ok,
      read: previewQuality.stats,
      text: previewQuality.text.slice(0, 1500),
      issues: previewQuality.issues,
    });
  }

  const supabase = await createClient();
  const quota = await checkRateLimit(supabase, 'generate');
  const refund = () => refundRateLimit(supabase, 'generate');
  if (box) box.refund = refund;
  if (!quota.allowed) return NextResponse.json({ error: quota.message, reason: quota.reason }, { status: 429 });

  // النص ممكن ييجي من المعلم بعد ما راجعه في المعاينة — بنستخدمه زي ما هو
  const reviewed = String(body.text || '').trim();
  let text = reviewed;
  if (!reviewed) {
    try {
      text = await ocrImageWithGemini(Buffer.from(image, 'base64'), { mode: 'handwriting' });
    } catch (e) {
      console.error('[afaq] paper ocr:', e?.message || e);
      await refund();
      return NextResponse.json({ ...busyBody({ timedOut: true }), reason: 'ocr_failed' }, { status: 503 });
    }
  }

  const quality = handwritingQuality(text);
  if (!quality.ok) {
    await refund();
    return NextResponse.json({
      error: `الورق مش مقروء كفاية فمش هحضّر منه. (${quality.issues.join('، ')}) صوّر الورقة في نور كويس، وخليها مسطحة والخط واضح في الكادر.`,
      reason: 'bad_read',
      read: quality.stats,
      textPreview: String(text || '').slice(0, 400),
    }, { status: 422 });
  }

  let result;
  try {
    result = await runJSON({ kind: 'lesson', prompt: paperPrompt({ text: quality.text, subject, grade, duration, notes }) });
  } catch (e) {
    const refunded = await refund();
    if (e.code === 'ai_unavailable') return NextResponse.json(unavailableBody(e), { status: 503 });
    return NextResponse.json(busyBody({ timedOut: false }), { status: 503 });
  }

  if (isFallback(result) || !result.data) {
    const refunded = await refund();
    return NextResponse.json({ ...busyBody({ timedOut: false, refunded }), reason: 'no_output' }, { status: 503 });
  }

  const output = ensureSteps({ ...result.data });
  if (!output || (!(output.steps?.length || output.objectives?.length))) {
    const refunded = await refund();
    return NextResponse.json({ ...busyBody({ timedOut: false, refunded }), reason: 'empty_output' }, { status: 503 });
  }

  const title = String(output.title || '').trim() || titleFromText(quality.text) || 'تحضير من ورق';
  if (Array.isArray(output.objectives) && output.objectives.length) {
    output.objectiveSources = paperObjectiveSources(output.objectives);
    output.sourceExplain = 'التحضير ده اتبنى من ورقك اللي صورته، مش من نص الكتاب — فكل هدف «من ورقك».';
  }
  output.duration = duration;

  const row = {
    user_id: user.id,
    kind: 'lesson',
    title,
    subject,
    grade,
    inputs: { lesson: title, duration, notes, source: 'paper' },
    output,
    sources: [],
    model: result.model || 'paper',
    warning: 'التحضير اتبنى من قراءة ورقك. راجع النص اللي اتقرأ قبل ما تطبعه.',
  };

  let { data: saved, error } = await supabase.from('generations').insert(row).select('id').single();
  if (error && /warning/i.test(error.message)) {
    const { warning, ...legacy } = row;
    ({ data: saved, error } = await supabase.from('generations').insert(legacy).select('id').single());
  }
  if (error) {
    await refund();
    return NextResponse.json({ error: 'التحضير اتولد بس ماقدرتش أحفظه: ' + error.message }, { status: 500 });
  }

  return NextResponse.json({
    id: saved?.id || null,
    title,
    read: quality.stats,
    textPreview: quality.text.slice(0, 600),
    objectives: Array.isArray(output.objectives) ? output.objectives.length : 0,
    steps: Array.isArray(output.steps) ? output.steps.length : 0,
    warning: row.warning,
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
