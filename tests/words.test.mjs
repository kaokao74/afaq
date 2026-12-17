import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWordsHtml, normalizeWords, normWord, WORDS_MODES } from '../lib/games/words-html.js';
import { wordsFromGame } from '../lib/games/words-adapter.js';
import { buildGameHtml } from '../lib/game-html.js';
import { specFor, specHash } from '../lib/prebuild.js';

const qs = [
  { q: 'متوسط حالة الجو في منطقة على سنوات طويلة', options: ['المناخ', 'الطقس'], answer: 0 },
  { q: 'حالة الجو في مكان خلال فترة قصيرة', options: ['الطقس', 'المناخ'], answer: 0 },
  { q: 'رياح جافة ساخنة تهب في الربيع', options: ['الخماسين', 'النسيم'], answer: 0 },
];

test('الكلمة بتطلع من الإجابة والتعريف من السؤال', () => {
  const { normalized } = wordsFromGame({ questions: qs }, {}, { mode: 'all' });
  const words = normalized.words.map((w) => w.word);
  assert.ok(words.includes('المناخ'));
  assert.ok(words.includes('الطقس'));
  assert.ok(normalized.words.every((w) => w.clue.length > 0), 'كل كلمة ليها تعريف');
});

test('مفيش كلمة مكررة حتى لو الهمزة مختلفة', () => {
  const { spec } = wordsFromGame({ words: [{ word: 'مسألة', clue: 'أ' }, { word: 'مسالة', clue: 'ب' }] }, {}, {});
  assert.equal(spec.words.length, 1);
  assert.equal(normWord('مسألة'), normWord('مسالة'));
});

test('المحرّك بيكمّل لحد ٣ كلمات لو الناتج قليل', () => {
  const norm = normalizeWords({ words: [{ word: 'علم', clue: 'تعريف' }] });
  assert.equal(norm.length, 3);
});

test('الأنماط المسموحة بتحترم', () => {
  assert.deepEqual(WORDS_MODES, ['search', 'guess', 'crossword', 'both', 'all']);
  assert.equal(wordsFromGame({ questions: qs }, {}, { mode: 'crossword' }).spec.settings.mode, 'crossword');
  assert.equal(wordsFromGame({ questions: qs }, {}, { mode: 'nonsense' }).spec.settings.mode, 'all');
});

test('الشبكة أوفلاين ومفيش طلب شبكة', () => {
  const html = buildGameHtml({ title: 'كلمات', mechanic: 'words', settings: { mode: 'all' }, questions: qs }, { subject: 'دراسات', grade: 'الخامس' });
  assert.equal((html.match(/(src|href)=["']https?:/g) || []).length, 0);
  assert.match(html, /dir="rtl"/);
  assert.match(html, /__WORDS__/);
});

test('نمط الكلمات في بصمة المواصفات', () => {
  const a = specFor('game', { gameType: 'words', mode: 'all' });
  const b = specFor('game', { gameType: 'words', mode: 'search' });
  assert.equal(a.mode, 'all');
  assert.notEqual(specHash(a), specHash(b));
  assert.equal(specFor('game', { gameType: 'mcq', count: 8 }).mode, undefined);
});
