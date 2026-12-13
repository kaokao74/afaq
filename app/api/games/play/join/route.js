import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

const REASONS = {
  name: 'اكتب اسمك الأول (حرفين على الأقل).',
  not_found: 'الكود غلط. اتأكد منه مع المعلم.',
  closed: 'الغرفة دي اتقفلت. اطلب كود جديد من المعلم.',
  full: 'الغرفة مليانة. كلّم المعلم.',
};

// الطالب بيدخل بالكود — من غير حساب
export async function POST(request) {
  let body = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('game_join', {
    p_code: String(body.code || ''),
    p_name: String(body.name || ''),
  });

  if (error) {
    const msg = /function .*game_join/i.test(error.message)
      ? 'الدخول بالكود مش متظبّط في قاعدة البيانات بعد. كلّم المعلم.'
      : 'ماحصلش الدخول. جرّب تاني.';
    console.error('[afaq] game_join:', error.message);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
  if (!data?.ok) {
    return NextResponse.json({ error: REASONS[data?.reason] || 'ماحصلش الدخول. جرّب تاني.' }, { status: 400 });
  }

  return NextResponse.json({
    playerId: data.player_id,
    sessionId: data.session_id,
    title: data.title,
    spec: data.spec,
  });
}
