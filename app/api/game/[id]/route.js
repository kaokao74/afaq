import { randomBytes } from 'node:crypto';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';

// صفحة قصيرة بدل نص خام، عشان الرسالة تبان مفهومة في التاب
function page(title, sub, status) {
  const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>body{font-family:'Segoe UI',Tahoma,sans-serif;background:#FFF6F9;color:#2A1B22;display:flex;
align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center}
.card{background:#fff;border:1px solid #F3C7D8;border-radius:18px;padding:28px 26px;max-width:420px}
h1{font-size:20px;color:#B93263;margin:0 0 10px}p{font-size:15px;line-height:1.8;color:#6E5B64;margin:0}
a{display:inline-block;margin-top:16px;background:#E24E7F;color:#fff;text-decoration:none;
padding:10px 20px;border-radius:12px;font-weight:700}</style></head>
<body><div class="card"><h1>${title}</h1><p>${sub}</p>
<a href="/works">أعمالي</a></div></body></html>`;
  return new Response(html, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}

// بيقدّم اللعبة كصفحة HTML مستقلة في تاب لوحدها
export async function GET(_request, { params }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: gen } = await supabase
    .from('generations')
    .select('id, html, kind, title, output, user_id')
    .eq('id', id)
    .maybeSingle();

  if (!gen) {
    return page('اللعبة مش موجودة', 'اتأكد إن اللينك كامل، أو افتحها من «أعمالي».', 404);
  }

  // لعبة المعلم (من /api/games): ملهاش html، وبتتفتح من لينك المشاركة.
  // بدل ما نقول «مش موجودة» وهي موجودة، بنرجّع صفحة بتوصلها للينك الصح.
  if (!gen.html) {
    const spec = gen.output?.spec;
    if (!spec) {
      return page('اللعبة دي مش جاهزة', 'اللعبة اتحفظت من غير محتوى. جرّب تعملها تاني من «الألعاب».', 200);
    }
    const { data: share } = await supabase
      .from('shares')
      .select('token, revoked_at, expires_at')
      .eq('generation_id', gen.id)
      .order('created_at', { ascending: false })
      .limit(5);
    const now = Date.now();
    const live = (share || []).find((s2) => !s2.revoked_at && (!s2.expires_at || new Date(s2.expires_at).getTime() > now));
    if (live?.token) {
      return new Response(null, { status: 302, headers: { Location: `/play/${live.token}`, 'Cache-Control': 'no-store' } });
    }
    return page('اللعبة دي بتتفتح بلينك مشاركة', 'افتحها من «أعمالي» ← «مشاركة الطلاب»، واعمل لينك، وبعدها افتحها منه.', 200);
  }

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
