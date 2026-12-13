import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';

export const runtime = 'nodejs';

// المعلم بيفتح غرفة صف من لعبة جاهزة
export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }
  const spec = body.spec;
  if (!spec || !Array.isArray(spec.items) || !spec.items.length) {
    return NextResponse.json({ error: 'مفيش لعبة نفتحها. جهّز اللعبة الأول.' }, { status: 400 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('game_open', {
    p_spec: spec,
    p_title: body.title || spec.title || 'لعبة الدرس',
    p_subject: body.subject || null,
    p_grade: body.grade || null,
    p_generation_id: body.generationId || null,
  });
  if (error) {
    const msg = /function .*game_open/i.test(error.message)
      ? 'جدول غرف الألعاب مش متظبّط في قاعدة البيانات. شغّل آخر نسخة من supabase/schema.sql وبعدها جرّب تاني.'
      : 'ماحصلش فتح الغرفة. جرّب تاني.';
    console.error('[afaq] game_open:', error.message);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
  if (!data?.ok) return NextResponse.json({ error: 'ماحصلش فتح الغرفة. جرّب تاني.' }, { status: 500 });

  return NextResponse.json({ sessionId: data.session_id, code: data.code });
}
