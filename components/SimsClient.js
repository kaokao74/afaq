'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ar } from '@/lib/format';
import { SIMS, SIM_SUBJECTS, SIM_GRADES, simGrades, simUrl } from '@/lib/sims/manifest';
import { filterSims } from '@/lib/sims/match';

// مكتبة المحاكيات: بحث وفلترة بالمادة والصف، وكل كارت بيفتح المحاكاة ملء الشاشة.
export default function SimsClient() {
  const [q, setQ] = useState('');
  const [subject, setSubject] = useState('');
  const [grade, setGrade] = useState('');
  const [open, setOpen] = useState(null);

  const grades = useMemo(() => SIM_GRADES.filter((g) => SIMS.some((s) => simGrades(s).includes(g))), []);
  const list = useMemo(() => filterSims({ q, subject, grade }), [q, subject, grade]);

  return (
    <>
      <div className="card mb12" style={{ padding: 14 }}>
        <div className="field" style={{ marginBottom: 10 }}>
          <input
            className="input"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="دوّر على محاكاة: دورة الماء، الكسور، الكهرباء…"
            aria-label="بحث في المحاكيات"
          />
        </div>
        <div className="chips">
          <button type="button" className={'chip' + (subject === '' ? ' on' : '')} onClick={() => setSubject('')}>كل المواد</button>
          {SIM_SUBJECTS.map((s) => (
            <button key={s} type="button" className={'chip' + (subject === s ? ' on' : '')} onClick={() => setSubject(subject === s ? '' : s)}>{s}</button>
          ))}
          <span style={{ width: 10 }} />
          <button type="button" className={'chip' + (grade === '' ? ' on' : '')} onClick={() => setGrade('')}>كل الصفوف</button>
          {grades.map((g) => (
            <button key={g} type="button" className={'chip' + (grade === g ? ' on' : '')} onClick={() => setGrade(grade === g ? '' : g)}>{g}</button>
          ))}
        </div>
        <p className="help" style={{ margin: '10px 0 0' }}>
          {ar(list.length)} من {ar(SIMS.length)} محاكاة · بتشتغل أوفلاين ومن غير أي خصم من حصتك.
        </p>
      </div>

      {!list.length && (
        <div className="card" style={{ padding: 20, textAlign: 'center' }}>
          <p className="help" style={{ margin: 0 }}>مفيش محاكاة بالبحث ده. جرّب كلمة أوسع أو شيل الفلتر.</p>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
        {list.map((sim) => (
          <div key={sim.id} className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="chips" style={{ margin: 0 }}>
              <span className="chip">{sim.subject}</span>
              {simGrades(sim).map((g) => <span key={g} className="chip">{g}</span>)}
            </div>
            <div className="h" style={{ fontSize: 16, margin: 0 }}>{sim.title}</div>
            <p className="help" style={{ margin: 0, lineHeight: 1.9, flex: 1 }}>{sim.about}</p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn sm" onClick={() => setOpen(sim)}>جرّب المحاكاة</button>
              <a className="chip" href={simUrl(sim)} target="_blank" rel="noopener noreferrer">افتح في تاب جديد</a>
            </div>
          </div>
        ))}
      </div>

      {open && (
        <div className="sim-modal" role="dialog" aria-modal="true" aria-label={open.title}>
          <div className="sim-modal-bar">
            <b>{open.title}</b>
            <span className="chips" style={{ margin: 0 }}>
              <a className="chip" href={simUrl(open)} target="_blank" rel="noopener noreferrer">تاب جديد</a>
              <Link className="chip" href={`/sims/${open.id}`}>صفحة كاملة</Link>
              <button type="button" className="chip" onClick={() => setOpen(null)}>اقفل</button>
            </span>
          </div>
          <iframe
            title={open.title}
            src={simUrl(open)}
            className="sim-frame"
            sandbox="allow-scripts allow-same-origin"
          />
        </div>
      )}
    </>
  );
}
