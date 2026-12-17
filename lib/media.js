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

// اسم آمن للتخزين: ASCII بس (حروف لاتينية وأرقام وشرطات) + جزء عشوائي + الامتداد.
// Supabase بيرفض أي مفتاح فيه حروف مش ASCII، فممنوع أي حرف عربي هنا.
export function safeName(name, rand = Math.random) {
  const ext = extOf(name).replace(/[^a-z0-9]/g, '').slice(0, 8);
  const raw = String(name || '');
  const base = raw.slice(0, ext ? -(ext.length + 1) : undefined);
  const stem = base
    .normalize('NFKD')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .toLowerCase();
  const prefix = stem || 'file';
  const salt = Math.floor(Math.abs(Number(rand()) || 0) * 1e9).toString(36).slice(0, 6).padEnd(6, '0');
  return `${prefix}-${hash8(raw)}-${salt}${ext ? '.' + ext : ''}`;
}

// اسم الملف اللي بيتبعت مع الرفع نفسه: ASCII كمان، لأن التخزين بيفحصه
export function uploadFileName(path) {
  const parts = String(path || '').split('/');
  const last = parts[parts.length - 1] || 'file';
  const safe = last.replace(/[^a-zA-Z0-9._-]/g, '_');
  return /[a-zA-Z0-9]/.test(safe) ? safe : 'file';
}

// رسالة عربية مفهومة بدل نص التخزين الخام
export function uploadErrorMessage(raw) {
  const m = String(raw || '');
  if (/invalid key/i.test(m)) {
    return 'الملف اترفض من التخزين بسبب اسمه. جرّب ترفعه تاني — النسخة الجديدة بتحوّل الاسم لحروف إنجليزي. لو اتكرر، غيّر اسم الملف لحروف إنجليزي.';
  }
  if (/payload too large|exceeded the maximum/i.test(m)) return 'الملف أكبر من الحد المسموح للتخزين. اضغطه أو قسّمه.';
  if (/bucket/i.test(m)) return 'مخزن الميديا لسه مش متجهز. نفّذ كتلة SQL بتاعة media_items و bucket media مرة واحدة.';
  if (/jwt|token|expired/i.test(m)) return 'لينك الرفع انتهى. جرّب ترفع الملف تاني.';
  if (/duplicate/i.test(m)) return 'الملف موجود بالفعل بنفس الاسم. غيّر الاسم أو ارفعه باسم تاني.';
  return `الرفع للتخزين فشل. جرّب تاني، ولو اتكرر ابعت الرسالة دي للمسؤول: ${m.slice(0, 120)}`;
}

// هل المفتاح آمن للتخزين؟
export function isStorageSafe(key) {
  return /^[A-Za-z0-9._/-]+$/.test(String(key || ''));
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
  const uidSafe = uid.replace(/[^A-Za-z0-9-]/g, '') || `user-${hash8(uid)}`;
  const path = `${uidSafe}/${cur}/${lesson}/${safeName(fileName)}`;
  if (isStorageSafe(path)) return path;
  return `${uidSafe}/${cur}/${lesson}/file-${hash8(path)}.${extOf(fileName) || 'bin'}`;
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
