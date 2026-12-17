// ===========================================================
// عمق الامتحان: جدول مواصفات (blueprint) + مفتاح إجابة كامل + فكرة لكل سؤال.
// كله بيتحسب من الأسئلة نفسها لو الموديل مارجّعش الـblueprint، فمستحيل
// الأرقام تختلف عن اللي الطالب بيشوفه.
// ===========================================================

const clean = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();

export const SKILL_AR = { recall: 'تذكّر', understanding: 'فهم', application: 'تطبيق', analysis: 'تحليل' };
export const PTS = (type) => (type === 'essay' ? 3 : 1);

export function marksOf(q) {
  const m = Number(q?.marks ?? q?.points);
  return Number.isFinite(m) && m > 0 ? m : PTS(q?.type);
}

// المصدر الوحيد لأرقام الامتحان: الجدول والكارت بياخدوا من هنا، فمستحيل يختلفوا
export function examSummary(questions = [], wantIn = {}) {
  const qs = Array.isArray(questions) ? questions : [];
  const byType = {};
  for (const t of ['mcq', 'tf', 'essay']) byType[t] = { count: 0, marks: 0 };
  let haveMarks = 0;
  for (const q of qs) {
    const t = ['mcq', 'tf', 'essay'].includes(q?.type) ? q.type : 'mcq';
    const m = marksOf(q);
    byType[t].count += 1;
    byType[t].marks += m;
    haveMarks += m;
  }
  const want = { mcq: Number(wantIn?.mcq) || 0, tf: Number(wantIn?.tf) || 0, essay: Number(wantIn?.essay) || 0 };
  const wantByType = {};
  for (const t of ['mcq', 'tf', 'essay']) wantByType[t] = { count: want[t], marks: want[t] * PTS(t) };
  const wantCount = want.mcq + want.tf + want.essay;
  const wantMarks = want.mcq * PTS('mcq') + want.tf * PTS('tf') + want.essay * PTS('essay');
  return {
    qs,
    byType,
    want,
    wantByType,
    have: { count: qs.length, marks: haveMarks },
    wanted: { count: wantCount, marks: wantMarks },
    rows: ['mcq', 'tf', 'essay'].filter((t) => byType[t].count || want[t]),
  };
}

export function normalizeExamDepth(output = {}) {
  const o = output || {};
  const qs = Array.isArray(o.questions) ? o.questions : [];

  // الدرجات من الأسئلة نفسها
  const marks = qs.reduce((n, q) => n + marksOf(q), 0);
  const byType = {};
  for (const q of qs) {
    const t = ['mcq', 'tf', 'essay'].includes(q?.type) ? q.type : 'mcq';
    byType[t] = byType[t] || { count: 0, marks: 0 };
    byType[t].count += 1;
    byType[t].marks += marksOf(q);
  }

  // توزيع الصعوبة
  const byDifficulty = { easy: 0, medium: 0, hard: 0 };
  for (const q of qs) {
    const d = ['easy', 'medium', 'hard'].includes(q?.difficulty) ? q.difficulty : 'medium';
    byDifficulty[d] += 1;
  }

  // توزيع المهارة (لو الموديل مدّها)
  const bySkill = {};
  for (const q of qs) {
    const s = clean(q?.skill);
    if (!s) continue;
    bySkill[s] = (bySkill[s] || 0) + 1;
  }

  const blueprint = {
    totalQuestions: qs.length,
    totalMarks: marks,
    duration: clean(o.duration),
    byType,
    byDifficulty,
    bySkill,
    pages: [...new Set(qs.map((q) => Number(q?.page)).filter((n) => Number.isFinite(n) && n > 0))].sort((a, b) => a - b),
  };

  // مفتاح الإجابة: سؤال/إجابة/درجة، لكل الأسئلة
  const answerKey = qs.map((q, i) => ({
    n: i + 1,
    type: q?.type || 'mcq',
    text: clean(q?.text),
    answer: clean(q?.answer),
    marks: marksOf(q),
    explain: clean(q?.explain),
    page: Number(q?.page) || null,
  }));

  const ideas = qs.map((q) => clean(q?.idea)).filter(Boolean);

  return {
    blueprint,
    answerKey,
    hasDepth: Boolean(o.blueprint || o.duration || ideas.length || qs.some((q) => clean(q?.explain))),
    completeAnswers: answerKey.every((a) => a.answer),
  };
}

// ===========================================================
// جاهزية الامتحان: كل سؤال له إجابة مؤكدة، ودرجاته معلومة،
// والجدول مطابق للأسئلة. أي نقص بيتقال بالاسم للمعلم.
// ===========================================================
const cleanText = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();

// إجابة السؤال كنص مقارن (الاختيار الصح ممكن ييجي نص أو رقم)
export function answerOf(q) {
  const options = Array.isArray(q?.options) ? q.options.map(cleanText) : [];
  const raw = q?.answer;
  if (typeof raw === 'number' && Number.isFinite(raw)) return options[raw] || '';
  const text = cleanText(raw);
  if (text) return text;
  return cleanText(q?.modelAnswer || q?.expected || '');
}

// فحص سؤال واحد: بيرجّع قائمة مشاكل (فاضية = سليم)
export function questionGaps(q, index = 0) {
  const gaps = [];
  const n = index + 1;
  const text = cleanText(q?.text || q?.q || q?.prompt);
  if (!text) gaps.push(`سؤال ${n}: نصه فاضي`);
  const type = ['mcq', 'tf', 'essay'].includes(q?.type) ? q.type : 'mcq';
  const answer = answerOf(q);

  if (type === 'mcq') {
    const options = Array.isArray(q?.options) ? q.options.map(cleanText).filter(Boolean) : [];
    if (options.length < 3) gaps.push(`سؤال ${n}: اختيارات أقل من ٣`);
    if (!answer) gaps.push(`سؤال ${n}: مفيش إجابة صحيحة`);
    else if (options.length && !options.some((o) => o === answer)) gaps.push(`سؤال ${n}: الإجابة مش واحدة من الاختيارات`);
    if (new Set(options).size !== options.length) gaps.push(`سؤال ${n}: اختيار متكرر`);
  } else if (type === 'tf') {
    if (!['صح', 'خطأ'].includes(answer)) gaps.push(`سؤال ${n}: صح/خطأ بإجابة «${answer || 'فاضية'}»`);
  } else {
    if (answer.length < 8) gaps.push(`سؤال ${n}: إجابة نموذجية قصيرة أو ناقصة`);
  }
  if (!Number(marksOf(q))) gaps.push(`سؤال ${n}: مفيش درجة`);
  return gaps;
}

// فحص الامتحان كله
export function examReadiness(exam = {}, { want = {} } = {}) {
  const qs = Array.isArray(exam?.questions) ? exam.questions : [];
  const gaps = [];
  qs.forEach((q, i) => gaps.push(...questionGaps(q, i)));

  const summary = examSummary(qs, want);
  const dupIdeas = new Set();
  const seen = new Set();
  for (const q of qs) {
    const idea = cleanText(q?.idea || q?.text).slice(0, 40);
    if (idea && seen.has(idea)) dupIdeas.add(idea);
    seen.add(idea);
  }
  if (dupIdeas.size) gaps.push(`فيه ${dupIdeas.size} فكرة مكررة بين الأسئلة`);

  const bp = exam?.blueprint?.skills || {};
  const bpSum = Object.values(bp).reduce((n, v) => n + (Number(v) || 0), 0);
  if (bpSum && bpSum !== qs.length) gaps.push(`جدول المواصفات يقول ${bpSum} سؤال والامتحان فيه ${qs.length}`);

  if (!qs.length) gaps.push('الامتحان مفيهوش أسئلة');
  const totalMarks = summary.have.marks;
  return {
    questions: qs.length,
    totalMarks,
    gaps,
    ready: gaps.length === 0,
    summary,
  };
}
