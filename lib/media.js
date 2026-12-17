// ===========================================================
// مكتبة الميديا: فيديو أو عرض جاهز يرفعه المعلم، فيتخدم لأي معلم
// على نفس الدرس كأنه مخرج أُفُق — ومعه اختيار صريح «ولّد نسختك».
// ===========================================================
export const MEDIA_KINDS = ['video', 'slides'];

export const MEDIA_KIND_AR = { video: 'فيديو', slides: 'عرض' };

// حدود الحجم: الفيديو تقيل، العرض أخف
export const MEDIA_MAX_BYTES = { video: 200 * 1024 * 1024, slides: 60 * 1024 * 1024 };

export const MEDIA_MIME = {
  video: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v'],
  slides: [
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-powerpoint',
    'application/pdf',
  ],
};

const EXT_KIND = {
  mp4: 'video', webm: 'video', mov: 'video', m4v: 'video',
  pptx: 'slides', ppt: 'slides', pdf: 'slides',
};

export function extOf(name) {
  const s = String(name || '');
  const i = s.lastIndexOf('.');
  return i > 0 ? s.slice(i + 1).toLowerCase() : '';
}

export function kindOf(name, mime = '') {
  const byExt = EXT_KIND[extOf(name)];
  if (byExt) return byExt;
  const m = String(mime || '').toLowerCase();
  for (const k of MEDIA_KINDS) if (MEDIA_MIME[k].includes(m)) return k;
  return null;
}

export function maxBytesFor(kind) {
  return MEDIA_MAX_BYTES[kind] || 0;
}

// فحص الملف قبل الرفع: بيرجّع {ok, kind, reason}
export function checkFile({ name, size, type } = {}) {
  const kind = kindOf(name, type);
  if (!kind) return { ok: false, kind: null, reason: 'الملف لازم يكون فيديو (mp4/webm/mov) أو عرض (pptx/ppt/pdf).' };
  const bytes = Number(size) || 0;
  if (!bytes) return { ok: false, kind, reason: 'الملف فاضي.' };
  const cap = maxBytesFor(kind);
  if (bytes > cap) {
    return { ok: false, kind, reason: `${MEDIA_KIND_AR[kind]} أكبر من الحد (${Math.round(cap / (1024 * 1024))} ميجا).` };
  }
  return { ok: true, kind, reason: null };
}

// اسم آمن للتخزين: لاتيني وأرقام وشرطات بس (المسار في التخزين مايستحملش عربي)
export function safeName(name) {
  const ext = extOf(name);
  const base = String(name || '')
    .slice(0, ext ? -(ext.length + 1) : undefined)
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  const stem = base && /[a-zA-Z0-9]/.test(base) ? base : 'media';
  return `${stem || 'media'}-${hash8(String(name || ''))}${ext ? '.' + ext : ''}`;
}

// بصمة قصيرة عشان اسمين متشابهين مايدعموش بعض
export function hash8(text) {
  let h = 2166136261;
  const s = String(text || '');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36).slice(0, 8).padStart(8, '0');
}

// مسار التخزين: فولدر باسم المستخدم، وبعدين المنهج والدرس
export function storagePath({ userId, curriculumId, lessonKey: key, fileName }) {
  const uid = String(userId || '').trim();
  if (!uid) return null;
  // مفتاح الدرس عربي في الغالب: لو مالوش حروف لاتينية بناخد بصمة قصيرة بدل شرطة فاضية
  const slug = (value, fallback) => {
    const raw = String(value || '');
    const clean = raw.replace(/[^a-zA-Z0-9-]/g, '').replace(/^-+|-+$/g, '').slice(0, 60);
    return /[a-zA-Z0-9]/.test(clean) ? clean : `${fallback}-${hash8(raw)}`;
  };
  const cur = slug(curriculumId || 'general', 'cur');
  const lesson = slug(key || 'lesson', 'lesson');
  return `${uid}/${cur}/${lesson}/${safeName(fileName)}`;
}

// عنوان من اسم الملف: نشيل الامتداد والشرطات
export function titleFromFile(name) {
  const ext = extOf(name);
  const base = String(name || '').slice(0, ext ? -(ext.length + 1) : undefined);
  const t = base.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return t || 'ميديا الدرس';
}

// سطر المصدر اللي بيظهر للمعلم: مين رفع الملف، وإن ده مش توليد
export function mediaLabel(item = {}) {
  const kind = MEDIA_KIND_AR[item.kind] || 'ملف';
  const who = String(item.uploader || '').trim();
  return who ? `${kind} من مكتبة المحتوى — رفعه ${who}` : `${kind} من مكتبة المحتوى`;
}

// هل الملف ينفع يتعرض جوه الصفحة ولا ينزل تحميل؟
export function canEmbed(kind, mime = '') {
  if (kind === 'video') return MEDIA_MIME.video.includes(String(mime).toLowerCase());
  return false; // العروض بتتحمّل أو تفتح في تاب جديد
}
