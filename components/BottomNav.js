'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon from './Icons';

const ITEMS = [
  { href: '/home', label: 'الرئيسية', icon: 'home' },
  { href: '/chat', label: 'المساعد', icon: 'chat' },
  { href: '/works', label: 'أعمالي', icon: 'works' },
  { href: '/curricula', label: 'المناهج', icon: 'book' },
  { href: '/account', label: 'حسابي', icon: 'user' },
];

export default function BottomNav() {
  const path = usePathname() || '';
  return (
    <nav className="nav" aria-label="تنقّل">
      {ITEMS.map((it) => {
        const on = path === it.href || (it.href !== '/home' && path.startsWith(`${it.href}/`));
        return (
          <Link key={it.href} href={it.href} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}>
            <Icon name={it.icon} size={21} />
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}
