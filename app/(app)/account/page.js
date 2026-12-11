import { getCurrentUser } from '@/lib/supabase/server';
import AccountView from '@/components/AccountView';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'حسابي — أُفُق' };

export default async function AccountPage() {
  const user = await getCurrentUser();
  return <AccountView user={user} />;
}
