import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { KIND_AR, cardOf } from '@/lib/library/items';
import { renderItemPage } from '@/lib/library/render-html';

export const runtime = 'nodejs';
export const maxDuration = 30;

// ===========================================================
// عنصر واحد من المكتبة
// GET   /api/library/item?id=UUID            → JSON (بيشتغل من غير تسجيل)
// GET   /api/library/item?id=UUID&format=html → صفحة HTML كاملة (لينك يتبعت لأي حد)
// PATCH /api/library/item {id, status}       → إخفاء/إعادة نشر (صاحب العمل بس)
// DELETE /api/library/item?id=UUID           → مسح (صاحب العمل بس)
// ===========================================================

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const id = String(searchParams.get('id') || '').trim();
  if (!id) return NextResponse.json({ error: 'مفيش عمل محدد.' }, { status: 400 });
  const format = String(searchParams.get('format') || 'json').toLowerCase();
  const countView = searchParams.get('view') !== '0';

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('library_item_public', { p_id: id, p_count_view: countView });

  if (error) {
    const missing = /function|does not exist|schema cache/i.test(error.message || '');
    return NextResponse.json({
      error: missing
        ? 'المكتبة لسه مش متجهزة. نفّذ ملف الـmigration (v113) في Supabase.'
        : `ماحصلش تحميل العمل: ${error.message}`,
    }, { status: missing ? 503 : 500 });
  }
  if (!data?.ok) {
    const msg = data?.reason === 'hidden' ? 'العمل ده مش منشور دلوقتي.' : 'العمل مش موجود.';
    return NextResponse.json({ error: msg }, { status: 404 });
  }

  const item = data.item;
  if (format === 'html') {
    const html = renderItemPage({ item, author: item.author || 'معلم أُفُق', kindAr: KIND_AR[item.kind] || item.kind });
    return new NextResponse(html, {
      status: 200,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        // اللينك العام: مسموح يتحفظ في الكاش دقيقة، وممنوع يتضمّن في إطار غريب
        'cache-control': 'public, max-age=60',
        'x-frame-options': 'SAMEORIGIN',
        'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data: https:; frame-ancestors 'self'",
      },
    });
  }

  return NextResponse.json({
    item: {
      ...cardOf({
        id: item.id, kind: item.kind, title: item.title, description: item.description,
        subject: item.subject, grade: item.grade, game_type: item.game_type,
        author: item.author, downloads: item.downloads, views: item.views,
        mine: item.mine, created_at: item.created_at,
      }),
      payload: item.payload,
      html: item.html,
      sources: item.sources,
    },
    viewUrl: `/api/library/item?id=${item.id}&format=html`,
  });
}

export async function PATCH(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }
  const id = String(body.id || '').trim();
  const status = String(body.status || '').trim();
  if (!id || !['published', 'hidden'].includes(status)) {
    return NextResponse.json({ error: 'اختار «إخفاء» أو «نشر».' }, { status: 400 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('library_items')
    .update({ status })
    .eq('id', id)
    .select('id, status')
    .maybeSingle();

  if (error) return NextResponse.json({ error: `ماحصلش التعديل: ${error.message}` }, { status: 500 });
  if (!data) return NextResponse.json({ error: 'العمل مش موجود، أو مش بتاعك.' }, { status: 404 });
  return NextResponse.json({ ok: true, id: data.id, status: data.status });
}

export async function DELETE(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const id = String(searchParams.get('id') || '').trim();
  if (!id) return NextResponse.json({ error: 'مفيش عمل محدد.' }, { status: 400 });

  const supabase = await createClient();
  const { error } = await supabase.from('library_items').delete().eq('id', id);
  if (error) return NextResponse.json({ error: `ماحصلش المسح: ${error.message}` }, { status: 500 });
  return NextResponse.json({ ok: true });
}
