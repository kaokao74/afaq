'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ar } from '@/lib/format';
import { coverageLine, missingList, kindTotalsLine, mapKindName } from '@/lib/coverage';

// خريطة المنهج: جدول دروس × أنواع، واللي ناقص يتنسخ في سطر واحد
export default function CoverageClient({ maps = [] }) {
  const [at, setAt] = useState(0);
  const [copied, setCopied] = useState(false);
  const [openAll, setOpenAll] = useState(false);

  const current = maps[at];
  const cov = current?.cov;

  async function copyMissing() {
    const text = missingList(cov);
    if (!text) return;
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(text);
      else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { setCopied(false); }
  }

  return (
    <>
      <div className="head">
        <Link href="/home" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">خريطة المنهج</span>
        <Link href="/library" className="chip">المكتبة</Link>
      </div>

      <div className="body">
        <p className="help" style={{ marginTop: 0 }}>
          كل درس في المنهج وإيه اللي جاهز فيه. الصفحة دي قراءة بس: مفيش توليد ولا حصة، وبتوريك الناقص عشان تعرف تكمل إيه.
        </p>

        {maps.length === 0 && (
          <div className="card" style={{ padding: 16 }}>
            <div className="h" style={{ fontSize: 14 }}>مفيش مناهج متجهزة</div>
            <p className="help" style={{ marginBottom: 0 }}>
              ارفع كتاب من «المناهج» الأول، ولما يتجهز هتلاقي خريطته هنا.
            </p>
          </div>
        )}

        {maps.length > 1 && (
          <div className="chips" style={{ marginBottom: 10 }}>
            {maps.map((m, i) => (
              <button key={m.id} type="button" className={'chip' + (at === i ? ' on' : '')} onClick={() => { setAt(i); setCopied(false); }}>
                {[m.subject, m.grade].filter(Boolean).join(' — ') || m.title}
              </button>
            ))}
          </div>
        )}

        {cov && (
          <div className="card" style={{ padding: 14 }}>
            <div className="between" style={{ flexWrap: 'wrap', gap: 8 }}>
              <div>
                <div className="h" style={{ fontSize: 15 }}>{current.title}</div>
                <div className="help" style={{ margin: '2px 0 0' }}>{coverageLine(cov)}</div>
              </div>
              <button type="button" className="btn sm ghost" onClick={copyMissing} disabled={!cov.missingLessons}>
                {copied ? 'اتنسخ ✓' : 'انسخ الناقص'}
              </button>
            </div>
            <div className="help" style={{ marginTop: 6 }}>{kindTotalsLine(cov)}</div>

            <div className="cov-wrap">
              <table className="cov-table">
                <thead>
                  <tr>
                    <th>الدرس</th>
                    {cov.kinds.map((k) => <th key={k}>{mapKindName(k)}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {(openAll ? cov.rows : cov.rows.slice(0, 12)).map((r) => (
                    <tr key={r.lessonKey} className={r.done === cov.kinds.length ? 'done' : ''}>
                      <td>{r.title}</td>
                      {cov.kinds.map((k) => (
                        <td key={k} className={r.cells[k] ? 'yes' : 'no'}>{r.cells[k] ? '✓' : '—'}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {cov.rows.length > 12 && (
              <button type="button" className="btn sm ghost" style={{ marginTop: 10 }} onClick={() => setOpenAll(!openAll)}>
                {openAll ? 'اعرض أقل' : `اعرض كل الدروس (${ar(cov.rows.length)})`}
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );
}
