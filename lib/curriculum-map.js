// ===========================================================
// خريطة المناهج الرسمية: ١٢ كتاب، والدرس بيتختار من الفهرس
// بدل ما المعلم يكتب عنوانه بإيده.
// أرقام الصفحات هي أرقام الكتاب المطبوعة، مش أرقام الـPDF.
// ===========================================================
import RAW from './data/curriculum-map.js';

// «رابع» في الخريطة = «الرابع الابتدائي» في باقي التطبيق
const GRADE_FULL = {
  'أول': 'الأول الابتدائي',
  'ثاني': 'الثاني الابتدائي',
  'ثالث': 'الثالث الابتدائي',
  'رابع': 'الرابع الابتدائي',
  'خامس': 'الخامس الابتدائي',
  'سادس': 'السادس الابتدائي',
};

export const TYPE_AR = {
  lesson: 'درس',
  grammar: 'قواعد',
  activity: 'نشاط',
  assessment: 'تقويم',
  story: 'قصة',
  review: 'مراجعة',
  reader: 'قراءة موسّعة',
};

// «الأول» و«أول» و«الأول الابتدائي» كلهم نفس الصف
function gradeKey(value) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^ال/, '')
    .replace(/الابتدائي$/, '')
    .trim();
}

export function gradeFull(short) {
  const k = gradeKey(short);
  return GRADE_FULL[k] || String(short || '').trim();
}

export function gradeShort(full) {
  const k = gradeKey(full);
  for (const [short, value] of Object.entries(GRADE_FULL)) if (gradeKey(value) === k) return short;
  return k;
}

// الكتب مرتّبة: مادة ثم صف
export function books() {
  return (RAW.subjects || []).map((b) => ({
    subject: b.subject,
    grade: gradeFull(b.grade),
    gradeShort: b.grade,
    term: b.term || RAW.term || 'first',
    units: (b.units || []).map((u) => ({ name: u.name, lessons: (u.lessons || []).map((l) => ({ ...l })) })),
    count: (b.units || []).reduce((n, u) => n + (u.lessons || []).length, 0),
  }));
}

export function bookOf(subject, grade) {
  const g = gradeShort(grade);
  return books().find((b) => b.subject === subject && (b.gradeShort === g || b.grade === grade)) || null;
}

export function subjectsInMap() {
  const seen = [];
  for (const b of books()) if (!seen.includes(b.subject)) seen.push(b.subject);
  return seen;
}

export function gradesInMap(subject) {
  return books().filter((b) => !subject || b.subject === subject).map((b) => b.grade);
}

// العلوم مفيهاش وحدات في الكتاب: وحدة واحدة بس، فالواجهة تخفيها
export function hasUnits(subject, grade) {
  const b = bookOf(subject, grade);
  return Boolean(b && b.units.length > 1);
}

export function unitsFor(subject, grade) {
  const b = bookOf(subject, grade);
  if (!b) return [];
  if (b.units.length === 1) return b.units;
  return [{ name: 'كل الوحدات', lessons: b.units.flatMap((u) => u.lessons.map((l) => ({ ...l, unit: u.name }))) }, ...b.units.map((u) => ({ ...u, lessons: u.lessons.map((l) => ({ ...l, unit: u.name })) }))];
}

export function lessonsFor(subject, grade, unitName = '') {
  const b = bookOf(subject, grade);
  if (!b) return [];
  if (!unitName || unitName === 'كل الوحدات') {
    return b.units.flatMap((u) => u.lessons.map((l) => ({ ...l, unit: u.name })));
  }
  const u = b.units.find((x) => x.name === unitName);
  return u ? u.lessons.map((l) => ({ ...l, unit: u.name })) : [];
}

// كل درس في الخريطة في سطر واحد (للاختبار وللبحث)
export function allLessons() {
  const out = [];
  for (const b of books()) {
    for (const u of b.units) {
      for (const l of u.lessons) {
        out.push({ subject: b.subject, grade: b.grade, unit: u.name, title: l.title, page: l.page, type: l.type || 'lesson' });
      }
    }
  }
  return out;
}

// بحث في العناوين: تطبيع عربي بسيط عشان الهمزات والتاء المربوطة
function norm(text) {
  return String(text || '')
    .replace(/[أإآى]/g, 'ا').replace(/ة/g, 'ه').replace(/[ًٌٍَُِّْـ]/g, '')
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function searchLessons(query, limit = 20) {
  const q = norm(query);
  if (!q) return [];
  return allLessons()
    .filter((l) => norm(l.title).includes(q) || norm(l.unit).includes(q))
    .slice(0, Math.max(1, limit));
}

export function mapStats() {
  const list = allLessons();
  const bySubject = {};
  for (const l of list) bySubject[l.subject] = (bySubject[l.subject] || 0) + 1;
  return { books: books().length, lessons: list.length, bySubject };
}

// لينك تحضير الدرس من الخريطة (الدرس بيمشي للمولّد بنفس الاسم والصفحة)
export function lessonHref(lesson) {
  const params = new URLSearchParams({
    lesson: String(lesson.title || ''),
    subject: String(lesson.subject || ''),
    grade: String(lesson.grade || ''),
  });
  if (lesson.page) params.set('page', String(lesson.page));
  return `/lesson?${params.toString()}`;
}
