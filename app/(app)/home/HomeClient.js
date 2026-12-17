'use client';
import Link from 'next/link';
import { usePrefs } from '@/lib/usePrefs';
import Icon from '@/components/Icons';
import { GRADES, SUBJECTS } from '@/lib/format';
import { resumeCards, packResume } from '@/lib/home';
import UsageBar from '@/components/UsageBar';

const TOOLS = [
  { href: '/shoot', icon: 'lesson', title: 'صوّر الدرس', sub: 'من صور الكتاب لخطة جاهزة' },
  { href: '/map', icon: 'book', title: 'دروس المنهج', sub: 'اختار الدرس من الفهرس الرسمي' },
  { href: '/lesson', icon: 'lesson', title: 'تحضير درس', sub: 'خطة كاملة بالدقايق' },
  { href: '/game', icon: 'game', title: 'لعبة للدرس', sub: 'تفاعلية على السبورة' },
  { href: '/bank', icon: 'exam', title: 'بنك أسئلة الدرس', sub: 'مرتّب من الأسهل للأصعب' },
  { href: '/exam', icon: 'exam', title: 'أسئلة واختبار', sub: 'مع الإجابات النموذجية' },
  { href: '/worksheet', icon: 'worksheet', title: 'ورقة عمل', sub: 'جاهزة للطبع' },
  { href: '/simplify', icon: 'bulb', title: 'تبسيط مفهوم', sub: 'بمستوى الصف' },
  { href: '/presentations', icon: 'slides', title: 'عرض PowerPoint', sub: 'سلايدات وملاحظات شرح' },
  { href: '/grade', icon: 'exam', title: 'تصحيح أوراق', sub: 'درجة لكل طالب' },
  { href: '/stories', icon: 'bulb', title: 'حكاية متحركة', sub: 'مشاهد متحركة للحصة' },
  { href: '/video', icon: 'video', title: 'فيديو شرح', sub: 'شرح بالصوت والصورة' },
  { href: '/media', icon: 'video', title: 'مكتبة الميديا', sub: 'فيديو وعروض جاهزة للدرس' },
  { href: '/lab', icon: 'spark', title: 'أدوات المواد', sub: 'محاكي علوم ولوحة رياضيات وخريطة' },
  { href: '/board', icon: 'works', title: 'سبورة الدرس', sub: 'اكتب وارسم قدام الفصل' },
  { href: '/map-egypt', icon: 'works', title: 'خريطة مصر', sub: '٢٧ محافظة — اضغط تشوف العاصمة' },
  { href: '/parents', icon: 'users', title: 'رسالة لولي الأمر', sub: 'تلات رسائل جاهزة بالعامية' },
  { href: '/levels', icon: 'book', title: 'تدرّج النص', sub: 'نفس النص بثلاث مستويات قراءة' },
  { href: '/classroom', icon: 'clock', title: 'وضع الفصل', sub: 'مؤقّت واختيار طالب ومجموعات' },
  { href: '/prompts', icon: 'spark', title: 'مكتبة الأوامر', sub: 'جمل جاهزة تنسخها للمساعد' },
  { href: '/docs', icon: 'worksheet', title: 'مستندات صفّية', sub: 'تذكرة خروج، رسالة، روبرك' },
  { href: '/plan', icon: 'book', title: 'خطة المنهج', sub: 'توزيع الترم وهيكل الحصة' },
  { href: '/library', icon: 'works', title: 'مكتبة المحتوى', sub: 'دروس جاهزة تنسخها مجانًا' },
  { href: '/coverage', icon: 'book', title: 'خريطة المنهج', sub: 'الجاهز والناقص لكل درس' },
  { href: '/games/cube', icon: 'game', title: 'لعبة المكعّب', sub: 'مكعّب 3D يتلعب على السبورة' },
  { href: '/school', icon: 'user', title: 'المدرسة', sub: 'اسم المدرسة والسنة والترم' },
];

export default function HomeClient({ name, isAdmin, recent = [], packSource = null }) {
  const cards = resumeCards(recent, 3);
  const resume = packResume(packSource);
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

        <UsageBar />

        {(cards.length > 0 || resume) && (
          <div style={{ margin: '22px 0 4px' }}>
            <div className="between" style={{ marginBottom: 10 }}>
              <h2 className="h" style={{ fontSize: 16 }}>فين وصلت</h2>
              <Link href="/works" className="muted fs12">كل أعمالي</Link>
            </div>
            {resume && (
              <Link href={resume.href} className="card between" style={{ padding: 14, marginBottom: 10, textDecoration: 'none', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ minWidth: 200 }}>
                  <div className="h" style={{ fontSize: 14.5 }}>كمّل حزمة: {resume.lesson}</div>
                  <div className="help" style={{ marginTop: 2 }}>الجاهز بيتخدم من المخزن، والناقص بس اللي بيتولّد.</div>
                </div>
                <span className="btn sm">افتح الحزمة</span>
              </Link>
            )}
            {cards.length > 0 && (
              <div className="grid-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}>
                {cards.map((c) => (
                  <Link key={c.id} href={c.href} className="card" style={{ padding: 12, textDecoration: 'none' }}>
                    <div className="between" style={{ gap: 8 }}>
                      <span className="muted fs12">{c.kindAr}</span>
                      <span className={c.approved ? 'chip sm on' : 'chip sm'}>{c.approved ? 'معتمد' : 'مسودة'}</span>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: 13.5, marginTop: 6 }}>{c.title}</div>
                    <div className="help" style={{ margin: '2px 0 0' }}>{[c.subject, c.grade].filter(Boolean).join(' · ')}</div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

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
