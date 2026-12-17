import test from 'node:test';
import assert from 'node:assert/strict';
import { specFor, specHash, DEFAULT_SPECS, getPrepared } from '../lib/prebuild.js';
import { PACK_SPECS } from '../lib/pack.js';

test('specFor بترجّع الافتراضي لما الطلب ميبعتش حاجة', () => {
  assert.deepEqual(specFor('lesson', {}), { duration: 45, template: 'standard' });
  assert.deepEqual(specFor('exam', {}), { mcq: 10, tf: 5, essay: 2 });
  assert.deepEqual(specFor('game', {}), { count: 8, gameType: 'mcq' });
  assert.deepEqual(specFor('worksheet', {}), { count: 8 });
  assert.deepEqual(specFor('deck', {}), {});
});

test('طلب المعلم الافتراضي = بصمة المكتبة (صفر اختلاف)', () => {
  const fromPage = specFor('lesson', { duration: 45, template: 'standard', notes: '', templateSections: ['أ', 'ب'] });
  assert.equal(specHash(fromPage), specHash(DEFAULT_SPECS.lesson));
  const exam = specFor('exam', { mcq: 10, tf: 5, essay: 2, difficulty: { easy: 3 } });
  assert.equal(specHash(exam), specHash(DEFAULT_SPECS.exam), 'difficulty object مابيدخلش البصمة');
  const game = specFor('game', { count: 8, gameType: 'mcq' });
  assert.equal(specHash(game), specHash(DEFAULT_SPECS.game));
});

test('إعداد مختلف = بصمة مختلفة (التوليد بيتخصم)', () => {
  assert.notEqual(specHash(specFor('exam', { mcq: 20, tf: 5, essay: 2 })), specHash(DEFAULT_SPECS.exam));
  assert.notEqual(specHash(specFor('game', { count: 8, gameType: 'match' })), specHash(DEFAULT_SPECS.game));
  assert.notEqual(specHash(specFor('lesson', { duration: 60, template: 'standard' })), specHash(DEFAULT_SPECS.lesson));
});

test('الحزمة بتبعت نفس الافتراضي بالظبط', () => {
  for (const kind of ['lesson', 'exam', 'game', 'worksheet']) {
    assert.equal(specHash(PACK_SPECS[kind]), specHash(DEFAULT_SPECS[kind]), `الحزمة مختلفة عن المكتبة في ${kind}`);
  }
});

test('البصمات القديمة اتحوّلت في السكيما', () => {
  assert.equal(specHash(DEFAULT_SPECS.lesson), 'e03672a29696');
  assert.equal(specHash(DEFAULT_SPECS.game), 'c4d85cff8bb6');
  assert.equal(specHash({ count: 8 }), 'f5d6edfe0efd', 'بصمة اللعبة القديمة');
});

test('الحزمة الافتراضية بتطلب أي مواصفة، والمخصصة مطابقة صارمة', () => {
  const { DEFAULT_SPECS: D } = { DEFAULT_SPECS };
  const specOf = (inputs) => specHash(specFor('exam', inputs));
  const packDefault = specOf({ mcq: 10, tf: 5, essay: 2 }) === specHash(D.exam);
  assert.equal(packDefault, true, 'افتراضي الحزمة = افتراضي المكتبة');
  const custom = specOf({ mcq: 20, tf: 5, essay: 2 }) === specHash(D.exam);
  assert.equal(custom, false, 'إعداد مخصص مش افتراضي');
});

test('getPrepared بتبعت null لما الحزمة افتراضية (أي مواصفة)', async () => {
  let sent = null;
  const stub = { rpc: async (name, args) => { sent = args; return { data: { ok: true, payload: { title: 'x' }, spec: 'abc123' }, error: null }; } };
  const got = await getPrepared(stub, { curriculumId: 'c', lessonKey: 'k', kind: 'exam', hash: 'h', spec: null });
  assert.equal(sent.p_spec, null);
  assert.equal(got?.spec, 'abc123', 'المواصفات اللي اتحدمت بترجع مع المخرج');
});

test('سطر المكتبة بيقول العدد، وبيصرّح لو المواصفات مختلفة', async () => {
  const { servedLine } = await import('../lib/pack.js');
  assert.equal(servedLine({ served: { count: 12, unit: 'سؤال', differentSpec: false } }), 'من المكتبة · ١٢ سؤال');
  assert.match(servedLine({ served: { count: 12, unit: 'سؤال', differentSpec: true } }), /مش نفس الإعداد/);
  assert.equal(servedLine({}), null);
});

test('النداء المدموج شايل قواعد كل نوع زي ما هي', async () => {
  const { packPrompt } = await import('../lib/ai/prompts.js');
  const p = packPrompt({
    lesson: 'مناخ مصر', subject: 'دراسات اجتماعية', grade: 'الخامس الابتدائي',
    kinds: ['exam', 'worksheet', 'game'],
    specs: { mcq: 10, tf: 5, essay: 2, count: 8, gameType: 'mcq' },
    ctx: null,
  });
  assert.match(p.system, /--- exam ---/);
  assert.match(p.system, /--- worksheet ---/);
  assert.match(p.system, /--- game ---/);
  assert.match(p.system, /answer.*صح.*خطأ/s, 'قاعدة صح/خطأ لسه موجودة');
  assert.match(p.system, /hint/, 'قاعدة التلميح في الورقة لسه موجودة');
  assert.match(p.system, /howToPlay/, 'قاعدة إزاي تلعبها لسه موجودة');
  assert.match(p.system, /"exam", "worksheet", "game"/);
});
