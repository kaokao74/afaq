'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { usePrefs } from '@/lib/usePrefs';
import { GRADES, SUBJECTS } from '@/lib/format';
import { resumeCards, packResume } from '@/lib/home';
import UsageBar from '@/components/UsageBar';
import Icon from '@/components/ds/Icon';
import PageHead from '@/components/ds/PageHead';

/* ===========================================================
   الرئيسية — ١٨ ديسمبر
   المستخدم (معلّم مش تقني) قال: «خلي الـUI بسيط على المعلم».
   اللي اتغيّر:
   • أول حاجة بيشوفها ٦ أزرار كبيرة بدل ٢٨ أداة مبعترة.
   • الباقي كله تحت «كل الأدوات» مقسّم ٤ مجموعات مفهومة.
   • كل زرار جنبه سطر واحد بيقول هو بيعمل إيه، بكلام عادي.
   نفس المنطق والـprops زي قبل: name / isAdmin / recent / packSource
   =========================================================== */

/* الأزرار الستة اللي المعلم بيستخدمها كل يوم */
const PRIMARY = [
  { href: '/lesson', icon: 'lesson', title: 'حضّر درس', sub: 'خطة الحصة كاملة بالدقايق، تقراها في الفصل' },
  { href: '/exam', icon: 'exam', title: 'امتحان أو أسئلة', sub: 'أسئلة من الدرس مع الإجابات النموذجية' },
  { href: '/games', icon: 'game', title: 'لعبة للفصل', sub: 'الطلبة يلعبوا ويتنافسوا على السبورة' },
  { href: '/presentations', icon: 'slides', title: 'عرض تشرح منه', sub: 'سلايدات وكلام تقوله، وتنزّله بوربوينت' },
  { href: '/board', icon: 'spark', title: 'السبورة', sub: 'اكتب وارسم · دوس «كبّر» تبقى بطول الشاشة', brand: true },
  { href: '/shoot', icon: 'book', title: 'صوّر صفحة من الكتاب', sub: 'صورة واحدة وتطلع لك خطة الدرس' },
];

/* كل الأدوات، مقسّمة أربع مجموعات بترتيب شغل المعلم */
const GROUPS = [
  {
    label: 'التحضير',
    hint: 'من اسم الدرس لمخرج جاهز',
    tools: [
      { href: '/lesson', icon: 'lesson', title: 'تحضير درس', sub: 'خطة كاملة بالدقايق' },
      { href: '/shoot', icon: 'book', title: 'صوّر الدرس', sub: 'من صورة الكتاب لخطة جاهزة' },
      { href: '/map', icon: 'map', title: 'دروس المنهج', sub: 'اختار الدرس من الفهرس' },
      { href: '/plan', icon: 'chart', title: 'خطة المنهج', sub: 'توزيع الترم على الحصص' },
      { href: '/levels', icon: 'library', title: 'تدرّج النص', sub: 'نفس النص بثلاث مستويات قراءة' },
      { href: '/simplify', icon: 'bulb', title: 'تبسيط مفهوم', sub: 'بمستوى الصف' },
    ],
  },
  {
    label: 'الامتحان والدرجات',
    hint: 'أسئلة ودرجات وورق',
    tools: [
      { href: '/exam', icon: 'worksheet', title: 'أسئلة واختبار', sub: 'مع الإجابات النموذجية' },
      { href: '/bank', icon: 'exam', title: 'بنك أسئلة الدرس', sub: 'مرتّب من الأسهل للأصعب' },
      { href: '/worksheet', icon: 'print', title: 'ورقة عمل', sub: 'جاهزة للطبع' },
      { href: '/grade', icon: 'check', title: 'تصحيح أوراق', sub: 'درجة لكل طالب' },
      { href: '/docs', icon: 'copy', title: 'مستندات صفّية', sub: 'تذكرة خروج ورسالة وروبرك' },
    ],
  },
  {
    label: 'الشرح والنشاط في الفصل',
    hint: 'حاجات تعرضها على شاشة الفصل',
    tools: [
      { href: '/presentations', icon: 'slides', title: 'عرض PowerPoint', sub: 'سلايدات وملاحظات شرح' },
      { href: '/video', icon: 'video', title: 'فيديو شرح', sub: 'شرح بالصوت والصورة' },
      { href: '/stories', icon: 'bulb', title: 'حكاية متحركة', sub: 'مشاهد متحركة للحصة' },
      { href: '/sims', icon: 'target', title: 'تجارب ومحاكاة', sub: '٢٨ محاكاة تفاعلية' },
      { href: '/classroom', icon: 'clock', title: 'وضع الفصل', sub: 'مؤقّت واختيار طالب ومجموعات' },
    ],
  },
  {
    label: 'الألعاب',
    hint: 'تتلعب على السبورة أو بكود للطلبة',
    tools: [
      { href: '/games', icon: 'game', title: 'ألعاب الدرس', sub: 'مكتبة ألعاب كاملة' },
      { href: '/game', icon: 'spark', title: 'لعبة سريعة', sub: 'لعبة من درس معيّن' },
      { href: '/games/cube', icon: 'star', title: 'لعبة المكعّب', sub: 'مكعّب 3D على السبورة' },
    ],
  },
  {
    label: 'مكتبتي وإعداداتي',
    hint: 'محتوى جاهز وإعدادات المدرسة',
    tools: [
      { href: '/works', icon: 'works', title: 'أعمالي', sub: 'كل اللي عملته محفوظ' },
      { href: '/library', icon: 'works', title: 'مكتبة المحتوى', sub: 'دروس جاهزة تنسخها' },
      { href: '/media', icon: 'video', title: 'مكتبة الميديا', sub: 'فيديو وعروض جاهزة' },
      { href: '/prompts', icon: 'spark', title: 'مكتبة الأوامر', sub: 'جمل جاهزة للمساعد' },
      { href: '/coverage', icon: 'chart', title: 'خريطة المنهج', sub: 'الجاهز والناقص لكل درس' },
      { href: '/school', icon: 'user', title: 'المدرسة', sub: 'الاسم والسنة والترم' },
      { href: '/parents', icon: 'users', title: 'رسالة لولي الأمر', sub: 'تلات رسائل جاهزة' },
      { href: '/lab', icon: 'target', title: 'أدوات المواد', sub: 'محاكي علوم ورياضيات وخريطة' },
      { href: '/map-egypt', icon: 'map', title: 'خريطة مصر', sub: '٢٧ محافظة بالعواصم' },
    ],
  },
];

const ALL_COUNT = (() => {
  const seen = new Set();
  for (const g of GROUPS) for (const t of g.tools) seen.add(t.href);
  return seen.size;
})();

const KIND_AR = {
  lesson: 'تحضير', exam: 'اختبار', worksheet: 'ورقة عمل', game: 'لعبة',
  presentation: 'عرض', story: 'حكاية', video: 'فيديو', bank: 'بنك أسئلة', pack: 'حزمة',
};

export default function HomeClient({ name, isAdmin, recent = [], packSource = null }) {
  const cards = resumeCards(recent, 3);
  const resume = packResume(packSource);
  const [prefs, save] = usePrefs();
  const [q, setQ] = useState('');
  const [showAll, setShowAll] = useState(false);
  // مجموعة واحدة مفتوحة في المرة: ٢٨ أداة مرة واحدة بتربك المعلم
  const [openGroup, setOpenGroup] = useState(GROUPS[0].label);

  const first = (name || '').trim().split(/\s+/).slice(0, 2).join(' ');

  const groups = useMemo(() => {
    const needle = q.trim();
    if (!needle) return GROUPS;
    return GROUPS
      .map((g) => ({ ...g, tools: g.tools.filter((t) => (t.title + ' ' + t.sub).includes(needle)) }))
      .filter((g) => g.tools.length > 0);
  }, [q]);

  const shown = groups.reduce((n, g) => n + g.tools.length, 0);

  return (
    <>
      <div className="page">
        <PageHead
          eyebrow={isAdmin ? 'حساب أدمن' : 'لوحة المعلم'}
          title={first ? `أهلاً يا ${first}` : 'أهلاً بيك'}
          sub="اختار الصف والمادة مرة واحدة، وبعدها اضغط على اللي محتاجه."
          actions={
            <>
              <Link href="/works" className="btn btn--secondary">
                <Icon name="works" size={16} />
                أعمالي
              </Link>
              <Link href="/chat" className="btn">
                <Icon name="chat" size={16} />
                المساعد
              </Link>
            </>
          }
        />

        {/* الهيرو: الاختيار الأساسي بس — من غير أرقام تشتّت */}
        <section className="hero">
          <div className="hero__main">
            <div className="hero__eyebrow">
              <Icon name="target" size={14} />
              بتدرّس إيه؟
            </div>
            <div>
              <h2 className="hero__title">{prefs.subject || 'اختار المادة'}</h2>
              <p className="hero__sub">
                {prefs.grade ? `${prefs.grade} — كل الأدوات بتفتح على الاختيار ده` : 'اختار الصف، وبعدها المادة.'}
              </p>
            </div>

            <div className="hero__controls">
              <select
                className="select"
                aria-label="الصف"
                value={prefs.grade}
                onChange={(e) => save({ grade: e.target.value })}
              >
                {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
              <div className="chips">
                {SUBJECTS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className="chip"
                    aria-pressed={prefs.subject === s}
                    onClick={() => save({ subject: s })}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="hero__side">
            <div className="hero__usage"><UsageBar compact /></div>
          </div>
        </section>

        {/* فين وصلت */}
        {(cards.length > 0 || resume) && (
          <section className="section">
            <div className="section__head">
              <h2 className="section__title">فين وصلت</h2>
              <Link href="/works" className="btn btn--link btn--sm">كل أعمالي</Link>
            </div>

            {resume && (
              <Link
                href={resume.href}
                className="card card--brand card--interactive row--between"
                style={{ textDecoration: 'none', padding: 'var(--sp-3) var(--sp-4)' }}
              >
                <div className="row" style={{ gap: 'var(--sp-3)', minWidth: 0 }}>
                  <span className="badge">حزمة مفتوحة</span>
                  <span className="t-h3" style={{ fontSize: 'var(--fs-sm)' }}>{resume.lesson}</span>
                  <span className="t-meta">الجاهز بيتخدم من المخزن، والناقص بس اللي بيتولّد</span>
                </div>
                <span className="btn btn--secondary btn--sm">
                  افتح الحزمة
                  <Icon name="arrow" size={15} />
                </span>
              </Link>
            )}

            {cards.length > 0 && (
              <div className="grid grid--3">
                {cards.map((c) => (
                  <Link key={c.id} href={c.href} className="card card--interactive" style={{ textDecoration: 'none' }}>
                    <div className="row--between" style={{ marginBottom: 6 }}>
                      <span className="t-meta">{c.kindAr || KIND_AR[c.kind] || 'عمل'}</span>
                      <span className={'badge' + (c.approved ? ' badge--ok' : ' badge--neutral')}>
                        <span className="badge__dot" />
                        {c.approved ? 'معتمد' : 'مسودة'}
                      </span>
                    </div>
                    <div className="t-h3" style={{ fontSize: 'var(--fs-sm)' }}>{c.title}</div>
                    <div className="t-meta" style={{ marginTop: 2 }}>
                      {[c.subject, c.grade].filter(Boolean).join(' · ')}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        )}

        {/* أهم الأدوات: ستة أزرار كبيرة */}
        <section className="section" id="tools">
          <div className="section__head">
            <div>
              <h2 className="section__title">هتعمل إيه دلوقتي؟</h2>
              <p className="section__hint">اختار حاجة واحدة بس — الباقي موجود تحت لو احتجته.</p>
            </div>
          </div>

          {!recent.length && (
            <div className="first-tip">
              <Icon name="info" size={16} />
              <span>أول مرة؟ اختار الصف والمادة، وبعدها اضغط على أي زرار — كل حاجة بتتحفظ لوحدها في «أعمالي».</span>
            </div>
          )}

          <div className="primary-grid">
            {PRIMARY.map((t) => (
              <Link
                key={t.href}
                href={t.href}
                className={'tool-card tool-card--lg' + (t.brand ? ' tool-card--brand' : '')}
              >
                <span className="tool-card__ico"><Icon name={t.icon} size={22} /></span>
                <span className="tool-card__text">
                  <span className="tool-card__title">{t.title}</span>
                  <span className="tool-card__sub">{t.sub}</span>
                </span>
                <span className="tool-card__go"><Icon name="chevron" size={18} /></span>
              </Link>
            ))}
          </div>
        </section>

        {/* كل الأدوات: مقفولة لحد ما يحتاجها */}
        <section className="section">
          <button
            type="button"
            className="btn btn--secondary all-tools__toggle"
            aria-expanded={showAll}
            onClick={() => setShowAll((v) => !v)}
          >
            <Icon name={showAll ? 'x' : 'plus'} size={16} />
            {showAll ? 'اقفل كل الأدوات' : `كل الأدوات (${ALL_COUNT})`}
          </button>

          {showAll && (
            <>
              <div className="section__head">
                <div>
                  <h2 className="section__title">كل الأدوات</h2>
                  <p className="section__hint">{ALL_COUNT} أداة في {GROUPS.length} مجموعات — كلها بتقرأ من نفس الكتاب المفهرس.</p>
                </div>
                <div className="input-wrap" style={{ width: 'min(100%, 260px)' }}>
                  <span className="input-wrap__icon"><Icon name="search" size={16} /></span>
                  <input
                    className="input"
                    style={{ paddingInlineStart: 38 }}
                    placeholder="دوّر على أداة…"
                    aria-label="دوّر على أداة"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                  />
                </div>
              </div>

              {groups.map((g) => {
                const searching = Boolean(q.trim());
                const open = searching || openGroup === g.label;
                return (
                  <div key={g.label} className="group-fold" style={{ marginTop: 'var(--sp-2)' }}>
                    <button
                      type="button"
                      className="group-fold__head"
                      aria-expanded={open}
                      onClick={() => setOpenGroup(open ? '' : g.label)}
                    >
                      <Icon name={open ? 'chevron' : 'plus'} size={16} />
                      <span className="group-fold__title">{g.label}</span>
                      <span className="group-fold__meta">{g.tools.length} أدوات · {g.hint}</span>
                    </button>
                    {open && (
                      <div className="tool-grid">
                        {g.tools.map((t) => (
                          <Link key={t.href} href={t.href} className="tool-card">
                            <span className="tool-card__ico"><Icon name={t.icon} size={18} /></span>
                            <span className="tool-card__text">
                              <span className="tool-card__title">{t.title}</span>
                              <span className="tool-card__sub">{t.sub}</span>
                            </span>
                            <span className="tool-card__go"><Icon name="chevron" size={16} /></span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {shown === 0 && (
                <div className="empty">
                  <span className="empty__icon"><Icon name="search" size={22} /></span>
                  <span className="empty__title">مفيش أداة بالاسم ده</span>
                  <span className="empty__body">جرّب كلمة أقصر، زي «امتحان» أو «عرض» أو «لعبة».</span>
                  <button type="button" className="btn btn--secondary btn--sm empty__action" onClick={() => setQ('')}>
                    امسح البحث
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        {/* أول عمل */}
        {cards.length === 0 && !resume && (
          <section className="empty">
            <span className="empty__icon"><Icon name="spark" size={22} /></span>
            <span className="empty__title">لسه مفيش عمل محفوظ</span>
            <span className="empty__body">
              ابدأ من «حضّر درس» فوق — أول مخرج بيتحفظ لوحده ويظهر هنا، وتقدر ترجعله في أي وقت.
            </span>
            <div className="empty__action row">
              <Link href="/lesson" className="btn btn--sm">تحضير أول درس</Link>
              <Link href="/shoot" className="btn btn--secondary btn--sm">صوّر صفحة من الكتاب</Link>
            </div>
          </section>
        )}

        {/* المساعد */}
        <section className="card row--between" style={{ padding: 'var(--sp-5)' }}>
          <div style={{ minWidth: 240 }}>
            <h2 className="t-h3">عندك سؤال في المنهج؟</h2>
            <p className="t-sm muted" style={{ marginTop: 2 }}>
              اسأل المساعد، وهو يجاوب من كتابك وبيرجعلك رقم الصفحة.
            </p>
          </div>
          <Link href="/chat" className="btn">
            <Icon name="chat" size={16} />
            افتح المساعد
          </Link>
        </section>
      </div>
    </>
  );
}
