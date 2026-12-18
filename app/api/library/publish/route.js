import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { itemHash, looksPublishable, gameTypeOf, cleanTitle, cleanText, LIBRARY_KINDS } from '@/lib/library/items';

export const runtime = 'nodejs';
export const maxDuration = 30;

// ===========================================================
// نشر عمل في المكتبة
// POST /api/library/publish { generationId, title?, description?, showAuthor? }
// بيتنشر من «أعمالي» بس (المعلم لازم يكون صاحب العمل — RLS).
// نفس المحتوى لو اتنشر تاني: بيتحدّث بدل ما يتكرر.
// ===========================================================

export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }

  const generationId = String(body.generationId || '').trim();
  if (!generationId) return NextResponse.json({ error: 'اختار العمل اللي عايز تنشره.' }, { status: 400 });

  const supabase = await createClient();
  const { data: gen, error: genErr } = await supabase
    .from('generations')
    .select('id, kind, title, subject, grade, output, html, sources')
    .eq('id', generationId)
    .maybeSingle();

  if (genErr) return NextResponse.json({ error: `ماحصلش قراءة العمل: ${genErr.message}` }, { status: 500 });
  if (!gen) return NextResponse.json({ error: 'العمل مش موجود، أو مش بتاعك.' }, { status: 404 });
  if (!LIBRARY_KINDS.includes(gen.kind)) {
    return NextResponse.json({ error: 'النوع ده ماينفعش يتنشر في المكتبة.' }, { status: 400 });
  }

  const check = looksPublishable(gen.kind, gen.output, gen.html);
  if (!check.ok) return NextResponse.json({ error: check.reason }, { status: 400 });

  const title = cleanTitle(body.title || gen.title);
  const row = {
    owner_id: user.id,
    kind: gen.kind,
    title,
    description: cleanText(body.description, 400),
    subject: cleanText(gen.subject, 80),
    grade: cleanText(gen.grade, 80),
    game_type: gen.kind === 'game' ? gameTypeOf(gen.output) : null,
    payload: gen.output || {},
    html: gen.html || null,
    sources: Array.isArray(gen.sources) ? gen.sources : [],
    item_hash: itemHash({ kind: gen.kind, title, output: gen.output, html: gen.html }),
    source_generation_id: gen.id,
    show_author: body.showAuthor === true,
    status: 'published',
  };

  const { data, error } = await supabase
    .from('library_items')
    .upsert(row, { onConflict: 'owner_id,item_hash' })
    .select('id, title, kind, created_at')
    .single();

  if (error) {
    const missing = /library_items|does not exist|schema cache/i.test(error.message || '');
    return NextResponse.json({
      error: missing
        ? 'جدول المكتبة لسه مش موجود. نفّذ ملف الـmigration (v113) مرة واحدة في Supabase.'
        : `النشر فشل: ${error.message}`,
    }, { status: missing ? 503 : 500 });
  }

  return NextResponse.json({
    ok: true,
    id: data.id,
    title: data.title,
    kind: data.kind,
    // اللينك العام: بيفتح من غير تسجيل
    url: `/api/library/item?id=${data.id}&format=html`,
  });
}
