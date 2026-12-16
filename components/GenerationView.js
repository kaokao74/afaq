'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ar, KIND_LABEL } from '@/lib/format';
import { normalizeQuestions } from '@/lib/questions';
import Icon from '@/components/Icons';
import { bidi, bidiDeep } from '@/lib/bidi';

const ICON_OF = { lesson: 'lesson', exam: 'exam', game: 'game', worksheet: 'worksheet', simplify: 'bulb' };

const DIFF_LABEL = { easy: 'سهل', medium: 'متوسط', hard: 'صعب' };
const TYPE_LABEL = { mcq: 'اختيار من متعدد', tf: 'صح وخطأ', essay: 'مقالي' };

export default function GenerationView({ gen, shareToken = null }) {
  const [showAnswers, setShowAnswers] = useState(false);
  const out = bidiDeep(gen.output || {});

  return (
    <div className="stack">
      <div className="card">
        <div className="row" style={{ gap: 8 }}>
          <span className="tool-ico"><Icon name={ICON_OF[gen.kind] || 'spark'} size={20} /></span>
          <div>
            <div className="h" style={{ fontSize: 16 }}>{bidi(gen.title)}</div>
            <div className="muted" style={{ fontSize: 12 }}>
              {KIND_LABEL[gen.kind]} · {gen.subject} · {gen.grade}
            </div>
          </div>
        </div>
        {!!gen.sources?.length && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
            {gen.sources.map((s, i) => (
              <span key={i} className="tag">{s.subject} — صفحة {ar(s.page)}</span>
            ))}
          </div>
        )}
      </div>

      {(gen.model === 'prebuilt-approx' || gen.model === 'library' || hasShortfall(gen.warning)) && (
        <RegenButton gen={gen} />
      )}

      {gen.warning && (
        <div className="err" style={{ lineHeight: 1.9 }}>
          {gen.model === 'prebuilt-approx' || gen.model === 'library' || gen.model === 'demo' ? <b>المخرج ده تجريبي. </b> : null}
          {gen.warning}
        </div>
      )}

      {gen.kind === 'lesson' && <LessonView out={out} />}
      {gen.kind === 'exam' && <ExamView out={out} gen={gen} showAnswers={showAnswers} setShowAnswers={setShowAnswers} />}
      {gen.kind === 'game' && <GameView out={out} id={gen.id} shareToken={shareToken} />}
      {gen.kind === 'worksheet' && <WorksheetView out={out} showAnswers={showAnswers} setShowAnswers={setShowAnswers} />}
      {gen.kind === 'simplify' && <SimplifyView out={out} />}
      {gen.kind === 'doc' && <DocView out={out} showAnswers={showAnswers} setShowAnswers={setShowAnswers} />}

    </div>
  );
}

// مستند صفّي: أقسام وسطور، والإجابات تظهر وتختفي بزرار
function DocView({ out, showAnswers, setShowAnswers }) {
  const sections = out.sections || [];
  const answers = out.answers || [];
  return (
    <div className="card">
      {out.intro && <p className="help" style={{ marginTop: 0 }}>{out.intro}</p>}
      {sections.map((s, i) => (
        <div key={i} style={{ marginTop: i ? 14 : 0 }}>
          <div className="sec-title">{s.heading}</div>
          <ul style={{ margin: '6px 0 0', paddingInlineStart: 18, lineHeight: 2 }}>
            {(s.lines || []).map((l, j) => <li key={j}>{l}</li>)}
          </ul>
        </div>
      ))}
      {answers.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <button type="button" className="chip" onClick={() => setShowAnswers && setShowAnswers(!showAnswers)}>
            {showAnswers ? 'اخفي الإجابات' : 'وريني الإجابات'}
          </button>
          {showAnswers && (
            <ol style={{ margin: '8px 0 0', paddingInlineStart: 18, lineHeight: 2 }}>
              {answers.map((a, i) => <li key={i}>{a}</li>)}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}

// المخرج محفوظ أو ناقص؟ بنوري زرار واضح: توليد جديد كامل (بياخد حصة زي أي توليد)
function hasShortfall(warning) {
  return /ناقص|فاضل/.test(String(warning || ''));
}

function RegenButton({ gen }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const missing = hasShortfall(gen.warning);

  async function go() {
    setBusy(true); setErr('');
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: gen.kind, inputs: gen.inputs || {}, force: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'التوليد ماحصلش.');
      if (data.id) router.push(`/works/${data.id}`);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card" style={{ padding: 12, marginBottom: 10 }}>
      <div className="between" style={{ gap: 8, flexWrap: 'wrap' }}>
        <span className="help" style={{ margin: 0 }}>
          {missing ? 'فيه جزء ناقص في المخرج ده. زرار التوليد بيعمل نسخة كاملة جديدة.' : 'ده مخرج محفوظ لنفس الدرس، من غير توليد جديد.'}
        </span>
        <button type="button" className="btn sm" onClick={go} disabled={busy}>
          {busy ? 'بيتولّد…' : 'ولّد نسخة جديدة'}
        </button>
      </div>
      {err && <div className="err" style={{ marginTop: 8 }}>{err}</div>}
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div className="card">
      <div className="sec-title">{title}</div>
      <div className="sec-body">{children}</div>
    </div>
  );
}

function LessonView({ out }) {
  return (
    <>
      <Section title="أهداف الدرس">
        <ul style={{ paddingInlineStart: 18 }}>
          {(out.objectives || []).map((o, i) => <li key={i}>{o}</li>)}
        </ul>
      </Section>

      <Section title="خطوات الحصة">
        {(out.steps || []).map((s, i) => (
          <div key={i} style={{ display: 'flex', gap: 10, padding: '8px 0', borderBottom: i < out.steps.length - 1 ? '1px solid #F7E7EE' : 'none' }}>
            <div style={{
              width: 26, height: 26, borderRadius: 9, background: '#FCE3EC', color: '#B93263',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, flex: '0 0 auto',
            }}>{ar(i + 1)}</div>
            <div>
              <div style={{ fontWeight: 700 }}>{s.title} <span className="muted" style={{ fontSize: 10.5 }}>({ar(s.minutes)} دقيقة)</span></div>
              <div style={{ color: '#4A3540' }}>{s.detail}</div>
            </div>
          </div>
        ))}
      </Section>

      {out.activity && <Section title="النشاط"><b>{out.activity.title}</b><br />{out.activity.detail}</Section>}

      {out.assessment && (
        <Section title={out.assessment.title || 'التقييم'}>
          <ul style={{ paddingInlineStart: 18 }}>
            {(out.assessment.items || []).map((x, i) => <li key={i}>{x}</li>)}
          </ul>
        </Section>
      )}

      {!!out.materials?.length && (
        <Section title="الأدوات المطلوبة">
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {out.materials.map((m, i) => <span key={i} className="chip">{m}</span>)}
          </div>
        </Section>
      )}

      {out.homework && <Section title="الواجب">{out.homework}</Section>}
      {out.notes && <Section title="ملاحظات">{out.notes}</Section>}
    </>
  );
}

const PTS = (t) => (t === 'essay' ? 3 : 1);

function ExamView({ out, gen, showAnswers, setShowAnswers }) {
  // الجدول ورسالة النقص بيقروا من نفس المصفوفة اللي بتترسم منها الأسئلة
  const qs = normalizeQuestions(out.questions || []);
  const counts = qs.reduce((acc, q) => { acc[q.type] = (acc[q.type] || 0) + 1; return acc; }, {});
  const wantIn = gen?.inputs || {};
  const want = { mcq: Number(wantIn.mcq) || 0, tf: Number(wantIn.tf) || 0, essay: Number(wantIn.essay) || 0 };
  const wantTotal = want.mcq + want.tf + want.essay;
  const havePoints = qs.reduce((s, q) => s + PTS(q.type), 0);
  const wantPoints = want.mcq * PTS('mcq') + want.tf * PTS('tf') + want.essay * PTS('essay');
  const rows = ['mcq', 'tf', 'essay'].filter((t) => counts[t] || want[t]);
  const of = (have, need) => (need ? `${ar(have)} من ${ar(need)}` : ar(have));
  return (
    <>
      <div className="card">
        <div className="between mb8">
          <div className="sec-title" style={{ margin: 0 }}>جدول المواصفات</div>
          <button className="chip" onClick={() => setShowAnswers(!showAnswers)}>
            {showAnswers ? 'اخفي الإجابات' : 'اعرض الإجابات'}
          </button>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ color: '#8A6B77' }}>
              <th style={{ textAlign: 'right', padding: 6 }}>النوع</th>
              <th style={{ textAlign: 'right', padding: 6 }}>العدد</th>
              <th style={{ textAlign: 'right', padding: 6 }}>الدرجة</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t} style={{ borderTop: '1px solid #F7E7EE' }}>
                <td style={{ padding: 6 }}>{TYPE_LABEL[t] || t}</td>
                <td style={{ padding: 6, fontWeight: 700 }}>{of(counts[t] || 0, want[t])}</td>
                <td style={{ padding: 6, fontWeight: 700 }}>{of((counts[t] || 0) * PTS(t), want[t] ? want[t] * PTS(t) : 0)}</td>
              </tr>
            ))}
            <tr style={{ borderTop: '1px solid #F7E7EE', fontWeight: 700 }}>
              <td style={{ padding: 6 }}>الإجمالي</td>
              <td style={{ padding: 6 }}>{of(qs.length, wantTotal)}</td>
              <td style={{ padding: 6 }}>{of(havePoints, wantPoints)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {qs.map((q, i) => (
        <div key={i} className="card">
          <div className="between" style={{ alignItems: 'flex-start' }}>
            <div className="q-text" style={{ flex: 1 }}>
              <b>{ar(i + 1)}.</b> {q.text}
            </div>
            <span className="tag">{DIFF_LABEL[q.difficulty] || q.difficulty}</span>
          </div>
          {!!q.options?.length && (
            <div className="q-opts">
              {q.options.map((o, j) => {
                const right = showAnswers && o === q.answer;
                return (
                  <div key={j} className={'q-opt' + (right ? ' right' : '')}>
                    <span className="q-opt-n">{['أ', 'ب', 'ج', 'د'][j] || j + 1}</span>
                    <span>{o}</span>
                    {right && <span className="q-opt-ok">✓</span>}
                  </div>
                );
              })}
            </div>
          )}
          {showAnswers && (
            <div className="q-answer">
              <b>الإجابة:</b> {q.answer}
              {q.explain && <><br /><b>ليه:</b> {q.explain}</>}
            </div>
          )}
        </div>
      ))}
      {out.notes && <div className="help">{out.notes}</div>}
    </>
  );
}

function GameView({ out, id, shareToken }) {
  // نوعين ألعاب محفوظة في نفس الجدول:
  // ١) لعبة الموديل: فيها html جاهز بيتفتح من /api/game/{id}
  // ٢) لعبة المعلم (من /api/games): output.spec بميكانيكية وأسئلة،
  //    وملهاش html — دي بتتفتح من لينك المشاركة /play/{token}
  const teacherGame = Boolean(out?.spec?.items?.length);
  const openHref = teacherGame
    ? (shareToken ? `/play/${shareToken}` : null)
    : `/api/game/${id}`;
  return (
    <>
      <div className="card" style={{ textAlign: 'center', padding: 22 }}>
        <div className="h" style={{ fontSize: 14, marginBottom: 6 }}>{out.title}</div>
        <div className="muted fs11 mb12">
          {teacherGame ? (
            <>
              {ar(out.spec.items.length)} سؤال · بتتفتح من لينك المشاركة
            </>
          ) : (
            <>
              {out.type === 'match' ? `${ar(out.pairs?.length || 0)} أزواج للمطابقة` : `${ar(out.questions?.length || 0)} سؤال`}
              {' '}· تشتغل من غير إنترنت
            </>
          )}
        </div>
        {openHref ? (
          <a className="btn" href={openHref} target="_blank" rel="noreferrer">افتح اللعبة</a>
        ) : (
          <div className="help" style={{ marginTop: 6, color: '#8A4B00' }}>
            اللعبة دي من أسئلتك، وبتتفتح بلينك مشاركة. اعمل لينك من «مشاركة الطلاب» تحت وافتحها منه.
          </div>
        )}
        <div className="help mt8">افتحها في تاب لوحده واعرضها على البروجيكتور.</div>
      </div>

      {teacherGame ? (
        <Section title="الأسئلة">
          {(out.spec.items || []).map((it, i) => (
            <div key={it.id || i} style={{ padding: '7px 0', borderBottom: '1px solid #F7E7EE' }}>
              <b>{ar(i + 1)}.</b> {it.prompt}
              {!!it.options?.length && (
                <div className="muted fs11" style={{ marginTop: 3 }}>
                  {it.options.map((o, j) => (
                    <span key={o.id || j} style={{ marginInlineEnd: 10 }}>
                      {o.correct ? '✓ ' : ''}{o.label}
                    </span>
                  ))}
                </div>
              )}
              {!!it.pairs?.length && (
                <div className="muted fs11" style={{ marginTop: 3 }}>
                  {it.pairs.map((pr, j) => (
                    <span key={j} style={{ marginInlineEnd: 10 }}>{pr.left} ← {pr.right}</span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </Section>
      ) : out.type === 'match' ? (
        <Section title="الأزواج">
          {(out.pairs || []).map((p, i) => (
            <div key={i} style={{ padding: '6px 0', borderBottom: '1px solid #F7E7EE' }}>
              <b>{p.left}</b> ← {p.right}
            </div>
          ))}
        </Section>
      ) : (
        <Section title="الأسئلة">
          {(out.questions || []).map((q, i) => (
            <div key={i} style={{ padding: '6px 0', borderBottom: '1px solid #F7E7EE' }}>
              {ar(i + 1)}. {q.q}
            </div>
          ))}
        </Section>
      )}
    </>
  );
}

function WorksheetView({ out, showAnswers, setShowAnswers }) {
  return (
    <>
      {out.instructions && <Section title="التعليمات">{out.instructions}</Section>}
      <div className="card">
        <div className="between mb8">
          <div className="sec-title" style={{ margin: 0 }}>التمارين</div>
          <button className="chip" onClick={() => setShowAnswers(!showAnswers)}>
            {showAnswers ? 'اخفي الإجابات' : 'اعرض الإجابات'}
          </button>
        </div>
        {(out.exercises || []).map((ex, i) => (
          <div key={i} style={{ padding: '8px 0', borderBottom: '1px solid #F7E7EE' }}>
            <div style={{ fontSize: 12.5, lineHeight: 1.9 }}>{ex.text}</div>
            {Array.from({ length: Number(ex.space) || 0 }).map((_, j) => (
              <div key={j} style={{ borderBottom: '1px dashed #E5CDD7', height: 22 }} />
            ))}
            {showAnswers && <div className="fs11" style={{ color: '#067647' }}>الإجابة: {out.answer_key?.[i]}</div>}
          </div>
        ))}
      </div>
    </>
  );
}

function SimplifyView({ out }) {
  return (
    <>
      <Section title="ببساطة">{out.simple}</Section>
      <Section title="تشبيه من حياتهم">{out.analogy}</Section>
      <Section title="مثال محلول">{out.example}</Section>
      {out.check && (
        <Section title="تأكد سريع">
          <b>{out.check.question}</b>
          <div className="muted" style={{ marginTop: 6 }}>الإجابة: {out.check.answer}</div>
        </Section>
      )}
    </>
  );
}
