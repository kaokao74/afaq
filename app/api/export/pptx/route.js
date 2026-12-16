import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { buildPptx, slidesFromLesson, deckFromScript } from '@/lib/export/pptx';
import { localSections } from '@/lib/export/slides-local';
import { lessonKey, contentHash, getPrepared } from '@/lib/prebuild';
import { searchCurriculum } from '@/lib/retrieval';
import { looksLikeDemoPayload } from '@/lib/ai/demo-detect';
import { buildDeck } from '@/lib/deck';
import { normalizeGeneration } from '@/lib/questions';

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
    .select('id, kind, title, subject, grade, output, user_id, curriculum_id, inputs')
    .eq('id', id)
    .maybeSingle();
  if (!gen) return new Response('المخرج مش موجود', { status: 404 });
  const norm = normalizeGeneration(gen);

  const o = norm.output || {};
  const date = new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
  const meta = { teacher: user.fullName, school: user.school, date };

  // ===========================================================
  // التصدير مش توليد: مفيش أي نداء للموديل هنا خالص.
  // ١) عرض متجهز في المخزن لنفس الدرس (لو موجود)
  // ٢) نص شرح متخزن من قبل (كاش فقط، مش بنولّد)
  // ٣) شرائح مبنية من نص المخرج نفسه — مجانية وفورية
  // ===========================================================
  let sections = null;

  if (gen.curriculum_id) {
    try {
      const key = lessonKey(gen.inputs?.lesson || gen.title || '');
      const srcPages = await searchCurriculum(supabase, { curriculumId: gen.curriculum_id, query: gen.inputs?.lesson || gen.title || '', limit: 5 });
      const prepared = await getPrepared(supabase, {
        curriculumId: gen.curriculum_id, lessonKey: key, kind: 'deck', hash: contentHash(srcPages),
      });
      if (prepared?.payload?.slides?.length) {
        sections = prepared.payload.slides.map((sl) => ({ title: sl.title, bullets: sl.bullets, notes: sl.notes }));
      }
    } catch (e) {
      console.error('[afaq] pptx prepared lookup:', e.message);
    }
  }

  if (!sections && gen.kind === 'lesson') {
    // كاش نص الشرح بس — لو مش موجود، مبنولّدش
    const { data: cachedScript } = await supabase
      .from('lesson_scripts')
      .select('slides')
      .eq('generation_id', gen.id)
      .maybeSingle();
    const slides = cachedScript?.slides;
    if (Array.isArray(slides) && slides.length && !looksLikeDemoPayload(slides)) {
      const fromScript = deckFromScript(slides, { title: gen.title, subject: gen.subject, grade: gen.grade });
      if (fromScript?.slides?.length) {
        sections = fromScript.slides.map((sl) => ({ title: sl.title, bullets: sl.bullets, notes: sl.notes }));
      }
    }
  }

  if (!sections || !sections.length) {
    sections = localSections({ kind: gen.kind, output: o, title: gen.title, subject: gen.subject, grade: gen.grade });
  }

  const deck = { title: gen.title, slides: sections };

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
