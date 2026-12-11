/** @type {import('next').NextConfig} */
const nextConfig = {
  // pdf-parse و mammoth بيقروا ملفات من الـnode مباشرة، فمنسيبهم برّه الـbundle
  serverExternalPackages: ['pdf-parse', 'mammoth', 'pdfjs-dist', '@napi-rs/canvas'],
  eslint: { ignoreDuringBuilds: true },
};
export default nextConfig;
