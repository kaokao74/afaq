import { createClient, getCurrentUser } from '@/lib/supabase/server';
import CurriculaList from '@/components/CurriculaList';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'المناهج — أُفُق' };

export default async function CurriculaPage() {
  const supabase = await createClient();
  const user = await getCurrentUser();
  const { data: rows } = await supabase
    .from('curricula')
    .select('id, subject, grade, title, status, page_count, note, uploaded_by, created_at')
    .order('created_at', { ascending: false });

  // لو نفس الكتاب اتسجل مرتين (رفعتين)، بنعرض الأحدث بس
  const seen = new Map();
  (rows || []).forEach((r) => {
    const k = `${r.subject}|${r.grade}|${r.title}`;
    if (!seen.has(k)) seen.set(k, r);
  });
  const dedupe = [...seen.values()];

  return <CurriculaList rows={dedupe} isAdmin={user?.role === 'admin'} userId={user?.id || null} />;
}
