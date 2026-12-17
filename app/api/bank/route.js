import { NextResponse } from 'next/server';
import { saveWork } from '@/lib/save-work';
import { busyBody, isTimeoutError } from '@/lib/ai/budget';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { resolveCurriculum, searchCurriculum, listIndexedCurricula, availableLine } from '@/lib/retrieval';
import { runJSON } from '@/lib/ai';
import { bankPrompt } from '@/lib/ai/prompts';
import { checkRateLimit, refundRateLimit } from '@/lib/rate-limit';
import { lessonKey, contentHash, specHash, specFor, DEFAULT_SPECS, getPrepared, savePrepared } from '@/lib/prebuild';
import { normalizeBank, BANK_DEFAULTS } from '@/lib/question-bank';
import { isFallback } from '@/lib/ai/guard';
import { pageText, tagQuestions, sourceStats, SOURCE_EXPLAIN } from '@/lib/source-tag';

export const runtime = 'nodejs';
export const maxDuration = 60;

// ===========================================================
// بنك أسئلة الدرس: ٣٠-٤٠ سؤال مترتّب من الأسهل للأصعب.
// المكتبة الأول: البنك الجاهز بيتخدم من غير أي نداء موديل.
// التوليد على دفعات (٢٠ في النداء) عشان الجودة ماتنزلش في نداء واحد طويل.
// ===========================================================

const CHUNK = 20;
const MAX_CALLS = 3;
const MIN_ACCEPT = 0.6; // أقل من ٦٠٪ من المطلوب = محاولة تكميل

async function handle(request, box) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }

  const topic = String(body.lesson || '').trim();
  if (!topic) return NextResponse.json({ error: 'اكتب اسم الدرس الأول.' }, { status: 400 });
  const subject = String(body.subject || '').trim() || null;
  const grade = String(body.grade || '').trim() || null;
  const want = Math.max(10, Math.min(60, Number(body.count) || BANK_DEFAULTS.count));

  const supabase = await createClient();
  const curriculum = await resolveCurriculum(supabase, { subject, grade, curriculumId: body.curriculumId || null });
  if (!curriculum) {
    const available = await listIndexedCurricula(supabase);
    return NextResponse.json({
      error: `مفيش منهج مفهرس لـ${subject || 'المادة'} — ${grade || 'الصف'} ده. ${availableLine(available)}`,
      reason: 'no_curriculum',
    }, { status: 409 });
  }

  const pages = await searchCurriculum(supabase, { curriculumId: curriculum.id, query: topic, limit: 6 });
  if (!pages.length) {
    return NextResponse.json({
      error: `مالقيتش الدرس «${topic}» في منهج ${subject || curriculum.subject}. جرّب اسم الدرس زي ما هو في الكتاب.`,
      reason: 'no_pages',
    }, { status: 409 });
  }

  const key = lessonKey(topic);
  const hash = contentHash(pages);
  const ctx = { pages: pages.map((p) => ({ ...p, curriculum_title: curriculum.title })) };
  const spec = specFor('bank', { count: want });
  const specH = specHash(spec);
  const isDefault = specH === specHash(DEFAULT_SPECS.bank);

  // ---------- ١) المكتبة ----------
  if (!body.force) {
    const prepared = await getPrepared(supabase, {
      curriculumId: curriculum.id, lessonKey: key, kind: 'bank', hash,
      spec: isDefault ? null : specH,
    });
    if (prepared) {
      const norm = normalizeBank(prepared.payload, { count: want });
      if (norm.questions.length) {
        const tagged = tagQuestions(norm.questions, pageText(pages));
        return NextResponse.json({
          questions: tagged,
          stats: norm.stats,
          dropped: norm.dropped,
          sources: { ...sourceStats(tagged), explain: SOURCE_EXPLAIN },
          cached: true,
          served: {
            from: 'library',
            count: norm.questions.length,
            differentSpec: Boolean(isDefault && prepared.spec && prepared.spec !== specH),
          },
          modelCalls: 0,
        });
      }
    }
  }

  // ---------- ٢) الحصة: وحدة واحدة للبنك كله ----------
  const quota = await checkRateLimit(supabase, 'generate');
  const refund = () => refundRateLimit(supabase, 'generate');
  if (box) box.refund = refund;
  if (!quota.allowed) {
    return NextResponse.json({ error: quota.message, reason: quota.reason }, { status: 429 });
  }

  // ---------- ٣) التوليد على دفعات ----------
  const inputs = { lesson: topic, subject, grade, curriculumId: curriculum.id };
  const all = [];
  let modelCalls = 0;
  let model = null;
  const calls = Math.min(MAX_CALLS, Math.max(1, Math.ceil(want / CHUNK)));

  for (let i = 0; i < calls; i += 1) {
    const need = Math.min(CHUNK, want - all.length);
    if (need <= 0) break;
    modelCalls += 1;
    try {
      const r = await runJSON({
        kind: 'bank',
        prompt: bankPrompt({ lesson: topic, subject, grade, count: need, minLevel: 1, maxLevel: 5, ctx }),
        params: inputs,
      });
      if (isFallback(r)) continue;
      const part = Array.isArray(r.data?.questions) ? r.data.questions : [];
      all.push(...part);
      model = r.model || model;
    } catch {
      // نداء فشل: منكملش باقي الدفعات لو لسه مفيش حاجة، وبنكمل لو فيه
      if (!all.length) break;
    }
  }

  let norm = normalizeBank({ questions: all }, { count: want });

  // ---------- ٤) تكميل لو الناتج قليل ----------
  if (norm.questions.length && norm.questions.length < want * MIN_ACCEPT && modelCalls < MAX_CALLS + 1) {
    const gap = Math.min(CHUNK, want - norm.questions.length);
    modelCalls += 1;
    try {
      const r2 = await runJSON({
        kind: 'bank',
        prompt: bankPrompt({ lesson: topic, subject, grade, count: gap, minLevel: 1, maxLevel: 5, ctx }),
        params: inputs,
      });
      if (!isFallback(r2)) {
        const more = Array.isArray(r2.data?.questions) ? r2.data.questions : [];
        norm = normalizeBank({ questions: [...all, ...more] }, { count: want });
      }
    } catch {
      // التكميل اختياري — بنسلّم اللي معانا
    }
  }

  if (!norm.questions.length) {
    await refundRateLimit(supabase, 'generate');
    return NextResponse.json({
      error: 'الخدمة مشغولة دلوقتي، فالبنك ماجهزش. جرّب تاني بعد شوية.',
      reason: 'model_unavailable',
      dropped: norm.dropped.slice(0, 5),
    }, { status: 502 });
  }

  // ---------- ٥) التخزين في المكتبة (للمالك بس) ----------
  const payload = { title: `بنك أسئلة: ${topic}`, questions: norm.questions, stats: norm.stats };
  const saved = await savePrepared(supabase, {
    curriculumId: curriculum.id,
    lessonKey: key,
    lessonTitle: topic,
    kind: 'bank',
    hash,
    payload,
    sources: pages.map((p) => p.page_number).filter(Boolean),
    title: payload.title,
    model: model || 'bank',
    spec: specH,
  });

  const tagged = tagQuestions(norm.questions, pageText(pages));

  // الحفظ في «أعمالي» — best effort، والمكتبة (prebuild) ليها حفظها لوحده
  const work = await saveWork(supabase, {
    user,
    kind: 'bank',
    title: payload.title || topic,
    subject,
    grade,
    curriculumId: curriculum?.id || null,
    inputs: { lesson: topic, subject, grade, count: want },
    output: { title: payload.title || topic, questions: tagged, stats: norm.stats },
    sources: pages.map((p) => p.page_number).filter(Boolean),
    model: model || 'bank',
  });

  return NextResponse.json({
    savedWork: work.saved,
    workId: work.id || null,
    workNote: work.note || null,
    questions: tagged,
    stats: norm.stats,
    dropped: norm.dropped.slice(0, 10),
    sources: { ...sourceStats(tagged), explain: SOURCE_EXPLAIN },
    cached: false,
    saved: Boolean(saved?.ok),
    served: { from: 'generated', count: norm.questions.length },
    modelCalls,
    warning: norm.questions.length < want * MIN_ACCEPT
      ? `طلع ${norm.questions.length} سؤال من ${want} — الباقي اتكرر أو كان ناقص، فمتحفظش.`
      : null,
  });
}

// أي استثناء غير متوقع: استرجاع الحصة (لو اتخصمت) ورد عربي واضح — مش 500 صامت
export async function POST(request) {
  const box = { refund: null };
  try {
    return await handle(request, box);
  } catch (e) {
    console.error('[afaq] unhandled route error:', (e && e.stack) || (e && e.message) || e);
    let refunded = false;
    try {
      if (typeof box.refund === 'function') refunded = Boolean(await box.refund());
    } catch (re) {
      console.error('[afaq] refund after crash failed:', re && re.message);
    }
    return NextResponse.json({
      ...busyBody({ timedOut: isTimeoutError(e), refunded }),
      detail: String((e && e.message) || e).slice(0, 200),
    }, { status: 503 });
  }
}
