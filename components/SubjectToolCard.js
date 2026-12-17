'use client';
import { useState } from 'react';
import { toolFor } from '@/lib/subject-tools';

// أداة المادة جوه صفحة الدرس: مقفولة في الأول عشان الصفحة ماتتقّلش،
// وبتفتح بزرار، ومعاها سطر المصدر دايمًا.
export default function SubjectToolCard({ subject, lesson }) {
  const tool = toolFor({ subject, lesson });
  const [open, setOpen] = useState(false);
  if (!tool) return null;

  return (
    <div className="card" style={{ padding: 14, marginBottom: 12 }}>
      <div className="between" style={{ alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <b>{tool.label}</b>
        <button className="chip" type="button" onClick={() => setOpen((v) => !v)}>
          {open ? 'اقفل الأداة' : 'افتح أداة المادة'}
        </button>
      </div>
      <p className="help" style={{ marginTop: 6 }}>{tool.note}</p>

      {open && tool.html && (
        <iframe
          title={tool.label}
          srcDoc={tool.html}
          style={{ width: '100%', height: 520, border: '1px solid var(--line)', borderRadius: 12, background: '#fff', marginTop: 8 }}
          sandbox="allow-scripts allow-same-origin"
        />
      )}

      {open && tool.html && (
        <a className="chip" href={tool.linkUrl} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block', marginTop: 8 }}>
          خريطة شوارع على uMap
        </a>
      )}

      {open && !tool.html && (
        tool.canEmbed && tool.embedUrl ? (
          <iframe
            src={tool.embedUrl}
            title={tool.label}
            style={{ width: '100%', height: 440, border: '1px solid var(--line)', borderRadius: 12, background: '#fff', marginTop: 8 }}
            loading="lazy"
            allowFullScreen
          />
        ) : (
          <a className="btn" href={tool.linkUrl} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none', marginTop: 8 }}>
            افتح الأداة في تاب جديد
          </a>
        )
      )}

      <p className="help" style={{ marginTop: 8 }}>المصدر: {tool.attribution}</p>
    </div>
  );
}
