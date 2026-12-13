import Link from 'next/link';
import PageHead from '@/components/PageHead';
import { ar } from '@/lib/format';
import Icon from '@/components/Icons';
import UploadCurriculum from '@/components/UploadCurriculum';
import DeleteCurriculum from '@/components/DeleteCurriculum';

const STATUS = {
  indexed: { label: 'مفهرس', cls: 'badge idx' },
  indexing: { label: 'جاري الفهرسة', cls: 'badge run' },
  failed: { label: 'فشل', cls: 'badge fail' },
  no_text: { label: 'مفيش نص (صور)', cls: 'badge fail' },
};

export default function CurriculaList({ rows = [], isAdmin = false, userId = null }) {
  return (
    <>
      <div className="head">
        <span className="dot">أ</span>
        <span className="brand">المناهج</span>
        {isAdmin && <Link href="/admin" className="chip">لوحة الأدمن</Link>}
      </div>
      <div className="body">
        <PageHead title="المناهج" sub="ارفع كتاب المادة مرة واحدة، وكل الأدوات هتشتغل منه." />
        <div className="muted fs12 mb12">
          دي المناهج المتاحة للمساعد. أي معلم يقدر يرفع كتابه، والكل بيقرأ من كل المناهج.
        </div>

        <UploadCurriculum defaultOpen={!rows.length} title={rows.length ? 'ارفع منهج تاني' : 'ارفع أول منهج'} />

        {!rows.length && (
          <div className="empty">
            <div className="empty-ico"><Icon name="book" size={22} /></div>
            <div className="h" style={{ fontSize: 14, color: 'var(--ink)', marginBottom: 4 }}>لسه مفيش مناهج مرفوعة</div>
            ارفع كتاب صفّك من فوق (PDF أو Word)، والمساعد هيجاوب منه بإشارة للصفحة.
          </div>
        )}

        <div className="grid-2">
          {rows.map((c) => {
            const mine = userId && c.uploaded_by === userId;
            const canManage = isAdmin || mine;
            return (
              <div key={c.id} className="card mb12">
                <div className="between">
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{c.subject} — {c.grade}</div>
                  <span className={STATUS[c.status]?.cls || 'badge'}>{STATUS[c.status]?.label || c.status}</span>
                </div>
                <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{c.title}</div>
                <div className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>
                  {c.page_count ? `${ar(c.page_count)} صفحة مفهرسة` : 'لسه مفيش صفحات'}
                  {mine ? ' · من رفعك' : ''}
                </div>
                {c.note && <div className="help mt8">{c.note}</div>}
                {canManage && (
                  <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                    <DeleteCurriculum id={c.id} title={c.title} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
