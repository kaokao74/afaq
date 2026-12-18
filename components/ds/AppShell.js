'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import Icon from './Icon';

/* ===========================================================
   إطار التطبيق: شريط جانبي كحلي + شريط علوي وتبويبات على الهاتف.
   بيستخدم في app/(app)/layout.js:
       <AppShell name={user?.fullName} role={user?.role}>{children}</AppShell>
   =========================================================== */

const GROUPS = [
  {
    label: 'الأساس',
    items: [
      { href: '/home', icon: 'home', label: 'الرئيسية' },
      { href: '/chat', icon: 'chat', label: 'المساعد' },
      { href: '/works', icon: 'works', label: 'أعمالي' },
    ],
  },
  {
    label: 'التحضير',
    items: [
      { href: '/lesson', icon: 'lesson', label: 'تحضير درس' },
      { href: '/shoot', icon: 'book', label: 'صوّر الدرس' },
      { href: '/map', icon: 'map', label: 'دروس المنهج' },
      { href: '/plan', icon: 'chart', label: 'خطة المنهج' },
      { href: '/curricula', icon: 'library', label: 'المناهج' },
    ],
  },
  {
    label: 'التقييم',
    items: [
      { href: '/bank', icon: 'exam', label: 'بنك الأسئلة' },
      { href: '/exam', icon: 'worksheet', label: 'اختبار' },
      { href: '/worksheet', icon: 'print', label: 'ورقة عمل' },
      { href: '/grade', icon: 'check', label: 'تصحيح أوراق' },
    ],
  },
  {
    label: 'الفصل',
    items: [
      { href: '/games', icon: 'game', label: 'ألعاب الدرس' },
      { href: '/classroom', icon: 'clock', label: 'وضع الفصل' },
      { href: '/board', icon: 'spark', label: 'سبورة الدرس' },
      { href: '/stories', icon: 'bulb', label: 'حكاية متحركة' },
      { href: '/presentations', icon: 'slides', label: 'عرض PowerPoint' },
      { href: '/sims', icon: 'target', label: 'المحاكيات' },
    ],
  },
  {
    label: 'المكتبة والحساب',
    items: [
      { href: '/library/community', icon: 'users', label: 'مكتبة المعلمين' },
      { href: '/library', icon: 'library', label: 'مكتبة المحتوى' },
      { href: '/media', icon: 'video', label: 'مكتبة الميديا' },
      { href: '/docs', icon: 'copy', label: 'مستندات صفّية' },
      { href: '/school', icon: 'users', label: 'المدرسة' },
      { href: '/account', icon: 'user', label: 'حسابي' },
    ],
  },
];

const TABS = [
  { href: '/home', icon: 'home', label: 'الرئيسية' },
  { href: '/chat', icon: 'chat', label: 'المساعد' },
  { href: '/games', icon: 'game', label: 'ألعاب' },
  { href: '/works', icon: 'works', label: 'أعمالي' },
];

function initials(name) {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'أ';
  return parts.slice(0, 2).map((p) => p[0]).join('');
}

function NavContent({ name, role, pathname, onNavigate }) {
  return (
    <>
      <Link href="/home" className="nav__brand" onClick={onNavigate}>
        <span className="nav__logo">أ</span>
        <span>
          <span className="nav__name">أُفُق</span>
          <span className="nav__tag">مساعد المعلم</span>
        </span>
      </Link>

      <nav className="nav__sections" aria-label="التنقّل الرئيسي">
        {GROUPS.map((g) => (
          <div key={g.label} className="nav__group">
            <span className="nav__group-label">{g.label}</span>
            {g.items.map((it) => {
              const active = pathname === it.href || pathname.startsWith(it.href + '/');
              return (
                <Link
                  key={it.href}
                  href={it.href}
                  className={'nav__item' + (active ? ' is-active' : '')}
                  aria-current={active ? 'page' : undefined}
                  onClick={onNavigate}
                >
                  <Icon name={it.icon} size={17} />
                  <span>{it.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="nav__foot">
        {role === 'admin' && (
          <Link href="/admin" className="nav__item" onClick={onNavigate}>
            <Icon name="target" size={17} />
            <span>لوحة الأدمن</span>
          </Link>
        )}
        <Link href="/school" className="nav__user" onClick={onNavigate}>
          <span className="avatar">{initials(name)}</span>
          <span className="nav__user-meta">
            <span className="nav__user-name">{name || 'معلّم'}</span>
            <span className="nav__user-role">المدرسة والسنة والترم</span>
          </span>
        </Link>
      </div>
    </>
  );
}

export default function AppShell({ name = '', role = '', children }) {
  const pathname = usePathname() || '/home';
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(false);

  // الثيم: محفوظ في localStorage، وبيتحط على <html data-theme>
  useEffect(() => {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('afaq-theme') : null;
    const isDark = saved === 'dark';
    setDark(isDark);
    document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
  }, []);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? 'dark' : 'light';
    try { localStorage.setItem('afaq-theme', next ? 'dark' : 'light'); } catch {}
  }

  useEffect(() => { setOpen(false); }, [pathname]);

  return (
    <div className="app-frame">
      <aside className="nav nav--desktop">
        <NavContent name={name} role={role} pathname={pathname} />
      </aside>

      <div className="screen">
        <header className="topbar">
          <button className="btn btn--ghost btn--icon" type="button" onClick={() => setOpen(true)} aria-label="القائمة">
            <Icon name="menu" size={20} />
          </button>
          <span className="topbar__title">أُفُق</span>
          <span className="topbar__spacer" />
          <button className="btn btn--ghost btn--icon" type="button" onClick={toggleTheme} aria-label="الوضع الليلي">
            <Icon name={dark ? 'sun' : 'moon'} size={18} />
          </button>
        </header>

        {children}

        <nav className="tabbar" aria-label="التنقّل السريع">
          <div className="tabbar__inner">
            {TABS.map((t) => {
              const active = pathname === t.href || pathname.startsWith(t.href + '/');
              return (
                <Link key={t.href} href={t.href} className={'tabbar__item' + (active ? ' is-active' : '')}>
                  <Icon name={t.icon} size={20} />
                  <span>{t.label}</span>
                </Link>
              );
            })}
            <button type="button" className="tabbar__item" onClick={() => setOpen(true)}>
              <Icon name="menu" size={20} />
              <span>المزيد</span>
            </button>
          </div>
        </nav>
      </div>

      {open && (
        <>
          <div className="drawer-backdrop" onClick={() => setOpen(false)} />
          <div className="drawer">
            <aside className="nav" onClick={(e) => { if (e.target.closest('a')) setOpen(false); }}>
              <NavContent name={name} role={role} pathname={pathname} />
              <button type="button" className="switch" onClick={toggleTheme} style={{ padding: '10px 8px', color: 'var(--chrome-fg-2)' }}>
                <span className="switch__track" aria-hidden="true" />
                <span>{dark ? 'الوضع النهاري' : 'الوضع الليلي'}</span>
              </button>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
