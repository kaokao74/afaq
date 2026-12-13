// ===========================================================
// من خطة درس محفوظة لسلايدات فيديو — من غير أي نداء موديل
// كل سلايد: عنوان + نقط + نص التعليق الصوتي
// ===========================================================

function clean(s) {
  return String(s || '').replace(/\s+/g, ' ').trim();
}

function splitPoints(text, max = 4) {
  const raw = clean(text);
  if (!raw) return [];
  const parts = raw
    .split(/\n+/)
    .flatMap((l) => l.split(/(?<=[.!؟])\s+/))
    .map((s) => s.replace(/^[-•\s]+/, '').trim())
    .filter(Boolean);
  const out = (parts.length ? parts : [raw]).slice(0, max);
  return out.map((s) => (s.length > 150 ? s.slice(0, 147) + '…' : s));
}

export function slidesFromLesson(gen) {
  const o = gen?.output || {};
  const slides = [];

  slides.push({
    kind: 'cover',
    title: clean(gen?.title) || 'درس',
    subtitle: [gen?.subject, gen?.grade].filter(Boolean).join(' · '),
    points: [],
    narration: `أهلاً بيكم. النهاردة هنشرح ${clean(gen?.title) || 'الدرس'}.`,
  });

  const objectives = (o.objectives || []).map(clean).filter(Boolean).slice(0, 5);
  if (objectives.length) {
    slides.push({
      kind: 'content',
      title: 'أهداف الدرس',
      points: objectives,
      narration: `في آخر الدرس، المفروض الطالب يكون قادر على: ${objectives.join('، و')}.`,
    });
  }

  (o.steps || []).slice(0, 6).forEach((s, i) => {
    const points = splitPoints(s.detail);
    if (!points.length) return;
    slides.push({
      kind: 'content',
      title: clean(s.title) || `خطوة ${i + 1}`,
      note: s.minutes ? `${s.minutes} دقيقة` : '',
      points,
      narration: `${clean(s.title)}. ${points.join(' ')}`,
    });
  });

  if (o.activity) {
    const points = splitPoints(o.activity.detail);
    slides.push({
      kind: 'content',
      title: clean(o.activity.title) || 'نشاط',
      points,
      narration: `نشاط سريع: ${clean(o.activity.title)}. ${points.join(' ')}`,
    });
  }

  const summary = [];
  (o.assessment?.items || []).slice(0, 2).forEach((x) => summary.push(clean(x)));
  if (o.homework) summary.push('الواجب: ' + clean(o.homework));
  if (summary.length) {
    slides.push({
      kind: 'summary',
      title: 'الملخص والتقييم',
      points: summary.slice(0, 4),
      narration: `خلاصة الدرس: ${summary.join('، و')}.`,
    });
  }

  return slides.slice(0, 9);
}
