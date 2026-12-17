import { NextResponse } from 'next/server';
import { busyBody, isTimeoutError } from '@/lib/ai/budget';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { resolveCurriculum, searchCurriculum } from '@/lib/retrieval';
import { requireJSON, unavailableBody, looksLikeDemoPayload } from '@/lib/ai/guard';
import { slidesPrompt, teachingScriptPrompt } from '@/lib/ai/prompts';
import { getOrCreateScript, normalizeScript } from '@/lib/lesson-script';
import { deckFromScript } from '@/lib/export/pptx';
import { buildDeck } from '@/lib/deck';
import { contentOf } from '@/lib/deck-content';
import { checkRateLimit, refundRateLimit } from '@/lib/rate-limit';
import { lessonKey, contentHash, getPrepared, savePrepared } from '@/lib/prebuild';
import { localSections } from '@/lib/export/slides-local';

export const runtime = 'nodejs';
export const maxDuration = 60;

// ===========================================================
// تجهيز عرض PowerPoint من درس محفوظ، أو من مادة+صف+موضوع جديد
// الدرس المحفوظ بياخد نفس نص الشرح بتاع الفيديو (كاش) — مفيش نداء زيادة
// ===========================================================
// حد زمني واضح لكل نداء موديل: بدل ما الفانكشن تتقطع وترجع جسم فاضي
function withTimeout(promise, ms, message) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(message || 'timeout')), ms)),
  ]);
}

const SCRIPT_MS = 25000;
const SLIDES_MS = 25000;

// أي حاجة تحصل جوه، الرد لازم يكون JSON برسالة — ممنوع جسم فاضي
export async function POST(request) {
  const box = { refund: null };
  try {
    return await handle(request, box);
  } catch (e) {
    console.error('[afaq] presentations:', (e && e.stack) || (e && e.message) || e);
    let refunded = false;
    try {
      if (typeof box.refund === 'function') refunded = Boolean(await box.refund());
    } catch (re) {
      console.error('[afaq] refund after presentations crash failed:', re && re.message);
    }
    return NextResponse.json({ ...busyBody({ timedOut: isTimeoutError(e), refunded }), detail: String((e && e.message) || e).slice(0, 200) }, { status: 503 });
  }
}

async function handle(request, box) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }
  // force = تجديد العرض من جديد (من غير ما ياخد النسخة المخزنة)
  const force = Boolean(body.force);

  const supabase = await createClient();
  const meta = { teacher: user.fullName, school: user.school };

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
  const refund = () => refundRateLimit(supabase, 'generate');
  if (box) box.refund = refund;
    let deck = null;
    let cached = false;

    if (gen.kind === 'lesson') {
      const { slides, cached: wasCached } = await withTimeout(
        getOrCreateScript(supabase, gen, { allowCache: quota.allowed && !force }),
        SCRIPT_MS, 'script_timeout',
      );
      cached = Boolean(wasCached);
      if (slides?.length) deck = deckFromScript(slides, { title: gen.title, subject: gen.subject, grade: gen.grade });
    }

    if (!deck?.slides?.length) {
      if (!quota.allowed) return NextResponse.json({ error: quota.message, reason: quota.reason }, { status: 429 });
      let data;
      try {
        ({ data } = await withTimeout(requireJSON({
          kind: 'slides',
          prompt: slidesPrompt({
            kind: gen.kind,
            title: gen.title,
            subject: gen.subject,
            grade: gen.grade,
            content: contentOf(gen.kind, gen.output || {}),
          }),
          params: { title: gen.title, subject: gen.subject, grade: gen.grade },
        }), SLIDES_MS, 'slides_timeout'));
      } catch (e) {
        // مفيش سلايدات حقيقية: بنقولها، ومش بنبني قالب ونقدمه كأنه الدرس
        if (e.code === 'ai_unavailable') {
          await refundRateLimit(supabase, 'generate');
          return NextResponse.json(unavailableBody(e), { status: 503 });
        }
        throw e;
      }
      deck = {
        title: data?.title || gen.title,
        subtitle: [gen.subject, gen.grade].filter(Boolean).join(' · '),
        slides: Array.isArray(data?.slides) ? data.slides : [],
      };
    }

    // مفيش شرائح من الموديل؟ بنبنيها من محتوى الدرس المحفوظ نفسه —
    // محتوى حقيقي من الدرس، من غير توليد جديد ومن غير ما نرجع خطأ
    let localFallback = false;
    if (!deck?.slides?.length) {
      const local = localSections({
        kind: gen.kind, output: gen.output || {},
        title: gen.title, subject: gen.subject, grade: gen.grade,
      });
      if (local?.length) {
        deck = { title: gen.title, slides: local };
        localFallback = true;
      }
    }

    if (!deck?.slides?.length) {
      await refundRateLimit(supabase, 'generate');
      return NextResponse.json({ error: 'ماحصلش تجهيز السلايدات، جرّب تاني.' }, { status: 502 });
    }

    const sections = (deck.slides || []).map((sl) => ({ title: sl.title, bullets: sl.bullets, notes: sl.notes, image: sl.image || sl.imagePrompt }));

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

    return NextResponse.json({
      deck, meta, cached, prebuilt,
      source: localFallback ? 'local' : 'saved',
      note: localFallback ? 'العرض ده اتبنى من محتوى الدرس المحفوظ عندك، من غير توليد جديد.' : null,
    });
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
  let data;
  try {
    ({ data } = await withTimeout(requireJSON({
      kind: 'script',
      prompt: teachingScriptPrompt({ lesson, subject, grade, plan: {}, ctx }),
      params: { lesson, subject, grade },
    }), SCRIPT_MS, 'script_timeout'));
  } catch (e) {
    await refundRateLimit(supabase, 'generate');
    if (e.code === 'ai_unavailable') return NextResponse.json(unavailableBody(e), { status: 503 });
    return NextResponse.json({
      error: 'الخدمة مشغولة دلوقتي، فالعرض ماجهزش. جرّب تاني بعد شوية.',
      reason: 'script_failed',
    }, { status: 502 });
  }

  const slides = normalizeScript(data, { title: lesson, subject, grade });
  if (!slides) {
    await refundRateLimit(supabase, 'generate');
    return NextResponse.json({ error: 'ماحصلش تجهيز السلايدات، جرّب تاني.' }, { status: 502 });
  }

  const raw = deckFromScript(slides, { title: lesson, subject, grade });
  const deck = buildDeck({
    title: raw.title || lesson, subject, grade,
    teacher: meta.teacher, school: meta.school, date: meta.date,
    sections: (raw.slides || []).map((sl) => ({ title: sl.title, bullets: sl.bullets, notes: sl.notes, image: sl.image })),
  });
  return NextResponse.json({ deck, meta, cached: false, source: 'new' });
}
