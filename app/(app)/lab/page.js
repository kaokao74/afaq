'use client';
import { useState } from 'react';
import { usePrefs } from '@/lib/usePrefs';
import PageHead from '@/components/PageHead';
import { toolFor, GEOGEBRA_APPS, geogebraUrl } from '@/lib/subject-tools';

const SUBJECTS = ['علوم', 'رياضيات', 'دراسات اجتماعية'];

export default function LabPage() {
  const [prefs, save] = usePrefs();
  const [subject, setSubject] = useState(SUBJECTS.includes(prefs.subject) ? prefs.subject : 'علوم');
  const [lesson, setLesson] = useState('');
  const [gapp, setGapp] = useState('graphing');

  const base = toolFor({ subject, lesson });
  const tool = base && base.id === 'geogebra'
    ? { ...base, embedUrl: geogebraUrl(gapp), linkUrl: geogebraUrl(gapp) }
    : base;

  return (
    <>
      <PageHead title="أدوات المواد" sub="محاكي علوم، لوحة رياضيات، وخريطة — جوه الدرس" />

      <div className="card" style={{ padding: 16, marginBottom: 14 }}>
        <div className="field">
          <label className="label">المادة</label>
          <div className="chips">
            {SUBJECTS.map((s) => (
              <button key={s} type="button" className={`chip ${subject === s ? 'on' : ''}`}
                onClick={() => { setSubject(s); save({ subject: s }); }}>{s}</button>
            ))}
          </div>
        </div>
        <div className="field">
          <label className="label">اسم الدرس</label>
          <input className="input" value={lesson} onChange={(e) => setLesson(e.target.value)} placeholder="مثال: انكسار الضوء" />
          <span className="help">الأداة بتتختار من اسم الدرس: مثلاً «الضوء» بيفتح محاكي انكسار الضوء.</span>
        </div>
        {subject === 'رياضيات' && (
          <div className="field">
            <label className="label">نوع اللوحة</label>
            <div className="chips">
              {GEOGEBRA_APPS.map((a) => (
                <button key={a.id} type="button" className={`chip ${gapp === a.id ? 'on' : ''}`} onClick={() => setGapp(a.id)}>{a.title}</button>
              ))}
            </div>
          </div>
        )}
      </div>

      {tool && (
        <div className="card" style={{ padding: 16 }}>
          <b style={{ display: 'block', marginBottom: 4 }}>{tool.label}</b>
          <p className="help" style={{ marginBottom: 10 }}>{tool.note}</p>

          {tool.canEmbed && tool.embedUrl ? (
            <iframe
              src={tool.embedUrl}
              title={tool.label}
              style={{ width: '100%', height: 460, border: '1px solid var(--line)', borderRadius: 12, background: '#fff' }}
              loading="lazy"
              allowFullScreen
            />
          ) : (
            <a className="btn" href={tool.linkUrl} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>افتح الأداة في تاب جديد</a>
          )}

          <div className="chips" style={{ marginTop: 10 }}>
            <a className="chip" href={tool.linkUrl} target="_blank" rel="noopener noreferrer">افتح في تاب جديد</a>
          </div>
          <p className="help" style={{ marginTop: 10 }}>المصدر: {tool.attribution}</p>
        </div>
      )}
    </>
  );
}
