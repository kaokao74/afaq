'use client';
import { useMemo } from 'react';
import Link from 'next/link';
import PageHead from '@/components/PageHead';
import { buildEgyptMapHtml, GOVERNORATES, countByRegion, REGIONS } from '@/lib/egypt-map';
import { ar } from '@/lib/format';

export default function MapEgyptPage() {
  const html = useMemo(() => buildEgyptMapHtml({ title: 'محافظات مصر', sub: 'اضغط على أي محافظة تشوف اسمها وعاصمتها' }), []);
  const counts = useMemo(() => countByRegion(), []);
  return (
    <>
      <PageHead title="خريطة مصر" sub="٢٧ محافظة — بتشتغل أوفلاين وتنفع على البروجيكتور والتابلت" />
      <div className="card" style={{ padding: 12, marginBottom: 10 }}>
        <div className="chips">
          {REGIONS.map((r) => (
            <span className="chip" key={r.key}>{r.key}: {ar(counts[r.key])}</span>
          ))}
          <Link className="chip" href="/lab">أدوات المواد</Link>
        </div>
        <span className="help">{GOVERNORATES.length} محافظة. الحدود من geoBoundaries (ODbL 1.0) — مفيش نت مطلوب.</span>
      </div>
      <iframe
        title="خريطة محافظات مصر"
        srcDoc={html}
        style={{ width: '100%', height: 'calc(100dvh - 190px)', border: '1px solid var(--line)', borderRadius: 14, background: '#fff' }}
        sandbox="allow-scripts allow-same-origin"
      />
    </>
  );
}
