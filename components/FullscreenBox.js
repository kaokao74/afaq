'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

/* ===========================================================
   تكبير أي حاجة المعلم بيعرضها في الفصل: السبورة، العرض، المحاكاة.
   زرار واحد كبير: دوسة تبقى ملء الشاشة، ودوسة تاني ترجع.

   إزاي بيشتغل:
   ١) لو المتصفح بيدعم ملء الشاشة (كروم، إيدج، فايرفوكس، أندرويد)
      بنستخدم الـFullscreen API الحقيقي.
   ٢) لو مش بيدعمه (سفاري على الآيفون) بنستخدم وضع بديل بالـCSS:
      الصندوق نفسه بيتمدد على الشاشة كلها (.is-fake) وبنقفل سكرول
      الصفحة، فالمعلم بياخد نفس النتيجة بالظبط.
   ٣) أي إطار جوه الصندوق (السبورة) يقدر يطلب التكبير من بره
      ببعت رسالة {afaq:'fs-toggle'} للصفحة الأم.
   =========================================================== */

function isNativeFs() {
  if (typeof document === 'undefined') return false;
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement);
}

const IconExpand = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
  </svg>
);

const IconCompress = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
  </svg>
);

export default function FullscreenBox({
  children,
  label = '',
  note = '',
  buttonLabel = 'كبّر — ملء الشاشة',
  exitLabel = 'رجوع للصفحة',
  stageHeight = '60dvh',
  className = '',
  wide = false,
  rotateHint = '',
  rotateHintKey = 'afaq.fs.rotate-hint',
  listenForMessages = true,
}) {
  const boxRef = useRef(null);
  const [mode, setMode] = useState('off'); // off | native | fake
  const [hintOff, setHintOff] = useState(true);
  const active = mode !== 'off';

  // تلميح «لفّ الموبايل» بيظهر مرة واحدة بس، وبعدها بيفضل مقفول
  useEffect(() => {
    if (!rotateHint) return;
    try { setHintOff(localStorage.getItem(rotateHintKey) === '1'); } catch (e) { setHintOff(false); }
  }, [rotateHint, rotateHintKey]);

  function dismissHint() {
    setHintOff(true);
    try { localStorage.setItem(rotateHintKey, '1'); } catch (e) {}
  }

  const enter = useCallback(async () => {
    const el = boxRef.current;
    if (!el) return;
    const request = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
    if (request) {
      try {
        const p = request.call(el, { navigationUI: 'hide' });
        if (p && typeof p.then === 'function') await p;
        setMode('native');
        return;
      } catch (e) {
        /* المتصفح رفض أو مش مسموح جوه إطار — بنكمل بالبديل */
      }
    }
    setMode('fake');
  }, []);

  const exit = useCallback(async () => {
    if (isNativeFs()) {
      const fn = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
      try {
        const p = fn && fn.call(document);
        if (p && typeof p.then === 'function') await p;
      } catch (e) {}
    }
    setMode('off');
  }, []);

  const toggle = useCallback(() => {
    if (isNativeFs() || mode !== 'off') exit();
    else enter();
  }, [mode, enter, exit]);

  // المزامنة مع المتصفح: لو المستخدم خرج بـEsc أو زرار النظام
  useEffect(() => {
    const sync = () => {
      const on = isNativeFs();
      setMode((m) => (on ? 'native' : m === 'fake' ? 'fake' : 'off'));
    };
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
    };
  }, []);

  // الوضع البديل: نقفل سكرول الصفحة وEsc بيرجّع
  useEffect(() => {
    if (mode !== 'fake') return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setMode('off'); };
    document.body.classList.add('fs-lock');
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('fs-lock');
      window.removeEventListener('keydown', onKey);
    };
  }, [mode]);

  // السبورة جوه الإطار بتبعت طلب تكبير من زرارها
  useEffect(() => {
    if (!listenForMessages) return undefined;
    const onMsg = (e) => {
      const d = e && e.data;
      if (!d || typeof d !== 'object') return;
      if (d.afaq === 'fs-toggle') toggle();
      else if (d.afaq === 'fs-exit') exit();
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [toggle, exit, listenForMessages]);

  const cls = [
    'fs-box',
    active ? 'is-fs' : '',
    mode === 'fake' ? 'is-fake' : '',
    className,
  ].filter(Boolean).join(' ');

  return (
    <div ref={boxRef} className={cls} style={{ '--fs-h': stageHeight }}>
      <div className="fs-box__bar">
        {label ? <span className="fs-box__label">{label}</span> : null}
        {note ? <span className="fs-box__note">{note}</span> : null}
        <button
          type="button"
          className={'btn fs-btn' + (active ? ' fs-btn--on' : '') + (wide ? ' fs-btn--wide' : '')}
          onClick={toggle}
          aria-pressed={active}
          aria-label={active ? exitLabel : buttonLabel}
        >
          {active ? <IconCompress /> : <IconExpand />}
          <span>{active ? exitLabel : buttonLabel}</span>
        </button>
      </div>
      <div className="fs-box__stage">{children}</div>
      {active && rotateHint && !hintOff ? (
        <p className="fs-rotate">
          <span>{rotateHint}</span>
          <button type="button" onClick={dismissHint}>تمام</button>
        </p>
      ) : null}
    </div>
  );
}
