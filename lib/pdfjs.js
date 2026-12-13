// ===========================================================
// تحميل pdfjs في السيرفر من غير ما نعتمد على worker ملفه مش
// موجود في الـbundle بتاع Vercel.
//
// المشكلة الأصلية: pdfjs بيحاول يعمل import لـpdf.worker.mjs في وقت
// التشغيل، وVercel بيشحن الملفات اللي اتتبعت بس (file tracing)،
// فالملف بيبقى مش موجود ويرمي:
//   "Setting up fake worker failed: Cannot find module ... pdf.worker.mjs"
//
// الحل: بنحدد مسار الـworker بنفسنا (require.resolve أو مسار
// node_modules)، والمسار ده مضاف في outputFileTracingIncludes في
// next.config.mjs عشان يتشحن مع الدالة.
// ===========================================================
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import path from 'node:path';

let cached = null;
let workerSrc = null;

export function workerPath() {
  if (workerSrc) return workerSrc;
  // .min.mjs الأول: هو اللي بيتشحن مع الدالة على Vercel (شوف التتبع)
  const candidates = [];
  const base = path.join(process.cwd(), 'node_modules/pdfjs-dist');
  candidates.push(path.join(base, 'legacy/build/pdf.worker.min.mjs'));
  candidates.push(path.join(base, 'legacy/build/pdf.worker.mjs'));
  candidates.push(path.join(base, 'build/pdf.worker.min.mjs'));
  try {
    const require = createRequire(import.meta.url);
    candidates.push(require.resolve('pdfjs-dist/legacy/build/pdf.worker.min.mjs'));
  } catch {
    // بعض نسخ الحزمة مابتسمحش بالـresolve من الـexports
  }
  workerSrc = candidates.find((p) => {
    try { return existsSync(p); } catch { return false; }
  }) || '';
  return workerSrc;
}

// بترجّع موديول pdfjs بعد ما تضبط مسار الـworker (مرة واحدة)
export async function loadPdfjs() {
  if (cached) return cached;
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const src = workerPath();
  if (src) {
    try { pdfjs.GlobalWorkerOptions.workerSrc = src; } catch { /* بنكمل بالافتراضي */ }
  }
  if (!src) console.error('[afaq] pdf worker not found on disk — pdfjs may fail to start');
  cached = pdfjs;
  return pdfjs;
}

// خيارات getDocument الموحّدة: مفيش شبكة، مفيش eval، مفيش خطوط خارجية
export const PDF_OPEN_OPTIONS = {
  useWorkerFetch: false,
  isEvalSupported: false,
  disableFontFace: true,
  useSystemFonts: true,
  verbosity: 0,
};

export async function openPdfBuffer(buffer) {
  const pdfjs = await loadPdfjs();
  return pdfjs.getDocument({ data: new Uint8Array(buffer), ...PDF_OPEN_OPTIONS }).promise;
}
