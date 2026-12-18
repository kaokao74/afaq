// مدى صفحات الدرس من خريطة المناهج الرسمية.
// الدرس في الكتاب ٨-١٥ صفحة، والبج القديم كان بيجيب ٥ صفحات بس،
// فالموديل كان بيحط أرقام صفحات من الخمسة اللي شافها.
import map from './curriculum-map.js';

const norm = (s) => String(s ?? '')
  .replace(/[\u064B-\u0652\u0640]/g, '')
  .replace(/[أإآ]/g, 'ا')
  .replace(/ى/g, 'ي')
  .replace(/ة/g, 'ه')
  .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
  .replace(/\s+/g, ' ')
  .trim()
  .toLowerCase();

const MAX_SPAN = 14;

function lessonsOf(subject, grade) {
  const books = (map?.subjects || []).filter((b) => norm(b.subject) === norm(subject) && norm(b.grade) === norm(grade));
  const out = [];
  for (const b of books) {
    for (const u of b.units || []) {
      for (const l of u.lessons || []) {
        if (l && Number(l.page) > 0) out.push({ title: l.title, page: Number(l.page), type: l.type || 'lesson', unit: u.name });
      }
    }
  }
  return out.sort((a, b) => a.page - b.page);
}

// مدى صفحات الدرس: [أول صفحة، آخر صفحة] أو null لو الدرس مش في الخريطة
export function lessonPageRange(subject, grade, lesson) {
  const list = lessonsOf(subject, grade);
  if (!list.length || !lesson) return null;
  const target = norm(lesson);
  if (!target) return null;
  let i = list.findIndex((l) => norm(l.title) === target);
  if (i < 0) i = list.findIndex((l) => norm(l.title).includes(target) || target.includes(norm(l.title)));
  if (i < 0) return null;
  const start = list[i].page;
  const next = list[i + 1]?.page;
  const end = next ? Math.min(next - 1, start + MAX_SPAN) : start + MAX_SPAN;
  return [start, Math.max(end, start)];
}
