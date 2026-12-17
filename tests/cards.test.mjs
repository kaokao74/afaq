import test from 'node:test';
import assert from 'node:assert/strict';
import { assignLevels, pointsFor, normalizeCards, buildCardsHtml, CARDS_COUNTS, CARDS_COLUMNS } from '../lib/games/cards-html.js';
import { specFor, specHash, DEFAULT_SPECS } from '../lib/prebuild.js';

const items = (n) => Array.from({ length: n }, (_, i) => ({ prompt: `سؤال ${i + 1}`, answer: `إجابة ${i + 1}` }));

test('المستويات بتتوزّع من ٥ لـ٣٠', () => {
  const five = assignLevels(items(5), 5);
  assert.deepEqual(five, [5, 11, 18, 24, 30], 'نفس جدول المواصفة لخمس كروت');
  const thirty = assignLevels(items(30), 30);
  assert.equal(thirty.length, 30);
  assert.ok(thirty.every((l) => l >= 5 && l <= 30));
  assert.equal(new Set(thirty).size, 26, '٢٦ مستوى + ٤ تكرارات');
});

test('النقط = المستوى في الافتراضي', () => {
  assert.equal(pointsFor(5, 'level', 15), 5);
  assert.equal(pointsFor(30, 'level', 15), 30);
  assert.equal(pointsFor(7, 'count', 15), 15);
  assert.equal(pointsFor(7, 'flat', 15, 10), 10);
});

test('المستوى الجاي من الموديل بيتحترم', () => {
  const cards = normalizeCards([{ prompt: 'س', answer: 'ج', level: 30 }], { count: 5, cols: 2 });
  assert.equal(cards[0].level, 30);
  assert.equal(cards[0].points, 30);
});

test('اللعبة أوفلاين: مفيش أي طلب شبكة', () => {
  const html = buildCardsHtml({ title: 'كروت', mechanic: 'cards', settings: { count: 5, cols: 2 }, items: items(5) }, { subject: 'علوم', grade: 'الرابع الابتدائي' });
  const links = html.match(/(src|href)=["']https?:[^"']+/g) || [];
  assert.equal(links.length, 0, 'مفيش src/href خارجي');
  assert.match(html, /dir="rtl"/);
});

test('عدد الكروت والأعمدة بيدخلوا بصمة المواصفات', () => {
  const a = specFor('game', { gameType: 'cards', count: 15, cols: 3 });
  const b = specFor('game', { gameType: 'cards', count: 15, cols: 2 });
  assert.equal(a.cols, 3);
  assert.notEqual(specHash(a), specHash(b), 'الأعمدة بتغيّر البصمة');
  assert.equal(specFor('game', { gameType: 'mcq', count: 8 }).cols, undefined, 'الألعاب التانية مابتتأثرش');
  assert.equal(specHash(specFor('game', { gameType: 'mcq', count: 8 })), specHash(DEFAULT_SPECS.game));
});

test('أعداد الكروت والأعمدة المسموحة', () => {
  assert.deepEqual(CARDS_COUNTS, [5, 10, 15, 20, 25, 30]);
  assert.deepEqual(CARDS_COLUMNS, [2, 3, 4]);
});

test('الكرت بيفتح على السؤال والإجابة مخفية', () => {
  const html = buildCardsHtml({ title: 'ك', mechanic: 'cards', settings: { count: 5, cols: 2 }, items: items(5) }, {});
  assert.match(html, /\.face\.front\{transform:none\}/, 'وش السؤال هو الافتراضي');
  assert.match(html, /<div class="answer" id="mAnswer" hidden>/, 'الإجابة مخفية لحد الكشف');
  const reveal = html.slice(html.indexOf('function revealAnswer'));
  assert.ok(!/revealAnswer[\s\S]{0,300}classList\.add\('flipped'\)/.test(reveal), 'الكشف مابيقلبش الكرت');
});

test('الرهان اختياري وبيدخل البصمة لما يتفتح', () => {
  assert.equal(specFor('game', { gameType: 'cards', count: 15, cols: 3 }).bet, undefined, 'مقفول افتراضيًا');
  const on = specFor('game', { gameType: 'cards', count: 15, cols: 3, bet: 'choice' });
  assert.equal(on.bet, 'choice');
  assert.notEqual(specHash(on), specHash(specFor('game', { gameType: 'cards', count: 15, cols: 3 })));
  const html = buildCardsHtml({ title: 'ك', mechanic: 'cards', settings: { count: 5, cols: 2 }, items: items(5) }, {});
  assert.match(html, /"bet":"off"/, 'الافتراضي بلا رهان');
});

test('الرهان: الكرت بيفتح على وش الرهان، ومن غيره على السؤال', () => {
  const html = buildCardsHtml({ title: 'ك', mechanic: 'cards', settings: { count: 5, cols: 2, bet: 'choice' }, items: items(5) }, {});
  assert.match(html, /if\(D\.bet !== 'off'\) inner\.classList\.add\('flipped'\)/, 'الرهان قبل السؤال');
  assert.match(html, /document\.getElementById\('mBet'\)\.hidden = true/, 'وش الرهان بيتقفل بعد الاختيار');
  assert.match(html, /الكشف بيوري الإجابة على وش السؤال/, 'الكشف بيرجّع وش السؤال');
});
