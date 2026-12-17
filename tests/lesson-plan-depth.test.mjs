import test from 'node:test';
import assert from 'node:assert/strict';
import { lessonPlanDepth, timePlan, objectivesDetailed, objectiveSkill, phaseOf, PHASES } from '../lib/lesson-depth.js';

const plan = {
  objectives: ['يعدد أنواع المناخ في مصر', 'أن يقارن بين مناخ الساحل والداخل', 'يوضح أثر المناخ على الزراعة'],
  sections: [
    { title: 'التهيئة / المراجعة', minutes: 5 },
    { title: 'الشرح والعرض', minutes: 15 },
    { title: 'نشاط الطالب', minutes: 15 },
    { title: 'التقويم الختامي', minutes: 10 },
  ],
  differentiation: { weak: ['ورقة عمل مصورة'], advanced: ['مهمة بحث صغيرة'] },
  homework: 'اكتب فقرة عن أثر المناخ على الزراعة في قريتك.',
};

test('الأهداف بصيغة رسمية ومستوى لكل هدف', () => {
  const list = objectivesDetailed(plan.objectives);
  assert.ok(list.every((o) => o.text.startsWith('أن ')), 'كل هدف بيبدأ بأن');
  assert.equal(list[0].skill, 'تذكر');
  assert.equal(list[1].skill, 'تحليل');
  assert.equal(list[2].skill, 'فهم');
  assert.equal(objectiveSkill('يطبق الطالب قاعدة'), 'تطبيق');
});

test('مراحل الحصة بتتحدد من عناوين الأقسام', () => {
  assert.equal(phaseOf('التهيئة / المراجعة'), 'warmup');
  assert.equal(phaseOf('الشرح والعرض'), 'teach');
  assert.equal(phaseOf('نشاط الطالب'), 'practice');
  assert.equal(phaseOf('التقويم الختامي'), 'assess');
  assert.equal(phaseOf('استرجاع التعلم السابق'), 'warmup');
  assert.equal(PHASES.length, 4);
});

test('توزيع الوقت بيجمع على مدة الحصة', () => {
  const t = timePlan(plan.sections, 45);
  assert.equal(t.total, 45);
  assert.equal(t.drift, 0);
  assert.equal(t.items.find((x) => x.key === 'teach').minutes, 15);
  const off = timePlan([{ title: 'الشرح', minutes: 20 }, { title: 'نشاط', minutes: 10 }], 45);
  assert.equal(off.balanced.reduce((n, s) => n + s.minutes, 0), 45, 'بيتظبط على ٤٥');
  assert.equal(timePlan([], 45).total, 0);
});

test('الخطة الكاملة بتعدي بلا تحذيرات', () => {
  const d = lessonPlanDepth(plan, { duration: 45 });
  assert.equal(d.complete, true);
  assert.deepEqual(d.warnings, []);
});

test('الناقص بيتقال بالاسم', () => {
  const d = lessonPlanDepth({ objectives: ['يفهم الدرس'], sections: [{ title: 'الشرح', minutes: 30 }] }, { duration: 45 });
  assert.equal(d.complete, false);
  assert.ok(d.warnings.some((w) => w.includes('متعثرين')));
  assert.ok(d.warnings.some((w) => w.includes('متفوقين')));
  assert.ok(d.warnings.some((w) => w.includes('واجب')));
  assert.ok(d.warnings.some((w) => w.includes('قابل للقياس')), 'فعل مش قابل للقياس بيتقال');
});

test('فعل مش قابل للقياس بيتقال بالاسم', () => {
  const d = lessonPlanDepth({ objectives: ['يفهم الطالب الدرس'] }, {});
  assert.ok(d.warnings.some((w) => w.includes('قابل للقياس')));
  assert.equal(d.objectives[0].skill, 'غير قابل للقياس');
});

test('مدة مختلفة عن مجموع الأقسام بتتقال', () => {
  const d = lessonPlanDepth({ ...plan, sections: [{ title: 'الشرح', minutes: 30 }] }, { duration: 45 });
  assert.ok(d.warnings.some((w) => w.includes('المدة')));
});
