// ===========================================================
// خريطة المنهج: أي درس جاهز فيه إيه وأي حاجة ناقصة
// حساب على البيانات المحفوظة — مفيش توليد ولا نداء للموديل
// ===========================================================
import { ar } from './format.js';

export const MAP_KINDS = ['lesson', 'deck', 'prep', 'exam', 'game', 'worksheet'];

export const MAP_KIND_NAME = {
  lesson: 'خطة',
  deck: 'عرض',
  prep: 'تحضير',
  exam: 'امتحان',
  game: 'لعبة',
  worksheet: 'ورقة',
};

export function mapKindName(kind) {
  return MAP_KIND_NAME[kind] || kind;
}

// lessons: [{lesson_key, title, ord}] — items: [{lesson_key, kind, status}]
export function coverageFor(lessons = [], items = [], kinds = MAP_KINDS) {
  const ready = new Set();
  for (const it of items || []) {
    if (it.status && it.status !== 'ready') continue;
    ready.add(`${it.lesson_key}|${it.kind}`);
  }
  const rows = (lessons || []).map((l) => {
    const cells = {};
    for (const k of kinds) cells[k] = ready.has(`${l.lesson_key}|${k}`);
    const done = kinds.filter((k) => cells[k]).length;
    return {
      lessonKey: l.lesson_key,
      title: String(l.title || l.lesson_key || '').trim(),
      ord: Number(l.ord) || 0,
      cells,
      done,
      missing: kinds.filter((k) => !cells[k]),
    };
  }).sort((a, b) => a.ord - b.ord);

  const totals = {};
  for (const k of kinds) totals[k] = rows.filter((r) => r.cells[k]).length;

  return {
    kinds,
    rows,
    totals,
    lessons: rows.length,
    ready: rows.reduce((n, r) => n + r.done, 0),
    total: rows.length * kinds.length,
    complete: rows.filter((r) => r.done === kinds.length).length,
    missingLessons: rows.filter((r) => r.done < kinds.length).length,
  };
}

export function coverageLine(cov) {
  if (!cov || !cov.lessons) return 'مفيش دروس متجهزة للمنهج ده';
  const parts = [`${ar(cov.complete)} من ${ar(cov.lessons)} درس مكتمل`];
  parts.push(`${ar(cov.ready)} من ${ar(cov.total)} مخرج جاهز`);
  return parts.join(' · ');
}

// قايمة الناقص كنص يتنسخ — سطر لكل درس
export function missingList(cov, max = 60) {
  if (!cov || !cov.rows) return '';
  return cov.rows
    .filter((r) => r.missing.length)
    .slice(0, max)
    .map((r) => `${r.title}: ${r.missing.map(mapKindName).join('، ')}`)
    .join('\n');
}

export function kindTotalsLine(cov) {
  if (!cov || !cov.kinds) return '';
  return cov.kinds.map((k) => `${mapKindName(k)} ${ar(cov.totals[k] || 0)}`).join(' · ');
}
