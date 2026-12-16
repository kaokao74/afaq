// ===========================================================
// طبقة المدرسة: اسم المدرسة والسنة الدراسية والترم
// اسم المدرسة بيتحفظ في بروفايل المعلم، وبيظهر لوحده في أي ورقة
// بتتطبع A4. السنة والترم بيتحفظوا على الجهاز.
// ===========================================================
import { ar } from './format.js';

export const MAX_SCHOOL = 120;
export const TERM_LABELS = ['الترم الأول', 'الترم الثاني'];

export function normalizeSchool(value) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, MAX_SCHOOL);
}

export function schoolError(value) {
  const name = normalizeSchool(value);
  if (!name) return 'اكتب اسم المدرسة الأول.';
  if (name.length < 3) return 'اسم المدرسة قصير أوي، اكتبه كامل.';
  return null;
}

// السنة الدراسية بصيغة ٢٠٢٦/٢٠٢٧
export function academicYear(now = new Date()) {
  const y = now.getFullYear();
  const m = now.getMonth() + 1; // ١ = يناير
  const start = m >= 8 ? y : y - 1; // السنة الدراسية بتبدأ في أغسطس
  return `${start}/${start + 1}`;
}

export function yearOptions(now = new Date()) {
  const y = Number(academicYear(now).slice(0, 4));
  return [y - 1, y, y + 1].map((s) => `${s}/${s + 1}`);
}

export function schoolHeader({ school = '', teacher = '', year = '', term = '' } = {}) {
  return {
    school: normalizeSchool(school),
    teacher: String(teacher || '').trim(),
    year: String(year || '').trim(),
    term: String(term || '').trim(),
  };
}

// نص جاهز للنسخ أو الطباعة
export function headerText(h = {}) {
  const lines = [];
  if (h.school) lines.push(`المدرسة: ${h.school}`);
  if (h.teacher) lines.push(`المعلم: ${h.teacher}`);
  const when = [h.year, h.term].filter(Boolean).join(' — ');
  if (when) lines.push(`السنة الدراسية: ${when}`);
  return lines.join('\n');
}

export function worksLine({ total = 0, approved = 0 } = {}) {
  const t = Number(total) || 0;
  const a = Number(approved) || 0;
  if (!t) return 'لسه مفيش أعمال محفوظة';
  const parts = [`${ar(t)} عمل محفوظ`];
  parts.push(a ? `${ar(a)} معتمد` : 'مفيش حاجة معتمدة لسه');
  return parts.join(' · ');
}
