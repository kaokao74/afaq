// ===========================================================
// كل رقم في المخرج لازم يكون ليه صفحة من الكتاب.
// القاعدة (بقرار المالك):
//  - رقم من غير صفحة → بيتشال هو (الجملة اللي فيه)، مش المخرج كله.
//  - رقمين مختلفين لنفس المعلومة جوه نفس المخرج → اللي من غير صفحة بيتشال،
//    ومش بنختار مين الصح لو الاتنين بصفحة.
//  - مفيش تحقق من نص الكتاب نفسه — الصفحة المرجعية هي كل اللي عندنا.
// ===========================================================

import { ar } from './format.js';

const AR = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };
export const toLatin = (s) => String(s ?? '').replace(/[٠-٩]/g, (d) => AR[d] || d);

// الوحدات اللي بعدها الرقم يبقى «معلومة»، مش ترقيم خطوات
const UNITS = [
  'مليون', 'مليارات', 'مليار', 'آلاف', 'ألف', 'كم٢', 'كم2', 'كيلومتر مربع', 'كيلومتر', 'كم',
  'متر', 'سنتيمتر', 'سم', 'هكتار', 'فدان', 'لتر', 'كجم', 'كيلوجرام', 'طن', 'نسمة', 'درجة',
  'درجات', 'سنة', 'سنوات', 'عام', 'أعوام', 'دقيقة', 'دقائق', 'ساعة', 'ساعات', '٪', '%',
];

const UNIT_RE = new RegExp(`([0-9][0-9.,]*)\\s*(${UNITS.map((u) => u.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'g');

// الجمل: بنقسم على علامات الوقف والسطر الجديد
export function sentencesOf(text) {
  const src = String(text ?? '');
  if (!src.trim()) return [];
  return src
    .split(/(?<=[.!؟?؛])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// أرقام «معلومة» في نص: بترجع [{value, unit, raw}]
export function findFigures(text) {
  const latin = toLatin(text);
  const out = [];
  for (const m of latin.matchAll(UNIT_RE)) {
    out.push({ value: m[1].replace(/,/g, ''), unit: m[2], raw: m[0] });
  }
  return out;
}

// مفتاح المعلومة: الجملة من غير الأرقام — عشان نقارن جملتين بيقولوا نفس الحاجة
export function factKey(text) {
  return toLatin(text)
    .replace(/[0-9][0-9.,]*/g, '#')
    .replace(/\s+/g, ' ')
    .trim();
}

// الحقول اللي ممكن تحتوي أرقام، ومعاها الصفحة (لو موجودة)
export function extractFields(output) {
  const fields = [];
  const push = (path, text, page, set) => {
    if (typeof text !== 'string' || !text.trim()) return;
    fields.push({ path, text, page: Number(page) || null, set });
  };

  const qs = Array.isArray(output?.questions) ? output.questions : [];
  qs.forEach((q, i) => {
    // نص السؤال ممكن يكون في text أو q — الاتنين مقبولين
    push(`questions[${i}].text`, q?.text ?? q?.q, q?.page, (v) => { q.text = v; if (q.q !== undefined) q.q = v; });
    push(`questions[${i}].answer`, q?.answer, q?.page, (v) => { q.answer = v; });
    push(`questions[${i}].explain`, q?.explain, q?.page, (v) => { q.explain = v; });
    (Array.isArray(q?.options) ? q.options : []).forEach((o, j) => {
      push(`questions[${i}].options[${j}]`, o, q?.page, (v) => { q.options[j] = v; });
    });
  });

  const steps = Array.isArray(output?.steps) ? output.steps : [];
  steps.forEach((s, i) => {
    push(`steps[${i}].title`, s?.title, s?.page, (v) => { s.title = v; });
    push(`steps[${i}].detail`, s?.detail, s?.page, (v) => { s.detail = v; });
  });

  const ex = Array.isArray(output?.exercises) ? output.exercises : [];
  ex.forEach((e, i) => {
    push(`exercises[${i}].text`, e?.text || e?.question, e?.page, (v) => { if ('text' in (e || {})) e.text = v; else e.question = v; });
    push(`exercises[${i}].answer`, e?.answer, e?.page, (v) => { e.answer = v; });
  });

  for (const key of ['objectives', 'keyPoints', 'mistakes', 'activities', 'bullets', 'points']) {
    const list = Array.isArray(output?.[key]) ? output[key] : [];
    list.forEach((v, i) => push(`${key}[${i}]`, v, output?.[`${key}_page`], (nv) => { output[key][i] = nv; }));
  }

  // الشرح وسكربت المعلم والنشاط: أهم حتة المعلم بيقراها، ولازم تتفحص زي غيرها
  const concept = output?.concept;
  if (concept && typeof concept === 'object') {
    push('concept.idea', concept.idea || concept.text || concept.summary, concept.page, (v) => { if ('idea' in concept) concept.idea = v; else if ('text' in concept) concept.text = v; else concept.summary = v; });
    push('concept.example', concept.example || concept.local_example, concept.page, (v) => { if ('example' in concept) concept.example = v; else concept.local_example = v; });
  }
  const we = output?.workedExample;
  if (we && typeof we === 'object') {
    push('workedExample.result', we.result, we.page, (v) => { we.result = v; });
    (Array.isArray(we.steps) ? we.steps : []).forEach((st, i) => {
      const isObj = st && typeof st === 'object';
      push(`workedExample.steps[${i}]`, isObj ? (st.text || st.detail) : st, we.page, (v) => { if (isObj) { if ('text' in st) st.text = v; else st.detail = v; } else we.steps[i] = v; });
    });
  }
  (Array.isArray(output?.sections) ? output.sections : []).forEach((sec, i) => {
    push(`sections[${i}].teacherScript`, sec?.teacherScript || sec?.detail, sec?.page, (v) => { if ('teacherScript' in (sec || {})) sec.teacherScript = v; else sec.detail = v; });
    push(`sections[${i}].successCriteria`, sec?.successCriteria, sec?.page, (v) => { sec.successCriteria = v; });
  });
  if (output?.activity && typeof output.activity === 'object') {
    push('activity.detail', output.activity.detail, output.activity.page, (v) => { output.activity.detail = v; });
  }
  (Array.isArray(output?.vocab) ? output.vocab : []).forEach((v, i) => {
    if (v && typeof v === 'object') push(`vocab[${i}].meaning`, v.meaning, v.page, (nv) => { v.meaning = nv; });
  });
  if (typeof output?.homework === 'string') push('homework', output.homework, output?.homework_page, (v) => { output.homework = v; });

  for (const key of ['summary', 'simple', 'plain', 'comment', 'definition', 'term']) {
    if (typeof output?.[key] === 'string') push(key, output[key], output?.[`${key}_page`], (v) => { output[key] = v; });
  }

  return fields;
}


// بنحط الصياغة الجديدة مكان الجملة القديمة في نفس الحقول
export function applyRewrites(output, rewrites = [], { allowDigits = false } = {}) {
  const map = new Map();
  for (const r of rewrites) {
    const from = String(r?.original || '').trim();
    const to = String(r?.rewritten || '').trim();
    // الافتراضي: إعادة الصياغة بتشيل الأرقام. لو الأرقام من الكتاب، مسموح بيها
    if (from && to && (allowDigits || !/[0-9٠-٩]/.test(to))) map.set(from, to);
  }
  if (!map.size) return { output, applied: 0 };
  let applied = 0;
  for (const f of extractFields(output)) {
    let text = f.text;
    for (const [from, to] of map.entries()) {
      if (text.includes(from)) { text = text.split(from).join(to); applied += 1; }
    }
    if (text !== f.text) f.set(text);
  }
  return { output, applied };
}

// الفحص الرئيسي. بيرجّع نسخة معدّلة + تقرير
export function checkNumbers(output, { pages = [] } = {}) {
  if (!output || typeof output !== 'object') return { output, removed: [], droppedSentences: [], conflicts: [], kept: 0, grounded: [] };
  const fields = extractFields(output);
  // نص الكتاب: الرقم اللي موجود فيه منسوب للكتاب حتى لو الحقل مش عامل صفحة.
  // من غير ده كنا بنشيل أرقام صح الموديل جابها من الصفحة، والشرح يطلع vague.
  const corpus = toLatin((Array.isArray(pages) ? pages : [])
    .map((p) => (p && (p.content ?? p.text)) || '').join(' '));
  const inBook = (value) => {
    const v = String(value || '').replace(/,/g, '').trim();
    if (!v || !corpus) return false;
    return new RegExp(`(^|[^0-9])${v.replace(/\./g, '\\.')}([^0-9]|$)`).test(corpus);
  };
  const grounded = [];
  const removed = [];
  const droppedSentences = [];
  const conflicts = [];
  const seen = new Map(); // factKey → [{value, page, path}]

  for (const f of fields) {
    const figs = findFigures(f.text);
    if (!figs.length) continue;

    for (const fig of figs) {
      const key = factKey(f.text);
      const list = seen.get(key) || [];
      list.push({ value: fig.value, page: f.page, path: f.path });
      seen.set(key, list);
    }

    // قاعدة ١: مفيش صفحة → الرقم بيفضل لو موجود حرفيًا في نص الكتاب،
    // وإلا بنلمّ الجملة عشان تتعاد صياغتها
    if (!f.page) {
      const keep = [];
      for (const sentence of sentencesOf(f.text)) {
        const figs = findFigures(sentence);
        if (!figs.length) { keep.push(sentence); continue; }
        if (figs.every((x) => inBook(x.value))) {
          grounded.push({ path: f.path, figures: figs.map((x) => x.raw), sentence });
          keep.push(sentence);
        } else {
          droppedSentences.push({ path: f.path, sentence });
        }
      }
      const newText = keep.join(' ');
      if (newText !== f.text) {
        f.set(newText);
        removed.push({ path: f.path, figures: figs.map((x) => x.raw) });
        continue;
      }
    }
  }

  // قاعدة ٢: نفس المعلومة برقمين مختلفين
  for (const [key, list] of seen.entries()) {
    const values = [...new Set(list.map((x) => x.value))];
    if (values.length < 2) continue;
    const sourced = list.filter((x) => x.page);
    const unsourced = list.filter((x) => !x.page);
    if (sourced.length && unsourced.length) {
      conflicts.push({ fact: key.slice(0, 90), values, dropped: [...new Set(unsourced.map((x) => x.value))], kept: [...new Set(sourced.map((x) => x.value))] });
    } else if (sourced.length >= 2) {
      // الاتنين بصفحة: مش بنختار — بنقول للمعلم
      conflicts.push({ fact: key.slice(0, 90), values, dropped: [], kept: values });
    }
  }

  const out = { ...output };
  // الحقول اللي بقت فاضية بنشيلها من المصفوفات
  for (const key of ['objectives', 'keyPoints', 'mistakes', 'activities', 'bullets', 'points']) {
    if (Array.isArray(out[key])) out[key] = out[key].filter((v) => String(v ?? '').trim());
  }
  if (Array.isArray(out.questions)) {
    out.questions = out.questions
      .map((q) => ({ ...q, options: Array.isArray(q?.options) ? q.options.filter((o) => String(o ?? '').trim()) : q?.options }))
      .filter((q) => String(q?.text ?? q?.q ?? '').trim());
  }

  return { output: out, removed, droppedSentences, conflicts, grounded };
}

// سطر واحد للمعلم
export function numbersNote({ removed = [], conflicts = [] } = {}) {
  const parts = [];
  if (removed.length) {
    parts.push(`شيلت ${ar(removed.length)} جملة فيها أرقام مش مربوطة بصفحة من الكتاب.`);
  }
  const realConflicts = conflicts.filter((c) => c.values.length > 1);
  if (realConflicts.length) {
    const c = realConflicts[0];
    parts.push(`وفيه معلومة واحدة ظهرت بأرقام مختلفة (${c.values.map(ar).join(' و')}) — سيبت اللي ليه صفحة ومش هختار أيهم صح.`);
  }
  return parts.length ? parts.join(' ') : null;
}
