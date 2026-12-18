import test from 'node:test';
import assert from 'node:assert/strict';
import { lessonPageRange } from '../lib/data/lesson-pages.js';
import { verifyCitations, applyPageFixes } from '../lib/quality-checks.js';
import * as P from '../lib/ai/prompts.js';

// دمج شغل فريق الـAI: مدى صفحات الدرس + بوابة الاستشهاد + برومبتات نسخة ٢

test('مدى صفحات الدرس من خريطة المناهج', () => {
  const r = lessonPageRange('لغة عربية', 'الأول', 'آداب الفصل');
  assert.ok(Array.isArray(r) && r.length === 2, 'المدى مش راجع');
  assert.equal(r[0], 5);
  assert.ok(r[1] >= r[0]);
  assert.equal(lessonPageRange('لغة عربية', 'الأول', 'درس مش موجود خالص'), null);
  const big = lessonPageRange('لغة عربية', 'الأول', 'التهيئة');
  assert.ok(big[1] - big[0] <= 14, 'المدى أوسع من الحد');
});

test('بوابة الاستشهاد بتشيل العنصر اللي صفحته مش فيها كلامه', () => {
  const pages = [
    { page_number: 5, content: 'آداب الفصل نحافظ على نظافة الفصل دايما ونستأذن قبل الكلام' },
    { page_number: 6, content: 'التهيئة نراجع ما تعلمناه في الحصة السابقة مع بعض' },
  ];
  const output = {
    questions: [
      { text: 'نحافظ على نظافة الفصل دايما', page: 5, evidence: 'نحافظ على نظافة الفصل دايما' },
      { text: 'البراكين بتقذف حمم سخنة جدا', page: 6, evidence: 'البراكين بتقذف حمم سخنة جدا' },
    ],
  };
  const cit = verifyCitations(output, pages);
  assert.equal(cit.bad.length, 1, `المتوقع عنصر واحد بايظ، طلع ${cit.bad.length}`);
  const fixed = applyPageFixes(output, cit.bad, cit.bad.map((_, i) => ({ index: i + 1, page: null })));
  assert.equal(fixed.dropped.questions.length, 1, 'العنصر البايظ ماتشالش');
  assert.equal(fixed.dropped.questions[0].page, 5, 'العنصر الصح اتشال بالغلط');
});

test('برومبتات نسخة ٢: نفس الدوال القديمة + الجديدة', () => {
  const old = ['chatPrompt', 'lessonPrompt', 'examPrompt', 'bankPrompt', 'prepPrompt', 'gradePrompt',
    'storyPrompt', 'gamePrompt', 'packPrompt', 'worksheetPrompt', 'simplifyPrompt',
    'videoSummaryPrompt', 'slidesPrompt', 'teachingScriptPrompt', 'fileChatPrompt',
    'examTopUpPrompt', 'rewriteNumbersPrompt'];
  for (const fn of old) assert.equal(typeof P[fn], 'function', `${fn} اختفت`);
  for (const fn of ['verifyPrompt', 'pageRepairPrompt', 'gradeGuide', 'subjectBlock']) {
    assert.equal(typeof P[fn], 'function', `${fn} الجديدة مش موجودة`);
  }
  const p = P.packPrompt({ lesson: 'الكسور', subject: 'رياضيات', grade: 'الرابع الابتدائي', kinds: ['exam'] });
  assert.ok(p && typeof p.user === 'string' && p.user.length > 100, 'البرومبت بيتولد');
});

test('مسار التصحيح القديم بيشيل الاسم قبل الموديل', async () => {
  const { readFileSync } = await import('node:fs');
  const route = readFileSync('app/api/grade/route.js', 'utf8');
  assert.match(route, /maskStudentName/, 'اسم الطالب مش بيتشال من النص');
  assert.match(route, /maskFileName/, 'اسم الملف مش بيتشال');
  assert.match(route, /fileName: safeName/, 'الموديل بياخد الاسم الأصلي');
  assert.match(route, /fileName: name,/, 'المعلم لازم يشوف الاسم الحقيقي في النتيجة');
});

test('SRC_V معرّف في مسار التوليد (كان بيوقع ReferenceError)', async () => {
  const { readFileSync } = await import('node:fs');
  const route = readFileSync('app/api/generate/route.js', 'utf8');
  assert.match(route, /const SRC_V\s*=/, 'SRC_V مستخدم ومش معرّف');
});

test('الوضع التجريبي: المستند بيتحوّل لشكل صالح واللعبة فيها أسئلة', async () => {
  const { demoOutput } = await import('../lib/ai/demo.js');
  const { normalizeDoc } = await import('../lib/docs.js');
  const doc = demoOutput('doc', { lesson: 'السياحة في مصر' });
  const norm = normalizeDoc(doc, 'quick', { lesson: 'السياحة في مصر' });
  assert.ok(norm && norm.sections.length >= 2, 'المستند التجريبي بيرجّع null');
  const g = demoOutput('game', { lesson: 'الكسور', gameType: 'match', count: 6 });
  assert.ok((g.questions || []).length >= 4, 'لعبة المطابقة من غير أسئلة');
  const g2 = demoOutput('game', { lesson: 'الكسور', gameType: 'mcq', count: 8 });
  assert.ok((g2.questions || []).length >= 4, 'لعبة الاختيار من متعدد من غير أسئلة');
});

test('الوضع التجريبي: أسئلة اللعبة إجابتها نص من الاختيارات', async () => {
  const { demoOutput } = await import('../lib/ai/demo.js');
  const g = demoOutput('game', { lesson: 'الكسور', gameType: 'mcq', count: 8 });
  assert.equal(g.questions.length, 8);
  for (const q of g.questions) {
    assert.ok(Array.isArray(q.options) && q.options.length >= 2, 'سؤال من غير اختيارات');
    assert.equal(typeof q.answer, 'string', 'الإجابة رقم مش نص');
    assert.ok(q.options.includes(q.answer), 'الإجابة مش من الاختيارات');
  }
  const m = demoOutput('game', { lesson: 'الكسور', gameType: 'match', count: 6 });
  for (const q of m.questions) {
    assert.equal(typeof q.answer, 'string');
    assert.ok(q.options.includes(q.answer));
  }
});

test('بوابة الاستشهاد مش بتتطبق على الوضع التجريبي، والورقة الفاضية خطأ مش 200', async () => {
  const { readFileSync } = await import('node:fs');
  const route = readFileSync('app/api/generate/route.js', 'utf8');
  assert.match(route, /result\.demo === true \? \{ bad: \[\]/, 'البوابة لسه بتشيل أسئلة الوضع التجريبي');
  assert.match(route, /reason: 'empty_output'/, 'مفيش فحص فراغ بعد البوابة');
});

test('الوضع التجريبي: البنك واللعبة بيعدّوا من غير ما يتشالوا كتكرار', async () => {
  const { demoOutput } = await import('../lib/ai/demo.js');
  const { normalizeBank } = await import('../lib/question-bank.js');
  const g = demoOutput('game', { lesson: 'السياحة في مصر', gameType: 'mcq', count: 8 });
  const nb = normalizeBank(g, { count: 8 });
  assert.equal((nb.questions || []).length, 8, `اللعبة: ${(nb.questions || []).length} من 8`);
  const b = demoOutput('bank', { lesson: 'السياحة في مصر', count: 12 });
  const nb2 = normalizeBank(b, { count: 12 });
  assert.ok((nb2.questions || []).length >= 8, `البنك: ${(nb2.questions || []).length} من 12`);
  const m = demoOutput('game', { lesson: 'الكسور', gameType: 'match', count: 6 });
  assert.ok(m.pairs.length >= 4 && m.questions.length >= 4, 'المطابقة من غير أزواج/أسئلة');
});

test('البنك ما بيرجّعش ورقة فاضية: لازم عناصر صالحة فعلًا', async () => {
  const { readFileSync } = await import('node:fs');
  const route = readFileSync('app/api/generate/route.js', 'utf8');
  assert.match(route, /fromBank\.complete && Array\.isArray\(fromBank\.questions\) && fromBank\.questions\.length/, 'بنك الامتحان مش بيتأكد من الأسئلة');
  assert.match(route, /fromBank\.complete && Array\.isArray\(fromBank\.items\) && fromBank\.items\.length/, 'بنك اللعبة مش بيتأكد من العناصر');
  assert.match(route, /البنك فاضي للدرس ده/, 'مفيش تخطي لبنك فاضي');
});

test('لعبة mcq: أسئلة القالب بتفضل بعد فحص الأرقام (كانت بتتفضّى كلها)', async () => {
  const { demoOutput } = await import('../lib/ai/demo.js');
  const { checkNumbers } = await import('../lib/number-check.js');
  const g = demoOutput('game', { gameType: 'mcq', count: 8, lesson: 'الكسور' });
  assert.equal(g.questions.length, 8);
  assert.ok(g.questions.every((q) => typeof q.text === 'string' && q.text.trim()), 'السؤال لازم يكون في text');
  const after = checkNumbers(g).output;
  assert.equal(after.questions.length, 8, 'فحص الأرقام مابيشيلش أسئلة اللعبة');
  const m = demoOutput('game', { gameType: 'match', count: 6, lesson: 'الكسور' });
  const afterM = checkNumbers(m).output;
  assert.equal(afterM.questions.length, 6, 'لعبة المطابقة كمان أسئلتها بتفضل');
});

test('game-html بيقرا نص السؤال من text أو q', async () => {
  const { buildGameHtml } = await import('../lib/game-html.js');
  const html = buildGameHtml({ title: 'لعبة', type: 'mcq', questions: [{ text: 'سؤال من text', options: ['أ', 'ب'], answer: 'ب' }] }, { subject: 'رياضيات', grade: '٣' });
  assert.match(html, /سؤال من text/, 'نص السؤال لازم يوصل للصفحة');
  assert.match(html, /"answer":1/, 'الإجابة النصية بتتحول لرقم الاختيار');
});
