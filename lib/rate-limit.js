// ===========================================================
// حد الاستخدام اليومي — عدّادين:
//   ١) عدّاد لكل مستخدم (عشان محدش ياخد نصيب التاني)
//   ٢) عدّاد عام للتطبيق كله (عشان الحصة المجانية متخلصش)
// أي واحد فيهم يوصل لحده، الطلب بيترفض.
// الحساب كله في الدالة bump_rate_limit جوه Postgres (قفل صف واحد، مفيش تجاوز).
// ===========================================================

const num = (v, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};

export const LIMITS = {
  chat: {
    user: num(process.env.RATE_LIMIT_CHAT_PER_DAY, 8),
    global: num(process.env.RATE_LIMIT_CHAT_PER_DAY_GLOBAL, 500),
  },
  generate: {
    user: num(process.env.RATE_LIMIT_GENERATE_PER_DAY, 3),
    global: num(process.env.RATE_LIMIT_GENERATE_PER_DAY_GLOBAL, 150),
  },
};

export const USER_LIMIT_MESSAGE =
  'وصلت لحدك اليومي. حصتك بتتجدّد بكرة، جرّب تاني بعد كده.';

export const GLOBAL_LIMIT_MESSAGE =
  'خلصت حصة الذكاء الاصطناعي للمنصة النهاردة كلها. جرّب بكرة، أو كلّم مسؤول المنصة.';

// بيرجّع { allowed, reason, message }
export async function checkRateLimit(supabase, kind) {
  const limits = LIMITS[kind];
  if (!limits) return { allowed: true, reason: 'ok', message: '' };

  const { data, error } = await supabase.rpc('bump_rate_limit', {
    p_kind: kind,
    p_user_limit: limits.user,
    p_global_limit: limits.global,
  });

  if (error) {
    // لو الدالة/الجداول لسه مش متعملة (سكيما قديمة) منقفلش التطبيق
    console.error('[afaq] rate limit check failed:', error.message);
    return { allowed: true, reason: 'error', message: '' };
  }

  if (data === 'global') return { allowed: false, reason: 'global', message: GLOBAL_LIMIT_MESSAGE };
  if (data === 'user') return { allowed: false, reason: 'user', message: USER_LIMIT_MESSAGE };
  return { allowed: true, reason: 'ok', message: '' };
}
