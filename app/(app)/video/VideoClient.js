'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { usePrefs } from '@/lib/usePrefs';
import { ar, GRADES, SUBJECTS } from '@/lib/format';
import { embedSrc, providerLabel } from '@/lib/video';
import Icon from '@/components/Icons';

export default function VideoClient({ videos, curricula, userId, isAdmin }) {
  const router = useRouter();
  const [prefs] = usePrefs();
  const [selected, setSelected] = useState(videos[0] || null);
  const [openForm, setOpenForm] = useState(!videos.length);

  const [title, setTitle] = useState('');
  const [lesson, setLesson] = useState('');
  const [url, setUrl] = useState('');
  const [subject, setSubject] = useState(prefs.subject || SUBJECTS[0]);
  const [grade, setGrade] = useState(prefs.grade || GRADES[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [summary, setSummary] = useState({ loading: false, text: '', sources: [], note: '', warning: '' });
  const [deleting, setDeleting] = useState('');

  async function add() {
    setError(''); setBusy(true);
    try {
      const res = await fetch('/api/videos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, lesson, url, subject, grade }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ماحصلش حفظ الفيديو');
      setTitle(''); setLesson(''); setUrl('');
      setOpenForm(false);
      router.refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function loadSummary(v) {
    if (!v) return;
    setSummary({ loading: true, text: '', sources: [], note: '', warning: '' });
    try {
      const res = await fetch('/api/videos/summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lesson: v.lesson, subject: v.subject, grade: v.grade, curriculumId: v.curriculum_id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ماحصلش جلب الملخص');
      setSummary({ loading: false, text: data.summary || '', sources: data.sources || [], note: data.note || '', warning: data.warning || '' });
    } catch (e) {
      setSummary({ loading: false, text: '', sources: [], note: e.message, warning: '' });
    }
  }

  function pick(v) {
    setSelected(v);
    loadSummary(v);
  }

  async function del(v) {
    if (!confirm(`تحذف فيديو «${v.title}»؟`)) return;
    setDeleting(v.id);
    try {
      const res = await fetch(`/api/videos?id=${v.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'الحذف فشل');
      if (selected?.id === v.id) setSelected(null);
      router.refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setDeleting('');
    }
  }

  return (
    <>
      <div className="head">
        <Link href="/home" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">فيديو الشرح</span>
        <button className="chip" onClick={() => setOpenForm((v) => !v)}>
          {openForm ? 'إغلاق' : '＋ أضف فيديو'}
        </button>
      </div>

      <div className="body">
        {openForm && (
          <div className="card mb12">
            <div className="h" style={{ fontSize: 14, marginBottom: 2 }}>أضف فيديو لدرس</div>
            <div className="help mb12">لينك YouTube (حتى لو Unlisted) أو لينك ملف .mp4 مباشر. مش بنستضيف فيديو عندنا.</div>

            <div className="field">
              <label className="label" htmlFor="v-url">لينك الفيديو</label>
              <input id="v-url" className="input" dir="ltr" value={url} onChange={(e) => setUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..." />
            </div>

            <div className="field">
              <label className="label" htmlFor="v-title">اسم الفيديو</label>
              <input id="v-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: شرح الكسور المتكافئة" />
            </div>

            <div className="field">
              <label className="label" htmlFor="v-lesson">الدرس أو الموضوع</label>
              <input id="v-lesson" className="input" value={lesson} onChange={(e) => setLesson(e.target.value)}
                placeholder="مثال: الكسور المتكافئة" />
              <span className="help">بنستخدم ده عشان نجيب ملخص ونقاط من المنهج جنب الفيديو.</span>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <select className="select" value={subject} onChange={(e) => setSubject(e.target.value)}>
                {SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select className="select" value={grade} onChange={(e) => setGrade(e.target.value)}>
                {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>

            {error && <div className="err mt12" role="alert">{error}</div>}

            <button className="btn mt12" disabled={busy || !title.trim() || !lesson.trim() || !url.trim()} onClick={add}>
              {busy ? <><span className="spinner" /> بيحفظ…</> : 'أضف الفيديو'}
            </button>
          </div>
        )}

        {!videos.length && !openForm && (
          <div className="empty">
            <div className="empty-ico"><Icon name="video" size={22} /></div>
            <div className="h" style={{ fontSize: 14, color: 'var(--ink)', marginBottom: 4 }}>لسه مفيش فيديوهات</div>
            اضغط «＋ أضف فيديو» وحط لينك YouTube لدرس من دروسك،
            <br />وهيظهر هنا بملخص ونقاط من المنهج جنبه.
          </div>
        )}

        {!!videos.length && (
          <div className="video-layout">
            <div className="stack">
              {selected ? (
                <div className="card" style={{ padding: 10 }}>
                  <div className="video-frame">
                    {selected.provider === 'youtube' ? (
                      <iframe
                        src={embedSrc(selected)}
                        title={selected.title}
                        allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    ) : (
                      <video src={embedSrc(selected)} controls playsInline />
                    )}
                  </div>
                  <div style={{ padding: '10px 6px 4px' }}>
                    <div className="h" style={{ fontSize: 14 }}>{selected.title}</div>
                    <div className="muted" style={{ fontSize: 11.5, marginTop: 2 }}>
                      {selected.lesson} · {providerLabel(selected.provider)}
                      {selected.subject ? ` · ${selected.subject}` : ''}
                      {selected.grade ? ` — ${selected.grade}` : ''}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="empty">اختار فيديو من القايمة.</div>
              )}

              <div className="card">
                <div className="between mb8">
                  <div className="h" style={{ fontSize: 13, color: 'var(--pink)' }}>ملخص ونقاط من المنهج</div>
                  {selected && (
                    <button className="chip" onClick={() => loadSummary(selected)} disabled={summary.loading}>
                      {summary.loading ? 'بيجيب…' : 'حدّث الملخص'}
                    </button>
                  )}
                </div>

                {!selected && <div className="help">اختار فيديو الأول عشان نجيب الملخص.</div>}
                {selected && !summary.loading && !summary.text && !summary.note && (
                  <div className="help">اضغط «حدّث الملخص» وهنجيب النقاط من منهج {selected.subject || 'المادة'} — {selected.grade || 'الصف'}.</div>
                )}
                {summary.loading && (
                  <div className="help"><span className="spinner" /> بيدوّر في المنهج…</div>
                )}
                {summary.note && <div className="err">{summary.note}</div>}
                {summary.warning && <div className="help" style={{ color: 'var(--warn)' }}>{summary.warning}</div>}
                {summary.text && (
                  <div style={{ fontSize: 13.5, lineHeight: 2, whiteSpace: 'pre-wrap' }}>{summary.text}</div>
                )}
                {!!summary.sources.length && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
                    {summary.sources.map((s, i) => (
                      <span key={i} className="tag">{s.subject} — صفحة {ar(s.page)}</span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="stack">
              {videos.map((v) => {
                const mine = userId && v.user_id === userId;
                return (
                  <div key={v.id} className={`card ${selected?.id === v.id ? 'on' : ''}`}
                    style={{ padding: 12, borderColor: selected?.id === v.id ? 'var(--pink)' : 'var(--line-2)' }}>
                    <button style={{ width: '100%', textAlign: 'right' }} onClick={() => pick(v)}>
                      <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
                        <div className="list-ico" style={{ width: 34, height: 34, fontSize: 15 }}>
                          <Icon name="video" size={16} />
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 700 }}>{v.title}</div>
                          <div className="muted" style={{ fontSize: 11 }}>{v.lesson}</div>
                        </div>
                      </div>
                    </button>
                    {(mine || isAdmin) && (
                      <div style={{ marginTop: 8 }}>
                        <button className="chip" style={{ background: 'var(--err-bg)', color: 'var(--err)', borderColor: 'var(--err-bg)' }}
                          disabled={deleting === v.id} onClick={() => del(v)}>
                          {deleting === v.id ? 'بيحذف…' : 'حذف'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
