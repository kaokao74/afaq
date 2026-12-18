// ===========================================================
// مغامرة القفز — منطق اللعبة (دوال نقية)
//
// منصّات ومسافات، بوابات أسئلة على الطريق، وعملات. الفيزياء هنا
// عشان تتحسب وتتختبر من غير رسومات، والمكوّن بيستخدمها كل فريم.
// ===========================================================

import { levelsFor, pointsForLevel, normalizeRange } from './cards.js';

export const JUMP_DEFAULTS = { count: 6, levelMin: 5, levelMax: 30, lives: 3, gravity: 26, jumpV: 10.5, runV: 4.2 };

const clampInt = (v, lo, hi, fallback) => {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(lo, Math.min(hi, n));
};

export function jumpSettings(spec = {}) {
  const s = { ...JUMP_DEFAULTS, ...(spec.settings || {}) };
  return {
    count: clampInt(s.count, 3, 10, JUMP_DEFAULTS.count),
    lives: clampInt(s.lives, 1, 5, JUMP_DEFAULTS.lives),
    pointsMode: s.pointsMode === 'flat' ? 'flat' : 'level',
    flatPoints: clampInt(s.flatPoints, 1, 100, JUMP_DEFAULTS.flatPoints),
    range: normalizeRange(s.levelMin, s.levelMax),
  };
}

export function buildJumpQuestions(spec = {}) {
  const st = jumpSettings(spec);
  const raw = Array.isArray(spec.items) ? spec.items : [];
  const items = raw
    .map((r, i) => {
      if (!r) return null;
      const prompt = String(r.prompt || r.q || r.question || r.text || '').trim();
      const answer = String(r.answer ?? r.correct ?? '').trim();
      if (!prompt || !answer) return null;
      return { id: String(r.id || `j${i + 1}`), prompt, answer };
    })
    .filter(Boolean)
    .slice(0, st.count);
  const levels = levelsFor(Math.max(items.length, 2), { levelMin: st.range.min, levelMax: st.range.max });
  return items.map((it, i) => {
    const level = levels[i] ?? st.range.max;
    return { ...it, level, points: pointsForLevel(level, st) };
  });
}

// مسار ثابت: منصّات بعرض وارتفاع، بوابات في نص المسار، عملات فوق المنصّات
export function buildTrack(questionCount = 6) {
  const platforms = [{ x: 0, y: -0.4, w: 9, h: 0.8 }];
  const gates = [];
  const coins = [];
  let x = 8.5;
  for (let i = 0; i < questionCount; i += 1) {
    const gap = 1.6;
    const w = 3.4 + (i % 2) * 0.8;
    const y = 0.9 + (i % 3) * 0.85;
    x += gap + w / 2;
    platforms.push({ x, y, w, h: 0.6 });
    // درجة صغيرة بين البوابات عشان الكادر مليان حركة
    platforms.push({ x: x - w / 2 - gap / 2, y: 0.35 + (i % 2) * 0.3, w: 1.5, h: 0.45 });
    gates.push({ x, y: y + 0.3, i });
    coins.push({ x: x - 1.1, y: y + 1.15, i, taken: false });
    coins.push({ x: x + 1.1, y: y + 1.15, i, taken: false });
    x += w / 2;
  }
  platforms.push({ x: x + 3.4, y: 0.2, w: 6, h: 0.8 });
  const finishX = x + 3.4;
  return { platforms, gates, coins, finishX, length: finishX + 3 };
}

// خطوة فيزياء واحدة: بتحدّث الموضع والسرعة وبترجّع الحالة الجديدة
export function stepPlayer(p, dt, track, opts = {}) {
  const g = opts.gravity ?? JUMP_DEFAULTS.gravity;
  const run = opts.runV ?? JUMP_DEFAULTS.runV;
  const dir = p.dir || 0;
  let vx = dir * run;
  let vy = p.vy - g * dt;
  let x = p.x + vx * dt;
  let y = p.y + vy * dt;
  let grounded = false;

  // نزول على المنصّات (من فوق بس)
  track.platforms.forEach((pl) => {
    const top = pl.y + pl.h / 2;
    const halfW = pl.w / 2;
    if (x > pl.x - halfW - 0.28 && x < pl.x + halfW + 0.28) {
      if (p.y >= top - 0.02 && y <= top && vy <= 0) {
        y = top;
        vy = 0;
        grounded = true;
      }
    }
  });

  if (y < -6) { y = 2; vy = 0; } // سقط؟ بنرجّعه فوق
  const maxX = track.length;
  if (x < 0) x = 0;
  if (x > maxX) x = maxX;
  return { ...p, x, y, vy, grounded };
}

export function tryJump(p, opts = {}) {
  if (!p.grounded) return p;
  return { ...p, vy: opts.jumpV ?? JUMP_DEFAULTS.jumpV, grounded: false };
}

export function gateAt(x, gates = []) {
  return gates.find((g) => Math.abs(x - g.x) < 0.55) || null;
}

export function jumpSummary({ score, correct, total, lives }) {
  const percent = total ? Math.round((correct / total) * 100) : 0;
  const stars = percent >= 85 ? 3 : percent >= 60 ? 2 : percent >= 30 ? 1 : 0;
  return { score, correct, total, percent, lives, stars };
}
