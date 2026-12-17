// ===========================================================
// حفظ مخرج في «أعمالي» (جدول generations).
// الأدوات اللي كانت بتعرض النتيجة على الشاشة بس (بنك الأسئلة وتدرّج النص)
// بقت بتحفظ من هنا. الحفظ best effort: لو السكيما لسه ماشية على أنواع
// الأعمال القديمة، التوليد بيكمل عادي والرد بيقول للمعلم إن الحفظ محتاج
// خطوة SQL — مش ٥٠٠ ولا رسالة غامضة.
// ===========================================================

export async function saveWork(supabase, {
  user, kind, title, subject = null, grade = null, curriculumId = null,
  inputs = {}, output = {}, sources = [], model = null,
} = {}) {
  if (!user?.id) return { saved: false, id: null, note: 'مفيش مستخدم، فمفيش حفظ.' };
  const row = {
    user_id: user.id,
    kind,
    title: String(title || 'عمل').slice(0, 200),
    subject: subject || null,
    grade: grade || null,
    curriculum_id: curriculumId || null,
    inputs: inputs || {},
    output: output || {},
    sources: Array.isArray(sources) ? sources : [],
    model: model || null,
  };
  const { data, error } = await supabase.from('generations').insert(row).select('id').single();
  if (error) {
    console.error('[afaq] saveWork:', kind, error.message);
    const needsSql = /check constraint|violates check|generations_kind_check/i.test(error.message);
    return {
      saved: false,
      id: null,
      note: needsSql
        ? 'النتيجة اتولدت، بس مش هتظهر في «أعمالي» لحد ما تشغّل خطوة الـSQL بتاعة v110 (بتوسّع أنواع الأعمال في جدول generations).'
        : 'النتيجة اتولدت، بس الحفظ في «أعمالي» فشل: ' + error.message,
    };
  }
  return { saved: true, id: data?.id || null, note: null };
}
