'use client';
import { useState } from 'react';
import Link from 'next/link';
import { GAME_PACKS } from '@/lib/games/library';
import { tfFromPairs } from '@/lib/games/library';
import { ar } from '@/lib/format';
import QuizShow from '@/components/QuizShow';

// كل سطر: الفئة | السؤال | الإجابة | اختيار٢ | اختيار٣
function parseBoard(text) {
  const byCat = new Map();
  String(text || '').split('\n').map((l) => l.trim()).filter(Boolean).forEach((line) => {
    const parts = line.split('|').map((x) => x.trim());
    if (parts.length < 3) return;
    const [cat, q, answer, ...rest] = parts;
    if (!byCat.has(cat)) byCat.set(cat, []);
    byCat.get(cat).push({ q, answer, options: [answer, ...rest].filter(Boolean) });
  });
  return [...byCat.entries()].map(([name, items]) => ({ name, items }));
}

export default function QuizShowPage() {
  const [text, setText] = useState('');
  const [teams, setTeams] = useState('فريق أ, فريق ب');
  const [started, setStarted] = useState(false);
  const cats = parseBoard(text);
  const total = cats.reduce((s, c) => s + c.items.length, 0);

  function fillFromPack(id) {
    const pack = GAME_PACKS.find((p) => p.id === id);
    if (!pack) return;
    const lines = [];
    pack.mcq.forEach((m) => lines.push([pack.subject, m.q, m.answer, ...m.options.filter((o) => o !== m.answer).slice(0, 3)].join(' | ')));
    tfFromPairs(pack.pairs).forEach((t) => lines.push([`${pack.subject} — صح/خطأ`, t.prompt, t.answer, t.answer === 'صح' ? 'خطأ' : 'صح'].join(' | ')));
    pack.pairs.slice(0, 3).forEach(([l, r]) => lines.push([`${pack.subject} — وصّل`, `${l} = ؟`, r, ...pack.pairs.filter((p) => p[1] !== r).slice(0, 3).map((p) => p[1])].join(' | ')));
    setText(lines.join('\n'));
  }

  if (started && cats.length) {
    return (
      <>
        <div className="head">
          <button className="chip" onClick={() => setStarted(false)}>رجوع</button>
          <span className="brand">Quiz Show</span>
        </div>
        <div className="body">
          <QuizShow categories={cats} teams={teams.split(',').map((t) => t.trim()).filter(Boolean).slice(0, 4)} />
        </div>
      </>
    );
  }

  return (
    <>
      <div className="head">
        <Link href="/games" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">Quiz Show</span>
        <Link href="/games" className="chip">رجوع</Link>
      </div>
      <div className="body">
        <div className="card mb12">
          <div className="h mb8">لوحة فئات ودرجات</div>
          <p className="fs12 muted" style={{ lineHeight: 2, marginTop: 0 }}>
            اكتب الأسئلة بفئاتها، والدرجة بتزيد مع كل صف (١٠٠ → ٥٠٠). اللوحة بتتفتح على البروجيكتور،
            والفرق بتتنقل بينها والنقط بتتحسب في نفس الشاشة.
          </p>

          <div className="field">
            <label className="label" htmlFor="qs-pack">املا اللوحة من مكتبة الألعاب</label>
            <select id="qs-pack" className="input" defaultValue="" onChange={(e) => { fillFromPack(e.target.value); e.target.value = ''; }}>
              <option value="">اختار مادة…</option>
              {GAME_PACKS.map((p) => <option key={p.id} value={p.id}>{p.subject} — {p.title}</option>)}
            </select>
          </div>

          <div className="field">
            <label className="label" htmlFor="qs-text">الأسئلة — سطر لكل سؤال</label>
            <textarea id="qs-text" className="textarea" rows={8} value={text} onChange={(e) => setText(e.target.value)}
              placeholder={'الفئة | السؤال | الإجابة | اختيار٢ | اختيار٣\nرياضيات | ١/٢ = ؟ | ٠٫٥ | ٠٫٢ | ١٫٥'} />
            <span className="help">{cats.length ? `${ar(cats.length)} فئة · ${ar(total)} سؤال` : 'الصيغة: الفئة | السؤال | الإجابة | باقي الاختيارات'}</span>
          </div>

          <div className="field">
            <label className="label" htmlFor="qs-teams">الفرق (بينهم فاصلة)</label>
            <input id="qs-teams" className="input" value={teams} onChange={(e) => setTeams(e.target.value)} />
          </div>

          <button className="btn" onClick={() => setStarted(true)} disabled={!cats.length}>ابدأ اللوحة</button>
        </div>
      </div>
    </>
  );
}
