// ===========================================================
// وصل لعبة الدرس بمحرّك غرفة الهروب.
// المولّد بيرجّع أسئلة (options + answer رقم) — هنا بنحوّلها لمراحل
// بقفل واحد لكل سؤال، وبنعلّم إجابة واحدة بس صح (مش الاعتماد على
// السلوك الاحتياطي في المحرّك اللي بياخد أول اختيار).
// ===========================================================
import { normalizeEscape, ESCAPE_DEFAULTS, ESCAPE_MIN_STAGES, ESCAPE_MAX_STAGES } from './escape-html.js';

const digits = ['1', '2', '3', '4', '5', '6'];

// من سؤال واحد لمرحلة: الاختيارات من options، والصح هو اللي رقمه = answer
export function stageFromQuestion(q, index = 0) {
  const options = Array.isArray(q?.options) ? q.options.map((o) => String(o ?? '').trim()).filter(Boolean) : [];
  const text = String(q?.q || q?.prompt || q?.text || '').trim();
  if (!text || options.length < 2) return null;
  const rawAnswer = q?.answer;
  let correct = -1;
  if (typeof rawAnswer === 'number' && Number.isFinite(rawAnswer)) correct = rawAnswer;
  else if (typeof rawAnswer === 'string') {
    correct = options.findIndex((o) => o === rawAnswer.trim());
    if (correct < 0) correct = options.findIndex((o) => o.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه') === rawAnswer.trim().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه'));
  }
  if (correct < 0 || correct >= options.length) return null; // مفيش إجابة معلومة: المرحلة بتتشال
  return {
    question: text,
    choices: options.slice(0, 4).map((t, i) => ({ text: t, correct: i === correct })),
    hint: String(q?.why || q?.hint || '').trim(),
    digit: digits[index % digits.length],
  };
}

// من مخرج اللعبة لمواصفة غرفة الهروب
export function gameToEscape(game = {}, meta = {}, opts = {}) {
  const locks = Math.max(ESCAPE_MIN_STAGES, Math.min(ESCAPE_MAX_STAGES, Number(opts.locks) || 5));
  const questions = Array.isArray(game?.questions) ? game.questions : [];
  const stages = [];
  for (let i = 0; i < questions.length && stages.length < locks; i += 1) {
    const st = stageFromQuestion(questions[i], stages.length);
    if (st) stages.push(st);
  }
  const minutes = Math.max(2, Math.min(30, Number(opts.minutes) || 6));
  const spec = {
    title: String(game?.title || 'غرفة الهروب').trim(),
    settings: {
      ...ESCAPE_DEFAULTS,
      timeLimitSec: minutes * 60,
      hintsTotal: Number.isFinite(Number(opts.hints)) ? Math.max(0, Math.min(5, Number(opts.hints))) : ESCAPE_DEFAULTS.hintsTotal,
    },
    stages,
  };
  // normalizeEscape بترجّع مصفوفة المراحل (مش كائن)
  return {
    spec,
    normalized: { title: spec.title, settings: spec.settings, stages: normalizeEscape(spec) },
    dropped: questions.length - stages.length,
    subject: meta.subject || null,
    grade: meta.grade || null,
  };
}
