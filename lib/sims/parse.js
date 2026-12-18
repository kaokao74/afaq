// ===========================================================
// قراءة بيانات المحاكاة من ملف الـHTML نفسه.
// كل ملف محاكاة بيكتب في أول الصفحة سطر زي:
//   علوم — الصف الخامس والسادس الابتدائي
// فإضافة محاكاة جديدة = حط الملف في public/sim-assets وبس.
// مفيش تعديل كود، ومفيش تعديل سجل.
// الملف الـJSON اللي جنب المحاكاة (اختياري) بيزوّد اللي الملف مش بيقوله:
//   {"order":1,"lesson":"...","about":"...","keywords":[...],"tags":[...]}
// ===========================================================

export const SUBJECT_NAMES = ['اللغة الإنجليزية', 'لغة إنجليزية', 'علوم', 'رياضيات', 'دراسات اجتماعية', 'لغة عربية', 'حاسب آلي', 'مهارات'];

export const GRADE_NAMES = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس'];

export const GRADE_LABELS = GRADE_NAMES.map((g) => `${g} الابتدائي`);

// نص الصفحة من غير سكربتات ولا ستايل ولا تاجات
export function pageText(html) {
  return String(html ?? '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

// عنوان المحاكاة من <title>، من غير اللاحقة «— محاكاة تفاعلية»
export function titleFromHtml(html, fallback = '') {
  const m = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(String(html ?? ''));
  const raw = (m ? m[1] : '').replace(/\s+/g, ' ').trim();
  if (!raw) return fallback;
  return raw.split('—')[0].trim() || fallback;
}

// المادة: أول مادة من القايمة اللي بتظهر في نص الصفحة
export function subjectFromText(text) {
  for (const s of SUBJECT_NAMES) if (String(text).includes(s)) return s;
  return '';
}

// الصفوف: «الصف الخامس والسادس الابتدائي» => [الخامس الابتدائي, السادس الابتدائي]
export function gradesFromText(text) {
  const t = String(text ?? '');
  const out = [];
  const re = /الصف\s+([\u0621-\u064A\s]{1,60}?)\s*الابتدائي/g;
  let m;
  while ((m = re.exec(t))) {
    // بنلاقي أسماء الصفوف اللي في المقطع بترتيب ظهورها.
    // مش بنقسم على «و» لأن «الأول» نفسها فيها واو.
    const hits = [];
    for (const name of GRADE_NAMES) {
      const at = m[1].indexOf(name);
      if (at >= 0) hits.push([at, name]);
    }
    hits.sort((a, b) => a[0] - b[0]);
    for (const [, name] of hits) {
      const label = `${name} الابتدائي`;
      if (!out.includes(label)) out.push(label);
    }
  }
  return out;
}

// محاكاة واحدة من ملفها + الملف الـJSON اللي جنبها (لو موجود)
export function simFromFile(stem, html, meta = {}) {
  const text = pageText(html);
  const grades = Array.isArray(meta.grades) && meta.grades.length ? meta.grades : gradesFromText(text);
  const subject = meta.subject || subjectFromText(text);
  const title = meta.title || titleFromHtml(html, stem);
  return {
    id: stem,
    file: `${stem}.html`,
    title,
    subject,
    grades,
    lesson: meta.lesson || title,
    about: meta.about || '',
    keywords: Array.isArray(meta.keywords) ? meta.keywords : [],
    tags: Array.isArray(meta.tags) ? meta.tags : [],
    order: Number.isFinite(meta.order) ? meta.order : 999,
    // حقول اختيارية بتيجي من مواصفة الدرس
    matches: Array.isArray(meta.matches) ? meta.matches : [],
    template: meta.template || '',
    page: Number.isFinite(meta.page) ? meta.page : null,
  };
}

// ترتيب ثابت: رقم الترتيب اللي في الـJSON، وبعده الاسم
export function sortSims(list) {
  return [...list].sort((a, b) => (a.order - b.order) || a.id.localeCompare(b.id));
}
