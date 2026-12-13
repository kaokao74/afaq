// ===========================================================
// سياسة كلمة السر — مكان واحد للقاعدة والرسايل العربية
// ٨ حروف على الأقل، وحرفين كابيتال، وحرفين صغير، ورقمين
// ===========================================================
export const PASSWORD_RULES = [
  { id: 'len', label: '٨ حروف على الأقل', test: (v) => String(v || '').length >= 8 },
  { id: 'upper', label: 'حرفين كابيتال على الأقل (A-Z)', test: (v) => (String(v || '').match(/[A-Z]/g) || []).length >= 2 },
  { id: 'lower', label: 'حرفين صغير على الأقل (a-z)', test: (v) => (String(v || '').match(/[a-z]/g) || []).length >= 2 },
  { id: 'digit', label: 'رقمين على الأقل (0-9)', test: (v) => (String(v || '').match(/[0-9]/g) || []).length >= 2 },
];

export function checkPassword(value) {
  const results = PASSWORD_RULES.map((r) => ({ ...r, ok: r.test(value) }));
  return { ok: results.every((r) => r.ok), rules: results, missing: results.filter((r) => !r.ok).map((r) => r.label) };
}

// رسالة عربية بتقول الناقص بالظبط
export function passwordError(value) {
  const { ok, missing } = checkPassword(value);
  if (ok) return '';
  if (!String(value || '')) return 'اكتب كلمة السر الأول.';
  return `كلمة السر ناقصة: ${missing.join('، ')}.`;
}
