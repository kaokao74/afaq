'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { usePrefs } from '@/lib/usePrefs';
import { bidi } from '@/lib/bidi';
import { ar, relTime } from '@/lib/format';
import { getRecognitionCtor, micErrorMessage, speechSupport, speakText } from '@/lib/speech';
import SpeakButton from '@/components/SpeakButton';
import { TranscribeSession } from '@/lib/live';

// بنعرض **النص** الغامق من غير ما نستخدم مكتبة Markdown كاملة
function Rich({ text }) {
  const parts = bidi(String(text || '')).split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) =>
    p.length > 4 && p.startsWith('**') && p.endsWith('**')
      ? <strong key={i}>{p.slice(2, -2)}</strong>
      : <span key={i}>{p}</span>
  );
}

export default function ChatClient({ curricula, conversations, conversation, initialMessages }) {
  const router = useRouter();
  const [prefs] = usePrefs();

  const [convId, setConvId] = useState(conversation?.id || null);
  const [messages, setMessages] = useState(
    (initialMessages || []).map((m) => ({ role: m.role, content: m.content, sources: m.sources || [] }))
  );
  const [list, setList] = useState(conversations || []);
  const [showList, setShowList] = useState(false);
  const [file, setFile] = useState(null);
  const fileInputRef = useRef(null);
  const [curriculumId, setCurriculumId] = useState(conversation?.curriculum_id || '');
  const [pageFrom, setPageFrom] = useState(conversation?.page_from ?? '');
  const [pageTo, setPageTo] = useState(conversation?.page_to ?? '');
  const [showScope, setShowScope] = useState(Boolean(conversation?.page_from || conversation?.page_to));
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState('');
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);
  const [speechMode, setSpeechMode] = useState('browser');
  const [transcribing, setTranscribing] = useState(false);
  const [hint, setHint] = useState(null);
  const [hintBusy, setHintBusy] = useState(false);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const recRef = useRef(null);
  const listRef = useRef(null);
  const liveRef = useRef(null);
  const audioRef = useRef(null);
  const finalizeRef = useRef(null);
  const liveTextRef = useRef('');
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [voiceState, setVoiceState] = useState('idle');
  const [liveText, setLiveText] = useState('');
  const [voiceDetail, setVoiceDetail] = useState('');
  const loopRef = useRef(false);
  const connectRef = useRef(null);

  // لما المستخدم يفتح محادثة تانية من اللينك، نحدّث الحالة
  useEffect(() => {
    setConvId(conversation?.id || null);
    setMessages((initialMessages || []).map((m) => ({ role: m.role, content: m.content, sources: m.sources || [] })));
    setCurriculumId(conversation?.curriculum_id || '');
    setPageFrom(conversation?.page_from ?? '');
    setPageTo(conversation?.page_to ?? '');
    setShowScope(Boolean(conversation?.page_from || conversation?.page_to));
    setShowList(false);
  }, [conversation?.id]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, busy]);

  // دعم المتصفح + تفضيل «اقرأ الردود» المحفوظ
  useEffect(() => {
    setCanSpeak(speechSupport().synthesis);
    fetch('/api/speech/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d?.mode) setSpeechMode(d.mode); })
      .catch(() => {});
    try {
      setAutoSpeak(localStorage.getItem('afaq.speak') === '1');
    } catch {}
    return () => {
      try { recRef.current?.abort?.(); } catch {}
      try { liveRef.current?.close?.(); } catch {}
      clearTimeout(finalizeRef.current);
    };
  }, []);

  function toggleAutoSpeak() {
    const next = !autoSpeak;
    setAutoSpeak(next);
    try { localStorage.setItem('afaq.speak', next ? '1' : '0'); } catch {}
    if (!next) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
  }

  function stopMic() {
    try { recRef.current?.stop?.(); } catch {}
    setListening(false);
  }

  // تسجيل صوت ورفعه للسيرفر (صوت Gemini) — أدق بكتير من تعرّف المتصفح
  async function startServerRecording() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setVoiceNote('المتصفح ده مش بيدعم التسجيل. اكتب سؤالك عادي.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunksRef.current = [];
      rec.ondataavailable = (e) => { if (e.data?.size) chunksRef.current.push(e.data); };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setListening(false);
        const blob = new Blob(chunksRef.current, { type: mime || 'audio/webm' });
        if (blob.size < 1200) { setVoiceNote('مسِمتش حاجة. جرّب تاني واتكلم أقرب.'); return; }
        setTranscribing(true);
        try {
          const fd = new FormData();
          fd.append('audio', blob, 'voice.webm');
          const res = await fetch('/api/speech/stt', { method: 'POST', body: fd });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'التفريغ فشل');
          if (data.text) { setText(data.text); setVoiceNote(''); }
          else setVoiceNote('مسِمتش كلام واضح. جرّب تاني.');
        } catch (e) {
          setVoiceNote(e.message || 'مقدرتش أسمع التسجيل. جرّب تاني.');
        } finally {
          setTranscribing(false);
        }
      };
      recorderRef.current = rec;
      rec.start();
      setVoiceNote('');
      setListening(true);
      // حد أقصى ٤٥ ثانية
      setTimeout(() => { try { if (rec.state === 'recording') rec.stop(); } catch {} }, 45000);
    } catch (e) {
      const name = e?.name || '';
      if (name === 'NotAllowedError') setVoiceNote('المتصفح مش مسموح له بالمايك. اسمح بالميكروفون من إعدادات الموقع، أو اكتب سؤالك.');
      else if (name === 'NotFoundError') setVoiceNote('مفيش ميكروفون متاح على الجهاز ده. اكتب سؤالك عادي.');
      else setVoiceNote('مقدرتش أفتح المايك. اكتب سؤالك عادي.');
      setListening(false);
    }
  }

  function toggleMic() {
    if (speechMode === 'gemini') {
      if (listening) { try { recorderRef.current?.stop(); } catch {} setListening(false); return; }
      startServerRecording();
      return;
    }

    const SR = getRecognitionCtor();
    if (!SR) {
      setVoiceNote('المتصفح ده مش بيدعم الكلام بالصوت. اكتب سؤالك عادي، وكل حاجة زي ما هي.');
      return;
    }
    if (listening) { stopMic(); return; }

    try {
      const rec = new SR();
      rec.lang = 'ar-EG';
      rec.interimResults = true;
      rec.continuous = false;
      rec.onresult = (e) => {
        const said = Array.from(e.results || []).map((r) => r[0]?.transcript || '').join(' ').trim();
        if (said) { setText(said); setVoiceNote(''); }
      };
      rec.onerror = (e) => {
        const msg = micErrorMessage(e?.error);
        if (msg) setVoiceNote(msg);
        setListening(false);
      };
      rec.onend = () => setListening(false);
      recRef.current = rec;
      setVoiceNote('');
      rec.start();
      setListening(true);
    } catch {
      setVoiceNote('مقدرتش أفتح المايك. اكتب سؤالك عادي.');
      setListening(false);
    }
  }

  function newChat() {
    setConvId(null);
    setMessages([]);
    setPageFrom('');
    setPageTo('');
    setShowScope(false);
    setShowList(false);
    setError('');
    router.replace('/chat');
  }

  function openConversation(id) {
    if (id === convId) { setShowList(false); return; }
    router.push(`/chat?c=${id}`);
  }

  const scope = pageFrom || pageTo
    ? `صفحات ${pageFrom ? ar(pageFrom) : '١'}–${pageTo ? ar(pageTo) : 'الآخر'}`
    : null;

  async function send(e) {
    e?.preventDefault();
    await submitQuestion(text.trim());
  }

  // نقل السياق: محادثة جديدة بالصف اللي السؤال طلبه، ونعيد السؤال فيها
  async function moveContext() {
    if (!hint || !hint.action || hintBusy) return;
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    const q = lastUser ? lastUser.content : '';
    const action = hint.action;
    setHintBusy(true);
    setHint(null);
    setConvId(null);
    setMessages([]);
    setCurriculumId('');
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          conversationId: null,
          subject: action.subject || prefs.subject,
          grade: action.grade,
          curriculumId: null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'ماحصلش فتح محادثة جديدة.');
      setMessages([
        { role: 'user', content: q, sources: [] },
        { role: 'assistant', content: data.answer, sources: data.sources || [], warning: data.warning },
      ]);
      setHint(data.contextHint || null);
      if (data.conversationId) {
        setConvId(data.conversationId);
        setList((l) => [{ id: data.conversationId, title: data.conversationTitle || q.slice(0, 60), updated_at: new Date().toISOString() }, ...l]);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setHintBusy(false);
    }
  }

  // نفس المسار للكتابة والصوت — بترجّع نص الرد عشان الصوت يقراه
  async function submitQuestion(raw) {
    const q = String(raw || '').trim();
    if ((!q && !file) || busy) return null;
    setError('');
    setText('');
    const attached = file;
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setMessages((m) => [...m, { role: 'user', content: q || `اسأل عن الملف: ${attached?.name}`, sources: attached ? [{ file: attached.name }] : [] }]);
    setBusy(true);

    // ---------- ملف مرفوع: الإجابة من الملف بس ----------
    if (attached) {
      try {
        const fd = new FormData();
        fd.append('file', attached);
        fd.append('question', q || 'لخّص الملف ده');
        if (convId) fd.append('conversationId', convId);
        fd.append('subject', prefs.subject || '');
        fd.append('grade', prefs.grade || '');
        const res = await fetch('/api/chat/file', { method: 'POST', body: fd });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'ماحصلش قراءة الملف.');
        setMessages((m) => [...m, { role: 'assistant', content: data.answer, sources: data.sources || [], warning: data.warning }]);
        if (data.conversationId && !convId) setConvId(data.conversationId);
        if (autoSpeak && data.answer) speakText(data.answer);
      } catch (err) {
        // الرسالة نفسها بتقول السبب، فمش بنكرره تحت الشات
        setMessages((m) => [...m, { role: 'assistant', content: `مقدرتش أجاوب من الملف: ${err.message}`, sources: [] }]);
      } finally {
        setBusy(false);
      }
      return null;
    }

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          conversationId: convId,
          subject: prefs.subject,
          grade: prefs.grade,
          curriculumId: curriculumId || null,
          pageFrom: pageFrom === '' ? null : Number(pageFrom),
          pageTo: pageTo === '' ? null : Number(pageTo),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'حصلت مشكلة');
      const answer = String(data.answer || '').trim();
      // رد فاضي مش إجابة: ميتعرضش في الشات
      if (!answer) throw new Error('مقدرناش نجيب رد دلوقتي. جرّب تاني.');

      setMessages((m) => [...m, { role: 'assistant', content: answer, sources: data.sources || [], warning: data.warning, noSource: Boolean(data.noSource), consulted: data.consulted || [], sourceNote: data.sourceNote || null }]);
      setHint(data.contextHint || null);

      // لو المستخدم فعّل «اقرأ الردود»، بنقرا الرد الجديد
      if (autoSpeak && data.answer) {
        if (speechMode === 'gemini') {
          fetch('/api/speech/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: data.answer }),
          })
            .then((r) => (r.ok ? r.blob() : null))
            .then((b) => { if (b) new Audio(URL.createObjectURL(b)).play(); })
            .catch(() => {});
        } else {
          speakText(data.answer);
        }
      }

      // أول رسالة في محادثة جديدة: بنضيفها للقايمة
      if (!convId && data.conversationId) {
        setConvId(data.conversationId);
        setList((l) => [{ id: data.conversationId, title: data.conversationTitle || q.slice(0, 60), updated_at: new Date().toISOString() }, ...l]);
      }
      return data.answer || '';
    } catch (err) {
      setError(err.message);
      setMessages((m) => [...m, { role: 'assistant', content: err.message || 'معلش، حصلت مشكلة في الاتصال. جرّب تاني.', sources: [] }]);
      return null;
    } finally {
      setBusy(false);
    }
  }

  // ===== وضع المحادثة الصوتية =====
  // تفريغ مباشر من Gemini Live + رد مكتوب من المنهج + نطق طبيعي، وبيرد لوحده
  async function startVoiceMode() {
    setVoiceOpen(true);
    setVoiceState('connecting');
    setLiveText('');
    setVoiceNote('');
    setVoiceDetail('');

    // أي محاولة قديمة تتقفل قبل ما نبدأ (التوكن بيستخدم مرة واحدة)
    try { liveRef.current?.close?.(); } catch {}
    liveRef.current = null;
    if (connectRef.current) { try { connectRef.current.abort(); } catch {} }
    const ctrl = new AbortController();
    connectRef.current = ctrl;

    const models = ['gemini-transcribe-live-1', 'gemini-3.8-live'];
    const tried = [];

    for (const model of models) {
      try {
        // توكن جديد لكل محاولة — ممنوع نعيد استخدام واحد
        const tokRes = await fetch('/api/live/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model }),
          signal: ctrl.signal,
        });
        const tok = await tokRes.json();
        if (!tokRes.ok || !tok.token) throw new Error(tok.error || 'مقدرتش أفتح الجلسة');

        const session = new TranscribeSession({
          token: tok.token,
          model: tok.model || model,
          onText: (t, isFinal) => {
            if (isFinal) {
              liveTextRef.current = `${liveTextRef.current} ${t}`.trim();
              setLiveText(liveTextRef.current);
              scheduleFinalize();
            } else {
              setLiveText(`${liveTextRef.current} ${t}`.trim());
            }
          },
          onSpeech: () => {
            if (audioRef.current) {
              try { audioRef.current.pause(); } catch {}
              audioRef.current = null;
              setVoiceState('listening');
            }
          },
          onError: (e) => { console.warn('[afaq live] error', e?.message || e); },
          onClose: (info) => {
            console.warn('[afaq live] closed', info);
            setVoiceDetail(`كود ${info?.code}${info?.reason ? ' — ' + info.reason : ''}`);
            if (loopRef.current) return;
            startLoopMode('الاتصال المباشر اتقفل، بنكمل بالميكروفون العادي.');
          },
        });

        await session.start();
        liveRef.current = session;
        setVoiceState('listening');
        return;
      } catch (e) {
        if (ctrl.signal.aborted) return;
        const closeInfo = e?.closeInfo;
        tried.push(`${model}: ${closeInfo ? `كود ${closeInfo.code}${closeInfo.reason ? ' — ' + closeInfo.reason : ''}` : (e?.message || 'فشل')}`);
        console.warn('[afaq live] attempt failed', model, e?.message, closeInfo);
      }
    }

    // كل الموديلات فشلت: بنسأل السيرفر يشخّص ويجيب سبب جوجل الحقيقي
    setVoiceDetail('تعذّر تشغيل الصوت المباشر — جرّب تاني، أو استخدم الكتابة.');
    try {
      const diag = await fetch('/api/live/diagnose', { method: 'POST' }).then((r) => r.json());
      console.warn('[afaq live] diagnose', diag, tried);
    } catch (e) {
      console.warn('[afaq live] diagnose failed', e?.message);
    }

    startLoopMode('الصوت المباشر مش متاح');
  }

  // ===== الوضع الاحتياطي: تسجيل → تفريغ → رد → نطق، وبيرجع يسجّل لوحده =====
  function startLoopMode(reason) {
    if (loopRef.current) return;
    loopRef.current = true;
    setVoiceNote(reason ? `${reason} — بنكمل بالميكروفون العادي.` : '');
    setVoiceState('listening');
    recordOnce();
  }

  async function recordOnce() {
    if (!loopRef.current) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks = [];
      rec.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data); };

      // نقيس الصوت عشان نقف لوحده لما يسكت
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      let spoke = false;
      let silenceFrom = 0;
      const started = Date.now();
      const timer = setInterval(() => {
        analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (let i = 0; i < data.length; i += 1) peak = Math.max(peak, Math.abs(data[i] - 128));
        const loud = peak > 8;
        if (loud) { spoke = true; silenceFrom = 0; }
        else if (spoke && !silenceFrom) silenceFrom = Date.now();
        const silentFor = silenceFrom ? Date.now() - silenceFrom : 0;
        if ((spoke && silentFor > 1200) || Date.now() - started > 15000) {
          clearInterval(timer);
          try { rec.state === 'recording' && rec.stop(); } catch {}
        }
      }, 120);

      rec.onstop = async () => {
        clearInterval(timer);
        try { ctx.close(); } catch {}
        stream.getTracks().forEach((t) => t.stop());
        setListening(false);
        if (!loopRef.current) return;

        const blob = new Blob(chunks, { type: mime || 'audio/webm' });
        if (blob.size < 1200 || !spoke) { setVoiceState('listening'); if (loopRef.current) recordOnce(); return; }

        setVoiceState('thinking');
        try {
          const fd = new FormData();
          fd.append('audio', blob, 'voice.webm');
          const res = await fetch('/api/speech/stt', { method: 'POST', body: fd });
          const d = await res.json();
          if (!res.ok) throw new Error(d.error || 'التفريغ فشل');
          const q = (d.text || '').trim();
          if (!q) { setVoiceState('listening'); if (loopRef.current) recordOnce(); return; }
          setLiveText(q);
          const answer = await submitQuestion(q);
          if (answer) speakAnswer(answer);
          else { setVoiceState('listening'); if (loopRef.current) recordOnce(); }
        } catch (e) {
          setVoiceNote(e.message || 'مقدرتش أسمع التسجيل.');
          setVoiceState('listening');
          if (loopRef.current) setTimeout(() => recordOnce(), 1200);
        }
      };

      rec.start();
      setListening(true);
      setVoiceState('listening');
    } catch (e) {
      loopRef.current = false;
      setVoiceState('error');
      setVoiceNote('مقدرتش أفتح المايك. اسمح بالميكروفون من إعدادات الموقع.');
    }
  }

  function scheduleFinalize() {
    clearTimeout(finalizeRef.current);
    finalizeRef.current = setTimeout(async () => {
      const q = (pendingRef.current = liveTextRef.current.trim());
      if (!q) return;
      liveTextRef.current = '';
      setLiveText('');
      setVoiceState('thinking');
      const answer = await submitQuestion(q);
      if (answer) speakAnswer(answer);
      else setVoiceState('listening');
    }, 1100);
  }

  function speakAnswer(answer) {
    setVoiceState('speaking');
    fetch('/api/speech/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: answer }),
    })
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => {
        if (!b) { setVoiceState('listening'); return; }
        const audio = new Audio(URL.createObjectURL(b));
        audioRef.current = audio;
        audio.onended = () => {
          audioRef.current = null;
          setVoiceState('listening');
          if (loopRef.current) recordOnce();
        };
        audio.onerror = () => {
          audioRef.current = null;
          setVoiceState('listening');
          if (loopRef.current) recordOnce();
        };
        audio.play().catch(() => setVoiceState('listening'));
      })
      .catch(() => setVoiceState('listening'));
  }

  function stopVoiceMode() {
    loopRef.current = false;
    try { connectRef.current?.abort(); } catch {}
    setListening(false);
    clearTimeout(finalizeRef.current);
    try { audioRef.current?.pause(); } catch {}
    audioRef.current = null;
    liveRef.current?.close?.();
    liveRef.current = null;
    setVoiceOpen(false);
    setVoiceState('idle');
    setLiveText('');
  }

  const lastQuestion = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
  const lastAnswer = [...messages].reverse().find((m) => m.role === 'assistant');
  const lastSources = lastAnswer?.sources || [];
  const curriculumLabel = curricula.find((c) => c.id === curriculumId);

  return (
    <>
      <div className="head head-chat">
        <Link href="/home" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">المساعد</span>
        <div className="head-chat-chips" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <button className={`chip ${voiceOpen ? 'on' : ''}`} onClick={voiceOpen ? stopVoiceMode : startVoiceMode}
            aria-label="محادثة صوتية" title="محادثة صوتية">
            صوتي
          </button>
          {canSpeak && (
            <button className={`chip chip-secondary ${autoSpeak ? 'on' : ''}`} onClick={toggleAutoSpeak}
              title="اقرأ ردود المساعد بالصوت تلقائيًا">
              {autoSpeak ? 'الردود بصوت: مفعّل' : 'الردود بصوت: مقفول'}
            </button>
          )}
          <button className="chip" onClick={newChat}>＋ جديد</button>
          <button className="chip" onClick={() => setShowList((v) => !v)}>المحادثات</button>
        </div>
      </div>

      <div className="body chat-layout" style={{ paddingBottom: 0 }}>
        <div className="chat-main" style={{ position: 'relative' }}>
        {showList && (
          <div className="card" style={{ position: 'absolute', inset: '0 20px auto 20px', zIndex: 30, padding: 10, maxHeight: '60vh', overflowY: 'auto' }}>
            <div className="h" style={{ fontSize: 11.5, color: '#B93263', padding: '4px 6px' }}>المحادثات السابقة</div>
            {!list.length && <div className="empty">لسه مفيش محادثات.</div>}
            {list.map((c) => (
              <button key={c.id} onClick={() => openConversation(c.id)}
                style={{ display: 'block', width: '100%', textAlign: 'right', padding: '10px 8px', borderBottom: '1px solid #F7E7EE' }}>
                <div style={{ fontSize: 12, fontWeight: c.id === convId ? 700 : 400 }}>{c.title}</div>
                <div className="muted" style={{ fontSize: 10 }}>{relTime(c.updated_at)}</div>
              </button>
            ))}
          </div>
        )}

        <div style={{ marginBottom: 8 }}>
          <select className="select" style={{ padding: '9px 12px', fontSize: 11.5 }}
            value={curriculumId} onChange={(e) => setCurriculumId(e.target.value)}>
            <option value="">تلقائي — {prefs.subject} / {prefs.grade}</option>
            {curricula.map((c) => (
              <option key={c.id} value={c.id}>
                {c.subject} — {c.grade}
                {c.title && c.title !== `${c.subject} — ${c.grade}` ? ` (${c.title})` : ''}
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
          <button className="chip" onClick={() => setShowScope((v) => !v)}>
            {scope ? scope : 'تحديد صفحات'}
          </button>
          {scope && (
            <button className="chip" onClick={() => { setPageFrom(''); setPageTo(''); }}>
              كل المنهج
            </button>
          )}
        </div>

        {showScope && (
          <div style={{ display: 'flex', gap: 8, marginBottom: 8, alignItems: 'center' }}>
            <input className="input" type="number" min="1" placeholder="من صفحة" value={pageFrom}
              onChange={(e) => setPageFrom(e.target.value)} style={{ padding: '9px 12px', fontSize: 12 }} />
            <input className="input" type="number" min="1" placeholder="إلى صفحة" value={pageTo}
              onChange={(e) => setPageTo(e.target.value)} style={{ padding: '9px 12px', fontSize: 12 }} />
          </div>
        )}

        <div className="chat-list" ref={listRef}>
          {!messages.length && (
            <div className="empty">
              اسأل أي حاجة في المنهج، والمساعد هيقولك الصفحة اللي جاب منها.
              <br />
              مثال: «إزاي أشرح الكسور المتكافئة للرابعة الابتدائي؟»
              <br />
              <span style={{ fontSize: 10.5 }}>كل محادثة بتتحفظ، وتقدر ترجع لها من «المحادثات».</span>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={m.role === 'user' ? 'bubble-user' : 'bubble-ai'}>
              <Rich text={m.content} />
              {m.role === 'assistant' && (
                <div style={{ display: 'flex', justifyContent: 'flex-start', marginTop: 8 }}>
                  <SpeakButton text={m.content} mode={speechMode} />
                </div>
              )}
              {m.role === 'assistant' && !!m.sources?.length && (
                <div style={{ marginTop: 10, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {m.sources.map((s, j) => (
                    <span key={j} className="tag">
                      {s.file ? `ملف: ${s.file}` : `${s.subject} — صفحة ${ar(s.page)}`}
                    </span>
                  ))}
                </div>
              )}
              {m.role === 'assistant' && !!m.sources?.length && (
                <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                  <Link href={`/lesson?lesson=${encodeURIComponent(lastQuestion)}`} className="chip">اعملها خطة درس</Link>
                  <Link href={`/game?lesson=${encodeURIComponent(lastQuestion)}`} className="chip">لعبة عليها</Link>
                </div>
              )}
              {m.noSource && (
                <div className="help" style={{ marginTop: 8, color: '#B54708' }}>
                  {m.sourceNote || 'الإجابة دي مش من نص المنهج — راجعها قبل ما تستخدمها.'}
                </div>
              )}
              {!m.noSource && m.consulted && m.consulted.length > 0 && (
                <div className="help" style={{ marginTop: 8 }}>اتقرأ من الكتاب: صفحة {m.consulted.join(' · ')}</div>
              )}
              {m.warning && <div className="help" style={{ marginTop: 8, color: '#B54708' }}>{m.warning}</div>}
            </div>
          ))}
          {busy && <div className="bubble-ai"><span className="spinner" /> <span className="dots">بيدوّر في المنهج</span></div>}
        </div>

        {hint && (
          <div className="card mb8" style={{ padding: 12, borderColor: 'var(--pink)' }}>
            <div style={{ fontSize: 13.5, marginBottom: 8 }}>{hint.message}</div>
            <div className="chips">
              <button type="button" className="chip on" onClick={moveContext} disabled={hintBusy}>
                {hintBusy ? 'بيفتح…' : hint.action?.label || 'افتح محادثة للصف ده'}
              </button>
              <button type="button" className="chip" onClick={() => setHint(null)}>خليها زي ما هي</button>
            </div>
          </div>
        )}

        {error && <div className="err mb8">{error}</div>}

        {transcribing && <div className="help mb8"><span className="spinner" /> بيفرّغ اللي قلته…</div>}
        {voiceNote && <div className="help mb8" role="status">{voiceNote}</div>}

        {file && (
          <div className="attach-chip" role="status">
            <span className="attach-name">{file.name}</span>
            <button type="button" onClick={() => { setFile(null); if (fileInputRef.current) fileInputRef.current.value = ''; }} aria-label="شيل الملف">×</button>
          </div>
        )}

        <form onSubmit={send} className="chat-input-row">
          <input ref={fileInputRef} type="file" hidden accept=".pdf,.docx,.txt,image/png,image/jpeg,image/webp"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) setFile(f); }} />
          <button type="button" className="mic-btn" onClick={() => fileInputRef.current?.click()}
            disabled={busy} aria-label="ارفع ملف" title="ارفع ملف (PDF / Word / نص / صورة)">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 11.5 12.6 20a5 5 0 0 1-7-7l8.7-8.6a3.4 3.4 0 0 1 4.8 4.8L10.4 18a1.8 1.8 0 0 1-2.5-2.5l7.6-7.6" />
            </svg>
          </button>
          <button type="button" className={`mic-btn ${listening ? 'on' : ''}`} onClick={toggleMic}
            disabled={transcribing}
            aria-label={listening ? 'وقّف التسجيل' : 'اتكلم بدل الكتابة'} title={listening ? 'وقّف التسجيل' : 'اتكلم بدل الكتابة'}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path d="M5 11a7 7 0 0 0 14 0" />
              <path d="M12 18v3" />
            </svg>
          </button>
          <input className="chat-input" value={text} onChange={(e) => setText(e.target.value)}
            placeholder={transcribing ? 'بيفرّغ…' : listening ? 'اتكلم… بسمعك' : 'اسأل عن أي حاجة في المنهج…'} disabled={busy || transcribing} aria-label="سؤالك" />
          <button className="chat-send" type="submit" disabled={busy} aria-label="إرسال">↑</button>
        </form>

        {voiceOpen && (
          <div className="voice-sheet" role="dialog" aria-label="محادثة صوتية">
            <div className="between">
              <div className="h" style={{ fontSize: 13 }}>محادثة صوتية</div>
              <button className="chip" onClick={stopVoiceMode}>إنهاء</button>
            </div>

            <div className={`voice-state ${voiceState}`}>
              <span className="voice-dot" />
              {voiceState === 'connecting' && 'بجهّز المايك…'}
              {voiceState === 'listening' && 'اتكلم… بسمعك'}
              {voiceState === 'thinking' && 'بيدوّر في المنهج…'}
              {voiceState === 'speaking' && 'بيرد… اتكلم في أي وقت وهو هيسكت'}
              {voiceState === 'error' && 'الوضع المباشر مش متاح دلوقتي'}
              {voiceState === 'idle' && 'جاهز'}
            </div>

            {!!liveText && <div className="voice-heard">سمعت: {liveText}</div>}
            {!!voiceNote && <div className="help" style={{ marginTop: 6 }}>{voiceNote}</div>}
            {!!voiceDetail && (
              <details style={{ marginTop: 6 }}>
                <summary className="help" style={{ cursor: 'pointer' }}>تفاصيل</summary>
                <div className="help" style={{ direction: 'ltr', textAlign: 'left', marginTop: 4 }}>{voiceDetail}</div>
              </details>
            )}

            <div className="help" style={{ marginTop: 8 }}>
              المحادثة مستمرة: بعد ما يرد، المايك بيفضل مفتوح. لو قاطعته وهو بيتكلم، بيسكت ويسمعك.
            </div>
          </div>
        )}
        </div>

        {/* لوحة السياق — ديسكتوب بس */}
        <aside className="chat-side" aria-label="سياق الإجابة">
          <div className="side-card">
            <div className="side-title">سياق الإجابة</div>
            <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>
              {curriculumLabel ? `${curriculumLabel.subject} — ${curriculumLabel.grade}` : `تلقائي: ${prefs.subject} / ${prefs.grade}`}
            </div>
            <div className="help">
              {curriculumLabel
                ? (curriculumLabel.title && curriculumLabel.title !== `${curriculumLabel.subject} — ${curriculumLabel.grade}`
                    ? curriculumLabel.title
                    : 'الكتاب المرفوع للمادة والصف دول.')
                : 'المساعد بيختار المنهج حسب المادة والصف.'}
            </div>
            <div className="divider" />
            <div className="between">
              <span className="help">الصفحات</span>
              <span className="tag">{scope || 'كل المنهج'}</span>
            </div>
            <button className="btn outline sm mt12" style={{ width: '100%' }} onClick={() => setShowScope((v) => !v)}>
              {showScope ? 'إخفاء تحديد الصفحات' : 'تحديد صفحات معيّنة'}
            </button>
          </div>

          <div className="side-card">
            <div className="side-title">مصادر آخر إجابة</div>
            {!lastSources.length && (
              <div className="help">لسه مفيش مصادر. أول ما تسأل، الصفحات اللي اتقرأ منها هتظهر هنا.</div>
            )}
            {lastSources.map((s, i) => (
              <div key={i} className="between" style={{ padding: '7px 0', borderBottom: i === lastSources.length - 1 ? 'none' : '1px solid var(--line-2)' }}>
                <span style={{ fontSize: 12 }}>{s.subject}</span>
                <span className="tag">صفحة {ar(s.page)}</span>
              </div>
            ))}
          </div>

          <div className="side-card">
            <div className="side-title">حوّل السؤال لـ</div>
            <div className="stack" style={{ gap: 8 }}>
              <Link href={`/lesson?lesson=${encodeURIComponent(lastQuestion)}`} className="btn outline sm" style={{ width: '100%' }}>خطة درس</Link>
              <Link href={`/game?lesson=${encodeURIComponent(lastQuestion)}`} className="btn outline sm" style={{ width: '100%' }}>لعبة على الدرس</Link>
              <Link href={`/exam?lesson=${encodeURIComponent(lastQuestion)}`} className="btn outline sm" style={{ width: '100%' }}>أسئلة واختبار</Link>
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
