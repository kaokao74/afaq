import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { normalizeGeneration } from '@/lib/questions';
import { csvTable, toCsv } from '@/lib/export/csv';

export const runtime = 'nodejs';

// تصدير CSV: قراءة بس، مفيش أي نداء للموديل ومفيش أي حصة
export async function GET(request) {
  const id = new URL(request.url).searchParams.get('id');
  if (!id) return new Response('مفيش id', { status: 400 });

  const user = await getCurrentUser();
  if (!user) return new Response('مش مسجل دخول', { status: 401 });

  const supabase = await createClient();
  const { data: gen } = await supabase
    .from('generations')
    .select('id, kind, title, output')
    .eq('id', id)
    .maybeSingle();
  if (!gen) return new Response('المخرج مش موجود', { status: 404 });

  const table = csvTable(gen.kind, normalizeGeneration(gen).output || {});
  if (!table) {
    return new Response('النوع ده مفيش له CSV. CSV متاح للامتحان وورقة العمل واللعبة.', { status: 400 });
  }

  const body = toCsv(table.header, table.rows);
  const safeName = 'afaq-' + gen.kind + '-' + id.slice(0, 8) + '.csv';
  return new Response(body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="' + safeName + '"',
      'Cache-Control': 'no-store',
    },
  });
}
