import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { canCopy, kindName, previewLines } from '@/lib/library';

export const runtime = 'nodejs';

const COLS = 'id, curriculum_id, lesson_key, lesson_title, kind, status, title, payload, sources';

async function loadItem(supabase, id) {
  const { data } = await supabase.from('prebuild_items').select(COLS).eq('id', id).maybeSingle();
  return data || null;
}

// معاينة قصيرة: بنبعت أول سطور بس، مش المخرج كله
export async function GET(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  const id = new URL(request.url).searchParams.get('item');
  if (!id) return NextResponse.json({ error: 'مفيش مخرج محدد.' }, { status: 400 });

  const supabase = await createClient();
  const item = await loadItem(supabase, id);
  if (!item) return NextResponse.json({ error: 'المخرج ده مش موجود في المكتبة.' }, { status: 404 });

  return NextResponse.json({
    id: item.id,
    kind: item.kind,
    kindAr: kindName(item.kind),
    title: item.title || item.lesson_title || '',
    preview: previewLines(item.kind, item.payload || {}),
  });
}

// النسخ لشغلي: قراءة من المخزون وكتابة صف في أعماله — مفيش أي توليد ولا حصة
export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }
  const id = String(body.itemId || '').trim();
  if (!id) return NextResponse.json({ error: 'مفيش مخرج محدد.' }, { status: 400 });

  const supabase = await createClient();
  const item = await loadItem(supabase, id);
  if (!item || item.status !== 'ready') {
    return NextResponse.json({ error: 'المخرج ده مش جاهز في المكتبة.' }, { status: 404 });
  }
  if (!canCopy(item.kind)) {
    return NextResponse.json({ error: 'النوع ده مش بيتحفظ في أعمالك. جرّب خطة درس أو امتحان أو لعبة أو ورقة عمل.' }, { status: 400 });
  }

  let subject = null;
  let grade = null;
  if (item.curriculum_id) {
    const { data: cur } = await supabase
      .from('curricula')
      .select('subject, grade')
      .eq('id', item.curriculum_id)
      .maybeSingle();
    subject = cur?.subject || null;
    grade = cur?.grade || null;
  }

  const title = String(item.title || item.lesson_title || '').trim() || kindName(item.kind);
  const row = {
    user_id: user.id,
    kind: item.kind,
    title,
    subject,
    grade,
    curriculum_id: item.curriculum_id || null,
    inputs: { lesson: item.lesson_title || title, fromLibrary: item.id },
    output: item.payload || {},
    sources: item.sources || [],
    model: 'library',
  };

  let { data: saved, error } = await supabase.from('generations').insert(row).select('id').single();
  if (error && /warning/i.test(error.message)) {
    const { warning: _w, ...legacy } = row;
    ({ data: saved, error } = await supabase.from('generations').insert(legacy).select('id').single());
  }
  if (error) {
    console.error('[afaq] library copy:', error.message);
    return NextResponse.json({ error: 'ماقدرتش أحفظ النسخة في أعمالك. جرّب تاني.' }, { status: 500 });
  }

  return NextResponse.json({ id: saved?.id || null, title, kind: item.kind, kindAr: kindName(item.kind), free: true });
}
