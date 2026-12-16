// ===========================================================
// المستندات الصفّية: تذكرة خروج، رسالة لولي الأمر، روبرك، ورقة عمل سريعة
// كل مستند بيتولّد مرة واحدة، بيتحفظ في «أعمالي»، ويتصدّر Word أو PDF.
// ===========================================================

export const DOC_TYPES = [
  { id: 'exit', label: 'تذكرة خروج', hint: '٣ أسئلة سريعة آخر الحصة' },
  { id: 'parent', label: 'رسالة لولي أمر', hint: 'رسالة قصيرة ومحترمة' },
  { id: 'rubric', label: 'روبرك تقييم', hint: 'معايير ومستويات' },
  { id: 'quick', label: 'ورقة عمل سريعة', hint: '٦ تمارين ومفتاح إجابة' },
];

export const DOC_IDS = DOC_TYPES.map((d) => d.id);

export function docSpec(id) {
  return DOC_TYPES.find((d) => d.id === id) || null;
}

const SHAPE = `{
  "title": "عنوان المستند",
  "intro": "سطر واحد يقول المستند ده إيه (اختياري)",
  "sections": [{"heading": "عنوان القسم", "lines": ["سطر", "سطر"]}],
  "answers": ["إجابة نموذجية لسؤال ١"]
}`;

const RULES = `قواعد:
- عربي مصري واضح، بدون إيموجي وبدون رموز غريبة.
- كل سطر في lines جملة كاملة مفيدة، مش كلمة واحدة.
- من ٢ لـ٤ أقسام، وكل قسم من ٣ لـ٨ أسطر.
- مفيش أي كلام خارج الـJSON.`;

const BODY = {
  exit: `انت بتعمل «تذكرة خروج» يوزعها المعلم في آخر الحصة، عشان يعرف مين فهم ومين محتاج مراجعة.
المخرج JSON بالشكل ده بالظبط:
${SHAPE}
- قسم «الأسئلة» فيه من ٣ لـ٥ أسئلة قصيرة، كل سؤال في سطر مرقّم.
- قسم «إيه اللي بيتقاس» فيه سطر لكل سؤال يقول المعلم يستفيد إيه من إجابة الطالب.
- answers فيه إجابة قصيرة لكل سؤال بنفس الترتيب.
${RULES}`,

  parent: `انت بتكتب رسالة قصيرة من المعلم لولي أمر طالب.
المخرج JSON بالشكل ده بالظبط:
${SHAPE}
- قسم «الرسالة» فيه ٣ لـ٥ أسطر بس: تحية، اللي اتعمل، اللي مطلوب من البيت، وشكر في الآخر.
- لهجة محترمة وواضحة، بدون لوم وبدون تهديد.
- قسم «لو حبّ يتواصل» فيه سطرين: إمتى وأزاي يرد على المعلم.
- answers فاضية [].
${RULES}`,

  rubric: `انت بتعمل «روبرك تقييم» يستخدمه المعلم في تصحيح أداء أو مشروع.
المخرج JSON بالشكل ده بالظبط:
${SHAPE}
- قسم «المعايير» فيه من ٣ لـ٥ معايير، وكل سطر بالشكل: اسم المعيار — ٤: وصف المستوى الممتاز | ٣: جيد | ٢: مقبول | ١: محتاج دعم.
- قسم «طريقة الحساب» فيه سطرين: الدرجة من كام، وإزاي تتحول لنسبة.
- answers فاضية [].
${RULES}`,

  quick: `انت بتعمل «ورقة عمل سريعة» تتطبع في نص صفحة.
المخرج JSON بالشكل ده بالظبط:
${SHAPE}
- قسم «التمارين» فيه من ٥ لـ٧ تمارين قصيرة، متدرجة من السهل للصعب، كل تمرين في سطر مرقّم.
- answers فيه إجابة قصيرة لكل تمرين بنفس الترتيب.
${RULES}`,
};

// المخرج لازم يكون بالشكل ده عشان يتعرض ويتصدّر
export function normalizeDoc(data, type, { lesson = '', subject = '', grade = '' } = {}) {
  const spec = docSpec(type);
  if (!spec) return null;
  const sections = (Array.isArray(data?.sections) ? data.sections : [])
    .map((s) => ({
      heading: String(s?.heading || '').trim(),
      lines: (Array.isArray(s?.lines) ? s.lines : []).map((l) => String(l || '').trim()).filter(Boolean),
    }))
    .filter((s) => s.heading && s.lines.length)
    .slice(0, 4);
  if (!sections.length) return null;
  const answers = (Array.isArray(data?.answers) ? data.answers : [])
    .map((a) => String(a || '').trim())
    .filter(Boolean)
    .slice(0, 10);
  return {
    docType: type,
    title: String(data?.title || '').trim() || docTitle(type, lesson, subject, grade),
    intro: String(data?.intro || '').trim(),
    sections,
    answers,
  };
}

export function docTitle(type, lesson = '', subject = '', grade = '') {
  const spec = docSpec(type);
  const name = spec ? spec.label : 'مستند';
  const who = [subject, grade].filter(Boolean).join(' — ');
  if (lesson) return `${name}: ${lesson}${who ? ` (${who})` : ''}`;
  return who ? `${name} — ${who}` : name;
}

export function docPrompt(type, { lesson = '', subject = '', grade = '', ctx = null, notes = '' } = {}) {
  const body = BODY[type];
  if (!body) return null;
  const pages = ctx?.pages || [];
  const sources = pages.length
    ? `\nصفحات من الكتاب (استخدمها كأساس للمحتوى):\n${pages.map((p) => `- صفحة ${p.page_number}: ${String(p.content || '').slice(0, 700)}`).join('\n')}`
    : '\nمفيش صفحات من الكتاب متاحة للموضوع ده، فاعتمد على المنهج العام للصف.';
  const extra = notes ? `\nملاحظات المعلم: ${notes}` : '';
  return {
    system: `${body}`,
    user: `الدرس/الموضوع: ${lesson || 'غير محدد'}
المادة: ${subject || '—'} — الصف: ${grade || '—'}${extra}${sources}`,
  };
}

export function docsNote(grounded) {
  return grounded
    ? null
    : 'المستند ده مش مبني على صفحات من الكتاب، لأن مفيش منهج مفهرس للمادة والصف دول. راجعه قبل ما توزّعه.';
}
