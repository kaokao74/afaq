// ===========================================================
// الحاجات النقية (من غير شبكة ولا Next) اللي بتعرف المخرج التجريبي.
// في ملف لوحده عشان الاختبارات تقدر تستوردها من غير باقي طبقة الـAI.
// ===========================================================
import { exhaustedMessage } from '../nearby.js';

const PROVIDER_AR = { gemini: 'Gemini', groq: 'Groq', demo: 'الوضع التجريبي' };
const providersAr = (tried) => (tried && tried.length ? tried.map((t) => PROVIDER_AR[t] || t).join(' و') : 'المزوّدين');

// المخرج جاي من الوضع التجريبي أو من قالب؟
export function isFallback(result) {
  if (!result) return true;
  // الوضع التجريبي المقصود (مفيش مفتاح متظبط) مش فشل: المخرج بيوصل
  // للمعلم ومكتوب عليه إنه نموذج جاهز. الفشل هو إن يكون فيه مفتاح
  // والموديل مايردّش — ساعتها القالب بيتشال ومابيتحسبش مخرج.
  if (result.demo === true) return false;
  if (result.provider === 'demo') return true;
  const model = String(result.model || '').toLowerCase();
  return model.includes('demo') || model.includes('fallback');
}

// الرسالة اللي المعلم بيشوفها
export function quotaMessage({ tried = [], kind = '', others = [] } = {}) {
  const who = providersAr(tried);
  if (kind === 'chat' || kind === 'chat_file' || kind === 'summary') {
    return 'خلصت حصتك المجانية النهاردة. مش هينفع رد جديد لحد ما الحصة تتجدد — جرّب بكرة.';
  }
  return exhaustedMessage(others, tried);
}

// بصمة القوالب التجريبية اللي في lib/ai/demo.js
export const DEMO_FINGERPRINTS = [
  'بنعرّفه بالكلام البسيط',
  'الخطوة ١: نحدد المعطيات',
  'الخطأ الشائع اللي بيتكرر',
  'وفي الآخر هنعرف القاعدة',
  'هنفهمها بمثال بسيط',
];

// مخرج متخزن فيه اتنين من الجمل دي = قالب، مش محتوى درس
export function looksLikeDemoPayload(payload) {
  if (!payload) return false;
  let text = '';
  try { text = JSON.stringify(payload); } catch { return false; }
  let hits = 0;
  for (const f of DEMO_FINGERPRINTS) if (text.includes(f)) hits += 1;
  return hits >= 2;
}
