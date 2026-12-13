// ===========================================================
// سؤال صح/خطأ لازم يبقى اختيارين بس: صح أو خطأ.
// الموديل ساعات بيرجّع أربع اختيارات (صواب/خطأ/ربما/غير ذلك)،
// فبنمرّر كل الأسئلة من هنا قبل العرض أو التصدير أو التسليم.
// ===========================================================
export const TF_OPTIONS = ['صح', 'خطأ'];
const TRUE_WORDS = ['صح', 'صواب', 'صحيح', 'true', 'نعم'];

export function normalizeTf(q) {
  if (!q || typeof q !== 'object') return q;
  const type = String(q.type ?? '').trim().toLowerCase();
  if (type !== 'tf') return q;
  const raw = String(q.answer ?? '').trim();
  const low = raw.toLowerCase();
  const isTrue = q.correct === true || TRUE_WORDS.some((w) => low === w || low.startsWith(w));
  return { ...q, type: 'tf', options: TF_OPTIONS.slice(), answer: isTrue ? 'صح' : 'خطأ' };
}

export function normalizeQuestions(qs) {
  return Array.isArray(qs) ? qs.map(normalizeTf) : [];
}

export function normalizeGeneration(gen) {
  if (!gen || gen.kind !== 'exam' || !gen.output) return gen;
  return { ...gen, output: { ...gen.output, questions: normalizeQuestions(gen.output.questions) } };
}
