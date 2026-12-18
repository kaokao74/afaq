import test from 'node:test';
import assert from 'node:assert/strict';
import {
  books, bookOf, gradesInMap, hasUnits, lessonsFor,
  allLessons, mapStats, searchLessons, lessonHref, gradeFull, gradeShort, TYPE_AR,
} from '../lib/curriculum-map.js';

test('الخريطة ٢١ كتاب و٦٧٢ عنصر', () => {
  const s = mapStats();
  assert.equal(s.books, 21);
  assert.equal(s.lessons, 672);
  assert.deepEqual(Object.keys(s.bySubject).sort(), ['رياضيات', 'علوم', 'لغة عربية', 'دراسات اجتماعية', 'اللغة الإنجليزية'].sort());
});

test('كل كتاب له مادة وصف ومحتوى مطابق', () => {
  for (const b of books()) {
    assert.ok(b.subject && b.grade && b.count > 0, `${b.subject} ${b.grade}`);
    assert.equal(b.units.flatMap((u) => u.lessons).length, b.count);
  }
});

test('الصفوف بالاسم الكامل زي باقي التطبيق', () => {
  assert.equal(gradeFull('خامس'), 'الخامس الابتدائي');
  assert.equal(gradeShort('الخامس الابتدائي'), 'خامس');
  assert.deepEqual(gradesInMap('علوم'), ['الرابع الابتدائي', 'الخامس الابتدائي', 'السادس الابتدائي']);
  assert.deepEqual(gradesInMap('لغة عربية'), ['الأول الابتدائي', 'الثاني الابتدائي', 'الثالث الابتدائي', 'الرابع الابتدائي', 'الخامس الابتدائي', 'السادس الابتدائي']);
  assert.equal(gradeFull('الأول'), 'الأول الابتدائي', '«الأول» بترجع بالاسم الكامل');
});

test('العلوم وحدة واحدة فمفيش شيبس وحدات', () => {
  assert.equal(hasUnits('علوم', 'الخامس الابتدائي'), false);
  assert.equal(hasUnits('لغة عربية', 'الخامس الابتدائي'), true);
  assert.equal(bookOf('علوم', 'الخامس الابتدائي').units.length, 1);
  assert.equal(hasUnits('رياضيات', 'الثالث الابتدائي'), false, 'رياضيات ١-٣ وحدة واحدة');
});

test('اختيار وحدة بيرجّع دروسها بس', () => {
  const b = bookOf('دراسات اجتماعية', 'الخامس الابتدائي');
  const unit = b.units[0];
  const inUnit = lessonsFor('دراسات اجتماعية', 'الخامس الابتدائي', unit.name);
  assert.equal(inUnit.length, unit.lessons.length);
  assert.ok(inUnit.every((l) => l.unit === unit.name));
  assert.equal(lessonsFor('دراسات اجتماعية', 'الخامس الابتدائي', '').length, b.count);
});

test('البحث بيلاقي الدرس', () => {
  const found = searchLessons('مناخ');
  assert.ok(found.length > 0);
  assert.ok(found.some((l) => l.title.includes('مناخ')));
  assert.equal(searchLessons('').length, 0);
});

test('لينك التحضير بياخد الاسم والصفحة', () => {
  const href = lessonHref({ title: 'مناخ مصر', subject: 'دراسات اجتماعية', grade: 'الخامس الابتدائي', page: 22 });
  assert.match(href, /^\/lesson\?/);
  const params = new URLSearchParams(href.split('?')[1]);
  assert.equal(params.get('lesson'), 'مناخ مصر');
  assert.equal(params.get('page'), '22');
  assert.equal(params.get('grade'), 'الخامس الابتدائي');
});

test('أنواع العناصر كلها ليها اسم عربي', () => {
  const types = new Set(allLessons().map((l) => l.type));
  for (const t of types) assert.ok(TYPE_AR[t], `نوع بلا اسم: ${t}`);
  assert.ok(types.has('lesson') && types.has('grammar'));
});

test('الصفوف ١-٣ مفيهاش علوم ولا دراسات', () => {
  for (const grade of ['الأول الابتدائي', 'الثاني الابتدائي', 'الثالث الابتدائي']) {
    assert.equal(bookOf('علوم', grade), null, `علوم ${grade}`);
    assert.equal(bookOf('دراسات اجتماعية', grade), null, `دراسات ${grade}`);
    assert.ok(bookOf('لغة عربية', grade), `عربي ${grade}`);
    assert.ok(bookOf('رياضيات', grade), `رياضيات ${grade}`);
  }
});

test('عناصر عربي ١-٣ بأنواعها', () => {
  const types = new Set(allLessons().filter((l) => l.grade === 'الأول الابتدائي').map((l) => l.type));
  assert.ok(types.size > 1, 'أكتر من نوع');
  for (const t of types) assert.ok(TYPE_AR[t], `نوع بلا اسم: ${t}`);
});
