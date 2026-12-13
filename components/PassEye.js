'use client';
// زرار إظهار/إخفاء كلمة السر — SVG عشان الإيموجي مش بيظهر على كل الأجهزة
export default function PassEye({ show, onToggle }) {
  return (
    <button type="button" className="pass-eye" onClick={onToggle}
      aria-label={show ? 'إخفاء كلمة السر' : 'إظهار كلمة السر'}
      aria-pressed={show} title={show ? 'إخفاء كلمة السر' : 'إظهار كلمة السر'}>
      {show ? (
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M3 3l18 18" /><path d="M10.6 10.7a2 2 0 0 0 2.7 2.7" />
          <path d="M6.5 6.7C4.6 8 3.2 9.8 2.5 12c1.6 4 5.2 6.5 9.5 6.5 1.7 0 3.3-.4 4.7-1.2" />
          <path d="M9.9 5.6A9.6 9.6 0 0 1 12 5.5c4.3 0 7.9 2.5 9.5 6.5-.5 1.3-1.3 2.5-2.2 3.5" />
        </svg>
      ) : (
        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M2.5 12C4.1 8 7.7 5.5 12 5.5S19.9 8 21.5 12c-1.6 4-5.2 6.5-9.5 6.5S4.1 16 2.5 12Z" />
          <circle cx="12" cy="12" r="2.6" />
        </svg>
      )}
    </button>
  );
}
