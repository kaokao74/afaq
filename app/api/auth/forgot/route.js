import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

// إرسال إيميل إعادة تعيين كلمة السر
export async function POST(request) {
  let body = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }

  const email = String(body.email || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'اكتب إيميل صحيح.' }, { status: 400 });
  }

  const origin = new URL(request.url).origin;
  const redirectTo = `${origin}/reset`;

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });

  if (error) {
    const msg = /rate limit|too many/i.test(error.message)
      ? 'محاولات كتير. استنى دقيقة وجرّب تاني.'
      : 'ماحصلش إرسال الإيميل دلوقتي. جرّب تاني بعد شوية.';
    console.error('[afaq] resetPasswordForEmail:', error.message);
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  // بنرجّع نفس الرد سواء الإيميل متسجّل أو لأ (مش بنكشف مين عنده حساب)
  return NextResponse.json({ ok: true, redirectTo });
}
