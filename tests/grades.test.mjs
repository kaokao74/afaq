import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeGrade } from '../lib/grades.js';
import { gradesTable, toCsv } from '../lib/export/csv.js';

test('التصحيح: درجة لكل سؤال وسبب لكل حكم', () => {
  const out = normalizeGrade({
    readable: true,
    answers: [
      { q: 1, verdict: 'correct', points: 1, given: '٢/٤', why: 'طابق النموذج' },
      { q: 2, verdict: 'partial', given: 'قرب', why: 'الخطوة الأولى صح والباقي ناقص' },
      { q: 3, verdict: 'wrong', points: 0, given: '٥', why: 'النموذج بيقول ٧' },
      { q: 4, verdict: 'missing' },
    ],
    total: 4,
  }, 4);
  assert.equal(out.answers.length, 4);
  assert.equal(out.answers[0].points, 1);
  assert.equal(out.answers[1].points, 0.5, 'جزئي = نص درجة لو الموديل مدّش رقم');
  assert.equal(out.answers[2].points, 0);
  assert.equal(out.answers[3].points, 0);
  assert.equal(out.answers[0].why, 'طابق النموذج');
  assert.equal(out.score, 1.5);
  assert.equal(out.total, 4);
});

test('درجة الموديل لو مدّها بنستخدمها، وبنقصّها بين ٠ و١', () => {
  const out = normalizeGrade({ answers: [{ q: 1, verdict: 'correct', points: 5 }, { q: 2, verdict: 'correct', points: -2 }], total: 2 }, 2);
  assert.equal(out.answers[0].points, 1);
  assert.equal(out.answers[1].points, 0);
  assert.equal(out.score, 1);
});

test('ورقة مش مقروءة: مفيش إجابات، وسبب واضح', () => {
  const out = normalizeGrade({ readable: false, answers: [], comment: 'الصورة مهزوزة' }, 5);
  assert.equal(out.readable, false);
  assert.equal(out.answers.length, 0);
  assert.equal(out.score, 0);
  assert.match(out.comment, /مهزوزة/);
});

test('جدول CSV للفصل: ورقة في كل صف وعمود لكل سؤال', () => {
  const result = {
    papers: [
      { fileName: 'ورقة-أ.pdf', score: 2.5, total: 3, comment: 'كويس', answers: [{ verdict: 'correct' }, { verdict: 'partial' }, { verdict: 'wrong' }] },
      { fileName: 'ورقة-ب.pdf', score: 1, total: 3, comment: '', answers: [{ verdict: 'wrong' }, { verdict: 'correct' }] },
      { fileName: 'ورقة-ج.pdf', error: 'الملف مش مقروء', answers: [] },
    ],
  };
  const table = gradesTable(result);
  assert.ok(table);
  assert.deepEqual(table.header, ['الورقة', 'الدرجة', 'من', 'النسبة', 'س1', 'س2', 'س3', 'تعليق']);
  assert.equal(table.rows.length, 3);
  assert.deepEqual(table.rows[0], ['ورقة-أ.pdf', 2.5, 3, 83, 'صح', 'جزئي', 'غلط', 'كويس']);
  assert.deepEqual(table.rows[1].slice(4, 7), ['غلط', 'صح', '']);
  assert.deepEqual(table.rows[2].slice(1, 4), ['', '', '']);
  assert.match(table.rows[2][7], /مش مقروء/);
  const csv = toCsv(table.header, table.rows);
  assert.ok(csv.startsWith('\uFEFF'), 'BOM عشان Excel يقرا العربي');
  assert.match(csv, /ورقة-أ\.pdf,2.5,3,83/);
  assert.equal(gradesTable({ papers: [] }), null);
  assert.equal(gradesTable(null), null);
});
