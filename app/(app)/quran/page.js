'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { VERSES, HADITHS, RELIGIOUS_TOPICS } from '@/lib/religious';
import { ar } from '@/lib/format';
import { bidi } from '@/lib/bidi';

// ===========================================================
// قرآن وحديث — نصوص جاهزة للحصة، بتفصيل حسب الموضوع
// ===========================================================
export default function QuranPage() {
  const [tab, setTab] = useState('verses');
  const [topic, setTopic] = useState('الكل');
  const [q, setQ] = useState('');
  const [openFull, setOpenFull] = useState(null);
  const [copied, setCopied] = useState('');

  const list = useMemo(() => {
    const base = tab === 'verses' ? VERSES : HADITHS;
    return base.filter((x) => {
      const okTopic = topic === 'الكل' || x.topics.includes(topic);
      const okQ = !q.trim() || x.text.includes(q.trim()) || (x.ref || '').includes(q.trim());
      return okTopic && okQ;
    });
  }, [tab, topic, q]);

  async function copy(item) {
    const text = `${item.text}\n(${item.ref})`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(item.id);
      setTimeout(() => setCopied(''), 1400);
    } catch {
      setCopied('');
    }
  }

  return (
    <>
      <div className="head">
        <Link href="/home" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">قرآن وحديث</span>
        <Link href="/home" className="chip">رجوع</Link>
      </div>

      <div className="body">
        <div className="card mb12">
          <div className="h mb8">نصوص جاهزة للحصة</div>
          <p className="fs12 muted" style={{ lineHeight: 2, marginTop: 0 }}>
            آيات وأحاديث مختارة بالموضوع، منقولة من مصادرها بأرقامها. انسخ النص وحطه في تحضيرك أو على السبورة.
          </p>
          <div className="chips mb8">
            <button className={`chip ${tab === 'verses' ? 'on' : ''}`} onClick={() => setTab('verses')}>آيات ({ar(VERSES.length)})</button>
            <button className={`chip ${tab === 'hadith' ? 'on' : ''}`} onClick={() => setTab('hadith')}>أحاديث ({ar(HADITHS.length)})</button>
          </div>
          <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="دوّر في النص أو المرجع…" />
          <div className="chips mt12">
            {['الكل', ...RELIGIOUS_TOPICS].map((t) => (
              <button key={t} className={`chip sm ${topic === t ? 'on' : ''}`} onClick={() => setTopic(t)}>{t}</button>
            ))}
          </div>
        </div>

        {list.length === 0 && (
          <div className="card"><p className="fs13 muted" style={{ margin: 0 }}>مفيش نص بالموضوع ده. جرّب موضوع تاني أو امسح البحث.</p></div>
        )}

        <div className="rel-list">
          {list.map((item) => (
            <div key={item.id} className="card rel-card">
              <div className="rel-text">{bidi(item.text)}</div>
              <div className="row-between mt8">
                <span className="rel-ref">{item.ref}</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  {item.full && item.full !== item.text && (
                    <button className="chip sm" onClick={() => setOpenFull(openFull === item.id ? null : item.id)}>
                      {openFull === item.id ? 'اقفل النص الكامل' : 'النص كامل بالسند'}
                    </button>
                  )}
                  <button className="chip sm" onClick={() => copy(item)}>{copied === item.id ? 'اتنسخ ✓' : 'انسخ'}</button>
                </div>
              </div>
              {openFull === item.id && <div className="rel-full">{item.full}</div>}
              {item.note && <div className="fs11 muted mt8">{bidi(item.note)}</div>}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
