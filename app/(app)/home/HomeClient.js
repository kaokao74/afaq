'use client';
import Link from 'next/link';
import { usePrefs } from '@/lib/usePrefs';
import Icon from '@/components/Icons';
import { GRADES, SUBJECTS } from '@/lib/format';

const TOOLS = [
  { href: '/lesson', icon: 'lesson', title: 'تحضير درس', sub: 'خطة كاملة بالدقايق' },
  { href: '/game', icon: 'game', title: 'لعبة للدرس', sub: 'تفاعلية على السبورة' },
  { href: '/exam', icon: 'exam', title: 'أسئلة واختبار', sub: 'مع الإجابات النموذجية' },
  { href: '/worksheet', icon: 'worksheet', title: 'ورقة عمل', sub: 'جاهزة للطبع' },
  { href: '/simplify', icon: 'bulb', title: 'تبسيط مفهوم', sub: 'بمستوى الصف' },
  { href: '/presentations', icon: 'slides', title: 'عرض PowerPoint', sub: 'سلايدات وملاحظات شرح' },
  { href: '/grade', icon: 'exam', title: 'تصحيح أوراق', sub: 'درجة لكل طالب' },
  { href: '/stories', icon: 'bulb', title: 'حكاية متحركة', sub: 'مشاهد متحركة للحصة' },
  { href: '/video', icon: 'video', title: 'فيديو شرح', sub: 'شرح بالصوت والصورة' },
];

export default function HomeClient({ name, isAdmin }) {
  const [prefs, save] = usePrefs();
  // بنعرض الاسم كامل (أول كلمتين كتير) بدل ما نقصّه عند أول مسافة
  const first = (name || '').trim().split(/\s+/).slice(0, 2).join(' ');

  return (
    <>
      <div className="head">
        <span className="dot">أ</span>
        <span className="brand">أُفُق</span>
        {isAdmin && <Link href="/admin" className="chip">لوحة الأدمن</Link>}
      </div>

      <div className="body">
        <div className="hero">
          <div className="hero-title">{first ? `أهلاً يا ${first}` : 'أهلاً بيك'}</div>
          <div className="hero-sub">اختار المادة والصف، وبعدها اختار الأداة اللي تحضّر بيها.</div>

          <div className="hero-controls">
            <select
              className="select"
              aria-label="الصف"
              value={prefs.grade}
              onChange={(e) => save({ grade: e.target.value })}
            >
              {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
            <div className="chips" style={{ flex: 1, minWidth: 220 }}>
              {SUBJECTS.map((s) => (
                <button
                  key={s}
                  className={`chip ${prefs.subject === s ? 'on' : ''}`}
                  onClick={() => save({ subject: s })}
                  type="button"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="between" style={{ margin: '24px 0 10px' }}>
          <h2 className="h" style={{ fontSize: 16 }}>أدوات التحضير</h2>
          <span className="muted fs12">{TOOLS.length} أدوات</span>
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

        <div className="card between" style={{ marginTop: 24, padding: 18, gap: 14, flexWrap: 'wrap' }}>
          <div style={{ minWidth: 220 }}>
            <div className="h" style={{ fontSize: 15 }}>عندك سؤال في المنهج؟</div>
            <div className="help" style={{ marginTop: 2 }}>
              اسأل المساعد، وهو يجاوب من كتابك وبيرجعلك رقم الصفحة.
            </div>
          </div>
          <Link href="/chat" className="btn sm">افتح المساعد</Link>
        </div>
      </div>
    </>
  );
}
