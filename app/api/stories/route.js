import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { runJSON } from '@/lib/ai';
import { storyPrompt } from '@/lib/ai/prompts';
import { checkRateLimit } from '@/lib/rate-limit';
import { resolveCurriculum, searchCurriculum } from '@/lib/retrieval';
import { lessonKey, contentHash, getPrepared, savePrepared } from '@/lib/prebuild';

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
  // للحكاية مفتاحها الخاص (موضوع حر مش درس بالضرورة)، بس بتتخزن تحت
  // المنهج اللي الموضوع بتاعه عشان التغطية تبان في مكان واحد
  const curriculum = await resolveCurriculum(supabase, { subject: body.subject || null, grade: body.grade || null });
  let storyKey = null;
  let storyHash = null;
  if (curriculum) {
    storyKey = lessonKey(topic);
    const pages = await searchCurriculum(supabase, { curriculumId: curriculum.id, query: topic, limit: 5 });
    storyHash = contentHash(pages);
    const prepared = await getPrepared(supabase, {
      curriculumId: curriculum.id, lessonKey: storyKey, kind: 'story', hash: storyHash,
    });
    if (prepared?.payload?.scenes?.length) {
      return NextResponse.json({
        story: prepared.payload, cached: true, prebuilt: true, preparedAt: prepared.createdAt,
      });
    }
  }

  const quota = await checkRateLimit(supabase, 'generate');
  if (!quota.allowed) return NextResponse.json({ error: quota.message, reason: quota.reason }, { status: 429 });

  const { data, warning } = await runJSON({
    kind: 'story',
    prompt: storyPrompt({ topic, subject: body.subject || null, grade: body.grade || null }),
    params: { topic, subject: body.subject, grade: body.grade },
  });

  const raw = Array.isArray(data?.scenes) ? data.scenes : [];
  const scenes = raw
    .map((s) => ({
      text: String(s?.text || '').trim(),
      scene: SCENES.includes(String(s?.scene || '')) ? String(s.scene) : 'sun',
    }))
    .filter((s) => s.text)
    .slice(0, 8);

  if (!scenes.length) {
    return NextResponse.json({
      error: warning || 'ماحصلش تجهيز الحكاية. جرّب تاني أو غيّر الموضوع.',
    }, { status: 502 });
  }

  const story = { title: String(data?.title || topic).trim(), moral: String(data?.moral || '').trim(), scenes };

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
