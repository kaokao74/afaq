// ===========================================================
// تحويل رسمة الخريطة لصورة PNG — عشان تتحط في ملف الـPowerPoint
// (مكتبة الشرائح مابتقدرش ترسم شكل حر بمسار، بس بتقدر تحط صورة)
// الرسمة دي **من غير أي نص**: أسماء المحافظات بتتكتب في الشرائحة نفسها
// كنص عربي عادي، فمفيش أي مشكلة في اتجاه الحروف.
// لو المكتبة مش موجودة أو حصل أي خطأ، بيرجع null والشريحة بتكمل
// بشكل تخطيطي بديل — التصدير مايفشلش أبدًا.
// ===========================================================
import { EGYPT_PATH, NILE_PATH, NILE_BRANCHES } from './egypt-shape.js';

const W = 240;
const H = 240;

let cached = null;
let tried = false;

export function mapSvg(pins = []) {
  const s = 2.2;
  const ox = (W - 100 * s) / 2;
  const oy = (H - 100 * s) / 2;
  const marks = pins.map((p) => {
    const at = p.at || [50, 50];
    const x = ox + at[0] * s;
    const y = oy + at[1] * s;
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" fill="#B93263" stroke="#fff" stroke-width="2"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`
    + `<g transform="translate(${ox},${oy}) scale(${s})">`
    + `<path d="${EGYPT_PATH}" fill="#FFFFFF" stroke="#B93263" stroke-width="0.9" stroke-linejoin="round"/>`
    + `<path d="${NILE_PATH}" fill="none" stroke="#2E6F8E" stroke-width="1.5" stroke-linecap="round" stroke-opacity="0.6"/>`
    + `<path d="${NILE_BRANCHES}" fill="none" stroke="#2E6F8E" stroke-width="1.1" stroke-linecap="round" stroke-opacity="0.45"/>`
    + '</g>'
    + marks
    + '</svg>';
}

// بيرجع data URI لصورة PNG (أو null لو مش متاح)
export async function mapPngDataUri(pins = []) {
  const key = pins.map((p) => p.name).join('|');
  if (cached && cached.key === key) return cached.uri;
  if (tried && !cached) return null;
  tried = true;
  try {
    const { createCanvas, loadImage } = await import('@napi-rs/canvas');
    const img = await loadImage(Buffer.from(mapSvg(pins)));
    const canvas = createCanvas(W * 2, H * 2);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, W * 2, H * 2);
    const png = await canvas.encode('png');
    const uri = `image/png;base64,${Buffer.from(png).toString('base64')}`;
    cached = { key, uri };
    return uri;
  } catch (e) {
    console.error('[afaq] map raster:', e && e.message);
    return null;
  }
}
