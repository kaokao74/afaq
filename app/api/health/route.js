import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 15;

// ===========================================================
// نبضة حياة: استعلام واحد رخيص على قاعدة البيانات
// الهدف مش معلومات — الهدف إن مشروع Supabase المجاني مايتوقفش
// بعد أسبوع خمول. Vercel Cron بينادي المسار ده كل يوم.
// مفيش أي بيانات بتترجع، ومفيش أي كتابة.
// ===========================================================

export async function GET(request) {
  const started = Date.now();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // لو حطيت HEALTH_KEY في إعدادات Vercel، الطلب لازم يبقى معاه
  // (?key=...) أو يبقى جاي من Vercel Cron نفسه
  const secret = process.env.HEALTH_KEY;
  if (secret) {
    const given = new URL(request.url).searchParams.get('key') || '';
    const fromCron = Boolean(request.headers.get('x-vercel-cron'));
    if (!fromCron && given !== secret) {
      return NextResponse.json({ ok: false, reason: 'forbidden' }, { status: 401 });
    }
  }

  if (!url || !key) {
    return NextResponse.json({
      ok: false, reason: 'missing_env', at: new Date().toISOString(),
      detail: 'NEXT_PUBLIC_SUPABASE_URL أو NEXT_PUBLIC_SUPABASE_ANON_KEY مش موجودين',
    }, { status: 503 });
  }

  try {
    const supabase = createClient(url, key, { auth: { persistSession: false } });
    // أرخص استعلام ممكن: عدّاد بدون صفوف
    const { error } = await supabase
      .from('curricula')
      .select('id', { count: 'exact', head: true })
      .limit(1);

    if (error) {
      return NextResponse.json({
        ok: false, reason: 'db_error', at: new Date().toISOString(),
        ms: Date.now() - started, detail: String(error.message || '').slice(0, 200),
      }, { status: 503 });
    }

    return NextResponse.json({
      ok: true, db: 'up', at: new Date().toISOString(), ms: Date.now() - started,
    });
  } catch (e) {
    return NextResponse.json({
      ok: false, reason: 'unreachable', at: new Date().toISOString(),
      ms: Date.now() - started, detail: String(e?.message || e).slice(0, 200),
    }, { status: 503 });
  }
}
