import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { normalizeItems, MECHANICS, DEFAULT_SETTINGS } from '@/lib/games/schema';

export const runtime = 'nodejs';

// إنشاء لعبة من محتوى المعلم + لينك مشاركة للطلاب
export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }

  const mechanic = String(body.mechanic || 'tap');
  if (!MECHANICS[mechanic]) return NextResponse.json({ error: 'نوع لعبة غير معروف' }, { status: 400 });

  const items = normalizeItems(body.items || []);
  if (items.length < 2) return NextResponse.json({ error: 'محتاج سؤالين على الأقل' }, { status: 400 });

  const settings = { ...DEFAULT_SETTINGS, ...(body.settings || {}) };
  const spec = {
    title: String(body.title || 'لعبة الدرس').slice(0, 120),
    mechanic,
    settings,
    items,
  };

  const supabase = await createClient();

  const { data: gen, error: genErr } = await supabase
    .from('generations')
    .insert({
      user_id: user.id,
      kind: 'game',
      title: spec.title,
      subject: body.subject || null,
      grade: body.grade || null,
      inputs: { mechanic, settings },
      output: { spec, type: mechanic },
      sources: [],
      model: 'teacher-content',
    })
    .select('id')
    .single();

  if (genErr) return NextResponse.json({ error: 'ماحصلش حفظ اللعبة: ' + genErr.message }, { status: 502 });

  const token = crypto.randomBytes(9).toString('base64url');
  const { error: shareErr } = await supabase.from('shares').insert({
    token,
    generation_id: gen.id,
    owner_id: user.id,
    allow_submit: false,
    expires_at: null,
  });

  if (shareErr) {
    return NextResponse.json({
      error: 'اللعبة اتحفظت بس اللينك ماحصلش.',
      action: 'شغّل supabase/schema.sql كاملة (جدول المشاركة).',
      id: gen.id,
    }, { status: 502 });
  }

  return NextResponse.json({ id: gen.id, token, playPath: `/play/${token}` });
}
