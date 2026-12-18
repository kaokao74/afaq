// ===========================================================
// سباق المعرفة — منطق السباق (دوال نقية، صفر شبكة، صفر موديل)
//
// نفس فكرة كروت الدرس: المعلم بيحدد رينج المستويات، والسؤال بياخد
// نقطته من مستواه (٥ ← ٥ نقط، ٣٠ ← ٣٠ نقطة). الإجابة الصح = دفعة
// نيترو، والغلط = فرملة. ٣ لفّات وأربع متسابقين.
// ===========================================================

import { levelsFor, pointsForLevel, normalizeRange } from './cards.js';

export const RACE_DEFAULTS = {
  laps: 3,
  count: 8,
  levelMin: 5,
  levelMax: 30,
  rivals: 3,
  pointsMode: 'level',
  flatPoints: 10,
};

// سرعات السباق (وحدة/ثانية على مسار طوله ~٦٠ وحدة)
export const RACE_SPEED = { base: 5.6, boost: 11.4, slow: 2.0 };

// سرعات المنافسين نسبةً للسرعة الأساسية — أسرع شوية من غير نيترو،
// وأبطأ من النيترو، عشان الإجابات هي اللي تحسم السباق.
export const RIVAL_PACE = [1.06, 1.0, 0.95, 1.11, 0.9];

const clampInt = (v, lo, hi, fallback) => {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(lo, Math.min(hi, n));
};

export function raceSettings(spec = {}) {
  const s = { ...RACE_DEFAULTS, ...(spec.settings || {}) };
  const range = normalizeRange(s.levelMin, s.levelMax);
  return {
    laps: clampInt(s.laps, 1, 5, RACE_DEFAULTS.laps),
    count: clampInt(s.count, 3, 12, RACE_DEFAULTS.count),
    rivals: clampInt(s.rivals, 0, 4, RACE_DEFAULTS.rivals),
    pointsMode: s.pointsMode === 'flat' ? 'flat' : 'level',
    flatPoints: clampInt(s.flatPoints, 1, 100, RACE_DEFAULTS.flatPoints),
    range,
  };
}

// أسئلة السباق: نفس بنك الدرس، وكل سؤال بياخد مستواه من الرينج ونقطته من المستوى
export function buildRaceQuestions(spec = {}) {
  const st = raceSettings(spec);
  const raw = Array.isArray(spec.items) ? spec.items : [];
  const items = raw
    .map((r, i) => {
      if (!r) return null;
      const prompt = String(r.prompt || r.q || r.question || r.text || '').trim();
      const answer = String(r.answer ?? r.correct ?? '').trim();
      if (!prompt || !answer) return null;
      const opts = Array.isArray(r.options) ? r.options : [];
      const labels = opts
        .map((o) => String((o && typeof o === 'object' ? (o.label ?? o.text ?? '') : o) || '').trim())
        .filter(Boolean);
      return { id: String(r.id || `r${i + 1}`), prompt, answer, options: labels };
    })
    .filter(Boolean)
    .slice(0, st.count);

  const levels = levelsFor(Math.max(items.length, 2), { levelMin: st.range.min, levelMax: st.range.max });
  return items.map((it, i) => {
    const level = levels[i] ?? st.range.max;
    return { ...it, level, points: pointsForLevel(level, st) };
  });
}

// أربع اختيارات للسؤال: الإجابة الصح + ٣ من إجابات باقي الأسئلة،
// وبنفضّل نفس الشكل (رقم مع رقم) زي كروت الدرس.
export function raceChoices(question, all, seed = 1) {
  if (!question) return [];
  const pool = all.filter((q) => q && q.answer && q.answer !== question.answer).map((q) => q.answer);
  const numeric = (s) => /^[\s\u0660-\u0669\d.,،%°\-+]+$/.test(String(s || ''));
  const same = pool.filter((a) => numeric(a) === numeric(question.answer));
  const other = pool.filter((a) => numeric(a) !== numeric(question.answer));
  const want = question.options && question.options.length >= 4 ? question.options.slice(0, 4) : [];
  const rest = [...same, ...other].filter((a) => !want.includes(a));
  const out = [...want];
  let k = 0;
  while (out.length < 4 && k < rest.length) {
    out.push(rest[k]);
    k += 1;
  }
  if (!out.includes(question.answer)) out.unshift(question.answer);
  const picked = out.slice(0, 4);
  if (!picked.includes(question.answer)) picked[0] = question.answer;
  // ترتيب ثابت بالنسبة للبذرة (عشان اللعبة متتحركش تحت إيد الطالب)
  const rot = Math.abs(Math.round(seed)) % picked.length;
  return [...picked.slice(rot), ...picked.slice(0, rot)];
}

// تقدّم متسابق: مسافة + سرعة + زمن → تقدّم كلي باللفّات
export function advance(progress, speed, dt, trackLength) {
  if (!trackLength) return progress;
  return progress + (speed * dt) / trackLength;
}

// المركز من ١: مين سبق مين في التقدّم الكلي
export function positionOf(playerProgress, rivals = []) {
  const ahead = rivals.filter((r) => r.progress > playerProgress).length;
  return ahead + 1;
}

// متى يفتح السؤال: على أطوال متساوية من إجمالي مسافة السباق
export function questionStops(laps, count) {
  const total = Math.max(1, laps);
  const n = Math.max(1, count);
  const out = [];
  for (let i = 0; i < n; i += 1) out.push(0.12 + (i * (total - 0.16)) / n);
  return out;
}

// مكافأة المركز في نهاية السباق
export function placeBonus(position) {
  if (position === 1) return 50;
  if (position === 2) return 30;
  if (position === 3) return 15;
  return 0;
}

// ملخّص النتيجة — بيتسلّم لنفس عقد كروت الدرس
export function raceSummary({ score, correct, total, position, laps }) {
  const percent = total ? Math.round((correct / total) * 100) : 0;
  const stars = percent >= 85 ? 3 : percent >= 60 ? 2 : percent >= 30 ? 1 : 0;
  return {
    score: score + placeBonus(position),
    correct,
    total,
    percent,
    position,
    laps,
    stars,
  };
}
