// ===========================================================
// أسئلة من صورة صفحة كتاب: فحص النص اللي اتقرأ + فحص الأسئلة
// القاعدة: لو النص اللي اتقرأ وحش، بنرفض ونقول — مفيش تخمين.
// ===========================================================

export const MIN_CHARS = 220;
export const MIN_WORDS = 40;
export const MIN_ARABIC_RATIO = 0.55;

export function readQuality(text) {
  const raw = String(text || '');
  const t = raw.replace(/\s+/g, ' ').trim();
  const words = t ? t.split(' ').filter(Boolean) : [];
  const letters = t.replace(/[^\u0621-\u064A]/g, '').length;
  const nonSpace = t.replace(/\s/g, '').length || 1;
  const arabicRatio = Math.round((letters / nonSpace) * 100) / 100;
  const junk = (t.match(/[^\u0621-\u064A0-9\s.,:؛،؟!()«»"']/g) || []).length;
  const issues = [];
  if (t.length < MIN_CHARS) issues.push('النص اللي اتقرأ قصير جدًا');
  if (words.length < MIN_WORDS) issues.push('عدد الكلمات قليل');
  if (arabicRatio < MIN_ARABIC_RATIO) issues.push('الحروف العربية قليلة — الصورة مش واضحة أو مش عربية');
  if (junk > nonSpace * 0.12) issues.push('فيه رموز غريبة كتير — الصورة مش مقروءة');
  return {
    ok: issues.length === 0,
    issues,
    stats: { chars: t.length, words: words.length, arabicRatio, junk },
    text: t,
  };
}

export function keyTermsOf(text, limit = 20) {
  const stop = new Set(['في', 'من', 'على', 'عن', 'الى', 'إلى', 'هو', 'هي', 'هم', 'ان', 'أن', 'التي', 'الذي', 'ما', 'لا', 'مع', 'كان', 'كانت', 'بين', 'كل', 'بعض', 'هذا', 'هذه', 'ذلك', 'تلك', 'او', 'أو', 'ثم', 'قد', 'بعد', 'قبل', 'عند', 'حيث', 'لكن', 'كما', 'عندما', 'اذا', 'إذا']);
  const freq = new Map();
  for (const w of String(text || '').replace(/[^\u0621-\u064A\s]/g, ' ').split(/\s+/)) {
    const word = w.trim();
    if (word.length < 4 || stop.has(word)) continue;
    freq.set(word, (freq.get(word) || 0) + 1);
  }
  return [...freq.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([w]) => w);
}

// كل سؤال لازم يكون له صلة بالنص: كلمة من أهم كلمات النص في السؤال أو إجابته
export function relatedQuestions(questions, bookText, { minHits = 1 } = {}) {
  const text = String(bookText || '');
  const terms = keyTermsOf(text, 40);
  const kept = [];
  const dropped = [];
  for (const q of Array.isArray(questions) ? questions : []) {
    const blob = [q.prompt, q.answer, q.why, q.idea].filter(Boolean).join(' ');
    const hits = terms.filter((term) => blob.indexOf(term) >= 0).length;
    if (hits >= minHits) kept.push(q);
    else dropped.push({ prompt: String(q.prompt || '').slice(0, 60), reason: 'السؤال مش من نص الصورة' });
  }
  return { kept, dropped };
}

export function photoBankPrompt({ text, subject, grade, count = 15 } = {}) {
  return `أنت مدرس ${subject || 'مادة'} للمرحلة الابتدائية في مصر.
ده نص صفحة من كتاب الوزارة${grade ? ` (${grade})` : ''} اتقرأ من صورة:

"""
${String(text || '').slice(0, 3000)}
"""

اعمل ${count} سؤال من النص ده بالظبط.

شروط صارمة:
- كل سؤال لازم تكون إجابته موجودة حرفيًا أو بالمعنى في النص اللي فوق. ممنوع أي سؤال من بره النص.
- ممنوع أسئلة عامة عن المادة — كل سؤال يخص معلومة في النص.
- نوع السؤال: اختيار من متعدد (٤ اختيارات) أو صح/خطأ أو أكمل. الإجابة الصح واحدة بس ومؤكدة.
- المستوى من ١ (سهل) لـ٥ (صعب)، ومتنوع.
- اكتب "why" بسبب الإجابة في سطر واحد من النص.
- اكتب "idea" بجملة قصيرة توضح الفكرة اللي السؤال بيقيسها.
- رد بـJSON: {"questions":[{"text":"...","type":"mcq|tf|fill","options":["..."],"answer":"...","level":1,"why":"...","idea":"..."}]}`;
}
