// محتوى تجريبي للألعاب السريعة — نفس درس كروت الدرس (دراسات، سادس)
export const DEMO_ROUNDS = {
  tf: {
    title: 'الموقع الفلكي: صح ولا خطأ',
    mechanic: 'tf',
    settings: { count: 8, timer: 0, points: 10 },
    items: [
      { prompt: 'خطوط الطول بتوصل بين القطب الشمالي والقطب الجنوبي.', answer: 'صح' },
      { prompt: 'عدد دوائر العرض ٣٦٠ دائرة.', answer: 'خطأ' },
      { prompt: 'خط الاستواء دائرة عرض رقم صفر.', answer: 'صح' },
      { prompt: 'مدار السرطان موجود في نصف الكرة الجنوبي.', answer: 'خطأ' },
      { prompt: 'خط جرينتش هو خط الطول الرئيسي.', answer: 'صح' },
      { prompt: 'الوطن العربي كله في نصف الكرة الجنوبي.', answer: 'خطأ' },
      { prompt: 'دوائر العرض بتساعد في تحديد المناخ.', answer: 'صح' },
      { prompt: 'قناة السويس بتربط البحر الأحمر بالمحيط الأطلسي.', answer: 'خطأ' },
    ],
  },
  sort: {
    title: 'صنّف: خط طول ولا دائرة عرض؟',
    mechanic: 'sort',
    settings: { count: 8, timer: 0, points: 10 },
    items: [
      { prompt: 'جرينتش', answer: 'خط طول' },
      { prompt: 'خط الاستواء', answer: 'دائرة عرض' },
      { prompt: 'مدار السرطان', answer: 'دائرة عرض' },
      { prompt: 'عددها ٣٦٠', answer: 'خط طول' },
      { prompt: 'عددها ١٨٠', answer: 'دائرة عرض' },
      { prompt: 'بتحدد التوقيت', answer: 'خط طول' },
      { prompt: 'بتحدد المناخ', answer: 'دائرة عرض' },
      { prompt: 'بتوصل بين القطبين', answer: 'خط طول' },
    ],
  },
  match: {
    title: 'وصّل المصطلح بمعناه',
    mechanic: 'match',
    settings: { count: 6, timer: 0, points: 10 },
    items: [
      { prompt: 'خطوط الطول', answer: 'خطوط وهمية بين القطبين' },
      { prompt: 'دوائر العرض', answer: 'دوائر موازية لخط الاستواء' },
      { prompt: 'خط جرينتش', answer: 'خط الطول صفر' },
      { prompt: 'مدار السرطان', answer: 'دائرة عرض ٢٣٫٥° شمالًا' },
      { prompt: 'الدلتا', answer: 'أرض مثلثة عند مصب النيل' },
      { prompt: 'سيناء', answer: 'شبه جزيرة بين خليجين' },
    ],
  },
};
