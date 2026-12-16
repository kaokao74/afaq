// ===========================================================
// مكتبة المحتوى: الدروس اللي اتجهزت في المخزون، معروضة للمعلم
// يختار درس، يشوف الجاهز، يعاينه، وينسخه لشغله — النسخ مجاني.
// ===========================================================
import { ar } from './format.js';

// الأنواع اللي ينفع تتحفظ في «أعمالي» (نفس الأنواع المسموحة في الجدول)
export const COPYABLE = ['lesson', 'exam', 'game', 'worksheet'];

export const KIND_NAME = {
  lesson: 'خطة درس',
  exam: 'امتحان',
  game: 'لعبة',
  worksheet: 'ورقة عمل',
  deck: 'عرض',
  prep: 'ملاحظات تحضير',
  story: 'حكاية',
  video: 'فيديو',
};

export function kindName(kind) {
  return KIND_NAME[kind] || 'مخرج';
}

export function canCopy(kind) {
  return COPYABLE.includes(kind);
}

// بيجمع الدروس والمخزون في صف واحد لكل درس
export function buildLibrary({ lessons = [], curricula = [], items = [] } = {}) {
  const byCur = new Map();
  for (const c of curricula || []) byCur.set(c.id, c);
  const byLesson = new Map();
  for (const it of items || []) {
    if (it.status && it.status !== 'ready') continue;
    if (!canCopy(it.kind)) continue;
    const key = `${it.curriculum_id}|${it.lesson_key}`;
    if (!byLesson.has(key)) byLesson.set(key, []);
    byLesson.get(key).push(it);
  }
  const out = [];
  for (const l of lessons || []) {
    const cur = byCur.get(l.curriculum_id) || {};
    const got = byLesson.get(`${l.curriculum_id}|${l.lesson_key}`) || [];
    out.push({
      id: `${l.curriculum_id}|${l.lesson_key}`,
      curriculumId: l.curriculum_id,
      lessonKey: l.lesson_key,
      title: String(l.title || l.lesson_key || '').trim(),
      subject: cur.subject || null,
      grade: cur.grade || null,
      curriculumTitle: cur.title || null,
      pages: l.page_from ? { from: l.page_from, to: l.page_to || l.page_from } : null,
      ord: Number(l.ord) || 0,
      items: got.map((it) => ({
        id: it.id,
        kind: it.kind,
        kindAr: kindName(it.kind),
        title: String(it.title || it.lesson_title || '').trim(),
      })).sort((a, b) => COPYABLE.indexOf(a.kind) - COPYABLE.indexOf(b.kind)),
    });
  }
  return out.filter((row) => row.items.length).sort((a, b) => a.ord - b.ord);
}

export function subjectsOf(rows) {
  return [...new Set((rows || []).map((r) => r.subject).filter(Boolean))];
}

export function gradesOf(rows) {
  return [...new Set((rows || []).map((r) => r.grade).filter(Boolean))];
}

export function filterLibrary(rows, { q = '', subject = '', grade = '', kind = '' } = {}) {
  const needle = String(q || '').trim().toLowerCase();
  return (rows || []).filter((r) => {
    if (subject && r.subject !== subject) return false;
    if (grade && r.grade !== grade) return false;
    if (kind && !r.items.some((i) => i.kind === kind)) return false;
    if (!needle) return true;
    return `${r.title} ${r.curriculumTitle || ''} ${r.subject || ''}`.toLowerCase().includes(needle);
  });
}

export function pagesLabel(pages) {
  if (!pages) return '';
  return pages.from === pages.to ? `صفحة ${ar(pages.from)}` : `صفحات ${ar(pages.from)}–${ar(pages.to)}`;
}

// معاينة قصيرة من غير ما نبعت المخرج كله للواجهة
export function previewLines(kind, output = {}) {
  const lines = [];
  const push = (v) => { const s = String(v || '').trim(); if (s) lines.push(s); };
  if (kind === 'lesson') {
    push(output.title);
    for (const o of (output.objectives || []).slice(0, 3)) push(o);
    for (const s of (output.steps || []).slice(0, 3)) push(`${s.title || ''}${s.minutes ? ` (${ar(s.minutes)} د)` : ''}: ${s.detail || ''}`);
  } else if (kind === 'exam') {
    push(output.title);
    for (const q of (output.questions || []).slice(0, 3)) push(`${ar(q.q || '')} ${q.text || ''}`.trim());
  } else if (kind === 'worksheet') {
    push(output.title);
    for (const e of (output.exercises || []).slice(0, 3)) push(e.text);
  } else if (kind === 'game') {
    push(output.title);
    for (const q of (output.questions || []).slice(0, 3)) push(q.q || q.text);
    for (const p of (output.pairs || []).slice(0, 3)) push(`${p.left} ← ${p.right}`);
  } else {
    push(output.title || output.summary || '');
  }
  return lines.slice(0, 6).map((l) => String(l).slice(0, 220));
}

export function librarySummary(rows) {
  const list = rows || [];
  const lessons = list.length;
  const items = list.reduce((n, r) => n + (r.items?.length || 0), 0);
  if (!lessons) return 'مفيش دروس متجهزة لسه';
  return `${ar(lessons)} درس متجهز · ${ar(items)} مخرج جاهز`;
}
