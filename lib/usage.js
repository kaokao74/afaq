// ===========================================================
// حاسبة الاستخدام: بتقول للمعلم فاضل له كام النهاردة قبل ما يبدأ،
// مش بعد ما الطلب يفشل. الأرقام من نفس الحدود اللي الحماية بتستخدمها.
// ===========================================================
import { ar } from './format.js';

export const USAGE_KINDS = ['generate', 'chat'];

export const KIND_NAME = { generate: 'توليد', chat: 'رسالة للمساعد' };

export function usageState(used, limit) {
  const u = Math.max(0, Number(used) || 0);
  const l = Math.max(0, Number(limit) || 0);
  const remaining = Math.max(0, l - u);
  let level = 'ok';
  if (l > 0 && remaining === 0) level = 'out';
  else if (l > 0 && remaining <= Math.max(1, Math.round(l * 0.25))) level = 'low';
  return { used: u, limit: l, remaining, level };
}

export function usageLine(kind, used, limit) {
  const s = usageState(used, limit);
  const name = KIND_NAME[kind] || kind;
  if (s.limit === 0) return `${name}: مفيش حد محدد النهاردة`;
  if (s.remaining === 0) return `${name}: خلص حدك النهاردة (${ar(s.used)} من ${ar(s.limit)}) — بيتجدد بكرة`;
  return `${name}: استهلكت ${ar(s.used)} من ${ar(s.limit)} النهاردة، فاضل ${ar(s.remaining)}`;
}

export function usageSummary(usage = {}) {
  const parts = [];
  for (const k of USAGE_KINDS) {
    const row = usage[k];
    if (!row) continue;
    const s = usageState(row.used, row.limit);
    if (s.limit === 0) continue;
    parts.push(`${KIND_NAME[k]} ${ar(s.used)}/${ar(s.limit)}`);
  }
  return parts.join(' · ');
}

export function canGenerate(usage = {}) {
  const g = usage.generate;
  if (!g) return true;
  return usageState(g.used, g.limit).remaining > 0;
}
