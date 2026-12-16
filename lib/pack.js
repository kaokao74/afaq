// ===========================================================
// حزمة الدرس: خمسة مخرجات من درس واحد، بضغطة واحدة.
// الترتيب هنا هو اللي بيتنفذ بالظبط، وكل خطوة بتقول:
//   - endpoint: المسار اللي بيتنفذ
//   - needs: خطوة لازم تكون خلصت الأول (العرض بيتبني من خطة الدرس)
// القاعدة الحاكمة: الحزمة نفسها مش بتاخد أي حصة زيادة.
// الخطوة اللي ليها مخرج جاهز في المخزن بتتخدم منه مجانًا، واللي مش جاهز
// بيتولّد مرة واحدة بس — زي ما كانت هتتولّد لو طلبها لوحده.
// ===========================================================

import { ar } from './format.js';

export const PACK_STEPS = [
  { kind: 'lesson', label: 'خطة الدرس', hint: 'أهداف وخطوات بدقايق', endpoint: '/api/generate', needs: null },
  { kind: 'deck', label: 'عرض PowerPoint', hint: 'شرائح من نفس الخطة', endpoint: '/api/presentations', needs: 'lesson' },
  { kind: 'exam', label: 'امتحان', hint: 'بمواصفات تختارها', endpoint: '/api/generate', needs: null },
  { kind: 'game', label: 'لعبة صفّية', hint: 'تشغيل على البروجيكتور', endpoint: '/api/generate', needs: null },
  { kind: 'worksheet', label: 'ورقة عمل', hint: 'تمارين ونموذج إجابة', endpoint: '/api/generate', needs: null },
];

export const PACK_KINDS = PACK_STEPS.map((s) => s.kind);

// مواصفات كل خطوة (بتتحفظ في المفتاح، فالحزمة بتاخد الجاهز بنفس المواصفات)
// نفس المواصفات الافتراضية اللي في lib/prebuild.js بالظبط (فيه تست بيقارنهم)
export const PACK_SPECS = {
  lesson: { duration: 45, template: 'standard' },
  deck: {},
  exam: { mcq: 10, tf: 5, essay: 2 },
  game: { count: 8, gameType: 'mcq' },
  worksheet: { count: 8 },
};

// جسم الطلب لكل خطوة
export function stepBody(step, base, opts = {}) {
  const force = Boolean(opts.force);
  const common = {
    subject: base.subject || null,
    grade: base.grade || null,
    curriculumId: base.curriculumId || null,
    lesson: base.lesson,
    pack: base.pack,
    packKind: step.kind,
    ...(PACK_SPECS[step.kind] || {}),
  };
  if (step.endpoint === '/api/presentations') {
    return force ? { generationId: base.lessonGenerationId, force: true } : { generationId: base.lessonGenerationId };
  }
  return force ? { kind: step.kind, inputs: common, force: true } : { kind: step.kind, inputs: common };
}

// الخطوة دي ينفع تتنفذ؟ (العرض محتاج خطة الدرس الأول)
export function canRun(step, done) {
  if (!step.needs) return true;
  return Boolean(done && done[step.needs]);
}

// الخطوة جاية من المخزن (مجانية) ولا توليد جديد (بياخد حصة زي أي توليد)؟
export function isCachedResult(kind, data) {
  if (!data) return false;
  if (kind === 'deck') return Boolean(data.cached || data.prebuilt);
  return Boolean(data.prebuilt || data.provider === 'prebuilt');
}

// حالة كل خطوة من رد الـAPI
export function stepOutcome(step, data) {
  if (!data) return { status: 'failed', cached: false, id: null };
  const id = data.id || data.generationId || null;
  return {
    status: 'ready',
    cached: isCachedResult(step.kind, data),
    id,
    warning: data.warning || null,
    // اللي جه فعلًا من المكتبة: كام سؤال/تمرين، وهل المواصفات مختلفة عن المطلوب
    served: data.served || null,
  };
}

// سطر المكتبة: «من المكتبة · ١٢ سؤال» — عشان مفيش تبديل صامت
export function servedLine(item) {
  const s = item && item.served;
  if (!s || !s.count) return null;
  const noun = item.served.unit || 'عنصر';
  return s.differentSpec
    ? `من المكتبة · ${ar(s.count)} ${noun} (مش نفس الإعداد اللي طلبته)`
    : `من المكتبة · ${ar(s.count)} ${noun}`;
}

// ملخص الحزمة للمعلم
export function packSummary(items = {}) {
  const list = Object.values(items);
  const ready = list.filter((i) => i.status === 'ready');
  const cached = ready.filter((i) => i.cached).length;
  const fresh = ready.length - cached;
  return {
    ready: ready.length,
    total: PACK_STEPS.length,
    cached,
    fresh,
    failed: list.filter((i) => i.status === 'failed').length,
    blocked: list.filter((i) => i.status === 'blocked').length,
  };
}

export function summaryLine(sum) {
  const parts = [];
  // «من إجمالي» بتفصل الرقمين بكلمة، عشان الأرقام العربية ما تتقلبش في العرض
  parts.push(`جاهز ${ar(sum.ready)} من إجمالي ${ar(sum.total)}`);
  if (sum.cached) parts.push(`${ar(sum.cached)} محفوظ (مجانًا)`);
  if (sum.fresh) parts.push(`${ar(sum.fresh)} جديد`);
  if (sum.blocked) parts.push(`${ar(sum.blocked)} مستني خطوة قبله`);
  if (sum.failed) parts.push(`${ar(sum.failed)} ماحصلش`);
  return parts.join(' · ');
}

// ===========================================================
// المشغّل: بينفذ خطوات محددة بس.
//   only = ['exam'] مع force = تجديد مخرج واحد، من غير ما يلمس الباقي
//   post = دالة بترجع رد الـAPI أو بترمي خطأ (خطأ الحصة عليه quota = true)
// بيرجّع items الجديدة + calls (كل نداء اتعمل، عشان الاختبار يتأكد من العدد)
// ===========================================================
export async function runPackSteps({ base = {}, items = {}, post, only = null, force = false, onStart, onDone, steps = PACK_STEPS } = {}) {
  const out = { ...items };
  const calls = [];
  const done = {};
  for (const [k, v] of Object.entries(out)) {
    if (v && v.status === 'ready') done[k] = v;
  }
  const wanted = Array.isArray(only) && only.length ? only : null;
  const targets = wanted ? steps.filter((s) => wanted.includes(s.kind)) : steps;

  for (const step of targets) {
    if (!canRun(step, done)) {
      out[step.kind] = { status: 'blocked', error: 'مستني خطة الدرس الأول' };
      if (onDone) onDone(step, out[step.kind]);
      continue;
    }
    if (onStart) onStart(step);
    out[step.kind] = { status: 'working' };
    const body = stepBody(step, { ...base, lessonGenerationId: done.lesson?.id || base.lessonGenerationId }, { force: Boolean(wanted) && force });
    calls.push({ kind: step.kind, endpoint: step.endpoint, body });
    try {
      const data = await post(step, body);
      const outcome = stepOutcome(step, data);
      out[step.kind] = outcome;
      done[step.kind] = outcome;
      if (onDone) onDone(step, outcome);
    } catch (e) {
      const failed = { status: 'failed', error: e.message || 'مشكلة في الشبكة', quota: Boolean(e.quota) };
      out[step.kind] = failed;
      if (onDone) onDone(step, failed);
    }
  }
  return { items: out, calls };
}
