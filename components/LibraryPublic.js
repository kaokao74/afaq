'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

// مكتبة المعلمين المشتركة: بحث وفلترة، وكل عمل ليه زر «انسخه لأعمالي».
const KINDS = [
  ['', 'كل الأنواع'],
  ['lesson', 'تحضير درس'],
  ['exam', 'امتحان'],
  ['game', 'لعبة'],
  ['worksheet', 'ورقة عمل'],
  ['bank', 'بنك أسئلة'],
  ['story', 'حكاية'],
];

export default function LibraryPublic({ signedIn = false }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('');
  const [sort, setSort] = useState('new');
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [busyId, setBusyId] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    let alive = true;
    setLoading(true);
    const url = `/api/library?q=${encodeURIComponent(q)}&kind=${encodeURIComponent(kind)}&sort=${sort}&limit=24`;
    fetch(url)
      .then((r) => r.json())
      .then((d) => {
        if (!alive) return;
        if (d.error) { setErr(d.error); setItems([]); setTotal(0); return; }
        setErr('');
        setItems(d.items || []);
        setTotal(d.total || 0);
      })
      .catch(() => { if (alive) setErr('ماحصلش تحميل المكتبة. جرّب تحديث الصفحة.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [q, kind, sort]);

  async function copy(item) {
    if (!signedIn) { setNote('سجّل دخول الأول عشان تنسخ العمل لأعمالك.'); return; }
    setBusyId(item.id);
    setNote('');
    try {
      const r = await fetch('/api/library/copy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId: item.id }),
      });
      const d = await r.json();
      if (d.ok && d.generationId) { router.push(`/works/${d.generationId}`); return; }
      setNote(d.reason === 'auth' ? 'سجّل دخول الأول عشان تنسخ العمل.' : (d.error || 'ماحصلش النسخ. جرّب تاني.'));
    } catch {
      setNote('ماحصلش النسخ. جرّب تاني.');
    } finally {
      setBusyId('');
    }
  }

  return (
    <>
      <div className="card mb12" style={{ padding: 14 }}>
        <input
          className="input"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="دوّر على عمل: مناخ مصر، الكسور، دورة الماء…"
          aria-label="بحث في مكتبة المعلمين"
        />
        <div className="chips" style={{ marginTop: 10 }}>
          {KINDS.map(([v, label]) => (
            <button key={v || 'all'} type="button" className={'chip' + (kind === v ? ' on' : '')} onClick={() => setKind(v)}>{label}</button>
          ))}
          <span style={{ width: 10 }} />
          <button type="button" className={'chip' + (sort === 'new' ? ' on' : '')} onClick={() => setSort('new')}>الأحدث</button>
          <button type="button" className={'chip' + (sort === 'popular' ? ' on' : '')} onClick={() => setSort('popular')}>الأكثر نسخًا</button>
        </div>
        <p className="help" style={{ margin: '10px 0 0' }}>
          {loading ? 'بيحمّل…' : `${total} عمل منشور`} · كل عمل بتنسخه بيبقى في «أعمالي» وتقدر تعدّله.
        </p>
        {note ? <p className="help" style={{ margin: '6px 0 0', color: 'var(--brand)' }}>{note}</p> : null}
      </div>

      {err ? <div className="card" style={{ padding: 18 }}><p className="help" style={{ margin: 0 }}>{err}</p></div> : null}

      {!err && !loading && !items.length ? (
        <div className="card" style={{ padding: 20, textAlign: 'center' }}>
          <p className="help" style={{ margin: 0 }}>مفيش أعمال منشورة بالبحث ده. جرّب كلمة أوسع أو شيل الفلتر.</p>
        </div>
      ) : null}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
        {items.map((it) => (
          <div key={it.id} className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="chips" style={{ margin: 0 }}>
              <span className="chip">{it.kindAr || it.kind}</span>
              {it.subject ? <span className="chip">{it.subject}</span> : null}
              {it.grade ? <span className="chip">{it.grade}</span> : null}
            </div>
            <div className="h" style={{ fontSize: 16, margin: 0 }}>{it.title}</div>
            <p className="help" style={{ margin: 0, lineHeight: 1.8, flex: 1 }}>
              {it.description || `${it.author || 'معلم أُفُق'} · ${it.downloads || 0} نسخة`}
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn--sm" disabled={busyId === it.id} onClick={() => copy(it)}>
                {busyId === it.id ? 'بينسخ…' : 'انسخه لأعمالي'}
              </button>
              <a className="btn btn--secondary btn--sm" href={`/api/library/item?id=${it.id}&format=html`} target="_blank" rel="noreferrer">اعرضه</a>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
