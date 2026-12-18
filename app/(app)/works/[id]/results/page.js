import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { KIND_LABEL } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'تسليمات الطلاب — أُفُق' };

function norm(s) {
  return String(s ?? '')
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

// تصحيح أوتوماتيك للاختيار من متعدد وصح/خطأ فقط. المقالي بيسيبه للمعلم.
function gradeOne(kind, o, answers) {
  const rows = [];
  if (kind === 'exam') {
    (o.questions || []).forEach((q, i) => {
      const given = answers[i] ?? '';
      const written = !q.options?.length || q.type === 'written';
      if (written) {
        rows.push({ i, given, right: null, model: q.answer || '' });
      } else {
        rows.push({ i, given, right: norm(given) === norm(q.answer), model: q.answer || '' });
      }
    });
  } else if (kind === 'game' && Array.isArray(o?.spec?.items)) {
    // ألعاب المعلم (من /games): العناصر في spec.items والإجابة في answer
    o.spec.items.forEach((it, i) => {
      const given = answers[i] ?? '';
      const model = String(it.answer ?? '');
      rows.push({ i, given, right: norm(given) === norm(model), model });
    });
  } else if (kind === 'game' && o.type !== 'match') {
    (o.questions || []).forEach((q, i) => {
      const given = answers[i] ?? '';
      const model = (q.options || [])[Number(q.answer)] || '';
      rows.push({ i, given, right: norm(given) === norm(model), model });
    });
  }
  const auto = rows.filter((r) => r.right !== null);
  const correct = auto.filter((r) => r.right).length;
  return { rows, auto: auto.length, correct, written: rows.length - auto.length };
}

export default async function ResultsPage({ params }) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: gen } = await supabase
    .from('generations')
    .select('id, kind, title, subject, grade, output')
    .eq('id', id)
    .maybeSingle();
  if (!gen) notFound();

  const { data: shares } = await supabase
    .from('shares')
    .select('id, token, created_at, revoked_at, expires_at, allow_submit')
    .eq('generation_id', id)
    .order('created_at', { ascending: false });

  const shareIds = (shares || []).map((s) => s.id);
  let subs = [];
  if (shareIds.length) {
    const { data } = await supabase
      .from('share_submissions')
      .select('id, share_id, student_name, answers, created_at')
      .in('share_id', shareIds)
      .order('created_at', { ascending: false })
      .limit(300);
    subs = data || [];
  }

  const o = gen.output || {};
  const graded = subs.map((s) => ({ ...s, g: gradeOne(gen.kind, o, s.answers || []) }));
  const when = (t) => new Date(t).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  return (
    <>
      <div className="head">
        <Link href={`/works/${gen.id}`} className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">التسليمات</span>
        <Link href={`/works/${gen.id}`} className="chip">رجوع</Link>
      </div>
      <div className="body">
        <div className="form-narrow" style={{ width: '100%' }}>
          <div className="card" style={{ marginBottom: 14 }}>
            <div className="h" style={{ fontSize: 16 }}>{gen.title}</div>
            <div className="help">{KIND_LABEL[gen.kind] || gen.kind} · {subs.length} تسليم</div>
          </div>

          {!subs.length && (
            <div className="card" style={{ textAlign: 'center', padding: 28 }}>
              <p style={{ fontSize: 14, marginBottom: 6 }}>مفيش تسليمات لسه.</p>
              <p className="help">اعمل لينك مشاركة من صفحة العمل، والطلاب يسلّموا من موبايلهم.</p>
            </div>
          )}

          {graded.map((s) => (
            <div key={s.id} className="card" style={{ marginBottom: 10 }}>
              <div className="between" style={{ marginBottom: 8 }}>
                <b style={{ fontSize: 14 }}>{s.student_name}</b>
                <span className="help">{when(s.created_at)}</span>
              </div>
              {s.g.auto > 0 && (
                <div className="chip" style={{ marginBottom: 8 }}>
                  أوتوماتيك: {s.g.correct} من {s.g.auto}
                  {s.g.written > 0 && ` · ${s.g.written} إجابة مقالية محتاجة تصحيح`}
                </div>
              )}
              <div className="subs-list">
                {s.g.rows.map((r) => (
                  <div key={r.i} className="subs-row">
                    <span className="subs-n">{r.i + 1}</span>
                    <span className="subs-given">{r.given || '—'}</span>
                    {r.right === true && <span className="tag ok">صح</span>}
                    {r.right === false && <span className="tag bad">غلط · الصح: {r.model}</span>}
                    {r.right === null && <span className="tag">مقالي</span>}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
