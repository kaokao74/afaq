import Link from 'next/link';
import { ar } from '@/lib/format';
import Icon from '@/components/Icons';

const STATUS = {
  indexed: { label: 'مفهرس', cls: 'badge idx' },
  indexing: { label: 'جاري الفهرسة', cls: 'badge run' },
  failed: { label: 'فشل', cls: 'badge fail' },
  no_text: { label: 'مفيش نص (صور)', cls: 'badge fail' },
};

export default function CurriculaList({ rows = [], isAdmin = false }) {
  return (
    <>
      <div className="head">
        <span className="dot">أ</span>
        <span className="brand">المناهج</span>
        {isAdmin && <Link href="/admin" className="chip">لوحة الأدمن</Link>}
      </div>
      <div className="body">
        <div className="muted fs12 mb12">
          دي المناهج المتاحة للمساعد. الرفع من لوحة الأدمن.
        </div>

        {!rows.length && (
          <div className="empty">
            <div className="empty-ico"><Icon name="book" size={22} /></div>
            <div className="h" style={{ fontSize: 14, color: 'var(--ink)', marginBottom: 4 }}>لسه مفيش مناهج مرفوعة</div>
            {isAdmin
              ? <>ارفع أول منهج من <Link href="/admin" style={{ color: 'var(--pink)', fontWeight: 700 }}>لوحة الأدمن</Link> وهيتفهرس تلقائي.</>
              : <>اطلب من الأدمن يرفع منهج صفّك، وبعدها المساعد هيجاوب من كتابك.</>}
          </div>
        )}

        <div className="grid-2">
          {rows.map((c) => (
            <div key={c.id} className="card mb12">
              <div className="between">
                <div style={{ fontSize: 14, fontWeight: 700 }}>{c.subject} — {c.grade}</div>
                <span className={STATUS[c.status]?.cls || 'badge'}>{STATUS[c.status]?.label || c.status}</span>
              </div>
              <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{c.title}</div>
              <div className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>
                {c.page_count ? `${ar(c.page_count)} صفحة مفهرسة` : 'لسه مفيش صفحات'}
              </div>
              {c.note && <div className="help mt8">{c.note}</div>}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
