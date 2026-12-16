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
