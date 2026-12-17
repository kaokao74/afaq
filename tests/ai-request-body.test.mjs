import test from 'node:test';
import assert from 'node:assert/strict';

// الاختبار ده بيشتغل من غير أي شبكة: بنستبدل fetch ونشوف اللي بيتبعت للموديل
process.env.GEMINI_API_KEY = 'test-key';
process.env.LLM_PROVIDER = 'gemini';

const { runJSON } = await import('../lib/ai/index.js');

function stubFetch(capture) {
  global.fetch = async (url, opts) => {
    capture.url = String(url);
    capture.body = JSON.parse(opts.body);
    return {
      ok: true,
      status: 200,
      json: async () => ({ candidates: [{ content: { parts: [{ text: '{"simple":"أ","mid":"ب"}' }] } }] }),
      text: async () => '',
    };
  };
}

test('برومبت نصي بيتبعت للموديل كـsystemInstruction + نص المستخدم', async () => {
  const cap = {};
  stubFetch(cap);
  const r = await runJSON({ kind: 'levels', prompt: 'اعمل نسختين من النص ده' });
  assert.equal(r.provider, 'gemini');
  const sys = cap.body?.systemInstruction?.parts?.[0]?.text || '';
  const user = cap.body?.contents?.[0]?.parts?.[0]?.text || '';
  assert.ok(sys.length > 10, 'system فاضي');
  assert.ok(user.includes('اعمل نسختين من النص ده'), 'user فاضي');
  assert.deepEqual(r.data, { simple: 'أ', mid: 'ب' });
});

test('برومبت كائن بيفضل زي ما هو', async () => {
  const cap = {};
  stubFetch(cap);
  await runJSON({ kind: 'doc', prompt: { system: 'سيستم', user: 'مستخدم' } });
  assert.equal(cap.body?.systemInstruction?.parts?.[0]?.text, 'سيستم');
  assert.equal(cap.body?.contents?.[0]?.parts?.[0]?.text, 'مستخدم');
});

test('فشل الموديل بيرجع مخرج تجريبي معلَّم، مش استثناء', async () => {
  global.fetch = async () => ({ ok: false, status: 500, text: async () => 'boom', json: async () => ({}) });
  const r = await runJSON({ kind: 'levels', prompt: 'س' });
  assert.equal(r.provider, 'demo');
  assert.equal(r.model, 'demo-fallback');
});
