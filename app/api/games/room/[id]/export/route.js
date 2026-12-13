import { NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { buildResultsAoa } from '@/lib/games/results';

export const runtime = 'nodejs';

// تصدير نتايج غرفة الصف كملف Excel: طالب لكل صف + صف ملخص
export async function GET(request, { params }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });
  const { id } = await params;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc('game_state', { p_session_id: id });
  if (error || !data?.ok) return NextResponse.json({ error: 'الغرفة مش موجودة أو مش بتاعتك.' }, { status: 404 });

  if (!Array.isArray(data.players) || !data.players.length) {
    return NextResponse.json({ error: 'مفيش طلاب دخلوا الغرفة لسه.' }, { status: 400 });
  }

  const { aoa, maxQ } = buildResultsAoa(data);

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [{ wch: 22 }, { wch: 8 }, { wch: 6 }, { wch: 10 }, { wch: 10 }, ...Array.from({ length: maxQ }, () => ({ wch: 6 }))];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'نتايج الفصل');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  const name = `afaq-results-${String(data.code || id).slice(0, 8)}.xlsx`;
  return new Response(buf, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${name}"`,
      'Cache-Control': 'no-store',
    },
  });
}
