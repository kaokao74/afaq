// ===========================================================
// تطبيع النص العربي للمقارنة (زي afaq_strip بتاع الداتابيز، بالجافاسكريبت)
// ===========================================================

const TASHKEEL = /[\u064B-\u0652\u0670\u0640]/g;

export function normArabic(s) {
  let t = String(s ?? '');
  t = t.replace(TASHKEEL, '');
  t = t.replace(/[أإآٱ]/g, 'ا').replace(/[ىي]/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
  t = t.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  t = t.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
  t = t.toLowerCase();
  t = t.replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  t = t.replace(/\bال/g, '');
  return t.replace(/\s+/g, ' ');
}

// أرقام عربية-هندية → لاتينية (للمقارنة والتصدير)
export function latinDigits(s) {
  return String(s ?? '')
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}

export function words(s) {
  return normArabic(s).split(' ').filter(Boolean);
}
