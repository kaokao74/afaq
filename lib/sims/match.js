// ===========================================================
// مطابقة المحاكاة بالدرس: نفس تطبيع البحث العربي، ومن غير أي موديل.
// صفحة الدرس بتنادي simsFor({subject, grade, lesson}) وتشوف لو فيه محاكاة.
// ===========================================================
import { SIMS, simGrades } from './manifest.js';

export function norm(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// «ال» و«و» في أول الكلمة مابتفرقش في المطابقة
function bare(word) {
  return String(word || '').replace(/^[وف]?ال/, '').replace(/^[وف]/, '');
}

function tokens(text) {
  return norm(text).split(' ').map(bare).filter((w) => w.length >= 3);
}

function matches(haystack, needle) {
  const h = norm(haystack);
  const n = norm(needle);
  if (!n) return false;
  if (h.includes(n)) return true;
  const hn = h.split(' ').map(bare);
  const nn = tokens(needle);
  if (!nn.length) return false;
  // كل كلمات عنوان الدرس موجودة في المحاكاة (أو العكس) = مطابقة
  const inHay = nn.filter((t) => hn.some((w) => w === t || w.startsWith(t) || t.startsWith(w)));
  return inHay.length === nn.length;
}

// محاكيات الدرس: العنوان أو الكلمات المفتاحية
export function simsFor({ subject = '', grade = '', lesson = '' } = {}) {
  const out = [];
  for (const sim of SIMS) {
    if (subject && sim.subject && norm(sim.subject) !== norm(subject)) continue;
    const hitLesson = lesson && (matches(sim.title, lesson) || matches(sim.lesson, lesson));
    const hitKeywords = lesson && (sim.keywords || []).some((k) => matches(lesson, k) || matches(k, lesson));
    if (!hitLesson && !hitKeywords) continue;
    out.push(sim);
  }
  // نفس الصف الأول
  const g = norm(grade);
  const inGrade = (sim) => simGrades(sim).some((x) => norm(x) === g);
  out.sort((a, b) => (inGrade(b) ? 1 : 0) - (inGrade(a) ? 1 : 0));
  return out;
}

export function simsForLesson(opts) {
  return simsFor(opts)[0] || null;
}

// فلترة المكتبة: بحث حر + مادة + صف
export function filterSims({ q = '', subject = '', grade = '' } = {}) {
  const query = norm(q);
  return SIMS.filter((sim) => {
    if (subject && norm(sim.subject) !== norm(subject)) return false;
    if (grade && !simGrades(sim).some((x) => norm(x) === norm(grade))) return false;
    if (!query) return true;
    const hay = [sim.title, sim.subject, sim.lesson, sim.about, ...simGrades(sim), ...(sim.keywords || []), ...(sim.tags || [])].join(' ');
    return norm(hay).includes(query) || matches(hay, q);
  });
}
