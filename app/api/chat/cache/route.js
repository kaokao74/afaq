import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';

export const runtime = 'nodejs';

// مسح كاش الإجابات: كله، أو لمادة/صف/منهج معين
export async function DELETE(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  const url = new URL(request.url);
  const subject = url.searchParams.get('subject');
  const grade = url.searchParams.get('grade');
  const curriculumId = url.searchParams.get('curriculumId');

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('chat_cache_clear', {
    p_subject: subject || null,
    p_grade: grade || null,
    p_curriculum_id: curriculumId || null,
  });

  if (error) {
    return NextResponse.json({
      error: 'ماحصلش مسح الكاش',
      action: /does not exist|PGRST202|schema cache/i.test(`${error.code} ${error.message}`)
        ? 'شغّل supabase/schema.sql كاملة — دالة المسح ناقصة.'
        : '',
      code: error.code || null,
      raw: String(error.message || '').slice(0, 200),
    }, { status: 502 });
  }

  return NextResponse.json({ ok: true, deleted: data ?? 0 });
}

// عدّاد سريع
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  const supabase = await createClient();
  const { count, error } = await supabase
    .from('chat_answer_cache')
    .select('id', { count: 'exact', head: true });

  if (error) {
    return NextResponse.json({
      ok: false,
      error: 'جدول الكاش مش موجود',
      action: 'شغّل supabase/schema.sql كاملة.',
      code: error.code || null,
    });
  }
  return NextResponse.json({ ok: true, entries: count ?? 0 });
}
