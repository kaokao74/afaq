// ===========================================================
// الدرس كامل ولا ناقص؟ المعلم بيشوف إيه الموجود وإيه الناقص،
// وزرار يكمّل الناقص — بدل ما يفتح ٧ صفحات ويتحسس طريقه.
// ===========================================================

// ترتيب التكميل: الشرح الأول، وبعده البنك، وبعده اللي بيتفرّع منه
export const LESSON_KINDS = [
  { key: 'lesson', label: 'خطة الدرس', href: '/lesson', unit: null },
  { key: 'bank', label: 'بنك أسئلة', href: '/bank', unit: 'سؤال' },
  { key: 'deck', label: 'عرض PowerPoint', href: '/presentations', unit: 'سلايد' },
  { key: 'exam', label: 'امتحان', href: '/exam', unit: 'سؤال' },
  { key: 'worksheet', label: 'ورقة عمل', href: '/worksheet', unit: 'تمرين' },
  { key: 'game', label: 'لعبة', href: '/game', unit: 'سؤال' },
  { key: 'story', label: 'حكاية', href: '/stories', unit: 'مشهد' },
  { key: 'prep', label: 'ملاحظات تحضير', href: '/lesson', unit: null },
];

// مدخلات: خريطة {kind: {ready, count}} + عدد الميديا + هل فيه أداة مادة
export function lessonStatus({ kinds = {}, media = 0, hasTool = false, toolLabel = '' } = {}) {
  const items = LESSON_KINDS.map((k) => {
    const got = kinds[k.key] || null;
    return {
      key: k.key,
      label: k.label,
      href: k.href,
      ready: Boolean(got && got.ready),
      count: got && Number(got.count) ? Number(got.count) : 0,
      unit: k.unit,
    };
  });

  const mediaItem = { key: 'media', label: 'فيديو أو عرض جاهز', href: '/media', ready: Number(media) > 0, count: Number(media) || 0, unit: 'ملف' };
  const toolItem = { key: 'tool', label: toolLabel || 'أداة المادة', href: '/lab', ready: Boolean(hasTool), count: hasTool ? 1 : 0, unit: null };

  const all = [...items, mediaItem, toolItem];
  const ready = all.filter((x) => x.ready);
  const missing = all.filter((x) => !x.ready);
  const next = missing.length ? missing[0] : null;

  return {
    items: all,
    readyCount: ready.length,
    total: all.length,
    percent: Math.round((ready.length / all.length) * 100),
    missing,
    next,
    complete: missing.length === 0,
    headline: missing.length
      ? `${ready.length} من ${all.length} جاهز — الناقص: ${missing.map((m) => m.label).join(' · ')}`
      : `الدرس كامل: ${all.length} مخرج جاهز`,
  };
}
