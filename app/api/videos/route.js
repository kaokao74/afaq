import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { parseVideoUrl } from '@/lib/video';

export const runtime = 'nodejs';

// إضافة فيديو لدرس
export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }

  const title = String(body.title || '').trim();
  const lesson = String(body.lesson || '').trim();
  const url = String(body.url || '').trim();

  if (!title) return NextResponse.json({ error: 'اكتب اسم الفيديو' }, { status: 400 });
  if (!lesson) return NextResponse.json({ error: 'اكتب الدرس أو الموضوع' }, { status: 400 });

  const parsed = parseVideoUrl(url);
  if (parsed.error) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('lesson_videos')
    .insert({
      user_id: user.id,
      title,
      lesson,
      subject: body.subject || null,
      grade: body.grade || null,
      curriculum_id: body.curriculumId || null,
      provider: parsed.provider,
      video_key: parsed.video_key,
    })
    .select('id')
    .single();

  if (error) return NextResponse.json({ error: 'ماحصلش حفظ الفيديو: ' + error.message }, { status: 500 });
  return NextResponse.json({ id: data.id, provider: parsed.provider });
}

// حذف فيديو (صاحبه أو الأدمن — الحماية الحقيقية في RLS)
export async function DELETE(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  const id = new URL(request.url).searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'مفيش id' }, { status: 400 });

  const supabase = await createClient();
  const { data: row } = await supabase.from('lesson_videos').select('user_id').eq('id', id).maybeSingle();
  if (!row) return NextResponse.json({ error: 'الفيديو مش موجود' }, { status: 404 });
  if (user.role !== 'admin' && row.user_id !== user.id) {
    return NextResponse.json({ error: 'الفيديو ده مش بتاعك' }, { status: 403 });
  }

  const { error } = await supabase.from('lesson_videos').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ deleted: true });
}
