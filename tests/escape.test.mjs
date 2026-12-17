import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEscapeHtml, normalizeEscape, escapeCode } from '../lib/games/escape-html.js';
import { gameToEscape, stageFromQuestion } from '../lib/games/escape-adapter.js';
import { specFor, specHash, DEFAULT_SPECS } from '../lib/prebuild.js';
import { buildGameHtml } from '../lib/game-html.js';

const game = (n = 5) => ({
  title: 'غرفة الهروب: مناخ مصر',
  mechanic: 'escape',
  settings: { locks: 5, minutes: 6, hints: 3 },
  questions: Array.from({ length: n }, (_, i) => ({
    q: `سؤال رقم ${i + 1} عن مناخ مصر`,
    options: ['الإجابة الصح', 'خطأ واحد', 'خطأ اتنين'],
    answer: 0,
    why: `تلميح ${i + 1}`,
  })),
});

test('كل قفل إله إجابة واحدة معلّمة صح', () => {
  const { normalized } = gameToEscape(game(), {});
  assert.equal(normalized.stages.length, 5);
  for (const st of normalized.stages) {
    assert.equal(st.choices.filter((c) => c.correct).length, 1, 'إجابة صح واحدة بس');
  }
});

test('سؤال من غير إجابة معروفة بيتشال مش بياخد الأول غلط', () => {
  assert.equal(stageFromQuestion({ q: 'سؤال', options: ['أ', 'ب'], answer: 9 }, 0), null);
  assert.equal(stageFromQuestion({ q: 'سؤال', options: ['أ'], answer: 0 }, 0), null);
  const byText = stageFromQuestion({ q: 'سؤال طويل كفاية', options: ['النيل', 'الأمازون'], answer: 'النيل' }, 0);
  assert.equal(byText.choices[0].correct, true);
});

test('عدد الأقفال بيتحدد من الإعدادات وبين ٣ و٦', () => {
  assert.equal(gameToEscape(game(10), {}, { locks: 3 }).normalized.stages.length, 3);
  assert.equal(gameToEscape(game(10), {}, { locks: 9 }).normalized.stages.length, 6);
  assert.equal(gameToEscape(game(2), {}, { locks: 5 }).normalized.stages.length, 3, 'أقل من ٣ بيتكرر لحد ٣');
});

test('الوقت والتلميحات بيتحولوا للثواني', () => {
  const { normalized } = gameToEscape(game(), {}, { locks: 5, minutes: 8, hints: 1 });
  assert.equal(normalized.settings.timeLimitSec, 480);
  assert.equal(normalized.settings.hintsTotal, 1);
});

test('كود الخروج بيتكوّن من أرقام المراحل', () => {
  const { normalized } = gameToEscape(game(5), {}, { locks: 5 });
  const code = escapeCode(normalized.stages);
  assert.equal(String(code).replace(/\D/g, '').length, 5);
});

test('اللعبة أوفلاين ومفيش أي طلب شبكة', () => {
  const html = buildGameHtml(game(), { subject: 'دراسات', grade: 'الخامس' });
  assert.equal((html.match(/(src|href)=["']https?:/g) || []).length, 0);
  assert.match(html, /dir="rtl"/);
  assert.match(html, /__ESCAPE__/);
});

test('غرفة الهروب في بصمة المواصفات بعدد الأقفال', () => {
  const a = specFor('game', { gameType: 'escape', locks: 5 });
  const b = specFor('game', { gameType: 'escape', locks: 3 });
  assert.equal(a.locks, 5);
  assert.notEqual(specHash(a), specHash(b));
  assert.equal(specFor('game', { gameType: 'mcq', count: 8 }).locks, undefined);
  assert.equal(specHash(specFor('game', { gameType: 'mcq', count: 8 })), specHash(DEFAULT_SPECS.game));
});
