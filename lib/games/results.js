// ===========================================================
// بناء شيت نتايج غرفة الصف (Excel) — طالب لكل صف + صف ملخص
// ===========================================================
const AR = '٠١٢٣٤٥٦٧٨٩';
const arn = (n) => String(n).split('').map((d) => AR[Number(d)] || d).join('');

export function buildResultsAoa(state) {
  const players = Array.isArray(state?.players) ? state.players : [];
  const maxQ = players.reduce((m, p) => Math.max(m, (p.answers || []).length), 0);
  const header = ['الطالب', 'الدرجة', 'من', 'النسبة %', 'خلص؟', ...Array.from({ length: maxQ }, (_, i) => `س${arn(i + 1)}`)];

  const rows = players.map((p) => {
    const pct = p.total ? Math.round((p.score / p.total) * 100) : 0;
    const marks = Array.from({ length: maxQ }, (_, i) => {
      const a = (p.answers || []).find((x) => x.index === i);
      if (!a) return '';
      return a.correct ? '✓' : '✗';
    });
    return [p.name, p.score, p.total, pct, p.finished ? 'خلص' : 'لسه', ...marks];
  });

  const scored = players.filter((p) => p.total > 0);
  const avg = scored.length
    ? Math.round((scored.reduce((s, p) => s + p.score / p.total, 0) / scored.length) * 1000) / 10
    : 0;
  const finishedCount = players.filter((p) => p.finished).length;

  return {
    aoa: [header, ...rows, [], ['ملخص', '', '', `${avg}%`, `${finishedCount} من ${players.length} خلصوا`, '']],
    maxQ,
    average: avg,
    count: players.length,
  };
}
