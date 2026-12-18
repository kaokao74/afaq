// ===========================================================
// التعليق الصوتي: Gemini TTS → WAV
// بيرجّع Buffer جاهز لـffmpeg. لو المفتاح مش موجود بيرمي خطأ مفهوم.
// ===========================================================
import { voiceById } from './voices.js';

export const TTS_MODEL = process.env.GEMINI_TTS_MODEL || 'gemini-2.5-flash-preview-tts';
export const TTS_SAMPLE_RATE = 24000;

// PCM خام (L16) → WAV بالهيدر
export function pcmToWav(pcm, { sampleRate = TTS_SAMPLE_RATE, channels = 1, bitsPerSample = 16 } = {}) {
  const data = Buffer.isBuffer(pcm) ? pcm : Buffer.from(pcm || []);
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);                 // PCM
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

export class TtsError extends Error {
  constructor(message, { reason = 'error', retryAt = null } = {}) {
    super(message);
    this.name = 'TtsError';
    this.reason = reason;
    this.retryAt = retryAt;
  }
}

// نداء واحد: نص → WAV Buffer
export async function synthesize({ text, voice = 'salma', timeoutMs = 45000 } = {}) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 3800);
  if (!clean) throw new TtsError('النص فاضي، مفيش صوت يتولّد.', { reason: 'empty' });

  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new TtsError('خدمة الصوت مش مربوطة على السيرفر (GEMINI_API_KEY ناقص).', { reason: 'no_key' });

  const v = voiceById(voice);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${TTS_MODEL}:generateContent?key=${key}`;
  const body = {
    contents: [{ role: 'user', parts: [{ text: clean }] }],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: v.gemini } } },
    },
  };

  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (e) {
    throw new TtsError(`الصوت ماجاش في الوقت المسموح (${e?.name || 'timeout'}).`, { reason: 'timeout' });
  }

  if (!res.ok) {
    const txt = (await res.text()).slice(0, 300);
    if (res.status === 429) throw new TtsError('حصة الصوت اليومية خلصت.', { reason: 'quota' });
    if (res.status === 400 && /voice|speech/i.test(txt)) {
      throw new TtsError(`الصوت المطلوب مش مدعوم على الموديل ده: ${txt}`, { reason: 'voice' });
    }
    throw new TtsError(`خدمة الصوت رجّعت خطأ ${res.status}: ${txt}`, { reason: 'provider' });
  }

  const data = await res.json();
  const part = (data?.candidates?.[0]?.content?.parts || []).find((p) => p?.inlineData?.data || p?.inline_data?.data);
  const inline = part?.inlineData || part?.inline_data;
  if (!inline?.data) throw new TtsError('خدمة الصوت مارجّعتش صوت.', { reason: 'empty_audio' });

  const pcm = Buffer.from(inline.data, 'base64');
  const mime = String(inline.mimeType || inline.mime_type || '');
  if (/wav|mpeg|mp3/i.test(mime)) return pcm;
  return pcmToWav(pcm);
}
