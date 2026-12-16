import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { resolveCurriculum, searchCurriculum } from '@/lib/retrieval';
import { requireJSON, unavailableBody, looksLikeDemoPayload } from '@/lib/ai/guard';
import { slidesPrompt, teachingScriptPrompt } from '@/lib/ai/prompts';
import { getOrCreateScript, normalizeScript } from '@/lib/lesson-script';
import { deckFromScript } from '@/lib/export/pptx';
import { buildDeck } from '@/lib/deck';
import { contentOf } from '@/lib/deck-content';
import { checkRateLimit } from '@/lib/rate-limit';
import { lessonKey, contentHash, getPrepared, savePrepared } from '@/lib/prebuild';

export const runtime = 'nodejs';
export const maxDuration = 60;

// ===========================================================
// تجهيز عرض PowerPoint من درس محفوظ، أو من مادة+صف+موضوع جديد
// الدرس المحفوظ بياخد نفس نص الشرح بتاع الفيديو (كاش) — مفيش نداء زيادة
// ===========================================================
export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }
  // force = تجديد العرض من جديد (من غير ما ياخد النسخة المخزنة)
  const force = Boolean(body.force);

  const supabase = await createClient();
  const date = new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
  const meta = { teacher: user.fullName, school: user.school, date };

  // ---------- (١) من عمل محفوظ ----------
  if (body.generationId) {
    const { data: gen } = await supabase
      .from('generations')
      .select('id, kind, title, subject, grade, output, user_id, curriculum_id, inputs')
      .eq('id', body.generationId)
      .maybeSingle();
    if (!gen) return NextResponse.json({ error: 'العمل ده مش موجود في أعمالك.' }, { status: 404 });

    // ---------- الأول: عرض جاهز من التجهيز المسبق ----------
    // بنخزن السلايدات نفسها مش الملف، لأن اسم المعلم والمدرسة بيتطبعوا
    // وقت التحميل — معلم تاني بياخد نفس المحتوى باسمه
    let deckKey = null;
    let deckHash = null;
    const lessonName = gen.inputs?.lesson || gen.title;
    if (!force && gen.curriculum_id && lessonName) {
      deckKey = lessonKey(lessonName);
      const srcPages = await searchCurriculum(supabase, { curriculumId: gen.curriculum_id, query: lessonName, limit: 5 });
      deckHash = contentHash(srcPages);
      const prepared = await getPrepared(supabase, {
        curriculumId: gen.curriculum_id, lessonKey: deckKey, kind: 'deck', hash: deckHash,
      });
      const saved = prepared?.payload;
      if (saved?.slides?.length) {
        const cachedDeck = buildDeck({
          title: saved.title || gen.title,
          subject: gen.subject, grade: gen.grade,
          teacher: meta.teacher, school: meta.school, date: meta.date,
          sections: saved.slides,
        });
        return NextResponse.json({
          deck: cachedDeck, meta, cached: true, prebuilt: true,
          preparedAt: prepared.createdAt, source: 'prebuilt',
        });
      }
    }

    const quota = await checkRateLimit(supabase, 'generate');
    let deck = null;
    let cached = false;

    if (gen.kind === 'lesson') {
      const { slides, cached: wasCached } = await getOrCreateScript(supabase, gen, { allowCache: quota.allowed && !force });
      cached = Boolean(wasCached);
      if (slides?.length) deck = deckFromScript(slides, { title: gen.title, subject: gen.subject, grade: gen.grade });
    }

    if (!deck?.slides?.length) {
      if (!quota.allowed) return NextResponse.json({ error: quota.message, reason: quota.reason }, { status: 429 });
      let data;
      try {
        ({ data } = await requireJSON({
          kind: 'slides',
          prompt: slidesPrompt({
            kind: gen.kind,
            title: gen.title,
            subject: gen.subject,
            grade: gen.grade,
            content: contentOf(gen.kind, gen.output || {}),
          }),
          params: { title: gen.title, subject: gen.subject, grade: gen.grade },
        }));
      } catch (e) {
        // مفيش سلايدات حقيقية: بنقولها، ومش بنبني قالب ونقدمه كأنه الدرس
        if (e.code === 'ai_unavailable') return NextResponse.json(unavailableBody(e), { status: 503 });
        throw e;
      }
      deck = {
        title: data?.title || gen.title,
        subtitle: [gen.subject, gen.grade].filter(Boolean).join(' · '),
        slides: Array.isArray(data?.slides) ? data.slides : [],
      };
    }

    if (!deck?.slides?.length) {
      return NextResponse.json({ error: 'ماحصلش تجهيز السلايدات، جرّب تاني.' }, { status: 502 });
    }

    const sections = (deck.slides || []).map((sl) => ({ title: sl.title, bullets: sl.bullets, notes: sl.notes }));

    deck = buildDeck({
      title: deck.title || gen.title,
      subject: gen.subject, grade: gen.grade,
      teacher: meta.teacher, school: meta.school, date: meta.date,
      sections,
    });

    // بنخزن السلايدات للجميع — كل معلم بيطبع اسمه وقت التحميل
    let prebuilt = false;
    const deckPayload = { title: deck.title || lessonName, slides: sections };
    // قالب تجريبي ميتخزنش في المخزن المشترك — كان بيتبعت لكل مدرس لنفس الدرس
    if (deckKey && deckHash && !looksLikeDemoPayload(deckPayload)) {
      const put = await savePrepared(supabase, {
        curriculumId: gen.curriculum_id, lessonKey: deckKey, lessonTitle: lessonName,
        kind: 'deck', hash: deckHash,
        payload: deckPayload,
        title: lessonName, model: 'deck',
      });
      prebuilt = Boolean(put?.ok);
    }

    return NextResponse.json({ deck, meta, cached, prebuilt, source: 'saved' });
  }

  // ---------- (٢) من موضوع جديد ----------
  const lesson = String(body.lesson || '').trim();
  const subject = String(body.subject || '').trim() || null;
  const grade = String(body.grade || '').trim() || null;
  if (!lesson) return NextResponse.json({ error: 'اكتب اسم الدرس الأول.' }, { status: 400 });

  const curriculum = await resolveCurriculum(supabase, { subject, grade });
  const pages = curriculum
    ? await searchCurriculum(supabase, { curriculumId: curriculum.id, query: lesson, limit: 4 })
    : [];
  if (!curriculum || !pages.length) {
    return NextResponse.json({
      error: `مالقيتش منهج مفهرس لـ${subject || 'المادة'} — ${grade || 'الصف'} ده. ارفع كتاب المادة من «المناهج» الأول، وبعدها العرض هيتبني من الكتاب.`,
      reason: 'no_curriculum',
    }, { status: 409 });
  }

  const quota = await checkRateLimit(supabase, 'generate');
  if (!quota.allowed) return NextResponse.json({ error: quota.message, reason: quota.reason }, { status: 429 });

  const ctx = { pages: pages.map((p) => ({ ...p, curriculum_title: curriculum.title })) };
  const { data } = await runJSON({
    kind: 'script',
    prompt: teachingScriptPrompt({ lesson, subject, grade, plan: {}, ctx }),
    params: { lesson, subject, grade },
  });

  const slides = normalizeScript(data, { title: lesson, subject, grade });
  if (!slides) return NextResponse.json({ error: 'ماحصلش تجهيز السلايدات، جرّب تاني.' }, { status: 502 });

  const raw = deckFromScript(slides, { title: lesson, subject, grade });
  const deck = buildDeck({
    title: raw.title || lesson, subject, grade,
    teacher: meta.teacher, school: meta.school, date: meta.date,
    sections: (raw.slides || []).map((sl) => ({ title: sl.title, bullets: sl.bullets, notes: sl.notes })),
  });
  return NextResponse.json({ deck, meta, cached: false, source: 'new' });
}
