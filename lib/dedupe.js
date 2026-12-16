// ===========================================================
// منع تكرار نفس الكتاب: لو مدرس تاني رفع نفس الملف قبل كده،
// بنستخدم صف المنهج اللي عنده بدل ما نرفع ونفهرس من الأول.
// المنطق هنا نقي (من غير شبكة ولا قاعدة بيانات) عشان يتختبر لوحده.
// ===========================================================
import { createHash } from 'node:crypto';

// بصمة الملف: sha256 على البايتات نفسها.
// نفس الكتاب من نفس المصدر = نفس البصمة، حتى لو اسم الملف اتغير.
export function hashBuffer(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

// هل نستخدم الصف الموجود؟
// بنستخدمه بس لو مقروء بالكامل (indexed) وفيه صفحات، ومش هو نفس الصف بتاعنا.
export function canReuse(twin, myId) {
  if (!twin) return false;
  if (!twin.id || twin.id === myId) return false;
  if (twin.status !== 'indexed') return false;
  if (!twin.file_path) return false;
  if (!(Number(twin.page_count) > 0)) return false;
  return true;
}

// الملف بتاعنا في فولدر حسابنا؟ (شرط سياسة التخزين للحذف)
export function isOwnPath(path, userId) {
  if (!path || !userId) return false;
  return String(path).startsWith(`${userId}/`);
}

// نقسم الصفحات دفعات عشان الطلب ميكبرش
export function chunk(rows, size = 100) {
  const out = [];
  for (let i = 0; i < rows.length; i += size) out.push(rows.slice(i, i + size));
  return out;
}
