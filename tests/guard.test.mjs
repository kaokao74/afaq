import test from 'node:test';
import assert from 'node:assert/strict';
import { isFallback, looksLikeDemoPayload, quotaMessage, DEMO_FINGERPRINTS } from '../lib/ai/demo-detect.js';

test('المخرج التجريبي بيتمسك مهما كان شكل العلامة', () => {
  assert.equal(isFallback(null), true);
  assert.equal(isFallback({ provider: 'demo', model: 'demo' }), true);
  assert.equal(isFallback({ provider: 'demo', model: 'demo-fallback' }), true);
  assert.equal(isFallback({ provider: 'gemini', model: 'demo-fallback' }), true);
  assert.equal(isFallback({ provider: 'gemini', model: 'gemini-2.0-flash' }), false);
  assert.equal(isFallback({ provider: 'groq', model: 'llama-3.3-70b' }), false);
});

test('قالب متخزن بيتمسك من نصه', () => {
  const demoDeck = {
    title: 'الموقع الفلكي',
    slides: [
      { title: 'التعريف', bullets: ['الموقع الفلكي بنعرّفه بالكلام البسيط', 'التعريف هو الأساس'] },
      { title: 'مثال محلول', bullets: ['الخطوة ١: نحدد المعطيات', 'الخطوة ٢: نطبّق القاعدة'] },
    ],
  };
  assert.equal(looksLikeDemoPayload(demoDeck), true);
});

test('مخرج حقيقي مش بيتمسك غلط', () => {
  const real = { questions: [{ text: 'كام محافظة في مصر؟', options: ['٢٧', '٢٨', '٢٦', '٢٥'] }] };
  assert.equal(looksLikeDemoPayload(real), false);
  assert.equal(looksLikeDemoPayload(null), false);
  assert.equal(looksLikeDemoPayload({ slides: [{ bullets: ['بنعرّفه بالكلام البسيط'] }] }), false, 'جملة واحدة مش كفاية');
});

test('الرسالة بتفرّق بين المحادثة والمخرجات', () => {
  const chat = quotaMessage({ kind: 'chat', tried: ['gemini', 'groq'] });
  assert.match(chat, /مش هينفع رد جديد/);
  const exam = quotaMessage({ kind: 'exam', tried: ['gemini'], others: [{ kind: 'prep', kind_ar: 'تحضير' }] });
  assert.match(exam, /تحضير/);
});

test('بصمات القوالب موجودة ومش فاضية', () => {
  assert.ok(DEMO_FINGERPRINTS.length >= 3);
  for (const f of DEMO_FINGERPRINTS) assert.ok(f.length > 5);
});
