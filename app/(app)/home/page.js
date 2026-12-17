import { getCurrentUser, createClient } from '@/lib/supabase/server';
import HomeClient from './HomeClient';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'الرئيسية — أُفُق' };

export default async function HomePage() {
  // قراءة آخر الأعمال بتبدأ في نفس لحظة قراءة المستخدم — مش بعدها
  const supabase = await createClient();
  const [user, res] = await Promise.all([
    getCurrentUser(),
    (async () => {
      try {
        return await supabase
          .from('generations')
          .select('id, kind, title, subject, grade, created_at, inputs, curriculum_id, approved_at')
          .order('created_at', { ascending: false })
          .limit(12);
      } catch (e) {
        return { data: null, error: e };
      }
    })(),
  ]);

  let recent = (res && res.data) || [];
  // سكيما قديمة من غير عمود approved_at: بنرجع للاستعلام الأساسي
  if (res && res.error) {
    try {
      const again = await supabase
        .from('generations')
        .select('id, kind, title, subject, grade, created_at, inputs, curriculum_id')
        .order('created_at', { ascending: false })
        .limit(12);
      recent = again.data || [];
    } catch {
      recent = [];
    }
  }
  const packSource = recent.find((g) => g.inputs && g.inputs.pack) || null;

  return <HomeClient name={user?.fullName || ''} isAdmin={user?.role === 'admin'} recent={recent} packSource={packSource} />;
}
