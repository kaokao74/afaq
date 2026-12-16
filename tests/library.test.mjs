import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLibrary, filterLibrary, previewLines, pagesLabel, librarySummary, canCopy, kindName, subjectsOf, gradesOf,
} from '../lib/library.js';

const curricula = [{ id: 'c1', title: 'رياضيات رابعة', subject: 'رياضيات', grade: 'الرابع الابتدائي' }];
const lessons = [
  { curriculum_id: 'c1', lesson_key: 'fractions', title: 'الكسور', page_from: 10, page_to: 14, ord: 1 },
  { curriculum_id: 'c1', lesson_key: 'adding', title: 'الجمع', page_from: 15, page_to: 15, ord: 2 },
  { curriculum_id: 'c1', lesson_key: 'empty', title: 'درس من غير مخزون', ord: 3 },
];
const items = [
  { id: 'i1', curriculum_id: 'c1', lesson_key: 'fractions', kind: 'lesson', status: 'ready', title: 'خطة الكسور' },
  { id: 'i2', curriculum_id: 'c1', lesson_key: 'fractions', kind: 'exam', status: 'ready', title: 'امتحان الكسور' },
  { id: 'i3', curriculum_id: 'c1', lesson_key: 'fractions', kind: 'deck', status: 'ready', title: 'عرض' },
  { id: 'i4', curriculum_id: 'c1', lesson_key: 'adding', kind: 'game', status: 'pending' },
  { id: 'i5', curriculum_id: 'c1', lesson_key: 'adding', kind: 'worksheet', status: 'ready', title: 'ورقة الجمع' },
];

test('المكتبة: دروس فيها مخزون جاهز بس، والأنواع اللي مش بتتحفظ بتتشال', () => {
  const rows = buildLibrary({ lessons, curricula, items });
  assert.equal(rows.length, 2, 'الدرس الفاضي مش بيظهر');
  const fractions = rows.find((r) => r.lessonKey === 'fractions');
  assert.equal(fractions.items.length, 2, 'العرض مش من الأنواع اللي بتتحفظ');
  assert.deepEqual(fractions.items.map((i) => i.kind), ['lesson', 'exam']);
  assert.equal(fractions.subject, 'رياضيات');
  assert.equal(fractions.grade, 'الرابع الابتدائي');
  assert.deepEqual(rows.map((r) => r.lessonKey), ['fractions', 'adding']);
  assert.equal(rows.find((r) => r.lessonKey === 'adding').items.length, 1, 'المخزون اللي لسه بيتعمل مش بيظهر');
});

test('الفلاتر: بالكلام والمادة والصف والنوع', () => {
  const rows = buildLibrary({ lessons, curricula, items });
  assert.equal(filterLibrary(rows, {}).length, 2);
  assert.equal(filterLibrary(rows, { q: 'الك' }).length, 1);
  assert.equal(filterLibrary(rows, { subject: 'علوم' }).length, 0);
  assert.equal(filterLibrary(rows, { grade: 'الرابع الابتدائي' }).length, 2);
  assert.equal(filterLibrary(rows, { kind: 'exam' }).length, 1);
  assert.equal(filterLibrary(rows, { kind: 'deck' }).length, 0, 'العرض مش قابل للنسخ');
  assert.deepEqual(subjectsOf(rows), ['رياضيات']);
  assert.deepEqual(gradesOf(rows), ['الرابع الابتدائي']);
});

test('المعاينة: أول سطور بس، وبتختلف حسب النوع', () => {
  const lesson = previewLines('lesson', { title: 'خطة', objectives: ['هدف١', 'هدف٢'], steps: [{ title: 'تهيئة', minutes: 5, detail: 'سؤال' }] });
  assert.equal(lesson[0], 'خطة');
  assert.ok(lesson.includes('هدف١'));
  assert.ok(lesson.some((l) => l.includes('تهيئة') && l.includes('٥')));
  const exam = previewLines('exam', { questions: [{ q: 1, text: 'ما هو الكسر؟' }] });
  assert.ok(exam[0].includes('ما هو الكسر'));
  const game = previewLines('game', { pairs: [{ left: 'أ', right: 'ب' }] });
  assert.ok(game[0].includes('أ ← ب'));
  assert.deepEqual(previewLines('lesson', {}), []);
  assert.ok(previewLines('lesson', { objectives: Array.from({ length: 20 }, (_, i) => 'هدف ' + i) }).length <= 6);
});

test('أسماء الأنواع والصفحات والملخص', () => {
  assert.equal(kindName('lesson'), 'خطة درس');
  assert.equal(kindName('nope'), 'مخرج');
  assert.equal(canCopy('exam'), true);
  assert.equal(canCopy('deck'), false);
  assert.equal(pagesLabel({ from: 10, to: 10 }), 'صفحة ١٠');
  assert.equal(pagesLabel({ from: 10, to: 14 }), 'صفحات ١٠–١٤');
  assert.equal(pagesLabel(null), '');
  assert.match(librarySummary(buildLibrary({ lessons, curricula, items })), /٢ درس متجهز · ٣ مخرج جاهز/);
  assert.equal(librarySummary([]), 'مفيش دروس متجهزة لسه');
});
