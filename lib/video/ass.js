// ===========================================================
// بناء ملف الترجمة (ASS) اللي بيرسم السلايدات على الفيديو
// libass بيرسم العربي صح (تشكيل واتجاه) — متجرّب فعليًا بـffmpeg.
// ===========================================================

const COLORS = ['#FFF7F5', '#F5FAFF', '#F7FFF5', '#FFFBF0', '#FBF7FF', '#F5F9F7'];

export const FONT_NAME = process.env.AFAQ_FONT_NAME || 'Noto Naskh Arabic';

const assTime = (sec) => {
  const t = Math.max(0, Number(sec) || 0);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = Math.floor(t % 60);
  const cs = Math.round((t - Math.floor(t)) * 100);
  const pad = (n, w = 2) => String(n).padStart(w, '0');
  return `${h}:${pad(m)}:${pad(s)}.${pad(cs)}`;
};

// كسر أي قوسين لإن ASS بيعتبر {} أوامر
const esc = (s) => String(s ?? '')
  .replace(/[{}]/g, (c) => (c === '{' ? '(' : ')'))
  .replace(/\r?\n/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

// ASS بيستخدم BGR بصيغة &HBBGGRR&
const assColor = (hex) => {
  const h = String(hex || '#FFFFFF').replace('#', '');
  const r = h.slice(0, 2); const g = h.slice(2, 4); const b = h.slice(4, 6);
  return `&H00${b}${g}${r}&`.toUpperCase();
};

function header() {
  return `[Script Info]
ScriptType: v4.00+
PlayResX: 1280
PlayResY: 720
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cover,${FONT_NAME},58,&H00221C1E,&H000000FF,&H00FFFFFF,&H00000000,0,0,0,0,100,100,0,0,1,0,0,5,90,90,90,1
Style: CoverSub,${FONT_NAME},30,&H00706066,&H000000FF,&H00FFFFFF,&H00000000,0,0,0,0,100,100,0,0,1,0,0,5,90,90,90,1
Style: Title,${FONT_NAME},42,&H006C33D6,&H000000FF,&H00FFFFFF,&H00000000,0,0,0,0,100,100,0,0,1,0,0,5,80,80,80,1
Style: Body,${FONT_NAME},28,&H00221C1E,&H000000FF,&H00FFFFFF,&H00000000,0,0,0,0,100,100,0,0,1,0,0,5,90,90,80,1
Style: Foot,${FONT_NAME},20,&H00887F83,&H000000FF,&H00FFFFFF,&H00000000,0,0,0,0,100,100,0,0,1,0,0,5,60,60,60,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
}

// manifest + مدد الصوت → ملف ASS كامل
export function buildAss({ manifest, durations, meta = {} }) {
  const list = Array.isArray(manifest) ? manifest : [];
  const gap = Number(meta.gapSeconds ?? 0.28);
  const events = [];
  let t = 0;

  list.forEach((slide, i) => {
    const dur = Math.max(1, Number(durations?.[i]) || Number(slide.expectedSeconds) || 3);
    const start = t;
    const end = t + dur;
    t = end + (i < list.length - 1 ? gap : 0);

    const bg = COLORS[i % COLORS.length];
    // خلفية السلايد (مستطيل بلون الصفحة)
    events.push(`Dialogue: 0,${assTime(start)},${assTime(end)},Body,,0,0,0,,{\\an7\\pos(0,0)\\p1\\c${assColor(bg)}\\bord0\\shad0}m 0 0 l 1280 0 l 1280 720 l 0 720{\\p0}`);

    if (slide.kind === 'cover') {
      const sub = [meta.subject, meta.grade].filter(Boolean).join(' · ');
      events.push(`Dialogue: 0,${assTime(start)},${assTime(end)},Cover,,0,0,0,,${esc(slide.title)}`);
      if (sub) events.push(`Dialogue: 0,${assTime(start)},${assTime(end)},CoverSub,,0,0,0,,{\\pos(640,430)}${esc(sub)}`);
    } else {
      events.push(`Dialogue: 0,${assTime(start)},${assTime(end)},Title,,0,0,0,,{\\pos(640,150)}${esc(slide.title)}`);
      const points = (slide.points || []).map((p) => `• ${esc(p)}`).join('\\N');
      const body = points || esc(slide.text).slice(0, 400);
      events.push(`Dialogue: 0,${assTime(start)},${assTime(end)},Body,,0,0,0,,{\\pos(640,360)}${body}`);
    }

    const foot = ['أُفُق', meta.subject, meta.grade, `سلايد ${i + 1} من ${list.length}`, slide.page ? `صفحة ${slide.page}` : '']
      .filter(Boolean).join(' · ');
    events.push(`Dialogue: 0,${assTime(start)},${assTime(end)},Foot,,0,0,0,,{\\pos(640,690)}${esc(foot)}`);
  });

  return header() + events.join('\n') + '\n';
}

export function totalFromDurations(manifest, durations) {
  const list = manifest || [];
  const gap = 0.28;
  let t = 0;
  list.forEach((s, i) => {
    t += Math.max(1, Number(durations?.[i]) || Number(s.expectedSeconds) || 3);
    if (i < list.length - 1) t += gap;
  });
  return Math.round(t * 10) / 10;
}

// وسائط ffmpeg لتركيب الفيديو (بدون تنفيذ — بيتجرّب لوحده)
export function renderArgs({ assPath, audioPath, outPath, fontsDir = null, seconds = 0 }) {
  const vf = `ass=${assPath.replace(/\\/g, '/').replace(/:/g, '\\:')}${fontsDir ? `:fontsdir=${fontsDir.replace(/\\/g, '/').replace(/:/g, '\\:')}` : ''}`;
  return [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'lavfi', '-i', 'color=c=0xFFFFFF:s=1280x720:r=30',
    '-i', audioPath,
    '-vf', vf,
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '128k', '-ar', '24000', '-ac', '1',
    '-t', String(Math.max(1, Number(seconds) || 1)),
    '-movflags', '+faststart',
    outPath,
  ];
}
