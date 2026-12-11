// ===========================================================
// استخراج نص المنهج صفحة بصفحة
// أهم حاجة هنا: رقم الصفحة يتحفظ مع كل نص، عشان الرد يقول «صفحة ٤٧»
// ===========================================================

function clean(text) {
  return String(text || '')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// ===========================================================
// ١) إصلاح اتجاه النص العربي في الـPDF
// ===========================================================
// المشكلة: الـPDF بيرسم العربي من اليمين للشمال، لكن المستخرج بيرجّع
// القطع إما بترتيب الشاشة أو بحروف مقلوبة. النتيجة نص شكله مقلوب
// ومش بيتلاقى بالبحث.
//
// الحل: بنستخدم إحداثيات كل قطعة (x, y) بدل ترتيبها في الملف:
//   ١) بنجمع القطع اللي على نفس السطر (y متقارب)
//   ٢) بنرتّبها من اليمين للشمال (x تنازلي) = الترتيب المنطقي للعربي
//   ٣) بنصلّح أي قطعة حروفها مقلوبة
//   ٤) بنرجّع ترتيب الأرقام والكلام الإنجليزي (LTR) زي ما كان

const AR_CHAR = /[\u0600-\u06FF]/;
const LTR_CHAR = /[0-9\u0660-\u0669\u06F0-\u06F9A-Za-z]/;
const LTR_JOIN = /[0-9\u0660-\u0669\u06F0-\u06F9A-Za-z/.,:%+\-=]/;

// كلمات قصيرة بتبان مقلوبة في النص المقلوب
const REVERSED_WORDS = new Set(['يف', 'نم', 'ىلع', 'وه', 'يه', 'نأ', 'اذه', 'ىلإ', 'نع', 'كلذ']);

// بنقيّم «معقولية» الكلمة ككلمة عربية: السوابق واللواحق الشائعة
// بتفرق بين «والعمليات» و«تايلمعلاو»
const GOOD_BIGRAMS = ['ال', 'من', 'في', 'عل', 'مع', 'ست', 'تع', 'تن', 'مت', 'مس',
  'ية', 'ات', 'ون', 'ين', 'ان', 'ار', 'وم', 'وي', 'ها', 'هم', 'نا', 'است'];

function plausibility(word) {
  let score = 0;
  if (word.startsWith('ال')) score += 3;
  if (word.endsWith('ة')) score += 2;
  if (/(ات|ون|ين|ية|ها|هم|نا|كم|وا)$/.test(word)) score += 2;
  if (/[لكف]$/.test(word)) score -= 3;          // حروف السوابق في آخر الكلمة = مقلوبة
  if (/[أءئ]$/.test(word)) score -= 2;
  if (/^[وفبكل]/.test(word)) score += 1;
  for (const b of GOOD_BIGRAMS) {
    if (word.includes(b)) score += 1;
  }
  return score;
}

// كلمات عربية سليمة بتنتهي بـ«لا» — مش مقلوبة
const LEGIT_LA = new Set(['مثلا', 'أولا', 'اولا', 'إلا', 'الا', 'لولا', 'هلا', 'علا', 'حلا', 'تلا', 'كلا', 'لا']);

// هل حروف الكلمة نفسها مقلوبة؟
// القاعدة الأساسية: «ال» في أول الكلمة = الكلمة سليمة، منلمسهاش
export function isCharReversed(word) {
  if (!AR_CHAR.test(word)) return false;
  if (REVERSED_WORDS.has(word)) return true;
  if (word.length < 2) return false;
  if (word.startsWith('ال')) return false;
  if (LEGIT_LA.has(word)) return false;
  if (word.startsWith('ة')) return true;
  if (word.endsWith('لا') && word.length >= 4 && !LEGIT_LA.has(word)) return true;

  // حالة تانية: الكلمة معكوسة و«ال» بتاعتها في الآخر بعد السوابق (وال، بال، كال…)
  const rev = [...word].reverse().join('');
  if (/^[وفبكل]?ال/.test(rev) && plausibility(rev) >= plausibility(word) + 3) return true;
  return false;
}

// بنعكس الكلمة، وبنرجّع الأرقام والإنجليزي لترتيبهم
export function reverseKeepLtr(text) {
  const chars = [...String(text)].reverse();
  let i = 0;
  while (i < chars.length) {
    if (LTR_CHAR.test(chars[i])) {
      let j = i;
      while (j < chars.length && LTR_JOIN.test(chars[j])) j += 1;
      const run = chars.slice(i, j).reverse();
      for (let k = 0; k < run.length; k += 1) chars[i + k] = run[k];
      i = j;
    } else {
      i += 1;
    }
  }
  return chars.join('');
}

function fixWord(word) {
  if (!word) return '';
  if (!AR_CHAR.test(word)) return word;     // أرقام أو إنجليزي: زي ما هو
  // بنفصل علامات الترقيم من الأول والآخر قبل الحكم على الكلمة
  const m = word.match(/^([^\u0600-\u06FF]*)([\u0600-\u06FF]+)([^\u0600-\u06FF]*)$/);
  if (!m) return isCharReversed(word) ? reverseKeepLtr(word) : word;
  const pre = m[1];
  const core = m[2];
  const post = m[3];
  if (!isCharReversed(core)) return word;
  return pre + reverseKeepLtr(core) + post;
}

// القطعة ممكن تكون فيها أكتر من كلمة، فبنصلّح كل كلمة لوحدها
function fixToken(raw) {
  const t = String(raw || '').trim();
  if (!t) return '';
  return t.split(/\s+/).map(fixWord).join(' ');
}

// بنحوّل قطع النص المرتّبة بصريًا إلى سطور منطقية
export function visualToLogical(items) {
  const rows = [];
  for (const it of items || []) {
    const str = it && it.str;
    if (!str || !str.trim()) continue;
    const tr = it.transform || [1, 0, 0, 1, 0, 0];
    const x = tr[4];
    const y = tr[5];
    let row = null;
    for (const r of rows) {
      if (Math.abs(r.y - y) < 3) { row = r; break; }
    }
    if (!row) { row = { y, items: [] }; rows.push(row); }
    row.items.push({ x, str });
  }

  rows.sort((a, b) => b.y - a.y);   // من فوق لتحت

  const lines = rows.map((row) => {
    // السطر عربي ولا إنجليزي؟ الترتيب بيعتمد على كده
    let arabicChars = 0;
    let latinChars = 0;
    for (const it of row.items) {
      const m = it.str.match(/[\u0600-\u06FF]/g);
      if (m) arabicChars += m.length;
      const l = it.str.match(/[A-Za-z]/g);
      if (l) latinChars += l.length;
    }
    const rtl = arabicChars >= latinChars && arabicChars > 0;

    row.items.sort((a, b) => (rtl ? b.x - a.x : a.x - b.x));
    const tokens = row.items.map((i) => fixToken(i.str)).filter(Boolean);

    if (rtl) {
      // بنرجّع ترتيب أي مقطع إنجليزي/أرقام متجاور (اتعكس مع السطر العربي)
      let i = 0;
      while (i < tokens.length) {
        if (!AR_CHAR.test(tokens[i])) {
          let j = i;
          while (j < tokens.length && !AR_CHAR.test(tokens[j])) j += 1;
          if (j - i > 1) tokens.splice(i, j - i, ...tokens.slice(i, j).reverse());
          i = j;
        } else {
          i += 1;
        }
      }
    }
    return tokens.join(' ').replace(/\s+/g, ' ').trim();
  });

  return lines.filter(Boolean).join('\n');
}

// ---------- PDF ----------
async function extractPdf(buffer) {
  const mod = await import('pdf-parse/lib/pdf-parse.js');
  const pdfParse = mod.default || mod;
  const pages = [];

  let data;
  try {
    data = await pdfParse(buffer, {
      // بنستقبل كل صفحة لوحدها، وبنعيد بناء سطورها من الإحداثيات
      pagerender: async (pageData) => {
        const tc = await pageData.getTextContent({
          normalizeWhitespace: false,
          disableCombineTextItems: false,
        });
        const text = clean(visualToLogical(tc.items));
        pages.push(text);
        return text;
      },
    });
  } catch (e) {
    if (!pages.length) {
      throw new Error(`ماحصلش قراءة الـPDF (${e.message}). لو الملف صور مسح ضوئي فده متوقع ومحتاج OCR.`);
    }
    data = { numpages: pages.length };
  }

  return {
    pages: pages.map((content, i) => ({ page_number: i + 1, content })).filter((p) => p.content),
    pageCount: data.numpages || pages.length,
    kind: 'pdf',
    note: null,
  };
}

// ---------- DOCX ----------
// ملفات Word مفيهاش صفحات ثابتة، فبنقسّم النص لأقسام متساوية ونقول ده صريح
async function extractDocx(buffer) {
  const mammoth = (await import('mammoth')).default || (await import('mammoth'));
  const { value } = await mammoth.extractRawText({ buffer });
  const paragraphs = String(value || '')
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const sections = [];
  let current = '';
  for (const p of paragraphs) {
    if (current.length + p.length > 1600 && current.length > 400) {
      sections.push(current.trim());
      current = '';
    }
    current += p + '\n';
  }
  if (current.trim()) sections.push(current.trim());

  return {
    pages: sections.map((content, i) => ({ page_number: i + 1, content })),
    pageCount: sections.length,
    kind: 'docx',
    note: 'ملف Word مفيهوش صفحات ثابتة، فأرقام «الصفحات» هنا أقسام متساوية من النص وليست صفحات الطباعة.',
  };
}

// ---------- TXT ----------
async function extractTxt(buffer) {
  const text = clean(buffer.toString('utf8'));
  const size = 2200;
  const chunks = [];
  for (let i = 0; i < text.length; i += size) chunks.push(text.slice(i, i + size));
  return {
    pages: chunks.map((content, i) => ({ page_number: i + 1, content })),
    pageCount: chunks.length,
    kind: 'txt',
    note: 'ملف نصي، فأرقام الصفحات هنا أقسام متساوية من النص.',
  };
}

export async function extractPages(buffer, fileName = '') {
  const name = String(fileName).toLowerCase();
  let out;
  if (name.endsWith('.pdf')) out = await extractPdf(buffer);
  else if (name.endsWith('.docx')) out = await extractDocx(buffer);
  else if (name.endsWith('.txt')) out = await extractTxt(buffer);
  else if (name.endsWith('.doc')) {
    throw new Error('ملف .doc القديم مش مدعوم. افتحه في Word واحفظه .docx وبعدين ارفعه.');
  } else {
    throw new Error('نوع الملف مش مدعوم. المسموح: PDF أو DOCX أو TXT.');
  }

  const totalChars = out.pages.reduce((s, p) => s + p.content.replace(/\s/g, '').length, 0);
  // أقل من 80 حرف في الملف كله = غالبًا صور مسح ضوئي مش نص
  const hasText = totalChars >= 80;
  // متوسط أقل من 40 حرف للصفحة = الصفحات صور، محتاجة OCR
  const avgChars = out.pageCount ? totalChars / out.pageCount : 0;
  const looksScanned = !hasText || avgChars < 40;
  return { ...out, hasText, totalChars, avgChars, looksScanned };
}
