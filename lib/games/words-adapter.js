// ===========================================================
// وصل لعبة الدرس بمحرّك ألعاب الكلمات.
// الكلمة من إجابة السؤال أو نصه، والتعريف من نص السؤال نفسه.
// ===========================================================
import { normalizeWords, normWord, WORDS_DEFAULTS, WORDS_MODES } from './words-html.js';

const clean = (v) => String(v ?? '').trim();

// كلمة صالحة للشبكة: من ٣ لـ٨ حروف عربية، من غير مسافات
function pickWord(text) {
  const tokens = clean(text).split(/[\s،.:؛؟!()"'«»\-]+/).filter(Boolean);
  const ok = tokens.filter((t) => /^[\u0621-\u064A]{3,8}$/.test(t));
  if (!ok.length) return null;
  return ok.sort((a, b) => b.length - a.length)[0];
}

export function wordsFromGame(game = {}, meta = {}, opts = {}) {
  const explicit = Array.isArray(game?.words) ? game.words : [];
  const words = [];
  const used = new Set();
  const push = (word, clue) => {
    const w = clean(word);
    const key = normWord(w);
    if (!key || used.has(key)) return;
    used.add(key);
    words.push({ word: w, clue: clean(clue) });
  };

  if (explicit.length) {
    for (const w of explicit) push(typeof w === 'string' ? w : w.word || w.answer, typeof w === 'string' ? '' : (w.clue || w.hint || w.question));
  } else {
    for (const q of Array.isArray(game?.questions) ? game.questions : []) {
      const prompt = clean(q?.q || q?.prompt || q?.text);
      const answer = typeof q?.answer === 'number' && Array.isArray(q?.options)
        ? clean(q.options[q.answer])
        : clean(q?.answer);
      const word = pickWord(answer) || pickWord(prompt);
      if (word) push(word, prompt);
    }
  }

  const mode = WORDS_MODES.includes(opts.mode) ? opts.mode : 'all';
  const spec = {
    title: clean(game?.title) || 'ألعاب الكلمات',
    settings: {
      mode,
      gridSize: Math.max(9, Math.min(14, Number(opts.gridSize) || WORDS_DEFAULTS.gridSize)),
      lives: Math.max(1, Math.min(9, Number(opts.lives) || WORDS_DEFAULTS.lives)),
      timerSec: 0,
    },
    words,
  };
  return {
    spec,
    normalized: { title: spec.title, settings: spec.settings, words: normalizeWords(spec) },
    dropped: (Array.isArray(game?.questions) ? game.questions.length : 0) - words.length,
    subject: meta.subject || null,
    grade: meta.grade || null,
  };
}
