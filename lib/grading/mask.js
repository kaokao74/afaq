// ===========================================================
// إخفاء هوية الطالب قبل ما الورقة تروح للموديل
//   ١) الاسم اللي مكتوب بنص (الاسم: ... / اسم الطالب: ...)
//   ٢) اسم الملف نفسه (كثير من المعلمين بيسموا الملف باسم الطالب)
//   ٣) شريط أعلى الصورة (المكان اللي الاسم بيتكتب فيه) — بيتقص في المتصفح
// مفيش هنا أي نداء موديل: كله قواعد ثابتة ومتجرّب.
// ===========================================================

export const MASK = 'طالب';

// محارف التحكم في الاتجاه اللي بتطلع من استخراج PDF (LRM/RLM/isolates)
export const BIDI = /[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;
export const stripBidi = (s) => String(s ?? '').replace(BIDI, '');

// الشريط اللي بيتغطى في أول الورقة (نسبة من الارتفاع)
export const NAME_BAND_RATIO = 0.14;

// كلمات بتدل على إن السطر ده سطر اسم
const LABELS = [
  'الاسم', 'اسم الطالب', 'اسم الطالبة', 'اسم التلميذ', 'اسم التلميذة', 'الطالب', 'الطالبة',
  'التلميذ', 'التلميذة', 'الاسم بالكامل', 'اسم', 'name', 'student name', 'student',
];

const LABEL_RE = new RegExp(
  `^\\s*[-•*]?\\s*(?:${LABELS.map((l) => l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\s*(?:[:：]|\\s{2,}|\\s-{1,2}\\s)\\s*(.*)$`,
  'iu',
);

const looksLikeName = (value) => {
  const v = String(value || '').trim();
  if (!v) return false;
  if (/[0-9٠-٩]/.test(v)) return false;          // الأسماء مش فيها أرقام
  const toks = v.split(/\s+/).filter(Boolean);
  if (!toks.length || toks.length > 5) return false; // الاسم ١–٥ كلمات
  if (v.length > 60) return false;
  if (v.replace(/[^\p{L}]/gu, '').length < 3) return false;   // حرف أو اتنين مش اسم
  return /^[\p{L}\s.'\-]+$/u.test(v);
};

// بيشيل الاسم من نص الورقة، وبيرجّع كام اسم اتشال
export function maskStudentName(text) {
  const src = stripBidi(String(text || ''));
  if (!src) return { text: '', hits: 0, masked: [] };

  let hits = 0;
  const masked = [];
  const out = [];

  for (const line of src.split(/\r?\n/)) {
    const m = line.match(LABEL_RE);
    if (m && looksLikeName(m[1])) {
      hits += 1;
      masked.push(m[1].trim());
      out.push(line.replace(m[1], ` ${MASK} `).replace(/\s{2,}/g, ' '));
      continue;
    }
    out.push(line);
  }

  // أول سطر لوحده ومكتوب كاسم (ورق كتير بيكتب الاسم في أول سطر من غير كلمة «الاسم»)
  const lines = out.join('\n').split(/\r?\n/);
  const firstIdx = lines.findIndex((l) => l.trim());
  if (firstIdx >= 0 && firstIdx <= 1 && looksLikeName(lines[firstIdx]) && !/[؟?:،.]/.test(lines[firstIdx])) {
    hits += 1;
    masked.push(lines[firstIdx].trim());
    lines[firstIdx] = MASK;
  }

  return { text: lines.join('\n'), hits, masked };
}

// اسم الملف: الموديل مايشوفش الاسم من اسم الملف
export function maskFileName(name, index = 1) {
  const raw = String(name || '');
  const ext = (raw.match(/\.([a-z0-9]{2,5})$/i) || [])[1];
  return `ورقة ${index}${ext ? `.${ext}` : ''}`;
}

// هل اسم الملف فيه اسم شخص؟ (للتقرير للمعلم، مش للموديل)
export function fileNameHasName(name) {
  const raw = String(name || '').replace(/\.[a-z0-9]{2,5}$/i, '');
  const NOISE = ['scan', 'img', 'image', 'photo', 'pdf', 'doc', 'document', 'ورقة', 'امتحان', 'واجب', 'test', 'paper', 'exam', 'grade'];
  const tokens = raw.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
    .filter((t) => !NOISE.includes(t.toLowerCase()) && !/^[0-9]+$/.test(t));
  // الاسم في اسم الملف لازم يكون كلمتين على الأقل (كلمة واحدة غالبًا مادة أو نوع)
  return tokens.length >= 2 && looksLikeName(tokens.join(' '));
}

// هندسة شريط الاسم في الصورة (بتستخدم في المتصفح قبل الرفع)
export function nameBandRect(width, height, ratio = NAME_BAND_RATIO) {
  const w = Math.max(1, Math.round(Number(width) || 0));
  const h = Math.max(1, Math.round(Number(height) || 0));
  const band = Math.max(24, Math.round(h * Math.min(Math.max(ratio, 0.05), 0.35)));
  return { x: 0, y: 0, width: w, height: band };
}
