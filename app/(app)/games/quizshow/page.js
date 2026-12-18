'use client';
import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { GAME_PACKS } from '@/lib/games/library';
import { buildShowHtml, SHOW_TEAM_COLORS } from '@/lib/games/gameshow-html';
import { parseBoard, showSpec } from '@/lib/games/studio';
import { ar } from '@/lib/format';

// ===========================================================
// استوديو برنامج المسابقات — كله بالكود، صفر استدعاءات موديل.
// المعلم بيكتب فئاته وأسئلته (أو يملاها من مكتبة الألعاب أو من عمل محفوظ)،
// واللوحة بتتبني هنا في المتصفح من نفس الباني اللي بيستخدمه باقي التطبيق:
// فرق بأسماء وألوان، خلايا ١٠٠ → ٥٠٠، خلية مضاعفة، مؤقّت، سكور بورد،
// وشاشة فايز — وبتشتغل أوفلاين على البروجيكتور.
// ===========================================================

const TEAM_DEFAULT = ['الفريق الأول', 'الفريق الثاني', 'الفريق الثالث', 'الفريق الرابع'];

function fillFromPack(pack) {
  const lines = [];
  const groups = new Map();
  for (const m of pack.mcq || []) {
    const cat = pack.subject;
    if (!groups.has(cat)) groups.set(cat, []);
    groups.get(cat).push(`${cat} | ${m.q} | ${m.answer}`);
  }
  for (const [l, r] of (pack.pairs || []).slice(0, 5)) {
    const cat = `${pack.subject} — مصطلحات`;
    if (!groups.has(cat)) groups.set(cat, []);
    groups.get(cat).push(`${cat} | ${l} = ؟ | ${r}`);
  }
  for (const arr of groups.values()) lines.push(...arr);
  return lines.join('\n');
}

export default function QuizShowStudio() {
  const [title, setTitle] = useState('مسابقة الفصل');
  const [text, setText] = useState('');
  const [teams, setTeams] = useState(TEAM_DEFAULT.slice(0, 4));
  const [timerSec, setTimerSec] = useState(0);
  const [wrongPolicy, setWrongPolicy] = useState('zero');
  const [doubleTiles, setDoubleTiles] = useState(1);
  const [show, setShow] = useState(null); // { html }
  const frame = useRef(null);

  const cats = useMemo(() => parseBoard(text), [text]);
  const total = cats.reduce((s, c) => s + c.questions.length, 0);
  const cleanTeams = teams.map((t) => t.trim()).filter(Boolean);

  function build() {
    const html = buildShowHtml(showSpec({
      title, categories: cats, teams: cleanTeams, timerSec, wrongPolicy, doubleTiles,
    }), {});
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
          <span className="brand">{title || 'مسابقة الفصل'}</span>
          <button className="chip" type="button" onClick={fullscreen}>ملء الشاشة</button>
        </div>
        <div className="body" style={{ padding: 0 }}>
          <iframe
            ref={frame}
            title={title || 'مسابقة الفصل'}
            srcDoc={show.html}
            style={{ width: '100%', height: 'calc(100dvh - 64px)', border: 0, background: '#120E14', display: 'block' }}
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
        <span className="brand">مسابقة الفصل</span>
        <Link href="/games" className="chip">رجوع</Link>
      </div>
      <div className="body">
        <div className="card mb12">
          <div className="h mb8">لوحة فئات ودرجات — على البروجيكتور</div>
          <p className="fs12 muted" style={{ lineHeight: 2, marginTop: 0 }}>
            فئات في العرض، خلايا بدرجات ١٠٠ → ٥٠٠، فرق بأسمائها وألوانها، سكور بورد بيتحدّث لوحده،
            ومؤقّت اختياري لكل سؤال. كل حاجة بتتبني هنا من غير أي اتصال بالسيرفر ولا بالموديل.
          </p>

          <div className="field">
            <label className="label" htmlFor="qs-title">عنوان المسابقة</label>
            <input id="qs-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>

          <div className="field">
            <label className="label">الفرق ({ar(cleanTeams.length)} فرق، من ٢ لـ٦)</label>
            <div style={{ display: 'grid', gap: 8 }}>
              {teams.map((t, i) => (
                <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span style={{ width: 12, height: 12, borderRadius: 999, background: SHOW_TEAM_COLORS[i % SHOW_TEAM_COLORS.length], flex: '0 0 auto' }} />
                  <input
                    className="input"
                    value={t}
                    aria-label={`اسم الفريق ${i + 1}`}
                    onChange={(e) => setTeams(teams.map((x, j) => (j === i ? e.target.value : x)))}
                  />
                  {teams.length > 2 && (
                    <button className="chip" type="button" onClick={() => setTeams(teams.filter((_, j) => j !== i))}>شيل</button>
                  )}
                </div>
              ))}
              {teams.length < 6 && (
                <button className="chip" type="button" onClick={() => setTeams([...teams, TEAM_DEFAULT[teams.length] || `فريق ${ar(teams.length + 1)}`])}>
                  + فريق
                </button>
              )}
            </div>
          </div>

          <div className="field">
            <label className="label" htmlFor="qs-text">الأسئلة — سطر لكل سؤال</label>
            <textarea id="qs-text" className="textarea" rows={9} value={text} onChange={(e) => setText(e.target.value)}
              placeholder={'الفئة | السؤال | الإجابة\nرياضيات | ١/٢ = ؟ | ٠٫٥\nعلوم | أقرب كوكب للشمس؟ | عطارد'} />
            <span className="help">
              {cats.length
                ? `${ar(cats.length)} فئة · ${ar(total)} سؤال · الدرجات بتتوزّع ١٠٠ / ٢٠٠ / ٣٠٠ / ٤٠٠ / ٥٠٠`
                : 'الصيغة: الفئة | السؤال | الإجابة'}
            </span>
          </div>

          <div className="field">
            <label className="label" htmlFor="qs-pack">أو املا اللوحة من مكتبة الألعاب</label>
            <select id="qs-pack" className="input" defaultValue="" onChange={(e) => {
              const pack = GAME_PACKS.find((p) => p.id === e.target.value);
              if (pack) { setText(fillFromPack(pack)); setTitle(`مسابقة ${pack.subject} — ${pack.title}`); }
              e.target.value = '';
            }}>
              <option value="">اختار مادة…</option>
              {GAME_PACKS.map((p) => <option key={p.id} value={p.id}>{p.subject} — {p.title}</option>)}
            </select>
          </div>

          <div className="chips" style={{ marginTop: 6 }}>
            <label className="help" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              مؤقّت لكل سؤال
              <select className="select" value={timerSec} onChange={(e) => setTimerSec(Number(e.target.value))} style={{ width: 110 }}>
                <option value={0}>بدون</option>
                <option value={15}>١٥ ثانية</option>
                <option value={30}>٣٠ ثانية</option>
                <option value={45}>٤٥ ثانية</option>
                <option value={60}>٦٠ ثانية</option>
              </select>
            </label>
            <label className="help" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              لو الفريق غلط
              <select className="select" value={wrongPolicy} onChange={(e) => setWrongPolicy(e.target.value)} style={{ width: 150 }}>
                <option value="zero">مفيش نقاط</option>
                <option value="minus">خصم القيمة</option>
                <option value="steal">الفريق اللي بعده ياخدها</option>
              </select>
            </label>
            <label className="help" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              خلايا مضاعفة ×٢
              <select className="select" value={doubleTiles} onChange={(e) => setDoubleTiles(Number(e.target.value))} style={{ width: 90 }}>
                <option value={0}>بدون</option>
                <option value={1}>١</option>
                <option value={2}>٢</option>
                <option value={3}>٣</option>
              </select>
            </label>
          </div>

          <button className="btn" type="button" style={{ marginTop: 12 }} onClick={build} disabled={!cats.length || !cleanTeams.length}>
            {cats.length ? 'افتح اللوحة' : 'اكتب الأسئلة الأول'}
          </button>
          <p className="help" style={{ marginTop: 8 }}>
            على البروجيكتور: مسافة = اعرض الإجابة، Enter = الفريق جاوب صح، Backspace = غلط، F = اعرض النتيجة.
          </p>
        </div>
      </div>
    </>
  );
}
