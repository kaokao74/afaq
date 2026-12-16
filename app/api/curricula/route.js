import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { extractPages } from '@/lib/extract';
import { ocrAvailable, OCR_BATCH } from '@/lib/ocr';
import { fail, classifyError, withJsonErrors, REASON } from '@/lib/api-error';
import { hashBuffer, canReuse, isOwnPath, chunk } from '@/lib/dedupe';
import { listIndexedCurricula } from '@/lib/retrieval';

export const runtime = 'nodejs';
export const maxDuration = 60;

async function postHandler(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let body;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 }); }

  const { path, fileName, subject, grade, title } = body || {};
  if (!path || !fileName) return NextResponse.json({ error: 'مفيش ملف' }, { status: 400 });
  // كل ملف لازم يكون جوه فولدر صاحبه (نفس شرط سياسة التخزين)
  if (user.role !== 'admin' && !String(path).startsWith(`${user.id}/`)) {
    return NextResponse.json({ error: 'الملف مش في فولدر حسابك' }, { status: 403 });
  }
  if (!subject || !grade) return NextResponse.json({ error: 'اختار المادة والصف' }, { status: 400 });

  const supabase = await createClient();

  // 1) صف المنهج الأول، عشان يظهر في اللوحة بحالة «جاري الفهرسة»
  const { data: row, error: insErr } = await supabase
    .from('curricula')
    .insert({
      subject, grade,
      title: title || `${subject} — ${grade}`,
      file_path: path,
      file_name: fileName,
      file_type: (fileName.split('.').pop() || '').toLowerCase(),
      status: 'indexing',
      uploaded_by: user.id,
    })
    .select('id')
    .single();

  if (insErr) return NextResponse.json({ error: 'ماحصلش حفظ المنهج: ' + insErr.message }, { status: 500 });
  const id = row.id;

  try {
    // 2) ننزّل الملف من التخزين
    const { data: blob, error: dlErr } = await supabase.storage.from('curricula').download(path);
    if (dlErr || !blob) throw new Error('ماحصلش تنزيل الملف: ' + (dlErr?.message || ''));

    const buffer = Buffer.from(await blob.arrayBuffer());

    // 2.5) بصمة الملف: لو مدرس تاني رفع نفس الكتاب واتفهرس، بنستخدم صفه
    //      بدل ما نرفع نسخة تانية ونعيد الفهرسة (توفير مساحة ووقت وOCR).
    const fileHash = hashBuffer(buffer);
    const { data: twin } = await supabase
      .from('curricula')
      .select('id, file_path, file_name, file_type, page_count, status, note')
      .eq('file_hash', fileHash)
      .eq('status', 'indexed')
      .neq('id', id)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (canReuse(twin, id)) {
      // بننسخ صفحات الكتاب لصفنا (النص رخيص، والملف نفسه مش هيتكرر)
      const { data: twinPages, error: pagesErr } = await supabase
        .from('curriculum_pages')
        .select('page_number, content')
        .eq('curriculum_id', twin.id)
        .order('page_number', { ascending: true });
      if (pagesErr) throw new Error('قراءة صفحات النسخة الموجودة فشلت: ' + pagesErr.message);

      if (twinPages && twinPages.length) {
        for (const part of chunk(twinPages.map((p) => ({
          curriculum_id: id, page_number: p.page_number, content: p.content,
        })), 100)) {
          const { error: insPagesErr } = await supabase.from('curriculum_pages').insert(part);
          if (insPagesErr) throw new Error('نسخ الصفحات فشل: ' + insPagesErr.message);
        }

        await supabase.from('curricula').update({
          status: 'indexed',
          page_count: twinPages.length,
          file_hash: fileHash,
          file_path: twin.file_path,
          note: 'نفس الكتاب كان مرفوع ومفهرس قبل كده، فاستخدمنا النسخة الموجودة بدل ما نرفع تاني.',
          error_message: null,
        }).eq('id', id);

        // نشيل النسخة المرفوعة دلوقتي لأن بقى فيه ملف واحد مشترك
        if (isOwnPath(path, user.id) && path !== twin.file_path) {
          await supabase.storage.from('curricula').remove([path]);
        }

        return NextResponse.json({
          id, status: 'indexed', page_count: twinPages.length, deduped: true,
          note: 'اتقرا قبل كده — استخدمنا نفس الملف الموجود.',
        });
      }
      // مفيش صفحات؟ نكمل الفهرسة العادية
    }

    // 3) استخراج النص صفحة بصفحة
    const extracted = await extractPages(buffer, fileName);
    const total = extracted.pageCount || extracted.pages.length;

    // 4) الكتاب ممسوح ضوئيًا؟ (صور من غير طبقة نص)
    if (extracted.looksScanned) {
      if (!ocrAvailable()) {
        await supabase.from('curricula').update({
          status: 'no_text',
          file_hash: fileHash,
          page_count: total,
          note: 'الملف صور مسح ضوئي من غير طبقة نص، ومفيش مفتاح Gemini في السيرفر عشان نقراه بالـOCR. '
            + 'الحل: (مسؤول المنصة: ضيف مفتاح الخدمة في إعدادات النشر.) أو ارفع نسخة فيها نص (PDF من Word أو من موقع الوزارة).',
        }).eq('id', id);
        return NextResponse.json({ id, status: 'no_text', page_count: total, needs_ocr: true });
      }

      // بنحفظ أي صفحات فيها نص فعلي، والباقي بيتعمل بالـOCR على دفعات
      const textPages = extracted.pages.filter((p) => p.content.replace(/\s/g, '').length >= 40);
      if (textPages.length) {
        await supabase.from('curriculum_pages').upsert(
          textPages.map((p) => ({ curriculum_id: id, page_number: p.page_number, content: p.content })),
          { onConflict: 'curriculum_id,page_number' }
        );
      }

      await supabase.from('curricula').update({
        status: 'indexing',
        file_hash: fileHash,
        page_count: total,
        note: `OCR شغال: فاضل ${total - textPages.length} صفحة من ${total}.`,
      }).eq('id', id);

      return NextResponse.json({
        id,
        status: 'ocr',
        page_count: total,
        text_pages: textPages.length,
        batch: OCR_BATCH,
      });
    }

    // 5) ملف عادي فيه نص: تخزين الصفحات (دفعات عشان الطلب ميكبرش)
    const pages = extracted.pages;
    for (let i = 0; i < pages.length; i += 100) {
      const chunk = pages.slice(i, i + 100).map((p) => ({
        curriculum_id: id,
        page_number: p.page_number,
        content: p.content,
      }));
      const { error: pErr } = await supabase.from('curriculum_pages').insert(chunk);
      if (pErr) throw new Error('تخزين الصفحات فشل: ' + pErr.message);
    }

    // 6) الحالة النهائية
    await supabase.from('curricula').update({
      status: 'indexed',
      file_hash: fileHash,
      page_count: pages.length,
      note: extracted.note || null,
      error_message: null,
    }).eq('id', id);

    return NextResponse.json({ id, status: 'indexed', page_count: pages.length, note: extracted.note || null });
  } catch (e) {
    const c = classifyError(e);
    await supabase.from('curricula').update({
      status: 'failed',
      error_message: e.message,
    }).eq('id', id);
    return NextResponse.json({
      ok: false, id, error: c.message, reason: c.reason,
      upstream_status: c.upstreamStatus, detail: c.detail,
    }, { status: c.status });
  }
}

// حذف منهج (والصفحات بتتمسح معاه بالـcascade)
export const POST = withJsonErrors(postHandler);

async function deleteHandler(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  const id = new URL(request.url).searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'مفيش id' }, { status: 400 });

  const supabase = await createClient();
  const { data: row } = await supabase
    .from('curricula')
    .select('file_path, uploaded_by')
    .eq('id', id)
    .maybeSingle();

  if (!row) return NextResponse.json({ error: 'المنهج مش موجود' }, { status: 404 });
  // الحماية الحقيقية في RLS، وده تحقق زيادة برسالة واضحة
  if (user.role !== 'admin' && row.uploaded_by !== user.id) {
    return NextResponse.json({ error: 'المنهج ده مش من رفعك، مينفعش تمسحه' }, { status: 403 });
  }

  const { error } = await supabase.from('curricula').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // الملف ممكن يكون مشترك مع مدرس تاني (نسخة واحدة بنفس البصمة)،
  // فبنمسح الملف من التخزين بس لو هو في فولدر اللي بيمسح.
  if (row?.file_path && isOwnPath(row.file_path, user.id)) {
    await supabase.storage.from('curricula').remove([row.file_path]);
  }
  return NextResponse.json({ deleted: true });
}

// GET: المتاح فعلًا من المناهج المفهرسة — الافتراضي في الفورم ورسالة الخطأ بيقروا منه
async function getHandler() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });
  const supabase = await createClient();
  return NextResponse.json({ available: await listIndexedCurricula(supabase) });
}

export const GET = withJsonErrors(getHandler);

export const DELETE = withJsonErrors(deleteHandler);
