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

// «ال» و«و» في أول الكلمة مابتفرقش في المطابقة — للعربي بس.
// كلمة إنجليزي زي alligator أو also مبتتبدأش بـ«ال»، فمنلمسهاش.
function bare(word) {
  const w = String(word || '');
  if (/^[a-z]/i.test(w)) return w;
  return w.replace(/^[وف]?ال/, '').replace(/^[وف]/, '');
}

function tokens(text) {
  return norm(text).split(' ').map(bare).filter((w) => w.length >= 3);
}

// كلمة قصيرة زي «مع» أو «ما» كانت بتخلي أي درس يطابق أي محاكاة،
// فبنطابق على الكلمات المعتبرة بس (٣ حروف أو أكتر)، والبَدْء المشترك
// للكلمات الطويلة فقط.
function strong(word) {
  return String(word || '').length >= 3;
}

function matches(haystack, needle) {
  const h = norm(haystack);
  const n = norm(needle);
  if (!n) return false;
  if (h.includes(n)) return true;
  const hn = h.split(' ').map(bare).filter(strong);
  const nn = tokens(needle);
  if (!nn.length) return false;
  const hit = (t) => hn.some((w) => w === t || (w.length >= 4 && t.length >= 4 && (w.startsWith(t) || t.startsWith(w))));
  const inHay = nn.filter(hit);
  return inHay.length === nn.length;
}

// محاكيات الدرس: العنوان أو الكلمات المفتاحية.
// الدرس اللي عنوانه مطابق بياخد الأولوية على درس بيتشاركه كلمة مفتاحية
// (مثال: «مقارنة الكسور العشرية» تروح لمحاكاة الكسور العشرية، مش للكسور).
export function simsFor({ subject = '', grade = '', lesson = '' } = {}) {
  if (!lesson) return [];
  const g = norm(grade);
  const inGrade = (sim) => (g ? simGrades(sim).some((x) => norm(x) === g) : false);
  const scored = [];
  for (const sim of SIMS) {
    if (subject && sim.subject && norm(sim.subject) !== norm(subject)) continue;
    let score = 0;
    const patterns = sim.matches || [];
    const byPattern = patterns.some((p) => {
      try { return new RegExp(p).test(norm(lesson)); } catch { return false; }
    });
    if (byPattern || norm(sim.lesson) === norm(lesson) || norm(sim.title) === norm(lesson)) score = 4;
    else if (matches(sim.lesson, lesson) || matches(sim.title, lesson)) score = 3;
    else if ((sim.keywords || []).some((k) => {
      // الكلمة المفتاحية لازم تكون عبارة كاملة تظهر في عنوان الدرس
      // (مش مطابقة كلمة-كلمة، عشان «حرف» ما تجيبش «حرف الألف»).
      const kk = norm(k);
      const ll = norm(lesson);
      if (kk.length < 5) return false;
      return ll.includes(kk) || (ll.length >= 5 && kk.includes(ll));
    })) score = 1;
    if (!score) continue;
    scored.push({ sim, score });
  }
  scored.sort((a, b) => (b.score - a.score) || ((inGrade(b.sim) ? 1 : 0) - (inGrade(a.sim) ? 1 : 0)) || ((a.sim.order || 999) - (b.sim.order || 999)));
  return scored.map((x) => x.sim);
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
