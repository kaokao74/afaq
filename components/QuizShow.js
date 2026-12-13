'use client';
import { useMemo, useState } from 'react';
import { ar } from '@/lib/format';

// ===========================================================
// Quiz Show — لوحة فئات ودرجات متزايدة وفرق، تنفع على البروجيكتور
// ===========================================================
const POINTS = [100, 200, 300, 400, 500];

export default function QuizShow({ categories = [], teams: initialTeams = ['فريق أ', 'فريق ب'] }) {
  const cats = useMemo(() => categories.filter((c) => c.items?.length).slice(0, 5), [categories]);
  const [teams, setTeams] = useState(initialTeams.map((n) => ({ name: n, score: 0 })));
  const [turn, setTurn] = useState(0);
  const [used, setUsed] = useState({}); // "c-i" => true
  const [open, setOpen] = useState(null); // {c, i, item}
  const [reveal, setReveal] = useState(false);

  const rows = Math.max(...cats.map((c) => Math.min(c.items.length, POINTS.length)), 1);

  function pick(c, i) {
    const item = cats[c].items[i];
    if (!item || used[`${c}-${i}`]) return;
    setOpen({ c, i, item });
    setReveal(false);
  }

  function award(delta) {
    setTeams((ts) => ts.map((t, idx) => (idx === turn ? { ...t, score: Math.max(0, t.score + delta) } : t)));
    setUsed((u) => ({ ...u, [`${open.c}-${open.i}`]: true }));
    setOpen(null);
    setTurn((t) => (t + 1) % teams.length);
  }

  function skip() {
    setUsed((u) => ({ ...u, [`${open.c}-${open.i}`]: true }));
    setOpen(null);
    setTurn((t) => (t + 1) % teams.length);
  }

  return (
    <div className="qs">
      <div className="qs-teams">
        {teams.map((t, i) => (
          <button key={i} className={'qs-team' + (i === turn ? ' on' : '')} onClick={() => setTurn(i)}>
            <span className="qs-team-name">{t.name}</span>
            <span className="qs-team-score">{ar(t.score)}</span>
          </button>
        ))}
      </div>

      <div className="qs-board" style={{ gridTemplateColumns: `repeat(${Math.max(cats.length, 1)}, minmax(0, 1fr))` }}>
        {cats.map((c) => <div key={c.name} className="qs-cat">{c.name}</div>)}
        {Array.from({ length: rows }).map((_, r) =>
          cats.map((c, ci) => {
            const item = c.items[r];
            const done = used[`${ci}-${r}`] || !item;
            return (
              <button key={`${ci}-${r}`} className={'qs-cell' + (done ? ' done' : '')} onClick={() => pick(ci, r)} disabled={done}>
                {done ? '—' : ar(POINTS[r])}
              </button>
            );
          })
        )}
      </div>

      {open && (
        <div className="qs-modal" role="dialog" aria-modal="true">
          <div className="qs-card">
            <div className="qs-points">{ar(POINTS[open.i])} نقطة · {teams[turn].name}</div>
            <div className="qs-q">{open.item.q}</div>
            {open.item.options?.length ? (
              <ul className="qs-opts">
                {open.item.options.map((o, i) => (
                  <li key={i} className={reveal && String(o) === String(open.item.answer) ? 'right' : ''}>{o}</li>
                ))}
              </ul>
            ) : null}
            {reveal && <div className="qs-answer">الإجابة: {open.item.answer}</div>}
            <div className="qs-actions">
              {!reveal && <button className="btn" onClick={() => setReveal(true)}>اعرض الإجابة</button>}
              {reveal && (
                <>
                  <button className="btn" onClick={() => award(POINTS[open.i])}>صح +{ar(POINTS[open.i])}</button>
                  <button className="btn ghost" onClick={() => award(-POINTS[open.i])}>غلط −{ar(POINTS[open.i])}</button>
                </>
              )}
              <button className="chip" onClick={skip}>تخطّي</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
