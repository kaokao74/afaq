import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { resolveCurriculum, searchCurriculum } from '@/lib/retrieval';
import { lessonKey, contentHash, getPrepared } from '@/lib/prebuild';
import { LESSON_KINDS, lessonStatus } from '@/lib/lesson-status';
import { toolFor } from '@/lib/subject-tools';

export const runtime = 'nodejs';
export const maxDuration = 30;

// حالة درس من الخريطة: إيه الجاهز وإيه الناقص، من غير أي توليد
export async function GET(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  const url = new URL(request.url);
  const lesson = String(url.searchParams.get('lesson') || '').trim();
  if (!lesson) return NextResponse.json({ error: 'اكتب اسم الدرس' }, { status: 400 });
  const subject = url.searchParams.get('subject') || null;
  const grade = url.searchParams.get('grade') || null;

  const supabase = await createClient();
  const curriculum = await resolveCurriculum(supabase, { subject, grade, curriculumId: url.searchParams.get('curriculumId') || null });
  if (!curriculum) {
    return NextResponse.json({ error: 'مفيش منهج مفهرس للمادة والصف دول.', reason: 'no_curriculum' }, { status: 409 });
  }

  const pages = await searchCurriculum(supabase, { curriculumId: curriculum.id, query: lesson, limit: 4 });
  const key = lessonKey(lesson);
  const hash = contentHash(pages);

  const kinds = {};
  for (const k of LESSON_KINDS) {
    const hit = await getPrepared(supabase, { curriculumId: curriculum.id, lessonKey: key, kind: k.key, hash, spec: null });
    if (hit) {
      const p = hit.payload || {};
      const count = Array.isArray(p.questions) ? p.questions.length
        : Array.isArray(p.exercises) ? p.exercises.length
        : Array.isArray(p.slides) ? p.slides.length
        : Array.isArray(p.scenes) ? p.scenes.length
        : 1;
      kinds[k.key] = { ready: true, count };
    }
  }

  let media = 0;
  const { data: mediaRows, error: mediaErr } = await supabase
    .from('media_items')
    .select('id')
    .eq('lesson_key', key)
    .eq('status', 'ready')
    .limit(50);
  if (!mediaErr && Array.isArray(mediaRows)) media = mediaRows.length;

  const tool = toolFor({ subject: curriculum.subject || subject, lesson });
  const status = lessonStatus({ kinds, media, hasTool: Boolean(tool), toolLabel: tool?.label || '' });

  return NextResponse.json({
    lesson,
    subject: curriculum.subject || subject,
    grade: curriculum.grade || grade,
    lessonKey: key,
    hasPages: pages.length > 0,
    ...status,
    toolId: tool?.id || null,
    sqlMissing: Boolean(mediaErr && /media_items|does not exist|schema cache/i.test(mediaErr.message || '')),
  });
}
