import { createClient, getCurrentUser } from '@/lib/supabase/server';
import ChatClient from './ChatClient';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'المساعد — أُفُق' };

export default async function ChatPage({ searchParams }) {
  const { c } = await searchParams;
  const supabase = await createClient();
  const user = await getCurrentUser();

  const [{ data: curricula }, { data: convs }] = await Promise.all([
    supabase.from('curricula').select('id, title, subject, grade, status').order('created_at', { ascending: false }),
    supabase.from('conversations')
      .select('id, title, curriculum_id, page_from, page_to, updated_at')
      .eq('user_id', user?.id || '00000000-0000-0000-0000-000000000000')
      .order('updated_at', { ascending: false })
      .limit(30),
  ]);

  const list = convs || [];
  // المحادثة المفتوحة: اللي في اللينك، أو آخر محادثة
  const active = (c && list.find((x) => x.id === c)) || (c ? null : list[0] || null);

  let messages = [];
  if (active) {
    const { data: msgs } = await supabase
      .from('chat_messages')
      .select('role, content, sources, created_at')
      .eq('conversation_id', active.id)
      .order('created_at', { ascending: true })
      .limit(100);
    messages = msgs || [];
  }

  return (
    <ChatClient
      curricula={(curricula || []).filter((x) => x.status === 'indexed')}
      conversations={list}
      conversation={active}
      initialMessages={messages}
    />
  );
}
