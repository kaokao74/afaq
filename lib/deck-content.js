// ===========================================================
// نص مختصر من مخرج العمل — بيستخدمه تصدير الـPowerPoint
// وصفحة «عروض PowerPoint» عشان النداء يبقى رخيص
// ===========================================================
export function contentOf(kind, o = {}) {
  const lines = [];
  if (kind === 'exam') {
    (o.questions || []).slice(0, 12).forEach((q, i) => {
      lines.push(`${i + 1}) ${q.text}`);
      if (q.options?.length) lines.push(`الاختيارات: ${q.options.join(' / ')}`);
      if (q.answer) lines.push(`الإجابة: ${q.answer}`);
    });
  } else if (kind === 'worksheet') {
    (o.exercises || []).slice(0, 12).forEach((e, i) => lines.push(`${i + 1}) ${e.text}`));
    if (o.instructions) lines.push(`التعليمات: ${o.instructions}`);
  } else if (kind === 'simplify') {
    ['simple', 'analogy', 'example'].forEach((k) => o[k] && lines.push(`${k}: ${o[k]}`));
  } else if (kind === 'game') {
    (o.questions || o.pairs || []).slice(0, 12).forEach((q, i) => {
      lines.push(`${i + 1}) ${q.q || `${q.left} ← ${q.right}`}`);
    });
  } else if (kind === 'lesson') {
    if (o.objectives?.length) lines.push('الأهداف: ' + o.objectives.join(' | '));
    (o.steps || []).forEach((s) => lines.push(`${s.title}: ${s.detail}`));
    if (o.activity) lines.push(`نشاط: ${o.activity.title} — ${o.activity.detail}`);
    if (o.homework) lines.push(`الواجب: ${o.homework}`);
  }
  return lines.join('\n').slice(0, 6000);
}
