// ===========================================================
// عمق التحضير: أقسام الدرس (سكربت المعلم، الدقايق، معيار النجاح)،
// شرح المفهوم بمثال محلي، الأخطاء الشائعة، والتمييز بين الطلبة.
// القاعدة: كل ده بيتعرض في الصفحة، والتصدير القديم يفضل شغال زي ما هو.
// ===========================================================

// قوالب تحضير الدرس: نفس التقسيم اللي المعلم بيشوفه في المنصات الكبيرة
export const LESSON_TEMPLATES = [
  {
    key: 'standard',
    label: 'درس قياسي',
    sections: ['التهيئة / المراجعة', 'الشرح والعرض', 'نشاط الطالب', 'التقويم الختامي'],
  },
  {
    key: 'e5',
    label: 'نموذج 5E',
    sections: ['التهيئة (Engage)', 'الاستكشاف (Explore)', 'الشرح (Explain)', 'التطبيق (Elaborate)', 'التقويم (Evaluate)'],
  },
  {
    key: 'gagne',
    label: 'أحداث غانيي التسعة',
    sections: [
      'جذب الانتباه', 'إخبار المتعلم بالأهداف', 'استرجاع التعلم السابق', 'تقديم المحتوى',
      'تقديم الإرشاد', 'إتاحة التدريب', 'تقديم التغذية الراجعة', 'تقييم الأداء', 'تعزيز الحفظ والنقل',
    ],
  },
];

export function templateOf(key) {
  return LESSON_TEMPLATES.find((t) => t.key === key) || LESSON_TEMPLATES[0];
}

const clean = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();

function listOf(v) {
  if (!Array.isArray(v)) return [];
  return v.map(clean).filter(Boolean);
}

// شرح المفهوم: ممكن ييجي نص، أو كائن فيه idea/example
export function normalizeConcept(value) {
  if (!value) return null;
  if (typeof value === 'string') {
    const idea = clean(value);
    return idea ? { idea, example: '' } : null;
  }
  const idea = clean(value.idea || value.text || value.summary);
  const example = clean(value.example || value.local_example);
  return idea || example ? { idea, example } : null;
}

export function normalizeLesson(output = {}) {
  const o = output || {};
  const sections = (Array.isArray(o.sections) ? o.sections : [])
    .filter((s) => s && (clean(s.title) || clean(s.teacherScript) || clean(s.detail)))
    .map((s) => ({
      title: clean(s.title),
      minutes: Number(s.minutes) || 0,
      teacherScript: clean(s.teacherScript || s.detail),
      studentAction: clean(s.studentAction),
      successCriteria: clean(s.successCriteria),
      materials: listOf(s.materials),
    }));

  // التصدير القديم بيقرا steps — لو مش موجودة بنبنيها من الأقسام
  const steps = (Array.isArray(o.steps) && o.steps.length)
    ? o.steps
    : sections.map((s) => ({ title: s.title, minutes: s.minutes, detail: s.teacherScript }));

  const totalMinutes = sections.reduce((n, s) => n + s.minutes, 0);

  const misconceptions = (Array.isArray(o.misconceptions) ? o.misconceptions : [])
    .filter((m) => m && (clean(m.wrong) || clean(m.correct)))
    .map((m) => ({ wrong: clean(m.wrong), why: clean(m.why), correct: clean(m.correct) }));

  const diff = o.differentiation || {};
  const weak = listOf(diff.weak || o.for_weak);
  const advanced = listOf(diff.advanced || o.for_advanced);

  const concept = normalizeConcept(o.concept);

  return {
    sections,
    steps,
    totalMinutes,
    misconceptions,
    weak,
    advanced,
    concept,
    hasDepth: Boolean(sections.length || misconceptions.length || weak.length || advanced.length || concept),
  };
}

// بتضمن إن steps موجودة قبل الحفظ، فأي تصدير قديم بيفضل شغال
export function ensureSteps(output = {}) {
  const o = output || {};
  if (Array.isArray(o.steps) && o.steps.length) return o;
  const { steps } = normalizeLesson(o);
  return steps.length ? { ...o, steps } : o;
}
