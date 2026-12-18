// ===========================================================
// مكتبة المعلمين المشتركة — تجهيز العنصر قبل النشر
// مفيش أي نداء موديل هنا: بننشر اللي المعلم عمله بالفعل.
// ===========================================================
import { createHash } from 'node:crypto';

// الأنواع اللي تنفع تتنشر (نفس أنواع generations + الحكاية)
export const LIBRARY_KINDS = ['lesson', 'exam', 'game', 'worksheet', 'bank', 'levels', 'simplify', 'doc', 'story'];

export const KIND_AR = {
  lesson: 'تحضير درس',
  exam: 'امتحان',
  game: 'لعبة',
  worksheet: 'ورقة عمل',
  bank: 'بنك أسئلة',
  levels: 'تدرّج نص',
  simplify: 'تبسيط',
  doc: 'مستند',
  story: 'حكاية',
};

export const GAME_TYPE_AR = {
  quiz: 'اختيار من متعدد',
  cards: 'كروت',
  words: 'كلمات',
  escape: 'غرفة هروب',
  show: 'مسابقة الفصل',
};

// بصمة المحتوى: نفس العمل لو اتنشر تاني بيتحدّث بدل ما يتكرر
export function itemHash({ kind, title, output, html = '' }) {
  const payload = JSON.stringify({ kind, title: String(title || '').trim(), output: output || {}, html: html ? String(html).length : 0 });
  return createHash('sha256').update(payload).digest('hex').slice(0, 32);
}

// هل المخرج فيه حاجة تستاهل تتنشر؟ (مخرج فاضي أو تجريبي مايتنشرش)
export function looksPublishable(kind, output, html) {
  if (!LIBRARY_KINDS.includes(kind)) return { ok: false, reason: 'النوع ده ماينفعش يتنشر في المكتبة.' };
  const out = output || {};
  const count =
    (out.questions?.length || 0) + (out.pairs?.length || 0) + (out.steps?.length || 0) +
    (out.scenes?.length || 0) + (out.objectives?.length || 0) + (out.exercises?.length || 0) +
    (out.items?.length || 0) + (out.levels?.length || 0);
  if (!count && !html) return { ok: false, reason: 'العمل ده فاضي، مفيش حاجة تتنشر منه.' };
  return { ok: true, reason: null };
}

export function gameTypeOf(output) {
  const t = String(output?.gameType || output?.type || '').trim();
  return t || null;
}

// الصف اللي بيتعرض في كارت المكتبة (من غير الحمولة نفسها)
export function cardOf(row) {
  return {
    id: row.id,
    kind: row.kind,
    kindAr: KIND_AR[row.kind] || row.kind,
    title: row.title,
    description: row.description || '',
    subject: row.subject || '',
    grade: row.grade || '',
    gameType: row.game_type || null,
    gameTypeAr: row.game_type ? (GAME_TYPE_AR[row.game_type] || row.game_type) : null,
    author: row.author || 'معلم أُفُق',
    downloads: Number(row.downloads) || 0,
    views: Number(row.views) || 0,
    mine: row.mine === true,
    createdAt: row.created_at || null,
  };
}

export function cleanTitle(t, fallback = 'عمل منشور') {
  const s = String(t || '').replace(/\s+/g, ' ').trim();
  return (s || fallback).slice(0, 160);
}

export function cleanText(t, max = 400) {
  const s = String(t || '').replace(/\s+/g, ' ').trim();
  return s ? s.slice(0, max) : null;
}
