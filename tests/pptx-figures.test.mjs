// الرسمة جوه ملف الـPowerPoint: كل نوع بيرسم أشكال أصلية (مش صورة واحدة)،
// وكل حاجة بتقع جوه مساحتها، وأسماء المحافظات بتتكتب كنص عربي عادي.
import test from 'node:test';
import assert from 'node:assert/strict';

import { drawFigure, mapPinPoints } from '../lib/figures/pptx.js';
import { figureForSlide } from '../lib/figures/model.js';
import { mapSvg } from '../lib/figures/raster.js';

function recorder() {
  const calls = { shapes: [], texts: [], images: [], notes: [] };
  const pptx = { ShapeType: { rect: 'rect', roundRect: 'roundRect', ellipse: 'ellipse', line: 'line' } };
  const sl = {
    addShape(type, o) { calls.shapes.push({ type, ...o }); },
    addText(t, o) { calls.texts.push({ text: t, ...o }); },
    addImage(o) { calls.images.push(o); },
    addNotes(t) { calls.notes.push(t); },
  };
  return { pptx, sl, calls };
}

const BOX = { x: 0.55, y: 1.54, w: 3.95, h: 3.43 };

const figures = {
  bars: figureForSlide({ layout: 'bullets', title: 'المياه على الأرض', bullets: ['الماء المالح ٩٧٪', 'العذب ٣٪'] }),
  stat: figureForSlide({ layout: 'bullets', title: 'طول النيل', bullets: ['طول نهر النيل ٦٦٥٠ كيلومتر'] }),
  steps: figureForSlide({ layout: 'bullets', title: 'خطوات', bullets: ['أولًا نغسل', 'ثانيًا نشطف', 'ثالثًا نجفف'] }),
  cycle: figureForSlide({ layout: 'bullets', title: 'دورة الماء', bullets: ['التبخر', 'التكاثف', 'المطر'] }),
  compare: figureForSlide({ layout: 'bullets', title: 'الفرق بين النوعين', bullets: ['الأول مالح أما الثاني فعذب', 'الأول سهل أما الثاني صعب'] }),
  concept: figureForSlide({ layout: 'bullets', title: 'مصادر المياه', bullets: ['نهر النيل', 'المياه الجوفية', 'الأمطار'] }),
  map: figureForSlide({ layout: 'bullets', title: 'موقع مصر', bullets: ['تقع أسوان في الجنوب', 'ومطروح في الغرب'] }),
  motif: figureForSlide({ layout: 'cover', title: 'غلاف' }),
};

test('كل نوع رسمة بيرسم أشكال ونصوص جوه الشرائحة', () => {
  for (const [kind, fig] of Object.entries(figures)) {
    const { pptx, sl, calls } = recorder();
    const ok = drawFigure(pptx, sl, fig, BOX, {});
    assert.equal(ok, true, `${kind}: مفيش رسم`);
    assert.ok(calls.shapes.length > 0, `${kind}: مفيش أشكال`);
    // الزخرفة أشكال بس (الغلاف والختام)، أي رسمة محتوى لازم يبقى فيها نص
    if (kind !== 'motif') assert.ok(calls.texts.length > 0, `${kind}: مفيش نصوص`);
    // كل شكل لازم يقع جوه المساحة المخصصة للرسمة
    for (const sh of calls.shapes) {
      assert.ok(sh.x >= BOX.x - 0.02, `${kind}: شكل طالع بره من الشمال (${sh.x})`);
      assert.ok(sh.y >= BOX.y - 0.02, `${kind}: شكل طالع بره من فوق (${sh.y})`);
      assert.ok(sh.x + (sh.w || 0) <= BOX.x + BOX.w + 0.02, `${kind}: شكل طالع بره من اليمين`);
      assert.ok(sh.y + (sh.h || 0) <= BOX.y + BOX.h + 0.02, `${kind}: شكل طالع بره من تحت`);
    }
    for (const tx of calls.texts) {
      assert.ok(tx.fontSize >= 5, `${kind}: خط صغير أوي (${tx.fontSize})`);
      assert.equal(tx.rtlMode, true, `${kind}: النص العربي لازم يكون RTL`);
    }
  }
});

test('الخريطة: الصورة بتتحط مرة، والأسماء بتتكتب كنص عربي جوه الشرائحة', () => {
  const { pptx, sl, calls } = recorder();
  drawFigure(pptx, sl, figures.map, BOX, { mapDataUri: 'image/png;base64,AAAA' });
  assert.equal(calls.images.length, 1, 'صورة الخريطة مرة واحدة');
  const names = calls.texts.map((t) => t.text);
  assert.ok(names.includes('أسوان'), 'اسم المحافظة لازم يبقى نص في الشرائحة');
  assert.ok(names.includes('مطروح'));
});

test('من غير صورة خريطة، الشريحة بتكمل بشكل تخطيطي بدل ما تفشل', () => {
  const { pptx, sl, calls } = recorder();
  drawFigure(pptx, sl, figures.map, BOX, { mapDataUri: null });
  assert.equal(calls.images.length, 0);
  assert.ok(calls.shapes.length > 0);
  assert.ok(calls.texts.map((t) => t.text).includes('أسوان'));
});

test('نقاط المحافظات على الخريطة بتقع جوه مساحة الخريطة', () => {
  const pins = mapPinPoints(figures.map);
  assert.equal(pins.length, 2);
  for (const p of pins) {
    assert.ok(p.x >= 16 && p.x <= 228, `النقطة طلعت بره الخريطة أفقيًا (${p.x})`);
    assert.ok(p.y >= 50 && p.y <= 304, `النقطة طلعت بره الخريطة رأسيًا (${p.y})`);
  }
});

test('رسمة الخريطة اللي بتتحول صورة فيها شكل مصر والنيل من غير أي نص', () => {
  const svg = mapSvg([{ name: 'أسوان', at: [58.6, 92.8] }]);
  assert.match(svg, /<path d="M3\.2/, 'حدود مصر');
  assert.match(svg, /stroke="#2E6F8E"/, 'خط النيل');
  assert.match(svg, /<circle/, 'علامة المحافظة');
  assert.doesNotMatch(svg, /<text/, 'مفيش نص جوه الصورة (بيتكتب في الشرائحة نفسها)');
});

test('رسمة مش معروفة أو فاضية مابتكسرش التصدير', () => {
  const { pptx, sl } = recorder();
  assert.equal(drawFigure(pptx, sl, null, BOX), false);
  assert.equal(drawFigure(pptx, sl, { kind: 'unknown' }, BOX), false);
});
