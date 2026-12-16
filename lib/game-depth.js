// ===========================================================
// عمق اللعبة: المعلم لازم يلاقي «إزاي يلعبها» + فرق + وقت + مواد،
// وكل سؤال معاه نقطته ووقته وليه الإجابة صح.
// كل الأرقام بتتحسب من الأسئلة نفسها، والصفحة بتعرض نفس الأرقام.
// ===========================================================

const clean = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
const num = (v, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

export const DEFAULT_POINTS = 10;
export const DEFAULT_TIME = 20;

export function normalizeGame(output = {}) {
  const isMatch = output.type === 'match' || (Array.isArray(output.pairs) && !output.questions);

  const questions = (Array.isArray(output.questions) ? output.questions : [])
    .map((q, i) => ({
      n: i + 1,
      q: clean(q?.q || q?.text || q?.prompt),
      options: (Array.isArray(q?.options) ? q.options : []).map(clean).filter(Boolean),
      answer: Number.isFinite(Number(q?.answer)) ? Number(q.answer) : 0,
      why: clean(q?.why || q?.explain),
      points: num(q?.points, DEFAULT_POINTS),
      time: num(q?.time, DEFAULT_TIME),
      page: Number(q?.page) || null,
    }))
    .filter((q) => q.q);

  const pairs = (Array.isArray(output.pairs) ? output.pairs : [])
    .map((p) => ({ left: clean(p?.left), right: clean(p?.right) }))
    .filter((p) => p.left && p.right);

  const howToPlay = (Array.isArray(output.howToPlay) ? output.howToPlay : [])
    .map(clean)
    .filter(Boolean)
    .slice(0, 6);

  const materials = (Array.isArray(output.materials) ? output.materials : [])
    .map(clean)
    .filter(Boolean)
    .slice(0, 6);

  const items = isMatch ? pairs : questions;
  const totalPoints = isMatch
    ? pairs.length * DEFAULT_POINTS
    : questions.reduce((s, q) => s + q.points, 0);
  // الوقت الحقيقي: وقت الإجابة + نص دقيقة لكل سؤال (شرح السبب والانتقال)
  // + ٥ دقايق تحضير وتقسيم فرق وجمع نقط. مش رقم الموديل ومش أرضية.
  const answerSeconds = isMatch
    ? pairs.length * DEFAULT_TIME
    : questions.reduce((s, q) => s + q.time, 0);
  const rounds = isMatch ? pairs.length : questions.length;
  const totalMinutes = Math.min(45, Math.max(5, Math.round((answerSeconds + rounds * 30) / 60) + 5));

  const withWhy = questions.filter((q) => q.why).length;

  return {
    isMatch,
    questions,
    pairs,
    count: items.length,
    howToPlay,
    materials,
    teams: num(output.teams, 2),
    minutes: num(output.minutes, totalMinutes),
    totalPoints,
    withWhy,
    answerOf: (q) => (q.options[q.answer] || ''),
    complete: items.length > 0 && (isMatch ? pairs.length === items.length : withWhy === questions.length),
  };
}
