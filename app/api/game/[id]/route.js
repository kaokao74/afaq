import { randomBytes } from 'node:crypto';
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

  // بنادي السكربت والستايل بنونس، فأي <script> متزرع في نص السؤال مش هيتنفّذ
  const nonce = randomBytes(16).toString('base64');
  const html = gen.html
    .replace(/<script>/g, `<script nonce="${nonce}">`)
    .replace(/<style>/g, `<style nonce="${nonce}">`);

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': [
        "default-src 'none'",
        `script-src 'nonce-${nonce}'`,
        "style-src 'unsafe-inline'",
        "img-src 'self' data:",
        "font-src 'self' data:",
        "connect-src 'none'",
        "base-uri 'none'",
        "form-action 'none'",
        "frame-ancestors 'self'",
      ].join('; '),
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    },
  });
}
