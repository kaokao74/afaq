'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { usePrefs } from '@/lib/usePrefs';
import { GRADES, SUBJECTS, ar } from '@/lib/format';
import PageHead from '@/components/PageHead';
import { MECHANICS, THEMES } from '@/lib/games/schema';
import GamePlayer from '@/components/GamePlayer';
import FullscreenBox from '@/components/FullscreenBox';
import { parsePaste } from '@/lib/games/paste';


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
  cards: 'ما اسم الجسم الذي يصدر الضوء بنفسه؟ | جسم مضيء\nانكسار الضوء | تغيّر اتجاه الضوء بين وسطين شفافين',
  escape: 'إيه الفرق بين الطقس والمناخ؟ | الطقس حالة الجو في يوم، والمناخ متوسطها على سنين | الطقس في الصحرا بس | الطقس مابيتغيّرش | كلمة المتوسط هي المفتاح',
};

// رسم صغير لكل نوع لعبة — عشان الأنواع تبان منتج، مش أزرار.
const ART = {
  tap: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="12" cy="12" r="8.4" /><path d="m8.4 12.2 2.6 2.6 4.6-5.2" /></svg>,
  tf: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M4 7h7M4 12h5M4 17h7" /><path d="m14.5 7.5 2 2 4-4.5" /><path d="m14.5 16 2 2 4-4.5" /></svg>,
  match: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><rect x="3" y="4.5" width="7" height="6" rx="1.6" /><rect x="14" y="13.5" width="7" height="6" rx="1.6" /><path d="M10 7.5h4a3 3 0 0 1 3 3v3M14 16.5h-4a3 3 0 0 1-3-3v-3" /></svg>,
  sort: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M4 6h6v12H4zM14 6h6v12h-6z" /><path d="M7 12h0M17 12h0" /></svg>,
  order: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M4 7h10M4 12h7M4 17h10" /><path d="m18 5 2 2-2 2M20 15l-2 2 2 2" /></svg>,
  memory: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><rect x="3.5" y="4" width="7" height="9" rx="1.6" /><rect x="13.5" y="11" width="7" height="9" rx="1.6" /><path d="M7 8.5h0M17 15.5h0" /></svg>,
  build: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><rect x="3" y="4" width="6" height="6" rx="1.4" /><rect x="11" y="4" width="6" height="6" rx="1.4" /><rect x="7" y="14" width="10" height="6" rx="1.4" /></svg>,
  cards: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><rect x="6.5" y="4" width="9" height="13" rx="2" transform="rotate(-8 11 10.5)" /><rect x="9.5" y="6.5" width="9" height="13" rx="2" /><path d="M12.5 12h3M12.5 15h3" /></svg>,
  escape: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><rect x="5" y="10" width="14" height="10" rx="2.4" /><path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10" /><path d="M12 14v2" /></svg>,
  words: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M4 6h5v5H4zM9 11h5v5H9zM14 6h6v5h-6z" /><path d="M6.5 8.5h0M11.5 13.5h0" /></svg>,
  race: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M6 21V4" /><path d="M6 4h11l-2.2 3.6L17 11H6z" /><path d="M9.5 4v7M13 4v7M6 6.4h11M6 8.6h11" /></svg>,
  space: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M12 3c3 2.4 4.5 5.6 4.5 9l-2.2 3h-4.6l-2.2-3C7.5 8.6 9 5.4 12 3z" /><circle cx="12" cy="9.4" r="1.5" /><path d="M9.7 18.6 8 21l2.6-.9M14.3 18.6 16 21l-2.6-.9" /></svg>,
  platformer: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M3 19h6M12 15h6M4 11h5" /><path d="M9 19V8a2 2 0 0 1 2-2h1" /><circle cx="17" cy="8" r="2" /><path d="M3 21h18" /></svg>,
  map: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z" /><path d="M9 4v13.5M15 6.5V20" /></svg>,
  escape3d: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><rect x="3" y="4" width="18" height="16" rx="2" /><rect x="7" y="10" width="5" height="6" rx="1.2" /><path d="M9.5 10V8.6a1.4 1.4 0 0 1 2.8 0V10" /><path d="M16 9h2M16 13h2" /></svg>,
  tower: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M7 21V7l4-2v16" /><path d="M11 5l6 2-6 2.2" /><path d="M3 21h18" /><path d="M15 21v-4h4v4" /></svg>,
};
const ACC = {
  tap: '#B93263', tf: '#1F7A5C', match: '#2B5FA8', sort: '#8A5300', order: '#6B3FA0',
  memory: '#0E7C7B', build: '#A85B08', cards: '#B93263', escape: '#A3221A', words: '#1F5FA8',
  race: '#D6336C', space: '#D6336C',
  platformer: '#D6336C', map: '#D6336C', escape3d: '#D6336C', tower: '#D6336C',
};

export default function GamesPage() {
  const [prefs, save] = usePrefs();
  const [mechanic, setMechanic] = useState('tap');
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [timer, setTimer] = useState(30);
  const [count, setCount] = useState(8);
  const [cols, setCols] = useState(2);
  const [levelMin, setLevelMin] = useState(5);
  const [levelMax, setLevelMax] = useState(30);
  const [bet, setBet] = useState('off');
  const [cats, setCats] = useState(4);
  const [wordMode, setWordMode] = useState('all');
  const [rows, setRows] = useState(3);
  const [locks, setLocks] = useState(5);
  const [minutes, setMinutes] = useState(6);
  const [hints, setHints] = useState(3);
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

  const parsed = parsePaste(text, mechanic);
  const items = parsed.items;
  const pasteErrors = parsed.errors;
  const settings = mechanic === 'cards'
    ? { count, cols, levelMin, levelMax, timer: 0, theme, pointsMode: 'level', bet, teams: ['الفريق الأول', 'الفريق الثاني'] }
    : mechanic === 'words'
      ? { count, timer: 0, theme, mode: wordMode, gridSize: 11, lives: 5 }
      : mechanic === 'quiz'
      ? { count, timer: 0, theme, categories: cats, rows, doubleTiles: 2 }
      : mechanic === 'escape'
      ? { count, timer: 0, theme, locks, minutes, hints }
      : { count, timer, theme };
  const spec = { title: title || 'لعبة الدرس', mechanic, settings, items };

  async function create() {
    setBusy(true); setError(''); setMade(null);
    try {
      const res = await fetch('/api/games', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mechanic, title, items, settings, subject: prefs.subject, grade: prefs.grade }),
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
        {/* زرار واحد يكبّر اللعبة على شاشة الفصل (اللعبة بترسم جوه الصفحة، مفيش إطار) */}
        <FullscreenBox
          buttonLabel="كبّر اللعبة"
          exitLabel="رجوع للصفحة"
          wide
          stageHeight="70dvh"
        >
          <GamePlayer spec={spec} />
        </FullscreenBox>
      </>
    );
  }

  return (
    <>
      <div className="head"><span className="dot">أ</span><span className="brand">ألعاب الدرس</span><Link href="/home" className="chip">رجوع</Link></div>
      <div className="body">
        <PageHead title="ألعاب من محتواك" sub="اختار نوع اللعبة، الصق محتواك، وابعت اللينك للطلاب." />

        <div className="quick-row">
          <Link href="/games/cards" className="quick">
            <span className="quick-ic" style={{ background: '#B9326314', color: '#B93263' }}>{ART.cards}</span>
            <span className="quick-t"><b>كروت الدرس</b><i>لوحة بمستويات ونقط</i></span>
          </Link>
          <Link href="/games/library" className="quick">
            <span className="quick-ic" style={{ background: '#0E7C7B14', color: '#0E7C7B' }}>{ART.tap}</span>
            <span className="quick-t"><b>مكتبة الألعاب</b><i>محتوى جاهز لكل مادة</i></span>
          </Link>
          <Link href="/games/quizshow" className="quick">
            <span className="quick-ic" style={{ background: '#2B5FA814', color: '#2B5FA8' }}>{ART.words}</span>
            <span className="quick-t"><b>مسابقة الفصل</b><i>لوحة فئات وفرق</i></span>
          </Link>
          <Link href="/games/crossword" className="quick">
            <span className="quick-ic" style={{ background: '#8A530014', color: '#8A5300' }}>{ART.build}</span>
            <span className="quick-t"><b>كلمات متقاطعة</b><i>شبكة من درسك</i></span>
          </Link>
        </div>

        <div className="card mb12">
          <div className="h fs15 mb8">محتوى جاهز</div>
          <p className="fs12 muted" style={{ marginTop: 0, lineHeight: 2 }}>
            مكتبة فيها محتوى لكل مادة تشغّلها على طول، أو استورد أسئلتك من ملف إكسل (xlsx)، أو هات أسئلة من امتحان/لعبة محفوظة في أعمالك.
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
          <div className="gtiles">
            {Object.entries(MECHANICS).filter(([k]) => k !== 'quiz').map(([k, v]) => (
              <button
                key={k}
                type="button"
                className={`gtile ${mechanic === k ? 'on' : ''}`}
                onClick={() => setMechanic(k)}
                aria-pressed={mechanic === k}
              >
                <span className="gtile-art" style={{ background: `${ACC[k] || '#B93263'}14`, color: ACC[k] || '#B93263' }}>{ART[k]}</span>
                <span className="gtile-nm">{v.label}</span>
                <span className="gtile-hi">{v.hint}</span>
                <span className="gtile-on-dot" />
              </button>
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
          {pasteErrors.length > 0 && (
            <div className="err" style={{ marginTop: 8 }}>
              <b>{pasteErrors.length} سطر محتاج تصليح:</b>
              <ul style={{ paddingInlineStart: 18, margin: '6px 0 0' }}>
                {pasteErrors.slice(0, 5).map((e, i) => <li key={i}>السطر {e.line}: {e.message}</li>)}
              </ul>
            </div>
          )}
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

        {mechanic === 'cards' && (
          <div className="field">
            <label className="label">لوحة الكروت</label>
            <div className="chips" style={{ marginBottom: 8 }}>
              {[5, 10, 15, 20, 25, 30].map((n) => (
                <button key={n} type="button" className={`chip ${count === n ? 'on' : ''}`} onClick={() => setCount(n)}>{ar(n)} كرت</button>
              ))}
            </div>
            <div className="chips">
              {[2, 3, 4].map((c) => (
                <button key={c} type="button" className={`chip ${cols === c ? 'on' : ''}`} onClick={() => setCols(c)}>{ar(c)} أعمدة</button>
              ))}
            </div>
            <div className="chips" style={{ marginTop: 8 }}>
              <span className="chip ghost">من مستوى</span>
              {[5, 10, 15, 20, 25, 30].map((n) => (
                <button key={`mn${n}`} type="button" className={`chip ${levelMin === n ? 'on' : ''}`}
                  onClick={() => { setLevelMin(n); if (n >= levelMax) setLevelMax(Math.min(30, n + 5)); }}>{ar(n)}</button>
              ))}
            </div>
            <div className="chips" style={{ marginTop: 6 }}>
              <span className="chip ghost">لأعلى مستوى</span>
              {[5, 10, 15, 20, 25, 30].map((n) => (
                <button key={`mx${n}`} type="button" className={`chip ${levelMax === n ? 'on' : ''}`}
                  onClick={() => { setLevelMax(n); if (n <= levelMin) setLevelMin(Math.max(5, n - 5)); }}>{ar(n)}</button>
              ))}
            </div>
            <div style={{ marginTop: 10 }}>
              <Link href="/games/cards" className="btn sm ghost">افتح استوديو الكروت (رينج ومعاينة ولينك)</Link>
            </div>
            <div className="chips" style={{ marginTop: 8 }}>
              {[['off', 'بلا رهان'], ['choice', 'رهان باختيار'], ['full', 'رهان كامل']].map(([v, label]) => (
                <button key={v} type="button" className={`chip ${bet === v ? 'on' : ''}`} onClick={() => setBet(v)}>{label}</button>
              ))}
            </div>
            <span className="help">كل كرت نقاطه = مستواه (٥ ← ٥ نقط، ٣٠ ← ٣٠ نقطة)، والمستويات بتتوزّع بالتساوي. الرهان: الفريق يخاطر قبل كشف الإجابة، صح بياخد الرهان وغلط بيخصمه (مابينزلش تحت الصفر).</span>
          </div>
        )}

        {mechanic === 'words' && (
          <div className="field">
            <label className="label">ألعاب الكلمات</label>
            <div className="chips">
              {[['all', 'التلاتة مع بعض'], ['search', 'بحث عن الكلمة'], ['guess', 'خمّن الكلمة'], ['crossword', 'كلمات متقاطعة']].map(([v, label]) => (
                <button key={v} type="button" className={`chip ${wordMode === v ? 'on' : ''}`} onClick={() => setWordMode(v)}>{label}</button>
              ))}
            </div>
            <span className="help">الكلمة بتتاخد من إجابة السؤال والتعريف من نص السؤال. المتقاطعة بتبني شبكة تقاطعات حقيقية.</span>
          </div>
        )}

        {mechanic === 'quiz' && (
          <div className="field">
            <label className="label">لوحة المسابقات</label>
            <div className="chips" style={{ marginBottom: 8 }}>
              {[3, 4, 5, 6].map((n) => (
                <button key={n} type="button" className={`chip ${cats === n ? 'on' : ''}`} onClick={() => setCats(n)}>{ar(n)} فئات</button>
              ))}
            </div>
            <div className="chips">
              {[2, 3, 4, 5].map((n) => (
                <button key={n} type="button" className={`chip ${rows === n ? 'on' : ''}`} onClick={() => setRows(n)}>{ar(n)} صفوف</button>
              ))}
            </div>
            <span className="help">كل خلية سؤال بقيمة متصاعدة، وفيها خليتين مضاعفة ×٢. الفريق يختار خلية والمعلم يقرأ ويكشف.</span>
          </div>
        )}

        {mechanic === 'escape' && (
          <div className="field">
            <label className="label">غرفة الهروب</label>
            <div className="chips" style={{ marginBottom: 8 }}>
              {[3, 4, 5, 6].map((n) => (
                <button key={n} type="button" className={`chip ${locks === n ? 'on' : ''}`} onClick={() => setLocks(n)}>{ar(n)} أقفال</button>
              ))}
            </div>
            <div className="chips" style={{ marginBottom: 8 }}>
              {[5, 6, 8, 10].map((n) => (
                <button key={n} type="button" className={`chip ${minutes === n ? 'on' : ''}`} onClick={() => setMinutes(n)}>{ar(n)} دقايق</button>
              ))}
            </div>
            <div className="chips">
              {[0, 1, 3].map((n) => (
                <button key={n} type="button" className={`chip ${hints === n ? 'on' : ''}`} onClick={() => setHints(n)}>{n === 0 ? 'بلا تلميحات' : `${ar(n)} تلميحات`}</button>
              ))}
            </div>
            <span className="help">كل قفل سؤال، والإجابة الصح بتكشف رقم من كود الخروج. أول اختيار في السطر هو الصح.</span>
          </div>
        )}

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
