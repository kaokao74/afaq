import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getCurrentUser, isSupabaseConfigured } from '@/lib/supabase/server';
import AppShell from '@/components/ds/AppShell';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }) {
  // لو الإعدادات ناقصة، منكسرش الصفحة — بنقول للمستخدم يعمل إيه
  if (!isSupabaseConfigured) {
    return (
      <div className="app-frame">
        <div className="screen">
          <div className="head"><span className="dot">أ</span><span className="brand">أُفُق</span></div>
          <div className="body">
            <div className="card">
              <div className="h mb8">الإعدادات ناقصة</div>
              <p className="fs12 muted" style={{ lineHeight: 2 }}>
                ضيف <code>NEXT_PUBLIC_SUPABASE_URL</code> و <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> في
                ملف <code>.env.local</code> وبعدين شغّل السيرفر تاني.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const user = await getCurrentUser();
  if (!user) redirect('/login');

  return <AppShell name={user?.fullName || ''} role={user?.role || ''}>{children}</AppShell>;
}
