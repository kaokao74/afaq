'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ar } from '@/lib/format';
import {
  TERMS, MODELS, MIN_WEEKS, MAX_WEEKS, parseLessons, clampWeeks, distribute,
  stageMinutes, planSummaryLine, planToCsv, modelById,
  parseChapters, treeSummary, lessonKeyOf,
} from '@/lib/plan';

const KEY = 'afaq.plan.v1';

function load() {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function save(v) {
  try { window.localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* مساحة ممتلئة */ }
}

// خطة الترم + هيكل الحصة: كله حساب على الجهاز، من غير أي توليد
export default function PlanClient() {
  const [term, setTerm] = useState(TERMS[0].id);
  const [weeks, setWeeks] = useState(TERMS[0].weeks);
  const [lessonsText, setLessonsText] = useState('');
  const [rows, setRows] = useState([]);
  const [model, setModel] = useState('fivee');
  const [minutes, setMinutes] = useState(45);
  const [approved, setApproved] = useState({});
  const [copied, setCopied] = useState('');

  useEffect(() => {
    const saved = load();
    if (saved) {
      if (saved.lessonsText) setLessonsText(saved.lessonsText);
      if (saved.weeks) setWeeks(clampWeeks(saved.weeks));
      if (saved.term) setTerm(saved.term);
      if (saved.model) setModel(saved.model);
      if (saved.minutes) setMinutes(saved.minutes);
      if (saved.approved && typeof saved.approved === 'object') setApproved(saved.approved);
    }
  }, []);

  useEffect(() => {
    save({ lessonsText, weeks, term, model, minutes, approved });
  }, [lessonsText, weeks, term, model, minutes, approved]);

  const lessons = useMemo(() => parseLessons(lessonsText), [lessonsText]);
  const stages = useMemo(() => stageMinutes(model, minutes), [model, minutes]);
  const chapters = useMemo(() => parseChapters(lessonsText), [lessonsText]);
  const tree = useMemo(() => treeSummary(chapters, approved), [chapters, approved]);

  function build() {
    setRows(distribute(lessons, weeks));
  }

  async function copy(kind, text) {
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(text);
      else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(kind);
      setTimeout(() => setCopied(''), 1800);
    } catch { setCopied(''); }
  }

  const tableText = rows.map((r) => `الأسبوع ${ar(r.week)}: ${r.lessons.join(' / ') || '—'}`).join('\n');

  return (
    <>
      <div className="head no-print">
        <Link href="/home" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">خطة المنهج</span>
        <Link href="/docs" className="chip">مستندات</Link>
      </div>

      <div className="body">
        <p className="help no-print" style={{ marginTop: 0 }}>
          وزّع دروس الترم على الأسابيع، وشوف دقايق كل مرحلة في الحصة. كله حساب على الجهاز: مش بياخد أي توليد، وشغال من غير إنترنت.
        </p>

        <section className="card" style={{ padding: 14 }}>
          <h2 className="h" style={{ fontSize: 15 }}>خطة الترم</h2>

          <div className="chips" style={{ marginTop: 8 }}>
            {TERMS.map((t) => (
              <button key={t.id} type="button" className={'chip' + (term === t.id ? ' on' : '')}
                onClick={() => { setTerm(t.id); setWeeks(t.weeks); }}>
                {t.label}
              </button>
            ))}
          </div>

          <div className="cls-row">
            <div className="field" style={{ flex: '0 0 150px', margin: 0 }}>
              <label className="label" htmlFor="plan-weeks">عدد الأسابيع</label>
              <input id="plan-weeks" className="input" type="number" min={MIN_WEEKS} max={MAX_WEEKS}
                value={weeks} onChange={(e) => setWeeks(clampWeeks(e.target.value))} />
            </div>
            <span className="help" style={{ margin: 0 }}>من {ar(MIN_WEEKS)} لـ {ar(MAX_WEEKS)} أسبوع</span>
          </div>

          <div className="field">
            <label className="label" htmlFor="plan-lessons">دروس الترم (درس في كل سطر)</label>
            <textarea id="plan-lessons" className="input cls-names" rows={6} value={lessonsText}
              onChange={(e) => setLessonsText(e.target.value)}
              placeholder={'الفصل الأول: الكسور المتكافئة، جمع الكسور\nطرح الكسور\nالفصل الثاني: الهندسة، المحيط'} spellCheck={false} />
          </div>

          <div className="cls-row" style={{ marginTop: 0 }}>
            <button type="button" className="btn" onClick={build} disabled={!lessons.length}>وزّع على الأسابيع</button>
            {rows.length > 0 && <span className="help" style={{ margin: 0 }}>{planSummaryLine(rows)}</span>}
          </div>

          {rows.length > 0 && (
            <>
              <div className="cls-row no-print">
                <button type="button" className="btn sm ghost" onClick={() => copy('csv', planToCsv(rows))}>
                  {copied === 'csv' ? 'اتنسخ ✓' : 'انسخ CSV'}
                </button>
                <button type="button" className="btn sm ghost" onClick={() => copy('text', tableText)}>
                  {copied === 'text' ? 'اتنسخ ✓' : 'انسخ الجدول'}
                </button>
                <button type="button" className="btn sm ghost" onClick={() => window.print()}>اطبع الخطة</button>
              </div>

              <table className="plan-table">
                <thead><tr><th>الأسبوع</th><th>الدروس</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.week} className={r.lessons.length ? '' : 'empty'}>
                      <td>{ar(r.week)}</td>
                      <td>{r.lessons.length ? r.lessons.join(' · ') : 'مراجعة أو إجازة'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </section>

        {chapters.length > 0 && (
          <section className="card no-print" style={{ padding: 14, marginTop: 14 }}>
            <div className="row-between mb8">
              <h2 className="h" style={{ fontSize: 15, margin: 0 }}>شجرة الخطة</h2>
              <span className="fs11 muted">{ar(tree.approved)} من {ar(tree.total)} درس معتمد</span>
            </div>
            {chapters.map((c) => {
              const okCount = c.lessons.filter((l) => approved[lessonKeyOf(c.title, l)]).length;
              return (
                <div key={c.title} style={{ marginBottom: 10 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--pink-600)', margin: '6px 0' }}>
                    {c.title} · {ar(okCount)} من {ar(c.lessons.length)}
                  </div>
                  {c.lessons.map((l) => {
                    const k = lessonKeyOf(c.title, l);
                    const on = Boolean(approved[k]);
                    return (
                      <div key={k} className="row-between" style={{ padding: '6px 0', borderBottom: '1px solid #F7E7EE' }}>
                        <span style={{ fontSize: 13 }}>{l}</span>
                        <button type="button" className={'chip' + (on ? ' on' : '')}
                          onClick={() => setApproved((a) => {
                            const next = { ...a };
                            if (next[k]) delete next[k]; else next[k] = true;
                            return next;
                          })}>
                          {on ? 'معتمد' : 'اعتمد'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              );
            })}
            <p className="help" style={{ marginBottom: 0 }}>
              الاعتماد بيتحفظ على الجهاز مع الخطة. اكتب سطر «الفصل الأول: درس، درس» عشان الدروس تتجمّع تحت الفصل.
            </p>
          </section>
        )}

        <section className="card no-print" style={{ padding: 14, marginTop: 14 }}>
          <h2 className="h" style={{ fontSize: 15 }}>هيكل الحصة</h2>

          <div className="chips" style={{ marginTop: 8 }}>
            {MODELS.map((m) => (
              <button key={m.id} type="button" className={'chip' + (model === m.id ? ' on' : '')}
                onClick={() => setModel(m.id)}>
                {m.label}
              </button>
            ))}
          </div>
          <p className="help" style={{ marginTop: 4 }}>{modelById(model).hint}</p>

          <div className="chips">
            {[40, 45, 60].map((m) => (
              <button key={m} type="button" className={'chip' + (minutes === m ? ' on' : '')} onClick={() => setMinutes(m)}>
                {ar(m)} دقيقة
              </button>
            ))}
          </div>

          <table className="plan-table">
            <thead><tr><th>المرحلة</th><th>الدقايق</th><th>تعمل إيه</th></tr></thead>
            <tbody>
              {stages.map((s) => (
                <tr key={s.name}>
                  <td>{s.name}</td>
                  <td>{ar(s.minutes)}</td>
                  <td>{s.what}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="help" style={{ marginBottom: 0 }}>
            مجموع الدقايق {ar(stages.reduce((a, s) => a + s.minutes, 0))} دقيقة، بالظبط زي مدة الحصة اللي اختارتها.
          </p>
        </section>
      </div>
    </>
  );
}
