// ===========================================================
// عمق ورقة العمل: كل تمرين بمستواه وتلميحه وإجابته وصفحة الكتاب،
// والملخص بيتحسب من التمارين نفسها.
// ===========================================================

const clean = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
const ar = (n) => String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);

// دقايق واقعية لكل تمرين حسب مستواه: ورقة عمل عادية ١٠–٢٥ دقيقة
const MINUTES_PER_LEVEL = { easy: 3, medium: 4, hard: 6 };

export function estimateMinutes(exercises = []) {
  const raw = (exercises || []).reduce((n, ex) => n + (MINUTES_PER_LEVEL[ex.level] || 4), 0);
  return Math.min(30, Math.max(10, raw));
}

// مدة معقولة: رقم الموديل لو منطقي، وإلا المحسوب من التمارين
export function resolveDuration(output = {}, exercises = []) {
  const text = clean(output.duration || output.time);
  const digits = text.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  const n = Number((digits.match(/\d+/) || [])[0]);
  if (Number.isFinite(n) && n >= 8 && n <= 45) return { minutes: n, text: `${ar(n)} دقيقة`, source: 'model' };
  const est = estimateMinutes(exercises);
  return { minutes: est, text: `${ar(est)} دقيقة`, source: 'computed' };
}

// تعليمة عامة مش من الدرس؟ تختفي بدل ما تبقى فيلر
const GENERIC = /^(اقرا|اقرأ|أجب|اجب|حل|اكتب في المساحة|اقرأ السؤال ثم أجب|أجب في المساحة)/;
export function specificInstructions(text) {
  const t = clean(text);
  if (!t) return '';
  if (t.length < 25) return '';
  if (GENERIC.test(t) && !/صفحة|الدرس|الكتاب|خريطة/.test(t)) return '';
  return t;
}

export const LEVEL_AR = { easy: 'سهل', medium: 'متوسط', hard: 'متحدٍ' };
const LEVELS = ['easy', 'medium', 'hard'];

export function normalizeWorksheet(output = {}) {
  const o = output || {};
  const key = Array.isArray(o.answer_key) ? o.answer_key : [];
  const raw = Array.isArray(o.exercises) ? o.exercises : [];

  const exercises = raw.map((ex, i) => ({
    text: clean(ex?.text || ex?.question),
    level: LEVELS.includes(ex?.level) ? ex.level : 'medium',
    hint: clean(ex?.hint),
    // الإجابة من التمرين نفسه، ولو مش موجودة من مفتاح الإجابة القديم
    answer: clean(ex?.answer) || clean(key[i]),
    page: Number(ex?.page) || null,
    space: Number(ex?.space) || 0,
  })).filter((ex) => ex.text);

  const byLevel = { easy: 0, medium: 0, hard: 0 };
  for (const ex of exercises) byLevel[ex.level] += 1;

  const duration = resolveDuration(o, exercises);

  return {
    exercises,
    byLevel,
    duration,
    instructions: specificInstructions(o.instructions),
    total: exercises.length,
    completeAnswers: exercises.length > 0 && exercises.every((ex) => ex.answer),
    withPages: exercises.filter((ex) => ex.page).length,
    hasDepth: Boolean(o.duration || exercises.some((ex) => ex.hint || ex.level !== 'medium' || ex.page)),
  };
}
