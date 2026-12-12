import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

// الدخول بقى من السيرفر، عشان كوكي الجلسة يبقى httpOnly (الجافاسكريبت مش بتقراه)
export async function POST(request) {
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }

  const email = String(body.email || '').trim();
  const password = String(body.password || '');
  if (!email || !password) return NextResponse.json({ error: 'اكتب الإيميل وكلمة السر' }, { status: 400 });

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    const msg = /invalid login credentials/i.test(error.message) ? 'الإيميل أو كلمة السر غلط.' : error.message;
    return NextResponse.json({ error: msg }, { status: 401 });
  }
  return NextResponse.json({ ok: true });
}
