// رسمة كل سلايد: النوع بيتحدد من محتوى السلايد، والـSVG بيتولّد بالكود.
// كل الاختبارات دي من غير شبكة ومن غير أي مفتاح.
import test from 'node:test';
import assert from 'node:assert/strict';

import { figureForSlide, numericItems, placesIn, toLatinDigits, FIGURE_KINDS, titleSizeClass } from '../lib/figures/model.js';
import { figureSvg, escapeXml } from '../lib/figures/svg.js';
import { buildDeck } from '../lib/deck.js';

const slide = (title, bullets, extra = {}) => figureForSlide({ layout: 'bullets', title, bullets, ...extra });

test('الأرقام العربية-الهندية بتتحول وبتتقرا صح', () => {
  assert.equal(toLatinDigits('٦٠'), '60');
  assert.equal(toLatinDigits('٢٠٢٦'), '2026');
  const items = numericItems(['نسبة المياه العذبة ٢٫٥٪ من مياه الأرض', 'يغطي الماء ٧١٪ من سطح الأرض']);
  assert.equal(items.length, 2);
  assert.equal(items[0].value, 2.5);
  assert.equal(items[1].value, 71);
  assert.match(items[1].display, /٧١/);
});

test('سلايد فيها أرقام → رسم بياني بأعمدة بأرقام السلايد نفسها', () => {
  const fig = slide('المياه على الأرض', ['الماء المالح ٩٧٪ من المياه', 'الماء العذب ٣٪ فقط']);
  assert.equal(fig.kind, 'bars');
  assert.equal(fig.items.length, 2);
  assert.ok(fig.items.every((i) => i.ratio > 0 && i.ratio <= 1));
  assert.equal(fig.items[0].ratio, 1, 'أكبر رقم بياخد أعلى عمود');
});

test('رقم واحد → رقم كبير مع شرحه، مش عمود فاضي', () => {
  const fig = slide('نهر النيل', ['طول نهر النيل ٦٦٥٠ كيلومتر داخل مصر']);
  assert.equal(fig.kind, 'stat');
  assert.match(fig.value, /٦٦٥٠/);
});

test('المحافظات بتتقرا من النص بأسمائها وبدون همزات', () => {
  const found = placesIn('السد العالي في اسوان، وقناة السويس في الاسماعيليه');
  assert.ok(found.includes('أسوان'));
  assert.ok(found.includes('الإسماعيلية'));
});

test('سلايد جغرافيا → خريطة وعليها المحافظات المذكورة', () => {
  const fig = slide('موقع مصر', ['تقع أسوان في جنوب مصر', 'ومطروح في الغرب']);
  assert.equal(fig.kind, 'map');
  assert.deepEqual(fig.pins.map((p) => p.name), ['أسوان', 'مطروح']);
  assert.ok(fig.pins.every((p) => Array.isArray(p.at) && p.at.length === 2));
});

test('من غير اسم محافظة مفيش خريطة مزيفة', () => {
  const fig = slide('موقع مصر', ['تقع مصر في شمال أفريقيا', 'ويحدها البحر المتوسط شمالًا']);
  assert.notEqual(fig.kind, 'map', 'مفيش مكان محدد، فمينفعش نعلّم نقطة على الخريطة');
});

test('خطوات → خط زمني مرقّم', () => {
  const fig = slide('خطوات دورة الماء', ['أولًا تتبخر المياه', 'ثانيًا تتكاثف', 'ثالثًا تسقط كمطر']);
  assert.equal(fig.kind, 'steps');
  assert.deepEqual(fig.items.map((i) => i.n), [1, 2, 3]);
});

test('دورة بتتكرر → دائرة مغلقة', () => {
  const fig = slide('دورة الماء في الطبيعة', ['التبخر', 'التكاثف', 'سقوط المطر']);
  assert.equal(fig.kind, 'cycle');
  assert.equal(fig.items.length, 3);
});

test('مقارنة → لوحتين، وكل جملة بتتقسم على جنبينها', () => {
  const fig = slide('الفرق بين المياه السطحية والجوفية', [
    'السطحية في الأنهار أما الجوفية ففي باطن الأرض',
    'السطحية سهل الوصول إليها بينما الجوفية تحتاج حفر',
  ]);
  assert.equal(fig.kind, 'compare');
  assert.equal(fig.sides.length, 2);
  assert.match(fig.sides[0].items[0], /الأنهار/);
  assert.match(fig.sides[1].items[0], /باطن الأرض/);
});

test('قائمة عادية → خريطة مفاهيم حوالين عنوان السلايد', () => {
  const fig = slide('مصادر المياه', ['نهر النيل', 'المياه الجوفية', 'مياه الأمطار']);
  assert.equal(fig.kind, 'concept');
  assert.equal(fig.items.length, 3);
  assert.ok(fig.center.length > 0);
});

test('الغلاف والختام زخرفة بس', () => {
  assert.equal(figureForSlide({ layout: 'cover', title: 'أي حاجة' }).kind, 'motif');
  assert.equal(figureForSlide({ layout: 'end', title: 'شكرًا' }).kind, 'motif');
});

test('كل نوع رسمة بيطلع SVG سليم وفيه نص السلايد', () => {
  const figures = [
    slide('المياه على الأرض', ['الماء المالح ٩٧٪', 'العذب ٣٪']),
    slide('نهر النيل', ['طول نهر النيل ٦٦٥٠ كيلومتر']),
    slide('خطوات دورة الماء', ['أولًا تتبخر', 'ثانيًا تتكاثف']),
    slide('دورة الماء', ['التبخر', 'التكاثف', 'المطر']),
    slide('الفرق بين النوعين', ['الأول مالح أما الثاني فعذب', 'الأول سهل أما الثاني صعب']),
    slide('مصادر المياه', ['نهر النيل', 'المياه الجوفية', 'الأمطار']),
    slide('موقع مصر', ['تقع أسوان في الجنوب']),
    figureForSlide({ layout: 'cover', title: 'غلاف' }),
  ];
  for (const fig of figures) {
    const svg = figureSvg(fig);
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, `${fig.kind}: مش SVG`);
    assert.match(svg, /viewBox="0 0 360 320"/, `${fig.kind}: viewBox ناقص`);
    assert.ok(svg.length > 300, `${fig.kind}: الرسمة فاضية`);
    assert.doesNotMatch(svg, /<script/i, `${fig.kind}: ممنوع أي سكربت`);
  }
  assert.deepEqual([...new Set(figures.map((f) => f.kind))].sort(), ['bars', 'compare', 'concept', 'cycle', 'map', 'motif', 'stat', 'steps'].sort());
});

test('نص السلايد بيتكتب في الرسمة وبيهرب أي رموز HTML', () => {
  const svg = figureSvg({ kind: 'concept', title: 'خريطة المفاهيم', center: 'الماء <b>الطهور</b>', items: ['نهر "النيل" & البحر'] });
  // علامات عزل الاتجاه (LRI/PDI) بتتحط حوالين المقاطع اللاتينية، وبتتشال هنا
  // عشان نقارن النص الظاهر نفسه
  const plain = svg.replace(/[\u2066\u2069]/g, '');
  assert.match(plain, /&lt;b&gt;الطهور&lt;\/b&gt;/, 'الوسم بيطلع نص عادي مش HTML');
  assert.doesNotMatch(plain, /<b>/, 'مفيش وسم HTML خام جوه الرسمة');
  assert.match(plain, /&quot;النيل&quot;/);
  assert.match(plain, /&amp;/);
  assert.equal(escapeXml('<x>'), '&lt;x&gt;');
});

test('نوع مش معروف مابيكسرش الرسمة', () => {
  const svg = figureSvg({ kind: 'nope' });
  assert.match(svg, /<svg/);
});

test('buildDeck بتحط رسمة على كل سلايد محتوى (مش الغلاف بس)', () => {
  const deck = buildDeck({
    title: 'موارد المياه في مصر',
    subject: 'دراسات اجتماعية',
    grade: 'الخامس الابتدائي',
    sections: [
      { title: 'التهيئة', bullets: ['سؤال عن المية في البيت'], notes: 'أ'.repeat(100) },
      { title: 'المحافظات', bullets: ['السد العالي في أسوان', 'ترعة السلام في الإسماعيلية'], notes: 'ب'.repeat(100) },
      { title: 'خطوات', bullets: ['أولًا نغسل', 'ثانيًا نشطف'], notes: 'ج'.repeat(100) },
    ],
  });
  const content = deck.slides.filter((s) => !['cover', 'agenda', 'end'].includes(s.layout));
  assert.ok(content.length >= 3);
  for (const s of content) {
    assert.ok(s.figure, `سلايد «${s.title}» من غير رسمة`);
    assert.ok(FIGURE_KINDS.includes(s.figure.kind), `نوع مش معروف: ${s.figure.kind}`);
  }
  // والرسمة بتفضل مع السلايد لما العرض يتخزن ويتقرا تاني (JSON)
  const back = JSON.parse(JSON.stringify(deck));
  assert.equal(back.slides.find((s) => s.figure?.kind === 'map')?.figure.pins.length, 2);
});

test('العنوان الطويل بياخد كلاس تصغير بدل ما يتقص', () => {
  assert.equal(titleSizeClass('مصادر المياه'), '');
  assert.equal(titleSizeClass('العوامل اللي بيتأثر على مناخ مصر'), ' dk-title--l');
  assert.equal(titleSizeClass('العوامل اللي بيتأثر على مناخ مصر من الموقع والتضاريس والرياح'), ' dk-title--xl');
});
