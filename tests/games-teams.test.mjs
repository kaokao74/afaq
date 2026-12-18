import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeTeams, emptyScores, addPoints, nextTurn, winnersOf, winnerLabel, pointsFor, TEAM_COLORS } from '../lib/games/teams.js';

// فرق الألعاب: ٢–٦ فرق، نقاط بتتحرك، وفايز في الآخر — كله بالكود.

test('الفرق: ٢ على الأقل و٦ على الأكثر وأسماء فاضية بتتشال', () => {
  assert.equal(normalizeTeams([]).length, 2, 'أقل من ٢ بنكمّل افتراضي');
  assert.equal(normalizeTeams(['أ']).length, 2);
  assert.equal(normalizeTeams(['أ', 'ب', 'ج', 'د', 'هـ', 'و', 'ز', 'ح']).length, 6, 'أكتر من ٦ بيتقص');
  assert.deepEqual(normalizeTeams([' نسور النيل ', '']).map((t) => t.name), ['نسور النيل', 'الفريق الثاني']);
  assert.equal(normalizeTeams(['أ', 'ب'])[0].color, TEAM_COLORS[0]);
});

test('النقاط: بتتضاف للفريق الصح ومابتنقلش على غيره', () => {
  let scores = emptyScores(['أ', 'ب', 'ج']);
  scores = addPoints(scores, 1, 30);
  scores = addPoints(scores, 1, 20);
  assert.deepEqual(scores, [0, 50, 0]);
  assert.deepEqual(addPoints(scores, 9, 10), scores, 'دور غلط مابيغيّرش حاجة');
  assert.deepEqual(addPoints(scores, 0, 'x'), scores, 'نقاط مش رقم مابتتضافش');
});

test('الدور بيلف على كل الفرق ويرجع للأول', () => {
  assert.equal(nextTurn(0, 4), 1);
  assert.equal(nextTurn(3, 4), 0);
  assert.equal(nextTurn(0, 1), 0);
});

test('الفايز: أعلى نتيجة، والتعادل بيتقال صريح', () => {
  assert.deepEqual(winnersOf([10, 30, 20]), { best: 30, indexes: [1] });
  const tie = winnersOf([20, 20, 5]);
  assert.deepEqual(tie.indexes, [0, 1]);
  const label = winnerLabel(['أ', 'ب', 'ج'], [20, 20, 5]);
  assert.match(label.title, /تعادل/);
  assert.deepEqual(label.names, ['أ', 'ب']);
  assert.deepEqual(label.indexes, [0, 1], 'الواجهة بتحتاج indexes عشان تحدّد الفريق الفايز');
  assert.equal(winnerLabel(['أ', 'ب'], [0, 40]).title, 'الفريق الفائز: ب');
});

test('نقاط السؤال: قيمة العنصر لو موجودة وإلا الافتراضي', () => {
  assert.equal(pointsFor({ points: 25 }, { points: 10 }), 25);
  assert.equal(pointsFor({}, { points: 10 }), 10);
  assert.equal(pointsFor({}, {}), 10);
});

test('الواجهة بتربط الفرق في كل الأنواع السبعة اللي بتعدي على المشغّل', () => {
  const s = readFileSync('components/GamePlayer.js', 'utf8');
  assert.match(s, /normalizeTeams/);
  assert.match(s, /addPoints\(sc, turn, pointsFor\(current, round\.settings\)\)/);
  assert.match(s, /boardDone/);
  for (const m of ['match', 'memory']) {
    assert.match(s, new RegExp(`<${m === 'match' ? 'MatchGame' : 'MemoryGame'} key=`), `${m} مش مربوط بدور الفريق`);
  }
  assert.match(s, /gp-teams/, 'شريط الفرق مش موجود');
  assert.match(s, /winnerLabel/, 'شاشة الفايز مش موجودة');
  assert.match(s, /requestFullscreen/, 'ملء الشاشة مش موجود');
  assert.match(s, /e\.key === 'f' \|\| e\.key === 'F'/, 'اختصار F مش موجود');
});

test('غرفة الهروب فيها فرق وسكور وفايز', () => {
  const s = readFileSync('lib/games/escape-html.js', 'utf8');
  assert.match(s, /teams: \(Array\.isArray\(s\.teams\)/);
  assert.match(s, /function paintTeams\(\)/);
  assert.match(s, /S\.teams\[S\.turn\]\.score \+= \(D\.points\|\|100\)/);
  assert.match(s, /teamWinner/);
  assert.match(s, /الفريق الفائز/);
});

test('صفر استدعاء موديل في مسار الألعاب كله', () => {
  for (const f of ['components/GamePlayer.js', 'lib/games/teams.js', 'lib/games/escape-html.js', 'lib/games/cards-html.js']) {
    const s = readFileSync(f, 'utf8');
    assert.doesNotMatch(s, /fetch\(['"`]\/api\//, `${f}: بينادي API`);
    assert.doesNotMatch(s, /runJSON|runChat|from '@\/lib\/ai'/, `${f}: بيستخدم الموديل`);
  }
});
