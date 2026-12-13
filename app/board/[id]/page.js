import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/supabase/server';
import BoardClient from '@/components/BoardClient';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'شاشة الفصل — أُفُق', robots: { index: false, follow: false } };

export default async function BoardPage({ params }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/board/${id}`);
  return <BoardClient id={id} />;
}
