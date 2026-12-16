// ===========================================================
// «فين وصلت» في الرئيسية: آخر الأعمال، وزر كمّل الحزمة.
// كل ده قراءة من جدول generations — مفيش أي توليد.
// ===========================================================

export const KIND_AR_SHORT = {
  lesson: 'خطة درس',
  exam: 'امتحان',
  worksheet: 'ورقة عمل',
  game: 'لعبة',
  simplify: 'تبسيط',
  deck: 'عرض',
  doc: 'مستند',
};

export function resumeCard(gen) {
  if (!gen || !gen.id) return null;
  return {
    id: gen.id,
    kind: gen.kind,
    kindAr: KIND_AR_SHORT[gen.kind] || gen.kind || 'مخرج',
    title: String(gen.title || '').trim() || 'بدون عنوان',
    subject: gen.subject || null,
    grade: gen.grade || null,
    approved: Boolean(gen.approved_at),
    href: `/works/${gen.id}`,
    createdAt: gen.created_at || null,
  };
}

export function resumeCards(gens = [], limit = 3) {
  return (Array.isArray(gens) ? gens : [])
    .map(resumeCard)
    .filter(Boolean)
    .slice(0, limit);
}

export function packResume(gen) {
  if (!gen || !gen.inputs) return null;
  const pack = String(gen.inputs.pack || '').trim();
  const lesson = String(gen.inputs.lesson || gen.title || '').trim();
  if (!pack || !lesson) return null;
  const q = new URLSearchParams({ lesson, pack });
  if (gen.subject) q.set('subject', gen.subject);
  if (gen.grade) q.set('grade', gen.grade);
  if (gen.curriculum_id) q.set('curriculumId', gen.curriculum_id);
  return { pack, lesson, href: `/pack?${q.toString()}` };
}
