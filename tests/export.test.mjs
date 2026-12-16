import test from 'node:test';
import assert from 'node:assert/strict';
import { localSections } from '../lib/export/slides-local.js';
import { csvTable, toCsv, csvEscape, CSV_KINDS } from '../lib/export/csv.js';

test('شرائح محلية من خطة الدرس', () => {
  const s = localSections({ kind: 'lesson', title: 'الكسور', output: { objectives: ['هدف'], steps: [{ title: 'تمهيد', detail: 'سؤال', minutes: 5 }] } });
  assert.ok(s.length >= 2);
  assert.equal(s[0].title, 'أهداف الدرس');
  assert.match(s[1].bullets.join(' '), /الوقت/);
});

test('شرائح محلية من الامتحان: الأسئلة والإجابات في الملاحظات', () => {
  const s = localSections({ kind: 'exam', title: 'امتحان', output: { questions: [{ text: 'س١', answer: 'أ' }, { text: 'س٢', answer: 'ب' }] } });
  const q = s.find((x) => /أسئلة/.test(x.title));
  assert.ok(q);
  assert.equal(q.bullets.length, 2);
  assert.match(q.notes, /الإجابة: أ/);
});

test('مخرج فاضي: سلايد واحدة على الأقل مش ملف فاضي', () => {
  const s = localSections({ kind: 'game', title: 'لعبة', output: {} });
  assert.equal(s.length, 1);
  assert.ok(s[0].bullets.length);
});

test('CSV الامتحان: صف لكل سؤال واختياراته', () => {
  const t = csvTable('exam', { questions: [{ type: 'mcq', difficulty: 'easy', text: 'س', options: ['أ', 'ب', 'ج', 'د'], answer: 'أ', page: 12 }] });
  assert.equal(t.rows.length, 1);
  assert.equal(t.rows[0][8], 'أ');
  assert.equal(t.rows[0][9], '12');
});

test('CSV الورقة واللعبة', () => {
  const w = csvTable('worksheet', { exercises: [{ text: 'ت١' }], answer_key: ['ج١'] });
  assert.deepEqual(w.rows[0], [1, 'ت١', 'ج١']);
  const g = csvTable('game', { type: 'match', pairs: [{ left: 'أ', right: '١' }] });
  assert.deepEqual(g.rows[0], [1, 'أ', '', '١']);
});

test('CSV بيحمي الفاصلة والاقتباس وبيبدأ بـBOM', () => {
  assert.equal(csvEscape('س, فيه فاصلة'), '"س, فيه فاصلة"');
  assert.equal(csvEscape('علامة "قتباس"'), '"علامة ""قتباس"""');
  const out = toCsv(['أ'], [['ب']]);
  assert.equal(out.charCodeAt(0), 0xFEFF);
  assert.ok(out.includes('\r\n'));
});

test('الأنواع اللي ليها CSV معروفة', () => {
  assert.deepEqual(CSV_KINDS, ['exam', 'worksheet', 'game']);
  assert.equal(csvTable('lesson', {}), null);
});
