import test from 'node:test';
import assert from 'node:assert/strict';
import { runJSON, geminiModels } from '../lib/ai/index.js';

// مشكلة الـ503 الحقيقية: موديل مجاني بيرجّع 429 أو 503 في اللحظة الغلط.
// المطلوب: محاولة تانية بعد انتظار، وبعدها موديل بديل مجاني، وبعدها بس فشل.

const realFetch = globalThis.fetch;

const okBody = (text) => ({
  candidates: [{ content: { parts: [{ text }] }, finishReason: 'STOP' }],
});

function stubFetch(handler) {
  const calls = [];
  globalThis.fetch = async (url, opts) => {
    calls.push(String(url));
    return handler(String(url), opts, calls.length);
  };
  return calls;
}

function res(status, payload) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
    text: async () => (typeof payload === 'string' ? payload : JSON.stringify(payload)),
  };
}

test('موديلات Gemini: الأساسي ثم بديلان مجانيان، ومن غير تكرار', () => {
  const list = geminiModels();
  assert.ok(list.length >= 2, 'لازم يبقى فيه بديل');
  assert.equal(new Set(list).size, list.length, 'فيه موديل مكرر');
  assert.equal(list[0], process.env.GEMINI_MODEL || 'gemini-4-hydrogen');
});

test('429 على الموديل الأول: بينقل لموديل تاني بدل ما يفشل', async (t) => {
  t.after(() => { globalThis.fetch = realFetch; });
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.LLM_PROVIDER = 'gemini';
  const calls = stubFetch((url) => {
    if (url.includes('gemini-4-hydrogen')) return res(429, { error: { message: 'RESOURCE_EXHAUSTED quota' } });
    return res(200, okBody('{"title":"خطة درس"}'));
  });
  const r = await runJSON({ kind: 'lesson', prompt: 'اكتب خطة', params: { lesson: 'الكسور' } });
  assert.equal(r.provider, 'gemini');
  assert.notEqual(r.model, 'gemini-4-hydrogen', 'كان المفروض يجرّب موديل تاني');
  assert.equal(r.demo, undefined, 'ده مخرج حقيقي مش تجريبي');
  assert.equal(r.data.title, 'خطة درس');
  assert.ok(calls.some((u) => u.includes('gemini-3.8-flash')), 'البديل ماتجربش');
});

test('500 مؤقت: بيستنى ويعيد المحاولة على نفس الموديل وينجح', async (t) => {
  t.after(() => { globalThis.fetch = realFetch; });
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.LLM_PROVIDER = 'gemini';
  let first = true;
  stubFetch(() => {
    if (first) { first = false; return res(500, { error: { message: 'backend error' } }); }
    return res(200, okBody('{"title":"نجحت من تاني"}'));
  });
  const r = await runJSON({ kind: 'lesson', prompt: 'اكتب خطة', params: { lesson: 'الكسور' } });
  assert.equal(r.model, 'gemini-4-hydrogen', 'المحاولة التانية على نفس الموديل');
  assert.equal(r.data.title, 'نجحت من تاني');
});

test('كل الموديلات فشلت: مفيش قالب بيتلبّس على أنه مخرج حقيقي', async (t) => {
  t.after(() => { globalThis.fetch = realFetch; });
  process.env.GEMINI_API_KEY = 'test-key';
  process.env.LLM_PROVIDER = 'gemini';
  stubFetch(() => res(429, { error: { message: 'quota' } }));
  const r = await runJSON({ kind: 'lesson', prompt: 'اكتب خطة', params: { lesson: 'الكسور' } });
  assert.equal(r.demo, false, 'فشل حقيقي مش وضع تجريبي');
  assert.equal(r.provider, 'demo');
  assert.ok(r.failover.includes('gemini'));
});
