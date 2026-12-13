'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePrefs } from '@/lib/usePrefs';
import { GRADES, SUBJECTS, ar } from '@/lib/format';
import StoryScene from '@/components/StoryScene';
import { bidiDeep } from '@/lib/bidi';

// ===========================================================
// حكاية متحركة من موضوع الدرس — نداء موديل واحد، والمشاهد بترسم بـSVG
// ===========================================================
export default function StoriesPage() {
  const [prefs, save] = usePrefs();
  const [topic, setTopic] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [story, setStory] = useState(null);
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const timer = useRef(null);

  useEffect(() => () => clearInterval(timer.current), []);

  useEffect(() => {
    clearInterval(timer.current);
    if (!playing || !story) return;
    timer.current = setInterval(() => {
      setIdx((i) => {
        if (i + 1 >= story.scenes.length) { setPlaying(false); return i; }
        return i + 1;
      });
    }, 5200);
    return () => clearInterval(timer.current);
  }, [playing, story]);

  async function generate() {
    if (!topic.trim()) { setError('اكتب موضوع الحكاية الأول.'); return; }
    setBusy(true); setError(''); setStory(null); setIdx(0); setPlaying(false);
    try {
      const res = await fetch('/api/stories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: topic.trim(), subject: prefs.subject, grade: prefs.grade }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'ماحصلش تجهيز الحكاية.');
      setStory(bidiDeep(data.story));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const scene = story?.scenes?.[idx];

  return (
    <>
      <div className="head">
        <Link href="/home" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">حكاية متحركة</span>
        <Link href="/home" className="chip">رجوع</Link>
      </div>

      <div className="body">
        <div className="card mb12">
          <div className="h mb8">احكي الدرس حكاية</div>
          <p className="fs12 muted" style={{ lineHeight: 2, marginTop: 0 }}>
            بنحوّل موضوع الدرس لحكاية ٥-٧ مشاهد، كل مشهد بجملة قصيرة ومشهد متحرك بسيط تعرضه على السبورة.
          </p>
          <div className="field">
            <label className="label" htmlFor="st-topic">موضوع الحكاية</label>
            <input id="st-topic" className="input" value={topic} onChange={(e) => setTopic(e.target.value)}
              placeholder="مثال: دورة الماء في الطبيعة" />
          </div>
          <div className="field">
            <label className="label">المادة</label>
            <div className="chips">
              {SUBJECTS.map((s) => (
                <button key={s} className={`chip ${prefs.subject === s ? 'on' : ''}`} onClick={() => save({ subject: s })}>{s}</button>
              ))}
            </div>
          </div>
          <div className="field">
            <label className="label" htmlFor="st-grade">الصف</label>
            <select id="st-grade" className="input" value={prefs.grade} onChange={(e) => save({ grade: e.target.value })}>
              {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <button className="btn" onClick={generate} disabled={busy}>{busy ? 'بجهّز الحكاية…' : 'اعمل الحكاية'}</button>
          {error && <div className="err mt12" role="alert">{error}</div>}
        </div>

        {story && (
          <div className="card">
            <div className="row-between mb8">
              <div className="h">{story.title}</div>
              <span className="fs11 muted">مشهد {ar(idx + 1)} من {ar(story.scenes.length)}</span>
            </div>

            <div className="story-stage">
              {scene && <StoryScene scene={scene.scene} playing={playing || true} />}
            </div>
            <div className="story-text">{scene?.text}</div>

            <div className="story-dots">
              {story.scenes.map((s, i) => (
                <button key={i} className={'story-dot' + (i === idx ? ' on' : '')} onClick={() => { setIdx(i); setPlaying(false); }}
                  aria-label={`مشهد ${ar(i + 1)}`} />
              ))}
            </div>

            <div className="deck-nav">
              <button className="chip" onClick={() => { setIdx((i) => Math.max(0, i - 1)); setPlaying(false); }} disabled={idx === 0}>السابق</button>
              <button className="chip" onClick={() => setPlaying((v) => !v)}>{playing ? 'وقّف' : 'شغّل تلقائي'}</button>
              <button className="chip" onClick={() => { setIdx((i) => Math.min(story.scenes.length - 1, i + 1)); setPlaying(false); }} disabled={idx >= story.scenes.length - 1}>التالي</button>
            </div>

            {story.moral && <div className="story-moral">الدرس المستفاد: {story.moral}</div>}
          </div>
        )}
      </div>
    </>
  );
}
