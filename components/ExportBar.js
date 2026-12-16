'use client';
// شريط التصدير: كل الأزرار قراءة بس — مفيش أي زر هنا بياخد حصة أو بيولّد.
import { CSV_KINDS } from '@/lib/export/csv';

const OPTIONS = {
  lesson: ['docx', 'pdf', 'pptx'],
  exam: ['docx', 'pdf', 'pptx', 'csv'],
  worksheet: ['docx', 'pdf', 'pptx', 'csv'],
  game: ['docx', 'pdf', 'pptx', 'csv'],
  simplify: ['docx', 'pdf', 'pptx'],
  deck: ['pptx', 'pdf'],
  doc: ['docx', 'pdf'],
};

export default function ExportBar({ id, kind }) {
  const has = OPTIONS[kind] || ['docx', 'pdf'];
  const btn = { flex: 1, minWidth: 120, textAlign: 'center' };
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', paddingBottom: 8 }}>
      {has.includes('docx') && <a className="btn" style={btn} href={`/api/export/docx?id=${id}`}>Word</a>}
      {has.includes('pdf') && <a className="btn ghost" style={btn} href={`/print/${id}`} target="_blank" rel="noreferrer">PDF / طباعة A4</a>}
      {has.includes('pptx') && <a className="btn ghost" style={btn} href={`/api/export/pptx?id=${id}`}>PowerPoint</a>}
      {has.includes('csv') && <a className="btn ghost" style={btn} href={`/api/export/csv?id=${id}`}>CSV</a>}
    </div>
  );
}

export { OPTIONS as EXPORT_OPTIONS, CSV_KINDS };
