// ===========================================================
// مولّد مواصفات المحاكاة من درس في الخريطة.
// المحرك بيشتغل على بنية الدرس (مادة + صف + عنوان + نوع + صفحة)،
// ومش محتاج نص الكتاب — الكتب مسوحة صور ومفيهاش طبقة نص.
//
//  ١) لو الدرس ليه «مواصفة» جاهزة في lib/sims/specs (فيها matches)
//     بيرجّعها زي ما هي — دي المحاكيات المبنية والمختبرة.
//  ٢) لو مفيش، بيختار القالب من plan.js ويرجّع «هيكل» فيه مكان
//     المحتوى فاضي + قائمة اللي ناقص، عشان التطبيق يكمّله (الموديل)
//     أو المعلم يكتبه.
// مفيش موديل ومفيش شبكة هنا خالص.
// ===========================================================
import { SPECS } from './specs/index.generated.js';
import { planLesson } from './plan.js';

function norm(text) {
  return String(text || '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[ًٌٍَُِّْـ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// مواصفة جاهزة بتغطي الدرس ده؟
export function topicFor(lesson) {
  const { subject = '', title = '', grade = '' } = lesson || {};
  const t = norm(title);
  const hits = [];
  for (const spec of SPECS) {
    if (spec.subject && norm(spec.subject) !== norm(subject)) continue;
    const patterns = spec.matches || [];
    for (const p of patterns) {
      try {
        if (new RegExp(p).test(t)) { hits.push(spec); break; }
      } catch {
        // نمط غلط مايكسرش المحرك
      }
    }
  }
  if (!hits.length) return null;
  // نفس الصف الأول، وبعده أول مواصفة
  const sameGrade = hits.find((s) => (s.grades || []).some((g) => norm(g) === norm(grade)));
  return sameGrade || hits[0];
}

// الحقول اللي كل قالب محتاجها عشان يبقى محاكاة كاملة
const NEEDS = {
  cycle: ['stages'],
  experiment: ['conditions'],
  numberline: ['min', 'max', 'a', 'b'],
  geometry: ['shape', 'dims'],
  map: ['latMin', 'latMax', 'lonMin', 'lonMax', 'markers'],
  order: ['items'],
  classify: ['buckets', 'items'],
  grammar: ['sentences'],
};

export function completeness(spec) {
  const need = NEEDS[spec.template] || [];
  const missing = need.filter((k) => spec[k] === undefined || spec[k] === null || (Array.isArray(spec[k]) && !spec[k].length));
  return { ready: missing.length === 0, missing };
}

// هيكل فاضي للقالب المختار: العنوان والصف والصفحة من الدرس،
// والمحتوى بيتحدد بعدين (من نص الصفحات أو من الموديل).
export function skeletonFor(lesson) {
  const plan = planLesson(lesson);
  if (!plan.template) return { spec: null, reason: plan.reason, template: null };
  const base = {
    id: String(lesson.id || '').trim(),
    template: plan.template,
    title: lesson.title,
    subject: lesson.subject,
    gradesText: lesson.grade,
    grades: [lesson.grade],
    lesson: lesson.title,
    page: lesson.page,
    about: '',
    keywords: [],
    matches: [],
    generated: 'skeleton',
    why: plan.why || '',
  };
  const missing = NEEDS[plan.template] || [];
  return { spec: base, reason: null, template: plan.template, missing, why: plan.why || '' };
}

export function specForLesson(lesson) {
  const topic = topicFor(lesson);
  if (topic) {
    const check = completeness(topic);
    return { spec: check.ready ? topic : null, template: topic.template, source: 'topic', missing: check.missing, reason: null };
  }
  const skel = skeletonFor(lesson);
  return { spec: null, template: skel.template, source: 'skeleton', missing: skel.missing || [], reason: skel.reason, skeleton: skel.spec };
}

// تقرير تغطية: كل درس في القائمة، مين بيغطيه
export function coverage(lessons) {
  const rows = lessons.map((l) => {
    const r = specForLesson(l);
    return {
      ...l,
      covered: !!r.spec,
      sim: r.spec ? r.spec.id : null,
      template: r.template,
      reason: r.reason || '',
      missing: r.missing || [],
    };
  });
  const covered = rows.filter((r) => r.covered);
  return {
    total: rows.length,
    covered: covered.length,
    withTemplate: rows.filter((r) => r.template).length,
    bySim: covered.reduce((acc, r) => {
      acc[r.sim] = (acc[r.sim] || 0) + 1;
      return acc;
    }, {}),
    rows,
  };
}
