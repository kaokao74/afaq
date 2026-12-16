// ===========================================================
// شرائح من المخرج نفسه، من غير أي نداء للموديل.
// التصدير مش عملية توليد: لو مفيش عرض متجهز، بنبني الشرائح من نص
// المخرج اللي عندنا بالفعل. النتيجة أبسط من عرض الموديل، بس مجانية
// وفورية ومفيهاش أي محتوى مخترع.
// ===========================================================

const clean = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();

function lessonSections(o) {
  const out = [];
  if (o.objectives?.length) out.push({ title: 'أهداف الدرس', bullets: o.objectives.map(clean).filter(Boolean) });
  const steps = Array.isArray(o.steps) ? o.steps : [];
  steps.forEach((s) => {
    const bullets = [clean(s.detail), s.minutes ? `الوقت: ${s.minutes} دقيقة` : null].filter(Boolean);
    if (bullets.length) out.push({ title: clean(s.title) || 'خطوة', bullets });
  });
  if (o.activity?.title || o.activity?.detail) {
    out.push({ title: clean(o.activity.title) || 'نشاط', bullets: [clean(o.activity.detail)].filter(Boolean) });
  }
  if (o.assessment?.items?.length) out.push({ title: clean(o.assessment.title) || 'تقييم سريع', bullets: o.assessment.items.map(clean) });
  if (o.homework) out.push({ title: 'الواجب', bullets: [clean(o.homework)] });
  return out;
}

function examSections(o) {
  const qs = Array.isArray(o.questions) ? o.questions : [];
  const out = [];
  if (!qs.length) return out;
  out.push({ title: 'مواصفات الامتحان', bullets: [`عدد الأسئلة: ${qs.length}`, o.duration ? `المدة: ${o.duration}` : 'المدة: حسب ما تحدد'].filter(Boolean) });
  // كل ٤ أسئلة في سلايد
  for (let i = 0; i < qs.length; i += 4) {
    const group = qs.slice(i, i + 4);
    out.push({
      title: `أسئلة ${i + 1}–${i + group.length}`,
      bullets: group.map((q, j) => `${i + j + 1}) ${clean(q.text)}`),
      notes: group.map((q, j) => `${i + j + 1}) الإجابة: ${clean(q.answer)}`).join(' · '),
    });
  }
  return out;
}

function worksheetSections(o) {
  const ex = Array.isArray(o.exercises) ? o.exercises : [];
  const out = [];
  if (o.instructions) out.push({ title: 'التعليمات', bullets: [clean(o.instructions)] });
  for (let i = 0; i < ex.length; i += 4) {
    const group = ex.slice(i, i + 4);
    out.push({
      title: `تمارين ${i + 1}–${i + group.length}`,
      bullets: group.map((e, j) => `${i + j + 1}) ${clean(e.text)}`),
      notes: (o.answer_key || []).slice(i, i + group.length).map((a, j) => `${i + j + 1}) ${clean(a)}`).join(' · '),
    });
  }
  return out;
}

function simplifySections(o) {
  const out = [];
  if (o.simple) out.push({ title: 'الشرح ببساطة', bullets: [clean(o.simple)] });
  if (o.analogy) out.push({ title: 'تشبيه', bullets: [clean(o.analogy)] });
  if (o.example) out.push({ title: 'مثال', bullets: [clean(o.example)] });
  if (o.check?.question) out.push({ title: 'سؤال تأكد', bullets: [clean(o.check.question)], notes: clean(o.check.answer) });
  return out;
}

function gameSections(o) {
  const out = [];
  if (o.type === 'match' && Array.isArray(o.pairs)) {
    for (let i = 0; i < o.pairs.length; i += 5) {
      out.push({ title: 'طابق', bullets: o.pairs.slice(i, i + 5).map((p) => `${clean(p.left)} ← ${clean(p.right)}`) });
    }
    return out;
  }
  const qs = Array.isArray(o.questions) ? o.questions : [];
  for (let i = 0; i < qs.length; i += 4) {
    out.push({
      title: `أسئلة اللعبة ${i + 1}–${i + Math.min(4, qs.length - i)}`,
      bullets: qs.slice(i, i + 4).map((q, j) => `${i + j + 1}) ${clean(q.q || q.text)}`),
      notes: qs.slice(i, i + 4).map((q, j) => `${i + j + 1}) ${clean(q.answer)}`).join(' · '),
    });
  }
  return out;
}

// المدخل: { kind, output, title, subject, grade } → أقسام جاهزة لـbuildDeck
export function localSections({ kind, output, title, subject, grade } = {}) {
  const o = output || {};
  let sections = [];
  if (kind === 'lesson') sections = lessonSections(o);
  else if (kind === 'exam') sections = examSections(o);
  else if (kind === 'worksheet') sections = worksheetSections(o);
  else if (kind === 'simplify') sections = simplifySections(o);
  else if (kind === 'game') sections = gameSections(o);
  if (!sections.length) {
    // آخر حل: عنوان + أول سطر محتوى، عشان الملف ميبقاش فاضي
    const first = Object.values(o).find((v) => typeof v === 'string' && v.trim());
    sections = [{ title: clean(title) || 'الدرس', bullets: [clean(first) || `${subject || ''} ${grade || ''}`.trim() || 'محتوى الدرس'] }];
  }
  return sections;
}
