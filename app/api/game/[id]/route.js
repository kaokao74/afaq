import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

// بيقدّم اللعبة كصفحة HTML مستقلة في تاب لوحدها
export async function GET(_request, { params }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: gen } = await supabase
    .from('generations')
    .select('html, kind')
    .eq('id', id)
    .maybeSingle();

  if (!gen?.html) return new Response('اللعبة مش موجودة', { status: 404 });

  return new Response(gen.html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}
