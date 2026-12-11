'use client';
import Link from 'next/link';
import { usePrefs } from '@/lib/usePrefs';
import Icon from '@/components/Icons';
import { GRADES, SUBJECTS } from '@/lib/format';

const TOOLS = [
  { href: '/lesson', icon: 'lesson', title: 'تحضير درس', sub: 'خطة كاملة' },
  { href: '/game', icon: 'game', title: 'لعبة للدرس', sub: 'تفاعلية' },
  { href: '/exam', icon: 'exam', title: 'أسئلة واختبار', sub: 'مع الإجابات' },
  { href: '/worksheet', icon: 'worksheet', title: 'ورقة عمل', sub: 'جاهزة للطبع' },
  { href: '/simplify', icon: 'bulb', title: 'تبسيط مفهوم', sub: 'بمستوى الصف' },
  { href: '/video', icon: 'video', title: 'فيديو شرح', sub: 'قريبًا' },
];

export default function HomeClient({ name, isAdmin }) {
  const [prefs, save] = usePrefs();
  const first = (name || '').split(' ')[0];

  return (
    <>
      <div className="head">
        <span className="dot">أ</span>
        <span className="brand">أُفُق</span>
        {isAdmin ? (
          <Link href="/admin" className="chip">لوحة الأدمن</Link>
        ) : (
          <span />
        )}
      </div>
      <div className="body">
        <div className="card mb16" style={{ background: 'linear-gradient(135deg, #B93263, #E24E7F)', border: 'none', color: '#fff' }}>
          <div className="h" style={{ fontSize: 20 }}>{first ? `أهلاً يا ${first}` : 'أهلاً بيك'}</div>
          <div style={{ fontSize: 12.5, opacity: .9, marginTop: 4 }}>عايز تحضّر إيه النهاردة؟</div>

          <div style={{ marginTop: 16, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {SUBJECTS.slice(0, 4).map((s) => (
              <button key={s}
                className="chip"
                style={prefs.subject === s
                  ? { background: '#fff', color: '#B93263', borderColor: '#fff' }
                  : { background: 'rgba(255,255,255,.16)', color: '#fff', borderColor: 'rgba(255,255,255,.35)' }}
                onClick={() => save({ subject: s })}>{s}</button>
            ))}
          </div>

          <select
            className="select"
            style={{ marginTop: 10, background: 'rgba(255,255,255,.16)', color: '#fff', borderColor: 'rgba(255,255,255,.35)' }}
            value={prefs.grade} onChange={(e) => save({ grade: e.target.value })}>
            {GRADES.map((g) => <option key={g} value={g} style={{ color: '#1F1720' }}>{g}</option>)}
          </select>
        </div>

        <div className="between mb8">
          <div className="h" style={{ fontSize: 15 }}>أدوات التحضير</div>
          <span className="muted fs11">٦ أدوات</span>
        </div>

        <div className="tool-grid">
          {TOOLS.map((t) => (
            <Link key={t.href} href={t.href} className="tool-card">
              <div className="tool-ico"><Icon name={t.icon} size={20} /></div>
              <div className="tool-title">{t.title}</div>
              <div className="tool-sub">{t.sub}</div>
            </Link>
          ))}
        </div>

        <div style={{ flex: 1, minHeight: 24 }} />
        <div style={{ paddingBottom: 16 }}>
          <Link href="/chat" className="btn ghost">اسأل المساعد أي حاجة</Link>
        </div>
      </div>
    </>
  );
}
