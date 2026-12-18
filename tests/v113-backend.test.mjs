import test from 'node:test';
import assert from 'node:assert/strict';

import { maskStudentName, maskFileName, fileNameHasName, nameBandRect, stripBidi } from '../lib/grading/mask.js';
import { parseAnswerKey, parseAnswerSheet, localGrade, answerKind } from '../lib/grading/answer-sheet.js';
import { normalizeGradeOutput, percentOf } from '../lib/grading/parse.js';
import { papersToCsv } from '../lib/grading/csv.js';
import { buildManifest, totalSeconds, progressOf } from '../lib/video/slides.js';
import { buildAss, renderArgs, totalFromDurations } from '../lib/video/ass.js';
import { pcmToWav } from '../lib/video/tts.js';
import { wavDurationMs } from '../lib/video/assemble.js';
import { itemHash, looksPublishable, cardOf, cleanTitle } from '../lib/library/items.js';
import { renderItemPage, bodyHtml } from '../lib/library/render-html.js';

// ---------------- إخفاء الاسم ----------------
test('الاسم بيتشال من سطر «الاسم:» و«اسم الطالب:»', () => {
  const t = 'اسم الطالب: احمد محمود علي\nالمدرسة: النور\nالاسم : سارة ابراهيم';
  const m = maskStudentName(t);
  assert.equal(m.hits, 2);
  assert.ok(!m.text.includes('احمد'));
  assert.ok(!m.text.includes('سارة'));
  assert.ok(m.text.includes('طالب'));
  assert.ok(m.text.includes('النور'), 'باقي السطور ما تتلمسش');
});

test('اسم في أول سطر لوحده بيتشال', () => {
  const m = maskStudentName('محمد سيد عبد الله\n١) ب\n٢) أ');
  assert.equal(m.hits, 1);
  assert.ok(!m.text.includes('محمد'));
});

test('سطر فيه أرقام أو علامات مش بيتحسب اسم', () => {
  assert.equal(maskStudentName('الصف الخامس ١\nالاسم: ٢٠٢٦').hits, 0);
  assert.equal(maskStudentName('الاسم: ب').hits, 0, 'حرف واحد مش اسم');
});

test('محارف الاتجاه من PDF بتتشال قبل التحليل', () => {
  const raw = '\u202Bاسم الطالب\u202A : \u202Cاحمد محمود علي\u202C';
  const m = maskStudentName(raw);
  assert.equal(m.hits, 1);
  assert.ok(!m.text.includes('\u202B'));
  assert.equal(stripBidi('أ\u200Fب').length, 2);
});

test('اسم الملف بيتقنّع، والكشف عن اسم في اسم الملف شغال', () => {
  assert.equal(maskFileName('احمد محمود علي.pdf', 3), 'ورقة 3.pdf');
  assert.equal(maskFileName('scan_001.jpg', 1), 'ورقة 1.jpg');
  assert.equal(fileNameHasName('احمد محمود علي.pdf'), true);
  assert.equal(fileNameHasName('ورقة_امتحان_رياضيات.pdf'), false);
});

test('شريط الاسم في الصورة: أعلى الصورة وبعرض كامل', () => {
  const r = nameBandRect(1240, 1754);
  assert.equal(r.x, 0);
  assert.equal(r.y, 0);
  assert.equal(r.width, 1240);
  assert.ok(r.height > 100 && r.height < 400);
  assert.equal(nameBandRect(0, 0).height, 24, 'صورة غريبة ما تكسرش');
});

// ---------------- تصحيح محلي ----------------
test('نموذج الإجابة بيتقرا بالعربي والإنجليزي', () => {
  const key = parseAnswerKey('١) ب\n2) صح\n3. 25\n٤) الإجابة: ج');
  assert.equal(key.length, 4);
  assert.deepEqual(key.map((k) => k.q), [1, 2, 3, 4]);
  assert.equal(key[0].answer, 'ب');
  assert.equal(key[2].answer, '25');
});

test('ورقة الطالب بتتقرا بالشكلين: «الإجابة: ب» و«١) ب»', () => {
  const printed = parseAnswerSheet('١) سؤال طويل هنا؟\nالإجابة: ب\n٢) سؤال تاني؟\nالإجابة: صح');
  assert.deepEqual(printed, [{ q: 1, given: 'ب' }, { q: 2, given: 'صح' }]);
  const inline = parseAnswerSheet('1) ب\n2) ج\n3) د');
  assert.equal(inline.length, 3);
  assert.equal(inline[2].given, 'د');
});

test('استخراج PDF بيحط الرقم قبل النقطتين — بنلمّه', () => {
  const sheet = parseAnswerSheet(' )٦ كام محافظة؟\nاإلجابة٢٥ :');
  assert.deepEqual(sheet, [{ q: 6, given: '٢٥' }]);
});

test('أنواع الإجابات', () => {
  assert.equal(answerKind('ب'), 'choice');
  assert.equal(answerKind('صح'), 'boolean');
  assert.equal(answerKind('٢٥'), 'number');
  assert.equal(answerKind('المناخ فترة طويلة'), 'short');
  assert.equal(answerKind('اشرح أسباب تغير المناخ في مصر بالتفصيل مع الأمثلة'), 'long');
});

test('التصحيح المحلي بيدي درجة لكل سؤال', () => {
  const key = parseAnswerKey('١) ب\n٢) أ\n٣) صح\n٤) ٢٥');
  const sheet = parseAnswerSheet('١) ب\n٢) ج\n٣) صح\n٤) ٣٠');
  const g = localGrade({ key, sheet });
  assert.equal(g.maxScore, 4);
  assert.equal(g.score, 2);
  assert.deepEqual(g.answers.map((a) => a.verdict), ['correct', 'wrong', 'correct', 'wrong']);
});

test('السؤال اللي مش متجاوب = missing بصفر درجة', () => {
  const key = parseAnswerKey('١) ب\n٢) أ');
  const g = localGrade({ key, sheet: parseAnswerSheet('١) ب') });
  assert.equal(g.score, 1);
  assert.equal(g.answers[1].verdict, 'missing');
});

test('نموذج فيه سؤال مقالي مايتصححش محليًا', () => {
  const key = parseAnswerKey('١) اشرح أسباب تغير المناخ في مصر بالتفصيل مع الأمثلة\n٢) ب');
  assert.equal(localGrade({ key, sheet: [] }), null);
});

test('إجابة نصية قريبة بتاخد نص درجة', () => {
  const key = parseAnswerKey('١) القرب من البحر المتوسط');
  const g = localGrade({ key, sheet: parseAnswerSheet('١) القرب من البحر') });
  assert.equal(g.answers[0].verdict, 'partial');
  assert.equal(g.score, 0.5);
});

// ---------------- تطبيع مخرج الموديل ----------------
test('درجة الموديل بتتحسب من الأسئلة، والمجموع بيتظبط', () => {
  const out = normalizeGradeOutput({
    readable: true,
    answers: [
      { q: 1, verdict: 'صح', given: 'ب' },
      { q: 2, verdict: 'غلط', given: 'أ' },
      { q: 3, verdict: 'partial', given: 'نص' },
      { q: 4, verdict: 'correct', points: 9 },   // الموديل بيزوّد: بيتقص
    ],
    score: 99, total: 99,
  }, { totalQuestions: 5 });
  assert.equal(out.maxScore, 5);
  assert.equal(out.score, 2.5);
  assert.equal(out.percent, 50);
  assert.equal(out.answers[3].points, 1);
  assert.equal(out.answers[4].verdict, 'missing', 'السؤال الناقص بيتحسب مش متجاوب');
  assert.equal(percentOf(0, 0), null);
});

test('ورقة مش مقروءة بتفضل readable=false', () => {
  const out = normalizeGradeOutput({ readable: false, answers: [], comment: 'الصورة مهزوزة' }, { totalQuestions: 3 });
  assert.equal(out.readable, false);
  assert.equal(out.score, 0);
  assert.equal(out.answers.length, 3);
});

// ---------------- CSV ----------------
test('CSV: BOM وCRLF وعمود لكل سؤال', () => {
  const csv = papersToCsv({
    title: 'امتحان',
    papers: [
      { label: 'ورقة 1', score: 2, maxScore: 3, answers: [{ q: 1, points: 1 }, { q: 2, points: 1 }, { q: 3, points: 0 }], comment: 'تمام' },
      { label: 'ورقة 2', error: 'مش مقروءة' },
    ],
  });
  assert.ok(csv.startsWith('\uFEFF'), 'BOM عشان إكسل يقرا العربي');
  assert.ok(csv.includes('\r\n'));
  const lines = csv.split('\r\n').filter(Boolean);
  assert.ok(lines[0].includes('س 3'));
  assert.ok(lines[1].includes('ورقة 1'));
  assert.ok(lines[2].includes('مش مقروءة'));
  assert.ok(lines[lines.length - 1].includes('المتوسط'));
});

test('CSV: الفاصلة والاقتباس جوه النص ما يكسرش الأعمدة', () => {
  const csv = papersToCsv({ papers: [{ label: 'ورقة "أ"', score: 1, maxScore: 1, comment: 'صح, كويس' }] });
  assert.ok(csv.includes('"صح, كويس"'));
  assert.ok(csv.includes('"ورقة ""أ"""'));
});

// ---------------- الفيديو ----------------
const slides = [
  { kind: 'cover', title: 'مناخ مصر', narration: 'أهلاً بيكم' },
  { kind: 'content', title: 'الفرق بين المناخ والطقس', points: ['الطقس يومي', 'المناخ طويل'], narration: 'الطقس حالة الجو في يوم، والمناخ متوسط طويل المدى.', page: 12 },
];

test('manifest: سلايد لكل نص، والمدة متوقعة', () => {
  const m = buildManifest(slides, { subject: 'دراسات', grade: 'خامسة' });
  assert.equal(m.length, 2);
  assert.equal(m[1].page, 12);
  assert.ok(m[1].expectedSeconds > 2);
  assert.ok(totalSeconds(m) > 4);
  assert.equal(buildManifest([{ title: '', narration: '' }]).length, 0);
});

test('progress: ١٠٪ بداية و٨٥٪ سقف قبل التركيب', () => {
  assert.equal(progressOf(0, 10), 10);
  assert.equal(progressOf(10, 10), 85);
  assert.equal(progressOf(5, 0), 0);
});

test('ASS: توقيت كل سلايد + فواصل + تنظيف الأقواس', () => {
  const m = buildManifest([{ kind: 'cover', title: 'درس {مهم}', narration: 'أهلاً' }, { kind: 'content', title: 'عنوان', points: ['نقطة'], narration: 'شرح' }]);
  const ass = buildAss({ manifest: m, durations: [2, 3], meta: { subject: 'دراسات' } });
  assert.ok(ass.includes('[Script Info]'));
  assert.ok(ass.includes('Dialogue: 0,0:00:00.00,0:00:02.00'));
  assert.ok(ass.includes('0:00:02.28'), 'السلايد التانية بتبدأ بعد الفاصل');
  assert.ok(ass.includes('(مهم)'), 'الأقواس المعقوفة بتتنضف');
  assert.ok(!ass.includes('{مهم}'));
  assert.equal(totalFromDurations(m, [2, 3]), 5.3);
});

test('ffmpeg args: h264 + aac + 1280×720', () => {
  const args = renderArgs({ assPath: '/tmp/a.ass', audioPath: '/tmp/a.wav', outPath: '/tmp/o.mp4', seconds: 12 });
  const s = args.join(' ');
  assert.ok(s.includes('libx264'));
  assert.ok(s.includes('aac'));
  assert.ok(s.includes('s=1280x720'));
  assert.ok(s.includes('-t 12'));
});

test('pcmToWav: الهيدر صح والمدة بتتقري منه', () => {
  const pcm = Buffer.alloc(24000 * 2 * 2); // ٢ ثانية، 24kHz، 16bit، mono
  const wav = pcmToWav(pcm);
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
  assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
  assert.equal(wav.readUInt32LE(24), 24000);
  assert.equal(wavDurationMs(wav), 2000);
});

// ---------------- المكتبة ----------------
test('بصمة العنصر ثابتة وبتتغير مع المحتوى', () => {
  const a = itemHash({ kind: 'lesson', title: 'مناخ', output: { steps: [1] } });
  const b = itemHash({ kind: 'lesson', title: 'مناخ', output: { steps: [1] } });
  const c = itemHash({ kind: 'lesson', title: 'مناخ', output: { steps: [2] } });
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.equal(a.length, 32);
});

test('العمل الفاضي مايتنشرش', () => {
  assert.equal(looksPublishable('lesson', {}, null).ok, false);
  assert.equal(looksPublishable('lesson', { objectives: ['هدف'] }).ok, true);
  assert.equal(looksPublishable('weird', { objectives: ['هدف'] }).ok, false);
  assert.equal(looksPublishable('game', {}, '<html></html>').ok, true);
});

test('كارت المكتبة بيعرض اسم «معلم أُفُق» افتراضيًا', () => {
  const c = cardOf({ id: 'x', kind: 'game', title: 'لعبة', game_type: 'quiz', downloads: 3, mine: true });
  assert.equal(c.author, 'معلم أُفُق');
  assert.equal(c.kindAr, 'لعبة');
  assert.equal(c.gameTypeAr, 'اختيار من متعدد');
  assert.equal(c.mine, true);
  assert.equal(cleanTitle('   ', 'افتراضي'), 'افتراضي');
});

test('صفحة العرض العامة فيها العنوان وRTL والمحتوى', () => {
  const html = renderItemPage({ item: { title: 'مناخ مصر', kind: 'lesson', subject: 'دراسات', grade: 'خامسة', payload: { objectives: ['يعرف المناخ'], steps: [{ title: 'تهيئة', minutes: 5 }] } }, kindAr: 'تحضير درس' });
  assert.ok(html.includes('dir="rtl"'));
  assert.ok(html.includes('مناخ مصر'));
  assert.ok(html.includes('يعرف المناخ'));
  assert.ok(html.includes('تهيئة'));
  assert.ok(bodyHtml('exam', { questions: [{ text: 'س', options: ['أ', 'ب'], answer: 'ب' }] }).includes('الإجابة'));
});
