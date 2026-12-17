import { createClient, getCurrentUser } from '@/lib/supabase/server';
import WorksList from '@/components/WorksList';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'أعمالي — أُفُق' };

export default async function WorksPage() {
  const supabase = await createClient();
  const user = await getCurrentUser();
  const { data: rows } = await supabase
    .from('generations')
    .select('id, kind, title, subject, grade, created_at')
    .eq('user_id', user?.id || '00000000-0000-0000-0000-000000000000')
    .order('created_at', { ascending: false })
    .limit(60);

  return <WorksList rows={rows || []} />;
}
