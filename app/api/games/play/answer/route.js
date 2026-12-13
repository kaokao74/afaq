import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

export async function POST(request) {
  let body = {};
  try { body = await request.json(); } catch { return NextResponse.json({ ok: false }, { status: 400 }); }
  if (!body.playerId) return NextResponse.json({ ok: false }, { status: 400 });

  const supabase = await createClient();
  const { error } = await supabase.rpc('game_answer', {
    p_player_id: body.playerId,
    p_index: Number(body.index) || 0,
    p_correct: Boolean(body.correct),
    p_given: body.given ? String(body.given).slice(0, 200) : null,
  });
  if (error) console.error('[afaq] game_answer:', error.message);
  return NextResponse.json({ ok: !error });
}
