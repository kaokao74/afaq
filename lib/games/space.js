// ===========================================================
// إجابات الفضاء — منطق اللعبة (دوال نقية)
//
// كويكبات بتتحرك ناحية المركبة، وكل واحد شايل إجابة. الطفل بيضرب
// الكويكب اللي شايل الإجابة الصح. الصح = نقطة + انفجار، الغلط =
// درع بيتكسر. النقط بمستوى السؤال زي الكروت والسباق بالظبط.
// ===========================================================

import { levelsFor, pointsForLevel, normalizeRange } from './cards.js';

export const SPACE_DEFAULTS = { count: 8, levelMin: 5, levelMax: 30, shields: 3, pointsMode: 'level', flatPoints: 10 };

const clampInt = (v, lo, hi, fallback) => {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(lo, Math.min(hi, n));
};

export function spaceSettings(spec = {}) {
  const s = { ...SPACE_DEFAULTS, ...(spec.settings || {}) };
  return {
    count: clampInt(s.count, 3, 12, SPACE_DEFAULTS.count),
    shields: clampInt(s.shields, 1, 5, SPACE_DEFAULTS.shields),
    pointsMode: s.pointsMode === 'flat' ? 'flat' : 'level',
    flatPoints: clampInt(s.flatPoints, 1, 100, SPACE_DEFAULTS.flatPoints),
    range: normalizeRange(s.levelMin, s.levelMax),
  };
}

export function buildSpaceQuestions(spec = {}) {
  const st = spaceSettings(spec);
  const raw = Array.isArray(spec.items) ? spec.items : [];
  const items = raw
    .map((r, i) => {
      if (!r) return null;
      const prompt = String(r.prompt || r.q || r.question || r.text || '').trim();
      const answer = String(r.answer ?? r.correct ?? '').trim();
      if (!prompt || !answer) return null;
      return { id: String(r.id || `s${i + 1}`), prompt, answer };
    })
    .filter(Boolean)
    .slice(0, st.count);
  const levels = levelsFor(Math.max(items.length, 2), { levelMin: st.range.min, levelMax: st.range.max });
  return items.map((it, i) => {
    const level = levels[i] ?? st.range.max;
    return { ...it, level, points: pointsForLevel(level, st) };
  });
}

// ٤ كويكبات: الإجابة الصح + ٣ مشتتات من باقي الأسئلة
export function asteroidChoices(question, all, seed = 1) {
  if (!question) return [];
  const numeric = (s) => /^[\s\u0660-\u0669\d.,،%°\-+]+$/.test(String(s || ''));
  const pool = all.filter((q) => q && q.answer && q.answer !== question.answer).map((q) => q.answer);
  const same = pool.filter((a) => numeric(a) === numeric(question.answer));
  const other = pool.filter((a) => numeric(a) !== numeric(question.answer));
  const out = [question.answer];
  [...same, ...other].forEach((a) => { if (out.length < 4 && !out.includes(a)) out.push(a); });
  const rot = Math.abs(Math.round(seed)) % out.length;
  return [...out.slice(rot), ...out.slice(0, rot)];
}

// مواضع الكويكبات على الشاشة (نسب من مركز الكادر) — ثابتة عشان اللمس يبقى متوقّع
// صفّين ثابتين (٢ فوق و٢ تحت)، والمسافة الرأسية بين الصفّين أكبر من
// ارتفاع الكويكب + اللافتة، عشان مفيش لافتة تغطي كويكب أو لافتة تانية.
export const ASTEROID_SLOTS = [
  { x: -1.28, y: 2.35, z: -5.0, s: 0.95, row: 0 },
  { x: 1.28, y: 2.35, z: -5.2, s: 0.95, row: 0 },
  { x: -1.32, y: 0.05, z: -5.0, s: 0.95, row: 1 },
  { x: 1.32, y: 0.05, z: -5.2, s: 0.95, row: 1 },
];

export function shieldAfter(shields, ok) {
  return ok ? shields : Math.max(0, shields - 1);
}

export function spaceSummary({ score, correct, total, shields, shieldsMax }) {
  const percent = total ? Math.round((correct / total) * 100) : 0;
  const stars = percent >= 85 ? 3 : percent >= 60 ? 2 : percent >= 30 ? 1 : 0;
  return { score, correct, total, percent, shields, shieldsMax, stars };
}
