// ===========================================================
// تصدير عرض تقديمي .pptx — نفس نموذج العرض اللي المعاينة بتعرضه
// (lib/deck.js) فالسلايدات بتطلع متطابقة في الترتيب والشكل والترقيم.
// ===========================================================
import PptxGenJS from 'pptxgenjs';
import { buildDeck, slideFooter } from '@/lib/deck';
import { drawFigure } from '@/lib/figures/pptx';
import { mapPngDataUri } from '@/lib/figures/raster';

const PINK = 'B93263';
const PINK_SOFT = 'FCE3EC';
const PINK_LINE = 'F3C7D8';
const INK = '1F1720';
const MUTED = '6E5B64';
const WHITE = 'FFFFFF';
// خط موجود على أي ويندوز وفي PowerPoint نفسه، وبيعرض العربي كويس
const FONT = 'Segoe UI';

const W = 10;
const H = 5.625;
const PAD = 0.55;
const CONTENT_W = W - PAD * 2;

function fitSize(text, base, min) {
  const len = String(text || '').length;
  if (len > 420) return Math.max(min, base - 6);
  if (len > 260) return Math.max(min, base - 3);
  return base;
}


// ===========================================================
// مساحة الجسم: من تحت شريط العنوان لحد فوق الفوتر
// كل حاجة بتتحط في نصها، والخط بيتكبر لما المحتوى يقل
// ===========================================================
const BODY_TOP = 1.5;
const BODY_BOTTOM = H - 0.55;
const BODY_H = BODY_BOTTOM - BODY_TOP;

// سلّم أحجام واضح بالنقط — بنختار منه حسب كمية النص
const TYPE = { xl: 34, l: 28, m: 24, s: 21, xs: 18 };

function typeStep(items, chars) {
  const n = Math.max(items, 1);
  if (n <= 1) return chars <= 70 ? TYPE.xl : TYPE.l;
  if (n === 2) return chars <= 120 ? TYPE.l : TYPE.m;
  if (n === 3) return chars <= 170 ? TYPE.m : TYPE.s;
  if (n === 4) return TYPE.s;
  return TYPE.xs;
}

// تقدير ارتفاع النص بالسنتيمتر عشان نوسّط الكتلة بصدق
function estHeight(text, fontSize, widthIn, lineSpacing = 1.45) {
  // الحروف العربية أعرض من اللاتينية، فبنحسب سطر أقصر شوية عشان
  // التقدير مايقلّش عن الحقيقة والنص مايطلعش بره الكارت
  const charsPerLine = Math.max(10, Math.floor((widthIn * 96) / (fontSize * 0.70)));
  const lines = String(text).split('\n').reduce((acc, part) => acc + Math.max(1, Math.ceil(part.length / charsPerLine)), 0);
  return (lines * fontSize * lineSpacing) / 72;
}

// ===========================================================
// مساحة السلايد لما يبقى فيها رسمة: النص على اليمين والرسمة على الشمال
// (الاتجاه عربي، فالنص بيبدأ من اليمين والرسمة بتاخد العمود الشمال)
// ===========================================================
const FIG_W_IN = 3.95;
const FIG_GAP = 0.26;

function area(s) {
  if (!s || !s.figure) return { x: PAD, w: CONTENT_W, fig: null };
  return {
    x: PAD + FIG_W_IN + FIG_GAP,
    w: CONTENT_W - FIG_W_IN - FIG_GAP,
    fig: { x: PAD, y: BODY_TOP + 0.04, w: FIG_W_IN, h: BODY_H - 0.08 },
  };
}

// الخط بينزل شوية لما العمود يبقى أضيق
function narrow(size, s) {
  return s && s.figure ? Math.max(15, size - 3) : size;
}

// بنصغّر الخط لحد ما النص يدخل في المساحة المتاحة فعلًا
function fitText(text, size, widthIn, maxH, spacing = 1.5, floor = 13) {
  let s = size;
  while (s > floor && estHeight(text, s, widthIn, spacing) > maxH) s -= 1;
  return s;
}

function header(sl, pptx, deck) {
  sl.background = { color: WHITE };
  sl.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: W, h: 0.52, fill: { color: PINK_SOFT }, line: { color: PINK_SOFT } });
  const band = [deck.subject, deck.grade].filter(Boolean).join(' · ');
  if (band) {
    sl.addText(band, {
      x: PAD, y: 0.06, w: CONTENT_W, h: 0.4, fontSize: 12, color: PINK, bold: true,
      align: 'right', rtlMode: true, fontFace: FONT, valign: 'middle',
    });
  }
  sl.addShape(pptx.ShapeType.rect, { x: 0, y: 0.52, w: W, h: 0.04, fill: { color: PINK }, line: { color: PINK } });
}

function footer(sl, deck, s) {
  sl.addText(slideFooter(s), {
    x: PAD, y: H - 0.44, w: 3, h: 0.3, fontSize: 10, color: MUTED,
    align: 'left', rtlMode: true, fontFace: FONT, valign: 'middle',
  });
  const who = [deck.teacher, deck.school].filter(Boolean).join(' — ');
  if (who) {
    sl.addText(who, {
      x: W - PAD - 4.2, y: H - 0.44, w: 4.2, h: 0.3, fontSize: 10, color: MUTED,
      align: 'right', rtlMode: true, fontFace: FONT, valign: 'middle',
    });
  }
}

// شريط جانبي فيه رقم الجزء — بيملا الفراغ بشكل ينتمي للسلايد
function sideBand(sl, pptx, s) {
  if (!s.index || s.layout === 'cover' || s.layout === 'end') return;
  sl.addShape(pptx.ShapeType.rect, { x: 0, y: BODY_TOP, w: 0.42, h: BODY_H, fill: { color: PINK_SOFT }, line: { color: PINK_SOFT } });
  sl.addText(String(s.index), {
    x: 0, y: BODY_TOP + BODY_H / 2 - 0.35, w: 0.42, h: 0.7, fontSize: 11, bold: true, color: PINK,
    align: 'center', fontFace: FONT, valign: 'middle', margin: 0,
  });
}

function slideTitle(sl, s) {
  const t = s.continued ? `${s.title} (تكملة)` : s.title;
  const size = t.length > 46 ? 24 : 28;
  sl.addText(t, {
    x: PAD, y: 0.68, w: CONTENT_W, h: 0.72, fontSize: size, bold: true, color: INK,
    align: 'right', rtlMode: true, fontFace: FONT, valign: 'middle',
  });
}

// كارت بحجم محتواه، في نص مساحة الجسم
function card(sl, pptx, opts) {
  const { h, fill = 'FDF6F9', line = PINK_LINE } = opts;
  const y = BODY_TOP + (BODY_H - h) / 2;
  sl.addShape(pptx.ShapeType.roundRect, { x: PAD, y, w: CONTENT_W, h, fill: { color: fill }, line: { color: line }, rectRadius: 0.1 });
  return y;
}

function renderCover(pptx, deck, s, ctx) {
  const sl = pptx.addSlide();
  sl.background = { color: PINK };
  sl.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 0.18, h: H, fill: { color: INK }, line: { color: INK } });
  // زخرفة على الشمال عشان الغلاف ميلاقش فراغ كبير
  if (s.figure) drawFigure(pptx, sl, s.figure, { x: 0.35, y: 0.7, w: 3.4, h: 3.1 }, ctx);
  sl.addText(deck.title, {
    x: PAD, y: 1.3, w: CONTENT_W, h: 1.75, fontSize: deck.title.length > 34 ? 34 : 40, bold: true,
    color: WHITE, align: 'right', rtlMode: true, fontFace: FONT, valign: 'bottom',
  });
  const sub = [deck.subject, deck.grade].filter(Boolean).join(' · ');
  if (sub) sl.addText(sub, { x: PAD, y: 3.12, w: CONTENT_W, h: 0.5, fontSize: 19, color: PINK_SOFT, align: 'right', rtlMode: true, fontFace: FONT });
  const who = [deck.teacher, deck.school].filter(Boolean).join(' — ');
  if (who) sl.addText(who, { x: PAD, y: 3.86, w: CONTENT_W, h: 0.45, fontSize: 15, bold: true, color: WHITE, align: 'right', rtlMode: true, fontFace: FONT });
  if (s.notes) sl.addNotes(s.notes);
  return sl;
}

// جدول الأعمال: عمود واحد مرتب، والبنود موزّعة على مساحة الجسم
function renderAgenda(pptx, deck, s) {
  const sl = pptx.addSlide();
  header(sl, pptx, deck);
  slideTitle(sl, s);
  const items = s.items || [];
  const n = Math.max(items.length, 1);
  const rowH = Math.min(0.78, (BODY_H - 0.14 * (n - 1)) / n);
  const step = rowH + 0.14;
  const totalH = n * rowH + (n - 1) * 0.14;
  const top = BODY_TOP + (BODY_H - totalH) / 2;
  items.forEach((it, i) => {
    const y = top + i * step;
    sl.addShape(pptx.ShapeType.roundRect, { x: PAD, y, w: CONTENT_W, h: rowH, fill: { color: i % 2 ? 'FDF6F9' : PINK_SOFT }, line: { color: PINK_LINE }, rectRadius: 0.09 });
    sl.addShape(pptx.ShapeType.ellipse, { x: PAD + CONTENT_W - rowH + 0.06, y: y + 0.06, w: rowH - 0.12, h: rowH - 0.12, fill: { color: WHITE }, line: { color: PINK } });
    sl.addText(String(i + 1), { x: PAD + CONTENT_W - rowH + 0.06, y: y + 0.06, w: rowH - 0.12, h: rowH - 0.12, fontSize: 14, bold: true, color: PINK, align: 'center', fontFace: FONT, valign: 'middle' });
    sl.addText(it, { x: PAD + 0.2, y, w: CONTENT_W - rowH - 0.2, h: rowH, fontSize: n <= 4 ? 21 : 18, color: INK, align: 'right', rtlMode: true, fontFace: FONT, valign: 'middle' });
  });
  footer(sl, deck, s);
  if (s.notes) sl.addNotes(s.notes);
  return sl;
}

function renderBullets(pptx, deck, s, ctx) {
  const sl = pptx.addSlide();
  header(sl, pptx, deck);
  sideBand(sl, pptx, s);
  slideTitle(sl, s);
  const a = area(s);
  const bullets = s.bullets || [];
  const text = bullets.join('\n');
  // المسافة بين النقط (paraSpaceAfter) لازم تتخصم من الطول المتاح،
  // وإلا الحساب يطلع مظبوط والكلام يطلع بره الكارت في باوربوينت
  const gapIn = 12 / 72;
  const room = BODY_H - 0.55 - gapIn * Math.max(0, bullets.length - 1);
  const size = fitText(text, narrow(typeStep(bullets.length, bullets.join(' ').length), s), a.w - 0.7, room);
  const h = a.fig ? BODY_H : Math.min(BODY_H, Math.max(BODY_H * 0.68, estHeight(text, size, a.w - 0.9) + 0.7));
  const y = BODY_TOP + (BODY_H - h) / 2;
  sl.addShape(pptx.ShapeType.roundRect, { x: a.x, y, w: a.w, h, fill: { color: 'FDF6F9' }, line: { color: PINK_LINE }, rectRadius: 0.1 });
  sl.addText(
    bullets.map((b) => ({ text: b, options: { bullet: { characterCode: '2022' }, breakLine: true } })),
    {
      x: a.x + 0.3, y, w: a.w - 0.6, h,
      fontSize: size, color: INK, align: 'right', rtlMode: true, fontFace: FONT,
      lineSpacingMultiple: 1.5, valign: 'middle', paraSpaceAfter: 12,
    }
  );
  if (a.fig) drawFigure(pptx, sl, s.figure, a.fig, ctx);
  footer(sl, deck, s);
  if (s.notes) sl.addNotes(s.notes);
  return sl;
}

function renderTwoCol(pptx, deck, s, ctx) {
  const sl = pptx.addSlide();
  header(sl, pptx, deck);
  sideBand(sl, pptx, s);
  slideTitle(sl, s);
  const a = area(s);
  const half = Math.ceil(s.bullets.length / 2);
  const groups = [s.bullets.slice(0, half), s.bullets.slice(half)].filter((g) => g.length);
  const colW = (a.w - 0.35) / 2;
  const colText = groups.map((g) => g.join('\n')).join('\n');
  const size = fitText(colText, narrow(typeStep(Math.max(...groups.map((g) => g.length)), s.bullets.join(' ').length), s), colW - 0.5, BODY_H - 0.4, 1.45);
  const h = a.fig ? BODY_H : Math.min(BODY_H, Math.max(1.2, estHeight(colText, size, colW - 0.5) + 0.5));
  const y = BODY_TOP + (BODY_H - h) / 2;
  groups.forEach((group, i) => {
    const x = i === 0 ? a.x + colW + 0.35 : a.x;
    sl.addShape(pptx.ShapeType.roundRect, { x, y, w: colW, h, fill: { color: 'FDF6F9' }, line: { color: PINK_LINE }, rectRadius: 0.09 });
    sl.addText(
      group.map((b) => ({ text: b, options: { bullet: { characterCode: '2022' }, breakLine: true } })),
      { x: x + 0.24, y, w: colW - 0.48, h, fontSize: size, color: INK, align: 'right', rtlMode: true, fontFace: FONT, lineSpacingMultiple: 1.45, valign: 'middle', paraSpaceAfter: 10 }
    );
  });
  if (a.fig) drawFigure(pptx, sl, s.figure, a.fig, ctx);
  footer(sl, deck, s);
  if (s.notes) sl.addNotes(s.notes);
  return sl;
}

function renderTerm(pptx, deck, s, ctx) {
  const sl = pptx.addSlide();
  header(sl, pptx, deck);
  sideBand(sl, pptx, s);
  slideTitle(sl, s);
  const a = area(s);
  const termSize = fitText(s.term, narrow(s.term.length > 30 ? 26 : 32, s), a.w - 0.7, 1.6);
  const defSize = fitText(s.definition, narrow(s.definition.length > 140 ? 20 : 24, s), a.w - 0.7, BODY_H * 0.5);
  const termH = Math.max(1.0, estHeight(s.term, termSize, a.w - 0.9) + 0.6);
  const defH = Math.max(0.8, estHeight(s.definition, defSize, a.w - 0.9) + 0.4);
  const gap = 0.35;
  let totalH = termH + gap + defH;
  const minTotal = BODY_H * 0.72;
  const extra = totalH < minTotal ? (minTotal - totalH) : 0;
  const termH2 = termH + extra * 0.55;
  const defH2 = defH + extra * 0.45;
  totalH = termH2 + gap + defH2;
  const top = BODY_TOP + Math.max(0, (BODY_H - totalH) / 2);
  sl.addShape(pptx.ShapeType.roundRect, { x: a.x, y: top, w: a.w, h: termH2, fill: { color: PINK }, line: { color: PINK }, rectRadius: 0.12 });
  sl.addText(s.term, { x: a.x + 0.35, y: top, w: a.w - 0.7, h: termH2, fontSize: termSize, bold: true, color: WHITE, align: 'right', rtlMode: true, fontFace: FONT, valign: 'middle' });
  sl.addShape(pptx.ShapeType.roundRect, { x: a.x, y: top + termH2 + gap, w: a.w, h: defH2, fill: { color: 'FDF6F9' }, line: { color: PINK_LINE }, rectRadius: 0.1 });
  sl.addText(s.definition, { x: a.x + 0.35, y: top + termH2 + gap, w: a.w - 0.7, h: defH2, fontSize: defSize, color: INK, align: 'right', rtlMode: true, fontFace: FONT, lineSpacingMultiple: 1.45, valign: 'middle' });
  if (a.fig) drawFigure(pptx, sl, s.figure, a.fig, ctx);
  footer(sl, deck, s);
  if (s.notes) sl.addNotes(s.notes);
  return sl;
}

function renderExample(pptx, deck, s, ctx) {
  const sl = pptx.addSlide();
  header(sl, pptx, deck);
  sideBand(sl, pptx, s);
  slideTitle(sl, s);
  const a = area(s);
  const text = s.bullets.join('\n');
  const size = fitText(text, narrow(typeStep(s.bullets.length, text.length), s), a.w - 1.0, BODY_H - 0.7);
  const h = a.fig ? BODY_H : Math.min(BODY_H, Math.max(BODY_H * 0.7, estHeight(text, size, a.w - 1.1) + 1.0));
  const y = BODY_TOP + (BODY_H - h) / 2;
  sl.addShape(pptx.ShapeType.roundRect, { x: a.x, y, w: a.w, h, fill: { color: 'FDF6F9' }, line: { color: PINK_LINE }, rectRadius: 0.1 });
  sl.addShape(pptx.ShapeType.rect, { x: a.x + a.w - 0.12, y, w: 0.12, h, fill: { color: PINK }, line: { color: PINK } });
  sl.addText(
    s.bullets.map((b) => ({ text: b, options: { breakLine: true } })),
    { x: a.x + 0.4, y, w: a.w - 0.8, h, fontSize: size, color: INK, align: 'right', rtlMode: true, fontFace: FONT, lineSpacingMultiple: 1.5, valign: 'middle', paraSpaceAfter: 10 }
  );
  if (a.fig) drawFigure(pptx, sl, s.figure, a.fig, ctx);
  footer(sl, deck, s);
  if (s.notes) sl.addNotes(s.notes);
  return sl;
}

function rowsLayout(pptx, deck, s, opts = {}, ctx = {}) {
  const { numbered = false, alternating = true } = opts;
  const sl = pptx.addSlide();
  header(sl, pptx, deck);
  sideBand(sl, pptx, s);
  slideTitle(sl, s);
  const a = area(s);
  const list = s.bullets || [];
  const n = Math.max(list.length, 1);
  const gap = 0.16;
  const rowH = Math.min(1.6, (BODY_H - gap * (n - 1)) / n);
  const step = rowH + gap;
  const totalH = n * rowH + (n - 1) * gap;
  const top = BODY_TOP + (BODY_H - totalH) / 2;
  const longest = list.reduce((m, b) => (String(b).length > m.length ? String(b) : m), '');
  const size = fitText(longest, narrow(rowH > 1.2 ? 26 : rowH > 0.8 ? 22 : rowH > 0.6 ? 19 : 17, s), a.w - 0.6, Math.max(0.3, rowH - 0.12), 1.2, 12);
  list.forEach((b, i) => {
    const y = top + i * step;
    const fill = numbered ? WHITE : (alternating && i % 2 ? 'FDF6F9' : PINK_SOFT);
    sl.addShape(pptx.ShapeType.roundRect, { x: a.x, y, w: a.w, h: rowH, fill: { color: fill }, line: { color: PINK_LINE }, rectRadius: 0.09 });
    if (numbered) {
      sl.addShape(pptx.ShapeType.ellipse, { x: a.x + a.w - rowH + 0.06, y: y + 0.06, w: rowH - 0.12, h: rowH - 0.12, fill: { color: PINK_SOFT }, line: { color: PINK } });
      sl.addText(String(i + 1), { x: a.x + a.w - rowH + 0.06, y: y + 0.06, w: rowH - 0.12, h: rowH - 0.12, fontSize: 15, bold: true, color: PINK, align: 'center', fontFace: FONT, valign: 'middle' });
    }
    sl.addText(b, { x: a.x + 0.24, y, w: a.w - (numbered ? rowH + 0.3 : 0.48), h: rowH, fontSize: size, color: INK, align: 'right', rtlMode: true, fontFace: FONT, valign: 'middle' });
  });
  if (a.fig) drawFigure(pptx, sl, s.figure, a.fig, ctx);
  footer(sl, deck, s);
  if (s.notes) sl.addNotes(s.notes);
  return sl;
}

function renderActivity(pptx, deck, s, ctx) { return rowsLayout(pptx, deck, s, { numbered: false, alternating: true }, ctx); }
function renderCheck(pptx, deck, s, ctx) { return rowsLayout(pptx, deck, s, { numbered: true }, ctx); }
function renderSummary(pptx, deck, s, ctx) { return rowsLayout(pptx, deck, s, { numbered: false, alternating: true }, ctx); }

function renderEnd(pptx, deck, s, ctx) {
  const sl = pptx.addSlide();
  sl.background = { color: INK };
  if (s.figure) drawFigure(pptx, sl, s.figure, { x: W / 2 - 1.9, y: 0.15, w: 3.8, h: 1.9 }, ctx);
  sl.addText(s.title || 'شكرًا', { x: PAD, y: 1.9, w: CONTENT_W, h: 1.2, fontSize: 44, bold: true, color: WHITE, align: 'center', rtlMode: true, fontFace: FONT });
  sl.addText(s.line || 'أسئلة؟', { x: PAD, y: 3.1, w: CONTENT_W, h: 0.7, fontSize: 22, color: PINK_SOFT, align: 'center', rtlMode: true, fontFace: FONT });
  if (s.notes) sl.addNotes(s.notes);
  return sl;
}


// من مخرج خطة الدرس لسلايدات — من غير أي نداء موديل
export function slidesFromLesson(o) {
  const slides = [];
  if (o.objectives?.length) slides.push({ title: 'أهداف الدرس', bullets: o.objectives.slice(0, 6) });
  (o.steps || []).forEach((s) => slides.push({ title: s.title || 'خطوة', bullets: [s.detail] }));
  if (o.activity) slides.push({ title: o.activity.title || 'نشاط', bullets: [o.activity.detail] });
  return slides;
}

// من نص الشرح (نفس اللي الفيديو بيستخدمه) لعرض المعلم يشرح منه
export function deckFromScript(slides, meta = {}) {
  const content = (slides || []).filter((s) => s.kind !== 'cover');
  return {
    title: slides?.[0]?.title || meta.title || 'عرض الدرس',
    subtitle: [meta.subject, meta.grade].filter(Boolean).join(' · '),
    slides: content.map((s) => ({
      title: s.title,
      bullets: (s.points || []).map((p) => String(p || '').trim()).filter(Boolean).slice(0, 5),
      notes: s.narration || '',
    })),
  };
}

const RENDER = {
  cover: renderCover,
  agenda: renderAgenda,
  bullets: renderBullets,
  twoCol: renderTwoCol,
  term: renderTerm,
  example: renderExample,
  activity: renderActivity,
  check: renderCheck,
  summary: renderSummary,
  homework: renderSummary,
  end: renderEnd,
};

export async function buildPptx(deckInput, meta = {}) {
  // لو جالنا عرض جاهز من المعاينة بنستخدمه زي ما هو، وإلا بنبنيه من الأقسام
  const deck = deckInput?.slides?.some((s) => s.layout)
    ? deckInput
    : buildDeck({
      title: deckInput?.title,
      subject: meta.subject || deckInput?.subject,
      grade: meta.grade || deckInput?.grade,
      teacher: meta.teacher,
      school: meta.school,
      sections: (deckInput?.slides || []).map((s) => ({ title: s.title, bullets: s.bullets, notes: s.notes })),
    });

  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  pptx.rtlMode = true;
  pptx.author = 'أُفُق';
  pptx.company = deck.school || '';
  pptx.title = deck.title || 'عرض';

  // الخريطة بتتحوّل صورة مرة واحدة لو فيه سلايد فيها خريطة
  let mapDataUri = null;
  const mapSlide = (deck.slides || []).find((s) => s.figure && s.figure.kind === 'map');
  if (mapSlide) mapDataUri = await mapPngDataUri(mapSlide.figure.pins);
  const ctx = { mapDataUri };

  (deck.slides || []).forEach((s) => {
    const render = RENDER[s.layout] || renderBullets;
    render(pptx, deck, s, ctx);
  });

  return pptx.write({ outputType: 'nodebuffer' });
}
