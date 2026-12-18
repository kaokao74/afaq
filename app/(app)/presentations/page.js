import { createClient, getCurrentUser } from '@/lib/supabase/server';
import PresentationsClient from '@/components/PresentationsClient';
import '@/app/ds/deck-figure.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'عروض PowerPoint — أُفُق' };

export default async function PresentationsPage() {
  const user = await getCurrentUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from('generations')
    .select('id, title, subject, grade, created_at')
    .eq('kind', 'lesson')
    .order('created_at', { ascending: false })
    .limit(60);

  return <PresentationsClient lessons={data || []} userName={user?.fullName || ''} />;
}
