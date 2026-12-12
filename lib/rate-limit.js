// حد الاستخدام اليومي لكل مستخدم — العدّاد في Supabase، والحدود من الـenv
export const DAILY_LIMITS = {
  chat: Number(process.env.RATE_LIMIT_CHAT_PER_DAY || 8),
  generate: Number(process.env.RATE_LIMIT_GENERATE_PER_DAY || 3),
};

export const LIMIT_MESSAGE =
  'وصلت لحد الاستخدام اليومي. حصة الذكاء الاصطناعي بتتجدّد بكرة، جرّب تاني بعد كده.';

// بيرجّع true لو مسموح، false لو خلص الحد
export async function checkRateLimit(supabase, kind) {
  const limit = DAILY_LIMITS[kind];
  if (!Number.isFinite(limit) || limit <= 0) return true; // 0 = مفتوح
  const { data, error } = await supabase.rpc('bump_rate_limit', { p_kind: kind, p_limit: limit });
  if (error) {
    // لو الجدول لسه مش متعمل (السكيما القديمة) منقفلش التطبيق
    console.error('[afaq] rate limit check failed:', error.message);
    return true;
  }
  return data !== false;
}
