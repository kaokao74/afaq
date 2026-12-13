'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { buildRound, isCorrect, shuffle, THEMES, MECHANICS } from '@/lib/games/schema';
import { ar } from '@/lib/format';

// ===========================================================
// مشغّل الألعاب — بيشتغل على نفس سكيما العناصر لكل الميكانيكيات
// ===========================================================
export default function GamePlayer({ spec, onFinish, autoStart = false }) {
  const round = useMemo(() => buildRound(spec || {}), [spec]);
  const theme = THEMES[round.settings.theme] || THEMES.pink;
  const mechanic = round.mechanic || 'tap';

  const [phase, setPhase] = useState(autoStart ? 'play' : 'intro'); // intro | play | done
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [wrong, setWrong] = useState([]);
  const [left, setLeft] = useState(Number(round.settings.timer) || 0);
  const [locked, setLocked] = useState(false);
  const [feedback, setFeedback] = useState(null); // 'ok' | 'bad'
  const startedAt = useRef(Date.now());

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

  function start() {
    startedAt.current = Date.now();
    setPhase('play');
    setIdx(0); setScore(0); setWrong([]); setFeedback(null); setLocked(false);
    resetTimer();
  }

  function handleResult(ok, given, timedOut) {
    if (locked) return;
    setLocked(true);
    setFeedback(ok ? 'ok' : 'bad');
    if (ok) setScore((s) => s + 1);
    else setWrong((w) => [...w, { item: current, given, timedOut: Boolean(timedOut) }]);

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

  if (phase === 'intro') {
    return (
      <div className="gp" style={{ '--gp-accent': theme.accent, '--gp-bg': theme.bg }}>
        <div className="gp-intro">
          <div className="gp-kicker">{MECHANICS[mechanic]?.label || 'لعبة'}</div>
          <h1 className="gp-title">{round.title || 'لعبة الدرس'}</h1>
          <p className="gp-sub">
            {ar(items.length)} {mechanic === 'match' || mechanic === 'memory' ? 'زوج' : 'سؤال'}
            {round.settings.timer ? ` · ${ar(round.settings.timer)} ثانية لكل واحد` : ' · من غير مؤقّت'}
          </p>
          <button className="gp-btn" onClick={start}>يلا نبدأ</button>
        </div>
      </div>
    );
  }

  if (phase === 'done') {
    const pct = Math.round((score / Math.max(items.length, 1)) * 100);
    const seconds = Math.round((Date.now() - startedAt.current) / 1000);
    return (
      <div className="gp" style={{ '--gp-accent': theme.accent, '--gp-bg': theme.bg }}>
        <div className="gp-done">
          <div className="gp-score-ring" style={{ '--pct': `${pct}%` }}>
            <div className="gp-score-in">
              <b>{ar(score)}</b>
              <span>من {ar(items.length)}</span>
            </div>
          </div>
          <h2 className="gp-title">{pct >= 80 ? 'ممتاز!' : pct >= 50 ? 'كويس، كمّل' : 'محتاج مراجعة'}</h2>
          <p className="gp-sub">خلصت في {ar(seconds)} ثانية · النسبة {ar(pct)}%</p>

          {wrong.length > 0 && (
            <div className="gp-review">
              <div className="gp-review-title">راجع دول</div>
              {wrong.map((w, i) => (
                <div key={i} className="gp-review-row">
                  <div className="gp-review-q">{w.item.prompt}</div>
                  <div className="gp-review-a">
                    الصح: {w.item.options?.find((o) => o.correct)?.label || w.item.answer || w.item.steps?.join(' ← ')}
                  </div>
                </div>
              ))}
            </div>
          )}

          <button className="gp-btn" onClick={start}>العّب تاني</button>
        </div>
      </div>
    );
  }

  const timerPct = round.settings.timer ? Math.max(0, (left / round.settings.timer) * 100) : 100;

  return (
    <div className="gp" style={{ '--gp-accent': theme.accent, '--gp-bg': theme.bg }}>
      <div className="gp-bar">
        <div className="gp-progress"><i style={{ width: `${((idx + (locked ? 1 : 0)) / items.length) * 100}%` }} /></div>
        <div className="gp-stats">
          <span className="gp-chip">{ar(idx + 1)} / {ar(items.length)}</span>
          <span className="gp-chip">نقاط {ar(score)}</span>
          {round.settings.timer ? <span className={'gp-chip' + (left <= 5 ? ' warn' : '')}>{ar(left)}ث</span> : null}
        </div>
      </div>
      {round.settings.timer ? <div className="gp-timer"><i style={{ width: `${timerPct}%` }} /></div> : null}

      {feedback && (
        <div className={'gp-toast ' + feedback} role="status">
          {feedback === 'ok' ? 'صح ✓' : 'غلط ✗'}
        </div>
      )}
      <div className={'gp-stage' + (feedback ? ' fb-' + feedback : '')}>
        {mechanic === 'tap' || mechanic === 'quiz' ? (
          <TapGame item={current} locked={locked} onAnswer={(ok, given) => handleResult(ok, given)} />
        ) : mechanic === 'tf' ? (
          <TrueFalseGame item={current} locked={locked} onAnswer={(ok, given) => handleResult(ok, given)} />
        ) : mechanic === 'match' ? (
          <MatchGame round={round} onFinish={(okCount) => { setScore(okCount); setPhase('done'); }} />
        ) : mechanic === 'sort' ? (
          <SortGame item={current} bins={round.bins || []} locked={locked} onAnswer={(ok, given) => handleResult(ok, given)} />
        ) : mechanic === 'order' ? (
          <OrderGame item={current} locked={locked} onAnswer={(ok, given) => handleResult(ok, given)} />
        ) : mechanic === 'memory' ? (
          <MemoryGame round={round} onFinish={(okCount) => { setScore(okCount); setPhase('done'); }} />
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
