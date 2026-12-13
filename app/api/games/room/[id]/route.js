import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';

export const runtime = 'nodejs';

export async function GET(request, { params }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });
  const { id } = await params;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('game_state', { p_session_id: id });
  if (error || !data?.ok) {
    return NextResponse.json({ error: 'الغرفة مش موجودة أو مش بتاعتك.' }, { status: 404 });
  }
  return NextResponse.json(data);
}

export async function DELETE(request, { params }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.rpc('game_close', { p_session_id: id });
  return NextResponse.json({ ok: Boolean(data?.ok) });
}
