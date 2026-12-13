import QRCode from 'qrcode';

export const runtime = 'nodejs';

// كود QR للينك المشاركة — SVG جوّه التطبيق، مفيش أي خدمة خارجية
export async function GET(request) {
  const url = new URL(request.url);
  const text = url.searchParams.get('t');
  if (!text) return new Response('مفيش لينك', { status: 400 });

  const svg = await QRCode.toString(text, {
    type: 'svg',
    margin: 1,
    width: 240,
    errorCorrectionLevel: 'M',
    color: { dark: '#1F1720', light: '#FFFFFF' },
  });

  return new Response(svg, {
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=86400',
    },
  });
}
