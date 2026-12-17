// ===========================================================
// سياق المحادثة: لو السؤال بيذكر صف غير الصف اللي المحادثة مربوطة بيه،
// بنقول للمعلم بصراحة ونعرض عليه يفتح محادثة للصف اللي سأل عنه.
// مبنخمّنش: التحذير بيطلع بس لما الصف بيتذكر بالاسم في السؤال.
// ===========================================================

const GRADES_AR = [
  'الأول الابتدائي', 'الثاني الابتدائي', 'الثالث الابتدائي', 'الرابع الابتدائي',
  'الخامس الابتدائي', 'السادس الابتدائي', 'الأول الإعدادي', 'الثاني الإعدادي', 'الثالث الإعدادي',
];

const ORDINALS = ['اول', 'ثاني', 'ثالث', 'رابع', 'خامس', 'سادس'];

function norm(text) {
  return String(text || '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[\u064B-\u0652]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}


// بنشيل حروف الجر و«ال» من أول الكلمة: «للخامس» تبقى «خامس»
function wordsWithPrefixes(text) {
  const out = [];
  for (const w of String(text || '').split(' ')) {
    let x = w;
    for (let i = 0; i < 4; i += 1) {
      if (x.startsWith('ال')) { x = x.slice(2); continue; }
      if (x.length > 2 && 'ولبكف'.indexOf(x[0]) >= 0) { x = x.slice(1); continue; }
      break;
    }
    out.push(x);
  }
  return out;
}

// الصفوف المذكورة في نص السؤال، بالشكل الرسمي
export function gradesInText(text) {
  const t = norm(text);
  const out = [];
  for (const g of GRADES_AR) {
    const n = norm(g);
    if (t.includes(n)) { out.push(g); continue; }
    // «خامس ابتدائي» أو «للخامس الابتدائي» — الترتيب مع كلمة ابتدائي/إعدادي في نفس السؤال
    const ord = ORDINALS[GRADES_AR.indexOf(g) % 6];
    if (!ord) continue;
    const stage = g.indexOf('الإعدادي') >= 0 ? 'اعدادي' : 'ابتدائي';
    if (t.indexOf(stage) < 0) continue;
    if (wordsWithPrefixes(t).indexOf(ord) >= 0) out.push(g);
  }
  return [...new Set(out)];
}

// التحذير: بيرجع null لو مفيش تعارض
export function contextHint({ question, curriculum } = {}) {
  const cur = curriculum && typeof curriculum === 'object' ? curriculum : null;
  const bound = cur && cur.grade ? String(cur.grade).trim() : '';
  const asked = gradesInText(question);
  if (!bound || !asked.length) return null;
  const other = asked.find((g) => norm(g) !== norm(bound));
  if (!other) return null;
  const subject = cur && cur.subject ? String(cur.subject).trim() : '';
  return {
    mismatch: true,
    boundGrade: bound,
    askedGrade: other,
    subject: subject || null,
    message: `المحادثة دي مربوطة بمنهج ${bound}. سؤالك عن ${other} — تحب أفتح محادثة جديدة على ${other}؟`,
    action: {
      label: `افتح محادثة على ${other}`,
      grade: other,
      subject: subject || null,
    },
  };
}
