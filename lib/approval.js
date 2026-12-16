// ===========================================================
// حالة الاعتماد: المخرج بيفضل «مسودة» لحد ما المعلم يعتمده.
// الاعتماد مالوش أي علاقة بالتوليد: بيعدّل عمود واحد على صف موجود.
// ===========================================================

export const APPROVED_LABEL = 'معتمد — جاهز للحصة';
export const DRAFT_LABEL = 'مسودة — لسه مااعتمدتهوش';

export function isApproved(gen) {
  return Boolean(gen && gen.approved_at);
}

export function approvalLabel(gen) {
  return isApproved(gen) ? APPROVED_LABEL : DRAFT_LABEL;
}

export function packApproval(items = {}) {
  const ready = Object.values(items).filter((i) => i && i.status === 'ready');
  const approved = ready.filter((i) => i.approved).length;
  return { ready: ready.length, approved, pending: ready.length - approved };
}

export function approvalLine(items = {}) {
  const a = packApproval(items);
  if (!a.ready) return null;
  if (a.approved === a.ready) return `كل المخرجات الجاهزة معتمدة (${a.ready})`;
  return `${a.approved} معتمد من ${a.ready} — فاضل ${a.pending} للمراجعة`;
}
