// ===========================================================
// تدرّج النص العربي: نفس نص الكتاب بثلاث نسخ
//   simple = مبسّط (٤-٥ ابتدائي) · mid = متوسط · original = نص الوزارة زي ما هو
// النسخة الأصلية بتتاخد حرفيًا من صفحات المنهج (مش الموديل).
// المبسّط والمتوسط بيتولّدوا، وبنفحصهم: أقصر، وجمل أقصر، والمصطلح الأساسي باقي.
// ===========================================================

export const LEVELS = [
  { id: 'simple', label: 'مبسّط', hint: '٤-٥ ابتدائي: جمل قصيرة وكلمات من البيت والمدرسة' },
  { id: 'mid', label: 'متوسط', hint: 'نفس المعنى بجمل أقصر من الأصل' },
  { id: 'original', label: 'أصلي', hint: 'نص كتاب الوزارة زي ما هو' },
];

export function levelById(id) {
  return LEVELS.find((l) => l.id === id) || LEVELS[0];
}

// إحصاء بسيط للنص العربي: كلمات، جمل، متوسط طول الجملة
export function textStats(text) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  const words = t ? t.split(' ').filter(Boolean) : [];
  const sentences = t ? t.split(/[.؟!؟\n]+/).map((s) => s.trim()).filter((s) => s.length > 1) : [];
  const avg = sentences.length ? Math.round((words.length / sentences.length) * 10) / 10 : 0;
  return { words: words.length, sentences: sentences.length, avgSentence: avg, chars: t.length };
}

// أهم الكلمات في النص (بدون كلمات الوقف) — عشان نتأكد إن المعنى الأساسي باقي
const STOP = new Set(['في', 'من', 'على', 'عن', 'الى', 'إلى', 'هو', 'هي', 'هم', 'ان', 'أن', 'التي', 'الذي', 'ما', 'لا', 'مع', 'كان', 'كانت', 'بين', 'كل', 'بعض', 'هذا', 'هذه', 'ذلك', 'تلك', 'او', 'أو', 'ثم', 'قد', 'بعد', 'قبل', 'عند', 'حيث', 'لكن', 'كما']);

export function keyTerms(text, limit = 8) {
  const freq = new Map();
  for (const w of String(text || '').replace(/[^\p{L}\s]/gu, ' ').split(/\s+/)) {
    const word = w.trim();
    if (word.length < 4 || STOP.has(word)) continue;
    freq.set(word, (freq.get(word) || 0) + 1);
  }
  return [...freq.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([w]) => w);
}

export function levelsPrompt({ text, subject, grade } = {}) {
  const body = String(text || '').slice(0, 3500);
  return `أنت مدرس ${subject || 'مادة'} للمرحلة الابتدائية في مصر.
النص ده من كتاب الوزارة${grade ? ` (${grade})` : ''}:

"""
${body}
"""

اعمل نسختين من نفس النص:
1) "simple": مبسّط لتلاميذ ٤-٥ ابتدائي. جمل قصيرة (٨ كلمات أو أقل)، كلمات من البيت والمدرسة، مثال واحد محسوس، بدون كلام مجازي أو مصطلحات جديدة.
2) "mid": متوسط بين المبسّط والأصلي. نفس المعلومات بجمل أقصر من الأصل، بدون حذف فكرة.

شروط:
- نفس المعلومات والحقائق. ممنوع تضيف معلومة مش في النص.
- احتفظ بالمصطلح الأساسي زي ما هو (مثلاً "المناخ" يفضل "المناخ").
- مفيش مقدمة ولا تعليق عليك. النص بس.
- رد بـJSON بالشكل: {"simple":"...","mid":"..."}`;
}

// فحص النسخ: الأصل حرفي، والمبسّط أقصر وأسهل، والمصطلح الأساسي موجود
export function checkLevels({ original, simple, mid } = {}) {
  const o = textStats(original);
  const s = textStats(simple);
  const m = textStats(mid);
  const issues = [];
  if (!String(original || '').trim()) issues.push('النص الأصلي فاضي.');
  if (!String(simple || '').trim()) issues.push('النسخة المبسطة فاضية.');
  if (!String(mid || '').trim()) issues.push('النسخة المتوسطة فاضية.');
  if (s.words && o.words && s.words >= o.words) issues.push('المبسّط مش أقصر من الأصل.');
  if (m.words && o.words && m.words >= o.words) issues.push('المتوسط مش أقصر من الأصل.');
  if (s.words && m.words && s.words > m.words) issues.push('المبسّط أطول من المتوسط.');
  const terms = keyTerms(original, 5);
  const missing = terms.filter((t) => !String(simple || '').includes(t) && !String(mid || '').includes(t));
  if (terms.length && missing.length === terms.length) issues.push('المصطلح الأساسي مش موجود في أي نسخة.');
  return {
    ok: issues.length === 0,
    issues,
    terms,
    stats: { original: o, simple: s, mid: m },
  };
}

export function normalizeLevels(raw, original) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const simple = String(r.simple || '').trim();
  const mid = String(r.mid || '').trim();
  const check = checkLevels({ original, simple, mid });
  return {
    levels: [
      { id: 'simple', label: 'مبسّط', text: simple },
      { id: 'mid', label: 'متوسط', text: mid },
      { id: 'original', label: 'أصلي', text: String(original || '').trim() },
    ],
    check,
  };
}
