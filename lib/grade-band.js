// ===========================================================
// فرق السنّ: الصفوف ١-٣ مش زي ٤-٦.
// نفس الدرس بيتكتب للصغير بجملة أقصر وكلمات من بيته، وللكبير بعمق أكتر.
// ===========================================================

export const BANDS = {
  lower: {
    key: 'lower',
    label: 'الصفوف الأول والتاني والتالت',
    rules: [
      'الجملة قصيرة: ٧ كلمات في المتوسط، وبحد أقصى ١٢ كلمة.',
      'كلمات من عالم الطفل: البيت، المدرسة، الشارع، اللعب، الأكل، الأسرة.',
      'كل فكرة جديدة معاها مثال واحد محسوس (حاجة يشوفها أو يلمسها)، وممنوع مثال مجرد.',
      'ممنوع مصطلح جديد من غير تشبيه بسيط في نفس الجملة.',
      'الأسئلة مباشرة: «إيه…»، «فين…»، «كام…»، «إيه اللي يحصل لو…». ممنوع «حلّل» و«استنتج» و«قارن من حيث».',
      'الأرقام صغيرة، والحساب في خطوة واحدة.',
      'ممنوع أي إشارة لامتحان أو درجة في الشرح.',
    ],
  },
  upper: {
    key: 'upper',
    label: 'الصفوف الرابع والخامس والسادس',
    rules: [
      'الجملة تقدر توصل ١٨ كلمة، ومسموح فقرة قصيرة (٣-٤ جمل).',
      'مسموح مصطلحات الدرس الرسمية، مع تعريفها مرة واحدة عند أول ذكر.',
      'الأمثلة من البيئة المصرية (النيل، السوق، المصنع، المحافظة) مع ربط بالسبب والنتيجة.',
      'الأسئلة تقدر تطلب مقارنة أو تفسير أو تطبيق في موقف جديد.',
      'مسموح خطوتين حساب أو استنتاج من جدول/خريطة.',
    ],
  },
};

const AR_DIGITS = { '١': 1, '٢': 2, '٣': 3, '٤': 4, '٥': 5, '٦': 6, '٠': 0 };

// رقم الصف من الاسم: «الثالث الابتدائي» → ٣
export function gradeNumber(grade) {
  const text = String(grade || '')
    .replace(/[٠-٩]/g, (d) => String(AR_DIGITS[d] ?? d))
    .replace(/\s+/g, ' ')
    .trim();
  const digit = text.match(/[1-6]/);
  if (digit) return Number(digit[0]);
  const names = [['اول', 1], ['ثاني', 2], ['ثالث', 3], ['رابع', 4], ['خامس', 5], ['سادس', 6]];
  const norm = text.replace(/[أإآ]/g, 'ا').replace(/^ال/, '').toLowerCase();
  for (const [name, n] of names) if (norm.startsWith(name)) return n;
  return null;
}

export function bandOf(grade) {
  const n = gradeNumber(grade);
  if (!n) return 'upper'; // مش معروف؟ نفترض الكبير: أقل ضرر من تبسيط زيادة
  return n <= 3 ? 'lower' : 'upper';
}

export function bandRules(grade) {
  return BANDS[bandOf(grade)].rules;
}

// سطور جاهزة تتحط في أي برومبت
export function gradeGuide(grade) {
  const band = bandOf(grade);
  const b = BANDS[band];
  return `قواعد مستوى الصف (${grade || 'غير محدد'} — ${b.label}):\n- ${b.rules.join('\n- ')}`;
}

// فحص سريع: جملة أطول من المسموح في مستوى الصغير؟
export function longSentences(text, grade) {
  const band = bandOf(grade);
  if (band !== 'lower') return [];
  const sentences = String(text || '').split(/[.!؟\n]+/).map((s) => s.trim()).filter(Boolean);
  return sentences
    .map((s) => ({ sentence: s, words: s.split(/\s+/).filter(Boolean).length }))
    .filter((s) => s.words > 12);
}
