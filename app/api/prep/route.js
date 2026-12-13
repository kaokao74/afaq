import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { checkRateLimit } from '@/lib/rate-limit';
import { getOrCreatePrep, normalizePrep } from '@/lib/prep';

export const runtime = 'nodejs';
export const maxDuration = 60;

async function loadGen(supabase, id) {
  const { data } = await supabase
    .from('generations')
    .select('id, kind, title, subject, grade, output')
    .eq('id', id)
    .maybeSingle();
  return data || null;
}

// توليد (أو جلب من الكاش) ملاحظات التحضير
export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }
  if (!body.generationId) return NextResponse.json({ error: 'مفيش درس محدد.' }, { status: 400 });

  const supabase = await createClient();
  const gen = await loadGen(supabase, body.generationId);
  if (!gen) return NextResponse.json({ error: 'الدرس مش موجود في أعمالك.' }, { status: 404 });

  const quota = await checkRateLimit(supabase, 'generate');
  const { prep, cached, warning } = await getOrCreatePrep(supabase, gen, { allowCache: quota.allowed });

  if (!prep) {
    return NextResponse.json({
      error: warning || 'ماحصلش تجهيز الملاحظات. جرّب تاني.',
    }, { status: 502 });
  }
  return NextResponse.json({ prep, cached: Boolean(cached) });
}

// حفظ التعديلات اللي المعلم عملها
export async function PUT(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }
  if (!body.generationId) return NextResponse.json({ error: 'مفيش درس محدد.' }, { status: 400 });

  const prep = normalizePrep(body.prep || {});
  const supabase = await createClient();
  const { error } = await supabase.from('generations').update({ prep }).eq('id', body.generationId);
  if (error) {
    const msg = /prep/i.test(error.message)
      ? 'التخزين محتاج تحديث السكيما (عمود prep). شغّل آخر نسخة من supabase/schema.sql.'
      : 'ماحصلش حفظ الملاحظات. جرّب تاني.';
    console.error('[afaq] save prep:', error.message);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
  return NextResponse.json({ ok: true, prep });
}
