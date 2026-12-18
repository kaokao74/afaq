// ===========================================================
// استوديو الألعاب: تحويل اللي المعلم بيكتبه إلى مواصفة لعبة.
// كله دوال نقية — صفر استدعاءات موديل، وصفر شبكة، وقابل للتست.
// ===========================================================
import { SHOW_VALUES } from './gameshow-html.js';

// كل سطر: الفئة | السؤال | الإجابة
export function parseBoard(text) {
  const byCat = new Map();
  String(text || '').split('\n').map((l) => l.trim()).filter(Boolean).forEach((line) => {
    const parts = line.split('|').map((x) => x.trim());
    if (parts.length < 3) return;
    const [cat, q, answer] = parts;
    if (!cat || !q) return;
    if (!byCat.has(cat)) byCat.set(cat, []);
    byCat.get(cat).push({ q, a: answer });
  });
  return [...byCat.entries()].map(([name, questions]) => ({
    name,
    questions: questions.slice(0, 5).map((it, k) => ({ ...it, value: SHOW_VALUES[k] })),
  }));
}

// كل سطر: الكلمة | المفتاح
export function parseClues(text) {
  return String(text || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const [word, ...rest] = line.split('|');
      return { word: String(word || '').trim(), clue: rest.join('|').trim() };
    })
    .filter((w) => Array.from(w.word).length >= 2);
}

// مواصفة برنامج المسابقات من محتوى المعلم
export function showSpec({ title, categories, teams, timerSec = 0, wrongPolicy = 'zero', doubleTiles = 1 }) {
  const cleanTeams = (teams || []).map((t) => String(t || '').trim()).filter(Boolean).slice(0, 6);
  return {
    title: String(title || 'مسابقة الفصل').trim() || 'مسابقة الفصل',
    categories: categories || [],
    settings: {
      teams: cleanTeams.length >= 2 ? cleanTeams : ['الفريق الأول', 'الفريق الثاني'],
      timerSec: Math.max(0, Number(timerSec) || 0),
      wrongPolicy: ['zero', 'minus', 'steal'].includes(wrongPolicy) ? wrongPolicy : 'zero',
      doubleTiles: Math.max(0, Math.min(6, Number(doubleTiles) || 0)),
    },
  };
}

// مواصفة الكلمات المتقاطعة
export function crosswordSpec({ title, words, gridSize = 15 }) {
  return {
    title: String(title || 'الكلمات المتقاطعة').trim() || 'الكلمات المتقاطعة',
    words: (words || []).filter((w) => w && Array.from(String(w.word || '')).length >= 2),
    settings: { mode: 'crossword', gridSize: Number(gridSize) || 15 },
  };
}
