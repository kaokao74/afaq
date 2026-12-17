// ===========================================================
// أدوات المواد: محاكي علوم (PhET)، لوحة رياضيات (GeoGebra)،
// وخريطة (uMap) — بتتضمن في صفحة الدرس، وممعاها إسناد ظاهر.
// كل الروابط هنا اتأكدنا منها بطلب حقيقي (HTTP 200، ومفيش
// X-Frame-Options يمنع التضمين).
// ===========================================================

import { buildEgyptMapHtml } from './egypt-map.js';

export const TOOL_LICENSE = {
  phet: 'PhET Interactive Simulations — University of Colorado Boulder — CC BY-NC 4.0',
  geogebra: 'GeoGebra — للاستخدام الشخصي/التعليمي غير التجاري',
  umap: 'uMap / OpenStreetMap contributors — ODbL',
  'egypt-map': 'بيانات حدود المحافظات من geoBoundaries (تجميع مصر ٢٠١٧)، مصدرها OpenStreetMap وWambacher، برخصة ODbL ١.٠',
};

// محاكيات PhET بالعربي. الكلمات المفتاحية بتختار المحاكي من اسم الدرس
export const PHET_SIMS = [
  { id: 'bending-light', title: 'انكسار الضوء', keywords: ['ضوء', 'انكسار', 'انعكاس', 'مرايا', 'عدسة', 'رؤية'] },
  { id: 'circuit-construction-kit-dc', title: 'الدائرة الكهربية', keywords: ['كهرب', 'دائرة', 'مصباح', 'بطارية', 'تيار', 'مقاومة'] },
  { id: 'states-of-matter', title: 'حالات المادة', keywords: ['مادة', 'صلب', 'سائل', 'غاز', 'تبخر', 'انصهار', 'جزيئات'] },
  { id: 'forces-and-motion-basics', title: 'القوى والحركة', keywords: ['قوة', 'حركة', 'سرعة', 'احتكاك', 'دفع', 'جذب', 'جاذبية'] },
  { id: 'balloons-and-static-electricity', title: 'الكهرباء الساكنة', keywords: ['ساكن', 'شحنة', 'الكترو', 'برق'] },
  { id: 'energy-forms-and-changes', title: 'صور الطاقة', keywords: ['طاقة', 'حرارة', 'تحول'] },
  { id: 'build-a-molecule', title: 'بناء الجزيئات', keywords: ['جزيء', 'ذرة', 'عنصر', 'مركب'] },
  { id: 'under-pressure', title: 'الضغط', keywords: ['ضغط', 'سائل', 'عمق'] },
  { id: 'my-solar-system', title: 'المجموعة الشمسية', keywords: ['شمس', 'كوكب', 'مجموعة', 'قمر', 'فلك'] },
  { id: 'sound-waves', title: 'الصوت', keywords: ['صوت', 'موجة', 'اهتزاز', 'تردد'] },
];

export const PHET_DEFAULT = 'states-of-matter';

export const GEOGEBRA_APPS = [
  { id: 'calculator', title: 'حاسبة' },
  { id: 'graphing', title: 'رسم الدوال' },
  { id: 'geometry', title: 'الهندسة' },
  { id: '3d', title: 'المجسمات' },
];

const PHET_BASE = 'https://phet.colorado.edu/sims/html';
const GEOGEBRA_BASE = 'https://www.geogebra.org';
const UMAP_BASE = 'https://umap.openstreetmap.fr/ar/';

export function phetUrl(simId) {
  const id = String(simId || '').trim();
  if (!/^[a-z0-9-]+$/.test(id)) return null;
  return `${PHET_BASE}/${id}/latest/${id}_ar.html`;
}

export function geogebraUrl(app = 'graphing') {
  const ok = GEOGEBRA_APPS.some((a) => a.id === app) ? app : 'graphing';
  return `${GEOGEBRA_BASE}/${ok}?lang=ar`;
}

const norm = (t) => String(t || '').replace(/[أإآى]/g, 'ا').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();

// اختيار المحاكي من اسم الدرس: أول محاكي فيه كلمة من كلمات الدرس
export function simForLesson(lesson) {
  const text = norm(lesson);
  if (!text) return null;
  const hit = PHET_SIMS.find((s) => s.keywords.some((k) => text.includes(norm(k))));
  return hit || null;
}

// أداة المادة: بترجّع شكل واحد لكل المواد عشان الواجهة تبقى بسيطة
export function toolFor({ subject, lesson } = {}) {
  const subj = String(subject || '').trim();
  const name = String(lesson || '').trim();

  if (subj === 'علوم') {
    const sim = simForLesson(name);
    const id = sim ? sim.id : PHET_DEFAULT;
    return {
      id: 'phet',
      label: sim ? `محاكي: ${sim.title}` : 'محاكي علوم',
      subject: subj,
      embedUrl: phetUrl(id),
      linkUrl: `https://phet.colorado.edu/ar/simulations/filter?subjects=physics,chemistry,biology&type=html`,
      attribution: TOOL_LICENSE.phet,
      note: sim ? 'المحاكي ده أقرب حاجة للدرس.' : 'مفيش محاكي مطابق بالاسم، وده محاكي عام للمادة — اختار غيره من مكتبة PhET.',
      canEmbed: true,
    };
  }

  if (subj === 'رياضيات') {
    return {
      id: 'geogebra',
      label: 'لوحة GeoGebra',
      subject: subj,
      embedUrl: geogebraUrl('graphing'),
      linkUrl: geogebraUrl('graphing'),
      attribution: TOOL_LICENSE.geogebra,
      note: 'ارسم الدالة أو الشكل قدام الفصل، أو استخدم تبويب الحاسبة/الهندسة/المجسمات.',
      canEmbed: true,
    };
  }

  if (subj === 'دراسات اجتماعية') {
    // خريطة المحافظات جوه أفق نفسها: مرسومة من حدود رسمية وبتشتغل أوفلاين
    return {
      id: 'egypt-map',
      label: 'خريطة محافظات مصر',
      subject: subj,
      embedUrl: null,
      html: buildEgyptMapHtml({ title: 'محافظات مصر', sub: 'اضغط على أي محافظة تشوف اسمها وعاصمتها' }),
      linkUrl: UMAP_BASE,
      attribution: TOOL_LICENSE['egypt-map'],
      note: '٢٧ محافظة: اضغط على أي محافظة تشوف اسمها وعاصمتها. الخريطة شغالة أوفلاين. وفي لينك uMap لو حبيت خريطة الشوارع.',
      canEmbed: true,
    };
  }

  return null;
}

// كل الأدوات المتاحة (للعرض في صفحة)
export function allTools() {
  return ['علوم', 'رياضيات', 'دراسات اجتماعية'].map((s) => toolFor({ subject: s }));
}
