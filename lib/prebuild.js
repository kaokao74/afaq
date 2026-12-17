// ===========================================================
// التجهيز المسبق: مخزون واحد لكل مخرج، ومفتاح ثابت للبحث
// المفتاح = (المنهج، الدرس، نوع المخرج، بصمة محتوى الصفحات)
// البصمة بتتغير لما الكتاب يتغير، فالقديم مابيتخدمش بالغلط
// ===========================================================
import { createHash } from 'node:crypto';
import { looksLikeDemoPayload } from './ai/demo-detect.js';

// الأنواع اللي بنجهزها، وكل واحد بيروح لمين
export const PREBUILD_KINDS = ['lesson', 'bank', 'exam', 'game', 'worksheet', 'story', 'deck', 'prep', 'video'];

// ترتيب البناء جوه الدرس: الشرح الأول لأن الباقي بيتفرّع منه
export const BUILD_ORDER = ['lesson', 'bank', 'deck', 'prep', 'exam', 'game', 'worksheet', 'story', 'video'];

// المواصفات الافتراضية اللي التجهيز بيستخدمها.
// أي طلب بمواصفات مختلفة بياخد مفتاحه الخاص ومابيتخدمش من الجاهز
// المواصفات الافتراضية لكل نوع — المصدر الوحيد للبصمة.
// أي حقل هنا لازم يكون له تأثير حقيقي على المخرج، ومايكونش object/array
// (specHash بتتجاهلهم أصلاً).
export const DEFAULT_SPECS = {
  lesson: { duration: 45, template: 'standard' },
  bank: { count: 40 },
  exam: { mcq: 10, tf: 5, essay: 2 },
  game: { count: 8, gameType: 'mcq' },
  worksheet: { count: 8 },
  deck: {},
  prep: {},
  story: { scenes: 8 },
  video: {},
};

// specFor: بترجّع المواصفات القانونية لنوع مخرج من مدخلات الطلب.
// الاستيراد والحزمة والصفحات كلهم بيمروا من هنا، فالبصمة واحدة مهما كان
// المسار اللي طلب بيه المعلم.
export function specFor(kind, inputs = {}) {
  const base = DEFAULT_SPECS[kind] || {};
  const out = {};
  for (const [k, def] of Object.entries(base)) {
    const v = inputs?.[k];
    out[k] = v === null || v === undefined || v === '' ? def : v;
  }
  // عائلة الكروت: عدد الأعمدة بيغيّر شكل اللوحة، فبيدخل البصمة
  if (kind === 'game' && out.gameType === 'cards') {
    out.cols = Number(inputs?.cols) || 3;
    // الرهان بيغيّر طريقة اللعب كلها، فبيدخل البصمة لو اتفتح
    if (inputs?.bet && inputs.bet !== 'off') out.bet = String(inputs.bet);
  }
  // ألعاب الكلمات: النمط بيغيّر النشاط، فبيدخل البصمة
  if (kind === 'game' && out.gameType === 'words') {
    out.mode = String(inputs?.mode || 'all');
  }
  // برنامج المسابقات: عدد الفئات والصفوف بيغيّر اللوحة، فبيدخل البصمة
  if (kind === 'game' && out.gameType === 'quiz') {
    out.categories = Number(inputs?.categories) || 4;
    out.rows = Number(inputs?.rows) || 3;
  }
  // غرفة الهروب: عدد الأقفال بيغيّر اللعبة كلها، فبيدخل البصمة
  if (kind === 'game' && out.gameType === 'escape') {
    out.locks = Number(inputs?.locks) || 5;
  }
  return out;
}

export const KIND_AR = {
  lesson: 'شرح الدرس',
  bank: 'بنك أسئلة',
  exam: 'امتحان',
  game: 'لعبة',
  worksheet: 'ورقة عمل',
  story: 'حكاية',
  deck: 'بوربوينت',
  prep: 'تحضير',
  video: 'فيديو',
};

// stripAr اتنقلت لملف لوحدها عشان صفحة البنك (كلاينت) تستخدمها من غير node:crypto
export { stripAr } from './ar-text.js';
import { stripAr } from './ar-text.js';

// أرقام الدروس بالحروف — عشان «الدرس الأول» و«الدرس ١» يبقوا نفس الحاجة
const ORDINALS = [
  'الحادي عشر', 'الثاني عشر',
  'الاول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر',
  // المؤنث: «الوحدة الأولى» و«الدرس الثانية»
  'الاولي', 'الثانيه', 'الثالثه', 'الرابعه', 'الخامسه', 'السادسه', 'السابعه', 'الثامنه', 'التاسعه', 'العاشره',
];
// الأطول الأول عشان «الاولي» ماتتقصش لـ«الاول»
const ORDINAL_RE = [...ORDINALS]
  .sort((a, b) => b.length - a.length)
  .map((o) => o.replace(/\s+/g, '\\s+'))
  .join('|');
// مقدمة الوحدة أو الدرس: «الدرس الأول:» / «الوحدة الثانية —» / «درس ٣»
const PREFIX_RE = new RegExp(
  `^(?:الوحده|وحده|الدرس|درس)\\s+(?:(?:${ORDINAL_RE})(?=\\s|$)|[0-9]{1,2})\\s*`,
);

// مفتاح الدرس: ثابت مهما اختلف التشكيل أو المسافات أو مقدمة «الدرس الأول:»
// نفس الدالة بتستخدمها القراءة والاستيراد، فالطرفين بيتطابقوا
export function lessonKey(title) {
  let s = stripAr(title);
  // ممكن يكون فيه مقدمة وحدة + مقدمة درس ورا بعض
  for (let i = 0; i < 3; i += 1) {
    const next = s.replace(PREFIX_RE, '');
    if (next === s) break;
    s = next;
  }
  const k = s.replace(/\s+/g, '-').replace(/^-+|-+$/g, '');
  if (k) return k.slice(0, 120);
  // العنوان كان مقدمة وبس؟ منرجّع العنوان المطبّع كامل أحسن من مفتاح فاضي
  return stripAr(title).replace(/\s+/g, '-').slice(0, 120) || 'lesson';
}

// بصمة محتوى الصفحات اللي المخرج اتبنى عليها
export function contentHash(pages) {
  const parts = (pages || [])
    .map((p) => `${p.page_number}:${String(p.content || '').slice(0, 4000)}`)
    .sort();
  if (!parts.length) return 'nopages';
  return createHash('sha256').update(parts.join('\n')).digest('hex').slice(0, 16);
}

// بصمة الطلب: المواصفات اللي بتغيّر المخرج (عدد الأسئلة، النوع، مستوى التبسيط…)
export function specHash(spec) {
  if (!spec || typeof spec !== 'object') return 'default';
  const keys = Object.keys(spec).sort();
  const clean = {};
  for (const k of keys) {
    const v = spec[k];
    if (v === null || v === undefined || v === '' || v === false) continue;
    if (typeof v === 'object') continue;
    clean[k] = String(v);
  }
  if (!Object.keys(clean).length) return 'default';
  return createHash('sha256').update(JSON.stringify(clean)).digest('hex').slice(0, 12);
}

// قراءة مخرج جاهز — بترجّع null لو مش موجود أو البصمة قديمة.
// spec = null معناها «أي مواصفات موجودة لنفس الدرس والنوع» — دي بتستخدمها
// الحزمة بالإعدادات الافتراضية: المعلم طلب مخرج، مش طلب عدد أسئلة بعينه.
export async function getPrepared(supabase, { curriculumId, lessonKey: key, kind, hash, spec = 'default' }) {
  if (!curriculumId || !key || !kind || !hash) return null;
  const { data, error } = await supabase.rpc('prebuild_get', {
    p_curriculum: curriculumId,
    p_lesson_key: key,
    p_kind: kind,
    p_hash: hash,
    p_spec: spec === null ? null : (spec || 'default'),
  });
  if (error) {
    // الدالة لسه مش موجودة (سكيما قديمة) — منكملش كأن فيه كاش
    if (!/prebuild_get|does not exist|schema cache/i.test(error.message)) {
      console.error('[afaq] prebuild_get:', error.message);
    }
    return null;
  }
  if (!data?.ok) return null;
  const payload = data.payload && typeof data.payload === 'object' ? data.payload : null;
  if (!payload || !Object.keys(payload).length) return null;
  // مخرج متخزن من أيام الفشل (قالب تجريبي) ميتخدمش لحد — بنعامله كأنه مش موجود
  if (looksLikeDemoPayload(payload)) {
    console.error('[afaq] prebuild_get رجّع قالب تجريبي، اترفض:', kind, key);
    return null;
  }
  return {
    payload,
    sources: Array.isArray(data.sources) ? data.sources : [],
    spec: data.spec || null,
    title: data.title || null,
    model: data.model || 'prebuilt',
    createdAt: data.created_at || null,
  };
}

// تخزين مخرج جاهز (upsert على نفس البصمة)
export async function savePrepared(supabase, {
  curriculumId, lessonKey: key, lessonTitle, kind, hash, payload, sources, title, model, ms, spec = 'default',
}) {
  if (!curriculumId || !key || !kind || !hash) return { ok: false, reason: 'bad_input' };
  if (!payload || !Object.keys(payload).length) return { ok: false, reason: 'empty' };
  const { data, error } = await supabase.rpc('prebuild_put', {
    p_curriculum: curriculumId,
    p_lesson_key: key,
    p_lesson_title: lessonTitle || null,
    p_kind: kind,
    p_hash: hash,
    p_payload: payload,
    p_sources: Array.isArray(sources) ? sources : [],
    p_title: title || null,
    p_model: model || null,
    p_ms: Number.isFinite(ms) ? Math.round(ms) : null,
    p_spec: spec || 'default',
  });
  if (error) {
    console.error('[afaq] prebuild_put:', error.message);
    return { ok: false, reason: error.message };
  }
  return data || { ok: false };
}

// تسجيل فشل عشان التشغيل الجاي يكمّل من الناقص
export async function saveFailed(supabase, { curriculumId, lessonKey: key, kind, hash, message, spec = 'default' }) {
  if (!curriculumId || !key || !kind || !hash) return { ok: false };
  const { data, error } = await supabase.rpc('prebuild_fail', {
    p_curriculum: curriculumId,
    p_lesson_key: key,
    p_kind: kind,
    p_hash: hash,
    p_message: String(message || '').slice(0, 500),
    p_spec: spec || 'default',
  });
  if (error) return { ok: false, reason: error.message };
  return data || { ok: false };
}

// خطة المنهج + التغطية في شكل مصفوفة (درس × نوع)
export async function getPlan(supabase, curriculumId) {
  const { data, error } = await supabase.rpc('prebuild_plan', { p_curriculum: curriculumId });
  if (error) return { ok: false, reason: error.message, lessons: [], items: [], enabled: false };
  return {
    ok: Boolean(data?.ok),
    enabled: Boolean(data?.enabled),
    reason: data?.reason || null,
    lessons: Array.isArray(data?.lessons) ? data.lessons : [],
    items: Array.isArray(data?.items) ? data.items : [],
  };
}

// مصفوفة التغطية: لكل درس، كل نوع، جاهز ولا لأ
export function coverageMatrix(plan, kinds = PREBUILD_KINDS) {
  const ready = new Map();
  for (const it of plan.items || []) {
    if (it.status !== 'ready') continue;
    ready.set(`${it.lesson_key}|${it.kind}`, it);
  }
  const rows = (plan.lessons || []).map((l) => {
    const cells = {};
    for (const k of kinds) cells[k] = ready.has(`${l.lesson_key}|${k}`);
    const done = kinds.filter((k) => cells[k]).length;
    return { ...l, cells, done, total: kinds.length };
  });
  const totals = {};
  for (const k of kinds) totals[k] = rows.filter((r) => r.cells[k]).length;
  return {
    rows,
    kinds,
    totals,
    lessons: rows.length,
    ready: rows.reduce((n, r) => n + r.done, 0),
    missing: rows.reduce((n, r) => n + (r.total - r.done), 0),
    complete: rows.filter((r) => r.done === r.total).length,
  };
}

// العنصر اللي بعده في الطابور: أول درس × نوع ناقص أو فاشل أو متقطع
// بترجّع { lesson, kind } أو null لو كله خلص
export function nextArtifact(plan, specs = DEFAULT_SPECS, kinds = BUILD_ORDER) {
  const state = new Map();
  for (const it of plan.items || []) {
    const spec = it.spec_hash || 'default';
    state.set(`${it.lesson_key}|${it.kind}|${spec}`, it);
  }
  for (const lesson of plan.lessons || []) {
    for (const kind of kinds) {
      const spec = specHash(specs[kind] || {});
      const row = state.get(`${lesson.lesson_key}|${kind}|${spec}`);
      if (!row) return { lesson, kind, spec, why: 'missing' };
      if (row.status === 'failed') return { lesson, kind, spec, why: 'retry' };
      if (row.status === 'pending' && !row.stale) return null; // بيتعمل دلوقتي
      if (row.status === 'pending' && row.stale) return { lesson, kind, spec, why: 'stale' };
    }
  }
  return null;
}

// عدّاد سريع للتغطية بالافتراضيات
export function progressOf(plan, specs = DEFAULT_SPECS, kinds = BUILD_ORDER) {
  const total = (plan.lessons || []).length * kinds.length;
  const state = new Map();
  for (const it of plan.items || []) {
    if (it.status === 'ready') state.set(`${it.lesson_key}|${it.kind}|${it.spec_hash || 'default'}`, true);
  }
  let done = 0;
  for (const lesson of plan.lessons || []) {
    for (const kind of kinds) {
      if (state.get(`${lesson.lesson_key}|${kind}|${specHash(specs[kind] || {})}`)) done += 1;
    }
  }
  return { done, total, left: Math.max(0, total - done) };
}

// بحث عام: أحدث مخرج جاهز لنفس مفتاح الدرس في أي منهج
// (الحكاية مثلًا بتتطلب بمادة/صف من إعدادات المعلم، والدرس ممكن يكون
// متجهز تحت منهج تاني — فبنلاقيه بمفتاح الدرس)
export async function findPrepared(supabase, { lessonKey: key, kind, subject, grade }) {
  if (!key || !kind) return null;
  const { data, error } = await supabase.rpc('prebuild_find', {
    p_lesson_key: key,
    p_kind: kind,
    p_subject: subject || null,
    p_grade: grade || null,
  });
  if (error) {
    if (!/prebuild_find|does not exist|schema cache/i.test(error.message)) {
      console.error('[afaq] prebuild_find:', error.message);
    }
    return null;
  }
  if (!data?.ok || !data?.payload) return null;
  const payload = data.payload;
  if (!payload || typeof payload !== 'object' || !Object.keys(payload).length) return null;
  return {
    payload,
    curriculumId: data.curriculum_id || null,
    title: data.title || null,
    model: data.model || 'prebuilt',
    createdAt: data.created_at || null,
  };
}

// الحكاية: منهج الطلب الأول (بالبصمة)، وبعدها بحث بمفتاح الدرس في كل المناهج
export async function resolveStory(supabase, { topic, subject, grade, resolveCurriculum, searchCurriculum }) {
  const key = lessonKey(topic);
  let curriculum = await resolveCurriculum(supabase, { subject: subject || null, grade: grade || null });
  // resolveCurriculum بياخد المفهرس بس. لو الكتاب لسه بيتفهرس، بنجيب
  // المنهج بأي حالة عشان نقدر نخزّن عليه الحكاية برضه
  if (!curriculum && subject) {
    try {
      let q = supabase.from('curricula').select('id, title, subject, grade, status').eq('subject', subject);
      if (grade) q = q.eq('grade', grade);
      const { data } = await q.order('created_at', { ascending: false }).limit(1);
      curriculum = data?.[0] || null;
    } catch { /* بنكمل من غير منهج */ }
  }
  let hash = null;
  if (curriculum) {
    const pages = await searchCurriculum(supabase, { curriculumId: curriculum.id, query: topic, limit: 5 });
    hash = contentHash(pages);
    const exact = await getPrepared(supabase, {
      curriculumId: curriculum.id, lessonKey: key, kind: 'story', hash,
    });
    if (exact?.payload?.scenes?.length) return { story: exact.payload, source: 'exact', key, hash, curriculum };
  }
  const found = await findPrepared(supabase, { lessonKey: key, kind: 'story', subject, grade });
  if (found?.payload?.scenes?.length) {
    return { story: found.payload, source: 'lesson_key', key, hash, curriculum };
  }
  return { story: null, source: 'miss', key, hash, curriculum };
}
