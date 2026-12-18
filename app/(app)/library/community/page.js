import { getCurrentUser } from '@/lib/supabase/server';
import PageHead from '@/components/PageHead';
import LibraryPublic from '@/components/LibraryPublic';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'مكتبة المعلمين — أُفُق' };

export default async function CommunityLibraryPage() {
  let user = null;
  try { user = await getCurrentUser(); } catch { user = null; }
  return (
    <>
      <PageHead title="مكتبة المعلمين" sub="أعمال منشورة من معلمين تانيين — انسخ أي عمل لأعمالك وعدّله براحتك" />
      <LibraryPublic signedIn={Boolean(user)} />
    </>
  );
}
