// تطبيع النص العربي: ملف لوحده عشان الكلاينت يستخدمه من غير node:crypto
// نفس تطبيع النص العربي اللي في SQL (تقريب قريب منه)
export const AR_MAP = { 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ى': 'ي', 'ة': 'ه', 'ؤ': 'و', 'ئ': 'ي', 'ء': '' };

export function stripAr(text) {
  let s = String(text || '');
  s = s.replace(/[\u064B-\u0652\u0670\u0640]/g, ''); // تشكيل وتطويل
  s = s.replace(/[أإآىةؤئء]/g, (c) => AR_MAP[c] ?? c);
  s = s.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  s = s.replace(/[^\p{L}\p{N}]+/gu, ' ');
  return s.replace(/\s+/g, ' ').trim().toLowerCase();
}
