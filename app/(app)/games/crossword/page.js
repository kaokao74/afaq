'use client';
import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { GAME_PACKS } from '@/lib/games/library';
import { buildWordsHtml, buildCrossword, normalizeWords } from '@/lib/games/words-html';
import { parseClues, crosswordSpec } from '@/lib/games/studio';
import { ar } from '@/lib/format';

// ===========================================================
// استوديو الكلمات المتقاطعة — بالكود، صفر استدعاءات موديل.
// المعلم بيكتب كلماته ومفاتيحها (أو ياخدها من مكتبة الألعاب)، والشبكة
// بتتبني هنا في المتصفح من نفس باني ألعاب الكلمات: أفقي ورأسي على حروف
// مشتركة، كتابة أو ضغط، تحقق وتلميح، و«اعرض الحل» — وتشتغل أوفلاين.
// ===========================================================

function fillFromPack(pack) {
  return (pack.pairs || []).slice(0, 10).map(([term, meaning]) => `${term} | ${meaning}`).join('\n');
}

export default function CrosswordStudio() {
  const [title, setTitle] = useState('الكلمات المتقاطعة');
  const [text, setText] = useState('');
  const [gridSize, setGridSize] = useState(15);
  const [show, setShow] = useState(null);
  const frame = useRef(null);

  const words = useMemo(() => parseClues(text), [text]);
  const preview = useMemo(() => {
    if (words.length < 3) return null;
    const normalized = normalizeWords({ words });
    const cross = buildCrossword(normalized, Number(gridSize) || 15);
    return { placed: cross.placed.length, total: normalized.length };
  }, [words, gridSize]);

  function build() {
    const html = buildWordsHtml(crosswordSpec({ title, words, gridSize }), {});
    setShow({ html });
  }

  function fullscreen() {
    const el = frame.current;
    if (!el) return;
    const doc = el.contentDocument;
    if (doc && doc.documentElement.requestFullscreen) doc.documentElement.requestFullscreen();
    else if (el.requestFullscreen) el.requestFullscreen();
  }

  if (show) {
    return (
      <>
        <div className="head">
          <button className="chip" type="button" onClick={() => setShow(null)}>رجوع للتعديل</button>
          <span className="brand">{title || 'الكلمات المتقاطعة'}</span>
          <button className="chip" type="button" onClick={fullscreen}>ملء الشاشة</button>
        </div>
        <div className="body" style={{ padding: 0 }}>
          <iframe
            ref={frame}
            title={title || 'الكلمات المتقاطعة'}
            srcDoc={show.html}
            style={{ width: '100%', height: 'calc(100dvh - 64px)', border: 0, background: '#FDF2F6', display: 'block' }}
            sandbox="allow-scripts allow-same-origin allow-fullscreen"
          />
        </div>
      </>
    );
  }

  return (
    <>
      <div className="head">
        <Link href="/games" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">الكلمات المتقاطعة</span>
        <Link href="/games" className="chip">رجوع</Link>
      </div>
      <div className="body">
        <div className="card mb12">
          <div className="h mb8">شبكة من كلماتك</div>
          <p className="fs12 muted" style={{ lineHeight: 2, marginTop: 0 }}>
            اكتب الكلمة ومفتاحها، والشبكة بتتبني هنا في المتصفح: الكلمات بتتقاطع على حروف مشتركة،
            فيه أفقي ورأسي، تكتب أو تضغط الحروف، تحقق، تلميح، و«اعرض الحل». أوفلاين بالكامل.
          </p>

          <div className="field">
            <label className="label" htmlFor="cw-title">العنوان</label>
            <input id="cw-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>

          <div className="field">
            <label className="label" htmlFor="cw-text">الكلمات والمفاتيح — سطر لكل كلمة</label>
            <textarea id="cw-text" className="textarea" rows={9} value={text} onChange={(e) => setText(e.target.value)}
              placeholder={'الكلمة | المفتاح\nالبسط | الرقم اللي فوق في الكسر\nالمقام | الرقم اللي تحت في الكسر\nالمحيط | مجموع أطوال الأضلاع'} />
            <span className="help">
              {words.length
                ? `${ar(words.length)} كلمة${preview ? ` · دخل منهم ${ar(preview.placed)} في الشبكة` : ''}`
                : 'الصيغة: الكلمة | المفتاح (المفتاح اختياري بس مفيد)'}
            </span>
          </div>

          <div className="field">
            <label className="label" htmlFor="cw-pack">أو خد كلمات من مكتبة الألعاب</label>
            <select id="cw-pack" className="input" defaultValue="" onChange={(e) => {
              const pack = GAME_PACKS.find((p) => p.id === e.target.value);
              if (pack) { setText(fillFromPack(pack)); setTitle(`متقاطعة ${pack.subject} — ${pack.title}`); }
              e.target.value = '';
            }}>
              <option value="">اختار مادة…</option>
              {GAME_PACKS.map((p) => <option key={p.id} value={p.id}>{p.subject} — {p.title}</option>)}
            </select>
          </div>

          <div className="field">
            <label className="label" htmlFor="cw-size">حجم الشبكة</label>
            <select id="cw-size" className="select" value={gridSize} onChange={(e) => setGridSize(Number(e.target.value))}>
              <option value={13}>١٣ × ١٣</option>
              <option value={15}>١٥ × ١٥</option>
              <option value={17}>١٧ × ١٧</option>
            </select>
          </div>

          <button className="btn" type="button" onClick={build} disabled={words.length < 3}>
            {words.length < 3 ? 'اكتب ٣ كلمات على الأقل' : 'افتح الشبكة'}
          </button>
        </div>
      </div>
    </>
  );
}
