import { NextResponse } from 'next/server';
import { createClient, getCurrentUser } from '@/lib/supabase/server';
import { requireChat, unavailableBody } from '@/lib/ai/guard';
import { fileChatPrompt } from '@/lib/ai/prompts';
import { checkRateLimit, refundRateLimit } from '@/lib/rate-limit';
import { extractPages } from '@/lib/extract';
import { renderPagePng, ocrImageWithGemini, ocrAvailable } from '@/lib/ocr';

export const runtime = 'nodejs';
export const maxDuration = 120;

const MAX_BYTES = 12 * 1024 * 1024;
const MAX_PAGES_OCR = 4;
const MIN_TEXT = 40;

async function openPdf(buffer) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  return pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    isEvalSupported: false,
    disableFontFace: true,
    verbosity: 0,
  }).promise;
}

const IMAGE_EXT = ['png', 'jpg', 'jpeg', 'webp'];

// بيرجّع نص الملف — ولو مش قادر يقرا بيرمي خطأ عربي واضح
async function textFromFile(file) {
  const name = String(file.name || 'ملف');
  const ext = (name.toLowerCase().match(/\.([a-z0-9]+)$/) || [])[1] || '';
  const buffer = Buffer.from(await file.arrayBuffer());

  if (IMAGE_EXT.includes(ext) || String(file.type || '').startsWith('image/')) {
    if (!ocrAvailable()) throw new Error('قراءة الصور محتاجة مفتاح Gemini في .env.local.');
    const text = await ocrImageWithGemini(buffer);
    if (String(text || '').replace(/\s/g, '').length < MIN_TEXT) {
      throw new Error('مش قادر أقرا الصورة دي. صوّرها أوضح وفي نور أحسن.');
    }
    return String(text);
  }

  if (ext === 'pdf') {
    const out = await extractPages(buffer, name);
    if (out.hasText && !out.looksScanned) {
      return out.pages.map((p) => p.content).join('\n\n');
    }
    if (!ocrAvailable()) throw new Error('الـPDF ده صور مسح ضوئي وقراءته محتاجة مفتاح Gemini في .env.local.');
    const doc = await openPdf(buffer);
    const total = Math.min(MAX_PAGES_OCR, doc.numPages || 1);
    const chunks = [];
    for (let n = 1; n <= total; n += 1) {
      const png = await renderPagePng(doc, n);
      const t = await ocrImageWithGemini(png);
      if (t) chunks.push(t);
    }
    try {
      if (typeof doc.destroy === 'function') await doc.destroy();
      else if (typeof doc.cleanup === 'function') await doc.cleanup();
    } catch { /* مش مشكلة */ }
    const text = chunks.join('\n\n');
    if (text.replace(/\s/g, '').length < MIN_TEXT) {
      throw new Error('الصفحات دي مش مقروءة. جرّب ملف فيه نص أو صورة أوضح.');
    }
    return text;
  }

  if (ext === 'docx' || ext === 'txt') {
    const out = await extractPages(buffer, name);
    if (!out.hasText) throw new Error('الملف ده مفيهوش نص مقروء.');
    return out.pages.map((p) => p.content).join('\n\n');
  }

  if (ext === 'doc') throw new Error('ملف .doc القديم مش مدعوم. احفظه .docx وجرّب تاني.');
  throw new Error('نوع الملف مش مدعوم. المسموح: PDF أو Word (.docx) أو نص أو صورة.');
}

export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'مش مسجل دخول' }, { status: 401 });

  let form;
  try { form = await request.formData(); } catch { return NextResponse.json({ error: 'ماحصلش قراءة الطلب.' }, { status: 400 }); }

  const file = form.get('file');
  const question = String(form.get('question') || '').trim();
  if (!file || typeof file === 'string' || !file.size) {
    return NextResponse.json({ error: 'ارفع ملف الأول.' }, { status: 400 });
  }
  if (!question) return NextResponse.json({ error: 'اكتب سؤالك عن الملف.' }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: 'الملف أكبر من ١٢ ميجا. قسّمه وجرّب تاني.' }, { status: 413 });

  let fileText = '';
  try {
    fileText = await textFromFile(file);
  } catch (e) {
    // مهم: لو الاستخراج فشل مش بنجاوب من الملف كأنه نجح
    return NextResponse.json({ error: e.message || 'مش قادر أقرا الملف ده.' }, { status: 422 });
  }
  if (String(fileText).replace(/\s/g, '').length < MIN_TEXT) {
    return NextResponse.json({ error: 'الملف ده مفيهوش نص كفاية للإجابة. جرّب ملف أوضح.' }, { status: 422 });
  }

  const supabase = await createClient();
  const quota = await checkRateLimit(supabase, 'chat');
  const refund = () => refundRateLimit(supabase, 'chat');
  if (!quota.allowed) return NextResponse.json({ error: quota.message, reason: quota.reason }, { status: 429 });

  const subject = form.get('subject') ? String(form.get('subject')) : null;
  const grade = form.get('grade') ? String(form.get('grade')) : null;
  const convIdIn = form.get('conversationId') ? String(form.get('conversationId')) : null;

  const prompt = fileChatPrompt({
    question,
    fileName: file.name,
    fileText: String(fileText).slice(0, 14000),
    subject,
    grade,
  });

  let result;
  try {
    result = await requireChat({ prompt, params: { question, subject, grade, file: file.name } });
  } catch (e) {
    await refund();
    if (e.code === 'ai_unavailable') return NextResponse.json(unavailableBody(e), { status: 503 });
    throw e;
  }

  // ---------- المحادثة والحفظ ----------
  let convId = convIdIn;
  if (!convId) {
    const { data } = await supabase.from('conversations').insert({
      user_id: user.id,
      title: `ملف: ${String(file.name).slice(0, 50)}`,
    }).select('id').single();
    convId = data?.id || null;
  }
  if (convId) {
    await supabase.from('chat_messages').insert([
      { user_id: user.id, conversation_id: convId, role: 'user', content: question, sources: [{ file: file.name }] },
      { user_id: user.id, conversation_id: convId, role: 'assistant', content: result.text, sources: [{ file: file.name }] },
    ]);
    await supabase.from('conversations').update({ updated_at: new Date().toISOString() }).eq('id', convId);
  }

  return NextResponse.json({
    answer: result.text,
    fileName: file.name,
    conversationId: convId,
    sources: [{ file: file.name }],
    warning: result.warning || null,
  });
}
