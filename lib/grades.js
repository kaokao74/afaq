// ===========================================================
// تطبيع نتيجة التصحيح — منطق خالص، من غير أي مكتبة أو ملف
// عشان يتّختبر لوحده: درجة لكل سؤال، وسبب لكل حكم.
// ===========================================================

export function normalizeGrade(data, totalQuestions) {
  const readable = data?.readable !== false;
  const answers = Array.isArray(data?.answers) ? data.answers : [];
  const verdicts = ['correct', 'wrong', 'partial', 'missing'];
  const clean = answers.map((a, i) => {
    const verdict = verdicts.includes(String(a?.verdict)) ? String(a.verdict) : 'wrong';
    const raw = Number(a?.points);
    const points = Number.isFinite(raw)
      ? Math.max(0, Math.min(1, raw))
      : (verdict === 'correct' ? 1 : verdict === 'partial' ? 0.5 : 0);
    return {
      q: Number(a?.q) || i + 1,
      verdict,
      points,
      given: String(a?.given ?? '').slice(0, 300),
      note: String(a?.note ?? '').slice(0, 300),
      why: String(a?.why ?? '').slice(0, 400),
    };
  });
  const autoScore = clean.reduce((s, a) => s + a.points, 0);
  const score = Number.isFinite(Number(data?.score)) ? Number(data.score) : autoScore;
  const total = Number(data?.total) || totalQuestions || clean.length || 0;
  return {
    // الخصوصية: مش بنستقبل اسم الطالب من الموديل خالص، والورقة بتتعرف باسم الملف
    studentName: '',
    readable,
    answers: clean,
    score: Math.max(0, Math.min(score, total || score)),
    total,
    comment: String(data?.comment || '').trim().slice(0, 400),
  };
}
