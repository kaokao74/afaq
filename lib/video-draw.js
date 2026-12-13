// ===========================================================
// رسم سلايدات الفيديو على canvas — رسومات متجهية، من غير أي صور خارجية
// كل حاجة بتترسم بالكود: أيقونات، أرقام، أسهم، صناديق تنبيه
// ===========================================================

const W = 1280;
const H = 720;
const PINK = '#B93263';
const PINK_SOFT = '#FBE4EC';
const INK = '#191316';
const INK2 = '#3B2C33';
const MUTED = '#7A6870';
const LINE = '#EFE6EA';
const FONT = 'Cairo, "Segoe UI", Arial, sans-serif';

// ---------- أيقونات بسيطة (كلها مسارات) ----------
const ICONS = {
  book(ctx, cx, cy, r, color) {
    ctx.strokeStyle = color; ctx.lineWidth = r * 0.12; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const w = r * 1.5, h = r * 1.15;
    ctx.beginPath();
    ctx.moveTo(cx, cy - h / 2 + r * 0.12);
    ctx.lineTo(cx - w / 2, cy - h / 2);
    ctx.lineTo(cx - w / 2, cy + h / 2);
    ctx.lineTo(cx, cy + h / 2 - r * 0.12);
    ctx.lineTo(cx + w / 2, cy + h / 2);
    ctx.lineTo(cx + w / 2, cy - h / 2);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, cy - h / 2 + r * 0.12); ctx.lineTo(cx, cy + h / 2 - r * 0.12); ctx.stroke();
  },
  target(ctx, cx, cy, r, color) {
    ctx.strokeStyle = color; ctx.lineWidth = r * 0.12;
    [1, 0.62, 0.26].forEach((k) => { ctx.beginPath(); ctx.arc(cx, cy, r * 0.75 * k, 0, Math.PI * 2); ctx.stroke(); });
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(cx, cy, r * 0.1, 0, Math.PI * 2); ctx.fill();
  },
  bulb(ctx, cx, cy, r, color) {
    ctx.strokeStyle = color; ctx.lineWidth = r * 0.12; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, cy - r * 0.12, r * 0.55, Math.PI * 0.85, Math.PI * 0.15, false); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.2, cy + r * 0.42); ctx.lineTo(cx + r * 0.2, cy + r * 0.42);
    ctx.moveTo(cx - r * 0.13, cy + r * 0.66); ctx.lineTo(cx + r * 0.13, cy + r * 0.66);
    ctx.stroke();
  },
  steps(ctx, cx, cy, r, color) {
    ctx.fillStyle = color;
    const bw = r * 0.42;
    [[-1, 0.35], [0, 0], [1, -0.35]].forEach(([i, dy]) => {
      const x = cx + i * (bw + r * 0.12) - bw / 2;
      const y = cy + dy * r;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(x, y - r * 0.3, bw, r * 0.6, r * 0.08) : ctx.rect(x, y - r * 0.3, bw, r * 0.6);
      ctx.fill();
    });
  },
  activity(ctx, cx, cy, r, color) {
    ctx.fillStyle = color;
    for (let i = 0; i < 5; i += 1) {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
      const a2 = a + Math.PI / 5;
      const R = r * 0.8, r2 = r * 0.34;
      const x1 = cx + Math.cos(a) * R, y1 = cy + Math.sin(a) * R;
      const x2 = cx + Math.cos(a2) * r2, y2 = cy + Math.sin(a2) * r2;
      if (i === 0) { ctx.beginPath(); ctx.moveTo(x1, y1); } else { ctx.lineTo(x1, y1); }
      ctx.lineTo(x2, y2);
    }
    ctx.closePath(); ctx.fill();
  },
  check(ctx, cx, cy, r, color) {
    ctx.strokeStyle = color; ctx.lineWidth = r * 0.16; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.5, cy + r * 0.02);
    ctx.lineTo(cx - r * 0.12, cy + r * 0.4);
    ctx.lineTo(cx + r * 0.52, cy - r * 0.38);
    ctx.stroke();
  },
  pencil(ctx, cx, cy, r, color) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-Math.PI / 4);
    ctx.fillStyle = color;
    ctx.fillRect(-r * 0.16, -r * 0.62, r * 0.32, r * 1.05);
    ctx.beginPath();
    ctx.moveTo(-r * 0.16, r * 0.43); ctx.lineTo(r * 0.16, r * 0.43); ctx.lineTo(0, r * 0.72);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  },
  drop(ctx, cx, cy, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.72);
    ctx.bezierCurveTo(cx + r * 0.62, cy - r * 0.1, cx + r * 0.42, cy + r * 0.62, cx, cy + r * 0.62);
    ctx.bezierCurveTo(cx - r * 0.42, cy + r * 0.62, cx - r * 0.62, cy - r * 0.1, cx, cy - r * 0.72);
    ctx.fill();
  },
  scale(ctx, cx, cy, r, color) {
    ctx.strokeStyle = color; ctx.lineWidth = r * 0.11; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.62); ctx.lineTo(cx, cy + r * 0.55); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - r * 0.72, cy - r * 0.4); ctx.lineTo(cx + r * 0.72, cy - r * 0.4); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx - r * 0.62, cy - r * 0.05, r * 0.3, 0, Math.PI, false); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + r * 0.62, cy - r * 0.05, r * 0.3, 0, Math.PI, false); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - r * 0.62, cy - r * 0.4); ctx.lineTo(cx - r * 0.32, cy - r * 0.05); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + r * 0.62, cy - r * 0.4); ctx.lineTo(cx + r * 0.32, cy - r * 0.05); ctx.stroke();
  },
};

const SLIDE_ICON = { cover: 'book', objectives: 'target', step: 'steps', activity: 'activity', summary: 'check' };

export function iconForSlide(slide, i) {
  if (slide.kind === 'cover') return 'book';
  if (slide.icon && ICONS[slide.icon]) return slide.icon;
  const t = String(slide.title || '');
  if (/هدف|أهداف/.test(t)) return 'target';
  if (/نشاط|لعبة/.test(t)) return 'activity';
  if (/ملخص|تقييم|واجب/.test(t)) return 'check';
  if (/مثال|تمرين|حل/.test(t)) return 'pencil';
  if (/ماء|سائل|مطر/.test(t)) return 'drop';
  if (/مقارنة|توازن|عدل/.test(t)) return 'scale';
  return SLIDE_ICON[slide.kind] || 'steps';
}

// ---------- أدوات نص ----------
export function wrapText(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function setFont(ctx, weight, size) {
  ctx.font = `${weight} ${size}px ${FONT}`;
}

function dotGrid(ctx) {
  ctx.fillStyle = '#FBF7F9';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#F1E6EC';
  for (let x = 24; x < W; x += 48) {
    for (let y = 24; y < H; y += 48) {
      ctx.beginPath();
      ctx.arc(x, y, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// ---------- الغلاف ----------
function drawCover(ctx, slide) {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#8E2350');
  g.addColorStop(0.5, '#B93263');
  g.addColorStop(1, '#DA4877');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // دواير زخرفية
  ctx.strokeStyle = 'rgba(255,255,255,.14)';
  ctx.lineWidth = 2;
  [180, 300, 430].forEach((r, i) => {
    ctx.beginPath();
    ctx.arc(210, 520, r, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.fillStyle = 'rgba(255,255,255,.10)';
  ctx.beginPath();
  ctx.arc(210, 520, 120, 0, Math.PI * 2);
  ctx.fill();

  // أيقونة كبيرة
  ctx.save();
  ctx.globalAlpha = 0.95;
  ICONS.book(ctx, 210, 500, 120, '#FFFFFF');
  ctx.restore();

  // شعار
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  setFont(ctx, 700, 30);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('أُفُق', W - 90, 90);

  // العنوان
  ctx.fillStyle = '#FFFFFF';
  setFont(ctx, 700, 60);
  const lines = wrapText(ctx, slide.title, W - 560).slice(0, 3);
  lines.forEach((l, i) => ctx.fillText(l, W - 90, 300 + i * 76));

  if (slide.subtitle) {
    ctx.fillStyle = 'rgba(255,255,255,.82)';
    setFont(ctx, 400, 30);
    ctx.fillText(slide.subtitle, W - 90, 300 + lines.length * 76 + 20);
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,.6)';
  setFont(ctx, 400, 22);
  ctx.fillText('فيديو تعليمي — أُفُق', 90, H - 60);
}

// ---------- سلايد محتوى ----------
export function drawSlide(ctx, slide, index, total) {
  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';

  if (slide.kind === 'cover') {
    drawCover(ctx, slide);
    ctx.restore();
    return;
  }

  dotGrid(ctx);

  // شريط علوي
  ctx.fillStyle = PINK;
  ctx.fillRect(0, 0, W, 12);

  // أيقونة صغيرة جنب العنوان على الشمال — عشان المحتوى يبقى عمود واحد
  const iconCX = 150;
  const iconCY = 128;
  const iconR = 64;
  ctx.fillStyle = PINK_SOFT;
  ctx.beginPath();
  ctx.arc(iconCX, iconCY, iconR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#F3D3E0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(iconCX, iconCY, iconR, 0, Math.PI * 2);
  ctx.stroke();
  ICONS[iconForSlide(slide, index)]?.(ctx, iconCX, iconCY, 58, PINK);

  // عنوان
  const titleRight = W - 90;
  const textWidth = W - 90 - 130;
  ctx.fillStyle = PINK;
  setFont(ctx, 700, 50);
  const titleLines = wrapText(ctx, slide.title, textWidth).slice(0, 2);
  titleLines.forEach((l, i) => ctx.fillText(l, titleRight, 110 + i * 60));

  // شيب المدة
  let cursorY = 110 + titleLines.length * 60 + 4;
  if (slide.note) {
    setFont(ctx, 600, 22);
    const label = slide.note;
    const w = ctx.measureText(label).width + 36;
    ctx.fillStyle = '#FFF4F8';
    ctx.strokeStyle = '#F2CFDD';
    ctx.lineWidth = 1.5;
    const x = titleRight - w;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, cursorY - 26, w, 38, 19); else ctx.rect(x, cursorY - 26, w, 38);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = PINK;
    ctx.fillText(label, titleRight - 18, cursorY);
    cursorY += 28;
  }

  // النقط: رقم + نص، والمسافة بين الرقم وأول حرف مضمونة
  const areaTop = Math.max(cursorY + 44, 240);
  const lineGap = 24;
  const maxY = H - 104;
  const badgeR = 21;
  const textGap = 26; // مسافة صريحة بين دايرة الرقم وأول حرف
  const textRight = titleRight - badgeR * 2 - textGap;
  const wrapWidth = textRight - 100;

  setFont(ctx, 400, 33);
  const measured = slide.points.slice(0, 5).map((p) => wrapText(ctx, p, wrapWidth).length * 46);
  const totalH = measured.reduce((a, b) => a + b + lineGap, 0) - lineGap;
  let y = areaTop + Math.max(0, Math.min((maxY - areaTop - totalH) / 2, 96));

  slide.points.slice(0, 5).forEach((p, i) => {
    if (y > maxY) return;
    setFont(ctx, 400, 33);
    const lines = wrapText(ctx, p, wrapWidth);
    const blockH = lines.length * 46;
    const badgeCX = titleRight - badgeR;

    // خط واصل بين الأرقام
    if (i < Math.min(slide.points.length, 5) - 1) {
      ctx.strokeStyle = LINE;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(badgeCX, y + badgeR + 2);
      ctx.lineTo(badgeCX, y + blockH + lineGap - 6);
      ctx.stroke();
    }

    // دايرة الرقم
    ctx.fillStyle = i === 0 ? PINK : '#FFFFFF';
    ctx.strokeStyle = i === 0 ? PINK : '#E6D5DD';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(badgeCX, y + 4, badgeR, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = i === 0 ? '#FFFFFF' : INK2;
    setFont(ctx, 700, 20);
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), badgeCX, y + 12);
    ctx.textAlign = 'right';

    // النص
    ctx.fillStyle = INK2;
    setFont(ctx, 400, 33);
    lines.forEach((l, k) => ctx.fillText(l, textRight, y + 14 + k * 46));

    y += blockH + lineGap;
  });

  // سطر سفلي
  ctx.fillStyle = '#FBF4F7';
  ctx.fillRect(0, H - 64, W, 64);
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, H - 64); ctx.lineTo(W, H - 64); ctx.stroke();

  ctx.fillStyle = MUTED;
  setFont(ctx, 400, 22);
  ctx.textAlign = 'right';
  ctx.fillText('أُفُق — مساعد المعلم', W - 90, H - 24);

  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.fillStyle = PINK;
  setFont(ctx, 700, 22);
  ctx.fillText(`${index} / ${total}`, 90, H - 24);
  ctx.direction = 'rtl';

  ctx.restore();
}

export const SLIDE_SIZE = { width: W, height: H };
