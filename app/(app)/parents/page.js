'use client';
import { useMemo, useState } from 'react';
import PageHead from '@/components/PageHead';
import { usePrefs } from '@/lib/usePrefs';
import { parentNotes, HOMEWORK, ATTEND } from '@/lib/parent-notes';

export default function ParentsPage() {
  const [prefs] = usePrefs();
  const [student, setStudent] = useState('');
  const [lesson, setLesson] = useState('');
  const [homework, setHomework] = useState('');
  const [score, setScore] = useState('');
  const [outOf, setOutOf] = useState('');
  const [attendance, setAttendance] = useState('');
  const [behavior, setBehavior] = useState('');
  const [copied, setCopied] = useState('');

  const result = useMemo(
    () => parentNotes({ student, lesson, subject: prefs.subject, homework, score, outOf, attendance, behavior }),
    [student, lesson, prefs.subject, homework, score, outOf, attendance, behavior],
  );

  async function copy(note) {
    try {
      await navigator.clipboard.writeText(note.text);
      setCopied(note.kind);
      setTimeout(() => setCopied(''), 2000);
    } catch {
      setCopied('fail');
    }
  }

  return (
    <>
      <PageHead title="رسالة لولي الأمر" sub="تلات رسائل جاهزة بالعامية — تنسخها وتبعتها بنفسك" />
      <div className="card" style={{ padding: 16, marginBottom: 12 }}>
        <div className="field">
          <label className="label">اسم الطالب</label>
          <input className="input" value={student} onChange={(e) => setStudent(e.target.value)} placeholder="مثال: يوسف أحمد" />
        </div>
        <div className="field">
          <label className="label">الدرس (اختياري)</label>
          <input className="input" value={lesson} onChange={(e) => setLesson(e.target.value)} placeholder="مثال: مناخ مصر" />
        </div>
        <div className="field">
          <label className="label">الواجب</label>
          <div className="chips">
            {Object.entries(HOMEWORK).map(([k, label]) => (
              <button key={k} type="button" className="chip" onClick={() => setHomework(homework === k ? '' : k)}
                style={{ fontWeight: homework === k ? 700 : 400, opacity: homework === k ? 1 : 0.7 }}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label className="label">درجة</label>
          <div className="chips">
            <input className="input" style={{ maxWidth: 110 }} value={score} onChange={(e) => setScore(e.target.value)} placeholder="الدرجة" inputMode="numeric" />
            <span className="help" style={{ alignSelf: 'center' }}>من</span>
            <input className="input" style={{ maxWidth: 110 }} value={outOf} onChange={(e) => setOutOf(e.target.value)} placeholder="النهاية" inputMode="numeric" />
          </div>
        </div>
        <div className="field">
          <label className="label">الحضور</label>
          <div className="chips">
            {Object.entries(ATTEND).map(([k, label]) => (
              <button key={k} type="button" className="chip" onClick={() => setAttendance(attendance === k ? '' : k)}
                style={{ fontWeight: attendance === k ? 700 : 400, opacity: attendance === k ? 1 : 0.7 }}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <label className="label">ملاحظة سلوك (اختياري)</label>
          <input className="input" value={behavior} onChange={(e) => setBehavior(e.target.value)} placeholder="مثال: شارك في النقاش النهاردة" />
        </div>
        <span className="help">الرسائل بتتعرض لك بس — مفيش أي إرسال من أفق. انسخ وابعت من الواتس أو المدرسة.</span>
      </div>

      {!result.ok ? (
        <div className="card" style={{ padding: 16 }}>
          <b>محتاج تفصيلة</b>
          <p className="help" style={{ marginTop: 6 }}>{result.reason}</p>
        </div>
      ) : (
        <>
          <p className="help" style={{ marginBottom: 10 }}>التفصيلة اللي دخلت في الرسائل: {result.detail}</p>
          {result.notes.map((n) => (
            <div className="card" key={n.kind} style={{ padding: 16, marginBottom: 12 }}>
              <div className="between" style={{ alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <b>{n.label}</b>
                <button className="chip" type="button" onClick={() => copy(n)}>
                  {copied === n.kind ? 'اتنسخت' : copied === 'fail' ? 'انسخ يدوي' : 'انسخ'}
                </button>
              </div>
              <p style={{ marginTop: 8, lineHeight: 1.9 }}>{n.text}</p>
            </div>
          ))}
        </>
      )}
    </>
  );
}
