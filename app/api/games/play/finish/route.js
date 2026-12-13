import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

export async function POST(request) {
  let body = {};
  try { body = await request.json(); } catch { return NextResponse.json({ ok: false }, { status: 400 }); }
  if (!body.playerId) return NextResponse.json({ ok: false }, { status: 400 });

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('game_finish', { p_player_id: body.playerId });
  if (error) console.error('[afaq] game_finish:', error.message);
  return NextResponse.json({ ok: !error && Boolean(data?.ok), score: data?.score, total: data?.total });
}
