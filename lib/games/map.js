// ===========================================================
// مستكشف الخرائط — منطق اللعبة (دوال نقية)
//
// خريطة فيها مناطق، كل منطقة عليها علامة سؤال. الطفل بيدوس على
// العلامة، بيجاوب، والمنطقة بتتلوّن لما يجاوب صح. المنطق هنا
// عشان يتختبر من غير رسومات.
// ===========================================================

import { levelsFor, pointsForLevel, normalizeRange } from './cards.js';

export const MAP_DEFAULTS = { count: 6, levelMin: 5, levelMax: 30, mistakes: 3 };

const clampInt = (v, lo, hi, fallback) => {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(lo, Math.min(hi, n));
};

export function mapSettings(spec = {}) {
  const s = { ...MAP_DEFAULTS, ...(spec.settings || {}) };
  return {
    count: clampInt(s.count, 3, 10, MAP_DEFAULTS.count),
    mistakes: clampInt(s.mistakes, 1, 5, MAP_DEFAULTS.mistakes),
    pointsMode: s.pointsMode === 'flat' ? 'flat' : 'level',
    flatPoints: clampInt(s.flatPoints, 1, 100, MAP_DEFAULTS.flatPoints),
    range: normalizeRange(s.levelMin, s.levelMax),
  };
}

export function buildMapQuestions(spec = {}) {
  const st = mapSettings(spec);
  const raw = Array.isArray(spec.items) ? spec.items : [];
  const items = raw
    .map((r, i) => {
      if (!r) return null;
      const prompt = String(r.prompt || r.q || r.question || r.text || '').trim();
      const answer = String(r.answer ?? r.correct ?? '').trim();
      if (!prompt || !answer) return null;
      return { id: String(r.id || `m${i + 1}`), prompt, answer };
    })
    .filter(Boolean)
    .slice(0, st.count);
  const levels = levelsFor(Math.max(items.length, 2), { levelMin: st.range.min, levelMax: st.range.max });
  return items.map((it, i) => {
    const level = levels[i] ?? st.range.max;
    return { ...it, level, points: pointsForLevel(level, st) };
  });
}

// مواقع ثابتة على الخريطة (نسبة من العرض/الارتفاع) — مش عشوائية،
// عشان العلامات متتراكبش على أي مقاس شاشة.
export const MAP_SPOTS = [
  { x: 0.24, y: 0.24, region: 'الشمال' },
  { x: 0.62, y: 0.18, region: 'الساحل' },
  { x: 0.42, y: 0.44, region: 'الوادي' },
  { x: 0.78, y: 0.42, region: 'الصحراء الشرقية' },
  { x: 0.26, y: 0.66, region: 'الصعيد' },
  { x: 0.60, y: 0.72, region: 'سيناء' },
  { x: 0.80, y: 0.66, region: 'البحر الأحمر' },
  { x: 0.46, y: 0.88, region: 'الحدود الجنوبية' },
];

export function buildMap(questionCount = 6) {
  const spots = MAP_SPOTS.slice(0, Math.max(1, Math.min(MAP_SPOTS.length, questionCount)));
  return spots.map((sp, i) => ({ ...sp, i, taken: false }));
}

export function markerChoices(q, all, index) {
  const pool = all.filter((x) => x.answer !== q.answer).map((x) => x.answer);
  const out = [q.answer];
  pool.forEach((a) => { if (out.length < 4 && !out.includes(a)) out.push(a); });
  while (out.length < 4) out.push(`${out.length + 1}`);
  const rot = (index + 1) % out.length;
  return [...out.slice(rot), ...out.slice(0, rot)];
}

export function mapSummary({ score, correct, total, mistakes, mistakesMax }) {
  const percent = total ? Math.round((correct / total) * 100) : 0;
  const stars = percent >= 85 ? 3 : percent >= 60 ? 2 : percent >= 30 ? 1 : 0;
  return { score, correct, total, percent, mistakes, mistakesMax, stars };
}
