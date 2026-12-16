import test from 'node:test';
import assert from 'node:assert/strict';
import { PACK_STEPS, runPackSteps, stepBody } from '../lib/pack.js';

// بديل للشبكة: بيسجّل كل نداء ويرجّع معرّف جديد لكل خطوة
function fakePost() {
  const seen = [];
  const post = async (step, body) => {
    seen.push({ kind: step.kind, body });
    return {
      id: `${step.kind}-${seen.length}`,
      prebuilt: false,
      provider: 'gemini',
    };
  };
  return { post, seen };
}

const base = { lesson: 'الكسور المتكافئة', subject: 'رياضيات', grade: 'الرابع الابتدائي', pack: 'pack-1' };

test('الحزمة كاملة: خمس خطوات، خمس نداءات، من غير أي force', async () => {
  const { post, seen } = fakePost();
  const { items, calls } = await runPackSteps({ base, post });
  assert.equal(calls.length, PACK_STEPS.length);
  assert.equal(seen.length, 5);
  for (const k of ['lesson', 'deck', 'exam', 'game', 'worksheet']) {
    assert.equal(items[k].status, 'ready');
  }
  assert.ok(calls.every((c) => c.body.force === undefined), 'مفيش force في التشغيل العادي');
});

test('تجديد مخرج واحد: نداء واحد بس، والباقي ما اتلمسش', async () => {
  const first = fakePost();
  const run1 = await runPackSteps({ base, post: first.post });
  const before = run1.items;

  const second = fakePost();
  const run2 = await runPackSteps({ base, items: before, post: second.post, only: ['exam'], force: true });

  assert.equal(run2.calls.length, 1);
  assert.equal(second.seen.length, 1);
  assert.equal(run2.calls[0].kind, 'exam');
  assert.equal(run2.calls[0].body.force, true);
  assert.equal(run2.calls[0].body.kind, 'exam');

  assert.notEqual(run2.items.exam.id, before.exam.id);
  assert.equal(run2.items.exam.status, 'ready');
  for (const k of ['lesson', 'deck', 'game', 'worksheet']) {
    assert.deepEqual(run2.items[k], before[k], `الخطوة ${k} اتغيرت وهي المفروض ما اتلمستش`);
  }
});

test('تجديد العرض بيروح لمسار العروض ومعاه معرّف خطة الدرس', async () => {
  const first = fakePost();
  const run1 = await runPackSteps({ base, post: first.post });
  const second = fakePost();
  const run2 = await runPackSteps({ base, items: run1.items, post: second.post, only: ['deck'], force: true });
  assert.equal(run2.calls.length, 1);
  assert.equal(run2.calls[0].endpoint, '/api/presentations');
  assert.equal(run2.calls[0].body.force, true);
  assert.equal(run2.calls[0].body.generationId, run1.items.lesson.id);
});

test('مفيش خطة درس؟ تجديد العرض بيقف مستني، ومن غير أي نداء', async () => {
  const { post, seen } = fakePost();
  const { items, calls } = await runPackSteps({ base, items: {}, post, only: ['deck'], force: true });
  assert.equal(calls.length, 0);
  assert.equal(seen.length, 0);
  assert.equal(items.deck.status, 'blocked');
});

test('الحصة خلصت في التجديد: الخطوة تفشل لوحدها والباقي ما بيتأثرش', async () => {
  const first = fakePost();
  const run1 = await runPackSteps({ base, post: first.post });
  const before = run1.items;
  const post = async () => { const e = new Error('خلصت حصة الذكاء الاصطناعي'); e.quota = true; throw e; };
  const run2 = await runPackSteps({ base, items: before, post, only: ['worksheet'], force: true });
  assert.equal(run2.calls.length, 1);
  assert.equal(run2.items.worksheet.status, 'failed');
  assert.equal(run2.items.worksheet.quota, true);
  for (const k of ['lesson', 'deck', 'exam', 'game']) {
    assert.deepEqual(run2.items[k], before[k]);
  }
});

test('«كمّل اللي ناقص» بيعيد المحاولة على الكل من غير force، فالجاهز بيتخدم مجانًا', async () => {
  const first = fakePost();
  const run1 = await runPackSteps({ base, post: first.post });
  const second = fakePost();
  const run2 = await runPackSteps({ base, items: run1.items, post: second.post });
  assert.equal(run2.calls.length, 5);
  assert.ok(run2.calls.every((c) => c.body.force === undefined));
});

test('stepBody: نفس المواصفات، وforce بيظهر بس لما يتطلب', () => {
  const exam = PACK_STEPS.find((s) => s.kind === 'exam');
  const plain = stepBody(exam, base);
  assert.equal(plain.kind, 'exam');
  assert.equal(plain.force, undefined);
  assert.equal(plain.inputs.mcq, 10);
  assert.equal(plain.inputs.pack, 'pack-1');
  const forced = stepBody(exam, base, { force: true });
  assert.equal(forced.force, true);
  assert.equal(forced.inputs.mcq, 10);
});
