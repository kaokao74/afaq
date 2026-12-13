'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { GAME_PACKS, specFromPack } from '@/lib/games/library';
import GamePlayer from '@/components/GamePlayer';
import { ar } from '@/lib/format';

const MECHS = [
  { id: 'tap', label: 'اختيار من متعدد' },
  { id: 'match', label: 'وصّل' },
  { id: 'memory', label: 'ذاكرة' },
  { id: 'tf', label: 'صح وخطأ' },
  { id: 'order', label: 'رتّب' },
];

export default function GamesLibraryPage() {
  const [subject, setSubject] = useState('الكل');
  const [mech, setMech] = useState({});
  const [playing, setPlaying] = useState(null);
  const [roomBusy, setRoomBusy] = useState('');
  const [error, setError] = useState('');
  const router = useRouter();

  async function openRoom(pack, mechanic) {
    setError(''); setRoomBusy(pack.id);
    try {
      const spec = specFromPack(pack, mechanic);
      const res = await fetch('/api/games/room', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ spec, title: spec.title, subject: pack.subject, grade: pack.grade }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || 'ماحصلش فتح الغرفة.');
      router.push(`/games/room/${d.sessionId}`);
    } catch (e) {
      setError(e.message);
    } finally {
      setRoomBusy('');
    }
  }

  const subjects = useMemo(() => ['الكل', ...new Set(GAME_PACKS.map((p) => p.subject))], []);
  const packs = useMemo(() => (subject === 'الكل' ? GAME_PACKS : GAME_PACKS.filter((p) => p.subject === subject)), [subject]);

  if (playing) {
    return (
      <>
        <div className="head">
          <button className="chip" onClick={() => setPlaying(null)}>رجوع</button>
          <span className="brand">{playing.pack.title}</span>
        </div>
        <GamePlayer spec={playing.spec} />
      </>
    );
  }

  return (
    <>
      <div className="head">
        <Link href="/games" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">مكتبة الألعاب</span>
        <Link href="/home" className="chip">رجوع</Link>
      </div>
      <div className="body">
        <div className="card mb12">
          <div className="h mb8">العبلها على طول</div>
          <p className="fs12 muted" style={{ lineHeight: 2, marginTop: 0 }}>
            محتوى جاهز لكل مادة — اختار المادة والميكانيك وابدأ في الفصل من غير ما تكتب حاجة.
            عايز محتوى من درسك؟ <Link href="/games" style={{ color: 'var(--pink)', fontWeight: 700 }}>اعمل لعبة من محتواك</Link>.
          </p>
          <div className="chips">
            {subjects.map((s) => (
              <button key={s} className={`chip ${subject === s ? 'on' : ''}`} onClick={() => setSubject(s)}>{s}</button>
            ))}
          </div>
        </div>

        {error && <div className="err mb12">{error}</div>}

        <div className="lib-grid">
          {packs.map((p) => {
            const chosen = mech[p.id] || 'tap';
            return (
              <div key={p.id} className="card lib-card">
                <div className="row-between mb4">
                  <div className="h fs15">{p.title}</div>
                  <span className="pill">{p.subject}</span>
                </div>
                <div className="fs11 muted mb8">{p.grade} · {ar(p.mcq.length)} سؤال · {ar(p.pairs.length)} زوج · {ar(p.steps?.steps?.length || 0)} خطوة</div>
                <div className="chips mb8">
                  {MECHS.map((m) => (
                    <button key={m.id} className={`chip sm ${chosen === m.id ? 'on' : ''}`}
                      onClick={() => setMech((v) => ({ ...v, [p.id]: m.id }))}>{m.label}</button>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn sm" onClick={() => setPlaying({ pack: p, spec: specFromPack(p, chosen) })}>العب</button>
                  <button className="btn sm ghost" onClick={() => openRoom(p, chosen)} disabled={roomBusy === p.id}>
                    {roomBusy === p.id ? 'بفتح…' : 'غرفة صف'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
