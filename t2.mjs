import { Document, Packer, Paragraph, TextRun, AlignmentType } from 'docx';
const mk = (opts) => new Paragraph({ ...opts, children: [new TextRun({ text: 'سطر', rightToLeft: true })] });
const doc = new Document({ sections: [{ children: [
  mk({ bidirectional: true, alignment: AlignmentType.RIGHT }),
  mk({ alignment: AlignmentType.RIGHT }),
  mk({ bidirectional: true, alignment: 'right' }),
]}]});
const buf = await Packer.toBuffer(doc);
const fs = await import('fs');
fs.writeFileSync('/tmp/t2.docx', buf);
console.log('written');
