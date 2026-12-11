import { getCurrentUser } from '@/lib/supabase/server';
import HomeClient from './HomeClient';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'الرئيسية — أُفُق' };

export default async function HomePage() {
  const user = await getCurrentUser();
  return <HomeClient name={user?.fullName || ''} isAdmin={user?.role === 'admin'} />;
}
