import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDeck, levelsFor, normalizeRange, pointsForLevel, deckTotal, isCorrect, starsFor, CARD_COUNTS, CARD_COLS } from '../lib/games/cards.js';

const items = (n) => Array.from({ length: n }, (_, i) => ({ prompt: `سؤال ${i + 1}`, answer: `إجابة ${i + 1}` }));

test('الرينج بيتظبط: أقل من أكبر، ومفيش قيم برّه ٥–٣٠', () => {
  assert.deepEqual(normalizeRange(10, 20), { min: 10, max: 20 });
  assert.deepEqual(normalizeRange(25, 10), { min: 10, max: 25 }, 'بيقلب لو مقلوب');
  assert.deepEqual(normalizeRange(0, 99), { min: 5, max: 30 }, 'بيقصّ على الحدود');
  const same = normalizeRange(15, 15);
  assert.ok(same.max > same.min, 'مستوى واحد مابيوقفش اللعبة');
});

test('المستويات بتتوزّع جوه الرينج اللي المعلم اختاره', () => {
  const l = levelsFor(10, { levelMin: 20, levelMax: 30 });
  assert.equal(l.length, 10);
  assert.equal(Math.min(...l), 20);
  assert.equal(Math.max(...l), 30);
  assert.ok(l.every((x) => x >= 20 && x <= 30));
  assert.deepEqual(levelsFor(5, { levelMin: 5, levelMax: 30 }), [5, 11, 18, 24, 30]);
});

test('النقط = المستوى، والمجموع بيتحسب صح', () => {
  assert.equal(pointsForLevel(5), 5);
  assert.equal(pointsForLevel(30), 30);
  const d = buildDeck({ settings: { count: 5, cols: 2, levelMin: 5, levelMax: 30 }, items: items(5) });
  assert.deepEqual(d.cards.map((c) => c.points), [5, 11, 18, 24, 30]);
  assert.equal(deckTotal(d.cards), 88);
});

test('اللعبة بتقف عند عدد الكروت المطلوب', () => {
  const d = buildDeck({ settings: { count: 10, cols: 3 }, items: items(30) });
  assert.equal(d.cards.length, 10);
  assert.equal(d.cols, 3);
  const few = buildDeck({ settings: { count: 30 }, items: items(4) });
  assert.equal(few.cards.length, 4, 'لو المحتوى أقل، بناخد اللي موجود');
});

test('الاختيارات بتتولّد من إجابات الدرس وفيهم إجابة صح واحدة', () => {
  const d = buildDeck({ settings: { count: 6, cols: 2 }, items: items(6) });
  for (const card of d.cards) {
    assert.equal(card.options.length, 4);
    assert.equal(card.options.filter((o) => o.correct).length, 1);
    assert.equal(card.options.find((o) => o.correct).label, card.answer);
    assert.equal(new Set(card.options.map((o) => o.label)).size, 4, 'مفيش اختيار مكرر');
  }
});

test('التصحيح بيعتمد على الاختيار مش على النص', () => {
  const d = buildDeck({ settings: { count: 4 }, items: items(4) });
  const card = d.cards[0];
  const right = card.options.find((o) => o.correct);
  const wrong = card.options.find((o) => !o.correct);
  assert.equal(isCorrect(card, right.id), true);
  assert.equal(isCorrect(card, wrong.id), false);
  assert.equal(isCorrect(card, 'nope'), false);
});

test('النجوم على نسبة النقط', () => {
  assert.equal(starsFor(100, 100), 3);
  assert.equal(starsFor(70, 100), 2);
  assert.equal(starsFor(20, 100), 1);
  assert.equal(starsFor(0, 100), 0);
});

test('أعداد الكروت والأعمدة زي ما المستخدم طلب', () => {
  assert.deepEqual(CARD_COUNTS, [5, 10, 15, 20, 25, 30]);
  assert.deepEqual(CARD_COLS, [2, 3, 4]);
});

test('محتوى ناقص مابيكسرش اللعبة', () => {
  const d = buildDeck({ items: [{ prompt: '' }, null, { prompt: 'س', answer: '' }] });
  assert.equal(d.cards.length, 0);
});
