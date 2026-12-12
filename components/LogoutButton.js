'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function LogoutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function logout() {
    setBusy(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {}
    router.push('/');
    router.refresh();
  }
  return <button className="btn danger" onClick={logout} disabled={busy}>{busy ? 'بيخرج…' : 'تسجيل خروج'}</button>;
}
