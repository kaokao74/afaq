import test from 'node:test';
import assert from 'node:assert/strict';
import { PACK_STEPS, PACK_KINDS, PACK_SPECS, stepBody, canRun, isCachedResult, stepOutcome, packSummary, summaryLine } from '../lib/pack.js';

test('الحزمة خمسة مخرجات بالترتيب', () => {
  assert.deepEqual(PACK_KINDS, ['lesson', 'deck', 'exam', 'game', 'worksheet']);
  assert.equal(PACK_STEPS.length, 5);
});

test('العرض مبيتنفذش قبل خطة الدرس', () => {
  const deck = PACK_STEPS.find((s) => s.kind === 'deck');
  assert.equal(canRun(deck, {}), false);
  assert.equal(canRun(deck, { lesson: { status: 'ready', id: 'g1' } }), true);
  const exam = PACK_STEPS.find((s) => s.kind === 'exam');
  assert.equal(canRun(exam, {}), true);
});

test('جسم الطلب: العرض بياخد رقم الدرس، والباقي بياخد المدخلات والمواصفات', () => {
  const base = { lesson: 'الكسور', subject: 'رياضيات', grade: 'الرابع', curriculumId: 'c1', pack: 'p1', lessonGenerationId: 'g1' };
  const deck = stepBody(PACK_STEPS.find((s) => s.kind === 'deck'), base);
  assert.deepEqual(deck, { generationId: 'g1' });
  const exam = stepBody(PACK_STEPS.find((s) => s.kind === 'exam'), base);
  assert.equal(exam.kind, 'exam');
  assert.equal(exam.inputs.pack, 'p1');
  assert.equal(exam.inputs.mcq, PACK_SPECS.exam.mcq);
  assert.equal(exam.inputs.lesson, 'الكسور');
});

test('الجاهز من المخزن بيتحسب مجاني والجديد لأ', () => {
  assert.equal(isCachedResult('exam', { prebuilt: true, provider: 'prebuilt' }), true);
  assert.equal(isCachedResult('exam', { prebuilt: false, provider: 'gemini' }), false);
  assert.equal(isCachedResult('deck', { cached: true }), true);
  assert.equal(isCachedResult('deck', { cached: false, prebuilt: false }), false);
  assert.equal(isCachedResult('deck', null), false);
});

test('حالة الخطوة من رد الـAPI', () => {
  const step = PACK_STEPS[0];
  assert.equal(stepOutcome(step, null).status, 'failed');
  const ok = stepOutcome(step, { id: 'g9', prebuilt: true });
  assert.equal(ok.status, 'ready');
  assert.equal(ok.cached, true);
  assert.equal(ok.id, 'g9');
});

test('ملخص الحزمة والسطر اللي المعلم بيشوفه', () => {
  const sum = packSummary({
    lesson: { status: 'ready', cached: true },
    exam: { status: 'ready', cached: false },
    game: { status: 'blocked' },
    deck: { status: 'failed' },
  });
  assert.equal(sum.ready, 2);
  assert.equal(sum.cached, 1);
  assert.equal(sum.fresh, 1);
  assert.equal(sum.blocked, 1);
  assert.equal(sum.failed, 1);
  const line = summaryLine(sum);
  assert.match(line, /جاهز ٢ من إجمالي ٥/);
  assert.match(line, /محفوظ \(مجانًا\)/);
});
