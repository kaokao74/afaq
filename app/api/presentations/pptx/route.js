import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/supabase/server';
import { buildPptx } from '@/lib/export/pptx';

export const runtime = 'nodejs';
export const maxDuration = 60;

// بياخد العرض اللي اتعرض في الصفحة زي ما هو ويحوّله .pptx — من غير أي نداء موديل جديد
export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body = {};
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }

  const deck = body.deck || {};
  const slides = Array.isArray(deck.slides) ? deck.slides : [];
  if (!slides.length) return NextResponse.json({ error: 'مفيش سلايدات تتحفظ. جهّز العرض الأول.' }, { status: 400 });

  const date = new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
  const meta = { teacher: user.fullName, school: user.school, date };

  // نفس العرض اللي المعاينة عرضته بالحرف — مفيش إعادة بناء ولا ترتيب تاني
  const buffer = await buildPptx({
    ...deck,
    title: String(deck.title || 'عرض الدرس').slice(0, 200),
    slides: slides.slice(0, 40),
  }, meta);

  return new Response(buffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'Content-Disposition': 'attachment; filename="afaq-presentation.pptx"',
      'Cache-Control': 'no-store',
    },
  });
}
