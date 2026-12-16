import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { buildPptx, slidesFromLesson, deckFromScript } from '@/lib/export/pptx';
import { buildDeck } from '@/lib/deck';
import { normalizeGeneration } from '@/lib/questions';
import { getOrCreateScript } from '@/lib/lesson-script';
import { requireJSON, unavailableBody } from '@/lib/ai/guard';
import { slidesPrompt } from '@/lib/ai/prompts';
import { checkRateLimit } from '@/lib/rate-limit';
import { contentOf } from '@/lib/deck-content';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET(request) {
  const id = new URL(request.url).searchParams.get('id');
  if (!id) return new Response('مفيش id', { status: 400 });

  const user = await getCurrentUser();
  if (!user) return new Response('مش مسجل دخول', { status: 401 });

  const supabase = await createClient();
  const { data: gen } = await supabase
    .from('generations')
    .select('id, kind, title, subject, grade, output, user_id, curriculum_id')
    .eq('id', id)
    .maybeSingle();
  if (!gen) return new Response('المخرج مش موجود', { status: 404 });
  const norm = normalizeGeneration(gen);

  const o = norm.output || {};
  const date = new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
  const meta = { teacher: user.fullName, school: user.school, date };

  let deck = null;

  // خطة الدرس: بنستخدم نفس نص الشرح اللي الفيديو بيستخدمه (نداء واحد للاتنين)
  // — العرض بيبقى اللي المعلم يشرح منه، والملاحظات فيها كلامه بالحرف.
  if (gen.kind === 'lesson') {
    const quota = await checkRateLimit(supabase, 'generate');
    let scriptSlides = null;
    try {
      ({ slides: scriptSlides } = await getOrCreateScript(supabase, gen, { allowCache: quota.allowed }));
    } catch (e) {
      if (e.code === 'ai_unavailable') return NextResponse.json(unavailableBody(e), { status: 503 });
      throw e;
    }
    if (scriptSlides?.length) {
      deck = deckFromScript(scriptSlides, { title: gen.title, subject: gen.subject, grade: gen.grade });
    }
  }

  if (!deck || !deck.slides.length) {
    // باقي الأنواع: نداء موديل واحد لكل نص السلايدات
    const quota = await checkRateLimit(supabase, 'generate');
    if (!quota.allowed) {
      return NextResponse.json({ error: quota.message, reason: quota.reason }, { status: 429 });
    }
    let data;
    try {
      ({ data } = await requireJSON({
      kind: 'slides',
      prompt: slidesPrompt({
        kind: gen.kind,
        title: gen.title,
        subject: gen.subject,
        grade: gen.grade,
        content: contentOf(gen.kind, o),
      }),
      params: { title: gen.title, subject: gen.subject, grade: gen.grade },
      }));
    } catch (e) {
      if (e.code === 'ai_unavailable') return NextResponse.json(unavailableBody(e), { status: 503 });
      throw e;
    }
    deck = {
      title: data?.title || gen.title,
      subtitle: [gen.subject, gen.grade].filter(Boolean).join(' · '),
      slides: Array.isArray(data?.slides) ? data.slides : [],
    };
  }

  if (!deck.slides.length) {
    return NextResponse.json({ error: 'ماحصلش تجهيز سلايدات، جرّب تاني' }, { status: 500 });
  }

  const full = buildDeck({
    title: deck.title || gen.title,
    subject: gen.subject, grade: gen.grade,
    teacher: meta.teacher, school: meta.school, date: meta.date,
    sections: (deck.slides || []).map((sl) => ({ title: sl.title, bullets: sl.bullets, notes: sl.notes })),
  });

  const buffer = await buildPptx(full, meta);
  const safeName = `afaq-${gen.kind}-${id.slice(0, 8)}.pptx`;
  return new Response(buffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'Content-Disposition': `attachment; filename="${safeName}"`,
      'Cache-Control': 'no-store',
    },
  });
}
