// بيانات تجريبية لكل ميكانيكية — عشان الشاشة تبان مليانة قبل أي محتوى حقيقي
export function demoSpec(mechanic = 'tap') {
  const base = { settings: { count: 6, timer: 30, attempts: 1, difficulty: 'medium', theme: 'pink', lang: 'ar' } };

  if (mechanic === 'tap' || mechanic === 'quiz') {
    return { ...base, title: 'لعبة: الكسور المتكافئة', mechanic,
      items: [
        { prompt: 'أي كسور دي متكافئة مع ٢/٤؟', options: ['١/٢', '٣/٤', '٢/٣', '١/٣'], answer: '١/٢' },
        { prompt: 'الكسر ٣/٦ بيساوي؟', options: ['١/٢', '٢/٣', '٣/٤', '١/٤'], answer: '١/٢' },
        { prompt: 'لتبسيط ٤/٨ نقسم على؟', options: ['٢', '٣', '٥', '٧'], answer: '٢' },
        { prompt: 'الكسر ٥/١٠ في أبسط صورة؟', options: ['١/٢', '١/٥', '٢/٥', '٥/١'], answer: '١/٢' },
      ] };
  }
  if (mechanic === 'tf') {
    return { ...base, title: 'لعبة صح ولا خطأ', mechanic,
      items: [
        { prompt: 'الكسر ٣/٦ يساوي ١/٢', answer: 'صح' },
        { prompt: 'المقام هو الرقم اللي فوق في الكسر', answer: 'خطأ' },
        { prompt: '٢/٤ و١/٢ كسور متكافئة', answer: 'صح' },
        { prompt: 'تبسيط الكسر بيغيّر قيمته', answer: 'خطأ' },
      ] };
  }
  if (mechanic === 'match') {
    return { ...base, title: 'وصّل المصطلح بتعريفه', mechanic,
      items: [
        { prompt: 'مصطلحات الكسور', pairs: [
          { left: 'البسط', right: 'الرقم اللي فوق' },
          { left: 'المقام', right: 'الرقم اللي تحت' },
          { left: 'كسر متكافئ', right: 'كسور متساوية في القيمة' },
          { left: 'أبسط صورة', right: 'مفيش رقم يقسم الرقمين' },
        ] },
      ] };
  }
  if (mechanic === 'sort') {
    return { ...base, title: 'رتّب في الصناديق', mechanic,
      items: [
        { prompt: 'الجملة دي صح ولا خطأ؟', answer: 'صح' },
        { prompt: 'الكسر ٢/٣ أكبر من ١', answer: 'خطأ' },
        { prompt: '١/٢ يساوي ٢/٤', answer: 'صح' },
        { prompt: 'المقام بيبقى صفر', answer: 'خطأ' },
      ] };
  }
  if (mechanic === 'order') {
    return { ...base, title: 'رتّب خطوات تبسيط الكسر', mechanic,
      items: [
        { prompt: 'رتّب الخطوات من الأول للآخر', steps: ['نكتب الكسر', 'ندور على رقم يقسم البسط والمقام', 'نقسم الاتنين على نفس الرقم', 'نتأكد إن مفيش رقم تاني يقسمهم'] },
        { prompt: 'رتّب خطوات جمع كسرين', steps: ['نوحّد المقامات', 'نجمع البسط', 'نبسّط الناتج'] },
      ] };
  }
  if (mechanic === 'memory') {
    return { ...base, title: 'اقلب وطابق', mechanic,
      items: [
        { prompt: 'ذاكرة الكسور', pairs: [
          { left: '١/٢', right: 'نص' },
          { left: '١/٤', right: 'ربع' },
          { left: '٣/٤', right: 'تلات أرباع' },
          { left: '١/٣', right: 'تُلت' },
        ] },
      ] };
  }
  if (mechanic === 'build') {
    return { ...base, title: 'كوّن الجملة الصح', mechanic,
      items: [
        { prompt: 'كوّن تعريف الكسر المتكافئ', answer: 'كسور مختلفة الشكل متساوية القيمة' },
        { prompt: 'كوّن قاعدة التبسيط', answer: 'نقسم البسط والمقام على نفس الرقم' },
      ] };
  }
  return { ...base, title: 'لعبة', mechanic, items: [] };
}
