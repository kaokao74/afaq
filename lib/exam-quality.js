// ===========================================================
// فحص بنيوي لأسئلة الامتحان قبل ما تتحفظ أو تتعرض.
// السبب: الموديل ساعات بيطلع سؤال نصه ناقص (فيه «...») والاختيارات
// مابتكمّلوش النص، فالسؤال مش بيتجاوب أصلًا. الفحص هنا بيرفض السؤال
// ده بدل ما يوصلك في الامتحان.
// القواعد كلها شكلية (بنية السؤال)، مش تقييم لمحتوى علمي.
// ===========================================================

const ELLIPSIS = /\.\.\.|…/;
// كلمات لو السؤال خلص بيها يبقى ناقص ومحتاج تكملة
const DANGLING = /(\s|^)(هي|هو|من|في|على|إلى|عن|أن|إن|التي|الذي|بين|حيث|وهي|وهو|مثل)$/;
const MAX_OPTION = 120;
const MIN_STEM = 12;

const clean = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();

// مشاكل نص السؤال
export function stemProblems(text) {
  const t = clean(text);
  const out = [];
  if (t.length < MIN_STEM) out.push('stem_too_short');
  if (ELLIPSIS.test(t)) out.push('stem_has_ellipsis');
  if (DANGLING.test(t)) out.push('stem_dangling');
  return out;
}

// فحص سؤال واحد. بيرجّع { ok, reasons }
export function validateQuestion(q) {
  const reasons = [];
  const type = clean(q?.type || 'mcq');
  const text = clean(q?.text);
  if (!text) return { ok: false, reasons: ['no_text'] };

  if (type === 'essay') {
    if (!clean(q?.answer)) reasons.push('essay_without_answer');
    return { ok: reasons.length === 0, reasons };
  }

  reasons.push(...stemProblems(text));

  const options = Array.isArray(q?.options) ? q.options.map(clean).filter(Boolean) : [];
  if (type === 'tf') {
    if (options.length !== 2) reasons.push('tf_needs_two_options');
  } else {
    if (options.length !== 4) reasons.push('mcq_needs_four_options');
    const uniq = new Set(options);
    if (uniq.size !== options.length) reasons.push('duplicate_options');
    if (options.some((o) => o.length > MAX_OPTION)) reasons.push('option_too_long');
    if (options.some((o) => ELLIPSIS.test(o))) reasons.push('option_has_ellipsis');
  }

  const answer = clean(q?.answer);
  if (!answer) reasons.push('no_answer');
  else if (options.length && !options.includes(answer)) reasons.push('answer_not_in_options');

  return { ok: reasons.length === 0, reasons };
}

// فحص الامتحان كله: بيرجّع الأسئلة السليمة وعدد اللي اتشال وأسبابه
export function cleanExam(output) {
  const questions = Array.isArray(output?.questions) ? output.questions : [];
  const kept = [];
  const dropped = [];
  for (const q of questions) {
    const v = validateQuestion(q);
    if (v.ok) kept.push(q);
    else dropped.push({ text: clean(q?.text).slice(0, 80), reasons: v.reasons });
  }
  return { output: { ...output, questions: kept }, kept: kept.length, dropped };
}

// رسالة عربية للمعلم لو فيه أسئلة اتشالت
export function droppedMessage(dropped) {
  if (!dropped || !dropped.length) return null;
  return `شيلت ${dropped.length} سؤال لأن نص السؤال أو اختياراته مكانوش مكتملين (زي نص فيه «...» أو اختيارات مابتكمّلش السؤال). جرّب تولّد تاني لو محتاج العدد كامل.`;
}

// كم سؤال ناقص لكل نوع؟
export function missingCounts(questions, want = {}) {
  const have = { mcq: 0, tf: 0, essay: 0 };
  for (const q of questions || []) {
    const t = ['mcq', 'tf', 'essay'].includes(q?.type) ? q.type : 'mcq';
    have[t] += 1;
  }
  const out = {};
  for (const t of ['mcq', 'tf', 'essay']) {
    const w = Number(want[t]) || 0;
    if (w > have[t]) out[t] = w - have[t];
  }
  return out;
}

// بنضم الأسئلة الإضافية بالعدد الناقص بس، واللي مش سليم بيتجاهل
export function appendQuestions(output, extra = [], want = {}) {
  const qs = Array.isArray(output?.questions) ? [...output.questions] : [];
  const deficit = missingCounts(qs, want);
  const added = [];
  for (const q of extra || []) {
    if (!validateQuestion(q).ok) continue;
    const t = ['mcq', 'tf', 'essay'].includes(q?.type) ? q.type : 'mcq';
    if (!deficit[t]) continue;
    qs.push(q);
    deficit[t] -= 1;
    if (!deficit[t]) delete deficit[t];
    added.push(q);
  }
  return { output: { ...output, questions: qs }, added, deficit };
}

// الإكمال: بيحاول يطلب الناقص بس، مرتين بالكتير، والشرط هو النقص نفسه مش سبب الشيل
export async function topUpExam({ output, want = {}, ask, attempts = 2 }) {
  let out = output;
  let deficit = missingCounts(out?.questions || [], want);
  let added = 0;
  for (let i = 0; i < attempts && Object.keys(deficit).length; i++) {
    let extra = [];
    try {
      extra = await ask(deficit);
    } catch (e) {
      break;
    }
    const merged = appendQuestions(out, Array.isArray(extra) ? extra : [], want);
    if (!merged.added.length) continue;   // محاولة تانية يمكن تنجح
    out = merged.output;
    added += merged.added.length;
    deficit = missingCounts(out?.questions || [], want);
  }
  return { output: out, added, deficit };
}

// رسالة دقيقة: كام سؤال ناقص وبأي نوع
export function shortExamMessage(deficit) {
  const d = deficit || {};
  const parts = [];
  const ar = (n) => String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
  if (d.mcq) parts.push(`${ar(d.mcq)} اختيار من متعدد`);
  if (d.tf) parts.push(`${ar(d.tf)} صح وخطأ`);
  if (d.essay) parts.push(`${ar(d.essay)} مقالي`);
  if (!parts.length) return null;
  return `الامتحان ناقص ${parts.join(' و ')} عن العدد المطلوب.`;
}
