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

// ===========================================================
// عمق الخطة اللي المعلم محتاجه فعليًا: أهداف بصيغة رسمية،
// توزيع وقت الحصة على المراحل، وواجب مربوط بهدف.
// ===========================================================

// مراحل الحصة الخمسة اللي أي معلم بيفكر بيها
export const PHASES = [
  { key: 'warmup', label: 'تمهيد', match: ['تهيئة', 'مراجعة', 'جذب', 'استرجاع', 'اخبار', 'تمهيد'] },
  { key: 'teach', label: 'شرح', match: ['شرح', 'عرض', 'تقديم', 'استكشاف', 'محتوي'] },
  { key: 'practice', label: 'نشاط', match: ['نشاط', 'تطبيق', 'تدريب', 'اتاحة', 'ارشاد', 'مهمة'] },
  { key: 'assess', label: 'تقويم', match: ['تقويم', 'تقييم', 'تغذية', 'تعزيز', 'ختام'] },
];

const normTitle = (t) => String(t || '')
  .replace(/[أإآى]/g, 'ا').replace(/ة/g, 'ه').replace(/[\u064B-\u0652]/g, '').trim();

// مرحلة القسم من عنوانه
export function phaseOf(title) {
  const t = normTitle(title);
  for (const p of PHASES) if (p.match.some((m) => t.includes(normTitle(m)))) return p.key;
  return 'teach';
}

// الأفعال المدرسية ومستواها
export const SKILLS = [
  { key: 'تذكر', verbs: ['يعدد', 'يسمي', 'يذكر', 'يعرف', 'يحدد', 'يستدعي'] },
  { key: 'فهم', verbs: ['يشرح', 'يوضح', 'يفسر', 'يميز', 'يلخص', 'يعبر', 'يصف'] },
  { key: 'تطبيق', verbs: ['يطبق', 'يستخدم', 'يحسب', 'يرسم', 'يصنف', 'يقيس', 'ينفذ'] },
  { key: 'تحليل', verbs: ['يقارن', 'يستنتج', 'يحلل', 'يربط', 'يستقصي', 'يقيم'] },
];

// فعل الهدف: أول كلمة بعد «أن»
export function objectiveVerb(text) {
  const t = String(text || '').replace(/[\u064B-\u0652]/g, '').trim();
  const m = t.match(/^ان\s+(\S+)/) || t.match(/^أن\s+(\S+)/) || t.match(/^(\S+)/);
  return m ? m[1].replace(/[،.:].*$/, '') : '';
}

// أفعال مش قابلة للقياس: مش بتقول للمعلم إزاي يعرف إن الهدف اتحقق
export const VAGUE_VERBS = ['يفهم', 'يعرف', 'يدرك', 'يستوعب', 'يتذوق', 'يشعر'];

export function objectiveSkill(text) {
  const verb = objectiveVerb(text);
  if (VAGUE_VERBS.includes(verb)) return 'غير قابل للقياس';
  for (const s of SKILLS) if (s.verbs.includes(verb)) return s.key;
  return 'فهم';
}

// كلمات التصنيف اللي الموديل بيلزقها جوه جملة الهدف.
// المفروض تكون وسم منفصل، مش جزء من نص الهدف — عشان التصدير النصي يطلع نضيف.
const LEVEL_WORDS = ['تذكر', 'فهم', 'استيعاب', 'تطبيق', 'تحليل', 'تركيب', 'تقويم',
  'استرشادي', 'إرشادي', 'ارشادي', 'معرفي', 'وجداني', 'مهاري', 'مستوى'];

const LEVEL_RE = new RegExp(
  `[\\s\\-–—:،,.()\\[\\]]*[\\u0600-\\u06FF]*\\s*(?:${LEVEL_WORDS.join('|')})[\\s\\-–—]*[)\\]]?\\s*$`,
  'u',
);

// نص الهدف من غير كلمة المستوى، والمستوى لو كان مذكور
export function cleanObjective(text) {
  let t = String(text ?? '').replace(/\s+/g, ' ').trim();
  t = t.replace(/^[\-–—•*\u2022\s]+/, '').replace(/^[0-9٠-٩]+[)\-.،]\s*/, '');
  let level = '';
  // بنشيل الوسم من الآخر، وبعدها من الأول لو الموديل كتبه قبل الهدف
  for (let i = 0; i < 3; i += 1) {
    const m = t.match(LEVEL_RE);
    if (!m) break;
    const word = LEVEL_WORDS.find((w) => m[0].includes(w));
    if (word && !level) level = word;
    t = t.slice(0, t.length - m[0].length).trim();
  }
  const lead = t.match(new RegExp(`^(${LEVEL_WORDS.join('|')})\\s*[:\-–—]\\s*`, 'u'));
  if (lead) {
    if (!level) level = lead[1];
    t = t.slice(lead[0].length).trim();
  }
  // قوسين فاضيين أو علامة وقف زيادة بعد الشيل
  t = t.replace(/[\s(\[]+$/, '').replace(/[،,.:؛]+$/, '').trim();
  return { text: t, level };
}

// قايمة أهداف نضيفة + مستوياتها في مصفوفة منفصلة
export function cleanObjectives(list) {
  const items = (Array.isArray(list) ? list : [])
    .map((raw) => cleanObjective(raw))
    .filter((o) => o.text);
  return { texts: items.map((o) => o.text), levels: items.map((o) => o.level || '') };
}

// الأهداف بصيغة رسمية: كل هدف بيبدأ بـ«أن» + فعل قابل للقياس + مستوى
export function objectivesDetailed(list) {
  return (Array.isArray(list) ? list : [])
    .map((raw) => String(raw || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .map((raw) => {
      const { text, level } = cleanObjective(raw);
      const formal = /^(ان|أن)\s/.test(text) ? text : `أن ${text}`;
      return { text: formal, verb: objectiveVerb(formal), skill: level || objectiveSkill(formal), level };
    });
}

// توزيع الوقت: مجموع الأقسام بيتظبط على مدة الحصة لو فيه انحراف
export function timePlan(sections, duration) {
  const list = (Array.isArray(sections) ? sections : []).filter((s) => Number(s.minutes) > 0);
  const target = Number(duration) || 0;
  const total = list.reduce((n, s) => n + Number(s.minutes), 0);
  const byPhase = {};
  for (const p of PHASES) byPhase[p.key] = 0;
  for (const s of list) byPhase[phaseOf(s.title)] += Number(s.minutes);
  const items = PHASES.map((p) => ({ key: p.key, label: p.label, minutes: byPhase[p.key] }));
  const drift = target && total ? Math.abs(total - target) : 0;
  let balanced = list.map((s) => ({ title: s.title, minutes: Number(s.minutes) }));
  if (target && total && total !== target) {
    // توزيع الفرق على أكبر قسم عشان المجموع يساوي المدة بالظبط
    const scaled = balanced.map((s) => ({ ...s, minutes: Math.max(1, Math.round((s.minutes * target) / total)) }));
    let sum = scaled.reduce((n, s) => n + s.minutes, 0);
    let i = 0;
    while (sum !== target && i < 50) {
      const idx = scaled.reduce((best, s, k) => (s.minutes > scaled[best].minutes ? k : best), 0);
      if (sum < target) { scaled[idx].minutes += 1; sum += 1; } else if (scaled[idx].minutes > 1) { scaled[idx].minutes -= 1; sum -= 1; }
      i += 1;
    }
    balanced = scaled;
  }
  const balancedTotal = balanced.reduce((n, s) => n + s.minutes, 0);
  return { items, total: balancedTotal || total, target, drift, balanced, phasesUsed: items.filter((x) => x.minutes > 0).length };
}

// كل اللي المعلم بيسأل عنه قبل الحصة في مكان واحد
export function lessonPlanDepth(output = {}, { duration = 0 } = {}) {
  const o = output || {};
  const base = normalizeLesson(o);
  const objectives = objectivesDetailed(o.objectives);
  const plan = timePlan(base.sections, duration);
  const homework = String(o.homework || '').trim();
  const warnings = [];
  if (!objectives.length) warnings.push('مفيش أهداف للدرس.');
  if (objectives.some((x) => x.skill === 'غير قابل للقياس')) warnings.push('فيه هدف بفعل مش قابل للقياس (يفهم/يعرف) — استبدله بفعل زي يوضح أو يقارن.');
  if (objectives.length && objectives.every((x) => x.skill === 'تذكر')) warnings.push('كل الأهداف على مستوى التذكر — الدرس محتاج هدف فهم أو تطبيق.');
  if (!base.weak.length) warnings.push('مفيش نشاط للمتعثرين.');
  if (!base.advanced.length) warnings.push('مفيش مهمة للمتفوقين.');
  if (!homework) warnings.push('مفيش واجب منزلي.');
  // الانحراف بنقيسه على مجموع الأقسام الأصلي مش على الموزَّع
  if (duration && base.sections.length && Math.abs(base.totalMinutes - Number(duration)) > 2) {
    warnings.push(`مجموع دقايق الأقسام ${base.totalMinutes} والمدة المطلوبة ${duration}.`);
  }
  if (duration && plan.phasesUsed < 3) warnings.push('الخطة مش مغطية مراحل الحصة (تمهيد/شرح/نشاط/تقويم).');
  return {
    objectives,
    timePlan: plan,
    homework,
    weak: base.weak,
    advanced: base.advanced,
    misconceptions: base.misconceptions,
    warnings,
    complete: warnings.length === 0,
  };
}
