// ===========================================================
// تحضير من ورق مكتوب بخط الإيد
// الورق مصدره المعلم، مش المنهج: كل هدف بيتوسم «من ورقك».
// لو القراءة وحشة (كلمات كتير مش مقروءة) بنرفض — مفيش تخمين.
// ===========================================================

import { readQuality } from './photo-bank.js';

export const UNREADABLE = '⟨؟⟩';
export const MAX_UNREADABLE_SHARE = 0.12;

export function handwritingQuality(text) {
  const base = readQuality(text);
  const t = String(text || '');
  const marks = (t.match(/⟨؟⟩|\[\?\]|\?\?/g) || []).length;
  const words = t.split(/\s+/).filter(Boolean).length || 1;
  const unreadableShare = Math.round((marks / words) * 100) / 100;
  const issues = [...base.issues];
  if (unreadableShare > MAX_UNREADABLE_SHARE) issues.push('كلمات كتير مش مقروءة في الورق');
  return {
    ok: issues.length === 0,
    issues,
    stats: { ...base.stats, unreadable: marks, unreadableShare },
    text: t.replace(/⟨؟⟩/g, ' ').replace(/\s+/g, ' ').trim(),
  };
}

export function paperPrompt({ text, subject, grade, duration = 45, notes = '' } = {}) {
  return `أنت مدرس ${subject || 'مادة'} للمرحلة الابتدائية في مصر.
المعلم كتب تحضير الدرس بخط إيده على ورق، وده اللي اتقرأ من الورق:

"""
${String(text || '').slice(0, 3000)}
"""

حوّله لتحضير درس منظّم بشكل دفتر المدرسة${grade ? ` (${grade})` : ''}.
- استخدم معلومات الورق بس. ممنوع تضيف أهداف أو محتوى من بره الورق.
- لو الورق ناقص حاجة أساسية (زي التقويم)، اكتبها في "missing" وما تألّفهاش.
- المدة ${duration} دقيقة، ومجموع الدقايق في الخطوات لازم يساوي ${duration} بالظبط.
- رد بـJSON: {"title":"...","objectives":["..."],"concept":"...","steps":[{"title":"...","minutes":5,"teacher":"...","students":"..."}],"assessment":["..."],"homework":"...","missing":["..."]}${notes ? `\nملاحظات المعلم: ${notes}` : ''}`;
}

export function paperObjectiveSources(objectives) {
  return (Array.isArray(objectives) ? objectives : []).map(() => 'paper');
}
