// ===========================================================
// سجل قوالب المحاكيات. كل قالب دالة (مواصفة) => صفحة HTML كاملة.
// إضافة قالب جديد = ملف هنا + سطر في TEMPLATES.
// ===========================================================
import { render as cycle } from './cycle.js';
import { render as experiment } from './experiment.js';
import { render as numberline } from './numberline.js';
import { render as geometry } from './geometry.js';
import { render as map } from './map.js';
import { render as order } from './order.js';
import { render as classify } from './classify.js';
import { render as grammar } from './grammar.js';
import { render as chart } from './chart.js';
import { render as sequence } from './sequence.js';
import { render as quiz } from './quiz.js';

export const TEMPLATES = {
  cycle,
  experiment,
  numberline,
  geometry,
  map,
  order,
  classify,
  grammar,
  chart,
  sequence,
  quiz,
};

export const TEMPLATE_NAMES = Object.keys(TEMPLATES);

// أسماء عربية للقوالب (للتقرير ولصفحة التغطية)
export const TEMPLATE_LABELS = {
  cycle: 'دورة',
  experiment: 'تجربة',
  numberline: 'خط أعداد',
  geometry: 'هندسة وقياس',
  map: 'خريطة إحداثيات',
  order: 'ترتيب',
  classify: 'تصنيف',
  grammar: 'قواعد',
  chart: 'تمثيل بياني',
  sequence: 'نمط عددي',
  quiz: 'سؤال مبني على المعنى',
};

export function renderSim(spec) {
  const fn = TEMPLATES[spec && spec.template];
  if (!fn) throw new Error('قالب مش معروف: ' + (spec && spec.template));
  return fn(spec);
}
