import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';

export const runtime = 'nodejs';

// حالة الاعتماد لمخرج أو أكتر — قراءة بس
export async function GET(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  const url = new URL(request.url);
  const ids = String(url.searchParams.get('ids') || '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 20);
  if (!ids.length) return NextResponse.json({ states: {} });

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('generations')
    .select('id, approved_at')
    .in('id', ids);

  if (error) {
    // السكيما لسه مش متظبطة (العمود مش موجود): منكسرش الصفحة
    return NextResponse.json({ states: {}, note: 'approval_column_missing' });
  }
  const states = {};
  for (const row of data || []) states[row.id] = row.approved_at || null;
  return NextResponse.json({ states });
}

// اعتماد أو إلغاء اعتماد مخرج واحد. مفيش أي توليد ومفيش أي حصة.
export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }
  const id = String(body.id || '').trim();
  if (!id) return NextResponse.json({ error: 'مفيش id' }, { status: 400 });
  const approved = body.approved !== false;

  const supabase = await createClient();
  const value = approved ? new Date().toISOString() : null;
  const { data, error } = await supabase
    .from('generations')
    .update({ approved_at: value })
    .eq('id', id)
    .select('id, approved_at')
    .maybeSingle();

  if (error) {
    if (/approved_at/i.test(error.message)) {
      return NextResponse.json({
        error: 'عمود الاعتماد لسه مش موجود في قاعدة البيانات. شغّل بلوك SQL اللي في آخر سكربت الباتش مرة واحدة، وبعدها الاعتماد هيشتغل.',
        reason: 'approval_column_missing',
      }, { status: 409 });
    }
    return NextResponse.json({ error: 'ماحصلش تحديث حالة الاعتماد: ' + error.message }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: 'المخرج مش موجود أو مش من أعمالك' }, { status: 404 });
  return NextResponse.json({ id: data.id, approved_at: data.approved_at });
}
