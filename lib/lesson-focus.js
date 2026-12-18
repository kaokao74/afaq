// ===========================================================
// خطة الدرس لازم تتكلم عن الدرس نفسه.
// المشكلة اللي بنمنعها: النشاط بيخرج عن الموضوع (درس «الموقع الفلكي»
// نشاطه بيبقى بحث عن الحضارات القديمة)، والشرح بيوصف الأرقام بدل ما يقولها.
// كل الفحوص هنا شكلية على الكلمات، من غير نداء موديل.
// ===========================================================

import { ideaTokens } from './exam-quality.js';
import { findFigures, toLatin } from './number-check.js';

// أرقام الإحداثيات (17° أو ١٧ درجة أو 37.5 شمالًا) مش بيصطادها كاشف الوحدات
const COORD = /(\d+(?:\.\d+)?)\s*(°|درجة|درجات|غرب|شرق|شمال|جنوب)/g;

export function figuresIn(text) {
  const out = findFigures(text).map((f) => ({ raw: f.raw, value: f.value }));
  const latin = toLatin(text);
  for (const m of latin.matchAll(COORD)) out.push({ raw: m[0].trim(), value: m[1] });
  return out;
}

const clean = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();

// كلمات الدرس: كلمات عنوانه (قوية) + الكلمات المتكررة في صفحاته
export function lessonTerms({ topic = '', pages = [] } = {}) {
  const strong = new Set(ideaTokens(topic));
  const freq = new Map();
  for (const p of pages || []) {
    for (const w of ideaTokens(p?.content ?? p?.text ?? '')) freq.set(w, (freq.get(w) || 0) + 1);
  }
  const common = new Set([...freq.entries()]
    .filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 60)
    .map(([w]) => w));
  return { strong, common };
}

// النص ده عن الدرس؟ كلمة قوية من العنوان، أو ٣ كلمات مشتركة مع صفحاته
export function onLesson(text, terms) {
  const t = ideaTokens(text);
  if (!t.length) return false;
  const strongHits = t.filter((w) => terms.strong.has(w)).length;
  const commonHits = t.filter((w) => terms.common.has(w)).length;
  // كلمة واحدة من العنوان مش كفاية: عنوان زي «الموقع الفلكي لمصر» فيه «مصر»،
  // وأي كلام عن مصر هيعدّي. لازم نص كلمات العنوان على الأقل.
  const need = Math.max(1, Math.ceil((terms.strong?.size || 0) / 2));
  if (strongHits >= need) return true;
  return commonHits >= 3 && strongHits >= 1;
}

// الأنشطة اللي خرجت عن موضوع الدرس
export function activityProblems(output = {}, terms = { strong: new Set(), common: new Set() }) {
  const out = [];
  const act = output?.activity;
  if (act && (clean(act.title) || clean(act.detail))) {
    const text = `${clean(act.title)} ${clean(act.detail)}`.trim();
    if (text && !onLesson(text, terms)) out.push({ path: 'activity', text });
  }
  const list = Array.isArray(output?.activities) ? output.activities : [];
  list.forEach((a, i) => {
    const text = clean(typeof a === 'string' ? a : `${a?.title || ''} ${a?.detail || ''}`);
    if (text && !onLesson(text, terms)) out.push({ path: `activities[${i}]`, text });
  });
  return out;
}

// نشاط بديل من مصطلحات الدرس نفسه — مضمون إنه عن الدرس، من غير نداء موديل
export function safeActivity(output = {}, { lesson = '' } = {}) {
  const terms = (Array.isArray(output?.vocab) ? output.vocab : [])
    .map((v) => clean(v?.term || v))
    .filter(Boolean)
    .slice(0, 4);
  const points = (Array.isArray(output?.questionLadder) ? output.questionLadder : [])
    .map((q) => clean(q?.q))
    .filter(Boolean)
    .slice(0, 3);
  const name = clean(output?.title || lesson) || 'الدرس';
  const cards = terms.length ? terms.join('، ') : 'مصطلحات الدرس';
  const lines = [
    `يقسّم المعلم الفصل مجموعات، وكل مجموعة تاخد بطاقة فيها واحد من مصطلحات الدرس: ${cards}.`,
    'كل مجموعة تكتب تعريف المصطلح بمثال من حياتهم في دقيقتين، وبعدها كل مجموعة تعرض بطاقتها على الفصل.',
    points.length ? `المعلم بيقفل النشاط بأسئلة الدرس: ${points.join(' / ')}` : 'المعلم بيقفل النشاط بسؤال واحد: مين يقدر يشرح المصطلح بكلامه؟',
    'الأدوات: بطاقات ورقية وأقلام — متاحة في أي فصل.',
  ];
  return {
    title: `نشاط صفي: بطاقات ${name}`,
    detail: lines.join(' '),
  };
}

// الشرح بيوصف الرقم بدل ما يقوله؟ (والكتاب فيه أرقام فعلًا)
const VAGUE = /(نطاق|مساحة|مسافة|منطقة|حدود|أرقام|قيم|أبعاد)(\s+\S+){0,2}\s+(محدد|محددة|معين|معينة|كبيرة|واسعة|صغيرة|مختلفة)/;

export function vagueSpots(output = {}, { pages = [] } = {}) {
  const bookFigures = [];
  for (const p of pages || []) {
    const text = p?.content ?? p?.text ?? '';
    for (const f of figuresIn(text)) bookFigures.push({ raw: f.raw, page: p?.page ?? null });
  }
  if (!bookFigures.length) return { spots: [], figures: [] };
  const spots = [];
  const check = (path, text) => {
    const t = clean(text);
    if (t && VAGUE.test(t)) spots.push({ path, text: t.slice(0, 160) });
  };
  check('concept.idea', output?.concept?.idea);
  check('summary', output?.summary);
  (Array.isArray(output?.sections) ? output.sections : []).forEach((s, i) => check(`sections[${i}].teacherScript`, s?.teacherScript));
  check('activity.detail', output?.activity?.detail);
  return { spots, figures: bookFigures.slice(0, 6) };
}
