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

// ===========================================================
// جاهزية ورقة العمل قبل الطبع: إجابة لكل تمرين، تدرّج من الأسهل،
// مساحة للكتابة، وصفحة كتاب. الناقص بيتقال بالاسم.
// ===========================================================
const LEVEL_RANK = { easy: 0, medium: 1, hard: 2 };

export function worksheetReadiness(output = {}) {
  const ws = normalizeWorksheet(output);
  const gaps = [];
  const list = ws.exercises;

  if (!list.length) gaps.push('الورقة مفيهاش تمارين');
  if (list.length && list.length < 3) gaps.push('أقل من ٣ تمارين — ورقة قصيرة أوي');

  const missingAnswer = list.filter((ex) => !ex.answer).length;
  if (missingAnswer) gaps.push(`${missingAnswer} تمرين من غير إجابة نموذجية`);

  // التدرّج: لازم الترتيب ما ينزلش لمستوى أسهل بعد مستوى أصعب
  let drop = 0;
  for (let i = 1; i < list.length; i += 1) {
    if (LEVEL_RANK[list[i].level] < LEVEL_RANK[list[i - 1].level]) drop += 1;
  }
  if (drop) gaps.push(`${drop} تمرين مرتب مش متدرّج من الأسهل للأصعب`);

  const hardNoHint = list.filter((ex) => ex.level === 'hard' && !ex.hint).length;
  if (hardNoHint) gaps.push(`${hardNoHint} تمرين صعب من غير تلميح`);

  const noPage = list.filter((ex) => !ex.page).length;
  if (list.length && noPage === list.length) gaps.push('مفيش أي تمرين مربوط بصفحة الكتاب');

  if (ws.duration.minutes < 8) gaps.push('المدة أقل من ٨ دقايق');

  // ترتيب مقترح: من الأسهل للأصعب، والترتيب الأصلي محفوظ
  const ordered = list
    .map((ex, i) => ({ ...ex, _i: i }))
    .sort((a, b) => (LEVEL_RANK[a.level] - LEVEL_RANK[b.level]) || (a._i - b._i))
    .map((ex, i) => ({ ...ex, order: i + 1 }));

  const pages = [...new Set(list.map((ex) => ex.page).filter(Boolean))].sort((a, b) => a - b);

  return {
    ready: gaps.length === 0,
    gaps,
    ordered,
    summary: {
      total: ws.total,
      minutes: ws.duration.minutes,
      byLevel: ws.byLevel,
      pages,
      withHints: list.filter((ex) => ex.hint).length,
    },
    teacherNote: ws.total
      ? `${ar(ws.total)} تمرين في ${ws.duration.text}${pages.length ? ` — صفحات ${pages.map(ar).join(' · ')}` : ''}`
      : '',
  };
}
