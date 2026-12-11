'use client';
import { useState } from 'react';
import { ar, KIND_LABEL, KIND_ICON } from '@/lib/format';

const DIFF_LABEL = { easy: 'سهل', medium: 'متوسط', hard: 'صعب' };
const TYPE_LABEL = { mcq: 'اختيار من متعدد', tf: 'صح وخطأ', essay: 'مقالي' };

export default function GenerationView({ gen }) {
  const [showAnswers, setShowAnswers] = useState(false);
  const out = gen.output || {};

  return (
    <div className="stack">
      <div className="card">
        <div className="row" style={{ gap: 8 }}>
          <span className="tool-ico">{KIND_ICON[gen.kind] || '✨'}</span>
          <div>
            <div className="h" style={{ fontSize: 14 }}>{gen.title}</div>
            <div className="muted" style={{ fontSize: 10.5 }}>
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

      {gen.warning && (
        <div className="err" style={{ lineHeight: 1.9 }}>
          <b>المخرج ده تجريبي.</b> {gen.warning}
        </div>
      )}

      {gen.kind === 'lesson' && <LessonView out={out} />}
      {gen.kind === 'exam' && <ExamView out={out} showAnswers={showAnswers} setShowAnswers={setShowAnswers} />}
      {gen.kind === 'game' && <GameView out={out} id={gen.id} />}
      {gen.kind === 'worksheet' && <WorksheetView out={out} showAnswers={showAnswers} setShowAnswers={setShowAnswers} />}
      {gen.kind === 'simplify' && <SimplifyView out={out} />}

      {gen.model && (
        <div className="help" style={{ textAlign: 'center', paddingBottom: 6 }}>
          اتولد بـ {gen.model === 'demo' ? 'الوضع التجريبي (بدون مفتاح API)' : gen.model}
        </div>
      )}
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div className="card">
      <div className="h" style={{ fontSize: 12.5, color: '#B93263', marginBottom: 8 }}>{title}</div>
      <div style={{ fontSize: 12.5, lineHeight: 2, color: '#4A3540' }}>{children}</div>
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

function ExamView({ out, showAnswers, setShowAnswers }) {
  const qs = out.questions || [];
  const counts = qs.reduce((acc, q) => { acc[q.type] = (acc[q.type] || 0) + 1; return acc; }, {});
  return (
    <>
      <div className="card">
        <div className="between mb8">
          <div className="h" style={{ fontSize: 12.5, color: '#B93263' }}>جدول المواصفات</div>
          <button className="chip" onClick={() => setShowAnswers(!showAnswers)}>
            {showAnswers ? 'اخفي الإجابات' : 'اعرض الإجابات'}
          </button>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11.5 }}>
          <thead>
            <tr style={{ color: '#8A6B77' }}>
              <th style={{ textAlign: 'right', padding: 6 }}>النوع</th>
              <th style={{ textAlign: 'right', padding: 6 }}>العدد</th>
              <th style={{ textAlign: 'right', padding: 6 }}>الدرجة</th>
            </tr>
          </thead>
          <tbody>
            {Object.keys(counts).map((t) => (
              <tr key={t} style={{ borderTop: '1px solid #F7E7EE' }}>
                <td style={{ padding: 6 }}>{TYPE_LABEL[t] || t}</td>
                <td style={{ padding: 6 }}>{ar(counts[t])}</td>
                <td style={{ padding: 6 }}>{ar(counts[t] * (t === 'essay' ? 3 : 1))}</td>
              </tr>
            ))}
            <tr style={{ borderTop: '1px solid #F7E7EE', fontWeight: 700 }}>
              <td style={{ padding: 6 }}>الإجمالي</td>
              <td style={{ padding: 6 }}>{ar(qs.length)}</td>
              <td style={{ padding: 6 }}>{ar(qs.reduce((s, q) => s + (q.type === 'essay' ? 3 : 1), 0))}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {qs.map((q, i) => (
        <div key={i} className="card">
          <div className="between" style={{ alignItems: 'flex-start' }}>
            <div style={{ fontSize: 12.5, lineHeight: 1.9, flex: 1 }}>
              <b>{ar(i + 1)}.</b> {q.text}
            </div>
            <span className="chip" style={{ fontSize: 9.5 }}>{DIFF_LABEL[q.difficulty] || q.difficulty}</span>
          </div>
          {!!q.options?.length && (
            <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 5 }}>
              {q.options.map((o, j) => (
                <div key={j} style={{
                  fontSize: 12, padding: '7px 10px', borderRadius: 10, background: '#FFF6F9',
                  border: showAnswers && o === q.answer ? '1px solid #12B76A' : '1px solid transparent',
                }}>{o}</div>
              ))}
            </div>
          )}
          {showAnswers && (
            <div style={{ marginTop: 10, background: '#ECFDF3', borderRadius: 10, padding: 10, fontSize: 11.5, lineHeight: 1.9 }}>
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

function GameView({ out, id }) {
  return (
    <>
      <div className="card" style={{ textAlign: 'center', padding: 22 }}>
        <div className="h" style={{ fontSize: 14, marginBottom: 6 }}>{out.title}</div>
        <div className="muted fs11 mb12">
          {out.type === 'match' ? `${ar(out.pairs?.length || 0)} أزواج للمطابقة` : `${ar(out.questions?.length || 0)} سؤال`}
          {' '}· تشتغل من غير إنترنت
        </div>
        <a className="btn" href={`/api/game/${id}`} target="_blank" rel="noreferrer">افتح اللعبة</a>
        <div className="help mt8">افتحها في تاب لوحده واعرضها على البروجيكتور.</div>
      </div>

      {out.type === 'match' ? (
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
          <div className="h" style={{ fontSize: 12.5, color: '#B93263' }}>التمارين</div>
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
