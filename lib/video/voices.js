// ===========================================================
// الأصوات العربية الثلاثة للفيديو (Gemini TTS prebuilt voices)
// كل صوت له عيّنة قصيرة بتتولد مرة واحدة وبتتخزن.
// ===========================================================

export const VOICES = [
  {
    id: 'salma',
    label: 'سلمى',
    tagline: 'هادية وواضحة — مناسبة للشرح',
    gemini: 'Kore',
    sample: 'أهلاً بيكم يا طلبة الصف الخامس. النهاردة هنشرح درس مناخ مصر، وهنعرف ليه الجو بيتغير من شهر لشهر.',
  },
  {
    id: 'yasmin',
    label: 'ياسمين',
    tagline: 'حيوية — مناسبة للابتدائي',
    gemini: 'Aoede',
    sample: 'يلا نبدأ درس النهاردة! هنعرف إيه الفرق بين المناخ والطقس، وهنشوف صور من كتابنا.',
  },
  {
    id: 'hassan',
    label: 'حسن',
    tagline: 'صوت رجولي — مناسبة للإعدادي',
    gemini: 'Charon',
    sample: 'الدرس ده مهم جدًا. هنشرح عوامل المناخ في مصر، وكل عامل هنشوف أمثلة عليه من حياتنا.',
  },
];

export const DEFAULT_VOICE = VOICES[0].id;

export function voiceById(id) {
  return VOICES.find((v) => v.id === String(id || '').toLowerCase()) || VOICES[0];
}

export function voiceList() {
  return VOICES.map((v) => ({ id: v.id, label: v.label, tagline: v.tagline, sampleUrl: `/api/video/voices/sample?voice=${v.id}` }));
}
