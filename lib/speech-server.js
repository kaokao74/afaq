// ===========================================================
// الصوت من السيرفر — Gemini (مجاني في الطبقة المجانية)
// المفتاح بيفضل على السيرفر، ومش بيوصل للمتصفح
// ===========================================================

const TTS_MODEL = process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-tts';
const TTS_VOICE = process.env.GEMINI_TTS_VOICE || 'Kore';
const STT_MODEL = process.env.GEMINI_STT_MODEL || 'gemini-3.5-flash-lite';

export function speechMode() {
  return process.env.GEMINI_API_KEY ? 'gemini' : 'browser';
}

// بنحوّل PCM خام (L16) لملف WAV عشان المتصفح يشغّله
function pcmToWav(pcm, { sampleRate = 24000, channels = 1, bits = 16 } = {}) {
  const header = Buffer.alloc(44);
  const byteRate = (sampleRate * channels * bits) / 8;
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE((channels * bits) / 8, 32);
  header.writeUInt16LE(bits, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

function rateFromMime(mime) {
  const m = /rate=(\d+)/i.exec(mime || '');
  return m ? Number(m[1]) : 24000;
}

// نص → صوت (WAV)
// Gemini عندها شكلين للطلب: القديم (2.5) والجديد (3.8). بنجرّب الأول،
// ولو اترفض بنجرّب التاني — عشان الكود يشتغل مع الاتنين.
export async function tts(text) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('مفيش مفتاح Gemini');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${TTS_MODEL}:generateContent?key=${key}`;
  const spoken = String(text).slice(0, 4000);

  const shapes = [
    {
      contents: [{ role: 'user', parts: [{ text: spoken }] }],
      generationConfig: {
        responseModalities: ['AUDIO'],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: TTS_VOICE } } },
      },
    },
    {
      contents: [{ role: 'user', parts: [{ text: spoken }] }],
      responseFormat: { type: 'audio' },
      generationConfig: { speechConfig: [{ voice: TTS_VOICE }] },
    },
  ];

  let lastErr = '';
  for (const body of shapes) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(45000),
    });

    if (!res.ok) {
      lastErr = `TTS ${res.status}: ${(await res.text()).slice(0, 200)}`;
      continue;
    }

    const data = await res.json();
    const part = data?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData || p.inline_data);
    const inline = part?.inlineData || part?.inline_data;
    if (!inline?.data) { lastErr = 'TTS مرجّعش صوت'; continue; }

    const raw = Buffer.from(inline.data, 'base64');
    const mime = inline.mimeType || inline.mime_type || 'audio/wav';

    if (/wav/i.test(mime) && raw.slice(0, 4).toString() === 'RIFF') return { buffer: raw, mime: 'audio/wav' };
    return { buffer: pcmToWav(raw, { sampleRate: rateFromMime(mime) }), mime: 'audio/wav' };
  }

  throw new Error(lastErr || 'TTS فشل');
}

// صوت → نص (تفريغ عربي)
export async function stt(buffer, mimeType = 'audio/webm') {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('مفيش مفتاح Gemini');

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${STT_MODEL}:generateContent?key=${key}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{
            text: 'انت بتفرّغ كلام مسجّل بالعربي. اكتب اللي اتقال بالحرف، من غير أي تعليق أو شرح أو ترقيم. لو الكلام مش مفهوم ارجع بنص فاضي.',
          }],
        },
        contents: [{
          role: 'user',
          parts: [
            { inlineData: { mimeType, data: buffer.toString('base64') } },
            { text: 'فرّغ الكلام ده.' },
          ],
        }],
        generationConfig: { temperature: 0, maxOutputTokens: 1024 },
      }),
      signal: AbortSignal.timeout(45000),
    }
  );

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`STT ${res.status}: ${body.slice(0, 200)}`);
  }

  const data = await res.json();
  const parts = data?.candidates?.[0]?.content?.parts || [];
  return parts.map((p) => p.text || '').join('').trim();
}
