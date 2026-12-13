import Link from 'next/link';
import ThemeToggle from '@/components/ThemeToggle';

// شاشة البداية (t1): الشعار + زرّين
export default function LandingPage() {
  return (
    <div className="landing">
      <div style={{ position: 'absolute', top: 16, insetInlineStart: 16, zIndex: 5 }}><ThemeToggle /></div>
      <div className="landing-inner">
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
          <div
            style={{
              width: 96, height: 96, borderRadius: 32,
              background: 'linear-gradient(135deg,#E24E7F,#F7A8C4)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 18px 40px rgba(226,78,127,.35)',
            }}
          >
            <span className="h" style={{ fontSize: 32, color: '#fff' }}>أُفُق</span>
          </div>
          <div style={{ textAlign: 'center', marginTop: 8 }}>
            <div className="h" style={{ fontSize: 26 }}>أُفُق</div>
            <div style={{ fontSize: 13.5, color: '#8A6B77', marginTop: 8, lineHeight: 1.8 }}>
              مساعد المعلم بالذكاء الاصطناعي
              <br />
              تحضير · أفكار · ألعاب · امتحانات
            </div>
          </div>
          <div style={{ display: 'flex', gap: 7, marginTop: 12 }}>
            <span className="chip">من منهجك</span>
            <span className="chip">في دقيقة</span>
            <span className="chip">عربي</span>
          </div>
        </div>
        <div style={{ paddingBottom: 34, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <Link href="/signup" className="btn">ابدأ دلوقتي</Link>
          <Link href="/login" className="btn ghost">عندي حساب</Link>
        </div>
      </div>
    </div>
  );
}
