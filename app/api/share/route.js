import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';

export const runtime = 'nodejs';

// بنحوّل خطأ Supabase لرسالة تشرح للمستخدم يعمل إيه، مع تفاصيل تقنية للوج
function diagnose(error, stage) {
  const code = error?.code || '';
  const msg = String(error?.message || '');
  const all = `${code} ${msg} ${error?.details || ''} ${error?.hint || ''}`;

  const missingTable = /PGRST205|42P01|does not exist|schema cache/i.test(all);
  const permission = /42501|permission denied|row-level security/i.test(all);
  const badColumn = /42703|PGRST204|column .* does not exist/i.test(all);

  let arabic;
  if (missingTable || permission || badColumn) {
    arabic = 'ماحصلش إنشاء اللينك دلوقتي. جرّب تاني بعد شوية، ولو اتكرر كلّم الدعم.';
  } else {
    arabic = 'ماحصلش إنشاء اللينك دلوقتي. جرّب تاني بعد شوية.';
  }

  // التفاصيل التقنية بتظهر في اللوج بس — مش في واجهة المعلم
  console.error('[afaq] share error:', { stage, code, details: error?.details, hint: error?.hint, raw: msg.slice(0, 300) });
  return { error: arabic };
}

// فحص سريع: افتح /api/share في المتصفح عشان تعرف الجدول موجود ولا لأ
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  const supabase = await createClient();
  const probe = await supabase.from('shares').select('id', { count: 'exact', head: true }).limit(1);
  if (probe.error) return NextResponse.json({ ok: false, ...diagnose(probe.error, 'probe') }, { status: 200 });

  const count = await supabase
    .from('shares')
    .select('id', { count: 'exact', head: true })
    .eq('owner_id', user.id);

  return NextResponse.json({
    ok: true,
    table: 'public.shares',
    yourShares: count.count ?? 0,
    message: 'الجدول موجود وبيقرا عادي.',
  });
}

// إنشاء لينك مشاركة لعمل محفوظ
export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }

  const generationId = String(body.generationId || '').trim();
  const days = Number(body.days);
  if (!generationId) return NextResponse.json({ error: 'مفيش عمل محدد' }, { status: 400 });

  const supabase = await createClient();

  // ١) فحص إن الجدول موجود أصلاً — قبل أي كتابة
  const probe = await supabase.from('shares').select('id', { head: true }).limit(1);
  if (probe.error) return NextResponse.json(diagnose(probe.error, 'probe'), { status: 502 });

  // ٢) لازم العمل يكون بتاعه (RLS بتضمن ده كمان)
  const { data: gen, error: genErr } = await supabase
    .from('generations')
    .select('id, kind')
    .eq('id', generationId)
    .maybeSingle();
  if (genErr) return NextResponse.json(diagnose(genErr, 'generation'), { status: 502 });
  if (!gen) return NextResponse.json({ error: 'العمل مش موجود' }, { status: 404 });

  const expiresAt = Number.isFinite(days) && days > 0
    ? new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()
    : null;

  const allowSubmit = body.allowSubmit !== false;

  // ٣) الكتابة من غير RETURNING (أقل اعتماد على صلاحيات القراءة)، وبعدها قراءة مستقلة
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const token = crypto.randomBytes(9).toString('base64url');

    const ins = await supabase.from('shares').insert({
      token,
      generation_id: gen.id,
      owner_id: user.id,
      allow_submit: allowSubmit,
      expires_at: expiresAt,
    });

    if (ins.error) {
      // تعارض توكن نادر: نجرّب توكن تاني مرة واحدة
      if (ins.error.code === '23505' && attempt === 0) continue;
      return NextResponse.json(diagnose(ins.error, 'insert'), { status: 502 });
    }

    const read = await supabase
      .from('shares')
      .select('id, token, allow_submit, expires_at, created_at')
      .eq('token', token)
      .maybeSingle();

    if (read.error) return NextResponse.json(diagnose(read.error, 'readback'), { status: 502 });
    if (!read.data) {
      return NextResponse.json({
        error: 'اللينك اتكتب في قاعدة البيانات بس مش قادر أقراه تاني.',
        action: 'شغّل supabase/schema.sql كاملة — سياسة القراءة على جدول المشاركة ناقصة.',
        needsSql: true,
        stage: 'readback',
      }, { status: 502 });
    }

    return NextResponse.json({ share: read.data });
  }

  return NextResponse.json({ error: 'ماحصلش إنشاء اللينك، جرّب تاني.' }, { status: 502 });
}
