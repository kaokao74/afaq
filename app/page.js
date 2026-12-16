import Link from 'next/link';
import ThemeToggle from '@/components/ThemeToggle';
import Icon from '@/components/Icons';

// ===========================================================
// صفحة التعريف العامة: بتتفتح من غير تسجيل
// بتقول الأداة بتعمل إيه، بتعرض مثال مخرج، وبتوصل للدخول
// ===========================================================

const TOOLS = [
  { icon: 'lesson', title: 'تحضير الدرس', line: 'خطة درس بأهداف وخطوات ودقايق، من صفحات كتابك.' },
  { icon: 'exam', title: 'امتحان بمواصفات', line: 'اختار عدد أسئلة الاختيار والصح/الخطأ والمقالي.' },
  { icon: 'slides', title: 'بوربوينت جاهز', line: 'عرض .pptx بملاحظات شرح لكل سلايد، وينفع تطبعه PDF.' },
  { icon: 'game', title: 'ألعاب صفّية', line: 'لعبة على البروجيكتور، أو غرفة بكود وQR ودرجات حيّة.' },
  { icon: 'worksheet', title: 'ورقة عمل', line: 'تمارين متدرجة بمساحة إجابة، ونموذج إجابة للمعلم.' },
  { icon: 'spark', title: 'حكاية متحركة', line: 'موضوع الدرس في مشاهد مرسومة، للشرح أو للتحفيز.' },
  { icon: 'video', title: 'فيديو شرح', line: 'سكريبت وصور متحركة بصوت، من غير أي خدمة مدفوعة.' },
  { icon: 'chat', title: 'مساعد من المنهج', line: 'تسأل، والجواب من صفحات كتابك مع رقم الصفحة.' },
];

const STEPS = [
  ['ارفع الكتاب', 'PDF أو Word. الكتاب بيتفهرس صفحة صفحة، والكتب المصوّرة بتتقري بالـOCR.'],
  ['اختار الأداة', 'اكتب اسم الدرس، وسيب الباقي على أُفُق: التحضير والامتحان والعرض واللعبة والورقة.'],
  ['نزّل أو اعرض', 'Word وPDF وPowerPoint، أو افتح اللعبة على البروجيكتور وشارك الطلاب بكود.'],
];

export default function LandingPage() {
  return (
    <div className="lp">
      <header className="lp-head">
        <div className="lp-wrap lp-head-row">
          <div className="lp-brand">
            <span className="lp-logo">أ</span>
            <span>أُفُق</span>
          </div>
          <nav className="lp-nav">
            <a href="#tools">الأدوات</a>
            <a href="#sample">مثال</a>
            <a href="#how">بيشتغل إزاي</a>
          </nav>
          <div className="lp-head-actions">
            <ThemeToggle />
            <Link href="/login" className="chip">دخول</Link>
            <Link href="/signup" className="btn sm">ابدأ</Link>
          </div>
        </div>
      </header>

      <section className="lp-hero">
        <div className="lp-wrap lp-hero-grid">
          <div>
            <div className="lp-eyebrow">مساعد المعلم — من المنهج المصري</div>
            <h1 className="lp-h1">
              من كتاب الوزارة إلى <span>حصة جاهزة</span> في دقيقة
            </h1>
            <p className="lp-lead">
              ارفع كتاب المادة مرة واحدة. أُفُق بيقراه صفحة صفحة، وبعدها أي درس بتطلبه بيخرج منه:
              تحضير، امتحان، بوربوينت، لعبة، ورقة عمل، وحكاية — وكل مخرج معاه رقم الصفحة اللي اتاخد منها.
            </p>
            <div className="lp-cta">
              <Link href="/signup" className="btn">ابدأ مجانًا</Link>
              <a href="#sample" className="btn ghost">شوف مثال من المخرج</a>
            </div>
            <div className="lp-chips">
              <span className="chip">عربي بالكامل</span>
              <span className="chip">من غير تسجيل لرؤية المثال</span>
              <span className="chip">مفيش إعلانات</span>
            </div>
          </div>

          <div className="lp-hero-card" aria-hidden="true">
            <div className="lp-mini">
              <div className="lp-mini-top">
                <span className="lp-mini-dot" />
                <span>الكسور — الحصة الأولى</span>
              </div>
              <div className="lp-mini-row"><b>الهدف</b><span>يقارن بين كسرين بمقامين مختلفين</span></div>
              <div className="lp-mini-row"><b>التهيئة</b><span>٥ دقايق — سؤال عن تقسيم تورتة</span></div>
              <div className="lp-mini-row"><b>الشرح</b><span>٢٠ دقيقة — البسط والمقام</span></div>
              <div className="lp-mini-row"><b>نشاط</b><span>كل مجموعة تقسم ورقة ٤ أجزاء</span></div>
              <div className="lp-mini-foot">
                <span className="chip">صفحة ١٢</span>
                <span className="chip">صفحة ١٣</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="tools" className="lp-section">
        <div className="lp-wrap">
          <h2 className="lp-h2">ثماني أدوات، كلها من نفس الكتاب</h2>
          <p className="lp-sub">تفتح الأداة، تكتب اسم الدرس، وتاخد المخرج. مفيش إعدادات طويلة.</p>
          <div className="lp-tools">
            {TOOLS.map((t) => (
              <div className="lp-tool" key={t.title}>
                <span className="lp-tool-ico"><Icon name={t.icon} size={20} /></span>
                <div className="lp-tool-title">{t.title}</div>
                <div className="lp-tool-line">{t.line}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="sample" className="lp-section lp-section-alt">
        <div className="lp-wrap lp-sample-grid">
          <div>
            <h2 className="lp-h2">شكل المخرج</h2>
            <p className="lp-sub">
              ده نموذج توضيحي بنفس ترتيب المخرج اللي بتاخده من الأداة. المخرج كامل فيه الأهداف، خطوات بدقايق، نشاط، تقييم سريع،
              وواجب — وكله متعلّم على صفحات الكتاب.
            </p>
            <ul className="lp-list">
              <li>كل خطوة معاها وقتها بالدقايق، فتوزيع الحصة بيكون واقعي.</li>
              <li>المصادر بتظهر بأرقام الصفحات اللي المخرج اتاخد منها فعلًا.</li>
              <li>بينزل Word وPDF، وجاهز للطباعة أو للعرض على البروجيكتور.</li>
            </ul>
            <div className="lp-cta">
              <Link href="/signup" className="btn">جرّبه على كتابك</Link>
            </div>
          </div>

          <div className="lp-sample">
            <div className="lp-sample-head">
              <span>تحضير: الكسور — الحصة الأولى</span>
              <span className="chip">رياضيات · الرابع الابتدائي</span>
            </div>
            <div className="lp-sample-body">
              <div className="lp-sample-label">الأهداف</div>
              <ol className="lp-ol">
                <li>يتعرّف على مفهوم الكسر كجزء من كل.</li>
                <li>يقارن بين كسرين لهما المقام نفسه.</li>
              </ol>
              <div className="lp-sample-label">خطوات الحصة</div>
              <div className="lp-step"><span>تهيئة</span><b>خمس دقايق</b><p>سؤال: لو قسّمنا تورتة ٨ أجزاء وأخدنا ٣، إيه اسم الجزء؟</p></div>
              <div className="lp-step"><span>شرح</span><b>عشرين دقيقة</b><p>البسط بيقول خدنا كام جزء، والمقام بيقول الأجزاء كلها كام.</p></div>
              <div className="lp-step"><span>نشاط</span><b>عشر دقايق</b><p>كل مجموعة تقسم ورقة ٤ أجزاء وتكتب الكسر على السبورة.</p></div>
              <div className="lp-sample-foot">
                <span className="chip">صفحة ١٢</span>
                <span className="chip">صفحة ١٣</span>
                <span className="lp-note">مثال توضيحي من مخرج الأداة</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="how" className="lp-section">
        <div className="lp-wrap">
          <h2 className="lp-h2">بيشتغل إزاي</h2>
          <div className="lp-steps">
            {STEPS.map(([title, line], i) => (
              <div className="lp-step-card" key={title}>
                <div className="lp-step-n">{i + 1}</div>
                <div className="lp-tool-title">{title}</div>
                <div className="lp-tool-line">{line}</div>
              </div>
            ))}
          </div>
          <div className="lp-note-line">
            مخرجاتك بتتخزن في حسابك، ولينك الطلاب بيتعمل بإيدك وقت ما تحب.
          </div>
        </div>
      </section>

      <section className="lp-final">
        <div className="lp-wrap lp-final-inner">
          <h2 className="lp-h2" style={{ margin: 0 }}>جاهز تجرّب على درس واحد؟</h2>
          <div className="lp-cta" style={{ margin: 0 }}>
            <Link href="/signup" className="btn">اعمل حساب</Link>
            <Link href="/login" className="btn ghost">عندي حساب</Link>
          </div>
        </div>
      </section>

      <footer className="lp-foot">
        <div className="lp-wrap lp-foot-row">
          <span>أُفُق — مساعد المعلم. مشروع تخرج.</span>
          <span className="lp-foot-links">
            <Link href="/login">دخول</Link>
            <Link href="/signup">حساب جديد</Link>
          </span>
        </div>
      </footer>
    </div>
  );
}
