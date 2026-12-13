import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { buildDocx } from '@/lib/export/docx';
import { normalizeGeneration } from '@/lib/questions';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET(request) {
  const id = new URL(request.url).searchParams.get('id');
  if (!id) return new Response('مفيش id', { status: 400 });

  const user = await getCurrentUser();
  if (!user) return new Response('مش مسجل دخول', { status: 401 });

  const supabase = await createClient();
  const { data: gen } = await supabase
    .from('generations')
    .select('id, kind, title, subject, grade, output')
    .eq('id', id)
    .maybeSingle();

  if (!gen) return new Response('المخرج مش موجود', { status: 404 });

  const date = new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
  const buffer = await buildDocx(normalizeGeneration(gen), { teacher: user.fullName, school: user.school, date });

  const safeName = `afaq-${gen.kind}-${id.slice(0, 8)}.docx`;
  return new Response(buffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename="${safeName}"`,
      'Cache-Control': 'no-store',
    },
  });
}
