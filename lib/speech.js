// ===========================================================
// الصوت — كله من المتصفح نفسه (Web Speech API)
// مفيش أي خدمة مدفوعة ومفيش مفتاح API
// ===========================================================

// بنختار صوت عربي: مصري الأول، وبعدها أي صوت عربي
export function pickArabicVoice(voices = []) {
  const arabic = (voices || []).filter((v) => /^ar\b|^ar-/i.test(v.lang || ''));
  if (!arabic.length) return null;
  return (
    arabic.find((v) => /^ar[-_]EG/i.test(v.lang))
    || arabic.find((v) => /^ar[-_]SA/i.test(v.lang))
    || arabic[0]
  );
}

// بنشيل الحاجات اللي مش بتتقرأ كويس: النجوم، الشرطات، المسافات الزايدة
export function cleanForSpeech(text) {
  return String(text || '')
    .replace(/\*\*/g, '')
    .replace(/[_`#>]/g, '')
    .replace(/\s*-\s+/g, '، ')
    .replace(/\n{2,}/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

// دعم المتصفح — بنتنادي عليها في المتصفح بس
export function speechSupport() {
  if (typeof window === 'undefined') return { recognition: false, synthesis: false };
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  return {
    recognition: Boolean(SR),
    synthesis: typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined',
  };
}

export function getRecognitionCtor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

// رسايل أخطاء المايك بالمصري
export function micErrorMessage(code) {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'المتصفح مش مسموح له بالمايك. من إعدادات الموقع، اسمح بالميكروفون، أو اكتب سؤالك.';
    case 'no-speech':
      return 'مسِمتش حاجة. دوس المايك تاني واتكلم أقرب شوية.';
    case 'audio-capture':
      return 'مفيش ميكروفون متاح على الجهاز ده. اكتب سؤالك عادي.';
    case 'network':
      return 'التعرف على الصوت محتاج إنترنت، والاتصال وقع. جرّب تاني أو اكتب سؤالك.';
    case 'aborted':
      return '';
    default:
      return 'حصلت مشكلة في المايك. اكتب سؤالك عادي.';
  }
}

// نطق نص واحد — بنستخدمها من زرار السماع ومن القراءة التلقائية
// بترجّع { ok, voice, isEgyptian }
export function speakText(text, { onEnd } = {}) {
  if (typeof window === 'undefined' || !speechSupport().synthesis) return { ok: false };
  const clean = cleanForSpeech(text);
  if (!clean) return { ok: false };

  const voice = pickArabicVoice(window.speechSynthesis.getVoices());
  const u = new window.SpeechSynthesisUtterance(clean);
  // الصوت المصري الأول، وبعدها أي صوت عربي متاح على الجهاز
  if (voice) u.voice = voice;
  u.lang = voice?.lang || 'ar-EG';
  u.rate = 0.95;
  u.pitch = 1;
  if (onEnd) { u.onend = onEnd; u.onerror = onEnd; }

  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
  return { ok: true, voice, isEgyptian: /^ar[-_]EG/i.test(voice?.lang || '') };
}
