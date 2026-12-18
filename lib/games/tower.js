// ===========================================================
// دفاع البرج — منطق اللعبة (دوال نقية)
//
// عدو بيمشي على طريق ناحية القاعدة. كل عدو شايل سؤال: لو جاوبت
// صح قبل ما يوصل، البرج بيوقّعه. لو غلط، العدو بيكمّل والقاعدة
// بتخسر نقطة حياة.
// ===========================================================

import { levelsFor, pointsForLevel, normalizeRange } from './cards.js';

export const TOWER_DEFAULTS = { count: 6, lives: 5, levelMin: 5, levelMax: 30, speed: 1.1 };

const clampInt = (v, lo, hi, fallback) => {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(lo, Math.min(hi, n));
};

export function towerSettings(spec = {}) {
  const s = { ...TOWER_DEFAULTS, ...(spec.settings || {}) };
  const speed = Number(s.speed);
  return {
    count: clampInt(s.count, 3, 10, TOWER_DEFAULTS.count),
    lives: clampInt(s.lives, 1, 9, TOWER_DEFAULTS.lives),
    speed: Number.isFinite(speed) ? Math.max(0.5, Math.min(2.4, speed)) : TOWER_DEFAULTS.speed,
    pointsMode: s.pointsMode === 'flat' ? 'flat' : 'level',
    flatPoints: clampInt(s.flatPoints, 1, 100, TOWER_DEFAULTS.flatPoints),
    range: normalizeRange(s.levelMin, s.levelMax),
  };
}

export function buildTowerQuestions(spec = {}) {
  const st = towerSettings(spec);
  const raw = Array.isArray(spec.items) ? spec.items : [];
  const items = raw
    .map((r, i) => {
      if (!r) return null;
      const prompt = String(r.prompt || r.q || r.question || r.text || '').trim();
      const answer = String(r.answer ?? r.correct ?? '').trim();
      if (!prompt || !answer) return null;
      return { id: String(r.id || `t${i + 1}`), prompt, answer };
    })
    .filter(Boolean)
    .slice(0, st.count);
  const levels = levelsFor(Math.max(items.length, 2), { levelMin: st.range.min, levelMax: st.range.max });
  return items.map((it, i) => {
    const level = levels[i] ?? st.range.max;
    return { ...it, level, points: pointsForLevel(level, st) };
  });
}

// طريق متعرّج: نقاط يمر بيها العدو (x, z) على الأرض
export const PATH = [
  { x: -2.64, z: -2.2 },
  { x: -1.32, z: -2.2 },
  { x: -1.32, z: 0.6 },
  { x: 0.36, z: 0.6 },
  { x: 0.36, z: -1.4 },
  { x: 2.04, z: -1.4 },
  { x: 2.04, z: 1.8 },
  { x: 3.12, z: 1.8 },
];

// أماكن الأبراج الثابتة جانب الطريق
export const TOWER_SLOTS = [
  { x: -1.32, z: -0.9 },
  { x: 0.36, z: 1.9 },
  { x: 2.04, z: 0.1 },
];

export function pathLength(path = PATH) {
  let total = 0;
  for (let i = 1; i < path.length; i += 1) {
    total += Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z);
  }
  return total;
}

// موضع العدو عند مسافة s على الطريق
export function pointAt(s, path = PATH) {
  let left = Math.max(0, s);
  for (let i = 1; i < path.length; i += 1) {
    const a = path[i - 1];
    const b = path[i];
    const seg = Math.hypot(b.x - a.x, b.z - a.z);
    if (left <= seg) {
      const k = seg ? left / seg : 0;
      return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, angle: Math.atan2(b.x - a.x, b.z - a.z) };
    }
    left -= seg;
  }
  const last = path[path.length - 1];
  const prev = path[path.length - 2];
  return { x: last.x, z: last.z, angle: Math.atan2(last.x - prev.x, last.z - prev.z) };
}

export function towerChoices(q, all, index) {
  const pool = all.filter((x) => x.answer !== q.answer).map((x) => x.answer);
  const out = [q.answer];
  pool.forEach((a) => { if (out.length < 4 && !out.includes(a)) out.push(a); });
  while (out.length < 4) out.push(`${out.length + 1}`);
  const rot = (index + 1) % out.length;
  return [...out.slice(rot), ...out.slice(0, rot)];
}

export function towerSummary({ score, correct, total, lives, livesMax }) {
  const percent = total ? Math.round((correct / total) * 100) : 0;
  const survived = lives > 0;
  const stars = survived ? (percent >= 85 ? 3 : percent >= 60 ? 2 : 1) : 0;
  return { score, correct, total, percent, lives, livesMax, survived, stars };
}
