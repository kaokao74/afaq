import test from 'node:test';
import assert from 'node:assert/strict';
import { buildShowHtml, normalizeShow, SHOW_MIN_CATS, SHOW_MAX_CATS } from '../lib/games/gameshow-html.js';
import { gameToShow } from '../lib/games/gameshow-adapter.js';
import { buildGameHtml } from '../lib/game-html.js';
import { specFor, specHash } from '../lib/prebuild.js';

const game = (n = 12) => ({
  title: 'برنامج المسابقات: مناخ مصر',
  mechanic: 'quiz',
  settings: { categories: 4, rows: 3, doubleTiles: 2 },
  questions: Array.from({ length: n }, (_, i) => ({
    q: `سؤال رقم ${i + 1} عن مناخ مصر`,
    options: ['الإجابة الصح', 'غلط'],
    answer: 0,
    category: `فئة ${(i % 4) + 1}`,
  })),
});

test('الأسئلة بتتقسم فئات والقيم بتتصاعد', () => {
  const { normalized } = gameToShow(game(12), {}, { categories: 4, rows: 3 });
  assert.ok(normalized.categories.length >= SHOW_MIN_CATS);
  assert.ok(normalized.categories.length <= SHOW_MAX_CATS);
  const first = normalized.categories[0];
  assert.deepEqual(first.questions.map((q) => q.value), [100, 200, 300]);
});

test('الإجابة بتوصل نص مش رقم', () => {
  const { normalized } = gameToShow({ questions: [{ q: 'سؤال', options: ['النيل', 'الأمازون'], answer: 1 }] }, {}, {});
  const all = normalized.categories.flatMap((c) => c.questions);
  assert.ok(all.every((x) => typeof x.a === 'string' && x.a.length));
  assert.equal(all[0].a, 'الأمازون');
});

test('أقل من ٣ فئات بتتكرر لحد ٣ (المحرّك مايكسرش)', () => {
  const { normalized } = gameToShow({ questions: [{ q: 'سؤال واحد بس', options: ['أ', 'ب'], answer: 0 }] }, {}, { categories: 4 });
  assert.equal(normalized.categories.length, SHOW_MIN_CATS);
});

test('سياسة الغلط والخلايا المضاعفة بيتحترموا', () => {
  const { normalized } = gameToShow(game(), {}, { wrongPolicy: 'steal', doubleTiles: 3, categories: 4, rows: 3 });
  assert.equal(normalized.settings.wrongPolicy, 'steal');
  assert.equal(normalized.settings.doubleTiles, 3);
  const bad = gameToShow(game(), {}, { wrongPolicy: 'nonsense' }).normalized;
  assert.equal(bad.settings.wrongPolicy, 'zero');
});

test('اللعبة أوفلاين ومفيش طلب شبكة', () => {
  const html = buildGameHtml(game(), { subject: 'دراسات', grade: 'الخامس' });
  assert.equal((html.match(/(src|href)=["']https?:/g) || []).length, 0);
  assert.match(html, /dir="rtl"/);
  assert.match(html, /__SHOW__/);
});

test('الفئات والصفوف في بصمة المواصفات', () => {
  const a = specFor('game', { gameType: 'quiz', categories: 4, rows: 3 });
  const b = specFor('game', { gameType: 'quiz', categories: 5, rows: 3 });
  assert.equal(a.categories, 4);
  assert.notEqual(specHash(a), specHash(b));
  assert.equal(specFor('game', { gameType: 'mcq', count: 8 }).categories, undefined);
});
