// ===========================================================
// عزل الاتجاه (Bidi isolation)
// المشكلة: في جملة عربية، الأرقام والكسور والمعادلات والأسماء
// الإنجليزية بتترتب من الشمال لليمين غلط (١ / ٢ بتظهر ٢ / ١).
// الحل: بنلف كل مقطع رقمي/لاتيني بحرفي LRI و PDI (U+2066 / U+2069)
// عشان يترسم في اتجاهه الصح جوه العربي — وده بيشتغل في المتصفح
// وفي Word وPowerPoint كمان.
// ===========================================================

export const LRI = '\u2066';
export const PDI = '\u2069';

const ARABIC_RANGES = '\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF';
// حروف عربي بس (من غير الأرقام ٠-٩ والعلامات) — المسافة بعدها بتوقف المقطع
const ARABIC_LETTERS = '\u0621-\u063A\u0641-\u064A\u066E-\u06D3\u06FA-\u06FF\u0750-\u077F\u08A0-\u08FF';
const ARABIC = new RegExp('[' + ARABIC_RANGES + ']');

// الأرقام العربية-الهندية كمان جزء من المقطع (٤ + ٥ = ٩)
const DIGITS = '0-9\u0660-\u0669';
const CONTINUE = DIGITS + 'A-Za-z.,:/\\u00d7\\u00f7+\\-=<>%()#_\'\u066b\u066c\u066a';
const RUN = new RegExp(
  '[' + DIGITS + 'A-Za-z](?:[' + CONTINUE + ']| (?![' + ARABIC_LETTERS + ']))*',
  'g'
);

// المسافة حوالين العلامة الرياضية بتفصل الأرقام العربية لمقطعين
// فيترتبوا غلط (١ / ٢ تظهر ٢ / ١). بنشيل المسافات دي بس بين أرقام عربية.
const AR_DIGIT = '\u0660-\u0669';
const TIGHTEN = new RegExp('([' + AR_DIGIT + '])\\s*([/\\u00d7\\u00f7+\\-=<>%])\\s*(?=[' + AR_DIGIT + '])', 'g');

export function tightenArabicMath(text) {
  let out = text;
  for (let i = 0; i < 3; i += 1) {
    const next = out.replace(TIGHTEN, '$1$2');
    if (next === out) break;
    out = next;
  }
  return out;
}

export function bidi(text) {
  if (typeof text !== 'string' || !text) return text;
  return tightenArabicMath(text).replace(RUN, (match, ...rest) => {
    const offset = rest[rest.length - 2];
    const whole = rest[rest.length - 1];
    // لو المقطع جوه عزل بالفعل، منلفهوش تاني
    if (whole[offset - 1] === LRI) return match;
    // بنلف المقطع كله — حتى المسافة اللي في آخره — عشان الأجزاء
    // مايتفصلوش ويترتبوا غلط تاني
    return LRI + match + PDI;
  });
}

// بيمشي على أي مخرج (نص/مصفوفة/كائن) وبيعزل النصوص اللي فيها عربي
// (النص اللاتيني الخالص زي 'mcq' أو 'easy' مبنلمسوش — ده قيمة برمجية)
export function bidiDeep(value) {
  if (typeof value === 'string') return ARABIC.test(value) ? bidi(value) : value;
  if (Array.isArray(value)) return value.map(bidiDeep);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = bidiDeep(v);
    return out;
  }
  return value;
}
