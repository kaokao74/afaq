'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ar, KIND_LABEL } from '@/lib/format';
import { normalizeQuestions } from '@/lib/questions';
import { isShortfallWarning } from '@/lib/exam-quality';
import { normalizeLesson } from '@/lib/lesson-depth';
import { normalizeExamDepth, examSummary, examReadiness, SKILL_AR } from '@/lib/exam-depth';
import { normalizeGame } from '@/lib/game-depth';
import { normalizeWorksheet, worksheetReadiness, LEVEL_AR } from '@/lib/worksheet-depth';
import Icon from '@/components/Icons';
import { bidi, bidiDeep } from '@/lib/bidi';
import { lessonPlanDepth } from '@/lib/lesson-depth';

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
      {gen.kind === 'bank' && <BankView out={out} showAnswers={showAnswers} setShowAnswers={setShowAnswers} />}
      {gen.kind === 'levels' && <LevelsView out={out} />}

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


// بنك أسئلة الدرس: السؤال وخياراته، والإجابة ورا زرار
function BankView({ out, showAnswers, setShowAnswers }) {
  const qs = Array.isArray(out.questions) ? out.questions : [];
  return (
    <div className="card">
      <div className="between mb8">
        <div className="sec-title" style={{ margin: 0 }}>{out.title || 'بنك أسئلة'}</div>
        <button className="chip" type="button" onClick={() => setShowAnswers && setShowAnswers(!showAnswers)}>
          {showAnswers ? 'اخفي الإجابات' : 'اعرض الإجابات'}
        </button>
      </div>
      {!qs.length && <p className="help" style={{ margin: 0 }}>البنك ده محفوظ من غير أسئلة.</p>}
      <ol style={{ margin: 0, paddingInlineStart: 20, lineHeight: 2 }}>
        {qs.map((q, i) => (
          <li key={q.id || i} style={{ marginBottom: 8 }}>
            <div>{q.prompt || q.text}</div>
            {Array.isArray(q.options) && q.options.length > 0 && (
              <div className="help" style={{ marginTop: 2 }}>
                {q.options.map((o, j) => `${ar(j + 1)}) ${o}`).join('   ')}
              </div>
            )}
            {showAnswers && (
              <div className="help" style={{ marginTop: 2, color: 'var(--ok)', fontWeight: 700 }}>
                الإجابة: {q.answer}
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

// تدرّج النص: نفس النص بتلات مستويات، وكل مستوى ليه زرار نسخ
function LevelsView({ out }) {
  const levels = Array.isArray(out.levels) ? out.levels : [];
  const [copied, setCopied] = useState('');
  async function copy(id, text) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      setTimeout(() => setCopied(''), 1500);
    } catch { setCopied(''); }
  }
  return (
    <div className="card">
      <div className="sec-title" style={{ marginTop: 0 }}>{out.title || 'تدرّج النص'}</div>
      {!levels.length && <p className="help">المخرج ده محفوظ من غير نسخ.</p>}
      {levels.map((lv) => (
        <div key={lv.id || lv.label} style={{ marginTop: 12 }}>
          <div className="between" style={{ gap: 8 }}>
            <b>{lv.label}</b>
            <button type="button" className="chip" onClick={() => copy(lv.id || lv.label, lv.text || '')}>
              {copied === (lv.id || lv.label) ? 'اتنسخ ✓' : 'انسخ'}
            </button>
          </div>
          <p style={{ margin: '6px 0 0', lineHeight: 2, whiteSpace: 'pre-wrap' }}>{lv.text}</p>
        </div>
      ))}
    </div>
  );
}

// المخرج محفوظ أو ناقص؟ بنوري زرار واضح: توليد جديد كامل (بياخد حصة زي أي توليد)
// نقص حقيقي بس: الشرط في lib/exam-quality عشان يتست ويتستخدم في مكان واحد
const hasShortfall = isShortfallWarning;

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
  const depth = normalizeLesson(out);
  const plan = lessonPlanDepth(out, { duration: Number(out.duration) || 0 });
  return (
    <>
      <Section title="أهداف الدرس">
        <ul style={{ paddingInlineStart: 18 }}>
          {plan.objectives.map((o, i) => (
            <li key={i} style={{ marginBottom: 4 }}>
              {o.text}
              <span className="chip sm" style={{ marginInlineStart: 6 }}>{o.skill}</span>
              <span className="chip sm" style={{ marginInlineStart: 6, opacity: out.objectiveSources?.[i] === 'curriculum' ? 1 : 0.7 }}>
                {out.objectiveSources?.[i] === 'curriculum' ? 'من المنهج' : out.objectiveSources?.[i] === 'paper' ? 'من ورقك' : 'استرشادي'}
              </span>
            </li>
          ))}
        </ul>
        <p className="help" style={{ marginTop: 6 }}>
          {out.sourceExplain || '«من المنهج» يعني الجملة موجودة في نص الكتاب المرفوع، و«من ورقك» يعني جاية من ورق أنت صورته، و«استرشادي» يعني الموديل كتبها — راجعها قبل ما تطبعها.'}
        </p>
      </Section>

      {!!plan.timePlan.items.some((x) => x.minutes) && (
        <Section title={`توزيع وقت الحصة (${ar(plan.timePlan.total)} دقيقة)`}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {plan.timePlan.items.map((p) => (
              <span key={p.key} className={`tag ${p.minutes ? '' : 'muted'}`} style={{ opacity: p.minutes ? 1 : 0.45 }}>
                {p.label}: {ar(p.minutes)} د
              </span>
            ))}
          </div>
        </Section>
      )}

      {depth.concept && (
        <Section title="شرح المفهوم">
          <div style={{ lineHeight: 2 }}>{depth.concept.idea}</div>
          {depth.concept.example && (
            <div style={{ marginTop: 8, padding: '8px 10px', background: '#FFF6FA', borderRadius: 10 }}>
              <b>مثال من الواقع: </b>{depth.concept.example}
            </div>
          )}
        </Section>
      )}

      {!!depth.sections.length && (
        <Section title={`خطة الحصة بالتفصيل${depth.totalMinutes ? ` (${ar(depth.totalMinutes)} دقيقة)` : ''}`}>
          {depth.sections.map((s, i) => (
            <div key={i} className="card" style={{ padding: 12, marginBottom: 10, background: '#FFFDFE', border: '1px solid #F7E7EE' }}>
              <div className="between" style={{ gap: 8, marginBottom: 6 }}>
                <div style={{ fontWeight: 700 }}>{ar(i + 1)}. {s.title}</div>
                {!!s.minutes && <span className="chip sm">{ar(s.minutes)} دقيقة</span>}
              </div>
              {s.teacherScript && (
                <div style={{ lineHeight: 2, marginBottom: 6 }}>
                  <span className="muted" style={{ fontSize: 11 }}>كلام المعلم: </span>{s.teacherScript}
                </div>
              )}
              {s.studentAction && (
                <div style={{ lineHeight: 2, marginBottom: 4 }}>
                  <span className="muted" style={{ fontSize: 11 }}>الطلاب بيعملوا إيه: </span>{s.studentAction}
                </div>
              )}
              {s.successCriteria && (
                <div style={{ lineHeight: 2, marginBottom: 4 }}>
                  <span className="muted" style={{ fontSize: 11 }}>معيار النجاح: </span>{s.successCriteria}
                </div>
              )}
              {!!s.materials.length && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                  {s.materials.map((m, j) => <span key={j} className="tag">{m}</span>)}
                </div>
              )}
            </div>
          ))}
        </Section>
      )}

      {!depth.sections.length && (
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
      )}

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

      {!!depth.misconceptions.length && (
        <Section title="أخطاء شائعة وتصحيحها">
          {depth.misconceptions.map((m, i) => (
            <div key={i} style={{ padding: '8px 0', borderBottom: i < depth.misconceptions.length - 1 ? '1px solid #F7E7EE' : 'none' }}>
              <div><b style={{ color: '#B93263' }}>الفهم الغلط: </b>{m.wrong}</div>
              {m.why && <div><span className="muted" style={{ fontSize: 11 }}>ليه بيحصل: </span>{m.why}</div>}
              <div><b style={{ color: '#1E7A5A' }}>التصحيح: </b>{m.correct}</div>
            </div>
          ))}
        </Section>
      )}

      {(depth.weak.length || depth.advanced.length) ? (
        <Section title="التمييز بين الطلبة">
          <div style={{ display: 'grid', gap: 10 }}>
            {!!depth.weak.length && (
              <div>
                <b>الطلبة اللي محتاجين دعم</b>
                <ul style={{ paddingInlineStart: 18, margin: '4px 0 0' }}>{depth.weak.map((x, i) => <li key={i}>{x}</li>)}</ul>
              </div>
            )}
            {!!depth.advanced.length && (
              <div>
                <b>الطلبة المتميزين</b>
                <ul style={{ paddingInlineStart: 18, margin: '4px 0 0' }}>{depth.advanced.map((x, i) => <li key={i}>{x}</li>)}</ul>
              </div>
            )}
          </div>
        </Section>
      ) : null}

      {out.homework && <Section title="الواجب">{out.homework}</Section>}
      {out.notes && <Section title="ملاحظات">{out.notes}</Section>}
    </>
  );
}

const PTS = (t) => (t === 'essay' ? 3 : 1);

function ExamView({ out, gen, showAnswers, setShowAnswers }) {
  // الجدول ورسالة النقص بيقروا من نفس المصفوفة اللي بتترسم منها الأسئلة
  const qs = normalizeQuestions(out.questions || []);
  // مصدر واحد: الجدول والكارت وتحليل الامتحان كلهم من نفس الحساب
  const sum = examSummary(qs, gen?.inputs || {});
  const rows = sum.rows;
  const of = (have, need) => (need ? `${ar(have)} من ${ar(need)}` : ar(have));
  const depth = normalizeExamDepth({ ...out, questions: qs });
  const readiness = examReadiness({ ...out, questions: qs }, { want: gen?.inputs || {} });
  return (
    <>
      {!readiness.ready && (
        <div className="card" style={{ padding: 12, marginBottom: 10, background: '#FFF7E6', border: '1px solid #F2D9A0' }}>
          <div className="sec-title" style={{ margin: '0 0 6px' }}>قبل ما تطبع: {ar(readiness.gaps.length)} حاجة محتاجة مراجعة</div>
          <ul style={{ paddingInlineStart: 18, margin: 0, lineHeight: 1.9 }}>
            {readiness.gaps.slice(0, 6).map((g, i) => <li key={i}>{g}</li>)}
          </ul>
          <div className="help" style={{ marginTop: 6 }}>الإجمالي {ar(readiness.totalMarks)} درجة على {ar(readiness.questions)} سؤال.</div>
        </div>
      )}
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
                <td style={{ padding: 6, fontWeight: 700 }}>{of(sum.byType[t].count, sum.wantByType[t].count)}</td>
                <td style={{ padding: 6, fontWeight: 700 }}>{of(sum.byType[t].marks, sum.wantByType[t].marks)}</td>
              </tr>
            ))}
            <tr style={{ borderTop: '1px solid #F7E7EE', fontWeight: 700 }}>
              <td style={{ padding: 6 }}>الإجمالي</td>
              <td style={{ padding: 6 }}>{of(sum.have.count, sum.wanted.count)}</td>
              <td style={{ padding: 6 }}>{of(sum.have.marks, sum.wanted.marks)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="card" style={{ marginTop: 10 }}>
        <div className="sec-title" style={{ marginBottom: 6 }}>تحليل الامتحان</div>
        <div className="fs12" style={{ lineHeight: 2 }}>
          <div>
            عدد الأسئلة: <b>{of(sum.have.count, sum.wanted.count)}</b> — الدرجة الكلية: <b>{of(sum.have.marks, sum.wanted.marks)}</b>
            {depth.blueprint.duration ? <> — المدة: <b>{depth.blueprint.duration}</b></> : null}
          </div>
          {sum.have.count !== sum.wanted.count || sum.have.marks !== sum.wanted.marks ? (
            <div style={{ color: '#B93263' }}>
              الامتحان ناقص {ar(Math.max(0, sum.wanted.count - sum.have.count))} سؤال عن المطلوب، والفرق محسوب في الجدول اللي فوق بنفس الأرقام.
            </div>
          ) : null}
          <div>
            الصعوبة: سهل {ar(depth.blueprint.byDifficulty.easy)} · متوسط {ar(depth.blueprint.byDifficulty.medium)} · صعب {ar(depth.blueprint.byDifficulty.hard)}
          </div>
          {Object.keys(depth.blueprint.bySkill).length ? (
            <div>
              المهارات: {Object.keys(depth.blueprint.bySkill).map((s) => `${SKILL_AR[s] || s} ${ar(depth.blueprint.bySkill[s])}`).join(' · ')}
            </div>
          ) : null}
          {depth.blueprint.pages.length ? (
            <div>صفحات الكتاب: {depth.blueprint.pages.map(ar).join(' · ')}</div>
          ) : null}
        </div>
      </div>

      {showAnswers && (
        <div className="card" style={{ marginTop: 10 }}>
          <div className="sec-title" style={{ marginBottom: 6 }}>مفتاح الإجابة الكامل</div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
            <thead>
              <tr style={{ color: '#8A6B77' }}>
                <th style={{ textAlign: 'right', padding: 6 }}>م</th>
                <th style={{ textAlign: 'right', padding: 6 }}>الإجابة</th>
                <th style={{ textAlign: 'right', padding: 6 }}>الدرجة</th>
                <th style={{ textAlign: 'right', padding: 6 }}>صفحة</th>
              </tr>
            </thead>
            <tbody>
              {depth.answerKey.map((a) => (
                <tr key={a.n} style={{ borderTop: '1px solid #F7E7EE' }}>
                  <td style={{ padding: 6 }}>{ar(a.n)}</td>
                  <td style={{ padding: 6 }}>{a.answer || '—'}</td>
                  <td style={{ padding: 6 }}>{ar(a.marks)}</td>
                  <td style={{ padding: 6 }}>{a.page ? ar(a.page) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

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
  const g = normalizeGame(out || {});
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

      {!teacherGame && g.howToPlay.length > 0 && (
        <Section title="إزاي تلعبها">
          <ol style={{ margin: 0, paddingInlineStart: 18, lineHeight: 2, fontSize: 13 }}>
            {g.howToPlay.map((step, i) => <li key={i}>{step}</li>)}
          </ol>
          <div className="fs11 muted mt8" style={{ lineHeight: 1.9 }}>
            فرق: {ar(g.teams)} · الوقت: {ar(g.minutes)} دقيقة · النقط الكلية: {ar(g.totalPoints)}
            {g.materials.length ? ` · الأدوات: ${g.materials.join('، ')}` : ''}
          </div>
        </Section>
      )}

      {!teacherGame && !g.isMatch && g.questions.length > 0 && (
        <Section title="مفتاح الإجابة">
          {g.questions.map((q) => (
            <div key={q.n} style={{ padding: '7px 0', borderBottom: '1px solid #F7E7EE' }}>
              <div style={{ fontSize: 13, lineHeight: 1.9 }}><b>{ar(q.n)}.</b> {q.q}</div>
              <div className="fs12" style={{ marginTop: 3 }}>
                الإجابة: <b>{q.options[q.answer] || '—'}</b> · {ar(q.points)} نقطة
                {q.page ? ` · صفحة ${ar(q.page)}` : ''}
              </div>
              {q.why && <div className="fs11 muted" style={{ marginTop: 2 }}>ليه: {q.why}</div>}
            </div>
          ))}
        </Section>
      )}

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
  const w = normalizeWorksheet(out);
  const ready = worksheetReadiness(out);
  return (
    <>
      {!ready.ready && (
        <div className="card" style={{ padding: 12, marginBottom: 10, background: '#FFF7E6', border: '1px solid #F2D9A0' }}>
          <div className="sec-title" style={{ margin: '0 0 6px' }}>قبل ما تطبع: {ar(ready.gaps.length)} حاجة محتاجة مراجعة</div>
          <ul style={{ paddingInlineStart: 18, margin: 0, lineHeight: 1.9 }}>
            {ready.gaps.map((g, i) => <li key={i}>{g}</li>)}
          </ul>
        </div>
      )}
      {ready.teacherNote ? <p className="help" style={{ marginBottom: 8 }}>{ready.teacherNote}</p> : null}
      {w.instructions ? <Section title="التعليمات">{w.instructions}</Section> : null}

      {w.total > 0 && (
        <Section title="ملخص الورقة">
          <div className="fs12" style={{ lineHeight: 2 }}>
            <div>
              عدد التمارين: <b>{ar(w.total)}</b>
              <> — المدة: <b>{w.duration.text}</b></>
              {w.withPages ? <> — فيهم <b>{ar(w.withPages)}</b> مربوطين بصفحة من الكتاب</> : null}
            </div>
            <div>
              التدرّج: سهل {ar(w.byLevel.easy)} · متوسط {ar(w.byLevel.medium)} · متحدٍ {ar(w.byLevel.hard)}
            </div>
            {!w.completeAnswers ? <div style={{ color: '#B93263' }}>فيه تمرين من غير إجابة نموذجية — راجعه قبل الطباعة.</div> : null}
          </div>
        </Section>
      )}

      <div className="card">
        <div className="between mb8">
          <div className="sec-title" style={{ margin: 0 }}>التمارين</div>
          <button className="chip" onClick={() => setShowAnswers(!showAnswers)}>
            {showAnswers ? 'اخفي الإجابات' : 'اعرض الإجابات'}
          </button>
        </div>
        {w.exercises.map((ex, i) => (
          <div key={i} style={{ padding: '8px 0', borderBottom: '1px solid #F7E7EE' }}>
            <div className="between" style={{ gap: 8, marginBottom: 4 }}>
              <div style={{ fontSize: 12.5, lineHeight: 1.9 }}>{ex.text}</div>
              <span className="chip sm">{LEVEL_AR[ex.level] || ex.level}</span>
            </div>
            {Array.from({ length: ex.space }).map((_, j) => (
              <div key={j} style={{ borderBottom: '1px dashed #E5CDD7', height: 22 }} />
            ))}
            {ex.hint && <div className="fs11 muted" style={{ marginTop: 4 }}>تلميح: {ex.hint}</div>}
            {showAnswers && <div className="fs11" style={{ color: '#067647', marginTop: 2 }}>الإجابة: {ex.answer || '—'}</div>}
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
