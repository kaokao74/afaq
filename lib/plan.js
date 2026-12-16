// ===========================================================
// خطة المنهج وهيكل الحصة — كلها حساب على الجهاز
// مفيش أي توليد ولا أي نداء للسيرفر: توزيع دروس على أسابيع،
// وتقسيم دقايق الحصة على مراحل النموذج اللي المعلم يختاره.
// ===========================================================
import { ar } from './format.js';

export const TERMS = [
  { id: 't1', label: 'الترم الأول', weeks: 15 },
  { id: 't2', label: 'الترم الثاني', weeks: 15 },
];

export const MIN_WEEKS = 4;
export const MAX_WEEKS = 20;

// مراحل الحصة: النسبة من الوقت، وسطر واحد يقول المعلم يعمل إيه
export const MODELS = [
  {
    id: 'fivee',
    label: 'نموذج 5E',
    hint: 'خمس مراحل: تهيئة، استكشاف، شرح، تطبيق، تقييم',
    stages: [
      { name: 'تهيئة', share: 0.1, what: 'سؤال أو موقف يشد الطلاب للدرس' },
      { name: 'استكشاف', share: 0.2, what: 'الطلاب يجربوا بأنفسهم قبل الشرح' },
      { name: 'شرح', share: 0.3, what: 'تثبيت المفهوم وربطه بالكتاب' },
      { name: 'تطبيق', share: 0.3, what: 'تمارين في الفصل بمساعدة المعلم' },
      { name: 'تقييم', share: 0.1, what: 'تذكرة خروج تقيس الفهم' },
    ],
  },
  {
    id: 'gagne',
    label: 'نموذج جانيه',
    hint: 'تسع أحداث تعليمية من التهيئة للانتقال',
    stages: [
      { name: 'جذب الانتباه', share: 0.07, what: 'موقف أو صورة تلفت النظر' },
      { name: 'أهداف الحصة', share: 0.05, what: 'قول الطالب هيتعلم إيه النهاردة' },
      { name: 'تذكير بالمعرفة السابقة', share: 0.1, what: 'ربط الدرس باللي فات' },
      { name: 'عرض المحتوى', share: 0.22, what: 'الشرح الأساسي بمثال واضح' },
      { name: 'توجيه التعلم', share: 0.14, what: 'خطوات مرتّبة الطالب يمشي عليها' },
      { name: 'أداء الطالب', share: 0.14, what: 'الطالب يحل بنفسه' },
      { name: 'تغذية راجعة', share: 0.1, what: 'تصحيح فوري للأخطاء الشائعة' },
      { name: 'تقييم الأداء', share: 0.1, what: 'أسئلة قصيرة تقيس الوصول للهدف' },
      { name: 'الاحتفاظ والانتقال', share: 0.08, what: 'واجب أو موقف جديد يستخدم فيه المفهوم' },
    ],
  },
];

export function modelById(id) {
  return MODELS.find((m) => m.id === id) || MODELS[0];
}

// دروس من نص: سطر لكل درس (أو فاصلة)، بدون تكرار وبدون فراغات
export function parseLessons(text) {
  const seen = new Set();
  const out = [];
  for (const raw of String(text || '').split(/[\n,،;؛]+/)) {
    const name = raw.replace(/\s+/g, ' ').trim();
    if (!name) continue;
    const key = name.replace(/\s/g, '');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}

export function clampWeeks(n) {
  const v = Math.round(Number(n) || 0);
  if (!v) return TERMS[0].weeks;
  return Math.min(MAX_WEEKS, Math.max(MIN_WEEKS, v));
}

// توزيع الدروس على الأسابيع: متوازن، والفرق بين أي أسبوعين درس واحد بالكتير
export function distribute(lessons, weeks) {
  const list = Array.isArray(lessons) ? lessons.filter(Boolean) : [];
  const w = clampWeeks(weeks);
  const rows = Array.from({ length: w }, (_, i) => ({ week: i + 1, lessons: [] }));
  if (!list.length) return rows;
  if (list.length <= w) {
    list.forEach((lesson, i) => { rows[i].lessons.push(lesson); });
    return rows;
  }
  const base = Math.floor(list.length / w);
  const extra = list.length % w;
  let at = 0;
  for (let i = 0; i < w; i++) {
    const take = base + (i < extra ? 1 : 0);
    rows[i].lessons = list.slice(at, at + take);
    at += take;
  }
  return rows;
}

// دقايق كل مرحلة: مجموعها بيساوي مدة الحصة بالظبط (باقي القسمة بيروح لأطول مرحلة)
export function stageMinutes(model, total = 45) {
  const m = modelById(model?.id || model);
  const minutes = Math.max(10, Math.round(Number(total) || 45));
  const raw = m.stages.map((s) => s.share * minutes);
  const out = raw.map((x) => Math.floor(x));
  let rest = minutes - out.reduce((a, b) => a + b, 0);
  const order = raw.map((x, i) => ({ i, frac: x - Math.floor(x) })).sort((a, b) => b.frac - a.frac);
  let k = 0;
  while (rest > 0 && order.length) {
    out[order[k % order.length].i] += 1;
    rest -= 1;
    k += 1;
  }
  return m.stages.map((s, i) => ({ name: s.name, what: s.what, minutes: out[i] }));
}

export function planSummary(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const lessons = list.reduce((n, r) => n + (r.lessons?.length || 0), 0);
  const empty = list.filter((r) => !(r.lessons?.length)).length;
  return { weeks: list.length, lessons, empty };
}

export function planSummaryLine(rows) {
  const s = planSummary(rows);
  if (!s.lessons) return 'لسه مفيش دروس';
  const parts = [`${ar(s.lessons)} درس على ${ar(s.weeks)} أسبوع`];
  if (s.empty) parts.push(`${ar(s.empty)} أسبوع فاضي (مراجعة أو إجازة)`);
  return parts.join(' · ');
}

// تصدير الجدول CSV — يتفتح في Excel بالعربي
export function planToCsv(rows) {
  const lines = ['الأسبوع,الدروس'];
  for (const r of Array.isArray(rows) ? rows : []) {
    const cell = (r.lessons || []).join(' / ');
    lines.push(`${r.week},"${String(cell).replace(/"/g, '""')}"`);
  }
  return lines.join('\n');
}

// شجرة الخطة: «الفصل الأول: درس، درس» في سطر، أو سطر لكل درس (كله فصل واحد)
export function parseChapters(text) {
  const chapters = [];
  let current = { title: 'دروس الترم', lessons: [] };
  const push = (name) => {
    const key = name.replace(/\s/g, '');
    if (!current.lessons.some((l) => l.replace(/\s/g, '') === key)) current.lessons.push(name);
  };
  for (const raw of String(text || '').split(/\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^(.{2,40}?)\s*[:：]\s*(.*)$/);
    if (m) {
      if (current.lessons.length) chapters.push(current);
      current = { title: m[1].trim(), lessons: [] };
      for (const name of parseLessons(m[2])) push(name);
      continue;
    }
    for (const name of parseLessons(line)) push(name);
  }
  if (current.lessons.length) chapters.push(current);
  return chapters;
}

// مفتاح الدرس في الشجرة: الفصل + اسم الدرس
export const lessonKeyOf = (chapter, lesson) => `${chapter} :: ${lesson}`;

export function treeSummary(chapters, approved = {}) {
  const list = Array.isArray(chapters) ? chapters : [];
  const total = list.reduce((n, c) => n + c.lessons.length, 0);
  const ok = list.reduce((n, c) => n + c.lessons.filter((l) => approved[lessonKeyOf(c.title, l)]).length, 0);
  return { total, approved: ok, complete: total > 0 && ok === total };
}
