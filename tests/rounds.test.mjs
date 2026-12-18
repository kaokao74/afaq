import test from 'node:test';
import assert from 'node:assert/strict';
import { prepare, judgeTf, judgeSort, judgePair, tfValue } from '../lib/games/rounds.js';

const tfItems = [
  { prompt: 'أ', answer: 'صح' },
  { prompt: 'ب', answer: 'خطأ' },
  { prompt: 'ج', answer: 'مش معروف' },
];

test('صح/خطأ: بناخد الجمل اللي ليها إجابة واضحة بس', () => {
  const r = prepare({ mechanic: 'tf', items: tfItems, settings: { points: 10 } });
  assert.equal(r.items.length, 2);
  assert.equal(r.total, 20);
  assert.equal(r.items[0].value, 'صح');
  assert.equal(r.items[1].value, 'خطأ');
});

test('قيم صح/خطأ بتتقري بالعربي والإنجليزي', () => {
  assert.equal(tfValue('صح'), 'صح');
  assert.equal(tfValue('true'), 'صح');
  assert.equal(tfValue('غلط'), 'خطأ');
  assert.equal(tfValue('False'), 'خطأ');
  assert.equal(tfValue('مش متأكد'), '');
});

test('تصحيح صح/خطأ', () => {
  const r = prepare({ mechanic: 'tf', items: tfItems });
  assert.equal(judgeTf(r.items[0], 'صح'), true);
  assert.equal(judgeTf(r.items[0], 'خطأ'), false);
  assert.equal(judgeTf(r.items[1], 'خطأ'), true);
});

test('الصناديق: بتتبني من التصنيفات المتكررة', () => {
  const r = prepare({
    mechanic: 'sort',
    items: [
      { prompt: 'س١', answer: 'نبات' },
      { prompt: 'س٢', answer: 'حيوان' },
      { prompt: 'س٣', answer: 'نبات' },
    ],
  });
  assert.equal(r.mechanic, 'sort');
  assert.equal(r.bins[0], 'نبات', 'الأكثر تكرارًا الأول');
  assert.equal(r.bins.length, 2);
  assert.equal(judgeSort(r.items[0], 'نبات'), true);
  assert.equal(judgeSort(r.items[0], 'حيوان'), false);
});

test('وصّل: أزواج من pairs أو من سؤال/إجابة', () => {
  const withPairs = prepare({ mechanic: 'match', items: [{ prompt: 'س', pairs: [{ left: 'أ', right: 'ب' }, { left: 'ج', right: 'د' }] }] });
  assert.equal(withPairs.pairs.length, 2);
  const fromQa = prepare({ mechanic: 'match', items: [{ prompt: 'البسط', answer: 'الرقم اللي فوق' }, { prompt: 'المقام', answer: 'الرقم اللي تحت' }] });
  assert.equal(fromQa.pairs.length, 2);
  assert.equal(judgePair(fromQa.pairs[0], { right: 'الرقم اللي فوق' }), true);
  assert.equal(judgePair(fromQa.pairs[0], { right: 'الرقم اللي تحت' }), false);
});

test('المحتوى الناقص بيرجع لعبة فاضية مش كراش', () => {
  assert.equal(prepare({ mechanic: 'tf', items: [] }).items.length, 0);
  assert.equal(prepare({ mechanic: 'match', items: [{ prompt: 'س' }] }).pairs.length, 0);
});
