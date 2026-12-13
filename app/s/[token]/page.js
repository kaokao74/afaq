import { createClient } from '@/lib/supabase/server';
import ShareAnswer from '@/components/ShareAnswer';
import { normalizeQuestions } from '@/lib/questions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'مشاركة — أُفُق', robots: { index: false, follow: false } };

const REASON = {
  not_found: ['اللينك مش موجود', 'اتأكد إن اللينك اللي وصلك كامل، أو اطلبه من المعلم تاني.'],
  revoked: ['اللينك اتلغى', 'المعلم لغى اللينك ده. اطلب منه لينك جديد.'],
  expired: ['اللينك انتهت مدته', 'اللينك ده كان لفترة محددة وخلصت. اطلب لينك جديد من المعلم.'],
};

function KindBody({ kind, o, allowSubmit, token }) {
  if (kind === 'exam') {
    const qs = normalizeQuestions(o.questions || []);
    if (allowSubmit && qs.length) {
      return <ShareAnswer token={token} mode="exam" questions={qs.map((q) => ({ text: q.text, options: q.options || [], type: q.type || '' }))} />;
    }
    return (
      <div>
        <h2 className="pub-h2">الأسئلة</h2>
        {qs.map((q, i) => (
          <div key={i} className="pub-q">
            <p className="pub-q-text"><b>{i + 1}.</b> {q.text}</p>
            {!!q.options?.length && (
              <div className="pub-opts">
                {q.options.map((op, j) => <span key={j} className="pub-opt static">{op}</span>)}
              </div>
            )}
          </div>
        ))}
      </div>
    );
  }

  if (kind === 'game') {
    if (o.type === 'match') {
      return (
        <div>
          <h2 className="pub-h2">وصّل كل مصطلح بتعريفه</h2>
          <ul className="pub-list">
            {(o.pairs || []).map((p, i) => <li key={i}><b>{p.left}</b> ← {p.right}</li>)}
          </ul>
        </div>
      );
    }
    const qs = o.questions || [];
    if (allowSubmit && qs.length) {
      return <ShareAnswer token={token} mode="game" questions={qs.map((q) => ({ text: q.q, options: q.options || [] }))} />;
    }
    return (
      <div>
        <h2 className="pub-h2">أسئلة اللعبة</h2>
        {qs.map((q, i) => (
          <div key={i} className="pub-q">
            <p className="pub-q-text"><b>{i + 1}.</b> {q.q}</p>
            <div className="pub-opts">
              {(q.options || []).map((op, j) => <span key={j} className="pub-opt static">{op}</span>)}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (kind === 'lesson') {
    return (
      <div>
        {!!o.objectives?.length && (<><h2 className="pub-h2">أهداف الدرس</h2><ul className="pub-list">{o.objectives.map((x, i) => <li key={i}>{x}</li>)}</ul></>)}
        {!!o.steps?.length && (
          <>
            <h2 className="pub-h2">خطوات الحصة</h2>
            {o.steps.map((s, i) => (
              <div key={i} className="pub-q">
                <p className="pub-q-text"><b>{i + 1}. {s.title}</b> <span className="help">{s.minutes} دقيقة</span></p>
                <p className="pub-p">{s.detail}</p>
              </div>
            ))}
          </>
        )}
        {o.activity && <><h2 className="pub-h2">النشاط</h2><p className="pub-p"><b>{o.activity.title}</b><br />{o.activity.detail}</p></>}
        {o.homework && <><h2 className="pub-h2">الواجب</h2><p className="pub-p">{o.homework}</p></>}
      </div>
    );
  }

  if (kind === 'worksheet') {
    return (
      <div>
        {o.instructions && <p className="pub-p">{o.instructions}</p>}
        {(o.exercises || []).map((e, i) => (
          <div key={i} className="pub-q">
            <p className="pub-q-text"><b>{i + 1}.</b> {e.text}</p>
          </div>
        ))}
      </div>
    );
  }

  if (kind === 'simplify') {
    return (
      <div>
        {o.simple && <><h2 className="pub-h2">الشرح ببساطة</h2><p className="pub-p">{o.simple}</p></>}
        {o.analogy && <><h2 className="pub-h2">تشبيه</h2><p className="pub-p">{o.analogy}</p></>}
        {o.example && <><h2 className="pub-h2">مثال</h2><p className="pub-p">{o.example}</p></>}
      </div>
    );
  }

  return <p className="pub-p">المحتوى ده مش بيتعرض في اللينك.</p>;
}

// الطالب اللي بيفتح اللينك مش مستخدم عندنا: بنمشي على وضع نظامه
const THEME_BOOT = `(function(){try{var t=localStorage.getItem('afaq.theme');if(!t){t=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}document.documentElement.dataset.theme=t;}catch(e){}})();`;

export default async function PublicSharePage({ params }) {
  const { token } = await params;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('share_get', { p_token: token });
  const ok = !error && data?.ok;

  if (!ok) {
    const reason = error ? 'not_found' : (data?.reason || 'not_found');
    const [title, sub] = REASON[reason] || REASON.not_found;
    return (
      <div className="pub-wrap">
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
        <header className="pub-head"><span className="pub-brand">أُفُق</span></header>
        <main className="pub-card pub-empty">
          <h2>{title}</h2>
          <p>{sub}</p>
        </main>
      </div>
    );
  }

  const meta = [data.subject, data.grade].filter(Boolean).join(' · ');
  // لو النسخة القديمة من الدالة مش راجعة allow_submit خالص، بنعتبر التسليم مسموح
  const canSubmit = data.allow_submit !== false && (data.kind === 'exam' || data.kind === 'game');

  return (
    <div className="pub-wrap">
      <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      <header className="pub-head">
        <span className="pub-brand">أُفُق</span>
        <span className="pub-meta">{meta || 'مشاركة من المعلم'}</span>
      </header>
      <main className="pub-card">
        <h1 className="pub-title">{data.title}</h1>
        {data.teacher_name && <p className="pub-teacher">من: {data.teacher_name}</p>}
        {canSubmit && <p className="help">اقرا كل سؤال واختار إجابتك، واكتب اسمك في الآخر واضغط «سلّم الإجابات». لو مش متأكد من سؤال سيبه فاضي.</p>}
        <KindBody kind={data.kind} o={data.output || {}} allowSubmit={canSubmit} token={token} />
      </main>
      <footer className="pub-foot-note">اتعمل بـأُفُق — مساعد المعلم</footer>
    </div>
  );
}
