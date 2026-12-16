import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { buildLibrary } from '@/lib/library';
import LibraryClient from '@/components/LibraryClient';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'مكتبة المحتوى — أُفُق' };

export default async function LibraryPage() {
  const supabase = await createClient();
  await getCurrentUser();

  let lessons = [];
  let curricula = [];
  let items = [];
  try {
    const [l, c, i] = await Promise.all([
      supabase.from('prebuild_lessons').select('curriculum_id, lesson_key, title, page_from, page_to, ord').order('ord', { ascending: true }).limit(400),
      supabase.from('curricula').select('id, title, subject, grade').limit(200),
      supabase.from('prebuild_items').select('id, curriculum_id, lesson_key, lesson_title, kind, status, title').eq('status', 'ready').limit(3000),
    ]);
    lessons = l.data || [];
    curricula = c.data || [];
    items = i.data || [];
  } catch {
    // مكتبة فاضية مش مشكلة: الصفحة بتقول إن مفيش دروس متجهزة
  }

  const rows = buildLibrary({ lessons, curricula, items });
  return <LibraryClient rows={rows} />;
}
