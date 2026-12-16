import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { normalizeSchool, schoolError } from '@/lib/school';

export const runtime = 'nodejs';

// اسم المدرسة بيتحفظ في بروفايل المعلم، وبيظهر تلقائي في أي ورقة A4
export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }

  const school = normalizeSchool(body.school);
  const bad = schoolError(school);
  if (bad) return NextResponse.json({ error: bad }, { status: 400 });

  const supabase = await createClient();
  const { error } = await supabase.from('profiles').update({ school }).eq('id', user.id);
  if (error) {
    console.error('[afaq] school save:', error.message);
    return NextResponse.json({ error: 'ماقدرتش أحفظ اسم المدرسة. جرّب تاني.' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, school });
}
