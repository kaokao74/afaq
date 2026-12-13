'use client';
import { useState } from 'react';
import { ar } from '@/lib/format';

// ===========================================================
// ملاحظات وأدوات تحضير — بتتولد من الدرس، والمعلم يعدّلها وتتحفظ
// ===========================================================
const SECTIONS = [
  { key: 'objectives', title: 'أهداف الدرس', hint: 'سطر لكل هدف' },
  { key: 'keyPoints', title: 'النقاط المهمة', hint: 'سطر لكل نقطة' },
  { key: 'mistakes', title: 'أخطاء شائعة عند الطلاب', hint: 'سطر لكل خطأ ومعالجته' },
  { key: 'activities', title: 'أنشطة مقترحة', hint: 'سطر لكل نشاط' },
];

const toText = (arr) => (Array.isArray(arr) ? arr.join('\n') : '');
const fromText = (t) => String(t || '').split('\n').map((x) => x.trim()).filter(Boolean);
const timeToText = (plan) => (Array.isArray(plan) ? plan.map((t) => `${t.minutes} | ${t.activity}`).join('\n') : '');
const timeFromText = (t) => String(t || '').split('\n').map((line) => {
  const [m, ...rest] = line.split('|');
  const activity = rest.join('|').trim();
  if (!activity) return null;
  return { minutes: Number(String(m).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))) || 0, activity };
}).filter(Boolean);

export default function PrepPanel({ generationId, initialPrep = null }) {
  const [prep, setPrep] = useState(initialPrep);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [draft, setDraft] = useState(null);

  const view = draft || prep;

  async function generate() {
    setBusy(true); setError(''); setSaved(false);
    try {
      const res = await fetch('/api/prep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ generationId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'ماحصلش تجهيز الملاحظات.');
      setPrep(data.prep);
      setDraft({
        objectives: toText(data.prep.objectives),
        keyPoints: toText(data.prep.keyPoints),
        mistakes: toText(data.prep.mistakes),
        activities: toText(data.prep.activities),
        timePlan: timeToText(data.prep.timePlan),
      });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  function edit(key, value) {
    setSaved(false);
    setDraft((d) => ({ ...(d || {
      objectives: toText(view?.objectives),
      keyPoints: toText(view?.keyPoints),
      mistakes: toText(view?.mistakes),
      activities: toText(view?.activities),
      timePlan: timeToText(view?.timePlan),
    }), [key]: value }));
  }

  async function save() {
    if (!draft) return;
    setSaving(true); setError(''); setSaved(false);
    try {
      const payload = {
        objectives: fromText(draft.objectives),
        keyPoints: fromText(draft.keyPoints),
        mistakes: fromText(draft.mistakes),
        activities: fromText(draft.activities),
        timePlan: timeFromText(draft.timePlan),
      };
      const res = await fetch('/api/prep', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ generationId, prep: payload }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'ماحصلش حفظ الملاحظات.');
      setPrep(data.prep);
      setSaved(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  // في وضع التعديل التوزيع نص، فبنحسب من النص عشان مايكسرش الصفحة
  const planForTotal = draft ? timeFromText(draft.timePlan) : (Array.isArray(view?.timePlan) ? view.timePlan : []);
  const totalMinutes = planForTotal.reduce((s, t) => s + (Number(t.minutes) || 0), 0);

  return (
    <div className="card mb12">
      <div className="row-between mb8">
        <div className="h" style={{ fontSize: 15 }}>ملاحظات وأدوات تحضير</div>
        {!view && <button className="btn sm" onClick={generate} disabled={busy}>{busy ? 'بجهّز…' : 'جهّزها'}</button>}
      </div>

      {!view && !busy && (
        <p className="fs12 muted" style={{ margin: 0, lineHeight: 2 }}>
          بنجهّزلك أهداف الدرس والنقاط المهمة والأخطاء الشائعة وتوزيع الوقت وأنشطة — من خطة الدرس نفسها، مرة واحدة وبتتخزن مع الدرس.
        </p>
      )}

      {error && <div className="err mb12" role="alert">{error}</div>}

      {view && (
        <>
          {SECTIONS.map((sec) => (
            <div className="field" key={sec.key}>
              <label className="label" htmlFor={`prep-${sec.key}`}>{sec.title}</label>
              {Array.isArray(view[sec.key]) && !draft ? (
                <ul className="prep-list">
                  {view[sec.key].length ? view[sec.key].map((x, i) => <li key={i}>{x}</li>) : <li className="muted">مفيش عناصر</li>}
                </ul>
              ) : (
                <textarea id={`prep-${sec.key}`} className="textarea" rows={3}
                  value={draft ? draft[sec.key] : toText(view[sec.key])}
                  onChange={(e) => edit(sec.key, e.target.value)} placeholder={sec.hint} />
              )}
            </div>
          ))}

          <div className="field">
            <label className="label" htmlFor="prep-time">
              توزيع الوقت {totalMinutes ? `— المجموع ${ar(totalMinutes)} دقيقة` : ''}
            </label>
            {Array.isArray(view.timePlan) && !draft ? (
              <ul className="prep-list">
                {view.timePlan.length ? view.timePlan.map((t, i) => (
                  <li key={i}><b>{ar(t.minutes)} د</b> — {t.activity}</li>
                )) : <li className="muted">مفيش توزيع</li>}
              </ul>
            ) : (
              <textarea id="prep-time" className="textarea" rows={3}
                value={draft ? draft.timePlan : timeToText(view.timePlan)}
                onChange={(e) => edit('timePlan', e.target.value)}
                placeholder="٥ | تهيئة ومراجعة&#10;١٥ | شرح المفهوم" />
            )}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {!draft ? (
              <button className="btn sm ghost" onClick={() => setDraft({
                objectives: toText(view.objectives),
                keyPoints: toText(view.keyPoints),
                mistakes: toText(view.mistakes),
                activities: toText(view.activities),
                timePlan: timeToText(view.timePlan),
              })}>عدّل</button>
            ) : (
              <>
                <button className="btn sm" onClick={save} disabled={saving}>{saving ? 'بنحفظ…' : 'احفظ التعديلات'}</button>
                <button className="btn sm ghost" onClick={() => { setDraft(null); setError(''); }}>إلغاء</button>
              </>
            )}
            <button className="btn sm ghost" onClick={generate} disabled={busy}>{busy ? 'بجهّز…' : 'أعد التجهيز'}</button>
            {saved && <span className="ok fs12" style={{ alignSelf: 'center' }}>اتحفظت ✓</span>}
          </div>
        </>
      )}
    </div>
  );
}
