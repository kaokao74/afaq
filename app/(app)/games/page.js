'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { usePrefs } from '@/lib/usePrefs';
import { GRADES, SUBJECTS, ar } from '@/lib/format';
import PageHead from '@/components/PageHead';
import { MECHANICS, THEMES } from '@/lib/games/schema';
import GamePlayer from '@/components/GamePlayer';

// الصيغة اللي المعلم بيلصق بيها: سطر لكل عنصر، والجزءين بينهم |
function parsePaste(text, mechanic) {
  const lines = String(text || '').split('\n').map((l) => l.trim()).filter(Boolean);
  if (mechanic === 'match' || mechanic === 'memory') {
    const pairs = lines.map((l) => {
      const [left, right] = l.split('|').map((x) => (x || '').trim());
      return left && right ? { left, right } : null;
    }).filter(Boolean);
    return pairs.length ? [{ prompt: 'وصّل', pairs }] : [];
  }
  if (mechanic === 'order') {
    return lines.map((l) => {
      const [prompt, steps] = l.split('|');
      const list = String(steps || '').split(/[,،]/).map((s) => s.trim()).filter(Boolean);
      return prompt && list.length >= 2 ? { prompt: prompt.trim(), steps: list } : null;
    }).filter(Boolean);
  }
  return lines.map((l) => {
    const parts = l.split('|').map((x) => (x || '').trim());
    const prompt = parts[0];
    const rest = parts.slice(1);
    if (!prompt || !rest.length) return null;
    if (mechanic === 'tf') return { prompt, answer: rest[0] === 'صح' || rest[0].toLowerCase() === 'true' ? 'صح' : 'خطأ' };
    if (mechanic === 'build') return { prompt, answer: rest[0] };
    if (rest.length === 1) return { prompt, options: [rest[0], 'مش متأكد', 'ولا واحد', 'كلهم'], answer: rest[0] };
    return { prompt, options: rest.slice(0, 4), answer: rest[0] };
  }).filter(Boolean);
}

// صيغة الجمع العربي الصح
function itemsLabel(n) {
  if (n === 0) return 'مفيش عناصر لسه';
  if (n === 1) return 'عنصر واحد جاهز';
  if (n === 2) return 'عنصرين جاهزين';
  if (n <= 10) return `${ar(n)} عناصر جاهزة`;
  return `${ar(n)} عنصر جاهز`;
}

const PLACEHOLDER = {
  tap: 'أي كسور دي متكافئة مع ٢/٤؟ | ١/٢ | ٣/٤ | ٢/٣',
  tf: 'الكسر ٣/٦ يساوي ١/٢ | صح\nالمقام هو الرقم اللي فوق | خطأ',
  match: 'البسط | الرقم اللي فوق\nالمقام | الرقم اللي تحت',
  memory: '١/٢ | نص\n١/٤ | ربع',
  sort: '١/٢ يساوي ٢/٤ | صح\nالمقام صفر | خطأ',
  order: 'رتّب خطوات التبسيط | نكتب الكسر، ندور على رقم مشترك، نقسم، نتأكد',
  build: 'كوّن تعريف الكسر المتكافئ | كسور مختلفة الشكل متساوية القيمة',
};

export default function GamesPage() {
  const [prefs, save] = usePrefs();
  const [mechanic, setMechanic] = useState('tap');
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [timer, setTimer] = useState(30);
  const [count, setCount] = useState(8);
  const [theme, setTheme] = useState('pink');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [made, setMade] = useState(null);
  const [preview, setPreview] = useState(false);
  const [works, setWorks] = useState([]);
  const [workId, setWorkId] = useState('');
  const [importBusy, setImportBusy] = useState(false);
  const [importMsg, setImportMsg] = useState('');
  const [importErr, setImportErr] = useState(false);
  const fileRef = useRef(null);
  const router = useRouter();
  const [roomBusy, setRoomBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch('/api/games/sources')
      .then((r) => (r.ok ? r.json() : { works: [] }))
      .then((d) => { if (alive) setWorks(Array.isArray(d.works) ? d.works : []); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  function useLines(lines, count, label) {
    setText(lines);
    setImportErr(false);
    setImportMsg(`جهّزت ${count} عنصر ${label} — شوفهم تحت وعدّلهم زي ما تحب.`);
  }

  async function onFile(e) {
    const f = e.target.files?.[0];
    if (!f) return;
    setImportBusy(true); setImportMsg(''); setImportErr(false);
    try {
      const fd = new FormData();
      fd.append('file', f);
      fd.append('mechanic', mechanic);
      const res = await fetch('/api/games/import', { method: 'POST', body: fd });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'ماحصلش قراءة الملف.');
      useLines(d.lines, d.count, 'من الملف');
    } catch (err) {
      setImportErr(true); setImportMsg(err.message);
    } finally {
      setImportBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function onWork() {
    if (!workId) return;
    setImportBusy(true); setImportMsg(''); setImportErr(false);
    try {
      const res = await fetch('/api/games/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ generationId: workId, mechanic }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'ماحصلش استيراد الأسئلة.');
      useLines(d.lines, d.count, 'من العمل المحفوظ');
      if (d.title) setTitle(d.title);
    } catch (err) {
      setImportErr(true); setImportMsg(err.message);
    } finally {
      setImportBusy(false);
    }
  }

  const items = parsePaste(text, mechanic);
  const spec = { title: title || 'لعبة الدرس', mechanic, settings: { count, timer, theme }, items };

  async function create() {
    setBusy(true); setError(''); setMade(null);
    try {
      const res = await fetch('/api/games', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mechanic, title, items, settings: { count, timer, theme }, subject: prefs.subject, grade: prefs.grade }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.action ? `${data.error} — ${data.action}` : (data.error || 'ماحصلش إنشاء اللعبة')); return; }
      setMade(data);
    } catch {
      setError('الشبكة مش مظبوطة');
    } finally {
      setBusy(false);
    }
  }

  async function openRoom() {
    setError(''); setRoomBusy(true);
    try {
      const res = await fetch('/api/games/room', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ spec, title: spec.title, subject: prefs.subject, grade: prefs.grade, generationId: made?.id || null }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'ماحصلش فتح الغرفة.');
      router.push(`/games/room/${d.sessionId}`);
    } catch (e) {
      setError(e.message);
    } finally {
      setRoomBusy(false);
    }
  }

  if (preview) {
    return (
      <>
        <div className="head"><button className="chip" onClick={() => setPreview(false)}>رجوع</button><span className="brand">معاينة اللعبة</span></div>
        <GamePlayer spec={spec} />
      </>
    );
  }

  return (
    <>
      <div className="head"><span className="dot">أ</span><span className="brand">ألعاب الدرس</span><Link href="/home" className="chip">رجوع</Link></div>
      <div className="body">
        <PageHead title="ألعاب من محتواك" sub="اختار نوع اللعبة، الصق محتواك، وابعت اللينك للطلاب." />

        <div className="card mb12">
          <div className="row-between mb8">
            <div className="h fs15">محتوى جاهز</div>
            <span style={{ display: "flex", gap: 6 }}><Link href="/games/library" className="chip">مكتبة الألعاب</Link><Link href="/games/quizshow" className="chip">Quiz Show</Link></span>
          </div>
          <p className="fs12 muted" style={{ marginTop: 0, lineHeight: 2 }}>
            مكتبة فيها محتوى لكل مادة تشغّلها على طول، أو استورد أسئلتك من ملف Excel، أو هات أسئلة من امتحان/لعبة محفوظة في أعمالك.
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn sm ghost" type="button" onClick={() => fileRef.current?.click()} disabled={importBusy}>
              {importBusy ? 'لحظة…' : 'استورد من Excel'}
            </button>
            <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }} onChange={onFile} />
            <select className="select" style={{ maxWidth: 300 }} value={workId} onChange={(e) => setWorkId(e.target.value)}>
              <option value="">هات من عمل محفوظ…</option>
              {works.map((w) => (
                <option key={w.id} value={w.id}>{w.kind === 'exam' ? 'امتحان' : 'لعبة'} — {w.title}</option>
              ))}
            </select>
            <button className="btn sm ghost" type="button" onClick={onWork} disabled={!workId || importBusy}>هات الأسئلة</button>
          </div>
          {importMsg && <div className={importErr ? 'err mt12' : 'ok mt12'}>{importMsg}</div>}
        </div>

        <div className="field">
          <label className="label">نوع اللعبة</label>
          <div className="chips">
            {Object.entries(MECHANICS).filter(([k]) => k !== 'quiz').map(([k, v]) => (
              <button key={k} className={`chip ${mechanic === k ? 'on' : ''}`} onClick={() => setMechanic(k)} type="button">{v.label}</button>
            ))}
          </div>
        </div>

        <div className="field">
          <label className="label">اسم اللعبة</label>
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثال: لعبة الكسور المتكافئة" />
        </div>

        <div className="field">
          <label className="label">المحتوى (سطر لكل عنصر، والجزءين بينهم |)</label>
          <textarea className="textarea" rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder={PLACEHOLDER[mechanic] || ''} />
          <span className="help">{itemsLabel(items.length)} · مثال: {PLACEHOLDER[mechanic]?.split('\n')[0]}</span>
        </div>

        <div className="field">
          <label className="label">المادة والصف</label>
          <div className="chips" style={{ marginBottom: 8 }}>
            {SUBJECTS.slice(0, 4).map((s) => (
              <button key={s} className={`chip ${prefs.subject === s ? 'on' : ''}`} onClick={() => save({ subject: s })} type="button">{s}</button>
            ))}
          </div>
          <select className="select" value={prefs.grade} onChange={(e) => save({ grade: e.target.value })}>
            {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>

        <div className="field">
          <label className="label">إعدادات اللعبة</label>
          <div className="games-settings">
            <label>عدد العناصر<input className="input" type="number" min={2} max={30} value={count} onChange={(e) => setCount(Number(e.target.value))} /></label>
            <label>مؤقّت لكل عنصر (ثانية، 0 = بدون)<input className="input" type="number" min={0} max={180} value={timer} onChange={(e) => setTimer(Number(e.target.value))} /></label>
            <label>الألوان
              <select className="select" value={theme} onChange={(e) => setTheme(e.target.value)}>
                {Object.entries(THEMES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </label>
          </div>
        </div>

        {error && <div className="err mb12">{error}</div>}

        {made && (
          <div className="ok mb12">
            اللعبة جاهزة. لينك الطلاب: <b className="ltr" style={{ display: 'inline-block' }}>{typeof window !== 'undefined' ? window.location.origin : ''}{made.playPath}</b>
            <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <a className="btn sm" href={made.playPath} target="_blank" rel="noreferrer">افتح اللعبة</a>
              <button className="btn sm ghost" onClick={() => navigator.clipboard?.writeText(`${window.location.origin}${made.playPath}`)}>انسخ اللينك</button>
              <img src={`/api/share/qr?t=${encodeURIComponent((typeof window !== 'undefined' ? window.location.origin : '') + made.playPath)}`} alt="QR" width="120" height="120" style={{ borderRadius: 10, border: '1px solid var(--line)' }} />
            </div>
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', paddingBottom: 16 }}>
          <button className="btn ghost" onClick={() => setPreview(true)} disabled={!items.length}>جرّبها الأول</button>
          <button className="btn ghost" onClick={openRoom} disabled={roomBusy || items.length < 2}>{roomBusy ? 'بفتح…' : 'افتح غرفة صف بكود'}</button>
          <button className="btn" onClick={create} disabled={busy || items.length < 2}>{busy ? 'بيحفظ…' : 'اعمل اللعبة وابعت اللينك'}</button>
        </div>
      </div>
    </>
  );
}
