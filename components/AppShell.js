'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon from './Icons';
import BottomNav from './BottomNav';
import ThemeToggle from './ThemeToggle';

export const NAV_ITEMS = [
  { href: '/home', label: 'الرئيسية', icon: 'home' },
  { href: '/chat', label: 'المساعد', icon: 'chat' },
  { href: '/works', label: 'أعمالي', icon: 'works' },
  { href: '/presentations', label: 'عروض PowerPoint', icon: 'slides' },
  { href: '/games', label: 'ألعاب الدرس', icon: 'game' },
  { href: '/grade', label: 'تصحيح الأوراق', icon: 'exam' },
  { href: '/stories', label: 'حكاية متحركة', icon: 'bulb' },
  { href: '/curricula', label: 'المناهج', icon: 'book' },
  { href: '/account', label: 'حسابي', icon: 'user' },
];

export default function AppShell({ user, children }) {
  const path = usePathname() || '';
  const isOn = (href) => path === href || (href !== '/home' && path.startsWith(`${href}/`));
  const first = (user?.fullName || 'معلم').trim().charAt(0) || 'م';

  return (
    <div className="app-frame">
      {/* الشريط الجانبي — بيظهر على الديسكتوب بس */}
      <aside className="sidebar" aria-label="تنقّل">
        <div className="sidebar-brand">
          <span className="dot">أ</span>
          <div>
            <div className="name">أُفُق</div>
            <div className="sub">مساعد المعلم</div>
          </div>
        </div>

        <nav className="side-nav">
          {NAV_ITEMS.map((it) => (
            <Link key={it.href} href={it.href} className={`side-link ${isOn(it.href) ? 'on' : ''}`}>
              <Icon name={it.icon} size={19} />
              {it.label}
            </Link>
          ))}
          {user?.role === 'admin' && (
            <Link href="/admin" className={`side-link ${isOn('/admin') ? 'on' : ''}`}>
              <Icon name="gear" size={19} />
              لوحة الأدمن
            </Link>
          )}
        </nav>

        <div style={{ padding: '0 12px 10px' }}>
          <ThemeToggle />
        </div>

        <div className="sidebar-foot">
          <Link href="/account" className="side-user">
            <span className="avatar">{first}</span>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user?.fullName || 'معلم'}
              </div>
              <div className="muted" style={{ fontSize: 10.5 }}>
                {user?.role === 'admin' ? 'أدمن' : 'معلم'}
              </div>
            </div>
          </Link>
        </div>
      </aside>

      <div className="screen">
        {children}
        <BottomNav />
      </div>
    </div>
  );
}
