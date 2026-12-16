import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSlides, MIN_NOTES_CHARS } from '../lib/slides-depth.js';

const long = 'أ'.repeat(MIN_NOTES_CHARS);
const deck = {
  slides: [
    { layout: 'cover', title: 'مناخ مصر' },
    { layout: 'agenda', title: 'الخطة', items: ['أ', 'ب', 'ج'] },
    { layout: 'bullets', title: 'الإقليمين', bullets: ['ساحلي', 'صحراوي'], notes: long, image: 'خريطة مصر ملونة' },
    { layout: 'bullets', title: 'الأمطار', bullets: ['شتاء'], notes: 'قصير' },
    { layout: 'end', title: 'شكرًا' },
  ],
};

test('السلايدات بتتقري بكلام المعلم والصورة', () => {
  const d = normalizeSlides(deck);
  assert.equal(d.total, 5);
  assert.equal(d.contentCount, 2, 'الغلاف والخطة والنهاية مش محتوى');
  assert.equal(d.content[0].image, 'خريطة مصر ملونة');
});

test('عدّ كلام المعلم الكامل والصورة', () => {
  const d = normalizeSlides(deck);
  assert.equal(d.withNotes, 1);
  assert.equal(d.withImages, 1);
  assert.equal(d.complete, false, 'سلايد واحد بس فيه كلام كامل');
});

test('سلايد غلاف من غير كلام معلم = مش مكتمل', () => {
  const part = { slides: [
    { layout: 'cover', title: 'x' },
    { layout: 'bullets', title: 'أ', bullets: ['1'], notes: long },
    { layout: 'bullets', title: 'ب', bullets: ['2'], notes: long },
  ] };
  const d = normalizeSlides(part);
  assert.equal(d.withNotes, 2);
  assert.equal(d.withNotesAll, 2, 'الغلاف بيتحسب في عدّ كل السلايدات');
  assert.equal(d.complete, false, 'الغلاف من غير كلام معلم');
});

test('عرض كل سلايداته فيها كلام معلم = مكتمل', () => {
  const full = { slides: [
    { layout: 'cover', title: 'x', notes: long },
    { layout: 'bullets', title: 'أ', bullets: ['1'], notes: long },
    { layout: 'bullets', title: 'ب', bullets: ['2'], notes: long },
  ] };
  const d = normalizeSlides(full);
  assert.equal(d.withNotes, 2);
  assert.equal(d.withNotesAll, 3);
  assert.equal(d.complete, true);
});

test('عرض فاضي مابيكسرش', () => {
  const d = normalizeSlides({});
  assert.equal(d.total, 0);
  assert.equal(d.complete, false);
});
