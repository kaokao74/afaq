import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { resolveCurriculum, searchCurriculum } from '@/lib/retrieval';
import { requireChat, unavailableBody } from '@/lib/ai/guard';
import { videoSummaryPrompt } from '@/lib/ai/prompts';

export const runtime = 'nodejs';
export const maxDuration = 60;

// ملخص الدرس جنب الفيديو — من نفس استرجاع المنهج
export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }

  const lesson = String(body.lesson || '').trim();
  if (!lesson) return NextResponse.json({ error: 'مفيش درس' }, { status: 400 });

  const supabase = await createClient();
  const curriculum = await resolveCurriculum(supabase, {
    subject: body.subject,
    grade: body.grade,
    curriculumId: body.curriculumId,
  });

  if (!curriculum) {
    return NextResponse.json({
      summary: null,
      sources: [],
      note: 'مفيش منهج مفهرس للمادة والصف دول، فمفيش ملخص من المنهج. ارفع المنهج من صفحة المناهج وهيبقى فيه ملخص هنا.',
    });
  }

  const pages = await searchCurriculum(supabase, {
    curriculumId: curriculum.id,
    query: lesson,
    limit: 4,
  });

  const ctx = {
    pages: pages.map((p) => ({ ...p, curriculum_title: curriculum.title })),
    curriculum_title: curriculum.title,
  };

  let result;
  try {
    result = await requireChat({
      prompt: videoSummaryPrompt({ lesson, subject: curriculum.subject, grade: curriculum.grade, ctx }),
      params: { question: lesson, subject: curriculum.subject, grade: curriculum.grade, ctx },
    });
  } catch (e) {
    if (e.code === 'ai_unavailable') return NextResponse.json(unavailableBody(e), { status: 503 });
    throw e;
  }

  return NextResponse.json({
    summary: result.text,
    sources: pages.map((p) => ({ page: p.page_number, subject: curriculum.subject, grade: curriculum.grade })),
    curriculum: { id: curriculum.id, title: curriculum.title },
    warning: result.warning,
  });
}
