// ===========================================================
// CSV من المخرج: للامتحان والورقة واللعبة. من غير أي توليد.
// بنكتب BOM في أول الملف عشان Excel يقرا العربي صح.
// ===========================================================

const clean = (v) => String(v ?? '').replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();

export function csvEscape(v) {
  const s = clean(v);
  if (/[",;\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

export function toCsv(header, rows) {
  const lines = [header.map(csvEscape).join(',')];
  for (const r of rows) lines.push(r.map(csvEscape).join(','));
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

export function csvTable(kind, o = {}) {
  if (kind === 'exam') {
    const header = ['#', 'النوع', 'الصعوبة', 'السؤال', 'أ', 'ب', 'ج', 'د', 'الإجابة', 'الصفحة'];
    const rows = (Array.isArray(o.questions) ? o.questions : []).map((q, i) => {
      const opts = Array.isArray(q.options) ? q.options : [];
      return [i + 1, clean(q.type || ''), clean(q.difficulty || ''), clean(q.text),
        clean(opts[0] || ''), clean(opts[1] || ''), clean(opts[2] || ''), clean(opts[3] || ''),
        clean(q.answer || ''), q.page ? String(q.page) : ''];
    });
    return rows.length ? { header, rows } : null;
  }
  if (kind === 'worksheet') {
    const ex = Array.isArray(o.exercises) ? o.exercises : [];
    const key = Array.isArray(o.answer_key) ? o.answer_key : [];
    const header = ['#', 'التمرين', 'الإجابة'];
    const rows = ex.map((e, i) => [i + 1, clean(e.text), clean(key[i] || '')]);
    return rows.length ? { header, rows } : null;
  }
  if (kind === 'game') {
    const header = ['#', 'السؤال', 'الاختيارات', 'الإجابة'];
    if (o.type === 'match') {
      const rows = (Array.isArray(o.pairs) ? o.pairs : []).map((p, i) => [i + 1, clean(p.left), '', clean(p.right)]);
      return rows.length ? { header, rows } : null;
    }
    const rows = (Array.isArray(o.questions) ? o.questions : []).map((q, i) => [
      i + 1, clean(q.q || q.text), (Array.isArray(q.options) ? q.options : []).map(clean).join(' | '), clean(q.answer || ''),
    ]);
    return rows.length ? { header, rows } : null;
  }
  return null;
}

const VERDICT_AR = { correct: 'صح', wrong: 'غلط', partial: 'جزئي', missing: 'فاضي' };

// جدول دفعة تصحيح: ورقة في كل صف، ودرجة كل سؤال في عمود
export function gradesTable(result) {
  const papers = Array.isArray(result?.papers) ? result.papers : [];
  if (!papers.length) return null;
  const maxQ = papers.reduce((m, p) => Math.max(m, (p.answers || []).length), 0);
  const header = ['الورقة', 'الدرجة', 'من', 'النسبة', ...Array.from({ length: maxQ }, (_, i) => `س${i + 1}`), 'تعليق'];
  const rows = papers.map((p) => {
    const answers = p.answers || [];
    const pct = p.total ? Math.round((p.score / p.total) * 100) : '';
    const cells = Array.from({ length: maxQ }, (_, i) => {
      const a = answers[i];
      if (!a) return '';
      return VERDICT_AR[a.verdict] || '';
    });
    return [p.fileName || '', p.error ? '' : p.score, p.error ? '' : p.total, p.error ? '' : pct, ...cells, p.comment || p.error || ''];
  });
  return { header, rows };
}

export const CSV_KINDS = ['exam', 'worksheet', 'game'];
