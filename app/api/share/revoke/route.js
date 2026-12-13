import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';

export const runtime = 'nodejs';

// إلغاء لينك مشاركة
export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }
  const id = String(body.id || '').trim();
  if (!id) return NextResponse.json({ error: 'مفيش لينك محدد' }, { status: 400 });

  const supabase = await createClient();
  const { error } = await supabase
    .from('shares')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', id);

  if (error) return NextResponse.json({ error: 'ماحصلش الإلغاء: ' + error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
