'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePrefs } from '@/lib/usePrefs';
import { ar, GRADES, SUBJECTS } from '@/lib/format';
import { LIBRARY, GROUPS, fillPrompt, filterPrompts } from '@/lib/prompt-library';

// مكتبة أوامر جاهزة: المعلم بيكتب اسم الدرس مرة، والجملة بتتظبط، وبياخدها نسخ
export default function PromptLibrary() {
  const [prefs] = usePrefs();
  const [lesson, setLesson] = useState('');
  const [subject, setSubject] = useState(prefs.subject || SUBJECTS[0]);
  const [grade, setGrade] = useState(prefs.grade || GRADES[0]);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (touched) return;
    if (prefs.subject) setSubject(prefs.subject);
    if (prefs.grade) setGrade(prefs.grade);
  }, [prefs.subject, prefs.grade, touched]);
  const [group, setGroup] = useState('');
  const [q, setQ] = useState('');
  const [copied, setCopied] = useState('');

  const list = useMemo(() => filterPrompts(LIBRARY, { q, group }), [q, group]);
  const values = { lesson, subject, grade };

  async function copy(id, text) {
    setCopied('');
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        if (navigator.clipboard.readText) {
          const back = await navigator.clipboard.readText();
          if (String(back || '').trim() !== String(text || '').trim()) { setCopied('fail:' + id); return; }
        }
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const okCopy = document.execCommand('copy');
        document.body.removeChild(ta);
        if (!okCopy) { setCopied('fail:' + id); return; }
      }
      setCopied(id);
      setTimeout(() => setCopied(''), 1800);
    } catch {
      setCopied('fail:' + id);
    }
  }

  return (
    <>
      <div className="head">
        <Link href="/home" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">مكتبة الأوامر</span>
        <Link href="/chat" className="chip">المساعد</Link>
      </div>

      <div className="body">
        <p className="help" style={{ marginTop: 0 }}>
          جمل جاهزة تنسخها وتحطها للمساعد. اكتب اسم الدرس مرة واحدة، والباقي بيتظبط لوحده. النسخ هنا مجاني ومش بيستهلك أي توليد.
        </p>

        <div className="card" style={{ padding: 14, marginBottom: 14 }}>
          <div className="cls-row" style={{ marginTop: 0 }}>
            <div className="field" style={{ flex: '1 1 220px', margin: 0 }}>
              <label className="label" htmlFor="pl-lesson">الدرس</label>
              <input id="pl-lesson" className="input" value={lesson} onChange={(e) => setLesson(e.target.value)}
                placeholder="مثال: الكسور المتكافئة" />
            </div>
            <div className="field" style={{ flex: '1 1 160px', margin: 0 }}>
              <label className="label" htmlFor="pl-subject">المادة</label>
              <select id="pl-subject" className="select" value={subject} onChange={(e) => { setTouched(true); setSubject(e.target.value); }}>
                {SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="field" style={{ flex: '1 1 140px', margin: 0 }}>
              <label className="label" htmlFor="pl-grade">الصف</label>
              <select id="pl-grade" className="select" value={grade} onChange={(e) => { setTouched(true); setGrade(e.target.value); }}>
                {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
          </div>
        </div>

        <div className="chips" style={{ marginBottom: 10 }}>
          <button type="button" className={'chip' + (group === '' ? ' on' : '')} onClick={() => setGroup('')}>الكل</button>
          {GROUPS.map((g) => (
            <button key={g.id} type="button" className={'chip' + (group === g.id ? ' on' : '')} onClick={() => setGroup(g.id)}>
              {g.label}
            </button>
          ))}
        </div>

        <input className="input" value={q} onChange={(e) => setQ(e.target.value)}
          placeholder="دوّر على أمر… مثال: امتحان، ولي أمر، نشاط" aria-label="بحث في الأوامر" />

        <div className="between" style={{ margin: '12px 0 10px' }}>
          <span className="muted fs12">{list.length === 1 ? 'أمر واحد' : list.length === 2 ? 'أمرين' : `${ar(list.length)} أوامر`}</span>
          {lesson && <span className="muted fs12">الاسم اللي هيتحط: {lesson}</span>}
        </div>

        <div className="pl-grid">
          {list.map((p) => {
            const text = fillPrompt(p.body, values);
            return (
              <article key={p.id} className="card pl-card">
                <div className="between" style={{ gap: 8 }}>
                  <h2 className="h" style={{ fontSize: 14 }}>{p.title}</h2>
                  <span className="chip sm">{GROUPS.find((g) => g.id === p.group)?.label || ''}</span>
                </div>
                <p className="pl-body">{text}</p>
                <div className="cls-row" style={{ marginTop: 8 }}>
                  <button type="button" className="btn sm" onClick={() => copy(p.id, text)}>
                    {copied === p.id ? 'اتنسخ ✓' : copied === 'fail:' + p.id ? 'النسخ ماشتغلش — انسخ يدوي' : 'انسخ الأمر'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        {list.length === 0 && (
          <div className="card" style={{ padding: 16 }}>
            <div className="h" style={{ fontSize: 14 }}>مفيش أمر بالكلمة دي</div>
            <p className="help" style={{ marginBottom: 0 }}>جرّب كلمة تانية، أو اختار «الكل» واتفرج على المكتبة كلها.</p>
          </div>
        )}

        <p className="help">
          عايز تاخد الأمر معاك؟ دوس «انسخ الأمر» وبعدها الصقه في المساعد أو في أي مكان.
        </p>
      </div>
    </>
  );
}
