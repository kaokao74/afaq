// ===========================================================
// لما حصة الذكاء الاصطناعي تخلص: بدل ما نقفل الباب في وش المعلم،
// بندور في المخزون الجاهز على نفس الدرس.
// - exact: نفس النوع (امتحان مثلاً) بمواصفات تانية → ينفع يتخدم بدل التوليد
// - others: أنواع تانية جاهزة لنفس الدرس → بنقول للمعلم إنها موجودة
// القراءة من prebuild_items مسموحة لأي مستخدم مسجّل (سياسة select true)،
// ومفيش أي تغيير في قاعدة البيانات هنا.
// ===========================================================

export const KIND_AR = {
  lesson: 'شرح الدرس',
  exam: 'امتحان',
  game: 'لعبة صفّية',
  worksheet: 'ورقة عمل',
  story: 'حكاية',
  deck: 'بوربوينت',
  prep: 'تحضير',
  video: 'فيديو شرح',
};

// صفحة كل أداة، عشان الرسالة تقول للمعلم يروح فين
export const KIND_PATH = {
  lesson: '/lesson',
  exam: '/exam',
  game: '/game',
  worksheet: '/worksheet',
  story: '/stories',
  deck: '/presentations',
  prep: '/prep',
  video: '/video',
};

// بنرتّب: نفس النوع الأول، وبعده الأنواع التانية من غير تكرار
export function pickNearby(rows, kind) {
  const list = Array.isArray(rows) ? rows.filter((r) => r && r.status !== 'failed') : [];
  const exact = list.find((r) => r.kind === kind) || null;
  const seen = new Set();
  const others = [];
  for (const r of list) {
    if (!r || r.kind === kind) continue;
    if (seen.has(r.kind)) continue;
    seen.add(r.kind);
    others.push({
      kind: r.kind,
      kind_ar: KIND_AR[r.kind] || r.kind,
      title: r.title || r.lesson_title || '',
      path: KIND_PATH[r.kind] || null,
    });
  }
  return { exact, others };
}

// رسالة عربية صريحة: الحصة خلصت، وده اللي موجود فعلًا
const PROVIDER_AR = { gemini: 'Gemini', groq: 'Groq', demo: 'الوضع التجريبي' };

export function exhaustedMessage(others, tried = []) {
  const providers = tried.length ? tried.map((t) => PROVIDER_AR[t] || t).join(' و') : 'المزوّدين';
  const head = `خلصت حصة الذكاء الاصطناعي النهاردة (${providers}). مش هينفع توليد جديد لحد ما الحصة تتجدد.`;
  if (!others.length) {
    return `${head} ومفيش مخرج جاهز لنفس الدرس في المخزون. جرّب بكرة، أو جهّز الدرس من بره وارفعه جاهز.`;
  }
  const names = others.map((o) => o.kind_ar).join('، ');
  return `${head} بس عندنا مخرجات جاهزة لنفس الدرس: ${names}. افتح الأداة بتاعتها من القائمة وهتلاقيها من غير ما تاخد من الحصة.`;
}

// القراءة من المخزون
export async function findNearby(supabase, { lessonKey, kind }) {
  if (!lessonKey) return { exact: null, others: [] };
  const { data, error } = await supabase
    .from('prebuild_items')
    .select('id, kind, title, lesson_title, status, payload, sources, created_at')
    .eq('lesson_key', lessonKey)
    .eq('status', 'ready')
    .order('created_at', { ascending: false })
    .limit(24);
  if (error) {
    console.error('[afaq] nearby lookup failed:', error.message);
    return { exact: null, others: [] };
  }
  return pickNearby(data || [], kind);
}
