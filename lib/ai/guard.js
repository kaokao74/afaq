// ===========================================================
// حارس واحد لكل نداءات الموديل.
// المشكلة اللي بيحلها: لما المزوّدين يفشلوا، lib/ai بيرجّع مخرج تجريبي
// (قالب جاهز) بدل ما يفشل. المسارات كانت بتاخد القالب ده وتحسبه مخرج
// حقيقي، فالمعلم بياخد عرض أو امتحان أو رد مساعد مش بتاع درسه.
// القاعدة هنا: أي مخرج تجريبي = فشل صريح، مش محتوى.
// ===========================================================
import { runJSON, runChat } from '@/lib/ai';
import { isFallback, quotaMessage } from '@/lib/ai/demo-detect';

export { isFallback, quotaMessage, looksLikeDemoPayload, DEMO_FINGERPRINTS } from '@/lib/ai/demo-detect';

// خطأ واضح: الحصة خلصت
export class AiUnavailableError extends Error {
  constructor({ tried = [], kind = '' } = {}) {
    super(quotaMessage({ tried, kind }));
    this.name = 'AiUnavailableError';
    this.code = 'ai_unavailable';
    this.tried = tried;
    this.kind = kind;
  }
}

// بديل runJSON: بيرمي AiUnavailableError بدل ما يرجّع قالب
export async function requireJSON(args) {
  const r = await runJSON(args);
  if (isFallback(r)) throw new AiUnavailableError({ tried: r?.failover || [], kind: args?.kind || '' });
  return r;
}

// بديل runChat
export async function requireChat(args) {
  const r = await runChat(args);
  if (isFallback(r)) throw new AiUnavailableError({ tried: r?.failover || [], kind: 'chat' });
  return r;
}

// رد موحّد لمسار API لما الحصة تخلص
export function unavailableBody(err, extra = {}) {
  return {
    error: err?.message || quotaMessage({}),
    reason: 'quota_exhausted',
    quota_exhausted: true,
    ...extra,
  };
}
