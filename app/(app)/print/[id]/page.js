import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import PrintButton from '@/components/PrintButton';
import { KIND_LABEL } from '@/lib/format';

export const dynamic = 'force-dynamic';

const DIFF = { easy: 'سهل', medium: 'متوسط', hard: 'صعب' };

export default async function PrintPage({ params }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: gen } = await supabase
    .from('generations')
    .select('id, kind, title, subject, grade, output, sources, created_at')
    .eq('id', id)
    .maybeSingle();

  if (!gen) notFound();
  const o = gen.output || {};

  return (
    <div style={{ background: '#fff', minHeight: '100dvh' }}>
      <div className="no-print" style={{ maxWidth: 820, margin: '0 auto', padding: '16px 20px', display: 'flex', gap: 10 }}>
        <PrintButton />
      </div>
      <div className="print-page">
        <h1>{gen.title}</h1>
        <p style={{ color: '#8A6B77', fontSize: 12 }}>
          {KIND_LABEL[gen.kind]} — {gen.subject} — {gen.grade}
        </p>

        {gen.kind === 'lesson' && (
          <>
            <h2>أهداف الدرس</h2>
            <ul>{o.objectives?.map((x, i) => <li key={i}>{x}</li>)}</ul>
            <h2>خطوات الحصة</h2>
            <table>
              <thead><tr><th>الخطوة</th><th>الدقايق</th><th>التفاصيل</th></tr></thead>
              <tbody>
                {o.steps?.map((s, i) => <tr key={i}><td>{s.title}</td><td>{s.minutes}</td><td>{s.detail}</td></tr>)}
              </tbody>
            </table>
            {o.activity && <><h2>النشاط</h2><p><b>{o.activity.title}</b><br />{o.activity.detail}</p></>}
            {o.assessment && <><h2>{o.assessment.title || 'التقييم'}</h2><ul>{o.assessment.items?.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
            {!!o.materials?.length && <><h2>الأدوات</h2><ul>{o.materials.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
            {o.homework && <><h2>الواجب</h2><p>{o.homework}</p></>}
          </>
        )}

        {gen.kind === 'exam' && (
          <>
            <h2>الأسئلة</h2>
            {o.questions?.map((q, i) => (
              <div key={i} style={{ marginBottom: 14 }}>
                <p><b>{i + 1}. {q.text}</b> <span style={{ color: '#8A6B77', fontSize: 11 }}>({DIFF[q.difficulty]})</span></p>
                {!!q.options?.length && <p style={{ paddingInlineStart: 14 }}>{q.options.map((op, j) => <span key={j} style={{ display: 'block' }}>{op}</span>)}</p>}
              </div>
            ))}
            <h2>الإجابات النموذجية</h2>
            {o.questions?.map((q, i) => (
              <p key={i} style={{ fontSize: 12.5 }}><b>{i + 1}.</b> {q.answer}{q.explain ? ` — ${q.explain}` : ''}</p>
            ))}
          </>
        )}

        {gen.kind === 'worksheet' && (
          <>
            {o.instructions && <p>{o.instructions}</p>}
            <h2>التمارين</h2>
            {o.exercises?.map((ex, i) => (
              <div key={i} style={{ marginBottom: 16 }}>
                <p>{ex.text}</p>
                {Array.from({ length: Number(ex.space) || 0 }).map((_, j) => (
                  <div key={j} style={{ borderBottom: '1px dashed #bbb', height: 26 }} />
                ))}
              </div>
            ))}
            {!!o.answer_key?.length && (
              <><h2>الإجابات</h2><ol>{o.answer_key.map((a, i) => <li key={i}>{a}</li>)}</ol></>
            )}
          </>
        )}

        {gen.kind === 'simplify' && (
          <>
            <h2>ببساطة</h2><p>{o.simple}</p>
            <h2>تشبيه</h2><p>{o.analogy}</p>
            <h2>مثال</h2><p>{o.example}</p>
            {o.check && <><h2>تأكد سريع</h2><p><b>{o.check.question}</b><br />الإجابة: {o.check.answer}</p></>}
          </>
        )}

        {gen.kind === 'game' && (
          <>
            <h2>أسئلة اللعبة</h2>
            {o.type === 'match'
              ? <ul>{o.pairs?.map((p, i) => <li key={i}><b>{p.left}</b> ← {p.right}</li>)}</ul>
              : <ol>{o.questions?.map((q, i) => <li key={i}>{q.q}</li>)}</ol>}
            <p style={{ color: '#8A6B77', fontSize: 11 }}>اللعبة التفاعلية بتتفتح من صفحة النتيجة.</p>
          </>
        )}
      </div>
    </div>
  );
}
