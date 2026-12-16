import Link from 'next/link';
import { providerLabel } from '@/lib/ai';
import LogoutButton from '@/components/LogoutButton';
import PageHead from '@/components/PageHead';
import ChangePassword from '@/components/ChangePassword';

export default function AccountView({ user }) {
  const provider = providerLabel();
  const isDemo = provider.startsWith('وضع تجريبي');

  return (
    <>
      <div className="head"><span className="dot">أ</span><span className="brand">حسابي</span></div>
      <div className="body">
        <div className="form-narrow" style={{ width: '100%' }}>
          <PageHead title="حسابي" sub="بياناتك وإعدادات المساعد." />
          <div className="card mb12">
            <div className="row" style={{ gap: 14 }}>
              <span className="avatar" style={{ width: 52, height: 52, fontSize: 20 }}>
                {(user?.fullName || 'م').trim().charAt(0)}
              </span>
              <div style={{ minWidth: 0 }}>
                <div className="h" style={{ fontSize: 17 }}>{user?.fullName || 'معلم'}</div>
                <div className="muted" style={{ fontSize: 12.5, marginTop: 2 }} dir="ltr">{user?.email}</div>
              </div>
            </div>
            <div className="divider" />
            <div className="between">
              <span className="help">الصلاحية</span>
              <span className="tag">{user?.role === 'admin' ? 'أدمن' : 'معلم'}</span>
            </div>
            {user?.school && (
              <div className="between" style={{ marginTop: 8 }}>
                <span className="help">المدرسة</span>
                <span style={{ fontSize: 12.5 }}>{user.school}</span>
              </div>
            )}
          </div>

          <div className="card mb12">
            <div className="h" style={{ fontSize: 13, color: 'var(--pink)', marginBottom: 8 }}>كلمة السر</div>
            <ChangePassword />
          </div>

          <div className="card mb12">
            <div className="h" style={{ fontSize: 13, color: 'var(--pink)', marginBottom: 8 }}>حالة خدمة التوليد</div>
            <div className="fs13" style={{ fontWeight: 600 }}>{provider}</div>
            <div className="help mt8">
              {isDemo
                ? 'الخدمة مش مربوطة دلوقتي، فالتطبيق بيرجّع مخرجات جاهزة. (مسؤول المنصة: ضيف مفتاح Gemini أو Groq في إعدادات النشر عشان المخرجات تبقى من منهجك.)'
                : 'الخدمة مربوطة، والمخرجات بتتولد من المنهج.'}
            </div>
          </div>

          {user?.role === 'admin' && (
            <Link href="/admin" className="list-item">
              <div className="list-ico">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14.7 6.3a4 4 0 1 0 5 5L21 21H3l9.7-14.7z" /></svg>
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13.5, fontWeight: 700 }}>لوحة الأدمن</div>
                <div className="muted" style={{ fontSize: 11.5 }}>رفع المناهج ومتابعة الفهرسة</div>
              </div>
              <div className="arrow">‹</div>
            </Link>
          )}

          <div style={{ paddingTop: 20, paddingBottom: 16 }}><LogoutButton /></div>
        </div>
      </div>
    </>
  );
}
