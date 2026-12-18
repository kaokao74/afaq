import { bidi } from '@/lib/bidi';

// بناية HTML بسيطة لملف Word (Word بيفتح HTML لو الامتداد .doc)
const esc = (s) => bidi(String(s ?? '')).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const KIND_LABEL = {
  lesson: 'تحضير درس', exam: 'أسئلة واختبار', game: 'لعبة',
  worksheet: 'ورقة عمل', simplify: 'تبسيط مفهوم',
};

function lessonBody(o) {
  const list = (arr) => `<ul>${(arr || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
  // المستوى وسم منفصل جانب الهدف، مش جزء من جملته
  const objectivesList = (obj) => {
    const items = (obj?.objectives || []).map((x, i) => {
      const lvl = obj?.objectiveLevels?.[i];
      return `<li>${esc(x)}${lvl ? ` <span style="color:#8A6B77">(${esc(lvl)})</span>` : ''}</li>`;
    });
    return `<ul>${items.join('')}</ul>`;
  };
  return `
    <h2>أهداف الدرس</h2>${objectivesList(o)}
    <h2>خطوات الحصة</h2>
    <table><tr><th>الخطوة</th><th>الدقايق</th><th>التفاصيل</th></tr>
    ${(o.steps || []).map((s) => `<tr><td>${esc(s.title)}</td><td>${esc(s.minutes)}</td><td>${esc(s.detail)}</td></tr>`).join('')}
    </table>
    ${o.activity ? `<h2>النشاط</h2><p><b>${esc(o.activity.title)}</b><br>${esc(o.activity.detail)}</p>` : ''}
    ${o.assessment ? `<h2>${esc(o.assessment.title || 'التقييم')}</h2>${list(o.assessment.items)}` : ''}
    ${o.materials?.length ? `<h2>الأدوات</h2>${list(o.materials)}` : ''}
    ${o.homework ? `<h2>الواجب</h2><p>${esc(o.homework)}</p>` : ''}
    ${o.notes ? `<h2>ملاحظات</h2><p>${esc(o.notes)}</p>` : ''}`;
}

function examBody(o) {
  return `
    <h2>الأسئلة</h2>
    ${(o.questions || []).map((q, i) => `
      <p><b>${i + 1}. ${esc(q.text)}</b><br>
      ${(q.options || []).map((op) => `• ${esc(op)}`).join('<br>')}
      <br><span style="color:#067647">الإجابة: ${esc(q.answer)}</span>
      ${q.explain ? `<br><span style="color:#8A6B77">ليه: ${esc(q.explain)}</span>` : ''}</p>`).join('')}
    ${o.notes ? `<p style="color:#8A6B77">${esc(o.notes)}</p>` : ''}`;
}

function gameBody(o) {
  if (o.type === 'match') {
    return `<h2>الأزواج</h2><ul>${(o.pairs || []).map((p) => `<li><b>${esc(p.left)}</b> ← ${esc(p.right)}</li>`).join('')}</ul>`;
  }
  return `<h2>الأسئلة</h2><ol>${(o.questions || []).map((q) => `<li>${esc(q.q)}<br>${(q.options || []).map(esc).join(' — ')}</li>`).join('')}</ol>`;
}

function worksheetBody(o) {
  return `
    ${o.instructions ? `<p>${esc(o.instructions)}</p>` : ''}
    <h2>التمارين</h2>
    ${(o.exercises || []).map((ex, i) => `<p>${esc(ex.text)}</p><p style="color:#999">${'_ '.repeat(40)}</p>`).join('')}
    ${o.answer_key?.length ? `<h2>الإجابات</h2><ol>${o.answer_key.map((a) => `<li>${esc(a)}</li>`).join('')}</ol>` : ''}`;
}

function simplifyBody(o) {
  return `
    <h2>ببساطة</h2><p>${esc(o.simple)}</p>
    <h2>تشبيه</h2><p>${esc(o.analogy)}</p>
    <h2>مثال</h2><p>${esc(o.example)}</p>
    ${o.check ? `<h2>تأكد سريع</h2><p><b>${esc(o.check.question)}</b><br>الإجابة: ${esc(o.check.answer)}</p>` : ''}`;
}

export function generationToHtml(gen) {
  const o = gen.output || {};
  const bodies = { lesson: lessonBody, exam: examBody, game: gameBody, worksheet: worksheetBody, simplify: simplifyBody };
  const body = (bodies[gen.kind] || (() => '<p></p>'))(o);
  return `<!doctype html>
<html dir="rtl" lang="ar"><head><meta charset="utf-8">
<meta http-equiv="Content-Type" content="text/html; charset=utf-8">
<title>${esc(gen.title)}</title>
<style>
  body { font-family: 'Arial', 'Tahoma', sans-serif; direction: rtl; font-size: 12pt; line-height: 1.9; color: #222; }
  h1 { font-size: 17pt; color: #B93263; }
  h2 { font-size: 13pt; color: #B93263; margin-top: 18pt; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #ccc; padding: 6pt; text-align: right; }
  th { background: #FCE3EC; }
</style></head><body>
<h1>${esc(gen.title)}</h1>
<p style="color:#8A6B77">${esc(KIND_LABEL[gen.kind] || '')} — ${esc(gen.subject || '')} — ${esc(gen.grade || '')}</p>
${body}
<p style="color:#8A6B77;margin-top:24pt;font-size:9pt">اتولد بواسطة أُفُق</p>
</body></html>`;
}
