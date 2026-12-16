import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { passwordError } from '@/lib/password';
import { normalizeSchool } from '@/lib/school';

export const runtime = 'nodejs';

export async function POST(request) {
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }

  const email = String(body.email || '').trim();
  const password = String(body.password || '');
  const fullName = String(body.name || '').trim();
  const school = normalizeSchool(body.school);

  if (!email || !password) return NextResponse.json({ error: 'اكتب الإيميل وكلمة السر' }, { status: 400 });
  const pwMsg = passwordError(password);
  if (pwMsg) return NextResponse.json({ error: pwMsg }, { status: 400 });

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName } },
  });

  if (error) {
    const msg = /already registered/i.test(error.message) ? 'الإيميل ده متسجّل قبل كده. جرّب تسجّل دخول.' : error.message;
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  // لو المشروع مفعّل فيه تأكيد الإيميل، مفيش جلسة دلوقتي
  if (!data.session) return NextResponse.json({ ok: true, needsConfirm: true });

  if (school) {
    await supabase.from('profiles').update({ school }).eq('id', data.session.user.id);
  }
  return NextResponse.json({ ok: true, needsConfirm: false });
}
