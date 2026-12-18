import { EGYPT_PATH, NILE_PATH, NILE_BRANCHES } from './egypt-shape.js';
import { bidi } from '../bidi.js';

// ===========================================================
// رسم الرسمة كـSVG — نفس الشكل في المتصفح وفي ملف الـPDF (طباعة)
// الملف ده نص بس: بياخد الرسمة من lib/figures/model.js ويرجّع SVG.
// كل النصوص بتتهرّب قبل ما تتحط في الـSVG، فمفيش أي HTML غريب بيدخل.
// ===========================================================

const PINK = '#B93263';
const SOFT = '#FCE3EC';
const LINE = '#F3C7D8';
const CARD = '#FDF6F9';
const INK = '#1F1720';
const MUTED = '#6E5B64';
const WHITE = '#FFFFFF';
const BLUE = '#2E6F8E';

const W = 360;
const H = 320;

export const FIGURE_VIEWBOX = { w: W, h: H };

export const escapeXml = (v) => String(v ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
};

// نص عربي: بيتكتب في اتجاهه الصح ومتوسّط أو لآخر السطر
// في النص العربي (rtl) معنى text-anchor مقلوب: start = الحافة اليمين،
// end = الحافة الشمال. فبنحوّل اللي بنقصده (يمين/شمال/وسط) للقيمة الصح.
const ANCHOR = { end: 'start', start: 'end', middle: 'middle', right: 'start', left: 'end' };

function text(x, y, body, opts = {}) {
  const { size = 12, fill = INK, weight = 400, anchor = 'end', opacity = 1 } = opts;
  return `<text x="${num(x)}" y="${num(y)}" font-size="${num(size)}" font-weight="${weight}" fill="${fill}"`
    + ` fill-opacity="${num(opacity)}" text-anchor="${ANCHOR[anchor] || 'start'}" direction="rtl"`
    + ` font-family="Segoe UI, Cairo, system-ui, sans-serif">${escapeXml(bidi(body))}</text>`;
}

const rect = (x, y, w, h, opts = {}) => {
  const { rx = 0, fill = CARD, stroke = LINE, sw = 1.2 } = opts;
  return `<rect x="${num(x)}" y="${num(y)}" width="${num(Math.max(0, w))}" height="${num(Math.max(0, h))}" rx="${num(rx)}"`
    + ` fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${num(sw)}"` : ''}/>`;
};

const line = (x1, y1, x2, y2, opts = {}) => {
  const { stroke = LINE, sw = 1.2, dash = '', arrow = false, opacity = 1 } = opts;
  return `<line x1="${num(x1)}" y1="${num(y1)}" x2="${num(x2)}" y2="${num(y2)}" stroke="${stroke}" stroke-width="${num(sw)}"`
    + ` stroke-opacity="${num(opacity)}"${dash ? ` stroke-dasharray="${dash}"` : ''}${arrow ? ' marker-end="url(#afaq-fig-arrow)"' : ''}/>`;
};

const circle = (cx, cy, r, opts = {}) => {
  const { fill = PINK, stroke = '', sw = 1.2, opacity = 1 } = opts;
  return `<circle cx="${num(cx)}" cy="${num(cy)}" r="${num(r)}" fill="${fill}" fill-opacity="${num(opacity)}"`
    + `${stroke ? ` stroke="${stroke}" stroke-width="${num(sw)}"` : ''}/>`;
};

const wrap = (body, perLine = 16, maxLines = 2) => {
  const words = String(body || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) { cur = w; continue; }
    if ((cur + ' ' + w).length <= perLine) cur += ' ' + w;
    else { lines.push(cur); cur = w; if (lines.length === maxLines) break; }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (!lines.length) return [''];
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    lines[maxLines - 1] = lines[maxLines - 1].slice(0, Math.max(4, perLine - 1)).trimEnd() + '…';
  }
  return lines;
};

const header = (title) => (title
  ? text(W - 16, 28, title, { size: 13, fill: PINK, weight: 700 }) + line(16, 38, W - 16, 38, { stroke: LINE, sw: 1 })
  : '');

const panel = () => rect(1, 1, W - 2, H - 2, { rx: 18, fill: CARD, stroke: LINE, sw: 1.5 });

// ---------- أعمدة ----------
function bars(fig) {
  const items = fig.items || [];
  const top = 52;
  const bottom = H - 22;
  const rowH = (bottom - top) / Math.max(items.length, 1);
  const barMax = W - 32;
  const out = [];
  items.forEach((it, i) => {
    const cy = top + rowH * (i + 0.5);
    const w = Math.max(5, barMax * Math.max(0, Math.min(1, it.ratio ?? 0)));
    const label = it.label.length > 30 ? it.label.slice(0, 29).trimEnd() + '…' : it.label;
    // سطر فوق: الاسم على اليمين والرقم على الشمال، وسطر تحت: العمود بعرض الرسمة
    out.push(text(W - 16, cy - 4, label, { size: 12, fill: INK, weight: 600 }));
    out.push(text(16, cy - 4, it.display, { size: 13, fill: PINK, weight: 800, anchor: 'start' }));
    out.push(rect(16, cy + 3, barMax, 9, { rx: 4.5, fill: WHITE, stroke: LINE, sw: 1 }));
    out.push(rect(16 + barMax - w, cy + 3, w, 9, { rx: 4.5, fill: PINK, stroke: '' }));
  });
  return out.join('');
}

// ---------- رقم واحد كبير ----------
function stat(fig) {
  const out = [];
  const items = (fig.items || []).slice(0, 3);
  const cy = items.length ? 112 : 150;
  const r = items.length ? 66 : 82;
  // خاتم بلون الثيم حوالين الرقم، وبعده الرقم والشرح
  out.push(circle(W / 2, cy, r, { fill: SOFT, stroke: '' }));
  out.push(circle(W / 2, cy, r - 15, { fill: WHITE, stroke: LINE, sw: 1.4 }));
  out.push(text(W / 2, cy + (items.length ? 14 : 18), fig.value, { size: items.length ? 40 : 52, fill: PINK, weight: 800, anchor: 'middle' }));
  out.push(text(W / 2, cy + r + 30, fig.label || '', { size: 14, fill: INK, weight: 700, anchor: 'middle' }));
  items.forEach((it, i) => {
    out.push(circle(W - 30, 236 + i * 28, 3, { fill: PINK }));
    out.push(text(W - 40, 240 + i * 28, it, { size: 11.5, fill: MUTED }));
  });
  return out.join('');
}

// ---------- خطوات ----------
function steps(fig) {
  const items = fig.items || [];
  const top = 52;
  const bottom = H - 20;
  const rowH = (bottom - top) / Math.max(items.length, 1);
  const r = Math.min(15, rowH * 0.3);
  const out = [];
  items.forEach((it, i) => {
    const cy = top + rowH * (i + 0.5);
    if (i < items.length - 1) out.push(line(W - 34, cy + r, W - 34, cy + rowH - r, { stroke: LINE, sw: 1.6, arrow: true }));
    out.push(rect(20, cy - Math.min(16, rowH * 0.36), W - 34 - 20 - 12, Math.min(32, rowH * 0.72), { rx: 9, fill: WHITE, stroke: LINE, sw: 1.2 }));
    out.push(text(W - 34 - 20 - 22, cy + 4.5, it.label, { size: 12, fill: INK, weight: 600 }));
    out.push(circle(W - 34, cy, r, { fill: PINK }));
    out.push(text(W - 34, cy + 4.5, String(it.n), { size: 13, fill: WHITE, weight: 800, anchor: 'middle' }));
  });
  return out.join('');
}

// ---------- دورة ----------
function cycle(fig) {
  const items = fig.items || [];
  const cx = W / 2;
  const cy = H / 2 + 8;
  const rx = 106;
  const ry = 100;
  const out = [];
  const pos = items.map((_, i) => {
    const a = (-90 + (360 / items.length) * i) * (Math.PI / 180);
    return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a), a };
  });
  // أسهم على المحيط بين العُقد
  pos.forEach((p, i) => {
    const n = pos[(i + 1) % pos.length];
    const a1 = p.a + 0.32;
    const a2 = n.a - 0.32 + (i === pos.length - 1 ? Math.PI * 2 : 0);
    const ar = 88;
    const x1 = cx + ar * Math.cos(a1);
    const y1 = cy + ar * 0.88 * Math.sin(a1);
    const x2 = cx + ar * Math.cos(a2);
    const y2 = cy + ar * 0.88 * Math.sin(a2);
    const large = Math.abs(a2 - a1) > Math.PI ? 1 : 0;
    out.push(`<path d="M${num(x1)},${num(y1)} A${ar},${num(ar * 0.88)} 0 ${large} 1 ${num(x2)},${num(y2)}" fill="none" stroke="${LINE}" stroke-width="1.6" marker-end="url(#afaq-fig-arrow)"/>`);
  });
  out.push(circle(cx, cy, 54, { fill: PINK }));
  wrap(fig.center || '', 13, 3).forEach((ln, i, arr) => {
    out.push(text(cx, cy + 5 + (i - (arr.length - 1) / 2) * 14, ln, { size: 12, fill: WHITE, weight: 700, anchor: 'middle' }));
  });
  items.forEach((it, i) => {
    const p = pos[i];
    out.push(rect(p.x - 50, p.y - 15, 100, 30, { rx: 9, fill: WHITE, stroke: LINE, sw: 1.2 }));
    out.push(text(p.x, p.y + 4.5, it, { size: 10.5, fill: INK, weight: 600, anchor: 'middle' }));
  });
  return out.join('');
}

// ---------- مقارنة ----------
function compare(fig) {
  const sides = fig.sides || [];
  const out = [];
  const colW = 160;
  sides.slice(0, 2).forEach((side, i) => {
    const x = i === 0 ? W - 16 - colW : 16;
    const top = 52;
    out.push(rect(x, top, colW, H - 24 - top, { rx: 14, fill: WHITE, stroke: LINE, sw: 1.2 }));
    out.push(rect(x, top, colW, 36, { rx: 14, fill: i === 0 ? PINK : SOFT, stroke: '' }));
    out.push(text(x + colW - 12, top + 24, side.name || '', { size: 12.5, fill: i === 0 ? WHITE : PINK, weight: 800 }));
    (side.items || []).slice(0, 4).forEach((it, j) => {
      out.push(circle(x + colW - 16, top + 60 + j * 46, 3, { fill: PINK }));
      wrap(it, 18, 2).forEach((ln, k) => {
        out.push(text(x + colW - 26, top + 64 + j * 46 + k * 15, ln, { size: 11.5, fill: INK }));
      });
    });
  });
  return out.join('');
}

// ---------- خريطة مفاهيم ----------
const NODE_W = 134;
const NODE_H = 42;

function concept(fig) {
  const items = fig.items || [];
  const cx = W / 2;
  const cy = H / 2 + 10;
  const rx = 104;
  const ry = 96;
  const out = [];
  const pos = items.map((_, i) => {
    const a = (-90 + (360 / Math.max(items.length, 1)) * i) * (Math.PI / 180);
    return { x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) };
  });
  pos.forEach((p) => out.push(line(cx, cy, p.x, p.y, { stroke: LINE, sw: 1.4 })));
  out.push(`<ellipse cx="${num(cx)}" cy="${num(cy)}" rx="76" ry="40" fill="${PINK}"/>`);
  wrap(fig.center || '', 14, 2).forEach((ln, i, arr) => {
    out.push(text(cx, cy + 5 + (i - (arr.length - 1) / 2) * 15, ln, { size: 12.5, fill: WHITE, weight: 800, anchor: 'middle' }));
  });
  items.forEach((it, i) => {
    const p = pos[i];
    out.push(rect(p.x - NODE_W / 2, p.y - NODE_H / 2, NODE_W, NODE_H, { rx: 10, fill: WHITE, stroke: LINE, sw: 1.2 }));
    wrap(it, 21, 2).forEach((ln, k) => {
      out.push(text(p.x, p.y + 4.5 + k * 13, ln, { size: 10.5, fill: INK, weight: 600, anchor: 'middle' }));
    });
  });
  return out.join('');
}

// ---------- خريطة مصر ----------
const MAP_AREA = { x: 12, y: 62, w: 190, h: 190 };

function map(fig) {
  const s = MAP_AREA.w / 100;
  const ox = MAP_AREA.x;
  const oy = MAP_AREA.y;
  const px = (x) => ox + x * s;
  const py = (y) => oy + y * s;
  const out = [];
  out.push(`<g transform="translate(${num(ox)},${num(oy)}) scale(${num(s)})">`);
  out.push(`<path d="${EGYPT_PATH}" fill="${WHITE}" stroke="${PINK}" stroke-width="0.9" stroke-linejoin="round"/>`);
  out.push(`<path d="${NILE_PATH}" fill="none" stroke="${BLUE}" stroke-width="1.5" stroke-linecap="round" stroke-opacity="0.6"/>`);
  out.push(`<path d="${NILE_BRANCHES}" fill="none" stroke="${BLUE}" stroke-width="1.1" stroke-linecap="round" stroke-opacity="0.45"/>`);
  out.push('</g>');

  const pins = (fig.pins || []).slice(0, 4);
  const LABEL_W = 136;
  const labelX = W - 12 - LABEL_W;
  pins.forEach((p, i) => {
    const at = p.at || [50, 50];
    const x = px(at[0]);
    const y = py(at[1]);
    const ly = 86 + i * 36;
    out.push(line(labelX, ly - 6, x + 5, y - 3, { stroke: LINE, sw: 1 }));
    out.push(circle(x, y, 4.6, { fill: PINK, stroke: WHITE, sw: 1.6 }));
    out.push(rect(labelX, ly - 13, LABEL_W, 26, { rx: 8, fill: WHITE, stroke: LINE, sw: 1 }));
    out.push(text(labelX + LABEL_W - 9, ly + 5, p.name, { size: 11.5, fill: INK, weight: 700 }));
  });
  if (!pins.length) out.push(text(W - 24, H - 24, 'خريطة مصر', { size: 12, fill: MUTED }));
  return out.join('');
}

// ---------- زخرفة الغلاف والختام ----------
function motif(fig) {
  const v = Number(fig.variant) || 0;
  const out = [];
  if (v === 0) {
    out.push(circle(180, 160, 120, { fill: WHITE, opacity: 0.1 }));
    out.push(circle(180, 160, 78, { fill: WHITE, opacity: 0.13 }));
    out.push(circle(180, 160, 34, { fill: WHITE, opacity: 0.18 }));
  } else if (v === 1) {
    out.push(circle(120, 180, 92, { fill: WHITE, opacity: 0.1 }));
    out.push(circle(152, 222, 48, { fill: WHITE, opacity: 0.15 }));
  } else {
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 4; c += 1) out.push(circle(96 + c * 30, 108 + r * 30, 5, { fill: WHITE, opacity: 0.16 }));
    }
    out.push(circle(180, 160, 96, { fill: 'none', stroke: WHITE, sw: 2, opacity: 0.16 }));
  }
  return out.join('');
}

const RENDER = { bars, stat, steps, cycle, compare, concept, map, motif };

export function figureSvg(figure) {
  const kind = figure && RENDER[figure.kind] ? figure.kind : 'concept';
  const body = RENDER[kind](figure || {});
  const framed = kind !== 'motif';
  const label = figure?.title ? ` aria-label="${escapeXml(figure.title)}"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img"${label}>`
    + '<defs><marker id="afaq-fig-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">'
    + `<path d="M0,0 L10,5 L0,10 z" fill="${LINE}"/></marker></defs>`
    + (framed ? panel() : '')
    + (framed ? header(figure?.title) : '')
    + body
    + '</svg>';
}
