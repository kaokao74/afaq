import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { runJSON } from '@/lib/ai';
import { storyPrompt } from '@/lib/ai/prompts';
import { checkRateLimit } from '@/lib/rate-limit';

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

  return NextResponse.json({
    story: { title: String(data?.title || topic).trim(), moral: String(data?.moral || '').trim(), scenes },
    warning: warning || null,
  });
}
