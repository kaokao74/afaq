// ===========================================================
// وصل لعبة الدرس بمحرّك برنامج المسابقات.
// أسئلة الدرس بتتقسم فئات (كل فئة اسم من الدرس أو المادة)،
// وكل خلية سؤال بقيمته، وبنعيد الإجابة الصح لكل خلية.
// ===========================================================
import { normalizeShow, SHOW_MIN_CATS, SHOW_MAX_CATS, SHOW_MAX_ROWS, SHOW_VALUES } from './gameshow-html.js';

const clean = (v) => String(v ?? '').trim();

// الإجابة الصح كنص: المحرّك بيعرضها للمعلم بعد الخلية
function answerOf(q) {
  const options = Array.isArray(q?.options) ? q.options.map(clean) : [];
  const raw = q?.answer;
  if (typeof raw === 'number' && options[raw] !== undefined) return options[raw];
  const text = clean(raw);
  if (text) return text;
  return options[0] || '—';
}

// من أسئلة اللعبة لفئات برنامج المسابقات
export function gameToShow(game = {}, meta = {}, opts = {}) {
  const questions = (Array.isArray(game?.questions) ? game.questions : [])
    .map((q) => ({ q: clean(q?.q || q?.prompt || q?.text), a: answerOf(q), category: clean(q?.category) }))
    .filter((x) => x.q);
  const cats = Math.max(SHOW_MIN_CATS, Math.min(SHOW_MAX_CATS, Number(opts.categories) || 4));
  const rows = Math.max(1, Math.min(SHOW_MAX_ROWS, Number(opts.rows) || 3));
  const perCat = Math.max(1, Math.ceil(questions.length / cats));
  const categories = [];
  for (let c = 0; c < cats && c * perCat < questions.length; c += 1) {
    const slice = questions.slice(c * perCat, c * perCat + perCat).slice(0, rows);
    if (!slice.length) continue;
    categories.push({
      name: clean(game?.categoryNames?.[c]) || clean(slice[0]?.category) || `فئة ${c + 1}`,
      questions: slice.map((q, i) => ({ q: q.q, a: q.a, value: SHOW_VALUES[i] || 100 * (i + 1) })),
    });
  }
  // محرّك المسابقات لازم ٣ فئات على الأقل: بنكرر آخر فئة لو الأسئلة قليلة
  while (categories.length && categories.length < SHOW_MIN_CATS) {
    const last = categories[categories.length - 1];
    categories.push({ name: `${last.name} (٢)`, questions: last.questions.map((x) => ({ ...x })) });
  }
  const spec = {
    title: clean(game?.title) || 'برنامج المسابقات',
    settings: {
      teams: Array.isArray(game?.settings?.teams) && game.settings.teams.length ? game.settings.teams : ['الفريق الأول', 'الفريق الثاني'],
      timerSec: Number(opts.timerSec) || 0,
      wrongPolicy: ['zero', 'minus', 'steal'].includes(opts.wrongPolicy) ? opts.wrongPolicy : 'zero',
      doubleTiles: Number.isFinite(Number(opts.doubleTiles)) ? Math.max(0, Math.min(6, Number(opts.doubleTiles))) : 1,
    },
    categories,
  };
  return {
    spec,
    normalized: { title: spec.title, settings: spec.settings, categories: normalizeShow(spec) },
    dropped: (Array.isArray(game?.questions) ? game.questions.length : 0) - questions.length,
    subject: meta.subject || null,
    grade: meta.grade || null,
  };
}
