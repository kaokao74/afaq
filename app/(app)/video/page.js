import { createClient, getCurrentUser } from '@/lib/supabase/server';
import VideoClient from './VideoClient';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'فيديو الشرح — أُفُق' };

export default async function VideoPage() {
  const supabase = await createClient();
  const user = await getCurrentUser();

  const [{ data: videos }, { data: curricula }] = await Promise.all([
    supabase
      .from('lesson_videos')
      .select('id, title, lesson, subject, grade, provider, video_key, user_id, created_at')
      .order('created_at', { ascending: false })
      .limit(60),
    supabase.from('curricula').select('id, title, subject, grade, status').eq('status', 'indexed'),
  ]);

  return (
    <VideoClient
      videos={videos || []}
      curricula={curricula || []}
      userId={user?.id || null}
      isAdmin={user?.role === 'admin'}
    />
  );
}
