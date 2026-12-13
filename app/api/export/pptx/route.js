import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { buildPptx, slidesFromLesson, deckFromScript } from '@/lib/export/pptx';
import { getOrCreateScript } from '@/lib/lesson-script';
import { runJSON } from '@/lib/ai';
import { slidesPrompt } from '@/lib/ai/prompts';
import { checkRateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const maxDuration = 60;

// نص مختصر من مخرج العمل، عشان النداء الواحد يبقى رخيص
function contentOf(kind, o) {
  const lines = [];
  if (kind === 'exam') {
    (o.questions || []).slice(0, 12).forEach((q, i) => {
      lines.push(`${i + 1}) ${q.text}`);
      if (q.options?.length) lines.push(`الاختيارات: ${q.options.join(' / ')}`);
      if (q.answer) lines.push(`الإجابة: ${q.answer}`);
    });
  } else if (kind === 'worksheet') {
    (o.exercises || []).slice(0, 12).forEach((e, i) => lines.push(`${i + 1}) ${e.text}`));
    if (o.instructions) lines.push(`التعليمات: ${o.instructions}`);
  } else if (kind === 'simplify') {
    ['simple', 'analogy', 'example'].forEach((k) => o[k] && lines.push(`${k}: ${o[k]}`));
  } else if (kind === 'game') {
    (o.questions || o.pairs || []).slice(0, 12).forEach((q, i) => {
      lines.push(`${i + 1}) ${q.q || `${q.left} ← ${q.right}`}`);
    });
  } else if (kind === 'lesson') {
    if (o.objectives?.length) lines.push('الأهداف: ' + o.objectives.join(' | '));
    (o.steps || []).forEach((s) => lines.push(`${s.title}: ${s.detail}`));
    if (o.activity) lines.push(`نشاط: ${o.activity.title} — ${o.activity.detail}`);
    if (o.homework) lines.push(`الواجب: ${o.homework}`);
  }
  return lines.join('\n').slice(0, 6000);
}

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

  const o = gen.output || {};
  const date = new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
  const meta = { teacher: user.fullName, school: user.school, date };

  let deck = null;

  // خطة الدرس: بنستخدم نفس نص الشرح اللي الفيديو بيستخدمه (نداء واحد للاتنين)
  // — العرض بيبقى اللي المعلم يشرح منه، والملاحظات فيها كلامه بالحرف.
  if (gen.kind === 'lesson') {
    const quota = await checkRateLimit(supabase, 'generate');
    const { slides: scriptSlides } = await getOrCreateScript(supabase, gen, { allowCache: quota.allowed });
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
    const { data } = await runJSON({
      kind: 'slides',
      prompt: slidesPrompt({
        kind: gen.kind,
        title: gen.title,
        subject: gen.subject,
        grade: gen.grade,
        content: contentOf(gen.kind, o),
      }),
      params: { title: gen.title, subject: gen.subject, grade: gen.grade },
    });
    deck = {
      title: data?.title || gen.title,
      subtitle: [gen.subject, gen.grade].filter(Boolean).join(' · '),
      slides: Array.isArray(data?.slides) ? data.slides : [],
    };
  }

  if (!deck.slides.length) {
    return NextResponse.json({ error: 'ماحصلش تجهيز سلايدات، جرّب تاني' }, { status: 500 });
  }

  const buffer = await buildPptx(deck, meta);
  const safeName = `afaq-${gen.kind}-${id.slice(0, 8)}.pptx`;
  return new Response(buffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'Content-Disposition': `attachment; filename="${safeName}"`,
      'Cache-Control': 'no-store',
    },
  });
}
