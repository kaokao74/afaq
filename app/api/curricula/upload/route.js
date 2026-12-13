import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { fail, classifyError, withJsonErrors, REASON } from '@/lib/api-error';

export const runtime = 'nodejs';
export const maxDuration = 60;

// حد التخزين نفسه (خطة Supabase المجانية): ٥٠ ميجا للملف
const MAX_BYTES = 50 * 1024 * 1024;
// حد جسم الطلب على Vercel: ٤.٥ ميجا. أكبر من كده لازم يروح للتخزين
// على طول من المتصفح بلينك موقّع، مش عن طريق الدالة
export const DIRECT_MAX_BYTES = 4 * 1024 * 1024;

async function handler(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  // مسار الملفات الكبيرة: بنرجّع لينك رفع موقّع والمتصفح يرفع بيه على طول
  const type = request.headers.get('content-type') || '';
  if (type.includes('application/json')) {
    let body = {};
    try { body = await request.json(); } catch { return fail(REASON.BAD_INPUT, 'طلب غير صالح', { status: 400 }); }
    const size = Number(body.size) || 0;
    if (!body.fileName) return fail(REASON.BAD_INPUT, 'مفيش اسم ملف', { status: 400 });
    if (size > MAX_BYTES) {
      return fail(REASON.TOO_LARGE, `الملف ${(size / 1048576).toFixed(1)} ميجا، والحد ٥٠ ميجا. اضغط الـPDF أو قسّمه.`, { status: 413 });
    }
    const safeName = String(body.fileName).replace(/[^\w.\-]+/g, '_');
    const path = `${user.id}/${Date.now()}-${safeName}`;
    const supabase = await createClient();
    const { data, error } = await supabase.storage.from('curricula').createSignedUploadUrl(path);
    if (error || !data?.token) {
      const c = classifyError(error || new Error('ماحصلش إنشاء لينك الرفع'));
      return fail(c.reason, 'ماحصلش تجهيز لينك الرفع: ' + c.message, { status: 500, detail: c.detail });
    }
    return NextResponse.json({ mode: 'signed', path, token: data.token, signedUrl: data.signedUrl || null, fileName: body.fileName });
  }

  let form;
  try { form = await request.formData(); } catch { return fail(REASON.BAD_INPUT, 'طلب غير صالح', { status: 400 }); }

  const file = form.get('file');
  if (!file || typeof file === 'string') return fail(REASON.BAD_INPUT, 'مفيش ملف', { status: 400 });
  if (file.size > DIRECT_MAX_BYTES) {
    return fail(REASON.TOO_LARGE,
      `الملف ${(file.size / 1048576).toFixed(1)} ميجا. الرفع المباشر للسيرفر بيقبل ٤ ميجا بس (حد Vercel) — المتصفح بيرفع الملفات الكبيرة للتخزين على طول، فجرّب تاني من نفس الشاشة.`,
      { status: 413 });
  }
  if (file.size > MAX_BYTES) {
    return fail(REASON.TOO_LARGE, 'الملف أكبر من ٥٠ ميجا (حد Supabase المجاني). اضغطه أو قسّمه.', { status: 413 });
  }

  const safeName = (file.name || 'book.pdf').replace(/[^\w.\-]+/g, '_');
  const path = `${user.id}/${Date.now()}-${safeName}`;

  const supabase = await createClient();
  const { error } = await supabase.storage.from('curricula').upload(path, file, {
    contentType: file.type || 'application/octet-stream',
    upsert: false,
  });

  if (error) {
    const c = classifyError(new Error(error.message || ''));
    return fail(c.reason, 'الرفع فشل: ' + c.message, { status: c.reason === REASON.TOO_LARGE ? 413 : 500, detail: c.detail });
  }

  return NextResponse.json({ mode: 'direct', path, fileName: file.name });
}

export const POST = withJsonErrors(handler);
