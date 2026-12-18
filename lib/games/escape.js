// ===========================================================
// غرفة الهروب — منطق اللعبة (دوال نقية)
//
// أوضة فيها أقفال. كل قفل بيفتح بسؤال: الإجابة الصح = القفل
// بيتفتح، الغلط = محاولة بتضيع. لما كل الأقفال تفتح، الباب
// بيفتح والطفل بيخرج.
// ===========================================================

import { levelsFor, pointsForLevel, normalizeRange } from './cards.js';

export const ESCAPE_DEFAULTS = { count: 5, attempts: 3, levelMin: 5, levelMax: 30 };

const clampInt = (v, lo, hi, fallback) => {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(lo, Math.min(hi, n));
};

export function escapeSettings(spec = {}) {
  const s = { ...ESCAPE_DEFAULTS, ...(spec.settings || {}) };
  return {
    count: clampInt(s.count, 2, 8, ESCAPE_DEFAULTS.count),
    attempts: clampInt(s.attempts, 1, 5, ESCAPE_DEFAULTS.attempts),
    pointsMode: s.pointsMode === 'flat' ? 'flat' : 'level',
    flatPoints: clampInt(s.flatPoints, 1, 100, ESCAPE_DEFAULTS.flatPoints),
    range: normalizeRange(s.levelMin, s.levelMax),
  };
}

export function buildEscapeQuestions(spec = {}) {
  const st = escapeSettings(spec);
  const raw = Array.isArray(spec.items) ? spec.items : [];
  const items = raw
    .map((r, i) => {
      if (!r) return null;
      const prompt = String(r.prompt || r.q || r.question || r.text || '').trim();
      const answer = String(r.answer ?? r.correct ?? '').trim();
      if (!prompt || !answer) return null;
      return { id: String(r.id || `e${i + 1}`), prompt, answer };
    })
    .filter(Boolean)
    .slice(0, st.count);
  const levels = levelsFor(Math.max(items.length, 2), { levelMin: st.range.min, levelMax: st.range.max });
  return items.map((it, i) => {
    const level = levels[i] ?? st.range.max;
    return { ...it, level, points: pointsForLevel(level, st) };
  });
}

// أقفال الغرفة: مواقع ثابتة على الحيطة (نسبة من العرض/الارتفاع)
export const LOCK_SPOTS = [
  { x: 0.22, y: 0.30, kind: 'صندوق' },
  { x: 0.52, y: 0.22, kind: 'لوحة' },
  { x: 0.78, y: 0.34, kind: 'خزنة' },
  { x: 0.30, y: 0.58, kind: 'درج' },
  { x: 0.62, y: 0.62, kind: 'باب سري' },
  { x: 0.46, y: 0.80, kind: 'سلك' },
  { x: 0.80, y: 0.72, kind: 'مرايا' },
  { x: 0.18, y: 0.74, kind: 'ساعة' },
];

export function buildLocks(questionCount = 5) {
  return LOCK_SPOTS.slice(0, Math.max(1, Math.min(LOCK_SPOTS.length, questionCount)))
    .map((sp, i) => ({ ...sp, i, open: false }));
}

export function lockChoices(q, all, index) {
  const pool = all.filter((x) => x.answer !== q.answer).map((x) => x.answer);
  const out = [q.answer];
  pool.forEach((a) => { if (out.length < 4 && !out.includes(a)) out.push(a); });
  while (out.length < 4) out.push(`${out.length + 1}`);
  const rot = (index + 1) % out.length;
  return [...out.slice(rot), ...out.slice(0, rot)];
}

// حالة اللعبة كدالة نقية: بنرجّع الحالة الجديدة بعد إجابة
export function applyEscapeAnswer(state, { lockIndex, correct, points }) {
  const next = {
    ...state,
    open: [...state.open],
    attemptsLeft: state.attemptsLeft,
    score: state.score,
    correct: state.correct,
    wrong: state.wrong,
    done: false,
    escaped: false,
  };
  if (correct) {
    if (!next.open.includes(lockIndex)) next.open.push(lockIndex);
    next.score += points;
    next.correct += 1;
  } else {
    next.attemptsLeft = Math.max(0, next.attemptsLeft - 1);
    next.wrong += 1;
  }
  next.done = next.attemptsLeft <= 0 || next.open.length >= state.totalLocks;
  next.escaped = next.open.length >= state.totalLocks && next.attemptsLeft > 0;
  return next;
}

export function escapeSummary({ score, correct, total, attemptsLeft, escaped }) {
  const percent = total ? Math.round((correct / total) * 100) : 0;
  const stars = escaped ? (percent >= 90 ? 3 : percent >= 60 ? 2 : 1) : 0;
  return { score, correct, total, percent, attemptsLeft, escaped, stars };
}
