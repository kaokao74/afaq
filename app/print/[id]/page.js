import { notFound } from 'next/navigation';
import { normalizeGeneration } from '@/lib/questions';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import PrintButton from '@/components/PrintButton';
import { KIND_LABEL } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'طباعة — أُفُق' };

const DIFF = { easy: 'سهل', medium: 'متوسط', hard: 'صعب' };
const OPT = ['أ', 'ب', 'ج', 'د'];

export default async function PrintPage({ params }) {
  const { id } = await params;
  const supabase = await createClient();
  const user = await getCurrentUser();
  const { data: genRow } = await supabase
    .from('generations')
    .select('id, kind, title, subject, grade, output, sources, created_at')
    .eq('id', id)
    .maybeSingle();

  if (!genRow) notFound();
  const gen = normalizeGeneration(genRow);
  const o = gen.output || {};
  const date = new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });

  const Head = () => (
    <div className="doc-head">
      <h1>{gen.title}</h1>
      <table>
        <tbody>
          <tr><th>المادة</th><td>{gen.subject || '—'}</td><th>الصف</th><td>{gen.grade || '—'}</td></tr>
          <tr><th>المعلم</th><td>{user?.fullName || '—'}</td><th>المدرسة</th><td>{user?.school || '—'}</td></tr>
          <tr><th>التاريخ</th><td>{date}</td><th>النوع</th><td>{KIND_LABEL[gen.kind] || '—'}</td></tr>
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="print-doc">
      <div className="no-print print-bar">
        <PrintButton />
        <span className="help">في نافذة الطباعة اختار «حفظ كـPDF» عشان يبقى ملف PDF.</span>
      </div>

      <div className="print-page">
        <Head />

        {gen.kind === 'lesson' && (
          <>
            {!!o.objectives?.length && (<><h2>أهداف الدرس</h2><ul>{o.objectives.map((x, i) => <li key={i}>{x}</li>)}</ul></>)}
            {!!o.steps?.length && (
              <>
                <h2>خطوات الحصة</h2>
                <table>
                  <thead><tr><th>الخطوة</th><th>الدقايق</th><th>التفاصيل</th></tr></thead>
                  <tbody>{o.steps.map((s, i) => <tr key={i}><td>{s.title}</td><td>{s.minutes}</td><td>{s.detail}</td></tr>)}</tbody>
                </table>
              </>
            )}
            {o.activity && <><h2>النشاط</h2><p><b>{o.activity.title}</b><br />{o.activity.detail}</p></>}
            {o.assessment && <><h2>{o.assessment.title || 'التقييم'}</h2><ul>{o.assessment.items?.map((x, i) => <li key={i}>{x}</li>)}</ul></>}
            {!!o.materials?.length && <><h2>الأدوات</h2><p>{o.materials.join(' · ')}</p></>}
            {o.homework && <><h2>الواجب</h2><p>{o.homework}</p></>}
            {o.notes && <><h2>ملاحظات</h2><p>{o.notes}</p></>}
          </>
        )}

        {gen.kind === 'exam' && (
          <>
            <h2>الأسئلة</h2>
            {o.questions?.map((q, i) => (
              <div key={i} className="q">
                <p><b>{i + 1}. {q.text}</b> <span className="dim">({DIFF[q.difficulty] || ''})</span></p>
                {!!q.options?.length && (
                  <div className="opts">
                    {q.options.map((op, j) => <span key={j}>{OPT[j] || j + 1}) {op}</span>)}
                  </div>
                )}
              </div>
            ))}

            <div className="page-break" />
            <h2>الإجابات النموذجية</h2>
            {o.questions?.map((q, i) => (
              <div key={i} className="q">
                <p><b>{i + 1}. {q.answer}</b></p>
                {q.explain && <p className="dim">ليه: {q.explain}</p>}
              </div>
            ))}
            {o.notes && <p className="dim">{o.notes}</p>}
          </>
        )}

        {gen.kind === 'worksheet' && (
          <>
            {o.instructions && <p className="dim">{o.instructions}</p>}
            {o.exercises?.map((e, i) => (
              <div key={i} className="q">
                <p><b>{i + 1}. {e.text}</b></p>
                <div style={{ height: (e.space || 2) * 28 }} />
              </div>
            ))}
            <div className="page-break" />
            <h2>مفتاح الإجابات</h2>
            <ol>{o.answer_key?.map((a, i) => <li key={i}>{a}</li>)}</ol>
          </>
        )}

        {gen.kind === 'simplify' && (
          <>
            {o.simple && <><h2>الشرح ببساطة</h2><p>{o.simple}</p></>}
            {o.analogy && <><h2>تشبيه</h2><p>{o.analogy}</p></>}
            {o.example && <><h2>مثال</h2><p>{o.example}</p></>}
            {o.check && <><h2>سؤال تأكد</h2><p><b>{o.check.question}</b></p><p>الإجابة: {o.check.answer}</p></>}
          </>
        )}

        {gen.kind === 'doc' && (
          <>
            {o.intro && <p className="dim">{o.intro}</p>}
            {(o.sections || []).map((sec, i) => (
              <div key={i}>
                <h2>{sec.heading}</h2>
                <ul>{(sec.lines || []).map((l, j) => <li key={j}>{l}</li>)}</ul>
              </div>
            ))}
            {!!(o.answers || []).length && (
              <>
                <div className="page-break" />
                <h2>الإجابات النموذجية</h2>
                <ol>{o.answers.map((a, i) => <li key={i}>{a}</li>)}</ol>
              </>
            )}
          </>
        )}

        {gen.kind === 'game' && (
          <>
            <h2>محتوى اللعبة</h2>
            {o.type === 'match'
              ? <ul>{o.pairs?.map((x, i) => <li key={i}><b>{x.left}</b> ← {x.right}</li>)}</ul>
              : <ol>{o.questions?.map((q, i) => <li key={i}>{q.q}<br /><span className="dim">{(q.options || []).join(' — ')}</span></li>)}</ol>}
          </>
        )}

        {!!gen.sources?.length && (
          <p className="dim" style={{ marginTop: 24 }}>
            المصادر: {gen.sources.map((s) => `${s.subject} صفحة ${s.page}`).join(' · ')}
          </p>
        )}
      </div>
    </div>
  );
}
