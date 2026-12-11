import { createClient } from '@/lib/supabase/server';
import { generationToHtml } from '@/lib/render-html';

export const runtime = 'nodejs';

export async function GET(request) {
  const id = new URL(request.url).searchParams.get('id');
  if (!id) return new Response('مفيش id', { status: 400 });

  const supabase = await createClient();
  const { data: gen } = await supabase
    .from('generations')
    .select('id, kind, title, subject, grade, output')
    .eq('id', id)
    .maybeSingle();

  if (!gen) return new Response('المخرج مش موجود', { status: 404 });

  const html = generationToHtml(gen);
  const safeName = `afaq-${gen.kind}-${id.slice(0, 8)}.doc`;

  return new Response(html, {
    headers: {
      'Content-Type': 'application/msword; charset=utf-8',
      'Content-Disposition': `attachment; filename="${safeName}"`,
      'Cache-Control': 'no-store',
    },
  });
}
