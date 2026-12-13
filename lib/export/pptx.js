// ===========================================================
// تصدير عرض تقديمي .pptx — قالب ثابت RTL، نص بس (مفيش صور)
// القالب: عنوان ← أهداف ← محتوى ← نشاط ← ملخص
// ===========================================================
import { bidi, bidiDeep } from '@/lib/bidi';
import PptxGenJS from 'pptxgenjs';

const PINK = 'B93263';
const PINK_SOFT = 'FCE3EC';
const INK = '1F1720';
const MUTED = '6E5B64';
const FONT = 'Arial';

// بنقسّم فقرة طويلة لسطور قصيرة تنفع كبنود
function toBullets(text, max = 6) {
  const raw = String(text || '').trim();
  if (!raw) return [];
  const parts = raw
    .split(/\n+/)
    .flatMap((line) => line.split(/(?<=[.!؟])\s+/))
    .map((s) => s.replace(/^[-•\s]+/, '').trim())
    .filter(Boolean);
  const out = parts.length ? parts : [raw];
  return out.slice(0, max).map((s) => (s.length > 220 ? s.slice(0, 217) + '…' : s));
}

// من مخرج خطة الدرس لسلايدات — من غير أي نداء موديل
export function slidesFromLesson(o) {
  const slides = [];
  if (o.objectives?.length) {
    slides.push({ title: 'أهداف الدرس', bullets: o.objectives.slice(0, 6) });
  }
  (o.steps || []).forEach((s) => {
    slides.push({
      title: s.title || 'خطوة',
      bullets: toBullets(s.detail),
      note: s.minutes ? `${s.minutes} دقيقة` : '',
    });
  });
  if (o.activity) {
    slides.push({ title: o.activity.title || 'نشاط', bullets: toBullets(o.activity.detail) });
  }
  const summary = [];
  if (o.assessment?.items?.length) summary.push(...o.assessment.items.slice(0, 3));
  if (o.homework) summary.push('الواجب: ' + o.homework);
  if (o.notes) summary.push(o.notes);
  if (summary.length) slides.push({ title: 'الملخص والتقييم', bullets: summary.slice(0, 6) });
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
      note: '',
      notes: s.narration || '',
    })),
  };
}

function safeSlides(list, fallbackTitle) {
  const clean = (list || [])
    .map((s) => ({
      title: String(s.title || '').trim() || fallbackTitle,
      bullets: (s.bullets || []).map((b) => String(b || '').trim()).filter(Boolean).slice(0, 6),
      note: String(s.note || '').trim(),
      notes: String(s.notes || '').trim(),
    }))
    .filter((s) => s.bullets.length);
  return clean.slice(0, 12);
}

export async function buildPptx(deck, meta = {}) {
  deck = bidiDeep(deck);
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  pptx.rtlMode = true;
  pptx.author = 'أُفُق';
  pptx.company = meta.school || '';
  pptx.title = deck.title || 'عرض';

  const slides = safeSlides(deck.slides, 'محتوى');
  const footerBits = [meta.teacher, meta.school].filter(Boolean).join(' — ');

  // ---- سلايد الغلاف ----
  const cover = pptx.addSlide();
  cover.background = { color: PINK };
  cover.addText(deck.title || 'عرض الدرس', {
    x: 0.6, y: 1.5, w: 8.8, h: 1.6,
    fontSize: 40, bold: true, color: 'FFFFFF', align: 'right', rtlMode: true, fontFace: FONT,
  });
  const sub = [deck.subtitle, meta.date].filter(Boolean).join(' · ');
  if (sub) {
    cover.addText(sub, {
      x: 0.6, y: 3.1, w: 8.8, h: 0.6,
      fontSize: 18, color: PINK_SOFT, align: 'right', rtlMode: true, fontFace: FONT,
    });
  }
  if (footerBits) {
    cover.addText(footerBits, {
      x: 0.6, y: 4.6, w: 8.8, h: 0.5,
      fontSize: 14, color: 'FFFFFF', align: 'right', rtlMode: true, fontFace: FONT, transparency: 20,
    });
  }

  // ---- سلايدات المحتوى ----
  slides.forEach((s, i) => {
    const sl = pptx.addSlide();
    sl.background = { color: 'FFFFFF' };
    // شريط علوي
    sl.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 10, h: 0.14, fill: { color: PINK } });
    sl.addText(s.title, {
      x: 0.5, y: 0.42, w: 9, h: 0.9,
      fontSize: 28, bold: true, color: PINK, align: 'right', rtlMode: true, fontFace: FONT,
    });
    if (s.note) {
      sl.addText(s.note, {
        x: 0.5, y: 1.25, w: 9, h: 0.4,
        fontSize: 13, color: MUTED, align: 'right', rtlMode: true, fontFace: FONT,
      });
    }
    const top = s.note ? 1.75 : 1.5;
    sl.addText(
      s.bullets.map((b) => ({ text: '• ' + b, options: { breakLine: true } })),
      {
        x: 0.55, y: top, w: 8.9, h: 4.1,
        fontSize: s.bullets.length > 4 ? 16 : 19,
        color: INK, align: 'right', rtlMode: true, fontFace: FONT,
        lineSpacingMultiple: 1.35, valign: 'top',
      }
    );
    // ملاحظات المحاضر: كلام المعلم بالحرف اللي بيقوله وهو واقف على السلايد دي
    if (s.notes) sl.addNotes(s.notes);

    sl.addText(`${i + 1} / ${slides.length}`, {
      x: 0.4, y: 5.05, w: 1.2, h: 0.3,
      fontSize: 11, color: MUTED, align: 'left', fontFace: FONT,
    });
  });

  return pptx.write({ outputType: 'nodebuffer' });
}
