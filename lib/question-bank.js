// ===========================================================
// بنك أسئلة الدرس: مصدر واحد للأسئلة، مترتّب من الأسهل للأصعب.
// كل سؤال: نوع + مستوى (١-٥) + فكرة + صفحة الكتاب + إجابة مؤكدة.
// البنك بيتخزن في المكتبة وبيتخدم لأي معلم من غير توليد.
// ===========================================================
import { stripAr } from './ar-text.js';

export const BANK_TYPES = ['mcq', 'tf', 'fill', 'essay'];

export const TYPE_AR = {
  mcq: 'اختيار من متعدد',
  tf: 'صح وخطأ',
  fill: 'تكميل',
  essay: 'مقالي قصير',
};

export const LEVEL_AR = { 1: 'سهل جدًا', 2: 'سهل', 3: 'متوسط', 4: 'صعب', 5: 'صعب جدًا' };

export const BANK_DEFAULTS = { count: 40, minLevel: 1, maxLevel: 5 };

// الصعوبة النصية بتتحول لمستوى رقمي
const DIFF_LEVEL = { easy: 2, medium: 3, hard: 4, سهل: 2, متوسط: 3, صعب: 4 };

// كلمات النوع بالعربي بتتحول للنوع الإنجليزي
const TYPE_ALIAS = {
  'اختيار من متعدد': 'mcq', 'اختيار متعدد': 'mcq', mcq: 'mcq',
  'صح وخطأ': 'tf', 'صح و خطأ': 'tf', 'صح/خطأ': 'tf', tf: 'tf', truefalse: 'tf',
  'تكميل': 'fill', 'اكمل': 'fill', 'أكمل': 'fill', fill: 'fill', blank: 'fill',
  'مقالي': 'essay', 'مقالي قصير': 'essay', essay: 'essay', short: 'essay',
};

const clampLevel = (n) => Math.max(1, Math.min(5, Math.round(Number(n) || 3)));

function levelOf(q) {
  const raw = Number(q?.level);
  if (Number.isFinite(raw) && raw > 0) return clampLevel(raw);
  const d = String(q?.difficulty || '').trim().toLowerCase();
  if (DIFF_LEVEL[d]) return DIFF_LEVEL[d];
  return 3;
}

function typeOf(q) {
  const raw = String(q?.type || '').trim().toLowerCase();
  if (TYPE_ALIAS[raw]) return TYPE_ALIAS[raw];
  if (Array.isArray(q?.options) && q.options.length >= 2) return 'mcq';
  return 'mcq';
}

const clean = (v) => String(v ?? '').trim();

function tokens(text) {
  return stripAr(text).split(' ').filter((w) => w.length > 2);
}

// نسبة التشابه بين سؤالين (جيستن)
function similarity(a, b) {
  const A = new Set(tokens(a));
  const B = new Set(tokens(b));
  if (!A.size || !B.size) return 0;
  let shared = 0;
  for (const w of A) if (B.has(w)) shared += 1;
  return shared / Math.min(A.size, B.size);
}

function optionsOf(q) {
  const list = (Array.isArray(q?.options) ? q.options : Array.isArray(q?.choices) ? q.choices : [])
    .map(clean)
    .filter(Boolean);
  return list.slice(0, 6);
}

// بنطبّع سؤال واحد ونرجّع null لو مش صالح (إجابة مش مؤكدة = مبيتقبلش)
export function normalizeQuestion(raw, index = 0) {
  const text = clean(raw?.text || raw?.q || raw?.prompt || raw?.question);
  if (text.length < 12) return null;
  const type = typeOf(raw);
  const level = levelOf(raw);
  const page = Number(raw?.page) || null;
  const why = clean(raw?.why || raw?.explain || raw?.reason);
  const idea = clean(raw?.idea) || text.slice(0, 60);

  if (type === 'mcq') {
    const options = optionsOf(raw);
    const answer = clean(raw?.answer || raw?.correct);
    if (options.length < 2 || !answer) return null;
    // الإجابة لازم تكون واحدة من الاختيارات — بالمطابقة المطبّعة
    const hit = options.find((o) => stripAr(o) === stripAr(answer)) || null;
    if (!hit) return null;
    if (new Set(options.map((o) => stripAr(o))).size !== options.length) return null;
    return { id: `q${index + 1}`, type, level, idea, page, prompt: text, options, answer: hit, why, marks: 1 };
  }

  if (type === 'tf') {
    const rawAns = stripAr(raw?.answer || raw?.correct);
    const answer = /^(صح|صحيح|true|yes|نعم)$/.test(rawAns) ? 'صح' : /^(خطا|خطأ|false|no|لا)$/.test(rawAns) ? 'خطأ' : null;
    if (!answer) return null;
    return { id: `q${index + 1}`, type, level, idea, page, prompt: text, options: ['صح', 'خطأ'], answer, why, marks: 1 };
  }

  // تكميل ومقالي: لازم إجابة نموذجية
  const answer = clean(raw?.answer || raw?.correct || raw?.model);
  if (!answer) return null;
  return {
    id: `q${index + 1}`, type, level, idea, page, prompt: text,
    options: [], answer, why,
    marks: type === 'essay' ? 3 : 1,
  };
}

const TYPE_ORDER = { mcq: 0, tf: 1, fill: 2, essay: 3 };

// ترتيب من الأسهل للأصعب: المستوى، وبعدين النوع، وبعدين ترتيب الورود
export function orderBank(questions) {
  return [...(questions || [])].sort((a, b) => (
    (a.level - b.level) || (TYPE_ORDER[a.type] - TYPE_ORDER[b.type]) || 0
  ));
}

// بنك كامل من مخرج الموديل: تطبيع + رفض الناقص + منع تكرار الفكرة + ترتيب
export function normalizeBank(raw, { count = BANK_DEFAULTS.count, threshold = 0.7 } = {}) {
  const list = Array.isArray(raw) ? raw : (raw?.questions || raw?.bank || raw?.items || []);
  const dropped = [];
  const kept = [];
  for (let i = 0; i < list.length; i += 1) {
    const q = normalizeQuestion(list[i], i);
    if (!q) {
      dropped.push({ prompt: clean(list[i]?.text || list[i]?.q || list[i]?.prompt).slice(0, 80), reason: 'ناقص أو إجابته مش مؤكدة' });
      continue;
    }
    const dupIdea = kept.find((k) => stripAr(k.idea) === stripAr(q.idea) && stripAr(q.idea).length > 3);
    if (dupIdea) {
      dropped.push({ prompt: q.prompt.slice(0, 80), reason: `نفس فكرة «${dupIdea.idea.slice(0, 40)}»` });
      continue;
    }
    const dupText = kept.find((k) => similarity(k.prompt, q.prompt) >= threshold);
    if (dupText) {
      dropped.push({ prompt: q.prompt.slice(0, 80), reason: 'صياغة قريبة جدًا من سؤال تاني' });
      continue;
    }
    kept.push(q);
  }
  const ordered = orderBank(kept).slice(0, Math.max(1, Number(count) || BANK_DEFAULTS.count));
  // ترقيم نهائي بعد الترتيب
  const questions = ordered.map((q, i) => ({ ...q, id: `q${i + 1}` }));
  return { questions, dropped, stats: bankStats(questions) };
}

export function bankStats(questions) {
  const byType = { mcq: 0, tf: 0, fill: 0, essay: 0 };
  const byLevel = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const q of questions || []) {
    if (byType[q.type] !== undefined) byType[q.type] += 1;
    if (byLevel[q.level] !== undefined) byLevel[q.level] += 1;
  }
  return { total: (questions || []).length, byType, byLevel };
}

// مولّد عشوائي ثابت — نفس البذرة بتدي نفس الاختيار (الامتحان يتكرر)
function rng(seed) {
  let s = (Number(seed) || 1) >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const PICK_MODES = ['random', 'order', 'range'];

// اختيار أسئلة من البنك: عشوائي / بالترتيب من الأسهل / نطاق صعوبة
export function pickFromBank(questions, { mode = 'random', count = 10, minLevel = 1, maxLevel = 5, types = null, seed = 1 } = {}) {
  const lo = clampLevel(minLevel);
  const hi = clampLevel(maxLevel);
  const [a, b] = lo <= hi ? [lo, hi] : [hi, lo];
  const allow = Array.isArray(types) && types.length ? types.filter((t) => BANK_TYPES.includes(t)) : null;
  let pool = (questions || []).filter((q) => q.level >= a && q.level <= b && (!allow || allow.includes(q.type)));
  if (mode === 'random') {
    const rand = rng(seed);
    pool = pool.map((q) => ({ q, k: rand() })).sort((x, y) => x.k - y.k).map((x) => x.q);
  } else {
    pool = orderBank(pool);
  }
  const n = Math.max(1, Number(count) || 10);
  return pool.slice(0, n).map((q, i) => ({ ...q, id: `s${i + 1}` }));
}

// وصف الاختيار في سطر واحد للمعلم
export function pickLabel({ mode = 'random', count = 10, minLevel = 1, maxLevel = 5, types = null } = {}) {
  const n = Math.max(1, Number(count) || 10);
  const kind = mode === 'order' ? 'بالترتيب من الأسهل' : mode === 'range' ? 'حسب نطاق الصعوبة' : 'عشوائي';
  const lv = Number(minLevel) === Number(maxLevel)
    ? `مستوى ${LEVEL_AR[clampLevel(minLevel)]}`
    : `من ${LEVEL_AR[clampLevel(minLevel)]} لـ${LEVEL_AR[clampLevel(maxLevel)]}`;
  const t = Array.isArray(types) && types.length ? ` · ${types.map((x) => TYPE_AR[x] || x).join(' + ')}` : '';
  return `${n} سؤال · ${kind} · ${lv}${t}`;
}
