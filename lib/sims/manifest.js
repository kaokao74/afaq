// ===========================================================
// سجل المحاكيات. القايمة نفسها مولّدة من ملفات public/sim-assets
// (شوف scripts/gen-sims-manifest.mjs)، فإضافة محاكاة جديدة = حط
// الملف في public/sim-assets وبس: العنوان والمادة والصفوف بتتقري
// من الملف نفسه، والوصف/الدرس من ملف JSON صغير جنبه لو موجود.
// ===========================================================

import { GENERATED_SIMS } from './manifest.generated.js';
import { SUBJECT_NAMES, GRADE_LABELS } from './parse.js';

export const SIMS = GENERATED_SIMS;

export const SIM_COUNT = SIMS.length;

// المواد اللي فيها محاكيات، بترتيب المواد المعروف
export const SIM_SUBJECTS = [
  ...SUBJECT_NAMES.filter((s) => SIMS.some((x) => x.subject === s)),
  ...Array.from(new Set(SIMS.map((s) => s.subject).filter((s) => s && !SUBJECT_NAMES.includes(s)))),
];

// الصفوف اللي فيها محاكيات، بترتيب المنهج
export const SIM_GRADES = GRADE_LABELS.filter((g) => SIMS.some((x) => (x.grades || []).includes(g)));

export function simById(id) {
  return SIMS.find((s) => s.id === id) || null;
}

// الملفات في public/sim-assets مش public/sims، عشان /sims مسار صفحة
// ومكانش ينفع الاتنين يبقوا نفس المسار
export function simUrl(sim) {
  return `/sim-assets/${sim.file}`;
}

// كل الصفوف اللي بتخدمها المحاكاة (بنقبل grade قديم للتوافق)
export function simGrades(sim) {
  if (Array.isArray(sim?.grades) && sim.grades.length) return sim.grades;
  return sim?.grade ? [sim.grade] : [];
}
