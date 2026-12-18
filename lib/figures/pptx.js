// ===========================================================
// نفس الرسمة، لكن مرسومة جوه ملف الـPowerPoint نفسه
// (أشكال PowerPoint الأصلية: مستطيلات ودواير وخطوط ونصوص عربية)
// عشان الشريحة تفضل قابلة للتعديل وواضحة على البروجيكتور،
// ومفيش أي صور بتتحمّل من النت.
//
// المقاسات كلها من نفس مربع الرسمة اللي في الويب (360×320)،
// فالشكل بيتطابق في المعاينة وفي الملف.
// ===========================================================

import { bidi } from '../bidi.js';

const PINK = 'B93263';
const SOFT = 'FCE3EC';
const LINE = 'F3C7D8';
const CARD = 'FDF6F9';
const INK = '1F1720';
const MUTED = '6E5B64';
const WHITE = 'FFFFFF';
const FONT = 'Segoe UI';

export const FIG_W = 360;
export const FIG_H = 320;

function scaler(boxIn) {
  const k = Math.min(boxIn.w / FIG_W, boxIn.h / FIG_H);
  const ox = boxIn.x + (boxIn.w - FIG_W * k) / 2;
  const oy = boxIn.y + (boxIn.h - FIG_H * k) / 2;
  return {
    k,
    X: (u) => ox + u * k,
    Y: (u) => oy + u * k,
    L: (u) => u * k,       // طول
    S: (u) => Math.max(5, u * k * 72), // حجم خط بالنقط
  };
}

function box(sl, pptx, x, y, w, h, opts = {}) {
  const { fill = CARD, line = LINE, radius = 0.06, lw = 1 } = opts;
  sl.addShape(pptx.ShapeType.roundRect, {
    x, y, w: Math.max(0.02, w), h: Math.max(0.02, h), rectRadius: radius,
    fill: { color: fill }, line: line ? { color: line, width: lw } : { color: fill, width: 0 },
  });
}

function disc(sl, pptx, g, cx, cy, r, opts = {}) {
  const { fill = PINK, line = PINK, lw = 0 } = opts;
  sl.addShape(pptx.ShapeType.ellipse, {
    x: g.X(cx) - g.L(r), y: g.Y(cy) - g.L(r), w: g.L(r) * 2, h: g.L(r) * 2,
    fill: { color: fill }, line: { color: line, width: lw },
  });
}

function txt(sl, g, x, cy, body, size, opts = {}) {
  const { color = INK, bold = false, align = 'right', width = 180 } = opts;
  const w = g.L(width);
  const h = g.S(size * 2) / 72;
  const left = align === 'right' ? g.X(x) - w : align === 'center' ? g.X(x) - w / 2 : g.X(x);
  sl.addText(String(bidi(body) || ''), {
    x: left, y: g.Y(cy) - h / 2, w, h,
    fontSize: g.S(size), bold, color, align, rtlMode: true, fontFace: FONT, valign: 'middle',
  });
}

// ---------- أعمدة ----------
function bars(pptx, sl, fig, g) {
  const items = fig.items || [];
  const top = 52;
  const bottom = FIG_H - 22;
  const rowH = (bottom - top) / Math.max(items.length, 1);
  const barMax = FIG_W - 32;
  items.forEach((it, i) => {
    const cy = top + rowH * (i + 0.5);
    const w = Math.max(5, barMax * Math.max(0, Math.min(1, it.ratio ?? 0)));
    const label = it.label.length > 30 ? it.label.slice(0, 29).trimEnd() + '…' : it.label;
    // سطر فوق: الاسم على اليمين والرقم على الشمال، وسطر تحت: العمود بعرض الرسمة
    txt(sl, g, FIG_W - 16, cy - 8, label, 12, { bold: true, width: 250 });
    txt(sl, g, 16, cy - 8, it.display, 13, { bold: true, color: PINK, align: 'left', width: 90 });
    box(sl, pptx, g.X(16), g.Y(cy - 1), g.L(barMax), g.L(9), { fill: WHITE, radius: 0.02, lw: 0.75 });
    sl.addShape(pptx.ShapeType.roundRect, {
      x: g.X(16 + barMax - w), y: g.Y(cy - 1), w: g.L(w), h: g.L(9),
      rectRadius: 0.02, fill: { color: PINK }, line: { color: PINK, width: 0 },
    });
  });
}

// ---------- رقم كبير ----------
function stat(pptx, sl, fig, g) {
  const items = (fig.items || []).slice(0, 3);
  const cy = items.length ? 112 : 150;
  const r = items.length ? 66 : 82;
  disc(sl, pptx, g, FIG_W / 2, cy, r, { fill: SOFT, line: SOFT });
  disc(sl, pptx, g, FIG_W / 2, cy, r - 15, { fill: WHITE, line: LINE, lw: 1.2 });
  txt(sl, g, FIG_W / 2, cy + (items.length ? 4 : 6), fig.value, items.length ? 34 : 42, { bold: true, color: PINK, align: 'center', width: 160 });
  txt(sl, g, FIG_W / 2, cy + r + 22, fig.label || '', 14, { bold: true, align: 'center', width: 300 });
  items.forEach((it, i) => {
    disc(sl, pptx, g, FIG_W - 30, 236 + i * 28, 3, { fill: PINK });
    txt(sl, g, FIG_W - 40, 236 + i * 28, it, 11.5, { color: MUTED, width: 240 });
  });
}

// ---------- خطوات ----------
function steps(pptx, sl, fig, g) {
  const items = fig.items || [];
  const top = 52;
  const bottom = FIG_H - 20;
  const rowH = (bottom - top) / Math.max(items.length, 1);
  const r = Math.min(15, rowH * 0.3);
  items.forEach((it, i) => {
    const cy = top + rowH * (i + 0.5);
    if (i < items.length - 1) {
      sl.addShape(pptx.ShapeType.line, {
        x: g.X(FIG_W - 34), y: g.Y(cy + r), w: 0, h: g.L(rowH - 2 * r),
        line: { color: LINE, width: 1.4, endArrowType: 'triangle' },
      });
    }
    const bh = Math.min(32, rowH * 0.72);
    box(sl, pptx, g.X(20), g.Y(cy - bh / 2), g.L(FIG_W - 66 - 20), g.L(bh), { fill: WHITE, radius: 0.08 });
    txt(sl, g, FIG_W - 66, cy, it.label, 12, { bold: true, width: 210 });
    disc(sl, pptx, g, FIG_W - 34, cy, r, { fill: PINK });
    txt(sl, g, FIG_W - 34, cy, String(it.n), 12, { bold: true, color: WHITE, align: 'center', width: 40 });
  });
}

// ---------- دورة ----------
function cycle(pptx, sl, fig, g) {
  const items = fig.items || [];
  const cx = FIG_W / 2;
  const cy = FIG_H / 2 + 8;
  const rx = 106;
  const ry = 100;
  const pos = items.map((_, i) => {
    const a = (-90 + (360 / items.length) * i) * (Math.PI / 180);
    return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a), a };
  });
  // أسهم على شكل قوس حوالين الدايرة (مش خطوط مستقيمة بتعدي في النص)
  pos.forEach((p, i) => {
    const n = pos[(i + 1) % pos.length];
    const a1 = p.a + 0.34;
    let a2 = n.a - 0.34;
    while (a2 <= a1) a2 += Math.PI * 2;
    const ar = 88;
    const steps = 7;
    for (let k = 0; k < steps; k += 1) {
      const t1 = a1 + ((a2 - a1) * k) / steps;
      const t2 = a1 + ((a2 - a1) * (k + 1)) / steps;
      const x1 = cx + ar * Math.cos(t1);
      const y1 = cy + ar * 0.88 * Math.sin(t1);
      const x2 = cx + ar * Math.cos(t2);
      const y2 = cy + ar * 0.88 * Math.sin(t2);
      sl.addShape(pptx.ShapeType.line, {
        x: g.X(x1), y: g.Y(y1), w: g.X(x2) - g.X(x1), h: g.Y(y2) - g.Y(y1),
        line: { color: LINE, width: 1.4, ...(k === steps - 1 ? { endArrowType: 'triangle' } : {}) },
      });
    }
  });
  disc(sl, pptx, g, cx, cy, 54, { fill: PINK });
  txt(sl, g, cx, cy, fig.center || '', 12, { bold: true, color: WHITE, align: 'center', width: 100 });
  items.forEach((it, i) => {
    const p = pos[i];
    box(sl, pptx, g.X(p.x - 50), g.Y(p.y - 15), g.L(100), g.L(30), { fill: WHITE, radius: 0.08 });
    txt(sl, g, p.x, p.y, it, 10.5, { bold: true, align: 'center', width: 94 });
  });
}

// ---------- مقارنة ----------
function compare(pptx, sl, fig, g) {
  const sides = fig.sides || [];
  const colW = 160;
  sides.slice(0, 2).forEach((side, i) => {
    const x = i === 0 ? FIG_W - 16 - colW : 16;
    const top = 52;
    box(sl, pptx, g.X(x), g.Y(top), g.L(colW), g.L(FIG_H - 24 - top), { fill: WHITE, radius: 0.1 });
    sl.addShape(pptx.ShapeType.roundRect, {
      x: g.X(x), y: g.Y(top), w: g.L(colW), h: g.L(36),
      rectRadius: 0.08, fill: { color: i === 0 ? PINK : SOFT }, line: { color: i === 0 ? PINK : SOFT, width: 0 },
    });
    txt(sl, g, x + colW - 12, top + 18, side.name || '', 12, { bold: true, color: i === 0 ? WHITE : PINK, width: 130 });
    (side.items || []).slice(0, 4).forEach((it, j) => {
      disc(sl, pptx, g, x + colW - 16, top + 52 + j * 46, 3, { fill: PINK });
      txt(sl, g, x + colW - 26, top + 60 + j * 46, it, 11, { width: 126 });
    });
  });
}

// ---------- خريطة مفاهيم ----------
const NODE_W = 134;
const NODE_H = 42;

function concept(pptx, sl, fig, g) {
  const items = fig.items || [];
  const cx = FIG_W / 2;
  const cy = FIG_H / 2 + 10;
  const rx = 104;
  const ry = 96;
  const pos = items.map((_, i) => {
    const a = (-90 + (360 / Math.max(items.length, 1)) * i) * (Math.PI / 180);
    return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) };
  });
  pos.forEach((p) => {
    sl.addShape(pptx.ShapeType.line, {
      x: g.X(cx), y: g.Y(cy), w: g.X(p.x) - g.X(cx), h: g.Y(p.y) - g.Y(cy),
      line: { color: LINE, width: 1.2 },
    });
  });
  sl.addShape(pptx.ShapeType.ellipse, {
    x: g.X(cx - 76), y: g.Y(cy - 40), w: g.L(152), h: g.L(80),
    fill: { color: PINK }, line: { color: PINK, width: 0 },
  });
  txt(sl, g, cx, cy, fig.center || '', 12, { bold: true, color: WHITE, align: 'center', width: 140 });
  items.forEach((it, i) => {
    const p = pos[i];
    box(sl, pptx, g.X(p.x - NODE_W / 2), g.Y(p.y - NODE_H / 2), g.L(NODE_W), g.L(NODE_H), { fill: WHITE, radius: 0.08 });
    txt(sl, g, p.x, p.y, it, 10, { bold: true, align: 'center', width: NODE_W - 8 });
  });
}

// ---------- خريطة مصر ----------
const MAP_BOX = { x: 12, y: 62, w: 190, h: 190 };
const MAP_S = MAP_BOX.w / 100;
const MAP_OX = MAP_BOX.x;
const MAP_OY = MAP_BOX.y;
const MAP_LABEL_W = 136;

export function mapPinPoints(fig) {
  return (fig.pins || []).slice(0, 4).map((p) => {
    const at = p.at || [50, 50];
    return { name: p.name, x: MAP_OX + at[0] * MAP_S, y: MAP_OY + at[1] * MAP_S };
  });
}

function map(pptx, sl, fig, g, dataUri) {
  const pins = mapPinPoints(fig);
  if (dataUri) {
    sl.addImage({
      data: dataUri,
      x: g.X(MAP_BOX.x), y: g.Y(MAP_BOX.y), w: g.L(MAP_BOX.w), h: g.L(MAP_BOX.w),
    });
  } else {
    // بديل تخطيطي لو الصورة مش متاحة: محور رأسي فيه المحافظات
    box(sl, pptx, g.X(MAP_BOX.x), g.Y(MAP_BOX.y), g.L(MAP_BOX.w), g.L(MAP_BOX.h), { fill: WHITE, radius: 0.1 });
    pins.forEach((p, i) => {
      const y = MAP_BOX.y + 34 + i * 46;
      disc(sl, pptx, g, 50, y, 5, { fill: PINK, line: WHITE, lw: 1 });
      txt(sl, g, 190, y, p.name, 11, { bold: true, width: 150 });
    });
  }
  // الأسماء بتتكتب كنص عربي عادي جوه الشرائحة (مش جوه الصورة)
  const labelX = FIG_W - 12 - MAP_LABEL_W;
  pins.forEach((p, i) => {
    const ly = 86 + i * 36;
    if (dataUri) {
      sl.addShape(pptx.ShapeType.line, {
        x: g.X(labelX), y: g.Y(ly - 6), w: g.X(p.x + 5) - g.X(labelX), h: g.Y(p.y - 3) - g.Y(ly - 6),
        line: { color: LINE, width: 1 },
      });
    }
    box(sl, pptx, g.X(labelX), g.Y(ly - 13), g.L(MAP_LABEL_W), g.L(26), { fill: WHITE, radius: 0.08 });
    txt(sl, g, labelX + MAP_LABEL_W - 8, ly, p.name, 11.5, { bold: true, width: MAP_LABEL_W - 14 });
  });
}

// ---------- زخرفة ----------
function motif(pptx, sl, fig, g) {
  const v = Number(fig.variant) || 0;
  const soft = (cx, cy, r, alpha) => {
    sl.addShape(pptx.ShapeType.ellipse, {
      x: g.X(cx) - g.L(r), y: g.Y(cy) - g.L(r), w: g.L(r) * 2, h: g.L(r) * 2,
      fill: { color: WHITE, transparency: Math.round((1 - alpha) * 100) },
      line: { color: WHITE, width: 0 },
    });
  };
  if (v === 0) { soft(180, 160, 120, 0.1); soft(180, 160, 78, 0.13); soft(180, 160, 34, 0.18); }
  else if (v === 1) { soft(120, 180, 92, 0.11); soft(152, 222, 48, 0.15); }
  else {
    for (let r = 0; r < 3; r += 1) for (let c = 0; c < 4; c += 1) soft(96 + c * 30, 108 + r * 30, 5, 0.18);
    soft(180, 160, 96, 0.12);
  }
}

const RENDER = { bars, stat, steps, cycle, compare, concept, map, motif };

// بيرسم الرسمة جوه الشريحة. boxIn بالمقاسات بالبوصة.
export function drawFigure(pptx, sl, figure, boxIn, opts = {}) {
  if (!figure || !RENDER[figure.kind]) return false;
  const g = scaler(boxIn);
  if (figure.kind !== 'motif') {
    box(sl, pptx, g.X(1), g.Y(1), g.L(FIG_W - 2), g.L(FIG_H - 2), { fill: CARD, radius: 0.12, lw: 1 });
    if (figure.title) {
      txt(sl, g, FIG_W - 16, 22, figure.title, 13, { bold: true, color: PINK, width: 200 });
      sl.addShape(pptx.ShapeType.line, {
        x: g.X(16), y: g.Y(38), w: g.L(FIG_W - 32), h: 0,
        line: { color: LINE, width: 1 },
      });
    }
  }
  RENDER[figure.kind](pptx, sl, figure, g, opts.mapDataUri);
  return true;
}
