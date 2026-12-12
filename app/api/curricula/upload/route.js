import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const maxDuration = 60;

const MAX_BYTES = 50 * 1024 * 1024;

// الرفع بقى من السيرفر (كوكي الجلسة httpOnly، فالمتصفح مش بيكلم Supabase مباشرة)
export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let form;
  try { form = await request.formData(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }

  const file = form.get('file');
  if (!file || typeof file === 'string') return NextResponse.json({ error: 'مفيش ملف' }, { status: 400 });
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: 'الملف أكبر من ٥٠ ميجا (حد Supabase المجاني). اضغطه أو قسّمه.' }, { status: 413 });
  }

  const safeName = (file.name || 'book.pdf').replace(/[^\w.\-]+/g, '_');
  const path = `${user.id}/${Date.now()}-${safeName}`;

  const supabase = await createClient();
  const { error } = await supabase.storage.from('curricula').upload(path, file, {
    contentType: file.type || 'application/octet-stream',
    upsert: false,
  });

  if (error) {
    const msg = error.message || '';
    if (/maximum allowed size|too large|exceeded|payload/i.test(msg)) {
      return NextResponse.json({ error: 'الملف أكبر من الحد المسموح (٥٠ ميجا). اضغطه أو قسّمه.' }, { status: 413 });
    }
    return NextResponse.json({ error: 'الرفع فشل: ' + msg }, { status: 500 });
  }

  return NextResponse.json({ path, fileName: file.name });
}
