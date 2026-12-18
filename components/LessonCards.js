'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildDeck, deckTotal, isCorrect, starsFor } from '@/lib/games/cards';
import CardsBoard3D from '@/components/CardsBoard3D';
import { ar } from '@/lib/format';

// ===========================================================
// كروت الدرس — لعبة الطالب: لوحة كروت بمستويات، كل كرت بسؤاله،
// الإجابة الصح بتاخد نقاط بمستوى الكرت، والغلط بيوضّح الإجابة.
// الموبايل أولاً: كل حاجة بتتلمس، والخط كبير، والحركة خفيفة.
// ===========================================================

const LETTERS = ['أ', 'ب', 'ج', 'د'];

export default function LessonCards({ spec, onAnswer, onFinish, autoStart = false, embedded = false, preview = null }) {
  const deck = useMemo(() => buildDeck(spec || {}), [spec]);
  const total = useMemo(() => deckTotal(deck.cards), [deck]);

  const [phase, setPhase] = useState(autoStart ? 'play' : 'intro');
  const [done, setDone] = useState({});
  const [openId, setOpenId] = useState(null);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [log, setLog] = useState([]);
  const [left, setLeft] = useState(0);
  const [flash, setFlash] = useState(null);
  const [board3d, setBoard3d] = useState(true);
  const started = useRef(Date.now());
  const closedRef = useRef(null);

  const open = deck.cards.find((c) => c.id === openId) || null;
  const doneCount = Object.keys(done).length;
  const pct = deck.cards.length ? Math.round((doneCount / deck.cards.length) * 100) : 0;

  const finish = useCallback((finalScore, rows) => {
    const correct = rows.filter((r) => r.ok).length;
    const result = {
      score: finalScore,
      total,
      correct,
      wrong: rows.length - correct,
      answered: rows.length,
      cards: deck.cards.length,
      stars: starsFor(finalScore, total),
      durationMs: Date.now() - started.current,
      bestStreak: best,
      perCard: rows,
    };
    setPhase('done');
    if (onFinish) {
      try { onFinish(result); } catch { /* مش هنكسر اللعبة لو الاستقبال وقع */ }
    }
  }, [best, deck.cards.length, onFinish, total]);

  const answer = useCallback((opt) => {
    if (!open || picked) return;
    const ok = Boolean(opt) && isCorrect(open, opt.id);
    setPicked(opt ? opt.id : 'timeout');
    const gained = ok ? open.points : 0;
    const nextScore = score + gained;
    const nextStreak = ok ? streak + 1 : 0;
    const row = { id: open.id, level: open.level, points: open.points, ok, given: opt ? opt.label : null, timeout: !opt };
    const rows = [...log, row];
    setScore(nextScore);
    setStreak(nextStreak);
    setBest((b) => Math.max(b, nextStreak));
    setLog(rows);
    setDone((d) => ({ ...d, [open.id]: ok ? 'ok' : 'bad' }));
    setFlash(ok ? { kind: 'ok', points: gained } : { kind: 'bad' });
    if (onAnswer) {
      try { onAnswer({ ok, given: opt ? opt.label : null, index: deck.cards.findIndex((c) => c.id === open.id), item: open }); } catch { /* */ }
    }
    const wait = ok ? 900 : 1500;
    closedRef.current = setTimeout(() => {
      setOpenId(null);
      setPicked(null);
      setFlash(null);
      if (rows.length >= deck.cards.length) finish(nextScore, rows);
    }, wait);
  }, [deck.cards, finish, log, onAnswer, open, picked, score, streak]);

  useEffect(() => () => { if (closedRef.current) clearTimeout(closedRef.current); }, []);

  // مؤقّت الكرت (اختياري)
  useEffect(() => {
    if (!open || picked || !deck.timer) return undefined;
    if (left <= 0) { answer(null); return undefined; }
    const t = setTimeout(() => setLeft((v) => v - 1), 1000);
    return () => clearTimeout(t);
  }, [open, picked, left, deck.timer, answer]);

  function openCard(card) {
    if (done[card.id]) return;
    setOpenId(card.id);
    setPicked(null);
    setFlash(null);
    setLeft(deck.timer || 0);
  }

  function start() {
    started.current = Date.now();
    setPhase('play');
    setDone({});
    setScore(0);
    setStreak(0);
    setBest(0);
    setLog([]);
    setOpenId(null);
    setPicked(null);
    setFlash(null);
  }

  // معاينة للتصوير والتجربة (صفحة /demo/cards): بتفتح كرت أو تحلّه أو توري النتيجة
  const previewOpened = useRef(false);
  useEffect(() => {
    if (!preview) return;
    if (preview.done) {
      if (previewOpened.current) return;
      previewOpened.current = true;
      const rows = deck.cards.map((c, i) => ({ id: c.id, level: c.level, points: c.points, ok: i % 6 !== 3, given: null }));
      const sc = rows.filter((r) => r.ok).reduce((sum, r) => sum + r.points, 0);
      setDone(Object.fromEntries(rows.map((r) => [r.id, r.ok ? 'ok' : 'bad'])));
      setLog(rows);
      setScore(sc);
      setBest(4);
      setStreak(0);
      setPhase('done');
      return;
    }
    if (phase !== 'play') { setPhase('play'); return; }
    if (previewOpened.current) return;
    previewOpened.current = true;
    if ((preview.openIndex ?? 0) < 0) return; // ?s=play: اللوحة بس من غير ما كرت يتفتح
    const card = deck.cards[Math.min(deck.cards.length - 1, Math.max(0, preview.openIndex || 0))];
    if (card) { setOpenId(card.id); setLeft(deck.timer || 0); }
  }, [preview, phase, deck.cards, deck.timer]);

  useEffect(() => {
    if (!preview || !preview.pick || !open || picked) return undefined;
    const opt = preview.pick === 'correct'
      ? open.options.find((o) => o.correct)
      : open.options.find((o) => !o.correct);
    if (!opt) return undefined;
    const t = setTimeout(() => answer(opt), 350);
    return () => clearTimeout(t);
  }, [preview, open, picked, answer]);

  const wrapCls = `lc${embedded ? ' lc--embed' : ''}`;
  const range = deck.range;

  if (!deck.cards.length) {
    return (
      <div className={wrapCls}>
        <div className="lc-empty">
          <b>مفيش كروت جاهزة</b>
          <p>المحتوى محتاج سؤال وإجابة لكل كرت. ارجع للمعلم يظبط المحتوى.</p>
        </div>
      </div>
    );
  }

  if (phase === 'intro') {
    return (
      <div className={wrapCls}>
        <div className="lc-intro">
          <div className="lc-stack" aria-hidden="true">
            <span className="lc-stack-card s3">٣٠</span>
            <span className="lc-stack-card s2">١٥</span>
            <span className="lc-stack-card s1">٥</span>
          </div>
          <div className="lc-kicker">لعبة الدرس · أُفُق</div>
          <h1 className="lc-title">{deck.title}</h1>
          <div className="lc-meta-row">
            <span className="lc-pill">{ar(deck.cards.length)} كرت</span>
            <span className="lc-pill">مستوى {ar(range.min)}–{ar(range.max)}</span>
            <span className="lc-pill">{ar(deck.cols)} أعمدة</span>
            <span className="lc-pill">{ar(total)} نقطة</span>
          </div>
          <ol className="lc-how">
            <li>افتح كرت، واقرا السؤال.</li>
            <li>اختار الإجابة الصح — النقط قد مستوى الكرت.</li>
            <li>كمّل كل الكروت، وشوف نتيجتك في الآخر.</li>
          </ol>
          <button className="lc-btn lc-btn--primary" type="button" onClick={start}>يلا نبدأ</button>
        </div>
      </div>
    );
  }

  if (phase === 'done') {
    const correct = log.filter((r) => r.ok).length;
    const stars = starsFor(score, total);
    const wrongRows = log.filter((r) => !r.ok);
    return (
      <div className={wrapCls}>
        <div className="lc-done">
          <div className="lc-ring" style={{ '--pct': `${Math.round((score / Math.max(total, 1)) * 100)}%` }}>
            <div className="lc-ring-in">
              <b>{ar(score)}</b>
              <span>من {ar(total)}</span>
            </div>
          </div>
          <div className="lc-stars" aria-label={`${stars} من ٣ نجوم`}>
            {[1, 2, 3].map((n) => (
              <svg key={n} viewBox="0 0 24 24" className={n <= stars ? 'on' : ''} aria-hidden="true">
                <path d="m12 3.6 2.6 5.4 5.9.8-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.8l5.9-.8Z" />
              </svg>
            ))}
          </div>
          <h2 className="lc-done-title">
            {stars === 3 ? 'ممتاز! خلصت الكروت كلها' : stars === 2 ? 'كويس جدًا، كمّل' : 'محتاج مراجعة بسيطة'}
          </h2>
          <div className="lc-stats">
            <div><b>{ar(correct)}</b><span>صح</span></div>
            <div><b>{ar(log.length - correct)}</b><span>غلط</span></div>
            <div><b>{ar(best)}</b><span>أطول سلسلة</span></div>
          </div>
          {wrongRows.length > 0 && (
            <div className="lc-review">
              <div className="lc-review-t">راجع دول</div>
              {wrongRows.map((r) => {
                const card = deck.cards.find((c) => c.id === r.id);
                return (
                  <div key={r.id} className="lc-review-row">
                    <span className="lc-review-lvl">{ar(r.level)}</span>
                    <div>
                      <div className="lc-review-q">{card?.prompt}</div>
                      <div className="lc-review-a">الصح: {card?.answer}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <button className="lc-btn lc-btn--primary" type="button" onClick={start}>العب تاني</button>
        </div>
      </div>
    );
  }

  const colsMobile = Math.min(deck.cols, 2);
  return (
    <div className={wrapCls}>
      <div className="lc-play">
        <header className="lc-top">
          <div className="lc-top-t">{deck.title}</div>
          <div className="lc-score"><b>{ar(score)}</b><span>نقطة</span></div>
        </header>
        <div className="lc-sub">
          <span>{ar(doneCount)} / {ar(deck.cards.length)} كرت</span>
          <span className="lc-dot" />
          <span>مستوى {ar(range.min)}–{ar(range.max)}</span>
          {streak > 1 && (<><span className="lc-dot" /><span className="lc-streak">سلسلة {ar(streak)}</span></>)}
        </div>
        <div className="lc-progress"><i style={{ width: `${pct}%` }} /></div>

        {board3d ? (
          <CardsBoard3D
            cards={deck.cards}
            done={done}
            cols={colsMobile}
            liftId={openId}
            frame={preview && typeof preview.frame === 'number' ? preview.frame : null}
            onPick={(_i, card) => openCard(card)}
            onFail={() => setBoard3d(false)}
          />
        ) : (
        <div className={`lc-board${deck.cards.length > 12 ? ' lc-board--dense' : ''}`} style={{ '--cols': deck.cols, '--cols-m': colsMobile }}>
          {deck.cards.map((c, i) => {
            const state = done[c.id];
            return (
              <button
                key={c.id}
                type="button"
                className={`lc-tile${state ? ` lc-tile--${state}` : ''}${openId === c.id ? ' lc-tile--open' : ''}`}
                data-band={c.level <= 12 ? 1 : c.level <= 21 ? 2 : 3}
                style={{ animationDelay: `${Math.min(i * 22, 420)}ms` }}
                onClick={() => openCard(c)}
                disabled={Boolean(state)}
                aria-label={`كرت مستوى ${c.level}، ${c.points} نقطة${state ? (state === 'ok' ? '، اتحل صح' : '، اتحل غلط') : ''}`}
              >
                <span className="lc-tile-lvl">{ar(c.level)}</span>
                <span className="lc-tile-pts">{ar(c.points)} نقطة</span>
                {state === 'ok' && <span className="lc-tile-mark">✓</span>}
                {state === 'bad' && <span className="lc-tile-mark">×</span>}
              </button>
            );
          })}
        </div>
        )}
      </div>

      {open && (
        <div className="lc-sheet" role="dialog" aria-modal="true" aria-label="كرت السؤال">
          <div className="lc-sheet-card">
            <div className="lc-sheet-top">
              <span className="lc-lvl">مستوى {ar(open.level)}</span>
              <span className="lc-pts">{ar(open.points)} نقطة</span>
              {deck.timer > 0 && !picked && <span className="lc-timer">{ar(Math.max(0, left))}</span>}
              <button className="lc-x" type="button" onClick={() => { setOpenId(null); setPicked(null); }} aria-label="إغلاق">×</button>
            </div>
            {flash && (
              <div className={`lc-flash lc-flash--${flash.kind}`} role="status">
                {flash.kind === 'ok' ? `+${ar(flash.points)} نقطة` : 'الإجابة الصح مضوّية'}
              </div>
            )}
            <div className="lc-prompt">{open.prompt}</div>
            <div className="lc-opts">
              {open.options.map((o, i) => {
                const revealed = Boolean(picked);
                const isPicked = picked === o.id;
                const cls = revealed && o.correct ? ' lc-opt--ok' : revealed && isPicked ? ' lc-opt--bad' : '';
                return (
                  <button
                    key={o.id}
                    type="button"
                    className={`lc-opt${cls}`}
                    onClick={() => answer(o)}
                    disabled={revealed}
                  >
                    <span className="lc-opt-l">{LETTERS[i] || i + 1}</span>
                    <span className="lc-opt-t">{o.label}</span>
                    {revealed && o.correct && <span className="lc-opt-m">✓</span>}
                    {revealed && isPicked && !o.correct && <span className="lc-opt-m">×</span>}
                  </button>
                );
              })}
            </div>
            {open.hint && !picked && <div className="lc-hint">تلميح: {open.hint}</div>}
          </div>
        </div>
      )}
    </div>
  );
}
