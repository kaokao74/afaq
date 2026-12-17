// ===========================================================
// سمة المصدر: كل هدف وكل سؤال بياخد وسم واحد من اتنين
//   curriculum = «من المنهج»  → فيه جملة موجودة حرفيًا في صفحات الكتاب المسحوبة
//   generated  = «استرشادي»   → الموديل كتبه، مش من نص الكتاب
// الوسم مش زينة: بيتحسب بمطابقة كلمات حقيقية (٤ كلمات متتالية) بين
// نص العنصر ونص صفحات المنهج اللي رجعت من المكتبة.
// ===========================================================

export const SOURCE_TAGS = {
  curriculum: 'من المنهج',
  paper: 'من ورقك',
  generated: 'استرشادي',
};

export const SOURCE_EXPLAIN =
  '«من المنهج» يعني الجملة موجودة في نص الكتاب المرفوع، و«من ورقك» يعني جاية من ورق أنت صورته، و«استرشادي» يعني الموديل كتبها — راجعها قبل ما تطبعها.';

const WINDOW = 4;

export function normAr(text) {
  return String(text || '')
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function words(text) {
  const n = normAr(text);
  return n ? n.split(' ') : [];
}

// كل نوافذ ٤ كلمات من نص العنصر
export function windowsOf(text, size = WINDOW) {
  const w = words(text);
  const out = [];
  for (let i = 0; i + size <= w.length; i += 1) out.push(w.slice(i, i + size).join(' '));
  return out;
}

export function pageText(pages) {
  const list = Array.isArray(pages) ? pages : [];
  return normAr(list.map((p) => (typeof p === 'string' ? p : p?.text || p?.content || '')).join(' \n '));
}

// هل العنصر فيه جملة من الكتاب؟ (٤ كلمات متتالية بنفس الترتيب)
export function isFromCurriculum(text, bookText, size = WINDOW) {
  const hay = typeof bookText === 'string' && bookText.startsWith(' ') ? bookText : ` ${normAr(bookText)} `;
  if (!hay.trim()) return false;
  for (const win of windowsOf(text, size)) {
    if (hay.includes(` ${win} `)) return true;
  }
  return false;
}

export function tagItem(text, bookText, size = WINDOW) {
  return isFromCurriculum(text, bookText, size) ? 'curriculum' : 'generated';
}

// سؤال: بنشوف نص السؤال + الإجابة + الفكرة
export function tagQuestion(q, bookText) {
  const blob = [q?.prompt, q?.text, q?.answer, q?.idea, q?.why].filter(Boolean).join(' ');
  return { ...q, source: tagItem(blob, bookText) };
}

export function tagQuestions(questions, bookText) {
  return (Array.isArray(questions) ? questions : []).map((q) => tagQuestion(q, bookText));
}

// أهداف الخطة: نصوص، فبنرجّع مصفوفة موازية
export function tagObjectives(objectives, bookText) {
  return (Array.isArray(objectives) ? objectives : []).map((o) => tagItem(typeof o === 'string' ? o : o?.text, bookText));
}

export function sourceStats(items) {
  const list = Array.isArray(items) ? items : [];
  let curriculum = 0;
  let generated = 0;
  for (const it of list) {
    const s = typeof it === 'string' ? it : it?.source;
    if (s === 'curriculum') curriculum += 1;
    else generated += 1;
  }
  return { curriculum, generated, total: list.length };
}

export function sourceLabel(source) {
  return SOURCE_TAGS[source] || SOURCE_TAGS.generated;
}
