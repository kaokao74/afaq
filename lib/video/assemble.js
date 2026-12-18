// ===========================================================
// تركيب الفيديو على السيرفر: صوت كل سلايد + ASS → MP4
// محتاج ffmpeg على الجهاز (FFMPEG_PATH أو ffmpeg-static أو ffmpeg في PATH).
// لو مش موجود، الوظيفة بتوقف عند audio_ready (الصوت محفوظ ومش بيتعاد).
// ===========================================================
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { buildAss, renderArgs, totalFromDurations } from './ass.js';

// مدة WAV من الهيدر (من غير ffprobe)
export function wavDurationMs(buf) {
  const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf || []);
  if (b.length < 44 || b.toString('ascii', 0, 4) !== 'RIFF') return null;
  let pos = 12;
  let byteRate = 0;
  while (pos + 8 <= b.length) {
    const id = b.toString('ascii', pos, pos + 4);
    const size = b.readUInt32LE(pos + 4);
    if (id === 'fmt ') byteRate = b.readUInt32LE(pos + 16);
    if (id === 'data') {
      if (!byteRate) return null;
      return Math.round((size / byteRate) * 1000);
    }
    pos += 8 + size + (size % 2);
  }
  return null;
}

const require = createRequire(import.meta.url);

let cachedFfmpeg;
export function ffmpegPath() {
  if (cachedFfmpeg !== undefined) return cachedFfmpeg;
  if (process.env.FFMPEG_PATH) { cachedFfmpeg = process.env.FFMPEG_PATH; return cachedFfmpeg; }
  try {
    // اختياري: لو المشروع مركّب ffmpeg-static
    const mod = require('ffmpeg-static');
    cachedFfmpeg = typeof mod === 'string' ? mod : mod?.default || null;
  } catch {
    cachedFfmpeg = 'ffmpeg';   // نجرب اللي في PATH
  }
  return cachedFfmpeg;
}

function run(cmd, args, { timeoutMs = 240000 } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let err = '';
    const timer = setTimeout(() => { child.kill('SIGKILL'); reject(new Error('ffmpeg اتأخر أكتر من المسموح')); }, timeoutMs);
    child.stderr.on('data', (d) => { err += d.toString(); if (err.length > 8000) err = err.slice(-8000); });
    child.on('error', (e) => { clearTimeout(timer); reject(e); });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(true);
      else reject(new Error(`ffmpeg فشل (${code}): ${err.slice(-600)}`));
    });
  });
}

export const GAP_SECONDS = 0.28;

// بيركّب MP4 من سلايدات + صوت كل سلايد. بيرجّع {outPath, seconds, bytes}
export async function assembleVideo({ workDir, manifest, audios, meta = {}, outName = 'lesson.mp4' }) {
  await mkdir(workDir, { recursive: true });
  const list = Array.isArray(manifest) ? manifest : [];
  if (!list.length) throw new Error('مفيش سلايدات تتركّب.');

  const durations = [];
  const files = [];
  for (let i = 0; i < list.length; i += 1) {
    const buf = audios[i];
    if (!buf) throw new Error(`سلايد ${i + 1} مالوش صوت.`);
    const p = path.join(workDir, `slide-${i}.wav`);
    await writeFile(p, buf);
    files.push(p);
    durations.push((wavDurationMs(buf) || 0) / 1000 || list[i].expectedSeconds);
  }

  const ff = ffmpegPath();
  const gapPath = path.join(workDir, 'gap.wav');
  await run(ff, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi',
    '-i', 'anullsrc=r=24000:cl=mono', '-t', String(GAP_SECONDS), '-c:a', 'pcm_s16le', gapPath]);

  const concatLines = [];
  files.forEach((f, i) => {
    concatLines.push(`file '${f.replace(/'/g, "'\\''")}'`);
    if (i < files.length - 1) concatLines.push(`file '${gapPath.replace(/'/g, "'\\''")}'`);
  });
  const listPath = path.join(workDir, 'concat.txt');
  await writeFile(listPath, concatLines.join('\n') + '\n');

  const audioPath = path.join(workDir, 'audio.wav');
  await run(ff, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', listPath, '-c', 'copy', audioPath]);

  const assPath = path.join(workDir, 'slides.ass');
  await writeFile(assPath, buildAss({ manifest: list, durations, meta }), 'utf8');

  const outPath = path.join(workDir, outName);
  const seconds = totalFromDurations(list, durations);
  await run(ff, renderArgs({
    assPath, audioPath, outPath, seconds,
    fontsDir: process.env.AFAQ_FONT_DIR || null,
  }));

  const { stat } = await import('node:fs/promises');
  const st = await stat(outPath);
  return { outPath, seconds: Math.round(seconds), bytes: st.size, durations };
}
