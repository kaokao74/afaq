// ===========================================================
// كروت الدرس — منطق اللعبة (دوال نقية، صفر شبكة، صفر موديل)
//
// الفكرة: لوحة كروت بمستويات. المعلم بيحدد:
//   - عدد الكروت: ٥ / ١٠ / ١٥ / ٢٠ / ٢٥ / ٣٠
//   - الرينج: أقل مستوى وأكبر مستوى (٥ = الأسهل، ٣٠ = الأصعب)
//   - عدد الأعمدة: ٢ / ٣ / ٤
// النقط = مستوى الكرت نفسه (٥ ← ٥ نقط، ٣٠ ← ٣٠ نقطة).
//
// المحتوى: سؤال + إجابة، والاختيارات بتتولّد من إجابات باقي الكروت
// (يعني أي درس عنده بنك أسئلة بيبقى لعبة قابلة للعب على طول).
// ===========================================================

export const CARD_COUNTS = [5, 10, 15, 20, 25, 30];
export const CARD_COLS = [2, 3, 4];
export const LEVEL_MIN = 5;
export const LEVEL_MAX = 30;

export const CARD_DEFAULTS = {
  count: 15,
  cols: 2,
  levelMin: LEVEL_MIN,
  levelMax: LEVEL_MAX,
  timer: 0,       // ثانية لكل كرت، ٠ = بدون مؤقّت
  pointsMode: 'level', // level = نقطة لكل مستوى | flat = ١٠ لكل كرت
  flatPoints: 10,
};

const clampInt = (v, lo, hi, fallback) => {
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(lo, Math.min(hi, n));
};

export function normalizeRange(min, max) {
  let lo = clampInt(min, LEVEL_MIN, LEVEL_MAX, LEVEL_MIN);
  let hi = clampInt(max, LEVEL_MIN, LEVEL_MAX, LEVEL_MAX);
  if (lo > hi) [lo, hi] = [hi, lo];
  if (lo === hi) hi = Math.min(LEVEL_MAX, lo + 5);
  return { min: lo, max: hi };
}

// توزيع المستويات على الكروت: من الأقل للأعلى بالتساوي،
// ولو الكروت أكتر من عدد المستويات بندوّر بالتساوي بدل ما نتكدّس في الآخر.
export function levelsFor(count, range = {}) {
  const { min, max } = normalizeRange(range.levelMin, range.levelMax);
  const n = Math.max(2, Math.min(30, Math.round(Number(count)) || CARD_DEFAULTS.count));
  const span = max - min;
  if (n === 1) return [max];
  const out = [];
  for (let i = 0; i < n; i += 1) {
    out.push(min + Math.round((i * span) / (n - 1)));
  }
  return out;
}

export function pointsForLevel(level, settings = {}) {
  if (settings.pointsMode === 'flat') return clampInt(settings.flatPoints, 1, 100, CARD_DEFAULTS.flatPoints);
  return clampInt(level, LEVEL_MIN, LEVEL_MAX, LEVEL_MIN);
}

function cleanOptions(raw) {
  const list = Array.isArray(raw) ? raw : [];
  const out = [];
  const seen = new Set();
  list.forEach((o, i) => {
    const label = String((o && typeof o === 'object' ? (o.label ?? o.text ?? '') : o) || '').trim();
    if (!label || seen.has(label)) return;
    seen.add(label);
    out.push({
      id: `o${i}`,
      label,
      correct: typeof o === 'object' && o ? Boolean(o.correct) : false,
    });
  });
  return out;
}

const looksNumeric = (s) => /^[\s\u0660-\u0669\d.,،\u066B\u066C%°\-+]+$/.test(String(s || '').trim());

// بنختار اختيارات خاطئة من إجابات باقي الكروت — أقرب حاجة لـ«مشبعات» الدرس.
// والأهم: بنفضّل إجابة من نفس الشكل (رقم مع رقم، ونص مع نص) عشان الاختيارات تبقى معقولة.
function pickDistractors(pool, answer, n) {
  const numeric = looksNumeric(answer);
  const rest = pool.filter((a) => a && a !== answer);
  const same = rest.filter((a) => looksNumeric(a) === numeric);
  const other = rest.filter((a) => looksNumeric(a) !== numeric);
  const picked = [];
  const used = new Set([answer]);
  // ترتيب عشوائي ثابت بالنسبة للاستدعاء الواحد
  const shuffled = [...same, ...other]
    .map((a) => ({ a, k: Math.random() }))
    .sort((x, y) => x.k - y.k)
    .map((x) => x.a);
  for (const a of shuffled) {
    if (picked.length >= n) break;
    if (used.has(a)) continue;
    used.add(a);
    picked.push(a);
  }
  return picked;
}

function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// تحويل أي مصدر (بنك أسئلة / لصق / إكسل / موديل) لكروت لعبة
export function buildDeck(spec = {}) {
  const settings = { ...CARD_DEFAULTS, ...(spec.settings || {}) };
  const raw = Array.isArray(spec.items) ? spec.items : [];

  const items = raw
    .map((r, i) => {
      if (!r) return null;
      const prompt = String(r.prompt || r.q || r.question || r.text || '').trim();
      if (!prompt) return null;
      const answer = String(r.answer ?? r.correct ?? '').trim();
      const options = cleanOptions(r.options || r.choices);
      const correctOpt = options.find((o) => o.correct);
      const right = answer || (correctOpt ? correctOpt.label : '');
      return {
        id: String(r.id || `c${i + 1}`),
        prompt,
        answer: right,
        hint: String(r.hint || '').trim(),
        options,
        level: Number(r.level) || null,
      };
    })
    .filter((x) => x && x.prompt && x.answer);

  const count = Math.max(2, Math.min(Number(settings.count) || CARD_DEFAULTS.count, items.length || 0));
  const picked = items.slice(0, count);
  const levels = levelsFor(picked.length, settings);
  const pool = items.map((it) => it.answer);

  const cards = picked.map((it, i) => {
    const level = it.level && it.level >= LEVEL_MIN && it.level <= LEVEL_MAX ? it.level : levels[i];
    let options = it.options;
    if (!options.length || !options.some((o) => o.correct)) {
      const distractors = pickDistractors(pool, it.answer, 3);
      options = shuffle([
        { id: 'right', label: it.answer, correct: true },
        ...distractors.map((d, k) => ({ id: `d${k}`, label: d, correct: false })),
      ]);
    } else {
      options = shuffle(options.map((o) => ({ ...o, correct: o.label === it.answer ? true : o.correct })));
    }
    return {
      id: it.id,
      level,
      points: pointsForLevel(level, settings),
      prompt: it.prompt,
      answer: it.answer,
      hint: it.hint,
      options,
    };
  });

  return {
    title: String(spec.title || 'كروت الدرس').trim() || 'كروت الدرس',
    cols: CARD_COLS.includes(Number(settings.cols)) ? Number(settings.cols) : CARD_DEFAULTS.cols,
    timer: clampInt(settings.timer, 0, 180, 0),
    range: normalizeRange(settings.levelMin, settings.levelMax),
    cards,
  };
}

export const deckTotal = (cards = []) => cards.reduce((s, c) => s + (Number(c.points) || 0), 0);

export const isCorrect = (card, optionId) => Boolean(card && (card.options || []).some((o) => o.id === optionId && o.correct));

export function starsFor(score, total) {
  const ratio = total > 0 ? score / total : 0;
  if (ratio >= 0.85) return 3;
  if (ratio >= 0.6) return 2;
  if (ratio > 0) return 1;
  return 0;
}
