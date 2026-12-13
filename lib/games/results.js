// ===========================================================
// بناء شيت نتايج غرفة الصف (Excel) — طالب لكل صف + ملخص في الآخر
// كل سؤال بيتسجل فيه اللي الطالب اختاره فعلًا، مش علامة صح وبس
// ===========================================================
const AR = '٠١٢٣٤٥٦٧٨٩';
const arn = (n) => String(n).split('').map((d) => AR[Number(d)] || d).join('');

const markOf = (a) => {
  if (!a) return '';
  const given = String(a.given ?? '').trim();
  const head = a.correct ? '✓' : '✗';
  return given ? `${head} ${given}` : head;
};

export function buildResultsAoa(state) {
  const players = Array.isArray(state?.players) ? state.players : [];
  const maxQ = players.reduce((m, p) => Math.max(m, (p.answers || []).length), 0);

  const header = ['الطالب', 'الدرجة', 'من', 'النسبة %', 'خلص؟', ...Array.from({ length: maxQ }, (_, i) => `س${arn(i + 1)}`)];

  const rows = players.map((p) => {
    const score = (p.answers || []).filter((a) => a.correct).length || p.score || 0;
    const total = (p.answers || []).length || p.total || 0;
    const pct = total ? Math.round((score / total) * 100) : 0;
    const marks = Array.from({ length: maxQ }, (_, i) => markOf((p.answers || []).find((x) => x.index === i)));
    return [p.name, score, total, pct, p.finished ? 'خلص' : 'لسه', ...marks];
  });

  const scored = players.filter((p) => ((p.answers || []).length || p.total || 0) > 0);
  const avg = scored.length
    ? Math.round((scored.reduce((s, p) => {
      const total = (p.answers || []).length || p.total || 0;
      const score = (p.answers || []).filter((a) => a.correct).length || p.score || 0;
      return s + (total ? score / total : 0);
    }, 0) / scored.length) * 1000) / 10
    : 0;
  const finishedCount = players.filter((p) => p.finished).length;

  const summaryTitle = Array.from({ length: Math.max(header.length, 3) }, (_, i) => (i === 0 ? 'ملخص الغرفة' : ''));
  const summaryHead = ['متوسط النسبة %', 'خلصوا', 'عدد الطلاب'];
  const summaryValues = [avg, `${finishedCount} من ${players.length}`, players.length];

  return {
    aoa: [header, ...rows, summaryTitle, summaryHead, summaryValues],
    maxQ,
    average: avg,
    count: players.length,
  };
}
