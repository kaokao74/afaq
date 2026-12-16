// ===========================================================
// تجهيز ورقة طالب للتصحيح: نص من PDF/Word، أو صور للصفحات
// (الصور بتروح لموديل الرؤية، والنص بيروح كنص)
// ===========================================================
import { extractPages } from '@/lib/extract';
import { renderPagePng } from '@/lib/ocr';

export const MAX_PAPERS = 8;
export const MAX_BYTES = 8 * 1024 * 1024;
const MAX_TEXT = 9000;
const MAX_PAGES_AS_IMAGES = 2;

const IMAGE_TYPES = { 'image/png': 'image/png', 'image/jpeg': 'image/jpeg', 'image/webp': 'image/webp' };

async function openPdf(buffer) {
  const { loadPdfjs, PDF_OPEN_OPTIONS } = await import('./pdfjs.js');
  const pdfjs = await loadPdfjs();
  return pdfjs.getDocument({
    ...PDF_OPEN_OPTIONS,
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    isEvalSupported: false,
    disableFontFace: true,
    verbosity: 0,
  }).promise;
}

function extOf(name = '') {
  const m = String(name).toLowerCase().match(/\.([a-z0-9]+)$/);
  return m ? m[1] : '';
}

// بيرجّع { text, images, note } — واحد منهم على الأقل
export async function paperInputs(file) {
  const name = file.name || 'ورقة';
  const type = file.type || '';
  const ext = extOf(name);
  const buffer = Buffer.from(await file.arrayBuffer());

  if (IMAGE_TYPES[type] || ['png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
    const mime = IMAGE_TYPES[type] || (ext === 'png' ? 'image/png' : 'image/jpeg');
    return { images: [{ mimeType: mime, data: buffer.toString('base64') }], text: '', note: '' };
  }

  if (ext === 'pdf') {
    const out = await extractPages(buffer, name);
    if (out.hasText && !out.looksScanned) {
      const text = out.pages.map((p) => p.content).join('\n\n').slice(0, MAX_TEXT);
      return { text, images: [], note: '' };
    }
    // PDF صور مسح ضوئي: بنرسم أول صفحتين ونبعتهم للرؤية
    const doc = await openPdf(buffer);
    const total = Math.min(MAX_PAGES_AS_IMAGES, doc.numPages || 1);
    const images = [];
    for (let n = 1; n <= total; n += 1) {
      const png = await renderPagePng(doc, n);
      images.push({ mimeType: 'image/png', data: png.toString('base64') });
    }
    try {
      if (typeof doc.destroy === 'function') await doc.destroy();
      else if (typeof doc.cleanup === 'function') await doc.cleanup();
    } catch { /* مش مشكلة */ }
    const note = (doc.numPages || 1) > MAX_PAGES_AS_IMAGES
      ? `الورقة ${doc.numPages} صفحات، وصححنا أول ${MAX_PAGES_AS_IMAGES} صفحات بس.`
      : '';
    return { text: '', images, note };
  }

  if (ext === 'docx' || ext === 'txt') {
    const out = await extractPages(buffer, name);
    if (!out.hasText) throw new Error('الملف مفيهوش نص مقروء.');
    return { text: out.pages.map((p) => p.content).join('\n\n').slice(0, MAX_TEXT), images: [], note: '' };
  }

  if (ext === 'doc') {
    throw new Error('ملف .doc القديم مش مدعوم. افتحه في Word واحفظه .docx.');
  }
  throw new Error('نوع الملف مش مدعوم. المسموح: PDF، Word (.docx)، صورة (PNG/JPG)، أو نص.');
}

// تطبيع مخرج الموديل: أرقام عربية لإنجليزي، وتقييد القيم
export function normalizeGrade(data, totalQuestions) {
  const readable = data?.readable !== false;
  const answers = Array.isArray(data?.answers) ? data.answers : [];
  const verdicts = ['correct', 'wrong', 'partial', 'missing'];
  const clean = answers.map((a, i) => ({
    q: Number(a?.q) || i + 1,
    verdict: verdicts.includes(String(a?.verdict)) ? String(a.verdict) : 'wrong',
    given: String(a?.given ?? '').slice(0, 300),
    note: String(a?.note ?? '').slice(0, 300),
  }));
  const autoScore = clean.reduce((s, a) => s + (a.verdict === 'correct' ? 1 : a.verdict === 'partial' ? 0.5 : 0), 0);
  const score = Number.isFinite(Number(data?.score)) ? Number(data.score) : autoScore;
  const total = Number(data?.total) || totalQuestions || clean.length || 0;
  return {
    // الخصوصية: مش بنستقبل اسم الطالب من الموديل خالص، والورقة بتتعرف باسم الملف
    studentName: '',
    readable,
    answers: clean,
    score: Math.max(0, Math.min(score, total || score)),
    total,
    comment: String(data?.comment || '').trim().slice(0, 400),
  };
}
