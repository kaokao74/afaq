// ===========================================================
// تصدير نتائج التصحيح CSV — يفتح في إكسل بالعربي من غير ما يتلخبط
// (BOM + CRLF + أسماء عربية)
// ===========================================================
import { latinDigits } from './text.js';

const BOM = '\uFEFF';

function cell(v) {
  const s = String(v ?? '');
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

const VERDICT_AR = { correct: 'صح', partial: 'جزئي', wrong: 'غلط', missing: 'مش متجاوب' };

export function papersToCsv({ papers, title = 'تصحيح أوراق' }) {
  const list = Array.isArray(papers) ? papers : [];
  const qMax = list.reduce((m, p) => {
    const a = Array.isArray(p.answers) ? p.answers : [];
    return Math.max(m, ...a.map((x) => Number(x.q) || 0), 0);
  }, 0);

  const header = ['الورقة', 'الحالة', 'الدرجة', 'من', 'النسبة %'];
  for (let q = 1; q <= qMax; q += 1) header.push(`س ${latinDigits(String(q))}`);
  header.push('ملاحظة');

  const rows = [header.map(cell).join(',')];

  for (const p of list) {
    const answers = Array.isArray(p.answers) ? p.answers : [];
    const byQ = new Map(answers.map((a) => [Number(a.q), a]));
    const maxScore = Number(p.maxScore ?? p.total ?? 0) || 0;
    const score = Number(p.score ?? 0) || 0;
    const percent = maxScore ? Math.round((score / maxScore) * 1000) / 10 : '';
    const row = [
      p.label || p.fileName || 'ورقة',
      p.error ? 'فشل' : (p.status || (score === maxScore ? 'مكتمل' : 'مصحح')),
      latinDigits(String(score)),
      latinDigits(String(maxScore)),
      String(percent),
    ];
    for (let q = 1; q <= qMax; q += 1) {
      const a = byQ.get(q);
      row.push(a ? String(Number(a.points) || 0) : '');
    }
    row.push(p.error || p.comment || '');
    rows.push(row.map(cell).join(','));
  }

  // صف ملخص في الآخر
  const graded = list.filter((p) => !p.error && Number(p.maxScore ?? p.total ?? 0) > 0);
  if (graded.length) {
    const avg = Math.round((graded.reduce((s, p) => s + (Number(p.score) / Number(p.maxScore ?? p.total)), 0) / graded.length) * 1000) / 10;
    rows.push(['المتوسط', `${graded.length} ورقة`, '', '', String(avg)].concat(Array(qMax).fill('')).concat([title]).map(cell).join(','));
  }

  return BOM + rows.join('\r\n') + '\r\n';
}

export function csvFileName(title = 'grades') {
  const safe = String(title || 'grades').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'grades';
  return `${safe}.csv`;
}
