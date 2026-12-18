import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const maxDuration = 30;

// ===========================================================
// نسخ عمل من المكتبة لـ«أعمالي»
// POST /api/library/copy { itemId }
// النسخ والعدّاد بيمشوا في معاملة واحدة جوه library_copy (Postgres).
// ===========================================================

const REASONS = {
  auth: 'سجّل دخول الأول عشان تنسخ العمل.',
  not_found: 'العمل مش موجود أو اتشال.',
  hidden: 'العمل ده مش منشور دلوقتي.',
};

export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }
  const itemId = String(body.itemId || '').trim();
  if (!itemId) return NextResponse.json({ error: 'مفيش عمل محدد.' }, { status: 400 });

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('library_copy', { p_item_id: itemId });

  if (error) {
    const missing = /function|does not exist|schema cache/i.test(error.message || '');
    return NextResponse.json({
      error: missing
        ? 'دالة النسخ لسه مش موجودة. نفّذ ملف الـmigration (v113) في Supabase.'
        : `النسخ فشل: ${error.message}`,
    }, { status: missing ? 503 : 500 });
  }
  if (!data?.ok) {
    return NextResponse.json({ error: REASONS[data?.reason] || 'ماحصلش النسخ.' }, { status: 400 });
  }

  return NextResponse.json({
    ok: true,
    generationId: data.generation_id,
    kind: data.kind,
    title: data.title,
    // العمل بقى في «أعمالي»: اللينك اللي بيفتحه
    url: `/works/${data.generation_id}`,
  });
}
