// ===========================================================
// تصدير Word حقيقي (.docx) — عربي RTL، بهيدر المدرسة والمعلم
// بيستخدم مكتبة docx (مجانية) — مفيش أي خدمة مدفوعة
// ===========================================================
import {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  AlignmentType, WidthType, BorderStyle, PageBreak, HeadingLevel,
} from 'docx';
import { bidi } from '@/lib/bidi';

const FONT = 'Arial';

const KIND_LABEL = {
  lesson: 'تحضير درس', exam: 'امتحان', game: 'لعبة صفّية',
  worksheet: 'ورقة عمل', simplify: 'تبسيط مفهوم',
};

const DIFF = { easy: 'سهل', medium: 'متوسط', hard: 'صعب' };

const p = (text, opts = {}) => new Paragraph({
  bidirectional: true,
  alignment: opts.center ? AlignmentType.CENTER : AlignmentType.RIGHT,
  spacing: { after: opts.after ?? 120, before: opts.before ?? 0 },
  heading: opts.heading,
  children: [new TextRun({
    text: bidi(String(text ?? '')),
    rightToLeft: true,
    bold: Boolean(opts.bold),
    size: opts.size || 24,        // 24 نصف-نقطة = 12pt
    color: opts.color || '000000',
    font: FONT,
  })],
});

const heading = (text) => new Paragraph({
  bidirectional: true,
  alignment: AlignmentType.RIGHT,
  spacing: { before: 240, after: 120 },
  heading: HeadingLevel.HEADING_2,
  children: [new TextRun({ text: bidi(text), rightToLeft: true, bold: true, size: 28, color: 'B93263', font: FONT })],
});

const bullets = (items = []) => items.map((t, i) => p(`${i + 1}. ${t}`));

function cell(text, { bold = false, width } = {}) {
  return new TableCell({
    width: width ? { size: width, type: WidthType.PERCENTAGE } : undefined,
    margins: { top: 80, bottom: 80, left: 120, right: 120 },
    children: [new Paragraph({
      bidirectional: true,
      alignment: AlignmentType.RIGHT,
      children: [new TextRun({ text: bidi(String(text ?? '')), rightToLeft: true, bold, size: 22, font: FONT })],
    })],
  });
}

function headerTable(gen, meta) {
  const rows = [
    ['المادة', gen.subject || '—', 'الصف', gen.grade || '—'],
    ['المعلم', meta.teacher || '—', 'المدرسة', meta.school || '—'],
    ['النوع', KIND_LABEL[gen.kind] || '—', 'المادة', gen.subject || '—'],
  ];
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' },
      left: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' },
      right: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' },
      insideVertical: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' },
    },
    rows: rows.map((r) => new TableRow({
      children: [cell(r[0], { bold: true, width: 15 }), cell(r[1], { width: 35 }), cell(r[2], { bold: true, width: 15 }), cell(r[3], { width: 35 })],
    })),
  });
}

function lessonBody(o) {
  const out = [];
  if (o.objectives?.length) {
    out.push(heading('أهداف الدرس'), ...bullets(o.objectives));
  }
  if (o.steps?.length) {
    out.push(heading('خطوات الحصة'));
    out.push(new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({ children: [cell('الخطوة', { bold: true, width: 20 }), cell('الدقايق', { bold: true, width: 12 }), cell('التفاصيل', { bold: true, width: 68 })] }),
        ...o.steps.map((s) => new TableRow({
          children: [cell(s.title, { width: 20 }), cell(s.minutes, { width: 12 }), cell(s.detail, { width: 68 })],
        })),
      ],
    }));
  }
  if (o.activity) out.push(heading('النشاط'), p(o.activity.title, { bold: true }), p(o.activity.detail));
  if (o.assessment) out.push(heading(o.assessment.title || 'التقييم'), ...bullets(o.assessment.items));
  if (o.materials?.length) out.push(heading('الأدوات المطلوبة'), p(o.materials.join(' · ')));
  if (o.homework) out.push(heading('الواجب'), p(o.homework));
  if (o.notes) out.push(heading('ملاحظات'), p(o.notes));
  return out;
}

function examBody(o) {
  const out = [heading('الأسئلة')];
  (o.questions || []).forEach((q, i) => {
    out.push(p(`${i + 1}. ${q.text}   (${DIFF[q.difficulty] || ''})`, { bold: true, after: 60 }));
    (q.options || []).forEach((op) => out.push(p(`• ${op}`, { after: 20 })));
    out.push(p('', { after: 60 }));
  });

  // الإجابات في صفحة جديدة
  out.push(new Paragraph({ children: [new PageBreak()] }));
  out.push(heading('الإجابات النموذجية'));
  (o.questions || []).forEach((q, i) => {
    out.push(p(`${i + 1}. ${q.answer}`, { bold: true, after: 40 }));
    if (q.explain) out.push(p(`ليه: ${q.explain}`, { color: '666666', after: 120 }));
  });
  if (o.notes) out.push(p(o.notes, { color: '666666' }));
  return out;
}

function worksheetBody(o) {
  const out = [];
  if (o.instructions) out.push(p(o.instructions, { color: '666666' }));
  (o.exercises || []).forEach((e, i) => {
    out.push(p(`${i + 1}. ${e.text}`, { bold: true, after: 80 }));
    out.push(p('', { after: (e.space || 2) * 120 }));
  });
  out.push(new Paragraph({ children: [new PageBreak()] }));
  out.push(heading('مفتاح الإجابات'));
  (o.answer_key || []).forEach((a, i) => out.push(p(`${i + 1}. ${a}`, { after: 40 })));
  return out;
}

function simplifyBody(o) {
  const out = [];
  if (o.simple) out.push(heading('الشرح ببساطة'), p(o.simple));
  if (o.analogy) out.push(heading('تشبيه'), p(o.analogy));
  if (o.example) out.push(heading('مثال'), p(o.example));
  if (o.check) out.push(heading('سؤال تأكد'), p(o.check.question, { bold: true }), p(`الإجابة: ${o.check.answer}`));
  return out;
}

function docBody(o) {
  const out = [];
  if (o.intro) out.push(p(o.intro));
  for (const sec of o.sections || []) {
    out.push(heading(sec.heading));
    for (const line of sec.lines || []) out.push(p(line, { after: 60 }));
  }
  if ((o.answers || []).length) {
    out.push(heading('الإجابات النموذجية'));
    (o.answers || []).forEach((a, i) => out.push(p(`${i + 1}. ${a}`, { after: 60 })));
  }
  return out;
}

function gameBody(o) {
  const out = [heading('محتوى اللعبة')];
  if (o.type === 'match') {
    (o.pairs || []).forEach((x, i) => out.push(p(`${i + 1}. ${x.left} ← ${x.right}`)));
  } else {
    (o.questions || []).forEach((q, i) => {
      out.push(p(`${i + 1}. ${q.q}`, { bold: true, after: 40 }));
      (q.options || []).forEach((op, j) => out.push(p(`${'أبجد'[j] || j + 1}) ${op}`, { after: 20 })));
      out.push(p('', { after: 60 }));
    });
  }
  return out;
}

export async function buildDocx(gen, meta = {}) {
  const o = gen.output || {};
  let body = [];
  if (gen.kind === 'lesson') body = lessonBody(o);
  else if (gen.kind === 'exam') body = examBody(o);
  else if (gen.kind === 'worksheet') body = worksheetBody(o);
  else if (gen.kind === 'simplify') body = simplifyBody(o);
  else if (gen.kind === 'game') body = gameBody(o);
  else if (gen.kind === 'doc') body = docBody(o);

  const doc = new Document({
    creator: 'أُفُق',
    title: gen.title || 'مستند',
    styles: { default: { document: { run: { font: FONT, size: 24, rightToLeft: true } } } },
    sections: [{
      properties: {
        page: { margin: { top: 1000, bottom: 1000, left: 900, right: 900 } },
      },
      children: [
        p(gen.title || 'مستند', { bold: true, size: 36, center: true, after: 200 }),
        headerTable(gen, meta),
        p('', { after: 200 }),
        ...body,
      ],
    }],
  });

  return Packer.toBuffer(doc);
}
