import Link from 'next/link';
import { KIND_LABEL, relTime } from '@/lib/format';
import Icon from '@/components/Icons';
import PageHead from '@/components/PageHead';

const KIND_ICON = { lesson: 'lesson', exam: 'exam', game: 'game', worksheet: 'worksheet', simplify: 'bulb', bank: 'exam', levels: 'book' };

export default function WorksList({ rows = [] }) {
  return (
    <>
      <div className="head"><span className="dot">أ</span><span className="brand">أعمالي</span></div>
      <div className="body">
        <PageHead title="أعمالي" sub="كل اللي عملته محفوظ هنا، وجاهز للتصدير في أي وقت." />

        {!rows.length && (
          <div className="empty">
            <div className="empty-ico"><Icon name="works" size={22} /></div>
            <div className="h" style={{ fontSize: 14, color: 'var(--ink)', marginBottom: 4 }}>لسه مفيش أعمال محفوظة</div>
            حضّر أول درس أو امتحان من <Link href="/home" style={{ color: 'var(--pink)', fontWeight: 700 }}>الرئيسية</Link>
            <br />وكل حاجة هتتحفظ هنا وتقدر تصدّرها PDF أو Word في أي وقت.
          </div>
        )}

        <div className="grid-2">
          {rows.map((g) => (
            <Link key={g.id} href={`/works/${g.id}`} className="list-item">
              <div className="list-ico"><Icon name={KIND_ICON[g.kind] || 'spark'} size={19} /></div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13.5, fontWeight: 700 }}>{g.title}</div>
                <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                  {KIND_LABEL[g.kind]} · {relTime(g.created_at)}
                </div>
              </div>
              <div className="arrow">‹</div>
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}
