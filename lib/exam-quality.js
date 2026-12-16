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
