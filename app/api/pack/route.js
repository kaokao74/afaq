import { NextResponse } from 'next/server';
import { busyBody, isTimeoutError } from '@/lib/ai/budget';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { resolveCurriculum, searchCurriculum, listIndexedCurricula, availableLine } from '@/lib/retrieval';
import { runJSON } from '@/lib/ai';
import { lessonPrompt, packPrompt, examPrompt, worksheetPrompt, gamePrompt } from '@/lib/ai/prompts';
import { buildGameHtml } from '@/lib/game-html';
import { checkRateLimit, refundRateLimit } from '@/lib/rate-limit';
import { ensureSteps } from '@/lib/lesson-depth';
import { normalizeWorksheet } from '@/lib/worksheet-depth';
import { cleanExam, dedupeIdeas, normalizeExamSpec } from '@/lib/exam-quality';
import { normalizeGame } from '@/lib/game-depth';
import { lessonKey, contentHash, specHash, specFor, DEFAULT_SPECS, getPrepared, savePrepared } from '@/lib/prebuild';
import { isFallback } from '@/lib/ai/guard';
import { normalizeBank } from '@/lib/question-bank';
import { examFromBank, gameItemsFromBank, mergeBankQuestions } from '@/lib/bank-source';

export const runtime = 'nodejs';
export const maxDuration = 60;

// ===========================================================
// حزمة الدرس في طلب واحد: خطة + (امتحان + ورقة + لعبة في نداء واحد).
// العرض ليه مساره (/api/presentations) وبيتنادى من الصفحة لوحده.
// المكتبة الأول: أي مخرج جاهز بيتخدم مجانًا ومن غير أي نداء موديل.
// ===========================================================

const KINDS = ['lesson', 'exam', 'game', 'worksheet'];
const BATCHED = ['exam', 'worksheet', 'game'];
const SPECS = { mcq: 10, tf: 5, essay: 2, count: 8, gameType: 'mcq' };
const UNIT = { exam: 'سؤال', game: 'سؤال', worksheet: 'تمرين' };

const specOf = (kind, inputs) => specHash(specFor(kind, inputs));
const isDefaultSpec = (kind, inputs) => specOf(kind, inputs) === specHash(DEFAULT_SPECS[kind]);

function countOf(kind, out) {
  if (kind === 'exam') return (out?.questions || []).length;
  if (kind === 'game') return (out?.questions || out?.pairs || []).length;
  if (kind === 'worksheet') return (out?.exercises || []).length;
  return null;
}

// الجزء الجاي من النداء المدموج: موجود وكامل ولا لأ
function validPart(kind, part) {
  if (!part || typeof part !== 'object') return false;
  if (kind === 'exam') return Array.isArray(part.questions) && part.questions.length > 0;
  if (kind === 'worksheet') return normalizeWorksheet(part).total > 0;
  if (kind === 'game') return normalizeGame(part).count > 0;
  return false;
}

async function handle(request, box) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }

  const topic = String(body.lesson || '').trim();
  if (!topic) return NextResponse.json({ error: 'اكتب اسم الدرس الأول.' }, { status: 400 });
  const subject = String(body.subject || '').trim() || null;
  const grade = String(body.grade || '').trim() || null;

  const supabase = await createClient();
  const curriculum = await resolveCurriculum(supabase, { subject, grade, curriculumId: body.curriculumId || null });
  if (!curriculum) {
    const available = await listIndexedCurricula(supabase);
    return NextResponse.json({
      error: `مفيش منهج مفهرس لـ${subject || 'المادة'} — ${grade || 'الصف'} ده. ${availableLine(available)}`,
      reason: 'no_curriculum',
    }, { status: 409 });
  }

  const pages = await searchCurriculum(supabase, { curriculumId: curriculum.id, query: topic, limit: 5 });
  if (!pages.length) {
    return NextResponse.json({
      error: `مالقيتش الدرس «${topic}» في منهج ${subject || curriculum.subject}. جرّب اسم الدرس زي ما هو في الكتاب.`,
      reason: 'no_pages',
    }, { status: 409 });
  }

  const key = lessonKey(topic);
  const hash = contentHash(pages);
  const ctx = { pages: pages.map((p) => ({ ...p, curriculum_title: curriculum.title })) };
  const inputs = { lesson: topic, subject, grade, curriculumId: curriculum.id, pack: true };

  // ---------- ١) المكتبة ----------
  const items = {};
  const missing = [];
  for (const kind of KINDS) {
    const specArg = isDefaultSpec(kind, inputs) ? null : specOf(kind, inputs);
    const prepared = await getPrepared(supabase, { curriculumId: curriculum.id, lessonKey: key, kind, hash, spec: specArg });
    if (prepared) {
      items[kind] = {
        status: 'ready',
        cached: true,
        served: {
          from: 'library',
          count: countOf(kind, prepared.payload),
          unit: UNIT[kind] || null,
          differentSpec: Boolean(specArg === null && prepared.spec && prepared.spec !== specOf(kind, inputs)),
        },
        payload: prepared.payload,
        sources: prepared.sources || [],
        title: prepared.title || topic,
        spec: prepared.spec || null,
      };
    } else {
      missing.push(kind);
    }
  }

  // ---------- ١.٥) بنك الدرس: مصدر قبل الموديل ----------
  // الامتحان واللعبة بيسألوا البنك الأول: اللي البنك يغطيه كامل = ٠ نداء،
  // واللي يغطي جزء منه = الموديل يكمّل الناقص بس.
  const bankParts = {};
  if (missing.includes('exam') || missing.includes('game')) {
    const bankHit = await getPrepared(supabase, {
      curriculumId: curriculum.id, lessonKey: key, kind: 'bank', hash, spec: null,
    });
    if (bankHit) {
      const bankQs = normalizeBank(bankHit.payload, { count: 200 }).questions;
      if (missing.includes('exam')) bankParts.exam = examFromBank(bankQs, SPECS, { seed: Date.now() % 10000 });
      if (missing.includes('game')) bankParts.game = gameItemsFromBank(bankQs, { count: SPECS.count, seed: Date.now() % 10000 });
    }
  }
  const bankCovers = (kind) => Boolean(bankParts[kind] && bankParts[kind].complete);
  const bankPartial = (kind) => Boolean(bankParts[kind] && !bankParts[kind].complete && (bankParts[kind].fromBank || 0) > 0);

  // المخرجات اللي البنك غطّاها كامل: مش هتاخد حصة ومش هتنادي الموديل
  const bankReady = ['exam', 'game'].filter((kind) => missing.includes(kind) && bankCovers(kind));

  // ---------- ٢) الحصة: وحدة لكل مخرج هيتولّد ----------
  const charged = [];
  for (const kind of missing) {
    if (bankReady.includes(kind)) continue;
    const quota = await checkRateLimit(supabase, 'generate');
  const refund = () => refundRateLimit(supabase, 'generate');
  if (box) box.refund = refund;
    if (!quota.allowed) {
      for (const k of charged) await refundRateLimit(supabase, 'generate');
      return NextResponse.json({ error: quota.message, reason: quota.reason, items }, { status: 429 });
    }
    charged.push(kind);
  }

  let modelCalls = 0;
  const warnings = {};

  const save = async (kind, output, meta = {}) => {
    const html = kind === 'game' ? buildGameHtml(output, { subject, grade }) : null;
    const title = String(output?.title || '').trim() || `${topic} — ${subject || ''}`.trim();
    const { data: row, error } = await supabase.from('generations').insert({
      user_id: user.id,
      kind,
      title,
      subject,
      grade,
      curriculum_id: curriculum.id,
      inputs: { ...inputs, packKind: kind },
      output: { ...output, _srcv: 2 },
      html,
      sources: meta.sources || [],
      model: meta.model || 'pack',
      warning: warnings[kind] || null,
    }).select('id').single();
    if (error) {
      console.error('[afaq] pack insert:', error.message);
      await refundRateLimit(supabase, 'generate');
      return null;
    }
    await savePrepared(supabase, {
      curriculumId: curriculum.id,
      lessonKey: key,
      lessonTitle: topic,
      kind,
      hash,
      payload: output,
      sources: meta.sources || [],
      title,
      model: meta.model || 'pack',
      spec: specOf(kind, inputs),
    });
    return { id: row.id, title };
  };

  // ---------- ٢.٥) مخرجات البنك الكاملة ----------
  for (const kind of bankReady) {
    const part = kind === 'exam'
      ? { title: `امتحان: ${topic}`, questions: bankParts.exam.questions, duration: '٤٥ دقيقة', blueprint: { skills: {} } }
      : {
        title: `لعبة: ${topic}`, type: SPECS.gameType, mechanic: SPECS.gameType,
        howToPlay: ['قسّم الفصل فريقين أو تلاتة', 'اعرض السؤال على السبورة والفريق يختار', 'الفريق اللي يجيب الإجابة الصح بياخد نقطة'],
        teams: 2, minutes: 15, materials: ['سبورة'], questions: bankParts.game.items,
      };
    const savedBank = await save(kind, part, { model: 'bank' });
    items[kind] = savedBank
      ? { status: 'ready', cached: false, id: savedBank.id, title: savedBank.title, served: { from: 'bank', count: countOf(kind, part), unit: UNIT[kind] || null, differentSpec: false } }
      : { status: 'failed', error: 'البنك غطّى المخرج بس ماحصلش حفظ. جرّب تاني.', reason: 'save_failed' };
    missing.splice(missing.indexOf(kind), 1);
  }

  // ---------- ٣) خطة الدرس لوحدها ----------
  if (missing.includes('lesson')) {
    try {
      modelCalls += 1;
      const r = await runJSON({ kind: 'lesson', prompt: lessonPrompt({ ...inputs, ctx }), params: inputs });
      if (isFallback(r)) throw Object.assign(new Error('model_unavailable'), { code: 'model_unavailable' });
      const output = ensureSteps(r.data || {});
      const saved = await save('lesson', output, { model: r.model });
      if (!saved) throw Object.assign(new Error('save_failed'), { code: 'save_failed' });
      items.lesson = { status: 'ready', cached: false, id: saved.id, title: saved.title, served: null };
    } catch (e) {
      await refundRateLimit(supabase, 'generate');
      items.lesson = { status: 'failed', error: 'الخدمة مشغولة دلوقتي، فخطة الدرس ماجهزتش. جرّب تاني بعد شوية.', reason: e.code || 'model_unavailable' };
      // من غير خطة درس مفيش حزمة كاملة: بنرجّع اللي اتجهز
      return NextResponse.json({ items, modelCalls, partial: true });
    }
  } else {
    const lib = items.lesson;
    const saved = await save('lesson', lib.payload, { sources: lib.sources, model: 'prebuilt' });
    items.lesson = { status: 'ready', cached: true, id: saved?.id || null, title: lib.title, served: lib.served };
  }

  // ---------- ٤) امتحان + ورقة + لعبة في نداء واحد ----------
  const batchKinds = missing.filter((k) => BATCHED.includes(k));
  if (batchKinds.length) {
    modelCalls += 1;
    let data = null;
    let model = null;
    try {
      // لو البنك غطّى جزء من الامتحان/اللعبة، بنطلب الناقص بس
      const specsForCall = { ...SPECS };
      if (bankPartial('exam')) {
        specsForCall.mcq = bankParts.exam.missing.mcq || 0;
        specsForCall.tf = bankParts.exam.missing.tf || 0;
        specsForCall.essay = bankParts.exam.missing.essay || 0;
      }
      if (bankPartial('game')) {
        specsForCall.count = Math.max(2, bankParts.game.wanted - bankParts.game.fromBank);
      }
      const r = await runJSON({
        kind: 'pack',
        prompt: packPrompt({ lesson: topic, subject, grade, kinds: batchKinds, specs: specsForCall, ctx }),
        params: inputs,
      });
      if (!isFallback(r)) {
        data = r.data || null;
        model = r.model || null;
      }
    } catch {
      data = null;
    }

    for (const kind of batchKinds) {
      let part = data ? data[kind] : null;
      let usedModel = model;

      // الجزء ناقص أو بايظ؟ بنعمله لوحده — الجودة قبل عدد النداءات
      if (!validPart(kind, part)) {
        modelCalls += 1;
        const solo = kind === 'exam'
          ? examPrompt({ ...inputs, mcq: SPECS.mcq, tf: SPECS.tf, essay: SPECS.essay, ctx })
          : kind === 'worksheet'
            ? worksheetPrompt({ ...inputs, count: SPECS.count, ctx })
            : gamePrompt({ ...inputs, gameType: SPECS.gameType, count: SPECS.count, ctx });
        try {
          const r2 = await runJSON({ kind, prompt: solo, params: inputs });
          part = isFallback(r2) ? null : (r2.data || null);
          usedModel = r2.model || usedModel;
        } catch {
          part = null;
        }
      }

      if (!part) {
        await refundRateLimit(supabase, 'generate');
        items[kind] = { status: 'failed', error: 'الخدمة مشغولة دلوقتي، فالمخرج ده ماجهزش. جرّب تاني بعد شوية.', reason: 'model_unavailable' };
        continue;
      }

      let output = part;
      if (kind === 'exam') {
        const norm = normalizeExamSpec(output, { mcq: SPECS.mcq, tf: SPECS.tf, essay: SPECS.essay });
        output = norm.output;
        if (norm.warning) warnings.exam = norm.warning;
        output = cleanExam(output).output;
        const deduped = dedupeIdeas(output.questions || []);
        if (deduped.dropped.length) output = { ...output, questions: deduped.kept };
        if (!(output.questions || []).length) {
          await refundRateLimit(supabase, 'generate');
          items.exam = { status: 'failed', error: 'الأسئلة اللي طلعت مكانتش مكتملة. جرّب تاني.', reason: 'invalid_output' };
          continue;
        }
      }

      // دمج: البنك + اللي الموديل كمّله
      let servedFrom = 'generated';
      if (bankPartial(kind)) {
        if (kind === 'exam') {
          const merged = mergeBankQuestions(bankParts.exam.questions, output.questions || [], {});
          output = { ...output, questions: merged.questions };
          servedFrom = merged.fromModel ? 'bank+model' : 'bank';
        } else {
          const merged = mergeBankQuestions(bankParts.game.items, output.questions || [], { limit: SPECS.count });
          output = { ...output, questions: merged.questions };
          servedFrom = merged.fromModel ? 'bank+model' : 'bank';
        }
      }

      const saved = await save(kind, output, { model: usedModel });
      if (!saved) {
        items[kind] = { status: 'failed', error: 'المخرج اتولد بس ماحصلش حفظ. جرّب تاني.', reason: 'save_failed' };
        continue;
      }
      items[kind] = {
        status: 'ready',
        cached: false,
        id: saved.id,
        title: saved.title,
        served: { from: servedFrom, count: countOf(kind, output), unit: UNIT[kind] || null, differentSpec: false },
      };
    }
  }

  return NextResponse.json({
    items,
    modelCalls,
    generated: Object.values(items).filter((i) => i.status === 'ready' && !i.cached).length,
    fromLibrary: Object.values(items).filter((i) => i.status === 'ready' && i.cached).length,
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
