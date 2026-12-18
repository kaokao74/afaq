// أدوات تنسيق عربية مشتركة

const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

// بنحوّل الأرقام لعربية-هندية في العرض بس، القيم في الداتابيز تفضل إنجليزي
export function ar(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[0-9]/g, (d) => AR_DIGITS[Number(d)]);
}

export function arDate(iso) {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long' }).format(d);
  } catch { return ''; }
}

export function relTime(iso) {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return 'الآن';
  if (mins < 60) {
    if (mins <= 1) return 'من دقيقة';
    if (mins === 2) return 'من دقيقتين';
    if (mins <= 10) return `من ${ar(mins)} دقايق`;
    return `من ${ar(mins)} دقيقة`;
  }
  const hours = Math.round(mins / 60);
  if (hours < 24) {
    if (hours === 1) return 'من ساعة';
    if (hours === 2) return 'من ساعتين';
    if (hours <= 10) return `من ${ar(hours)} ساعات`;
    return `من ${ar(hours)} ساعة`;
  }
  const days = Math.round(hours / 24);
  if (days === 1) return 'أمبارح';
  if (days < 7) {
    if (days === 2) return 'من يومين';
    if (days <= 10) return `من ${ar(days)} أيام`;
    return `من ${ar(days)} يوم`;
  }
  return arDate(iso);
}

export const KIND_LABEL = {
  lesson: 'تحضير درس',
  exam: 'أسئلة واختبار',
  game: 'لعبة',
  worksheet: 'ورقة عمل',
  simplify: 'تبسيط مفهوم',
  doc: 'مستند صفّي',
  bank: 'بنك أسئلة',
  levels: 'تدرّج النص',
  chat: 'محادثة',
};

export const KIND_ICON = {
  lesson: '📘',
  exam: '📝',
  game: '🎯',
  worksheet: '📄',
  simplify: '💡',
  doc: 'worksheet',
  chat: '💬',
};

export const GRADES = [
  'الأول الابتدائي', 'الثاني الابتدائي', 'الثالث الابتدائي', 'الرابع الابتدائي',
  'الخامس الابتدائي', 'السادس الابتدائي',
];

export const SUBJECTS = ['رياضيات', 'علوم', 'لغة عربية', 'دراسات اجتماعية', 'اللغة الإنجليزية', 'لغة إنجليزية', 'تربية دينية'];
