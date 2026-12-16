import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { searchCurriculum } from '@/lib/retrieval';
import { contentHash, specHash, specFor, lessonKey } from '@/lib/prebuild';
import { validateBundle, errorLine, BUNDLE_VERSION } from '@/lib/bundle';

export const runtime = 'nodejs';
export const maxDuration = 60;

// ===========================================================
// استيراد حزمة جاهزة (JSON) من صفحة الإدارة.
// ١) تحقق كامل — أي خطأ: مفيش أي كتابة، والأخطاء بالعربي بالحقل
// ٢) ملخص: دروس، مخرجات، أنواع، وإيه اللي هايتكتب فوقه
// ٣) كتابة واحدة في معاملة (دالة prebuild_import)
// أقصى حجم: ٤ ميجا (حد Vercel للطلب ٤.٥ ميجا)
// ===========================================================

const MAX_BYTES = 4 * 1024 * 1024;

async function readBundle(request) {
  const type = request.headers.get('content-type') || '';
  if (type.includes('application/json')) {
    const raw = await request.text();
    if (raw.length > MAX_BYTES) return { error: 'الملف أكبر من ٤ ميجا. قسّمه على أكتر من حزمة.' };
    try { return { bundle: JSON.parse(raw) }; } catch { return { error: 'الملف مش JSON صالح.' }; }
  }
  // multipart: ملف .json مرفوع
  const form = await request.formData();
  const file = form.get('file');
  const curriculum = String(form.get('curriculum') || '');
  const dryRun = String(form.get('dryRun') || '') === '1';
  if (!file || typeof file === 'string') return { error: 'مفيش ملف مرفوع.' };
  if (file.size > MAX_BYTES) return { error: 'الملف أكبر من ٤ ميجا. قسّمه على أكتر من حزمة.' };
  const raw = await file.text();
  try { return { bundle: JSON.parse(raw), curriculum, dryRun } } catch { return { error: 'الملف مش JSON صالح.' }; }
}

export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let payload;
  try { payload = await readBundle(request); } catch { return NextResponse.json({ error: 'ماحصلش قراءة الملف.' }, { status: 400 }); }
  if (payload.error) return NextResponse.json({ error: payload.error }, { status: 400 });

  const bundle = payload.bundle;
  const supabase = await createClient();

  let curriculumId = payload.curriculum || '';
  if (!curriculumId) {
    const url = new URL(request.url);
    curriculumId = url.searchParams.get('curriculum') || '';
  }
  if (!curriculumId) return NextResponse.json({ error: 'اختار المنهج اللي هتستورد عليه الأول.' }, { status: 400 });

  const { data: curriculum } = await supabase
    .from('curricula')
    .select('id, title, subject, grade, status, page_count')
    .eq('id', curriculumId)
    .maybeSingle();
  if (!curriculum) return NextResponse.json({ error: 'المنهج مش موجود.' }, { status: 404 });
  if (curriculum.status !== 'indexed') {
    return NextResponse.json({
      error: 'المنهج لسه مافيهوش صفحات مفهرسة، والاستيراد محتاج الكتاب متفهرس الأول عشان يحسب بصمة المحتوى.',
    }, { status: 409 });
  }

  // ---------- ١) تحقق ----------
  const check = validateBundle(bundle);
  if (!check.ok) {
    return NextResponse.json({
      ok: false,
      stage: 'validate',
      version: BUNDLE_VERSION,
      errors: check.errors.map((e) => ({ ...e, line: errorLine(e) })),
      error: `الحزمة فيها ${check.errors.length} مشكلة، ومفيش أي حاجة اتكتبت.`,
    }, { status: 422 });
  }

  // المنهج في الحزمة لازم يطابق المنهج المختار
  const norm = (v) => String(v || '').trim();
  if (norm(bundle.curriculum.subject) !== norm(curriculum.subject) || norm(bundle.curriculum.grade) !== norm(curriculum.grade)) {
    return NextResponse.json({
      ok: false, stage: 'validate',
      errors: [{
        field: 'curriculum',
        line: `الحزمة لـ«${norm(bundle.curriculum.subject)} — ${norm(bundle.curriculum.grade)}» والمنهج المختار «${curriculum.subject} — ${curriculum.grade}».`,
      }],
      error: 'الحزمة مش لنفس المنهج. مفيش أي حاجة اتكتبت.',
    }, { status: 422 });
  }

  // ---------- ٢) تجهيز الصفوف + البصمات + الملخص ----------
  const lessons = [];
  const items = [];
  const perLesson = [];

  for (const lesson of check.normalized) {
    const pages = await searchCurriculum(supabase, { curriculumId, query: lesson.title, limit: 5 });
    if (!pages.length) {
      return NextResponse.json({
        ok: false, stage: 'validate',
        errors: [{
          lesson: lesson.title, field: 'title',
          line: `الدرس «${lesson.title}»: مالوش أي صفحة في الكتاب المفهرس، فمش هينفع يتخدم. راجع اسم الدرس زي ما هو في الكتاب.`,
        }],
        error: 'فيه دروس مش موجودة في الكتاب. مفيش أي حاجة اتكتبت.',
      }, { status: 422 });
    }
    const hash = contentHash(pages);
    lessons.push({ title: lesson.title, lesson_key: lesson.lesson_key, page_from: lesson.page_from, page_to: lesson.page_to });
    const kinds = [];
    for (const [kind, item] of Object.entries(lesson.items)) {
      items.push({
        lesson_key: lesson.lesson_key,
        lesson_title: lesson.title,
        kind,
        content_hash: hash,
        spec_hash: specHash(specFor(kind, item.spec || {})),
        payload: item.payload,
        title: item.payload?.title || lesson.title,
      });
      kinds.push(kind);
    }
    perLesson.push({ title: lesson.title, lesson_key: lesson.lesson_key, kinds, pages: pages.length });
  }

  // إيه اللي هايتكتب فوقه؟
  const { data: existing } = await supabase
    .from('prebuild_items')
    .select('lesson_key, kind, content_hash, spec_hash, status')
    .eq('curriculum_id', curriculumId);
  const have = new Set((existing || [])
    .filter((r) => r.status === 'ready')
    .map((r) => `${r.lesson_key}|${r.kind}|${r.content_hash}|${r.spec_hash}`));
  const overwrite = items.filter((it) => have.has(`${it.lesson_key}|${it.kind}|${it.content_hash}|${it.spec_hash}`));
  const news = items.filter((it) => !have.has(`${it.lesson_key}|${it.kind}|${it.content_hash}|${it.spec_hash}`));

  const summary = {
    curriculum: { id: curriculum.id, title: curriculum.title, subject: curriculum.subject, grade: curriculum.grade },
    lessons: lessons.length,
    items: items.length,
    by_kind: check.summary.by_kind,
    new_items: news.length,
    overwrite_items: overwrite.length,
    overwrite_lessons: [...new Set(overwrite.map((o) => o.lesson_title))],
    per_lesson: perLesson,
    bytes: JSON.stringify(bundle).length,
  };

  if (payload.dryRun) {
    return NextResponse.json({ ok: true, stage: 'summary', summary });
  }

  // ---------- ٣) كتابة واحدة ----------
  const { data: done, error } = await supabase.rpc('prebuild_import', {
    p_curriculum: curriculumId,
    p_lessons: lessons,
    p_items: items,
  });
  if (error || !done?.ok) {
    return NextResponse.json({
      ok: false, stage: 'write',
      error: 'ماحصلش الاستيراد: ' + (error?.message || done?.reason || 'خطأ غير معروف')
        + ' — لو الرسالة فيها صلاحيات، شغّل آخر نسخة من supabase/schema.sql (القسم 18).',
    }, { status: 500 });
  }

  return NextResponse.json({
    ok: true, stage: 'done',
    summary,
    written: { lessons: done.lessons, items: done.items, overwritten: done.overwritten },
  });
}

// ---------- مسح ----------
export async function DELETE(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  const url = new URL(request.url);
  const id = url.searchParams.get('id');
  const curriculumId = url.searchParams.get('curriculum');
  const lesson = url.searchParams.get('lesson');
  const supabase = await createClient();

  if (id) {
    const { data, error } = await supabase.rpc('prebuild_delete_item', { p_id: id });
    if (error || !data?.ok) {
      return NextResponse.json({ error: 'ماحصلش المسح: ' + (error?.message || data?.reason || '') }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  }

  if (curriculumId && lesson) {
    const { data, error } = await supabase.rpc('prebuild_delete_lesson', {
      p_curriculum: curriculumId, p_lesson_key: lesson,
    });
    if (error || !data?.ok) {
      return NextResponse.json({ error: 'ماحصلش المسح: ' + (error?.message || data?.reason || '') }, { status: 500 });
    }
    return NextResponse.json({ ok: true, deleted: data.deleted });
  }

  return NextResponse.json({ error: 'حدد العنصر أو الدرس اللي عايز تمسحه.' }, { status: 400 });
}
