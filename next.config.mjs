/** @type {import('next').NextConfig} */
const supabaseHost = (() => {
  try { return process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin : 'https://*.supabase.co'; }
  catch { return 'https://*.supabase.co'; }
})();

// سياسة المحتوى: Next بيحتاج inline scripts عشان يشتغل، فمسموحة،
// بس كل حاجة تانية (سكربتات خارجية، إطارات، نماذج) مقفولة على قد الحاجة.
const csp = [
  "default-src 'self'",
  process.env.NODE_ENV === 'production'
    ? "script-src 'self' 'unsafe-inline'"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: https:",
  "worker-src 'self' blob:",
  `connect-src 'self' ${supabaseHost} https://generativelanguage.googleapis.com wss://generativelanguage.googleapis.com https://api.groq.com`,
  "frame-src 'self' https://www.youtube-nocookie.com https://www.youtube.com https://www.geogebra.org https://geogebra.org https://phet.colorado.edu https://umap.openstreetmap.fr",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // المايك لازم يكون مسموح للصفحة نفسها، وإلا المتصفح بيرفض getUserMedia قبل ما يسأل المستخدم
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=(), payment=(), usb=()' },
  { key: 'X-DNS-Prefetch-Control', value: 'off' },
];

// pdfjs بيعمل import لملف الـworker في وقت التشغيل، وVercel بيشحن
// الملفات المتتبعة بس — فبنجبره يشيل مجلد pdfjs كامل مع الدوال دي
const PDFJS_TRACE = [
  './node_modules/pdfjs-dist/legacy/build/**',
  './node_modules/pdfjs-dist/build/**',
  './node_modules/pdfjs-dist/cmaps/**',
  './node_modules/pdfjs-dist/standard_fonts/**',
];

const nextConfig = {
  // pdf-parse و mammoth بيقروا ملفات من الـnode مباشرة، فمنسيبهم برّه الـbundle
  serverExternalPackages: ['pdf-parse', 'mammoth', 'pdfjs-dist', '@napi-rs/canvas'],
  outputFileTracingIncludes: {
    '/api/curricula': PDFJS_TRACE,
    '/api/curricula/ocr': PDFJS_TRACE,
    '/api/curricula/upload': PDFJS_TRACE,
    '/api/grade': PDFJS_TRACE,
    '/api/export/docx': PDFJS_TRACE,
    '/api/chat/file': PDFJS_TRACE,
  },
  eslint: { ignoreDuringBuilds: true },
  async headers() {
    return [
      { source: '/(.*)', headers: securityHeaders },
      // صفحة اللعبة ليها سياسة أضيق (بتتحط في الـroute نفسه بنونس)
    ];
  },
};
export default nextConfig;
