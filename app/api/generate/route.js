import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { resolveCurriculum, searchCurriculum, listIndexedCurricula, availableLine } from '@/lib/retrieval';
import { runJSON } from '@/lib/ai';
import {
  lessonPrompt, examPrompt, gamePrompt, worksheetPrompt, simplifyPrompt, examTopUpPrompt, rewriteNumbersPrompt,
} from '@/lib/ai/prompts';
import { buildGameHtml } from '@/lib/game-html';
import { checkRateLimit, refundRateLimit } from '@/lib/rate-limit';
import { ar } from '@/lib/format';
import { normalizeTf } from '@/lib/questions';
import { cleanExam, droppedMessage, missingCounts, shortExamMessage, topUpExam, dedupeIdeas, normalizeExamSpec, examTypeOf } from '@/lib/exam-quality';
import { fixExamText } from '@/lib/typos';
import { checkNumbers, numbersNote, applyRewrites } from '@/lib/number-check';
import { ensureSteps, cleanObjectives } from '@/lib/lesson-depth';
import { lessonTerms, activityProblems, safeActivity, vagueSpots } from '@/lib/lesson-focus';
import { lessonKey, contentHash, specHash, specFor, DEFAULT_SPECS, getPrepared, savePrepared } from '@/lib/prebuild';
import { findNearby } from '@/lib/nearby';
import { isFallback } from '@/lib/ai/guard';
import { busyBody, isTimeoutError } from '@/lib/ai/budget';
import { normalizeBank } from '@/lib/question-bank';
import { pageText, tagObjectives, SOURCE_EXPLAIN } from '@/lib/source-tag';
import { examFromBank, gameItemsFromBank } from '@/lib/bank-source';
import { lessonPageRange } from '@/lib/data/lesson-pages';
import { verifyCitations, applyPageFixes } from '@/lib/quality-checks';

export const runtime = 'nodejs';
export const maxDuration = 60;

// نسخة مصدر المخرج: بتتحفظ مع كل مخرج عشان نعرف نستخدمه من المخزون
// ولا لأ بعد أي تغيير في شكل المخرجات. لازم تفضل معرّفة هنا.
const SRC_V = 2;

const KINDS = ['lesson', 'exam', 'game', 'worksheet', 'simplify'];

// ---------- تظبيط الامتحان على المواصفات المطلوبة ----------
// ---------- المصادر: بس الصفحات اللي اتشاور عليها فعلًا ----------
const AR_DIGITS = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };
function toLatinDigits(str) {
  return String(str).replace(/[٠-٩]/g, (d) => AR_DIGITS[d] || d);
}

function citedPageNumbers(output) {
  const nums = new Set();
  const text = JSON.stringify(output || {});
  const add = (v) => { const n = Number(toLatinDigits(v)); if (Number.isFinite(n) && n > 0) nums.add(n); };
  for (const m of text.matchAll(/"page"\s*:\s*"?([0-9٠-٩]+)/g)) add(m[1]);
  for (const m of text.matchAll(/صفحة\s*[^0-9٠-٩]{0,4}([0-9٠-٩]+)/g)) add(m[1]);
  return nums;
}

function pickSources(output, pages, curriculum, subject, grade) {
  const cited = citedPageNumbers(output);
  const citedPages = cited.size ? pages.filter((p) => cited.has(Number(p.page_number))) : [];
  // مفيش صفحات مذكورة؟ منعرضش شرايح مصادر وهمية — الأفضل مانقولش حاجة
  const chosen = citedPages;
  return chosen.slice(0, 3).map((p) => ({
    page: p.page_number,
    title: curriculum?.title || '',
    subject: curriculum?.subject || subject,
    grade: curriculum?.grade || grade,
  }));
}


// كل رقم لازم صفحة من الكتاب؛ واللي من غير صفحة بيتشال (الجملة اللي فيه)
// جمل فيها أرقام مش مربوطة بصفحة: بنحاول نعيد صياغتها من غير رقم الأول (نداء واحد)
async function rewriteUnsourced(output, { subject, grade, quota }) {
  const probe = checkNumbers(output);
  const sentences = [...new Set((probe.droppedSentences || []).map((d) => d.sentence))].slice(0, 12);
  if (!sentences.length || !quota?.allowed) return { output, rewrote: 0, skipped: sentences.length };
  try {
    const got = await runJSON({
      kind: 'simplify',
      prompt: rewriteNumbersPrompt({ sentences, subject, grade }),
      params: { sentences: sentences.length },
    });
    const list = Array.isArray(got.data?.rewrites) ? got.data.rewrites : [];
    const { output: fixed, applied } = applyRewrites(output, list);
    return { output: fixed, rewrote: applied, skipped: Math.max(0, sentences.length - applied) };
  } catch (e) {
    console.error('[afaq] rewrite numbers failed:', e.message);
    return { output, rewrote: 0, skipped: sentences.length };
  }
}

function applyNumbers(output, currentWarning, pages = []) {
  // بنمرر نص الكتاب: الرقم اللي موجود فيه بيفضل حتى لو الحقل مش عامل صفحة
  const res = checkNumbers(output, { pages });
  const note = numbersNote(res);
  if (note) {
    console.error('[afaq] أرقام:', JSON.stringify({ removed: res.removed, conflicts: res.conflicts }).slice(0, 300));
  }
  const warning = note ? (currentWarning ? `${currentWarning} ${note}` : note) : currentWarning;
  return { output: res.output, warning };
}

async function handle(request, box) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }

  const kind = body.kind;
  if (!KINDS.includes(kind)) return NextResponse.json({ error: 'نوع المخرج غير معروف' }, { status: 400 });

  const inputs = body.inputs || {};
  // force = المعلم طلب يعيد المخرج ده من جديد (تجديد مخرج واحد في الحزمة)
  const force = Boolean(body.force || inputs.force);
  const subject = inputs.subject || null;
  const grade = inputs.grade || null;
  const topic = inputs.lesson || inputs.concept || '';

  if (kind !== 'exam' && !topic) {
    return NextResponse.json({ error: 'اكتب اسم الدرس أو المفهوم الأول' }, { status: 400 });
  }

  const supabase = await createClient();
  const startedAt = Date.now();

  // ندوّر في المنهج على الدرس نفسه، عشان المخرج يبقى من الكتاب مش من فراغ
  const curriculum = await resolveCurriculum(supabase, { subject, grade, curriculumId: inputs.curriculumId });
  // مدى الدرس كامل من خريطة المناهج، مش ٥ صفحات: الموديل لازم يشوف
  // الدرس كله عشان أرقام الصفحات اللي بيكتبها تبقى من الكتاب فعلًا
  const range = lessonPageRange(subject, grade, topic);
  const pages = curriculum
    ? await searchCurriculum(supabase, {
        curriculumId: curriculum.id,
        query: topic,
        limit: range ? 60 : 5,
        pageFrom: range ? range[0] : null,
        pageTo: range ? range[1] : null,
      })
    : [];
  const ctx = { pages: pages.map((p) => ({ ...p, curriculum_title: curriculum?.title })) };

  // مفيش منهج مفهرس للمادة والصف دول: بنقول المتاح بالاسم، من قراءة واحدة للمصدر
  if (!curriculum) {
    const available = await listIndexedCurricula(supabase);
    const line = availableLine(available);
    const msg = available.length
      ? `مفيش منهج مفهرس لـ${subject || 'المادة'} — ${grade || 'الصف'} ده. ${line} اختار واحد منهم، أو ارفع كتاب المادة من «المناهج».`
      : `مفيش أي منهج مفهرس لـ${subject || 'المادة'} — ${grade || 'الصف'} ده. ارفع كتاب المادة من «المناهج» الأول.`;
    return NextResponse.json({ error: msg, reason: 'no_curriculum', available, next: '/curricula' }, { status: 409 });
  }

  // المنهج موجود بس الدرس نفسه مش في الكتاب: كلام مختلف، مش «مفيش منهج»
  if (!pages.length) {
    const available = await listIndexedCurricula(supabase);
    return NextResponse.json({
      error: `مالقيتش الدرس «${topic}» في منهج ${subject || curriculum.subject} — ${grade || curriculum.grade}. جرّب اسم الدرس زي ما هو مكتوب في الكتاب. ${availableLine(available)}`,
      reason: 'no_pages',
      available,
      next: '/curricula',
    }, { status: 409 });
  }

  // ---------- الأول: المخزون الجاهز ----------
  // نفس المفتاح اللي التجهيز المسبق بيكتب بيه، فلو الدرس متجهز بيرجع فورًا
  // من غير أي نداء للموديل ومن غير ما ياخد من الحصة اليومية
  const key = lessonKey(topic || inputs.title || '');
  const hash = contentHash(pages);
  // المواصفات (عدد الأسئلة، نوع اللعبة…) جزء من المفتاح:
  // امتحان متجهز على ٦ أسئلة مابيتخدمش طلب ٢٠ سؤال
  const spec = specHash(specFor(kind, inputs));
  // الحزمة بالإعدادات الافتراضية بتاخد أي مخرج جاهز لنفس الدرس والنوع،
  // حتى لو الباندل اتجهّز بمواصفات تانية (١٢ سؤال بدل ١٠ مثلًا) — المعلم
  // طلب مخرج، مش طلب رقم بعينه. أي إعداد اختاره بنفسه = مطابقة صارمة.
  const packDefault = Boolean(inputs.pack) && spec === specHash(DEFAULT_SPECS[kind]);
  // في التجديد بنتخطى المخزون عمدًا: المعلم عايز نسخة تانية، مش نفس اللي مش عاجبه
  const prepared = force ? null : await getPrepared(supabase, {
    curriculumId: curriculum.id, lessonKey: key, kind, hash,
    spec: packDefault ? null : spec,
  });
  if (prepared) {
    const cachedOutput = { ...prepared.payload, _srcv: SRC_V };
    const cachedTitle = prepared.title || cachedOutput.title || `${topic} — ${subject || ''}`;
    let cachedHtml = null;
    if (kind === 'game') cachedHtml = buildGameHtml(cachedOutput, { subject, grade });
    const { data: saved, error } = await supabase.from('generations').insert({
      user_id: user.id,
      kind,
      title: cachedTitle,
      subject,
      grade,
      curriculum_id: curriculum.id,
      inputs,
      output: cachedOutput,
      html: cachedHtml,
      sources: prepared.sources || [],
      model: 'prebuilt',
      warning: null,
    }).select('id').single();
    if (error) console.error('[afaq] cached insert:', error.message);
    // من المكتبة: بنقول للمعلم المخرج اللي جه فعلاً بكام سؤال،
    // عشان لو المكتبة فيها مواصفات غير اللي طلبها يبان في وشه مش يستخبى
    const servedCount = kind === 'exam' ? (cachedOutput.questions || []).length
      : kind === 'game' ? (cachedOutput.questions || cachedOutput.pairs || []).length
      : kind === 'worksheet' ? (cachedOutput.exercises || []).length
      : null;
    const servedDifferent = packDefault && prepared.spec && prepared.spec !== spec;
    return NextResponse.json({
      id: saved?.id || null,
      title: cachedTitle,
      provider: 'prebuilt',
      prebuilt: true,
      preparedAt: prepared.createdAt,
      warning: null,
      served: {
        from: 'library',
        count: servedCount,
        unit: kind === 'exam' ? 'سؤال' : kind === 'game' ? 'سؤال' : kind === 'worksheet' ? 'تمرين' : 'سلايد',
        spec: prepared.spec || null,
        differentSpec: Boolean(servedDifferent),
      },
      sources: prepared.sources || [],
      output: cachedOutput,
    });
  }

  // ---------- بنك الدرس: مصدر قبل الموديل ----------
  // لو البنك غطّى المطلوب كله، مفيش نداء موديل ومفيش خصم من الحصة.
  if (!force && (kind === 'exam' || kind === 'game')) {
    const bankHit = await getPrepared(supabase, {
      curriculumId: curriculum.id, lessonKey: key, kind: 'bank', hash, spec: null,
    });
    if (bankHit) {
      const bankQs = normalizeBank(bankHit.payload, { count: 200 }).questions;
      // بنك فاضي = نتخطاه ونكمّل للتوليد بدل ما نرجّع ورقة فاضية
      if (!bankQs.length) console.warn('[afaq] البنك فاضي للدرس ده، هنكمّل بالتوليد');
      const seed = Date.now() % 10000;
      let bankOutput = null;
      let bankServed = null;
      if (kind === 'exam') {
        const fromBank = examFromBank(bankQs, inputs, { seed });
        // «البنك موجود» مش كفاية: لازم يطلّع أسئلة صالحة فعلًا
        if (fromBank.complete && Array.isArray(fromBank.questions) && fromBank.questions.length) {
          bankOutput = {
            title: `امتحان: ${topic}`,
            questions: fromBank.questions,
            duration: `${ar(Number(inputs.duration) || 45)} دقيقة`,
            blueprint: { skills: {} },
          };
          bankServed = { count: fromBank.questions.length, unit: 'سؤال' };
        }
      } else {
        const fromBank = gameItemsFromBank(bankQs, { count: Number(inputs.count) || DEFAULT_SPECS.game.count, seed });
        if (fromBank.complete && Array.isArray(fromBank.items) && fromBank.items.length) {
          bankOutput = {
            title: `لعبة: ${topic}`,
            type: inputs.gameType || 'mcq',
            mechanic: inputs.gameType || 'mcq',
            howToPlay: ['قسّم الفصل لفريقين أو تلاتة', 'اعرض السؤال على السبورة والفريق يختار', 'الفريق اللي يجيب الإجابة الصح بياخد نقطة'],
            teams: 2,
            minutes: 15,
            materials: ['سبورة'],
            questions: fromBank.items,
          };
          bankServed = { count: fromBank.items.length, unit: 'سؤال' };
        }
      }
      if (bankOutput) {
        const bankHtml = kind === 'game' ? buildGameHtml(bankOutput, { subject, grade }) : null;
        const { data: savedBank, error: bankErr } = await supabase.from('generations').insert({
          user_id: user.id,
          kind,
          title: bankOutput.title,
          subject,
          grade,
          curriculum_id: curriculum.id,
          inputs,
          output: { ...bankOutput, _srcv: SRC_V },
          html: bankHtml,
          sources: bankHit.sources || [],
          model: 'bank',
          warning: null,
        }).select('id').single();
        if (bankErr) console.error('[afaq] bank insert:', bankErr.message);
        return NextResponse.json({
          id: savedBank?.id || null,
          title: bankOutput.title,
          provider: 'bank',
          prebuilt: true,
          warning: null,
          served: { from: 'bank', count: bankServed.count, unit: bankServed.unit, spec: null, differentSpec: false },
          sources: bankHit.sources || [],
          output: { ...bankOutput, _srcv: SRC_V },
        });
      }
    }
  }

  // الكاش ملقاش؟ هنا بس بنحسب الحصة اليومية وننادي الموديل
  const quota = await checkRateLimit(supabase, 'generate');
  if (!quota.allowed) {
    return NextResponse.json({ error: quota.message, reason: quota.reason }, { status: 429 });
  }
  // المحاولة اتخصمت من الحصة وقت الفحص؛ لو الموديل ماردّش بترجع للمعلم
  const refund = () => refundRateLimit(supabase, 'generate');
  if (box) box.refund = refund;

  let prompt;
  switch (kind) {
    case 'lesson': prompt = lessonPrompt({ ...inputs, ctx, template: inputs.templateSections }); break;
    case 'exam': prompt = examPrompt({ ...inputs, ctx }); break;
    case 'game': prompt = gamePrompt({ ...inputs, ctx }); break;
    case 'worksheet': prompt = worksheetPrompt({ ...inputs, ctx }); break;
    case 'simplify': prompt = simplifyPrompt({ ...inputs, ctx }); break;
  }

  const result = await runJSON({ kind, prompt, params: inputs });
  let output = result.data || {};
  // أسئلة اللعبة ممكن ترجع بـq بدل text: بنوحّدها قبل أي فحص،
  // وإلا فحص الأرقام بيرميها كلها ويرجع ورقة فاضية
  if (kind === 'game' && Array.isArray(output.questions)) {
    output = {
      ...output,
      questions: output.questions.map((q) => (q && typeof q === 'object' && !q.text && q.q ? { ...q, text: q.q } : q)),
    };
  }

  // الامتحان: بنفرض التوزيع المطلوب بعد التوليد، وشيلنا تعليق الموديل على المخرج
  let mixWarning = null;
  if (kind === 'exam') {
    const normalized = normalizeExamSpec(output, inputs);
    output = fixExamText(normalized.output);
    mixWarning = normalized.warning;
    // أرقام: الأول نحاول نعيد صياغة الجمل اللي فيها رقم من غير صفحة
    const rw = await rewriteUnsourced(output, { subject, grade, quota });
    output = rw.output;
    if (rw.rewrote) {
      const line = `أعدت صياغة ${ar(rw.rewrote)} جملة من غير أرقام لأنها مش مربوطة بصفحة من الكتاب.`;
      mixWarning = mixWarning ? `${mixWarning} ${line}` : line;
    }
    const numbered = applyNumbers(output, mixWarning, pages);
    output = numbered.output;
    mixWarning = numbered.warning;
    // فحص بنيوي: السؤال الناقص أو اللي اختياراته مابتكمّلوش نصه
    const checked = cleanExam(output);
    output = checked.output;
    // فلتر الأفكار المكررة: بيسيب الأول ويرمي المكرر، والـtop-up بيطلب بديل
    const deduped = dedupeIdeas(output.questions || []);
    if (deduped.dropped.length) {
      output = { ...output, questions: deduped.kept };
      console.error('[afaq] أسئلة اتشالت لأن فكرتها مكررة:', JSON.stringify(deduped.dropped).slice(0, 300));
    }
    const want = { mcq: Number(inputs.mcq) || 0, tf: Number(inputs.tf) || 0, essay: Number(inputs.essay) || 0 };
    let topUpNote = null;
    let stillMissing = missingCounts(output.questions || [], want);

    // بدل ما نرمي، بنطلب الأسئلة الناقصة بس — الشرط هو النقص نفسه،
    // مش إن فيه أسئلة اتشالت (الموديل ساعات بيرجّع عدد أقل من غير ما يشيل حاجة)
    if (Object.keys(stillMissing).length) {
      const top = await topUpExam({
        output,
        want,
        attempts: 3,
        ask: async (deficit) => {
          // بنطلب واحد زيادة من نفس النوع: لو سؤال اترفض في الفحص، النقص لسه بيتقفل
          const askWant = {};
          for (const k of Object.keys(deficit)) askWant[k] = deficit[k] + 1;
          const r = await runJSON({
            kind: 'exam',
            prompt: examTopUpPrompt({
              lesson: topic, subject, grade, want: askWant,
              avoid: (output.questions || []).map((q) => q.text), ctx,
            }),
            params: inputs,
          });
          const qs = Array.isArray(r.data?.questions) ? r.data.questions : [];
          const typed = qs.map((q) => ({ ...q, type: examTypeOf(q) || q?.type }));
          console.error('[afaq] top-up:', JSON.stringify(deficit), '-> رجّع', typed.length);
          return typed;
        },
      });
      if (top.added) {
        output = fixExamText(top.output);
        const again = cleanExam(output);
        output = again.output;
        // الإكمال ممكن يجيب سؤال بيسأل عن فكرة موجودة — التكرار بيتشال هنا كمان
        const reDedupe = dedupeIdeas(output.questions || []);
        if (reDedupe.dropped.length) {
          output = { ...output, questions: reDedupe.kept };
          console.warn('[afaq] أسئلة إضافية مكررة اتشالت:', JSON.stringify(reDedupe.dropped).slice(0, 200));
        }
        stillMissing = missingCounts(output.questions || [], want);
        // «كمّلنا» بس لو النقص اتقفل فعلاً
        topUpNote = Object.keys(stillMissing).length ? null : 'كمّلنا الأسئلة الناقصة.';
      } else {
        console.error('[afaq] top-up: مفيش أسئلة إضافية صالحة');
      }
    }

    if (checked.dropped.length) {
      console.error('[afaq] أسئلة اتشالت:', JSON.stringify(checked.dropped).slice(0, 300));
    }
    const dropMsg = Object.keys(stillMissing).length ? shortExamMessage(stillMissing) : null;
    const notes = [mixWarning, topUpNote, dropMsg].filter(Boolean);
    mixWarning = notes.length ? notes.join(' ') : null;
  }

  // أنواع تانية: نفس قاعدة الأرقام (الامتحان اتعمل فوق)
  if (kind !== 'exam') {
    // الأول: نعيد صياغة الجمل اللي فيها أرقام من غير صفحة، وبعدها نفحص
    const rw = await rewriteUnsourced(output, { subject, grade, quota });
    output = rw.output;
    if (rw.rewrote) {
      const line = `أعدت صياغة ${ar(rw.rewrote)} جملة من غير أرقام لأنها مش مربوطة بصفحة من الكتاب.`;
      mixWarning = mixWarning ? `${mixWarning} ${line}` : line;
    }
    const numbered = applyNumbers(output, mixWarning, pages);
    output = numbered.output;
    mixWarning = numbered.warning;
  }

  // ---------- نظافة خطة الدرس ----------
  if (kind === 'lesson') {
    // ١) كلمة المستوى وسم منفصل، مش جزء من جملة الهدف
    const obj = cleanObjectives(output.objectives);
    if (obj.texts.length) output = { ...output, objectives: obj.texts, objectiveLevels: obj.levels };

    // ٢) نشاط بره موضوع الدرس: بنستبدله بنشاط من مصطلحات الدرس نفسه
    const terms = lessonTerms({ topic, pages });
    const off = activityProblems(output, terms);
    if (off.length) {
      console.warn('[afaq] نشاط بره موضوع الدرس:', off.map((o) => o.path).join(','));
      const safe = safeActivity(output, { lesson: topic });
      if (off.some((o) => o.path === 'activity')) output = { ...output, activity: safe };
      if (Array.isArray(output.activities)) {
        const list = output.activities.slice();
        for (const o of off) {
          const m = o.path.match(/^activities\[(\d+)\]$/);
          if (m) list[Number(m[1])] = safe;
        }
        output = { ...output, activities: list };
      }
      const line = 'النشاط اللي اتولد كان بيتكلم عن موضوع تاني، فحطيت نشاط من مصطلحات الدرس نفسه — راجعه قبل الحصة.';
      mixWarning = mixWarning ? `${mixWarning} ${line}` : line;
    }

    // ٣) الشرح بيوصف أرقام بكلام عام والكتاب فيه الأرقام
    const vg = vagueSpots(output, { pages });
    if (vg.spots.length) {
      const where = [...new Set(vg.figures.map((f) => f.page).filter(Boolean))];
      const place = where.length ? `صفحة ${where.map((n) => ar(n)).join('، ')}` : 'نص الدرس';
      const line = `الشرح بيوصف أرقام بكلام عام («محدد/معينة») والكتاب فيه الأرقام في ${place}: ${vg.figures.slice(0, 4).map((f) => f.raw).join('، ')}. راجع الشرح.`;
      console.warn('[afaq] شرح vague:', JSON.stringify(vg.spots).slice(0, 300));
      mixWarning = mixWarning ? `${mixWarning} ${line}` : line;
    }
  }

  // الدرس: لو الأقسام الجديدة هي اللي رجعت، بنولّد steps منها للتصدير القديم
  if (kind === 'lesson') output = ensureSteps(output);

  // مخرج فاضي أو رفض؟ منحفظوش في «أعمالي» — بنرجّع خطأ واضح بدل صف بايظ
  const isEmpty =
    !output ||
    (kind === 'lesson' && !(output.steps?.length || output.objectives?.length)) ||
    (kind === 'exam' && !output.questions?.length) ||
    (kind === 'game' && !(output.questions?.length || output.pairs?.length)) ||
    (kind === 'worksheet' && !(output.exercises?.length || output.questions?.length)) ||
    (kind === 'simplify' && !(output.simple || output.plain || output.summary));

  if (isFallback(result) || isEmpty) {
    console.error('[afaq] المخرج مرفوض ومش هيتحفظ:', result.model, JSON.stringify(output).slice(0, 300));

    // الحصة خلصت؟ بندور في المخزون الجاهز قبل ما نقفل الباب في وش المعلم
    const near = await findNearby(supabase, { lessonKey: key, kind });

    // نفس النوع جاهز لنفس الدرس (بمواصفات قريبة): بنخدمه بدل ما نرجّع خطأ
    if (near.exact && near.exact.payload) {
      const approxOutput = { ...near.exact.payload, _srcv: SRC_V };
      const approxTitle = near.exact.title || approxOutput.title || `${topic} — ${subject || ''}`;
      let approxHtml = null;
      if (kind === 'game') approxHtml = buildGameHtml(approxOutput, { subject, grade });
      // الحصة مش خالصة هنا أصلًا (لو كانت خالصة كنا رجّعنا 429 قبل التوليد)،
      // فالكلام لازم يقول الحقيقة: الموديل ماردّش، والمخرج ده من المخزون.
      const approxWarning = 'الخدمة مشغولة دلوقتي، فده مخرج محفوظ لنفس الدرس، من غير توليد جديد. تقدر تدوس «ولّد نسخة جديدة» وتجرّب تاني.';
      const { data: savedApprox, error: approxErr } = await supabase.from('generations').insert({
        user_id: user.id,
        kind,
        title: approxTitle,
        subject,
        grade,
        curriculum_id: curriculum.id,
        inputs,
        output: approxOutput,
        html: approxHtml,
        sources: near.exact.sources || [],
        model: 'prebuilt-approx',
        warning: approxWarning,
      }).select('id').single();
      if (!approxErr && savedApprox?.id) {
        await refund();
        return NextResponse.json({
          id: savedApprox.id,
          title: approxTitle,
          provider: 'prebuilt',
          prebuilt: true,
          approximate: true,
          served_from_store: true,
          quota_exhausted: false,
          warning: approxWarning,
          sources: near.exact.sources || [],
          output: approxOutput,
        });
      }
      console.error('[afaq] approx insert failed:', approxErr?.message || 'no id');
    }

    // مفيش مخرج مخزّن: بنقول الحقيقة — الموديل ماردّش، والحصة لسه فيها
    const others = near.others || [];
    const base = busyBody({ timedOut: false }).error;
    const message = others.length
      ? `${base} عندنا مخرجات جاهزة لنفس الدرس: ${others.map((o) => o.kind_ar).join('، ')}.`
      : base;
    await refund();
    return NextResponse.json({
      error: message,
      warning: result.warning || null,
      reason: 'model_unavailable',
      quota_exhausted: false,
      nearby: others,
      diag: { empty: Boolean(isEmpty), guard: isFallback(result), model: result?.model || null, detail: (result?.warning || '').slice(0, 200) || null },
    }, { status: 503 });
  }

  // العنوان من اللي المعلم كتبه — عنوان الموديل بيتحفظ كعنوان فرعي بس
  const typedTitle = String(topic || '').trim();
  const modelTitle = String(output.title || '').trim();
  const title = typedTitle || modelTitle || `${subject || ''} — ${grade || ''}`.trim();
  if (modelTitle && typedTitle && modelTitle !== typedTitle) output.subtitle = modelTitle;
  // وسم المصدر: أهداف الخطة بتتقارن بنص صفحات المنهج اللي رجعت
  if (kind === 'lesson' && Array.isArray(output.objectives) && output.objectives.length) {
    output.objectiveSources = tagObjectives(output.objectives, pageText(pages));
    output.sourceExplain = SOURCE_EXPLAIN;
  }

  // بوابة الاستشهاد: أي عنصر بيشاور على صفحة مش فيها كلامه بيتشال،
  // بدل ما المعلم يلاقي رقم صفحة غلط. من غير نداء موديل إضافي (حصة مجانية).
  try {
    // الوضع التجريبي المقصود: مفيش استشهادات أصلًا، فالبوابة مش بتتطبق
    // عليه — وإلا بتشيل كل أسئلته وترجّع ورقة فاضية.
    const cit = result.demo === true ? { bad: [], cited: 0, pages: 0 } : verifyCitations(output, pages);
    if (cit.bad.length) {
      // مفيش نداء إصلاح (توفير حصة): كل عنصر بايظ بيتشال على طول
      const fixed = applyPageFixes(output, cit.bad, cit.bad.map((_, i) => ({ index: i + 1, page: null })));
      output = fixed.dropped;
      console.warn(`[afaq] بوابة الاستشهاد: ${cit.bad.length} عنصر اتشال (${kind})`);
    }
  } catch (e) {
    console.error('[afaq] بوابة الاستشهاد فشلت:', e && e.message);
  }

  // لو المخرج فضل فاضي بعد كل الفحوص، ده فشل صريح — مش مخرج للمعلم
  // المحتوى ممكن أسئلة أو أزواج (لعبة المطابقة) أو عناصر أو شرائح
  const hasContent = ['questions', 'pairs', 'items', 'exercises', 'slides', 'scenes', 'sections', 'steps']
    .some((k) => Array.isArray(output?.[k]) && output[k].length);
  const emptyNow = !output || typeof output !== 'object'
    || (Object.keys(output).length === 0)
    || (!hasContent && ['exam', 'game', 'worksheet', 'bank', 'deck', 'story', 'doc', 'lesson'].includes(kind));
  if (emptyNow) {
    await refund();
    return NextResponse.json({
      error: 'المخرج رجع فاضي بعد الفحص، فمش هنحفظه. جرّب تاني، ولو اتكرر ابعت الرسالة اللي في نافذة الأوامر.',
      reason: 'empty_output',
      quota_exhausted: false,
    }, { status: 503 });
  }

  const sources = pickSources(output, pages, curriculum, subject, grade);

  let html = null;
  if (kind === 'game') html = buildGameHtml(output, { subject, grade });

  const row = {
    user_id: user.id,
    kind,
    title,
    subject,
    grade,
    curriculum_id: curriculum?.id || null,
    inputs,
    output: { ...output, _srcv: SRC_V },
    html,
    sources,
    model: result.model,
    warning: mixWarning || result.warning || null,
  };

  let { data: saved, error } = await supabase.from('generations').insert(row).select('id').single();

  // قاعدة بيانات لسه ماشية على schema قديم من غير عمود warning
  if (error && /warning/i.test(error.message)) {
    const { warning, ...legacy } = row;
    ({ data: saved, error } = await supabase.from('generations').insert(legacy).select('id').single());
  }

  if (error) {
    console.error('generations insert failed:', error.message);
    await refund();
    return NextResponse.json({ error: 'المخرج اتولد بس ماقدرتش أحفظه: ' + error.message }, { status: 500 });
  }

  // المخرج الجديد بيتخزن للمخزون كمان، فأول طلب بيدفع والباقي بياخده جاهز
  let stored = false;
  const put = await savePrepared(supabase, {
    curriculumId: curriculum.id,
    lessonKey: key,
    lessonTitle: topic,
    kind,
    hash,
    spec,
    payload: output,
    sources,
    title,
    model: result.model,
    ms: Date.now() - startedAt,
  });
  stored = Boolean(put?.ok);

  return NextResponse.json({
    id: saved?.id,
    title,
    provider: result.provider,
    prebuilt: stored,
    warning: mixWarning || result.warning,
    sources,
    output,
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
