import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

const MESSAGES = {
  not_found: 'اللينك مش موجود',
  revoked: 'اللينك ده اتلغى',
  expired: 'اللينك ده انتهت مدته',
  closed: 'اللينك ده مقفول على التسليم',
  name: 'اكتب اسمك (من حرفين لـ80 حرف)',
  answers: 'الإجابات مش مظبوطة',
  full: 'اللينك وصل للحد الأقصى من التسليمات',
};

// تسليم إجابة طالب — من غير تسجيل دخول (التحقق جوّه الدالة في قاعدة البيانات)
export async function POST(request) {
  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }

  const token = String(body.token || '').trim();
  if (!token) return NextResponse.json({ error: 'مفيش لينك' }, { status: 400 });

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('share_submit', {
    p_token: token,
    p_name: String(body.name || ''),
    p_answers: Array.isArray(body.answers) ? body.answers : [],
  });

  if (error) return NextResponse.json({ error: 'ماحصلش التسليم: ' + error.message }, { status: 500 });
  if (!data?.ok) {
    return NextResponse.json({ error: MESSAGES[data?.reason] || 'ماحصلش التسليم' }, { status: 400 });
  }
  return NextResponse.json({ ok: true, id: data.submission_id });
}
