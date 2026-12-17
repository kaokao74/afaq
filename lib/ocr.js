// ===========================================================
// OCR للكتب الممسوحة ضوئيًا
// بنعمل render لكل صفحة كصورة، وبعدين نبعت الصورة لموديل Gemini
// (نفس مزوّد التوليد المجاني اللي المشروع بيستخدمه)
// ===========================================================
import { createCanvas } from '@napi-rs/canvas';
import { openPdfBuffer } from './pdfjs.js';
import { DEFAULT_GEMINI_MODEL, friendlyGeminiError } from './ai/index.js';

// الدفعة الافتراضية ٣ صفحات: كل صفحة نداء موديل، والدالة على Vercel
// بتتقفل عند ٦٠ ثانية، فـ٦ صفحات بتخلص بعد الوقت
export const OCR_BATCH = Math.max(1, Math.min(Number(process.env.OCR_BATCH) || 3, 15));
// بنوقف الدفعة قبل ما الدالة تتقطع، والباقي بيتاخد في النداء اللي بعده
export const OCR_TIME_BUDGET_MS = Number(process.env.OCR_TIME_BUDGET_MS) || 38000;
export const OCR_SCALE = Number(process.env.OCR_SCALE) || 1.6;

// مفتاح Gemini موجود؟
export function ocrAvailable() {
  return Boolean(process.env.GEMINI_API_KEY);
}

// بنفتح ملف الـPDF مرة واحدة وبعدين نرسم منه الصفحات اللي محتاجينها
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

// بنحوّل صفحة PDF لصورة PNG
export async function renderPagePng(doc, pageNumber) {
  const page = await doc.getPage(pageNumber);
  const viewport = page.getViewport({ scale: OCR_SCALE });
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  const png = canvas.toBuffer('image/png');
  // بنحرّر موارد الصفحة عشان الذاكرة متتراكمش
  page.cleanup();
  return png;
}

const OCR_PROMPT = `استخرج كل النص العربي الموجود في الصورة زي ما هو بالظبط.
- اكتب النص سطر بسطر بنفس ترتيب الصفحة من فوق لتحت.
- اكتب الأرقام كما هي (عربي أو إنجليزي زي ما في الصورة).
- متضيفش أي تعليق أو عنوان من عندك، ومتسيبش سطر فيه كلام من غير ما تكتبه.
- لو الصفحة فيها رسومات أو صور بس، اكتب سطر فاضي.`;

// خط الإيد: نفس الطلب بس بندقق على إنه خط إيد، وبنعلّم الكلمات اللي مش مقروءة
const HANDWRITING_PROMPT = `استخرج النص العربي المكتوب بخط الإيد في الصورة زي ما هو بالظبط.
- اكتب النص سطر بسطر بنفس ترتيب الورقة من فوق لتحت.
- اكتب الأرقام كما هي.
- لو كلمة مش قادر تقراها، اكتب مكانها الرمز «⟨؟⟩» وما تخمّنش كلمة من عندك.
- متضيفش أي تعليق أو تنظيم من عندك. النص بس.`;

// بنبعت صورة الصفحة لـGemini وبناخد النص
export async function ocrImageWithGemini(pngBuffer, opts = {}) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('مفيش مفتاح Gemini');
  const model = process.env.GEMINI_OCR_MODEL || process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          role: 'user',
          parts: [
            { text: opts.mode === 'handwriting' ? HANDWRITING_PROMPT : OCR_PROMPT },
            { inline_data: { mime_type: 'image/png', data: pngBuffer.toString('base64') } },
          ],
        }],
        generationConfig: { temperature: 0, maxOutputTokens: 4096 },
      }),
      signal: AbortSignal.timeout(55000),
    }
  );

  if (!res.ok) {
    throw new Error('OCR: ' + friendlyGeminiError(res.status, await res.text()));
  }
  const data = await res.json();
  const parts = data?.candidates?.[0]?.content?.parts || [];
  return parts.map((p) => p.text || '').join('\n').trim();
}

// بيعالج دفعة صفحات ويحفظهم. بيرجّع آخر صفحة اتعملت
export async function ocrBatch({ buffer, from, count, total, onPage }) {
  const doc = await openPdf(buffer);
  const pages = [];
  const start = Math.max(1, from);
  const end = Math.min(total, start + count - 1);
  const startedAt = Date.now();

  let stoppedEarly = false;
  for (let n = start; n <= end; n += 1) {
    // لو قربنا من حد الدالة، بنقف ونكمّل في النداء الجاي بدل ما نتقطع في النص
    if (pages.length && Date.now() - startedAt > OCR_TIME_BUDGET_MS) { stoppedEarly = true; break; }
    const png = await renderPagePng(doc, n);
    const text = await ocrImageWithGemini(png);
    const clean = String(text || '').replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').trim();
    if (clean) pages.push({ page_number: n, content: clean });
    if (onPage) await onPage(n, clean);
  }

  try {
    if (typeof doc.destroy === 'function') await doc.destroy();
    else if (typeof doc.cleanup === 'function') await doc.cleanup();
  } catch {}

  const lastPage = pages.length ? pages[pages.length - 1].page_number : start - 1;
  return {
    pages,
    lastPage,
    done: lastPage >= total,
    stoppedEarly,
    ms: Date.now() - startedAt,
  };
}
