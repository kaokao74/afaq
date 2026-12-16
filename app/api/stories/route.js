import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { requireJSON, unavailableBody, looksLikeDemoPayload } from '@/lib/ai/guard';
import { storyPrompt } from '@/lib/ai/prompts';
import { checkRateLimit, refundRateLimit } from '@/lib/rate-limit';
import { resolveCurriculum, searchCurriculum } from '@/lib/retrieval';
import { lessonKey, contentHash, getPrepared, savePrepared, resolveStory } from '@/lib/prebuild';
import { normalizeStory } from '@/lib/story-depth';

export const runtime = 'nodejs';
export const maxDuration = 60;

const SCENES = ['sun', 'tree', 'river', 'house', 'bird', 'moon', 'school', 'market', 'mountain', 'sea', 'rain', 'star'];

export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }
  const topic = String(body.topic || '').trim();
  if (!topic) return NextResponse.json({ error: 'اكتب موضوع الحكاية الأول.' }, { status: 400 });

  const supabase = await createClient();

  // ---------- الأول: حكاية جاهزة ----------
  // ١) منهج الطلب نفسه بنفس بصمة المحتوى
  // ٢) لو مالقيناش: نفس مفتاح الدرس في أي منهج (الحكاية بتتطلب بمادة
  //    وصف من إعدادات المعلم، والدرس ممكن يكون متجهز تحت منهج تاني)
  const found = await resolveStory(supabase, {
    topic,
    subject: body.subject || null,
    grade: body.grade || null,
    resolveCurriculum,
    searchCurriculum,
  });
  const curriculum = found.curriculum;
  const storyKey = found.key;
  const storyHash = found.hash;
  if (found.story) {
    return NextResponse.json({
      story: found.story, cached: true, prebuilt: true, source: found.source,
    });
  }

  const quota = await checkRateLimit(supabase, 'generate');
  if (!quota.allowed) return NextResponse.json({ error: quota.message, reason: quota.reason }, { status: 429 });

  let data;
  let warning = null;
  try {
    const r = await requireJSON({
      kind: 'story',
      prompt: storyPrompt({ topic, subject: body.subject || null, grade: body.grade || null }),
      params: { topic, subject: body.subject, grade: body.grade },
    });
    data = r.data;
    warning = r.warning || null;
  } catch (e) {
    await refundRateLimit(supabase, 'generate');
    if (e.code === 'ai_unavailable') return NextResponse.json(unavailableBody(e), { status: 503 });
    throw e;
  }

  const depth = normalizeStory({ ...data, title: data?.title || topic });
  const scenes = depth.scenes.slice(0, 8);

  if (!scenes.length) {
    await refundRateLimit(supabase, 'generate');
    return NextResponse.json({
      error: warning || 'ماحصلش تجهيز الحكاية. جرّب تاني أو غيّر الموضوع.',
    }, { status: 502 });
  }

  const story = { title: depth.title || topic, moral: depth.moral, scenes };
  if (!depth.complete) {
    const missing = scenes.filter((s) => !s.ask || !s.answer).length;
    const line = `فيه ${missing} مشهد من غير سؤال تقييم. الحكاية اتحفظت، وتقدر تولّدها تاني عشان تكتمل.`;
    warning = warning ? `${warning} ${line}` : line;
  }

  let prebuilt = false;
  if (storyKey && storyHash) {
    const put = await savePrepared(supabase, {
      curriculumId: curriculum.id, lessonKey: storyKey, lessonTitle: topic,
      kind: 'story', hash: storyHash, payload: story, title: story.title, model: 'story',
    });
    prebuilt = Boolean(put?.ok);
  }

  return NextResponse.json({ story, warning: warning || null, prebuilt });
}
