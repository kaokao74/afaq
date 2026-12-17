import { createClient, getCurrentUser } from '@/lib/supabase/server';
import SchoolClient from '@/components/SchoolClient';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'المدرسة — أُفُق' };

export default async function SchoolPage() {
  const user = await getCurrentUser();
  const supabase = await createClient();

  let total = 0;
  let approved = 0;
  try {
    const { count } = await supabase
      .from('generations')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user?.id || '00000000-0000-0000-0000-000000000000');
    total = count || 0;
    const { count: ok } = await supabase
      .from('generations')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user?.id || '00000000-0000-0000-0000-000000000000')
      .not('approved_at', 'is', null);
    approved = ok || 0;
  } catch {
    total = 0;
    approved = 0;
  }

  return (
    <SchoolClient
      teacher={user?.fullName || ''}
      school={user?.school || ''}
      total={total}
      approved={approved}
    />
  );
}
