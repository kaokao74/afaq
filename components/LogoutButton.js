'use client';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export default function LogoutButton() {
  const router = useRouter();
  async function logout() {
    try {
      await createClient().auth.signOut();
    } catch {}
    router.push('/');
    router.refresh();
  }
  return <button className="btn danger" onClick={logout}>تسجيل خروج</button>;
}
