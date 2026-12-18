import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseBoard, parseClues, showSpec, crosswordSpec } from '../lib/games/studio.js';
import { buildShowHtml, normalizeShow, SHOW_VALUES } from '../lib/games/gameshow-html.js';
import { buildCrossword, buildWordsHtml, normalizeWords } from '../lib/games/words-html.js';

// استوديو الألعاب: كل حاجة بتتبني بالكود من محتوى المعلم — صفر استدعاءات موديل.
// التستات دي بتغطي بناء لوحة المسابقات بأعداد فرق/فئات مختلفة، وقواعد
// حساب النقاط اللي جوه اللوحة، وحل الكلمات المتقاطعة.

const SAMPLE = [
  'جغرافيا | إيه أطول نهر في العالم؟ | نهر النيل',
  'جغرافيا | عاصمة مصر؟ | القاهرة',
  'العلوم | إيه أسرع كوكب؟ | عطارد',
  'العلوم | الحالات الثلاثة للمادة؟ | صلبة وسائلة وغازية',
  'الرياضيات | ٧ × ٨ = ؟ | ٥٦',
].join('\n');

test('قراءة لوحة الفئات: كل فئة بأسئلتها ودرجات متصاعدة', () => {
  const cats = parseBoard(SAMPLE);
  assert.equal(cats.length, 3);
  assert.deepEqual(cats.map((c) => c.name), ['جغرافيا', 'العلوم', 'الرياضيات']);
  assert.equal(cats[0].questions.length, 2);
  assert.equal(cats[0].questions[0].value, 100);
  assert.equal(cats[0].questions[1].value, 200);
  assert.equal(cats[0].questions[0].a, 'نهر النيل');
  // سطر ناقص (من غير إجابة) بيتشال بدل ما يعمل خلية فاضية
  assert.equal(parseBoard('فئة | سؤال بس').length, 0);
});

test('بناء اللوحة: ٢ فرق و٣ فئات، و٦ فرق و٦ فئات', () => {
  const small = buildShowHtml(showSpec({ title: 'صغيرة', categories: parseBoard(SAMPLE), teams: ['أ', 'ب'] }));
  assert.match(small, /"teams":\[\{"name":"أ"/);
  assert.match(small, /جغرافيا/);
  assert.match(small, /الرياضيات/);

  const manyCats = Array.from({ length: 6 }, (_, i) => ({ name: `فئة ${i + 1}`, questions: [{ q: `س${i}`, a: 'ج' }] }));
  const big = buildShowHtml(showSpec({ title: 'كبيرة', categories: manyCats, teams: ['١', '٢', '٣', '٤', '٥', '٦'] }));
  assert.match(big, /"teams":\[\{"name":"١".*"name":"٦"/s);
  for (let i = 1; i <= 6; i += 1) assert.ok(big.includes(`فئة ${i}`), `فئة ${i} ناقصة`);
});

test('اللوحة بتتملا ٣ فئات على الأقل حتى لو المعلم كتب أقل', () => {
  const cats = normalizeShow({ categories: [{ name: 'وحيدة', questions: [{ q: 'س', a: 'ج' }] }] });
  assert.ok(cats.length >= 3, 'لازم ٣ فئات على الأقل عشان اللوحة تبان لوحة');
});

test('الخلايا المضاعفة والقيم: القيمة بتتضاعف في الحساب', () => {
  const html = buildShowHtml(showSpec({ categories: parseBoard(SAMPLE), teams: ['أ', 'ب'], doubleTiles: 2 }));
  assert.match(html, /"doubleTiles":2/);
  // القيمة ×٢ بتتحسب في نفس مكان الحساب
  assert.match(html, /val=t\.value\*\(t\.double\?2:1\)/);
  assert.match(html, /if\(ok\)\{ team\.score\+=val; team\.correct\+\+; \}/);
  assert.deepEqual(SHOW_VALUES.slice(0, 4), [100, 200, 300, 400]);
});

test('قواعد الغلط: صفر نقاط / خصم / انتقال للفريق اللي بعده', () => {
  const zero = buildShowHtml(showSpec({ categories: parseBoard(SAMPLE), teams: ['أ', 'ب'], wrongPolicy: 'zero' }));
  assert.match(zero, /else if\(D\.wrongPolicy==='minus'\)/);
  assert.match(zero, /else if\(D\.wrongPolicy==='steal'\)\{ var nx=\(S\.turn\+1\)%S\.teams\.length; S\.teams\[nx\]\.score\+=val; \}/);
  const minus = buildShowHtml(showSpec({ categories: parseBoard(SAMPLE), teams: ['أ', 'ب'], wrongPolicy: 'minus' }));
  assert.match(minus, /"wrongPolicy":"minus"/);
});

test('الشاشة بتحتوي سكور بورد وشاشة فايز ومؤقّت', () => {
  const html = buildShowHtml(showSpec({ categories: parseBoard(SAMPLE), teams: ['أ', 'ب'], timerSec: 30 }));
  assert.match(html, /id="teams"/);
  assert.match(html, /id="vEnd"/);
  assert.match(html, /الفريق الفائز/);
  assert.match(html, /"timerSec":30/);
  assert.match(html, /function startTimer\(\)/);
});

test('قراءة الكلمات والمفاتيح', () => {
  const words = parseClues('البسط | الرقم اللي فوق\nالمقام | الرقم اللي تحت\nس | قصير أوي');
  assert.equal(words.length, 2, 'الكلمة القصيرة أوي بتتشال');
  assert.deepEqual(words[0], { word: 'البسط', clue: 'الرقم اللي فوق' });
});

test('حل الكلمات المتقاطعة: كل كلمة دخلت الشبكة حروفها موجودة في مكانها', () => {
  const words = normalizeWords({ words: [
    { word: 'البسط', clue: 'فوق' }, { word: 'المقام', clue: 'تحت' }, { word: 'المحيط', clue: 'حول' },
    { word: 'المساحة', clue: 'الطول × العرض' }, { word: 'الكسر', clue: 'جزء من كل' }, { word: 'الزاوية', clue: 'بين شعاعين' },
  ] });
  // مولّد أرقام ثابت عشان الشبكة تبقى قابلة للتكرار في التست
  let seed = 7;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const cross = buildCrossword(words, 15, rand);
  assert.ok(cross.placed.length >= 3, `دخل ${cross.placed.length} كلمة بس`);
  const map = new Map(cross.cells.map((c) => [`${c.r},${c.c}`, c.ch]));
  for (const p of cross.placed) {
    const chars = Array.from(p.word);
    for (let i = 0; i < chars.length; i += 1) {
      const r = p.dir === 'v' ? p.r + i : p.r;
      const c = p.dir === 'h' ? p.c - i : p.c;
      assert.equal(map.get(`${r},${c}`), chars[i], `حرف ${chars[i]} مش في مكانه في «${p.word}»`);
    }
  }
  // الشبكة مقصوصة على حدود الكلمات: مفيش صف أو عمود فاضي في الطرف
  assert.ok(cross.rows > 0 && cross.cols > 0);
});

test('المتقاطعة بتتبني من مواصفة الاستوديو وبتفتح على طول', () => {
  const spec = crosswordSpec({ title: 'متقاطعة', words: parseClues('البسط | فوق\nالمقام | تحت\nالمحيط | حول') });
  const html = buildWordsHtml(spec, {});
  assert.match(html, /"mode":"crossword"/);
  assert.match(html, /if\(D\.mode==='crossword'\)\{ startMode\('crossword'\); \}/);
  assert.match(html, /"cross":/);
});

test('مفيش أي استدعاء موديل في مسار الألعاب', () => {
  const files = [
    'app/(app)/games/quizshow/page.js',
    'app/(app)/games/crossword/page.js',
    'lib/games/studio.js',
    'lib/games/gameshow-html.js',
    'lib/games/words-html.js',
  ];
  for (const f of files) {
    const s = readFileSync(f, 'utf8');
    assert.doesNotMatch(s, /fetch\(['"`]\/api\//, `${f}: بينادي API`);
    assert.doesNotMatch(s, /runJSON|runChat|from '@\/lib\/ai'/, `${f}: بيستخدم الموديل`);
    assert.doesNotMatch(s, /https?:\/\/(?!www\.w3\.org)/, `${f}: بيمسك نت`);
  }
});
