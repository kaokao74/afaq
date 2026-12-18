'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { buildRound, isCorrect, shuffle, THEMES, MECHANICS } from '@/lib/games/schema';
import { ar } from '@/lib/format';
import { bidiDeep } from '@/lib/bidi';
import SpeakButton from '@/components/SpeakButton';
import LessonCards from '@/components/LessonCards';
import LessonRound from '@/components/LessonRound';
import RaceGame3D from '@/components/RaceGame3D';
import SpaceGame3D from '@/components/SpaceGame3D';
import JumpGame3D from '@/components/JumpGame3D';
import MapGame3D from '@/components/MapGame3D';
import EscapeGame3D from '@/components/EscapeGame3D';
import TowerGame3D from '@/components/TowerGame3D';
import { normalizeTeams, emptyScores, addPoints, nextTurn, winnerLabel, pointsFor } from '@/lib/games/teams';

// ===========================================================
// مشغّل الألعاب — بيشتغل على نفس سكيما العناصر لكل الميكانيكيات
// ===========================================================
const T = {
  ar: {
    start: 'يلا نبدأ', q: 'سؤال', pair: 'زوج', perItem: 'ثانية لكل واحد', noTimer: 'من غير مؤقّت',
    great: 'ممتاز!', good: 'كويس، كمّل', need: 'محتاج مراجعة', of: 'من', points: 'نقاط',
    doneIn: 'خلصت في', seconds: 'ثانية', percent: 'النسبة', review: 'راجع دول', right: 'الصح',
    again: 'العّب تاني', ok: 'صح ✓', bad: 'غلط ✗', lang: 'EN',
  },
  en: {
    start: "Let's start", q: 'question', pair: 'pair', perItem: 'seconds each', noTimer: 'no timer',
    great: 'Excellent!', good: 'Good, keep going', need: 'Needs review', of: 'of', points: 'Score',
    doneIn: 'Finished in', seconds: 'seconds', percent: 'Accuracy', review: 'Review these', right: 'Answer',
    again: 'Play again', ok: 'Correct ✓', bad: 'Wrong ✗', lang: 'ع',
  },
};
const MECH_EN = { tap: 'Pick the right answer', quiz: 'Quiz', match: 'Match', memory: 'Memory', sort: 'Sort', order: 'Order', build: 'Build', tf: 'True or false' };

export default function GamePlayer({ spec, onFinish, onAnswer, autoStart = false, lang: initialLang = 'ar' }) {
  const [lang, setLang] = useState(initialLang);
  // وضع العرض: شاشة كاملة وخط كبير للمعلم قدام الفصل
  const [proj, setProj] = useState(false);
  const t = T[lang] || T.ar;
  const num = (v) => (lang === 'en' ? String(v) : ar(v));
  const round = useMemo(() => buildRound(bidiDeep(spec || {})), [spec]);
  const theme = THEMES[round.settings.theme] || THEMES.pink;
  const mechanic = round.mechanic || 'tap';

  // وضع الفرق: لو اللعبة اتبنت بفرق، السكور بيتحسب لكل فريق والدور بيلف
  const teams = useMemo(() => (round.settings.teams && round.settings.teams.length ? normalizeTeams(round.settings.teams) : []), [round.settings.teams]);
  const teamMode = teams.length > 0;
  const [scores, setScores] = useState(() => emptyScores(teams));
  const [turn, setTurn] = useState(0);
  const [boardRound, setBoardRound] = useState(0);
  const [phase, setPhase] = useState(autoStart ? 'play' : 'intro'); // intro | play | done
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [wrong, setWrong] = useState([]);
  const [left, setLeft] = useState(Number(round.settings.timer) || 0);
  const [locked, setLocked] = useState(false);
  const [feedback, setFeedback] = useState(null); // 'ok' | 'bad'
  const startedAt = useRef(Date.now());
  const wrapRef = useRef(null);

  const items = round.items;
  const current = items[idx];

  // المؤقّت
  useEffect(() => {
    if (phase !== 'play' || !round.settings.timer) return;
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((v) => v - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, left, round.settings.timer]);

  useEffect(() => {
    if (phase === 'play' && round.settings.timer && left === 0 && !locked) {
      // الوقت خلص: تتحسب غلط وتنقل
      handleResult(false, null, true);
    }
  }, [left, phase, locked]); // eslint-disable-line react-hooks/exhaustive-deps

  function resetTimer() {
    setLeft(Number(round.settings.timer) || 0);
  }

  // ألعاب اللوحة (وصّل/ذاكرة): الفريق بيلعب اللوحة كلها، والنقاط بتتحسب له،
  // وبعدها الدور للفريق اللي بعده على لوحة جديدة — وبعد آخر فريق تظهر النتيجة
  function boardDone(okCount) {
    const pts = Number(okCount) * (Number(round.settings.points) || 10);
    if (teamMode) {
      setScores((sc) => addPoints(sc, turn, pts));
      const nextRound = boardRound + 1;
      if (nextRound < teams.length) {
        setBoardRound(nextRound);
        setTurn((t) => nextTurn(t, teams.length));
        return;
      }
    }
    setScore(okCount);
    setPhase('done');
  }

  function finishNow() {
    setPhase('done');
  }

  function goFullscreen() {
    const el = wrapRef.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen();
    else if (el.requestFullscreen) el.requestFullscreen();
  }

  // اختصارات البروجيكتور: F = النتيجة، P = وضع العرض، M = ملء الشاشة
  useEffect(() => {
    function onKey(e) {
      const tag = e.target && e.target.tagName;
      if (tag && /INPUT|TEXTAREA|SELECT/i.test(tag)) return;
      if (e.key === 'f' || e.key === 'F') { e.preventDefault(); setPhase('done'); }
      else if (e.key === 'p' || e.key === 'P') { e.preventDefault(); setProj((v) => !v); }
      else if (e.key === 'm' || e.key === 'M') { e.preventDefault(); goFullscreen(); }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function start() {
    startedAt.current = Date.now();
    setPhase('play');
    setIdx(0); setScore(0); setWrong([]); setFeedback(null); setLocked(false);
    setScores(emptyScores(teams)); setTurn(0); setBoardRound(0);
    resetTimer();
  }

  function handleResult(ok, given, timedOut) {
    if (locked) return;
    setLocked(true);
    setFeedback(ok ? 'ok' : 'bad');
    if (onAnswer) {
      try { onAnswer({ ok, given, index: idx, item: current, timedOut: Boolean(timedOut) }); } catch { /* مش هنكسر اللعبة لو التسجيل فشل */ }
    }
    if (ok) setScore((s) => s + 1);
    else setWrong((w) => [...w, { item: current, given, timedOut: Boolean(timedOut) }]);
    if (teamMode) {
      if (ok) setScores((sc) => addPoints(sc, turn, pointsFor(current, round.settings)));
      setTurn((t) => nextTurn(t, teams.length));
    }

    setTimeout(() => {
      setFeedback(null);
      setLocked(false);
      if (idx + 1 >= items.length) {
        setPhase('done');
        if (onFinish) onFinish({ score: ok ? score + 1 : score, total: items.length, seconds: Math.round((Date.now() - startedAt.current) / 1000) });
      } else {
        setIdx((i) => i + 1);
        resetTimer();
      }
    }, ok ? 550 : 1100);
  }

  // كروت الدرس ليها مكوّنها الكامل: لوحة بمستويات، كرت سؤال، ونتيجة.
  // بنمرّر نفس عقد onAnswer/onFinish عشان الغرف وتقارير المعلم تشتغل زيها.
  if (mechanic === 'cards') {
    return <LessonCards spec={round} onAnswer={onAnswer} onFinish={onFinish} autoStart={autoStart} />;
  }
  // سباق المعرفة: محرك ثلاثي الأبعاد، وبرضه بنفس عقد onAnswer/onFinish
  if (mechanic === 'race') {
    return <RaceGame3D spec={round} onAnswer={onAnswer} onFinish={onFinish} autoStart={autoStart} />;
  }
  // إجابات الفضاء: نفس المحرك، والاختيار بيتم بالضرب على الكويكب
  if (mechanic === 'space') {
    return <SpaceGame3D spec={round} onAnswer={onAnswer} onFinish={onFinish} autoStart={autoStart} />;
  }
  // مغامرة القفز: منصّات جانبية وبوابات أسئلة
  if (mechanic === 'platformer') {
    return <JumpGame3D spec={round} onAnswer={onAnswer} onFinish={onFinish} autoStart={autoStart} />;
  }
  // مستكشف الخرائط: لوح خريطة وعلامات أسئلة
  if (mechanic === 'map') {
    return <MapGame3D spec={round} onAnswer={onAnswer} onFinish={onFinish} autoStart={autoStart} />;
  }
  // غرفة الهروب: أقفال على الحيطة وكل قفل سؤال
  if (mechanic === 'escape3d') {
    return <EscapeGame3D spec={round} onAnswer={onAnswer} onFinish={onFinish} autoStart={autoStart} />;
  }
  // دفاع البرج: أعداء على طريق وكل عدو سؤال
  if (mechanic === 'tower') {
    return <TowerGame3D spec={round} onAnswer={onAnswer} onFinish={onFinish} autoStart={autoStart} />;
  }
  // الألعاب السريعة (صح/خطأ، صناديق، وصّل) بنفس لغة الكروت
  if (mechanic === 'tf' || mechanic === 'sort' || mechanic === 'match') {
    return <LessonRound spec={round} onAnswer={onAnswer} onFinish={onFinish} autoStart={autoStart} />;
  }

  if (phase === 'intro') {
    return (
      <div ref={wrapRef} className={'gp' + (proj ? ' gp-proj' : '')} style={{ '--gp-accent': theme.accent, '--gp-bg': theme.bg }}>
        <div className="gp-tools" style={{ paddingInlineStart: 46 }}>
          <button className="gp-proj-btn" type="button" onClick={() => setProj(!proj)} aria-pressed={proj}>
            {proj ? 'خروج من وضع العرض' : 'وضع العرض'}
          </button>
          <button className="gp-proj-btn" type="button" onClick={goFullscreen}>ملء الشاشة</button>
          <SpeakButton text={round.title || 'لعبة الدرس'} label="اسمع" pill />
        </div>
        <div className="gp-intro">
          <button className="gp-lang" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')} aria-label="تغيير لغة اللعبة">{t.lang}</button>
          <div className="gp-kicker">{lang === 'en' ? (MECH_EN[mechanic] || 'Game') : (MECHANICS[mechanic]?.label || 'لعبة')}</div>
          <h1 className="gp-title">{round.title || 'لعبة الدرس'}</h1>
          <p className="gp-sub">
            {lang === 'en'
              ? `${items.length} ${mechanic === 'match' || mechanic === 'memory' ? (items.length > 1 ? 'pairs' : 'pair') : (items.length > 1 ? 'questions' : 'question')}`
              : `${ar(items.length)} ${mechanic === 'match' || mechanic === 'memory' ? t.pair : t.q}`}
            {round.settings.timer ? ` · ${ar(round.settings.timer)} ${t.perItem}` : ` · ${t.noTimer}`}
          </p>
          <button className="gp-btn" onClick={start}>{t.start}</button>
        </div>
      </div>
    );
  }

  if (phase === 'done') {
    const pct = Math.round((score / Math.max(items.length, 1)) * 100);
    const seconds = Math.round((Date.now() - startedAt.current) / 1000);
    const win = teamMode ? winnerLabel(teams, scores) : null;
    return (
      <div ref={wrapRef} className={'gp' + (proj ? ' gp-proj' : '')} style={{ '--gp-accent': theme.accent, '--gp-bg': theme.bg }}>
        <div className="gp-tools" style={{ paddingInlineStart: 46 }}>
          <button className="gp-proj-btn" type="button" onClick={() => setProj(!proj)} aria-pressed={proj}>
            {proj ? 'خروج من وضع العرض' : 'وضع العرض'}
          </button>
          <button className="gp-proj-btn" type="button" onClick={goFullscreen}>ملء الشاشة</button>
        </div>
        <div className="gp-done">
          {teamMode ? (
            <>
              <div className="gp-winner">{win.title}</div>
              <div className="gp-teams gp-teams-done">
                {teams.map((tm, i) => (
                  <div key={`${tm.name}-${i}`} className={'gp-team' + (win.indexes.includes(i) ? ' win' : '')} style={{ '--tc': tm.color }}>
                    <span className="gp-team-dot" />
                    <span className="gp-team-nm">{tm.name}</span>
                    <b className="gp-team-sc">{num(scores[i] || 0)}</b>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="gp-score-ring" style={{ '--pct': `${pct}%` }}>
                <div className="gp-score-in">
                  <b>{ar(score)}</b>
                  <span>من {ar(items.length)}</span>
                </div>
              </div>
              <h2 className="gp-title">{pct >= 80 ? t.great : pct >= 50 ? t.good : t.need}</h2>
            </>
          )}
          <p className="gp-sub">{t.doneIn} {num(seconds)} {t.seconds}{teamMode ? '' : ` · ${t.percent} ${num(pct)}%`}</p>

          {wrong.length > 0 && (
            <div className="gp-review">
              <div className="gp-review-title">{t.review}</div>
              {wrong.map((w, i) => (
                <div key={i} className="gp-review-row">
                  <div className="gp-review-q">{w.item.prompt}</div>
                  <div className="gp-review-a">
                    {t.right}: {w.item.options?.find((o) => o.correct)?.label || w.item.answer || w.item.steps?.join(' ← ')}
                  </div>
                </div>
              ))}
            </div>
          )}

          <button className="gp-btn" onClick={start}>{t.again}</button>
        </div>
      </div>
    );
  }

  const timerPct = round.settings.timer ? Math.max(0, (left / round.settings.timer) * 100) : 100;

  return (
    <div ref={wrapRef} className={'gp' + (proj ? ' gp-proj' : '')} style={{ '--gp-accent': theme.accent, '--gp-bg': theme.bg }}>
      <div className="gp-tools" style={{ paddingInlineStart: 46 }}>
        <button className="gp-proj-btn" type="button" onClick={() => setProj(!proj)} aria-pressed={proj}>
          {proj ? 'خروج من وضع العرض' : 'وضع العرض'}
        </button>
        <SpeakButton text={current?.prompt || round.title || ''} label="اسمع السؤال" pill />
      </div>
      {teamMode && (
        <div className="gp-teams" role="status" aria-label="نتايج الفرق">
          {teams.map((tm, i) => (
            <div key={`${tm.name}-${i}`} className={'gp-team' + (i === turn ? ' on' : '')} style={{ '--tc': tm.color }}>
              <span className="gp-team-dot" />
              <span className="gp-team-nm">{tm.name}</span>
              <b className="gp-team-sc">{num(scores[i] || 0)}</b>
            </div>
          ))}
          <span className="gp-team-hint">دور: {teams[turn]?.name}</span>
        </div>
      )}
      <div className="gp-bar">
        <div className="gp-progress"><i style={{ width: `${((idx + (locked ? 1 : 0)) / items.length) * 100}%` }} /></div>
        <div className="gp-stats">
          <span className="gp-chip">{num(idx + 1)} {t.of} {num(items.length)}</span>
          <span className="gp-chip">{t.points}: {num(score)}</span>
          {round.settings.timer ? <span className={'gp-chip' + (left <= 5 ? ' warn' : '')}>{num(left)}{lang === 'en' ? 's' : 'ث'}</span> : null}
        </div>
      </div>
      <button className="gp-lang gp-lang-play" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')} aria-label="تغيير لغة اللعبة">{t.lang}</button>
      {round.settings.timer ? <div className="gp-timer"><i style={{ width: `${timerPct}%` }} /></div> : null}

      {feedback && (
        <div className={'gp-toast ' + feedback} role="status">
          {feedback === 'ok' ? t.ok : t.bad}
        </div>
      )}
      <div className={'gp-stage' + (feedback ? ' fb-' + feedback : '')}>
        {mechanic === 'tap' || mechanic === 'quiz' ? (
          <TapGame item={current} locked={locked} onAnswer={(ok, given) => handleResult(ok, given)} />
        ) : mechanic === 'tf' ? (
          <TrueFalseGame item={current} locked={locked} onAnswer={(ok, given) => handleResult(ok, given)} />
        ) : mechanic === 'match' ? (
          <MatchGame key={`m${boardRound}`} round={round} onFinish={(okCount) => boardDone(okCount)} />
        ) : mechanic === 'sort' ? (
          <SortGame item={current} bins={round.bins || []} locked={locked} onAnswer={(ok, given) => handleResult(ok, given)} />
        ) : mechanic === 'order' ? (
          <OrderGame item={current} locked={locked} onAnswer={(ok, given) => handleResult(ok, given)} />
        ) : mechanic === 'memory' ? (
          <MemoryGame key={`mm${boardRound}`} round={round} onFinish={(okCount) => boardDone(okCount)} />
        ) : mechanic === 'build' ? (
          <BuildGame item={current} locked={locked} onAnswer={(ok, given) => handleResult(ok, given)} />
        ) : (
          <div className="gp-empty">الميكانيكية دي لسه مش مبنية.</div>
        )}
      </div>
    </div>
  );
}

// ---------- اختيار من متعدد ----------
function TapGame({ item, locked, onAnswer }) {
  const [picked, setPicked] = useState(null);
  useEffect(() => setPicked(null), [item.id]);
  return (
    <div className="gp-q">
      <div className="gp-prompt">{item.prompt}</div>
      <div className="gp-options">
        {item.options.map((o) => {
          const isPicked = picked === o.id;
          const show = isPicked && locked;
          return (
            <button
              key={o.id}
              className={'gp-opt' + (show ? (o.correct ? ' ok' : ' bad') : '') + (show && o.correct ? ' reveal' : '')}
              disabled={locked}
              onClick={() => { setPicked(o.id); onAnswer(isCorrect(item, o.id, 'tap'), o.label); }}
            >
              <span className="gp-opt-dot" />
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------- صح / خطأ ----------
function TrueFalseGame({ item, locked, onAnswer }) {
  const [picked, setPicked] = useState(null);
  useEffect(() => setPicked(null), [item.id]);
  const want = String(item.answer || '').trim();
  return (
    <div className="gp-q">
      <div className="gp-prompt">{item.prompt}</div>
      <div className="gp-tf">
        {['صح', 'خطأ'].map((v) => (
          <button
            key={v}
            className={'gp-tf-btn' + (picked === v && locked ? (v === want ? ' ok' : ' bad') : '')}
            disabled={locked}
            onClick={() => { setPicked(v); onAnswer(v === want, v); }}
          >
            {v}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------- وصّل الأزواج ----------
function MatchGame({ round, onFinish }) {
  const pairs = round.pairs || [];
  const rights = useMemo(() => shuffle(pairs.map((p, i) => ({ id: `r${i}`, label: p.right }))), [pairs]);
  const [pickedLeft, setPickedLeft] = useState(null);
  const [done, setDone] = useState({});
  const [bad, setBad] = useState(null);

  function pickRight(r) {
    if (!pickedLeft || bad) return;
    const leftIdx = pairs.findIndex((p) => p.left === pickedLeft);
    const rightIdx = Number(r.id.slice(1));
    if (leftIdx === rightIdx) {
      const next = { ...done, [pickedLeft]: r.id };
      setDone(next);
      setPickedLeft(null);
      if (Object.keys(next).length === pairs.length) setTimeout(() => onFinish(pairs.length), 600);
    } else {
      setBad(r.id);
      setTimeout(() => { setBad(null); setPickedLeft(null); }, 700);
    }
  }

  return (
    <div className="gp-q">
      <div className="gp-prompt">وصّل كل مصطلح بتعريفه</div>
      <div className="gp-match">
        <div className="gp-col">
          {pairs.map((p) => (
            <button
              key={p.left}
              className={'gp-tile' + (done[p.left] ? ' ok' : '') + (pickedLeft === p.left ? ' picked' : '')}
              disabled={Boolean(done[p.left])}
              onClick={() => setPickedLeft(p.left)}
            >
              {p.left}
            </button>
          ))}
        </div>
        <div className="gp-col">
          {rights.map((r) => {
            const used = Object.values(done).includes(r.id);
            return (
              <button
                key={r.id}
                className={'gp-tile' + (used ? ' ok' : '') + (bad === r.id ? ' bad' : '')}
                disabled={used}
                onClick={() => pickRight(r)}
              >
                {r.label}
              </button>
            );
          })}
        </div>
      </div>
      <div className="gp-hint">دوس على مصطلح، وبعدها على التعريف اللي يخصه.</div>
    </div>
  );
}

// ---------- رتّب في الصناديق ----------
function SortGame({ item, bins, locked, onAnswer }) {
  const [picked, setPicked] = useState(null);
  useEffect(() => setPicked(null), [item.id]);
  return (
    <div className="gp-q">
      <div className="gp-prompt">{item.prompt}</div>
      <div className="gp-sort-item">{item.answer ? 'فين مكانه؟' : ''}</div>
      <div className="gp-bins">
        {bins.map((b) => (
          <button
            key={b}
            className={'gp-bin' + (picked === b && locked ? (b === item.answer ? ' ok' : ' bad') : '')}
            disabled={locked}
            onClick={() => { setPicked(b); onAnswer(b === item.answer, b); }}
          >
            {b}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------- رتّب التسلسل ----------
function OrderGame({ item, locked, onAnswer }) {
  const shuffled = useMemo(() => shuffle(item.steps), [item.id]);
  const [order, setOrder] = useState([]);
  useEffect(() => { setOrder([]); }, [item.id]);
  return (
    <div className="gp-q">
      <div className="gp-prompt">{item.prompt}</div>
      <div className="gp-order-picked">
        {order.length ? order.map((s, i) => <span key={s} className="gp-step">{i + 1}. {s}</span>) : <span className="gp-hint">دوس على الخطوات بالترتيب</span>}
      </div>
      <div className="gp-order-pool">
        {shuffled.map((s) => (
          <button
            key={s}
            className={'gp-tile' + (order.includes(s) ? ' dim' : '')}
            disabled={locked || order.includes(s)}
            onClick={() => {
              const next = [...order, s];
              setOrder(next);
              if (next.length === item.steps.length) {
                onAnswer(JSON.stringify(next) === JSON.stringify(item.steps), next);
              }
            }}
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---------- اقلب وطابق ----------
function MemoryGame({ round, onFinish }) {
  const pairs = (round.pairs || []).slice(0, 6);
  const cards = useMemo(() => {
    const list = [];
    pairs.forEach((p, i) => {
      list.push({ id: `l${i}`, pair: i, label: p.left });
      list.push({ id: `r${i}`, pair: i, label: p.right });
    });
    return shuffle(list);
  }, [pairs]);

  const [open, setOpen] = useState([]);
  const [matched, setMatched] = useState([]);
  const [misses, setMisses] = useState(0);

  function flip(c) {
    if (open.length === 2 || open.includes(c.id) || matched.includes(c.pair)) return;
    const next = [...open, c.id];
    setOpen(next);
    if (next.length === 2) {
      const [a, b] = next.map((id) => cards.find((x) => x.id === id));
      if (a.pair === b.pair) {
        const m = [...matched, a.pair];
        setMatched(m);
        setOpen([]);
        if (m.length === pairs.length) setTimeout(() => onFinish(Math.max(0, pairs.length - Math.floor(misses / 2))), 600);
      } else {
        setMisses((v) => v + 1);
        setTimeout(() => setOpen([]), 750);
      }
    }
  }

  return (
    <div className="gp-q">
      <div className="gp-prompt">اقلب الكروت وطابق كل مصطلح بتعريفه</div>
      <div className="gp-memory">
        {cards.map((c) => {
          const shown = open.includes(c.id) || matched.includes(c.pair);
          return (
            <button key={c.id} className={'gp-card' + (shown ? ' open' : '') + (matched.includes(c.pair) ? ' ok' : '')} onClick={() => flip(c)}>
              {shown ? c.label : ''}
            </button>
          );
        })}
      </div>
      <div className="gp-hint">محاولات غلط: {ar(misses)}</div>
    </div>
  );
}

// ---------- كوّن القيمة ----------
function BuildGame({ item, locked, onAnswer }) {
  const tiles = useMemo(() => shuffle(String(item.answer || '').split(/\s+/).filter(Boolean)), [item.id]);
  const [built, setBuilt] = useState([]);
  useEffect(() => setBuilt([]), [item.id]);
  return (
    <div className="gp-q">
      <div className="gp-prompt">{item.prompt}</div>
      <div className="gp-build-out">{built.join(' ') || <span className="gp-hint">اختار القطع بالترتيب</span>}</div>
      <div className="gp-order-pool">
        {tiles.map((t, i) => (
          <button key={`${t}${i}`} className="gp-tile" disabled={locked} onClick={() => setBuilt((b) => [...b, t])}>{t}</button>
        ))}
      </div>
      <button className="gp-btn" disabled={locked || !built.length} onClick={() => onAnswer(built.join(' ') === item.answer, built.join(' '))}>تأكيد</button>
    </div>
  );
}
