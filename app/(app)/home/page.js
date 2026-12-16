import { getCurrentUser, createClient } from '@/lib/supabase/server';
import HomeClient from './HomeClient';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'الرئيسية — أُفُق' };

export default async function HomePage() {
  const user = await getCurrentUser();

  // آخر الأعمال + آخر حزمة: قراءة بس، مفيش أي توليد
  let recent = [];
  let packSource = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from('generations')
      .select('id, kind, title, subject, grade, created_at, inputs, curriculum_id, approved_at')
      .order('created_at', { ascending: false })
      .limit(12);
    recent = data || [];
  } catch {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from('generations')
        .select('id, kind, title, subject, grade, created_at, inputs, curriculum_id')
        .order('created_at', { ascending: false })
        .limit(12);
      recent = data || [];
    } catch {
      recent = [];
    }
  }
  packSource = recent.find((g) => g.inputs && g.inputs.pack) || null;

  return <HomeClient name={user?.fullName || ''} isAdmin={user?.role === 'admin'} recent={recent} packSource={packSource} />;
}
