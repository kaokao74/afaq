'use client';
import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icons';
import { ar } from '@/lib/format';
import { slidesFromLesson } from '@/lib/video-slides';
import { drawSlide, SLIDE_SIZE } from '@/lib/video-draw';
import { splitForSlides } from '@/lib/tts-split';

const W = SLIDE_SIZE.width;
const H = SLIDE_SIZE.height;

// بنختار أفضل صيغة المتصفح بيدعمها — MP4 لو متاح، وإلا WebM
export function pickMime() {
  if (typeof window === 'undefined' || !window.MediaRecorder) return '';
  // بالترتيب: MP4 الأول، وبعده WebM — وأول صيغة مدعومة فعلاً
  const list = ['video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  for (const t of list) {
    try {
      if (MediaRecorder.isTypeSupported(t)) return t;
    } catch {
      // بعض المتصفحات بترمي استثناء على صيغة مش معروفة — بنكمّل
    }
  }
  return '';
}

// بنقص أي صمت في أول وآخر المقطع الصوتي، عشان مايبقاش فيه فراغ بين السلايدات
function trimSilence(ctx, buffer, threshold = 0.005) {
  const ch = buffer.numberOfChannels;
  const data = buffer.getChannelData(0);
  let start = 0;
  let end = buffer.length;
  while (start < buffer.length && Math.abs(data[start]) < threshold) start += 1;
  while (end > start && Math.abs(data[end - 1]) < threshold) end -= 1;
  if (end <= start) return buffer;
  const pad = Math.floor(buffer.sampleRate * 0.06);
  start = Math.max(0, start - pad);
  end = Math.min(buffer.length, end + pad);
  if (end - start < buffer.sampleRate * 0.25) return buffer;
  const out = ctx.createBuffer(ch, end - start, buffer.sampleRate);
  for (let c = 0; c < ch; c += 1) {
    out.copyToChannel(buffer.getChannelData(c).subarray(start, end), c);
  }
  return out;
}

// صياغة وقت رجوع الحصة بالعربي
function retryLabel(iso) {
  if (!iso) return 'بعد شوية';
  try {
    return new Date(iso).toLocaleString('ar-EG', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  } catch {
    return 'بعد شوية';
  }
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

export default function VideoStudio({ lessons, ttsReady }) {
  const canvasRef = useRef(null);
  const [lessonId, setLessonId] = useState(lessons[0]?.id || '');
  const [withVoice, setWithVoice] = useState(Boolean(ttsReady));
  const [state, setState] = useState('idle'); // idle | working | done | error
  const [step, setStep] = useState('');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null); // {url, name, ext, mb, seconds}
  const [saved, setSaved] = useState('');
  const [quota, setQuota] = useState('');        // رسالة إن الحصة خلصت
  const [quotaRetryLabel, setQuotaRetryLabel] = useState('');
  const [status, setStatus] = useState(null);    // حالة الصوت من السيرفر

  const lesson = lessons.find((l) => l.id === lessonId) || lessons[0] || null;

  // فحص حالة الصوت أول ما الصفحة تفتح (هوك في جسم الكومبوننت، قبل أي رجوع)
  useEffect(() => {
    let alive = true;
    fetch('/api/speech/status')
      .then((r) => r.json())
      .then((d) => { if (alive) setStatus(d); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  // معاينة الغلاف بس — المحتوى الحقيقي بيتولد وقت الضغط
  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !lesson) return;
    const ctx = c.getContext('2d');
    drawSlide(ctx, {
      kind: 'cover',
      title: lesson.title || 'درس',
      subtitle: [lesson.subject, lesson.grade].filter(Boolean).join(' · '),
    }, 1, 1);
  }, [lesson]);

  async function generate() {
    if (!lesson || state === 'working') return;
    setError(''); setSaved(''); setResult(null); setState('working'); setProgress(0);

    // ---------- ٠) نص الشرح: نداء موديل واحد لكل فيديو ----------
    setStep('بنكتب شرح الدرس…');
    setProgress(3);
    let slides = [];
    try {
      const res = await fetch('/api/video/script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ generationId: lesson.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'ماحصلش تجهيز شرح الدرس');
        setState('error');
        return;
      }
      slides = Array.isArray(data.slides) ? data.slides : [];
    } catch {
      setError('الشبكة مش مظبوطة وأنا بجهّز شرح الدرس');
      setState('error');
      return;
    }
    if (!slides.length) { setError('مفيش شرح اتولد للدرس ده، جرّب تاني'); setState('error'); return; }

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const mime = pickMime();
    if (!mime) { setError('المتصفح ده مش بيدعم تسجيل الفيديو. جرّب Chrome أو Edge.'); setState('error'); return; }

    let audioCtx = null;
    let recorder = null;
    let rafId = 0;
    let current = 0;
    const useVoice = withVoice && ttsReady;

    try {
      // ---------- ١) التعليق الصوتي: نداء واحد لكل الفيديو ----------
      // بنبعت نص كل السلايدات مرة واحدة، وبعدين نقصّه على السلايدات من فترات الصمت
      let buffers = slides.map(() => null);
      let audioSkipped = '';
      let quotaRetryAt = null;
      if (useVoice) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') await audioCtx.resume();

        setStep('بنجهّز التعليق الصوتي…');
        setProgress(35);
        try {
          const fullText = slides.map((x) => x.narration).filter(Boolean).join('\n\n').slice(0, 3800);
          const res = await fetch('/api/speech/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: fullText }),
          });

          if (res.ok) {
            const decoded = await audioCtx.decodeAudioData((await res.arrayBuffer()).slice(0));
            const channel = decoded.getChannelData(0);
            const { ranges } = splitForSlides(channel, decoded.sampleRate, slides.length);
            buffers = slides.map((_, i) => {
              const r = ranges[i];
              if (!r) return null;
              const [a, b] = r;
              const out = audioCtx.createBuffer(decoded.numberOfChannels, b - a, decoded.sampleRate);
              for (let c = 0; c < decoded.numberOfChannels; c += 1) {
                out.copyToChannel(decoded.getChannelData(c).subarray(a, b), c);
              }
              return out;
            });
          } else {
            const d = await res.json().catch(() => ({}));
            if (res.status === 429 || d.reason === 'quota') {
              audioSkipped = 'quota';
              quotaRetryAt = d.retryAt || null;
              setQuotaRetryLabel(retryLabel(quotaRetryAt));
            } else {
              audioSkipped = 'error';
            }
          }
        } catch {
          audioSkipped = 'error';
        }
      }

      // ---------- ٢) التسجيل ----------
      setStep('بنسجّل الفيديو…');
      const loop = () => {
        drawSlide(ctx, slides[current] || slides[0], current + 1, slides.length);
        rafId = requestAnimationFrame(loop);
      };
      loop();

      const stream = canvas.captureStream(30);
      let dest = null;
      if (audioCtx) {
        dest = audioCtx.createMediaStreamDestination();
        stream.addTrack(dest.stream.getAudioTracks()[0]);
      }

      const chunks = [];
      try {
        recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2_500_000 });
      } catch {
        setError('المتصفح مش قادر يسجّل فيديو بالصيغة المتاحة. جرّب Chrome أو Edge، أو حدّث المتصفح.');
        setState('error');
        cancelAnimationFrame(rafId);
        try { audioCtx?.close(); } catch {}
        return;
      }
      recorder.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
      const stopped = new Promise((res) => { recorder.onstop = res; });
      recorder.start(1000);

      const startedAt = Date.now();
      for (let i = 0; i < slides.length; i += 1) {
        current = i;
        setStep(`سلايد ${ar(i + 1)} من ${ar(slides.length)}`);
        setProgress(70 + Math.round((i / slides.length) * 26));

        const buf = buffers[i];
        if (buf && audioCtx && dest) {
          // بنشغّل الصوت وبنستنى خلاصه بالظبط — مدة السلايد = مدة الكلام
          await new Promise((resolve) => {
            const src = audioCtx.createBufferSource();
            src.buffer = buf;
            src.connect(dest);
            src.connect(audioCtx.destination);
            src.onended = resolve;
            src.start();
          });
        } else {
          await sleep(1500); // سلايد من غير صوت: وقفة قصيرة
        }
        if (i < slides.length - 1) await sleep(220); // فاصل صغير بين السلايدات
      }

      setStep('بنجمّع الملف…');
      setProgress(98);
      recorder.stop();
      await stopped;
      cancelAnimationFrame(rafId);

      const blob = new Blob(chunks, { type: mime });
      const ext = mime.includes('mp4') ? 'mp4' : 'webm';
      const name = `afaq-${(lesson.title || 'lesson').replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 40)}.${ext}`;
      const url = URL.createObjectURL(blob);
      const seconds = Math.round((Date.now() - startedAt) / 1000);
      setResult({ url, name, ext, mb: (blob.size / 1048576).toFixed(1), seconds, audioSkipped });
      setProgress(100);
      setStep('');
      setState('done');

      fetch('/api/videos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: lesson.title,
          lesson: lesson.title,
          subject: lesson.subject,
          grade: lesson.grade,
          generated: true,
          fileName: name,
          durationSeconds: seconds,
          note: audioSkipped === 'quota'
            ? 'الفيديو اتولّد من غير تعليق صوتي: حصة الصوت اليومية خلصت.'
            : audioSkipped === 'error'
              ? 'الفيديو اتولّد من غير تعليق صوتي: الصوت فشل.'
              : '',
        }),
      }).then(() => setSaved('ok')).catch(() => setSaved(''));
    } catch (e) {
      cancelAnimationFrame(rafId);
      setError(e.message || 'حصلت مشكلة وأنا بجمّع الفيديو');
      setState('error');
      try { recorder?.stop(); } catch {}
      try { audioCtx?.close(); } catch {}
    }
  }

  if (!lessons.length) {
    return (
      <div className="empty">
        <div className="empty-ico"><Icon name="video" size={22} /></div>
        <div className="h" style={{ fontSize: 15, color: 'var(--ink)', marginBottom: 4 }}>لسه مفيش خطة درس محفوظة</div>
        حضّر خطة درس الأول من <a href="/lesson" style={{ color: 'var(--pink)', fontWeight: 700 }}>تحضير درس</a>،
        <br />وبعدها ترجع هنا وتحوّلها فيديو بضغطة.
      </div>
    );
  }

  return (
    <div className="vstudio">
      <div className="card vstudio-preview">
        <div className="between mb8">
          <b style={{ fontSize: 13 }}>معاينة أول سلايد</b>
          <span className="help">الفيديو 1280×720</span>
        </div>
        <canvas ref={canvasRef} width={W} height={H} className="vstudio-canvas" />
      </div>
      <div className="card">
        <div className="field" style={{ marginBottom: 10 }}>
          <label className="label">اختار خطة الدرس</label>
          <select className="select" value={lessonId} onChange={(e) => setLessonId(e.target.value)} disabled={state === 'working'}>
            {lessons.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title}{l.subject ? ` — ${l.subject}` : ''}{l.grade ? ` · ${l.grade}` : ''}{l.created_at ? ` · ${ar(String(l.created_at).slice(0, 10))}` : ''}
              </option>
            ))}
          </select>
        </div>

        <label className="share-check" style={{ paddingBottom: 8 }}>
          <input
            type="checkbox"
            checked={withVoice && ttsReady}
            disabled={!ttsReady || state === 'working'}
            onChange={(e) => setWithVoice(e.target.checked)}
          />
          <span>تعليق صوتي عربي</span>
          {!ttsReady && <span className="help">(خدمة الصوت مش مربوطة — الفيديو هيطلع من غير صوت)</span>}
        </label>

        <div className="vstudio-actions">
          <p className="help" style={{ marginTop: 10, marginBottom: 6 }}>
            البناء بيحصل في المتصفح: سيب الصفحة مفتوحة والنت شغال لحد ما الفيديو يخلص. لو قفلت التاب أو النت قطع، البناء بيقف.
          </p>
          <button className="btn" onClick={generate} disabled={state === 'working' || !lesson}>
            {state === 'working' ? <><span className="spinner" /> بيتبني…</> : 'ولّد الفيديو'}
          </button>
          {result && (
            <a className="btn ghost" href={result.url} download={result.name}>نزّل {result.ext.toUpperCase()}</a>
          )}
        </div>

        {state === 'working' && (
          <div className="vstudio-progress">
            <div className="bar"><i style={{ width: `${progress}%` }} /></div>
            <span className="help">{step}</span>
          </div>
        )}
        {error && <div className="err" style={{ marginTop: 12 }}>{error}</div>}

        {status?.quota === 'exhausted' && state !== 'working' && (
          <div className="warn-box" style={{ marginTop: 12 }}>
            حصة الصوت اليومية خلصت{status.retryAt ? ` — ترجع حوالي ${retryLabel(status.retryAt)}` : ''}.
            تقدر تولّد الفيديو من غير صوت دلوقتي، أو تستنى.
          </div>
        )}
        {result && (
          <div className="ok" style={{ marginTop: 12 }}>
            الفيديو جاهز: {ar(result.name)} — {ar(result.mb)} ميجا، {ar(result.seconds)} ثانية.
            {result.ext === 'webm' && ' المتصفح ده مابيدعمش MP4، فالملف طلع WebM وبيتشغّل عادي في واتساب والموبايل.'}
            {result.audioSkipped === 'quota' && (
              <div style={{ marginTop: 6 }}>
                <b>اتولّد من غير تعليق صوتي</b> لأن حصة الصوت اليومية خلصت
                {quotaRetryLabel ? ` — ترجع حوالي ${quotaRetryLabel}` : ''}.
                السلايدات والتوقيت موجودين، وتقدر تعيد التوليد بالصوت بعد ما ترجع.
              </div>
            )}
            {saved === 'ok' && ' واتسجل في قايمة الفيديوهات تحت.'}
          </div>
        )}
      </div>

      {lesson?.output?.steps?.length > 0 && (
        <details className="card vstudio-plan">
          <summary>خطة المعلم (التوقيت والخطوات)</summary>
          <ul>
            {lesson.output.steps.map((st, i) => (
              <li key={i}><b>{st.title}</b> — {ar(st.minutes)} دقيقة</li>
            ))}
          </ul>
          <p className="help">دي خطة الحصة للمعلم. الفيديو نفسه بيشرح الدرس للطلاب، مش بيقول للمعلم يعمل إيه.</p>
        </details>
      )}

    </div>
  );
}
