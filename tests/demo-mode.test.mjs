import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runJSON, DEMO_NOTICE, NO_KEY_NOTICE } from '../lib/ai/index.js';
import { isFallback } from '../lib/ai/demo-detect.js';

// الوضع التجريبي: من غير أي مفتاح، التطبيق لازم يشتغل ويطلع محتوى
// كامل مكتوب عليه إنه نموذج جاهز — مش 503 ومش شاشة فاضية.
// كل تيست بيتأكد إن مفيش مفاتيح بنفسه: التيستات بتشتغل في نفس العملية
// فمفتاح من ملف تيست تاني ممكن يتسرّب هنا.
function noKeys() {
  delete process.env.GEMINI_API_KEY;
  delete process.env.GROQ_API_KEY;
  delete process.env.LLM_PROVIDER;
}
noKeys();

const params = { lesson: 'الكسور المتكافئة', subject: 'رياضيات', grade: 'الرابع الابتدائي', duration: 45, mcq: 4, tf: 2, essay: 1, count: 6 };

test('من غير مفتاح: تحضير درس بيرجّع مخرج كامل ومعلم إنه تجريبي', async () => {
  noKeys();
  const r = await runJSON({ kind: 'lesson', prompt: 'x', params });
  assert.equal(r.demo, true);
  assert.equal(r.provider, 'demo');
  assert.equal(isFallback(r), false, 'الوضع التجريبي المقصود مش فشل');
  assert.ok(Array.isArray(r.data.steps) && r.data.steps.length >= 3, 'خطوات الدرس ناقصة');
  assert.ok(Array.isArray(r.data.objectives) && r.data.objectives.length >= 2);
  assert.equal(r.warning, DEMO_NOTICE);
  assert.match(r.warning, /GEMINI_API_KEY/);
});

test('كل نوع ليه نموذج جاهز بيرجّع محتوى مش كائن فاضي', async () => {
  noKeys();
  const kinds = ['lesson', 'exam', 'game', 'worksheet', 'simplify', 'slides', 'script'];
  for (const kind of kinds) {
    const r = await runJSON({ kind, prompt: 'x', params: { ...params, gameType: 'mcq', title: 'الكسور' } });
    assert.equal(r.demo, true, `${kind}: مش متعلّم كوضع تجريبي`);
    assert.ok(Object.keys(r.data || {}).length > 0, `${kind}: مخرج فاضي`);
  }
});

test('نوع مالوش نموذج: بيقول «محتاج مفتاح» مش «الخدمة مشغولة»', async () => {
  noKeys();
  const r = await runJSON({ kind: 'grade', prompt: 'x', params });
  assert.equal(r.demo, false);
  assert.equal(isFallback(r), true, 'من غير نموذج لازم يتحسب فشل عشان المسار يقول الحقيقة');
  assert.equal(r.warning, NO_KEY_NOTICE);
  assert.match(r.warning, /GEMINI_API_KEY/);
});

test('LLM_PROVIDER=demo بيسلك نفس مسار «مفيش مفتاح»', async () => {
  noKeys();
  process.env.LLM_PROVIDER = 'demo';
  const r = await runJSON({ kind: 'lesson', prompt: 'x', params });
  assert.equal(r.demo, true);
  assert.equal(isFallback(r), false);
  noKeys();
});

test('صفحة المحاكاة المفردة بتعرض العنوان والمادة والصفوف والوصف', () => {
  const page = readFileSync('app/(app)/sims/[id]/page.js', 'utf8');
  assert.match(page, /sim\.title/);
  assert.match(page, /sim\.about/, 'الوصف مش معروض');
  assert.match(page, /sim\.subject/, 'المادة مش معروضة');
  assert.match(page, /simGrades/, 'الصفوف مش معروضة');
  assert.match(page, /simUrl/, 'الإطار مش مربوط بالملف');
  assert.match(page, /generateStaticParams/);
});
