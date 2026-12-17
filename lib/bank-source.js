// ===========================================================
// بنك الدرس كمصدر للامتحان والألعاب.
// لو البنك غطّى المطلوب كله، مفيش نداء موديل ومفيش خصم من الحصة.
// ===========================================================
import { pickFromBank } from './question-bank.js';

const DIFF_OF_LEVEL = { 1: 'easy', 2: 'easy', 3: 'medium', 4: 'hard', 5: 'hard' };

// سؤال بنك → سؤال امتحان بنفس الشكل اللي الصفحة بتقراه
export function examQuestionFromBank(q) {
  return {
    type: q.type,
    text: q.prompt,
    options: Array.isArray(q.options) ? q.options : [],
    answer: q.answer,
    explain: q.why || '',
    idea: q.idea || q.prompt.slice(0, 40),
    difficulty: DIFF_OF_LEVEL[q.level] || 'medium',
    level: q.level,
    page: q.page || null,
    marks: q.marks || (q.type === 'essay' ? 3 : 1),
  };
}

// امتحان من البنك: بيسحب بالأنواع والنطاق، والأسهل الأول
export function examFromBank(bankQuestions, want = {}, { seed = 1 } = {}) {
  const bank = Array.isArray(bankQuestions) ? bankQuestions : [];
  const need = { mcq: Number(want.mcq) || 0, tf: Number(want.tf) || 0, essay: Number(want.essay) || 0 };
  const total = need.mcq + need.tf + need.essay;
  const picked = [];
  for (const type of ['mcq', 'tf', 'essay']) {
    if (!need[type]) continue;
    picked.push(...pickFromBank(bank, { mode: 'order', count: need[type], types: [type], seed }));
  }
  const got = { mcq: 0, tf: 0, essay: 0 };
  for (const q of picked) got[q.type] += 1;
  const missing = {};
  for (const type of ['mcq', 'tf', 'essay']) {
    if (need[type] > got[type]) missing[type] = need[type] - got[type];
  }
  const complete = picked.length > 0 && total > 0 && picked.length >= total && !Object.keys(missing).length;
  // ترتيب الامتحان: من الأسهل للأصعب، وبنحافظ على توزيع الأنواع
  const questions = picked
    .slice()
    .sort((a, b) => (a.level - b.level) || (a.id < b.id ? -1 : 1))
    .map(examQuestionFromBank);
  return { questions, missing, complete, wanted: need, fromBank: picked.length };
}

// عناصر لعبة من البنك: أسئلة اختيار من متعدد بس (اللعبة محتاجة اختيارات)
export function gameItemsFromBank(bankQuestions, { count = 8, seed = 1 } = {}) {
  const bank = Array.isArray(bankQuestions) ? bankQuestions : [];
  const mcq = bank.filter((q) => q.type === 'mcq' && Array.isArray(q.options) && q.options.length >= 2);
  const want = Math.max(2, Number(count) || 8);
  const picked = pickFromBank(mcq, { mode: 'order', count: want, types: ['mcq'], seed });
  const items = picked.map((q) => ({
    prompt: q.prompt,
    options: q.options.slice(0, 4),
    answer: Math.max(0, q.options.slice(0, 4).findIndex((o) => o === q.answer)),
    why: q.why || '',
    page: q.page || null,
    level: q.level,
  }));
  return { items, complete: items.length >= want, wanted: want, fromBank: items.length };
}

// دمج: البنك اللي غطّى جزء + اللي الموديل كمّله، من غير تكرار فكرة
export function mergeBankQuestions(bankQuestions, modelQuestions, { limit = 0 } = {}) {
  const seen = new Set();
  const out = [];
  for (const q of [...(bankQuestions || []), ...(modelQuestions || [])]) {
    const key = String(q?.idea || q?.text || q?.prompt || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (key && seen.has(key)) continue;
    if (key) seen.add(key);
    out.push(q);
  }
  const capped = limit ? out.slice(0, limit) : out;
  return { questions: capped, fromBank: (bankQuestions || []).length, fromModel: Math.max(0, capped.length - (bankQuestions || []).length) };
}
