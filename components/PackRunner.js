'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { PACK_STEPS, runPackSteps, packSummary, summaryLine, servedLine } from '@/lib/pack';
import { approvalLine } from '@/lib/approval';
import ApproveButton from '@/components/ApproveButton';
import UsageBar from '@/components/UsageBar';

// مشغّل الحزمة: كل خطوة ورا التانية، وكل مخرج بيظهر أول ما يخلص.
// الحزمة نفسها مش بتاخد حصة: الجاهز بيتخدم من المخزن، والجديد بيتولّد مرة واحدة.
export default function PackRunner({ lesson, subject, grade, curriculumId, auto = false }) {
  const [items, setItems] = useState({});
  const [running, setRunning] = useState(false);
  const [note, setNote] = useState('');
  const [packId, setPackId] = useState('');
  const started = useRef(false);

  useEffect(() => {
    const id = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : `pack-${Date.now()}`;
    setPackId(id);
  }, []);

  const itemsRef = useRef({});
  const applyItems = useCallback((next) => { itemsRef.current = next; setItems(next); }, []);

  const post = useCallback(async (step, body) => {
    const res = await fetch(step.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const e = new Error(data.error || 'ماحصلش');
      e.quota = data.reason === 'quota_exhausted';
      throw e;
    }
    return data;
  }, []);

  const refreshApproval = useCallback(async (id) => {
    if (!id) return;
    try {
      const res = await fetch(`/api/approve?ids=${encodeURIComponent(id)}`);
      const data = await res.json().catch(() => ({}));
      const state = data.states ? data.states[id] : null;
      if (state !== undefined) {
        const entry = Object.entries(itemsRef.current).find(([, v]) => v && v.id === id);
        if (entry) applyItems({ ...itemsRef.current, [entry[0]]: { ...entry[1], approved: state || null } });
      }
    } catch {
      // الاعتماد مش حرج
    }
  }, [applyItems]);

  // مسار واحد للحزمة: طلب واحد بيجيب الأربع أنواع (المكتبة الأول، والباقي
  // في نداء مدموج)، وبعده العرض له مساره. ٢ طلبات بدل ٥.
  const runBatch = useCallback(async (id, opts = {}) => {
    setRunning(true);
    setNote('');
    const only = opts.only || null;
    try {
      if (!only) applyItems({ ...itemsRef.current, lesson: { status: 'working' }, exam: { status: 'working' }, game: { status: 'working' }, worksheet: { status: 'working' } });
      const res = await fetch('/api/pack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lesson, subject, grade, curriculumId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const e = new Error(data.error || 'ماحصلش تجهيز الحزمة.');
        e.quota = data.reason === 'user' || data.reason === 'global';
        throw e;
      }
      const next = { ...itemsRef.current };
      for (const [kind, item] of Object.entries(data.items || {})) {
        next[kind] = { ...item, approved: next[kind]?.approved || null };
        if (item.status === 'ready' && item.id) refreshApproval(item.id);
      }
      applyItems(next);

      // العرض ليه مساره: طلب واحد بعد الحزمة، وبيتبني من خطة الدرس نفسها
      const lessonId = (next.lesson && next.lesson.status === 'ready') ? next.lesson.id : null;
      if (!only && lessonId) {
        applyItems({ ...itemsRef.current, deck: { status: 'working' } });
        await runPackSteps({
          base: { lesson, subject, grade, curriculumId, pack: id, lessonGenerationId: lessonId },
          items: itemsRef.current,
          post,
          only: ['deck'],
          force: false,
          onStart: () => applyItems({ ...itemsRef.current, deck: { status: 'working' } }),
          onDone: (step, outcome) => {
            applyItems({ ...itemsRef.current, deck: outcome });
            if (outcome.status === 'ready') refreshApproval(outcome.id);
          },
        });
      }
    } catch (e) {
      setNote(e.quota ? 'خلصت حصتك المجانية النهاردة. اللي خلص جاهز تحت، والباقي تقدر تكمّله بكرة من غير ما تعيد اللي خلص.' : e.message);
    }
    setRunning(false);
  }, [lesson, subject, grade, curriculumId, applyItems, refreshApproval, post]);

  // run(id, { only: ['exam'], force: true }) = جدّد مخرج واحد بس
  const run = useCallback(async (id, opts = {}) => {
    if (!opts.only && !opts.force) return runBatch(id, opts);
    if (!id) return;
    setRunning(true);
    setNote('');
    await runPackSteps({
      base: { lesson, subject, grade, curriculumId, pack: id },
      items: itemsRef.current,
      post,
      only: opts.only || null,
      force: Boolean(opts.force),
      onStart: (step) => applyItems({ ...itemsRef.current, [step.kind]: { status: 'working' } }),
      onDone: (step, outcome) => {
        applyItems({ ...itemsRef.current, [step.kind]: outcome });
        if (outcome.status === 'ready') refreshApproval(outcome.id);
        if (outcome.quota) {
          setNote('خلصت حصتك المجانية النهاردة. اللي خلص جاهز تحت، والباقي تقدر تكمّله بكرة من غير ما تعيد اللي خلص.');
        }
      },
    });
    setRunning(false);
  }, [lesson, subject, grade, curriculumId, post, applyItems, refreshApproval, runBatch]);

  useEffect(() => {
    if (auto && packId && !started.current) {
      started.current = true;
      run(packId);
    }
  }, [auto, packId, run]);

  const sum = packSummary(items);
  const finished = !running && Object.keys(items).length > 0;

  const badge = (item) => {
    if (!item) return { text: 'لسه', cls: 'chip sm' };
    if (item.status === 'working') return { text: 'بيتعمل…', cls: 'chip sm' };
    if (item.status === 'blocked') return { text: 'مستني خطوة قبله', cls: 'chip sm' };
    if (item.status === 'failed') return { text: item.quota ? 'الحصة خلصت' : 'ماحصلش', cls: 'chip sm' };
    return item.cached ? { text: 'محفوظ · مجانًا', cls: 'chip sm on' } : { text: 'جديد', cls: 'chip sm' };
  };

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', marginTop: 10 }}>
        <h1 style={{ fontSize: 20, margin: 0 }}>{lesson}</h1>
        <span className="help" style={{ margin: 0 }}>{[subject, grade].filter(Boolean).join(' · ')}</span>
      </div>

      <div style={{ marginTop: 8 }}><UsageBar compact /></div>

      <p className="help" style={{ marginTop: 6 }}>
        خمسة مخرجات لنفس الدرس. اللي موجود في المخزن بيتخدم من غير توليد، والجديد بيتولّد مرة واحدة بس.
        مش عاجبك مخرج واحد؟ «جدّد المخرج ده» بيعمله من جديد لوحده: توليد واحد، والباقي زي ما هو.
      </p>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', margin: '10px 0' }}>
        <button type="button" className="btn" onClick={() => run(packId)} disabled={running || !packId}>
          {running ? 'شغالة…' : finished ? 'كمّل اللي ناقص' : 'ابدأ الحزمة'}
        </button>
        {Object.keys(items).length > 0 && <span className="help" style={{ margin: 0 }}>{summaryLine(sum)}</span>}
        {approvalLine(items) && <span className="help" style={{ margin: 0 }}>{approvalLine(items)}</span>}
      </div>

      {note && <div className="err mb12">{note}</div>}

      <div style={{ display: 'grid', gap: 10 }}>
        {PACK_STEPS.map((step) => {
          const item = items[step.kind];
          const b = badge(item);
          return (
            <div className="card" key={step.kind} style={{ padding: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14.5 }}>{step.label}</div>
                  <div className="help" style={{ margin: '2px 0 0' }}>{step.hint}</div>
                </div>
                <span className={b.cls}>{b.text}</span>
              </div>
              {item?.error && <div className="help" style={{ marginTop: 8, color: '#B54708' }}>{item.error}</div>}
              {item?.warning && <div className="help" style={{ marginTop: 8, color: '#B54708' }}>{item.warning}</div>}
              {servedLine(item) && <div className="help" style={{ marginTop: 8 }}>{servedLine(item)}</div>}
              {item?.status === 'ready' && (
                <div style={{ marginTop: 10 }}>
                  <ApproveButton
                    id={item.id}
                    approvedAt={item.approved || null}
                    onChange={(v) => setItems((prev) => ({ ...prev, [step.kind]: { ...prev[step.kind], approved: v } }))}
                  />
                </div>
              )}
              {item?.status === 'ready' && (
                <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                  {step.kind === 'deck'
                    ? <a className="btn sm ghost" href={`/api/export/pptx?id=${item.id}`}>نزّل PowerPoint</a>
                    : <Link className="btn sm ghost" href={`/works/${item.id}`}>افتح</Link>}
                  <button
                    type="button"
                    className="btn sm ghost"
                    onClick={() => run(packId, { only: [step.kind], force: true })}
                    disabled={running || !packId}
                  >
                    جدّد المخرج ده
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
