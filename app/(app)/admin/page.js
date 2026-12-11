import { redirect } from 'next/navigation';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import AdminClient from './AdminClient';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'لوحة الأدمن — أُفُق' };

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (user?.role !== 'admin') redirect('/home');

  const supabase = await createClient();
  const [{ count: teachers }, { count: curricula }, { count: generations }, { data: list }] = await Promise.all([
    supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'teacher'),
    supabase.from('curricula').select('id', { count: 'exact', head: true }),
    supabase.from('generations').select('id', { count: 'exact', head: true }),
    supabase.from('curricula')
      .select('id, subject, grade, title, status, page_count, note, error_message, file_path, created_at')
      .order('created_at', { ascending: false }),
  ]);

  return (
    <AdminClient
      stats={{ teachers: teachers || 0, curricula: curricula || 0, generations: generations || 0 }}
      curricula={list || []}
    />
  );
}
