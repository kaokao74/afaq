// ===========================================================
// تطبيع مخرج التصحيح: درجة لكل سؤال + مجموع محسوب هنا (مش من كلام الموديل)
// ===========================================================
import { latinDigits } from './text.js';

const VERDICTS = {
  correct: 'correct', 'صح': 'correct', 'صحيحة': 'correct', 'صحيح': 'correct', true: 'correct',
  partial: 'partial', 'جزئي': 'partial', 'جزئية': 'partial', 'نصف': 'partial',
  wrong: 'wrong', 'غلط': 'wrong', 'خطأ': 'wrong', 'خاطئة': 'wrong', 'خطا': 'wrong', false: 'wrong',
  missing: 'missing', 'ناقص': 'missing', 'مش_متجاوب': 'missing', 'غير_مجاب': 'missing', '': 'missing',
};

const POINTS = { correct: 1, partial: 0.5, wrong: 0, missing: 0 };

function num(v) {
  const s = latinDigits(String(v ?? '')).replace(',', '.').trim();
  if (!/[0-9]/.test(s)) return null;          // فاضي ≠ صفر
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function normalizeGradeOutput(data, { totalQuestions = 0, maxPerQuestion = 1 } = {}) {
  const raw = Array.isArray(data?.answers) ? data.answers
    : Array.isArray(data?.questions) ? data.questions
    : [];

  const answers = raw.map((a, i) => {
    const verdict = VERDICTS[String(a?.verdict ?? a?.status ?? '').trim().toLowerCase()] || VERDICTS[String(a?.verdict ?? '').trim()] || 'wrong';
    const givenPoints = num(a?.points ?? a?.score);
    let points = givenPoints === null ? POINTS[verdict] : givenPoints;
    if (points > maxPerQuestion) points = maxPerQuestion;         // الموديل مابيزوّدش الدرجة
    if (points < 0) points = 0;
    if (verdict === 'missing') points = 0;
    return {
      q: num(a?.q ?? a?.n ?? a?.number) || i + 1,
      verdict,
      points: Math.round(points * 2) / 2,
      max: maxPerQuestion,
      given: String(a?.given ?? a?.answer ?? '').slice(0, 400),
      note: String(a?.note ?? '').slice(0, 300),
      why: String(a?.why ?? '').slice(0, 400),
    };
  }).sort((x, y) => x.q - y.q);

  // أسئلة ناقصة من الرد: بنحسبها «مش متجاوب» لحد العدد المطلوب
  const seen = new Set(answers.map((a) => a.q));
  const target = Math.max(Number(totalQuestions) || 0, answers.length);
  for (let q = 1; q <= target; q += 1) {
    if (!seen.has(q)) {
      answers.push({ q, verdict: 'missing', points: 0, max: maxPerQuestion, given: '', note: '', why: 'السؤال مش موجود في تصحيح الموديل' });
    }
  }
  answers.sort((x, y) => x.q - y.q);

  const maxScore = Math.round(target * maxPerQuestion * 2) / 2;
  const score = Math.round(answers.reduce((s, a) => s + a.points, 0) * 2) / 2;
  const percent = maxScore > 0 ? Math.round((score / maxScore) * 1000) / 10 : null;

  return {
    readable: data?.readable !== false,
    answers,
    score,
    maxScore,
    percent,
    comment: String(data?.comment || '').slice(0, 600),
    engine: 'model',
  };
}

export function percentOf(score, maxScore) {
  const m = Number(maxScore) || 0;
  if (!m) return null;
  return Math.round((Number(score) / m) * 1000) / 10;
}
