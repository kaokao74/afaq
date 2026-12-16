'use client';
import { useEffect, useRef, useState } from 'react';
import { speakText, speechSupport } from '@/lib/speech';

// زرار «اسمع الرد»
// mode = 'gemini' → الصوت من السيرفر (صوت طبيعي)، وإلا أصوات الجهاز
export default function SpeakButton({ text, mode = 'browser', label = 'اسمع', pill = false }) {
  const [speaking, setSpeaking] = useState(false);
  const [supported, setSupported] = useState(true);
  const audioRef = useRef(null);

  useEffect(() => {
    if (mode !== 'gemini') setSupported(speechSupport().synthesis);
    return () => {
      try { window.speechSynthesis?.cancel(); } catch {}
      try { audioRef.current?.pause(); } catch {}
    };
  }, [mode]);

  function stop() {
    try { window.speechSynthesis?.cancel(); } catch {}
    try { audioRef.current?.pause(); } catch {}
    setSpeaking(false);
  }

  async function play() {
    if (speaking) { stop(); return; }

    if (mode === 'gemini') {
      setSpeaking(true);
      try {
        const res = await fetch('/api/speech/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text }),
        });
        if (!res.ok) throw new Error('tts failed');
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => { setSpeaking(false); URL.revokeObjectURL(url); };
        audio.onerror = () => { setSpeaking(false); URL.revokeObjectURL(url); };
        await audio.play();
      } catch {
        setSpeaking(false);
        // لو السيرفر وقع، منسيبش المستخدم من غير حاجة
        const res = speakText(text, { onEnd: () => setSpeaking(false) });
        if (res.ok) setSpeaking(true);
      }
      return;
    }

    const res = speakText(text, { onEnd: () => setSpeaking(false) });
    if (!res.ok) { setSupported(false); return; }
    setSpeaking(true);
  }

  if (!supported) return null;

  return (
    <button
      type="button"
      className={`speak-btn${pill ? ' pill' : ''}${speaking ? ' on' : ''}`}
      onClick={play}
      aria-label={speaking ? 'وقّف القراءة' : 'اسمع الرد'}
      title={speaking ? 'وقّف القراءة' : 'اسمع الرد'}
    >
      {speaking ? (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" /></svg>
      ) : (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 9v6h4l5 4V5L8 9H4Z" />
          <path d="M16.5 8.5a5 5 0 0 1 0 7" />
        </svg>
      )}
      <span>{speaking ? 'وقّف' : label}</span>
    </button>
  );
}
