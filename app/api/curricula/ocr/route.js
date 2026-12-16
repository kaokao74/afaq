import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { extractPages } from '@/lib/extract';
import { ocrAvailable, ocrBatch, OCR_BATCH } from '@/lib/ocr';
import { fail, classifyError, withJsonErrors, REASON } from '@/lib/api-error';

export const runtime = 'nodejs';
export const maxDuration = 60;

// بيعالج دفعة صفحات من كتاب ممسوح ضوئيًا ويرجّع الباقي
async function handler(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  if (!ocrAvailable()) {
    return fail(REASON.KEY_MISSING, 'خدمة القراءة مش مربوطة، فمش ممكن نقرا الكتب المصوّرة. (مسؤول المنصة: ضيف مفتاح الخدمة في إعدادات النشر وأعد النشر.)', { status: 400 });
  }

  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }
  const id = body?.id;
  if (!id) return NextResponse.json({ error: 'مفيش id' }, { status: 400 });

  const supabase = await createClient();
  const { data: row } = await supabase
    .from('curricula')
    .select('id, file_path, file_name, status, page_count, uploaded_by')
    .eq('id', id)
    .maybeSingle();
  if (!row?.file_path) return fail(REASON.NOT_FOUND, 'المنهج مش موجود أو مفيش ملف مرفوع معاه.', { status: 404 });
  if (user.role !== 'admin' && row.uploaded_by !== user.id) {
    return NextResponse.json({ error: 'المنهج ده مش من رفعك' }, { status: 403 });
  }

  const { data: blob, error: dlErr } = await supabase.storage.from('curricula').download(row.file_path);
  if (dlErr || !blob) {
    return fail(REASON.INTERNAL, 'ماحصلش تنزيل الملف من التخزين: ' + (dlErr?.message || 'الملف مش موجود'),
      { status: 500, detail: dlErr?.message || '' });
  }
  const buffer = Buffer.from(await blob.arrayBuffer());

  try {
    // بنعيد استخراج النص السريع عشان نعرف الصفحات اللي لسه محتاجة OCR
    const extracted = await extractPages(buffer, row.file_name || 'x.pdf');
    const total = extracted.pageCount || extracted.pages.length;
    const textByPage = new Map(extracted.pages.map((p) => [p.page_number, p.content]));
    const missing = [];
    for (let n = 1; n <= total; n += 1) {
      const t = textByPage.get(n) || '';
      if (t.replace(/\s/g, '').length < 40) missing.push(n);
    }

    if (!missing.length) {
      await supabase.from('curricula').update({
        status: 'indexed',
        page_count: textByPage.size,
        note: 'اتقرا بالكامل بالـOCR.',
        error_message: null,
      }).eq('id', id);
      return NextResponse.json({ done: true, remaining: 0, processed: 0, total });
    }

    const batch = missing.slice(0, OCR_BATCH);
    const result = await ocrBatch({ buffer, from: batch[0], count: batch.length, total });

    const rows = result.pages.map((p) => ({ curriculum_id: id, page_number: p.page_number, content: p.content }));
    if (rows.length) {
      const { error } = await supabase
        .from('curriculum_pages')
        .upsert(rows, { onConflict: 'curriculum_id,page_number' });
      if (error) throw new Error('حفظ صفحات الـOCR فشل: ' + error.message);
    }

    // الباقي = الصفحات الناقصة اللي لسه بعد آخر صفحة اتعملت
    const lastDone = result.lastPage || batch[0];
    const remaining = missing.filter((n) => n > lastDone).length;
    const done = remaining === 0;
    await supabase.from('curricula').update({
      status: done ? 'indexed' : 'indexing',
      page_count: Math.max(total - remaining, 0),
      note: done
        ? `اتقرا بالكامل بالـOCR (${total} صفحة).`
        : `OCR شغال: فاضل ${remaining} صفحة من ${total}.`,
      error_message: null,
    }).eq('id', id);

    return NextResponse.json({
      done,
      processed: result.pages.length,
      remaining,
      total,
      ms: result.ms,
    });
  } catch (e) {
    const c = classifyError(e);
    console.error('[afaq] OCR failed:', c.reason, c.upstreamStatus, c.detail);
    await supabase.from('curricula').update({
      error_message: `${c.message} [${c.reason}${c.upstreamStatus ? ' ' + c.upstreamStatus : ''}]`,
    }).eq('id', id);
    return fail(c.reason, c.message, { status: c.status, upstreamStatus: c.upstreamStatus, detail: c.detail });
  }
}

export const POST = withJsonErrors(handler);
