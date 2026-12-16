import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDeck } from '../lib/deck.js';
import { normalizeSlides, MIN_NOTES_CHARS } from '../lib/slides-depth.js';

const input = {
  title: 'موارد المياه في مصر',
  subject: 'دراسات اجتماعية',
  grade: 'الخامس الابتدائي',
  teacher: 'أ. كيرلس',
  sections: [
    { title: 'التهيئة', bullets: ['سؤال عن المية في البيت'], notes: 'أ'.repeat(120) },
    { title: 'الشرح', bullets: ['نهر النيل', 'المياه الجوفية'], notes: 'ب'.repeat(120) },
    { title: 'النشاط', bullets: ['خريطة مصادر المياه'], notes: 'ج'.repeat(120) },
    { title: 'التقويم', bullets: ['سؤالين سريعين'], notes: 'د'.repeat(120) },
  ],
};

test('الغلاف والخطة والختام معاهم كلام معلم', () => {
  const deck = buildDeck(input);
  const byLayout = Object.fromEntries(deck.slides.map((s) => [s.layout, s]));
  assert.ok(byLayout.cover, 'فيه غلاف');
  assert.ok(byLayout.agenda, 'فيه سلايد خطة');
  assert.ok(byLayout.end, 'فيه ختام');
  for (const k of ['cover', 'agenda', 'end']) {
    assert.ok(byLayout[k].notes.length >= MIN_NOTES_CHARS, `كلام معلم على سلايد ${k}`);
  }
  assert.match(byLayout.agenda.notes, /التهيئة/, 'كلام الخطة بيذكر عناصر الخطة نفسها');
});

test('العرض كله مكتمل: كل سلايد فيه كلام معلم', () => {
  const d = normalizeSlides(buildDeck(input));
  assert.equal(d.withNotesAll, d.total);
  assert.equal(d.complete, true);
});
