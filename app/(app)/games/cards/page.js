'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import PageHead from '@/components/PageHead';
import LessonCards from '@/components/LessonCards';
import { parsePaste } from '@/lib/games/paste';
import { buildDeck, CARD_COUNTS, CARD_COLS, LEVEL_MIN, LEVEL_MAX } from '@/lib/games/cards';
import { GAME_PACKS } from '@/lib/games/library';
import { ar } from '@/lib/format';

// ===========================================================
// استوديو كروت الدرس — المعلم بيحدد الكروت والرينج والأعمدة،
// بيشوف اللوحة بتتبني قدامه، وبياخد لينك الطالب.
// ===========================================================

const LEVELS = [5, 10, 15, 20, 25, 30];
const DEMO_TEXT = `ما اسم الجسم الذي يصدر الضوء بنفسه؟ | جسم مضيء | الجسم اللي بيولّد ضوّ بنفسه
انكسار الضوء | تغيّر اتجاه الضوء بين وسطين شفافين | بيحصل في العدسة والمية
الموقع الفلكي للوطن العربي | بين دائرتي عرض ٢٢° و٣٧° شمالًا | خط الاستواء هو الصفر
خطوط الطول | خطوط وهمية بين القطبين | عددها ٣٦٠
دوائر العرض | دوائر موازية لخط الاستواء | عددها ١٨٠
مدار السرطان | دائرة عرض ٢٣٫٥° شمالًا | في النصف الشمالي`;

export default function CardsStudio() {
  const [title, setTitle] = useState('كروت الدرس');
  const [text, setText] = useState(DEMO_TEXT);
  const [count, setCount] = useState(15);
  const [levelMin, setLevelMin] = useState(LEVEL_MIN);
  const [levelMax, setLevelMax] = useState(LEVEL_MAX);
  const [cols, setCols] = useState(2);
  const [timer, setTimer] = useState(0);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [made, setMade] = useState(null);
  const [pack, setPack] = useState('');

  const parsed = useMemo(() => parsePaste(text, 'cards'), [text]);
  const spec = useMemo(() => ({
    title: title || 'كروت الدرس',
    mechanic: 'cards',
    settings: { count, cols, levelMin, levelMax, timer, pointsMode: 'level' },
    items: parsed.items,
  }), [title, count, cols, levelMin, levelMax, timer, parsed.items]);
  const deck = useMemo(() => buildDeck(spec), [spec]);

  function fillFromPack(id) {
    setPack(id);
    const p = GAME_PACKS.find((x) => x.id === id);
    if (!p) return;
    const lines = (p.mcq || []).map((m) => `${m.q} | ${m.answer}`);
    if (lines.length) setText(lines.join('\n'));
  }

  function setMin(v) {
    setLevelMin(v);
    if (v >= levelMax) setLevelMax(Math.min(LEVEL_MAX, v + 5));
  }
  function setMax(v) {
    setLevelMax(v);
    if (v <= levelMin) setLevelMin(Math.max(LEVEL_MIN, v - 5));
  }

  async function save() {
    setBusy(true); setError(''); setMade(null);
    try {
      const res = await fetch('/api/games', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...spec, subject: 'دراسات اجتماعية', grade: 'السادس الابتدائي' }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.action ? `${d.error} — ${d.action}` : (d.error || 'ماحصلش حفظ اللعبة.'));
      setMade(d);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (preview) {
    return (
      <>
        <div className="head">
          <button className="chip" type="button" onClick={() => setPreview(false)}>رجوع للتعديل</button>
          <span className="brand">معاينة كروت الدرس</span>
        </div>
        <div className="body">
          <LessonCards key={`${count}-${levelMin}-${levelMax}-${cols}-${timer}`} spec={spec} embedded />
        </div>
      </>
    );
  }

  return (
    <>
      <div className="head">
        <span className="dot">أ</span>
        <span className="brand">كروت الدرس</span>
        <Link href="/games" className="chip">كل الألعاب</Link>
      </div>
      <div className="body">
        <PageHead title="كروت الدرس" sub="لوحة كروت بمستويات: الطالب بيفتح كرت ويجاوب، والنقط قد مستوى الكرت." />

        <div className="card mb12">
          <div className="row-between mb8">
            <div className="h fs15">المحتوى</div>
            <span className="chip ghost">{ar(parsed.items.length)} كرت جاهز</span>
          </div>
          <div className="field" style={{ marginTop: 0 }}>
            <label className="label">اسم اللعبة</label>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثال: كروت درس الموقع الفلكي" />
          </div>
          <div className="field">
            <label className="label">سطر لكل كرت: السؤال | الإجابة | تلميح (اختياري)</label>
            <textarea className="textarea" rows={8} value={text} onChange={(e) => setText(e.target.value)} />
            <span className="help">الاختيارات بتتولّد تلقائيًا من إجابات باقي الكروت، فبتطلع من نفس الدرس.</span>
          </div>
          <div className="chips">
            <span className="chip ghost">املا من مكتبة الألعاب:</span>
            {GAME_PACKS.slice(0, 5).map((p) => (
              <button key={p.id} type="button" className={`chip ${pack === p.id ? 'on' : ''}`} onClick={() => fillFromPack(p.id)}>{p.subject}</button>
            ))}
          </div>
          {parsed.errors.length > 0 && (
            <div className="err mt12">
              <b>{ar(parsed.errors.length)} سطر محتاج تصليح:</b>
              <ul style={{ paddingInlineStart: 18, margin: '6px 0 0' }}>
                {parsed.errors.slice(0, 4).map((e, i) => <li key={i}>السطر {ar(e.line)}: {e.message}</li>)}
              </ul>
            </div>
          )}
        </div>

        <div className="card mb12">
          <div className="h fs15 mb8">اللوحة</div>
          <div className="field" style={{ marginTop: 0 }}>
            <label className="label">عدد الكروت</label>
            <div className="chips">
              {CARD_COUNTS.map((n) => (
                <button key={n} type="button" className={`chip ${count === n ? 'on' : ''}`} onClick={() => setCount(n)}>{ar(n)} كرت</button>
              ))}
            </div>
          </div>
          <div className="field">
            <label className="label">الرينج — من مستوى {ar(levelMin)} لأعلى مستوى {ar(levelMax)}</label>
            <div className="chips" style={{ marginBottom: 8 }}>
              {LEVELS.map((n) => (
                <button key={`mn${n}`} type="button" className={`chip ${levelMin === n ? 'on' : ''}`} onClick={() => setMin(n)}>{ar(n)}</button>
              ))}
            </div>
            <div className="chips">
              {LEVELS.map((n) => (
                <button key={`mx${n}`} type="button" className={`chip ${levelMax === n ? 'on' : ''}`} onClick={() => setMax(n)}>{ar(n)}</button>
              ))}
            </div>
            <span className="help">٥ = الأسهل، ٣٠ = الأصعب. النقط بتتحسب بالمستوى: كرت ٥ بخمس نقط، وكرت ٣٠ بثلاثين.</span>
          </div>
          <div className="field">
            <label className="label">عدد الأعمدة</label>
            <div className="chips">
              {CARD_COLS.map((n) => (
                <button key={n} type="button" className={`chip ${cols === n ? 'on' : ''}`} onClick={() => setCols(n)}>{ar(n)} أعمدة</button>
              ))}
            </div>
          </div>
          <div className="field">
            <label className="label">مؤقّت الكرت</label>
            <div className="chips">
              {[0, 15, 30, 45].map((n) => (
                <button key={n} type="button" className={`chip ${timer === n ? 'on' : ''}`} onClick={() => setTimer(n)}>{n === 0 ? 'بدون' : `${ar(n)} ثانية`}</button>
              ))}
            </div>
          </div>
        </div>

        <div className="card mb12">
          <div className="row-between mb8">
            <div className="h fs15">اللوحة اللي هتتفتح للطالب</div>
            <span className="chip ghost">{ar(deck.cards.length)} كرت · {ar(deck.cards.reduce((s, c) => s + c.points, 0))} نقطة</span>
          </div>
          <div className="cards-mini">
            {deck.cards.map((c) => (
              <span key={c.id} className="cards-mini-t">{ar(c.level)}<i>{ar(c.points)}</i></span>
            ))}
          </div>
        </div>

        {error && <div className="err mb12">{error}</div>}

        {made && (
          <div className="ok mb12">
            اللعبة جاهزة. لينك الطلاب: <b className="ltr" style={{ display: 'inline-block' }}>{typeof window !== 'undefined' ? window.location.origin : ''}{made.playPath}</b>
            <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <a className="btn sm" href={made.playPath} target="_blank" rel="noreferrer">افتح اللعبة</a>
              <button className="btn sm ghost" type="button" onClick={() => navigator.clipboard?.writeText(`${window.location.origin}${made.playPath}`)}>انسخ اللينك</button>
              <img src={`/api/share/qr?t=${encodeURIComponent((typeof window !== 'undefined' ? window.location.origin : '') + made.playPath)}`} alt="QR" width="110" height="110" style={{ borderRadius: 10, border: '1px solid var(--line)' }} />
            </div>
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', paddingBottom: 18 }}>
          <button className="btn ghost" type="button" onClick={() => setPreview(true)} disabled={!deck.cards.length}>جرّبها زي الطالب</button>
          <button className="btn" type="button" onClick={save} disabled={busy || deck.cards.length < 2}>{busy ? 'بيحفظ…' : 'اعمل اللعبة وابعت اللينك'}</button>
        </div>
      </div>
    </>
  );
}
