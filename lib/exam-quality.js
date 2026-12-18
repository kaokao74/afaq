import { normalizeTf } from './questions.js';
import { ar } from './format.js';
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
// ---------- توزيع الامتحان على المواصفات المطلوبة (مشترك) ----------
// كان في مسار التوليد، واتنقل هنا عشان الحزمة المدموجة تستخدم نفس الحساب
// بالظبط، فمفيش فرق بين مخرج مدموج ومخرج منفرد.
export const EXAM_TYPES = {
  mcq: 'mcq', multiple_choice: 'mcq', multiplechoice: 'mcq', multiple: 'mcq', choice: 'mcq', 'اختيار من متعدد': 'mcq', اختيار: 'mcq',
  tf: 'tf', true_false: 'tf', truefalse: 'tf', 'true/false': 'tf', boolean: 'tf', 'صح وخطأ': 'tf', 'صح و خطأ': 'tf', 'صح/خطأ': 'tf',
  essay: 'essay', short_answer: 'essay', shortanswer: 'essay', short: 'essay', long: 'essay', مقالي: 'essay', مقال: 'essay',
};
export const TYPE_AR = { mcq: 'اختيار من متعدد', tf: 'صح وخطأ', essay: 'مقالي' };

export function examTypeOf(q) {
  const raw = String(q?.type ?? '').trim().toLowerCase();
  return EXAM_TYPES[raw] || EXAM_TYPES[String(q?.type ?? '').trim()] || null;
}

export function normalizeExamSpec(output, inputs) {
  const qs = Array.isArray(output.questions) ? output.questions : [];
  const want = { mcq: Number(inputs.mcq) || 0, tf: Number(inputs.tf) || 0, essay: Number(inputs.essay) || 0 };
  const buckets = { mcq: [], tf: [], essay: [] };
  for (const q of qs) {
    const t = examTypeOf(q);
    if (t) buckets[t].push({ ...q, type: t });
  }
  const picked = [];
  const short = [];
  for (const t of ['mcq', 'tf', 'essay']) {
    const have = buckets[t].length;
    if (have < want[t]) short.push({ t, want: want[t], have });
    picked.push(...buckets[t].slice(0, want[t]));
  }
  const out = { ...output, questions: picked.map(normalizeTf) };
  delete out.notes;
  delete out.self_assessment;
  const warning = short.length
    ? `العدد اللي طلع أقل من المطلوب في ${short.map((x) => `${TYPE_AR[x.t]} (${ar(x.have)} بدل ${ar(x.want)})`).join(' و')}. جرّب تولّد تاني لو محتاج العدد بالظبط.`
    : null;
  return { output: out, warning };
}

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

// تحذير النقص الحقيقي بس — مش «كمّلنا الأسئلة الناقصة» ولا أي كلام فيه كلمة ناقص
export function isShortfallWarning(warning) {
  return /عن العدد المطلوب|أقل من المطلوب|فاضل\s*[٠-٩0-9]/.test(String(warning || ''));
}

// كلمات السؤال من غير الحشو: منها بنعرف إذا كان بيسأل عن نفس الفكرة
const STOP = new Set(['في', 'من', 'على', 'عن', 'إلى', 'الى', 'التي', 'الذي', 'هو', 'هي', 'ما', 'ماذا',
  'أي', 'اي', 'مما', 'يلي', 'كل', 'مع', 'بين', 'أن', 'ان', 'لا', 'لم', 'قد', 'هذا', 'هذه', 'ذلك',
  'يكون', 'تكون', 'كان', 'كانت', 'تم', 'ثم', 'أو', 'او', 'و', 'ب', 'ل', 'عنها', 'فيه', 'فيها']);

export function ideaTokens(text) {
  return String(text || '')
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[^\u0621-\u064A\s]/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^(ال|و|ب|ف|ك|ل)/, ''))
    .filter((w) => w.length > 2 && !STOP.has(w));
}

// نفس الفكرة لو الكلمات الجوهرية متطابقة تقريبًا
export function isDuplicateIdea(a, b, threshold = 0.6) {
  const A = new Set(ideaTokens(a));
  const B = new Set(ideaTokens(b));
  if (!A.size || !B.size) return false;
  let shared = 0;
  for (const w of A) if (B.has(w)) shared += 1;
  return shared / Math.min(A.size, B.size) >= threshold;
}

// مفتاح الإجابة: نفس الإجابة + نفس الموضوع = نفس السؤال بصياغة تانية
export function answerKey(q) {
  return String(q?.answer ?? '')
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه')
    .replace(/[^\u0621-\u064A0-9]/g, '')
    .trim();
}

// سؤالين بيسألوا عن نفس الحاجة؟ النص لوحده مش كفاية:
// سؤالين بنفس الإجابة وبنفس الكلمات الجوهرية = تكرار
export function sameQuestion(a, b, threshold = 0.6) {
  if (isDuplicateIdea(a?.text, b?.text, threshold)) return true;
  const ka = answerKey(a);
  const kb = answerKey(b);
  if (ka && kb && ka === kb && isDuplicateIdea(a?.text, b?.text, Math.max(0.34, threshold - 0.26))) return true;
  return false;
}

// بيرمي السؤال اللي فكرته مكررة (بيسيب الأول) — واللي بيترمي بيتعوّض بالـtop-up
export function dedupeIdeas(questions, { threshold = 0.6 } = {}) {
  const kept = [];
  const dropped = [];
  for (const q of questions || []) {
    const dup = kept.find((k) => sameQuestion(k, q, threshold));
    if (dup) dropped.push({ text: clean(q?.text).slice(0, 80), sameAs: clean(dup.text).slice(0, 80) });
    else kept.push(q);
  }
  return { kept, dropped };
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
    // الإكمال مابيضيفش نفس نص سؤال موجود بالظبط (التكرار الحقيقي بيتشال بعد كده)
    const same = (x) => clean(x?.text).toLowerCase();
    if (qs.some((k) => same(k) && same(k) === same(q))) continue;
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
