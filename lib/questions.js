// ===========================================================
// سؤال صح/خطأ لازم يبقى اختيارين بس: صح أو خطأ.
// الموديل ساعات بيرجّع أربع اختيارات (صواب/خطأ/ربما/غير ذلك)،
// فبنمرّر كل الأسئلة من هنا قبل العرض أو التصدير أو التسليم.
// ===========================================================
export const TF_OPTIONS = ['صح', 'خطأ'];
const TRUE_WORDS = ['صح', 'صواب', 'صحيح', 'true', 'نعم'];
const FALSE_WORDS = ['خطا', 'غلط', 'false', 'مش صح', 'غير صحيح'];

const arNorm = (v) => String(v ?? '')
  .replace(/[أإآ]/g, 'ا')
  .replace(/[\u064B-\u0652]/g, '')
  .replace(/\s+/g, ' ')
  .trim();

// صح ولا خطأ؟ الموديل ساعات بيكتب التصحيح بدل الكلمة («ثلاثة قرون» بدل «خطأ»)،
// فبنقارن كلامه بنص العبارة: اتعدّل جواها يبقى صح، اتغيّر يبقى خطأ.
export function tfAnswerOf(q = {}) {
  if (q.correct === true) return 'صح';
  if (q.correct === false) return 'خطأ';
  const raw = String(q.answer ?? '').trim();
  const low = arNorm(raw).toLowerCase();
  if (!low) return 'خطأ';
  if (FALSE_WORDS.some((w) => low.startsWith(arNorm(w)))) return 'خطأ';
  if (TRUE_WORDS.some((w) => low === arNorm(w) || low.startsWith(arNorm(w)))) return 'صح';
  const stmt = arNorm(q.text);
  if (stmt && raw) return stmt.includes(arNorm(raw)) ? 'صح' : 'خطأ';
  return 'خطأ';
}

export function normalizeTf(q) {
  if (!q || typeof q !== 'object') return q;
  const type = String(q.type ?? '').trim().toLowerCase();
  if (type !== 'tf') return q;
  return { ...q, type: 'tf', options: TF_OPTIONS.slice(), answer: tfAnswerOf(q) };
}

export function normalizeQuestions(qs) {
  return Array.isArray(qs) ? qs.map(normalizeTf) : [];
}

export function normalizeGeneration(gen) {
  if (!gen || gen.kind !== 'exam' || !gen.output) return gen;
  return { ...gen, output: { ...gen.output, questions: normalizeQuestions(gen.output.questions) } };
}
