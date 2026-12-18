import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { cardOf, LIBRARY_KINDS, KIND_AR } from '@/lib/library/items';

export const runtime = 'nodejs';
export const maxDuration = 30;

// ===========================================================
// مكتبة المعلمين: بحث وفلترة
// GET /api/library?q=&subject=&grade=&kind=&gameType=&sort=new|popular&page=1&limit=24
// بتشتغل من غير تسجيل (anon) — المنشور بس هو اللي بيظهر.
// ===========================================================

const str = (v) => {
  const s = String(v ?? '').trim();
  return s ? s.slice(0, 120) : null;
};

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const kind = str(searchParams.get('kind'));
  const sort = searchParams.get('sort') === 'popular' ? 'popular' : 'new';
  const page = Math.max(1, Math.min(200, Number(searchParams.get('page')) || 1));
  const limit = Math.max(1, Math.min(60, Number(searchParams.get('limit')) || 24));

  if (kind && !LIBRARY_KINDS.includes(kind)) {
    return NextResponse.json({ error: 'نوع العمل مش معروف.', kinds: KIND_AR }, { status: 400 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('library_search', {
    p_query: str(searchParams.get('q')),
    p_subject: str(searchParams.get('subject')),
    p_grade: str(searchParams.get('grade')),
    p_kind: kind,
    p_game_type: str(searchParams.get('gameType')),
    p_sort: sort,
    p_limit: limit,
    p_offset: (page - 1) * limit,
  });

  if (error) {
    const missing = /function|does not exist|schema cache/i.test(error.message || '');
    return NextResponse.json({
      error: missing
        ? 'مكتبة المعلمين لسه مش متجهزة. شغّل ملف supabase/migrations/2026-12-18_afaq_v113_backend.sql مرة واحدة في Supabase SQL Editor، وبعدها الصفحة هتشتغل.'
        : `ماحصلش تحميل المكتبة: ${error.message}`,
      items: [],
      total: 0,
    }, { status: missing ? 503 : 500 });
  }

  const items = (data?.items || []).map(cardOf);
  return NextResponse.json({
    items,
    total: Number(data?.total) || 0,
    page,
    limit,
    hasMore: page * limit < (Number(data?.total) || 0),
    kinds: KIND_AR,
  });
}
