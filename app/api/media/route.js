import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { resolveCurriculum } from '@/lib/retrieval';
import { lessonKey } from '@/lib/prebuild';
import { checkFile, storagePath, titleFromFile, kindOf } from '@/lib/media';

export const runtime = 'nodejs';
export const maxDuration = 60;

// ===========================================================
// مكتبة الميديا: رفع فيديو أو عرض للدرس، وقائمة الموجود.
// الرفع بيمر بخطوتين: sign (مسار + توكن) → المتصفح يرفع → confirm (صف في الجدول).
// القراءة بترجّع لينك موقّع لكل ملف عشان يفتح للمعلم.
// ===========================================================

const BUCKET = 'media';

async function context(supabase, body) {
  const subject = String(body.subject || '').trim() || null;
  const grade = String(body.grade || '').trim() || null;
  const lesson = String(body.lesson || '').trim();
  if (!lesson) return { error: 'اكتب اسم الدرس الأول.', status: 400 };
  const curriculum = await resolveCurriculum(supabase, { subject, grade, curriculumId: body.curriculumId || null });
  return {
    subject, grade, lesson,
    curriculumId: curriculum?.id || null,
    key: lessonKey(lesson),
  };
}

export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }
  const action = String(body.action || '').trim();
  const supabase = await createClient();
  const ctx = await context(supabase, body);
  if (ctx.error) return NextResponse.json({ error: ctx.error }, { status: ctx.status || 400 });

  // ---------- ١) تجهيز لينك رفع ----------
  if (action === 'sign') {
    const check = checkFile({ name: body.fileName, size: body.size, type: body.mimeType });
    if (!check.ok) return NextResponse.json({ error: check.reason }, { status: 400 });
    const path = storagePath({ userId: user.id, curriculumId: ctx.curriculumId, lessonKey: ctx.key, fileName: body.fileName });
    if (!path) return NextResponse.json({ error: 'ماحصلش تجهيز مسار الملف.' }, { status: 500 });
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path);
    if (error || !data?.token) {
      const missing = /bucket/i.test(error?.message || '');
      return NextResponse.json({
        error: missing
          ? 'مخزن الميديا لسه مش متجهز. نفّذ كتلة SQL بتاعة media_items و bucket media مرة واحدة في Supabase.'
          : `ماحصلش تجهيز لينك الرفع: ${error?.message || 'خطأ غير معروف'}`,
      }, { status: 500 });
    }
    return NextResponse.json({ action: 'sign', path, token: data.token, signedUrl: data.signedUrl || null, kind: check.kind });
  }

  // ---------- ٢) تأكيد الرفع: تسجيل الصف ----------
  if (action === 'confirm') {
    const path = String(body.path || '').trim();
    if (!path.startsWith(`${user.id}/`)) return NextResponse.json({ error: 'مسار الملف مش بتاعك.' }, { status: 403 });
    const size = Number(body.size) || 0;
    const kind = kindOf(body.fileName, body.mimeType) || String(body.kind || '');
    if (!kind) return NextResponse.json({ error: 'نوع الملف مش معروف.' }, { status: 400 });
    const row = {
      curriculum_id: ctx.curriculumId,
      lesson_key: ctx.key,
      lesson_title: ctx.lesson,
      subject: ctx.subject,
      grade: ctx.grade,
      kind,
      // اسم الملف الأصلي زي ما هو (بالعربي) هو اللي بيتحفظ ويتعرض للمستخدم
      title: String(body.title || '').trim() || String(body.fileName || '').trim() || titleFromFile(body.fileName),
      storage_path: path,
      mime_type: String(body.mimeType || '').trim() || null,
      byte_size: size || null,
      source: body.generated === true ? 'generated' : 'upload',
      uploaded_by: user.id,
    };
    const { data, error } = await supabase.from('media_items').insert(row).select('id').single();
    if (error) {
      const missing = /media_items|does not exist|schema cache/i.test(error.message || '');
      return NextResponse.json({
        error: missing
          ? 'جدول الميديا لسه مش موجود. نفّذ كتلة SQL بتاعة media_items مرة واحدة في Supabase.'
          : `الملف اترفع بس التسجيل فشل: ${error.message}`,
      }, { status: 500 });
    }
    return NextResponse.json({ action: 'confirm', id: data.id, path });
  }

  return NextResponse.json({ error: 'إجراء غير معروف' }, { status: 400 });
}

// ---------- قائمة ميديا الدرس ----------
export async function GET(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });
  const url = new URL(request.url);
  const lesson = String(url.searchParams.get('lesson') || '').trim();
  if (!lesson) return NextResponse.json({ items: [] });
  const supabase = await createClient();
  const subject = url.searchParams.get('subject');
  const grade = url.searchParams.get('grade');
  const ctx = await context(supabase, { lesson, subject, grade, curriculumId: url.searchParams.get('curriculumId') });
  if (ctx.error) return NextResponse.json({ error: ctx.error }, { status: 400 });

  let query = supabase.from('media_items')
    .select('id,title,kind,storage_path,mime_type,byte_size,source,uploaded_by,created_at,lesson_key,lesson_title')
    .eq('lesson_key', ctx.key)
    .eq('status', 'ready')
    .order('created_at', { ascending: false })
    .limit(24);
  if (ctx.curriculumId) query = query.eq('curriculum_id', ctx.curriculumId);
  const { data, error } = await query;
  if (error) {
    const missing = /media_items|does not exist|schema cache/i.test(error.message || '');
    return NextResponse.json({
      items: [],
      warning: missing ? 'جدول الميديا لسه مش موجود — نفّذ كتلة SQL مرة واحدة.' : error.message,
    });
  }
  const items = [];
  for (const row of data || []) {
    const { data: signed } = await supabase.storage.from(BUCKET).createSignedUrl(row.storage_path, 3600);
    items.push({ ...row, url: signed?.signedUrl || null, mine: row.uploaded_by === user.id });
  }
  return NextResponse.json({ items });
}

// ---------- حذف ملف من المكتبة (صاحبه أو الأدمن) ----------
export async function DELETE(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });
  const url = new URL(request.url);
  const id = String(url.searchParams.get('id') || '').trim();
  if (!id) return NextResponse.json({ error: 'مفيش ملف محدد' }, { status: 400 });
  const supabase = await createClient();
  const { data: row, error } = await supabase.from('media_items').select('id,storage_path,uploaded_by').eq('id', id).single();
  if (error || !row) return NextResponse.json({ error: 'الملف مش موجود.' }, { status: 404 });
  if (row.uploaded_by !== user.id) return NextResponse.json({ error: 'الملف ده مش بتاعك.' }, { status: 403 });
  await supabase.storage.from(BUCKET).remove([row.storage_path]);
  const { error: delErr } = await supabase.from('media_items').delete().eq('id', id);
  if (delErr) return NextResponse.json({ error: `ماحصلش الحذف: ${delErr.message}` }, { status: 500 });
  return NextResponse.json({ ok: true, id });
}
