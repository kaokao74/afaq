// ===========================================================
// عرض عنصر منشور كصفحة HTML مستقلة (بدون تسجيل)
// نفس الصفحة هي اللينك اللي المعلم يبعته لغيره.
// ===========================================================

const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const list = (arr, cls = '') => (Array.isArray(arr) && arr.length
  ? `<ul class="${cls}">${arr.map((x) => `<li>${esc(typeof x === 'string' ? x : JSON.stringify(x))}</li>`).join('')}</ul>`
  : '');

function steps(stepsArr) {
  if (!Array.isArray(stepsArr) || !stepsArr.length) return '';
  return `<ol class="steps">${stepsArr.map((s) => `
    <li>
      <b>${esc(s.title || 'خطوة')}</b>${s.minutes ? ` <span class="tag">${esc(s.minutes)} دقيقة</span>` : ''}
      ${s.teacher ? `<div><span class="lbl">المعلم:</span> ${esc(s.teacher)}</div>` : ''}
      ${s.students ? `<div><span class="lbl">الطلاب:</span> ${esc(s.students)}</div>` : ''}
    </li>`).join('')}</ol>`;
}

function questions(qs, { withAnswers = true } = {}) {
  if (!Array.isArray(qs) || !qs.length) return '';
  return `<ol class="qs">${qs.map((q) => `
    <li>
      <div class="q">${esc(q.text || q.question || '')}</div>
      ${Array.isArray(q.options) && q.options.length ? `<div class="opts">${q.options.map((o) => `<span>${esc(o)}</span>`).join('')}</div>` : ''}
      ${withAnswers && q.answer ? `<div class="ans">الإجابة: ${esc(q.answer)}</div>` : ''}
    </li>`).join('')}</ol>`;
}

function scenes(sc) {
  if (!Array.isArray(sc) || !sc.length) return '';
  return `<ol class="scenes">${sc.map((s) => `<li>${esc(s.text || '')}${s.ask ? `<div class="ans">سؤال: ${esc(s.ask)} — ${esc(s.answer || '')}</div>` : ''}</li>`).join('')}</ol>`;
}

export function bodyHtml(kind, output, html) {
  const out = output || {};
  if (kind === 'game' && html) return `<div class="game">${html}</div>`;

  switch (kind) {
    case 'lesson':
      return `
        ${out.concept ? `<p class="concept">${esc(out.concept)}</p>` : ''}
        ${out.objectives?.length ? `<h2>الأهداف</h2>${list(out.objectives)}` : ''}
        ${out.steps?.length ? `<h2>خطوات الحصة</h2>${steps(out.steps)}` : ''}
        ${out.assessment?.length ? `<h2>التقويم</h2>${list(out.assessment)}` : ''}
        ${out.homework ? `<h2>الواجب</h2><p>${esc(out.homework)}</p>` : ''}`;
    case 'exam':
      return `${out.instructions ? `<p class="concept">${esc(out.instructions)}</p>` : ''}${questions(out.questions)}`;
    case 'worksheet':
      return `${questions(out.exercises || out.questions)}`;
    case 'game':
      return `${questions(out.questions)}${out.pairs?.length ? list(out.pairs.map((p) => `${p.a || ''} ↔ ${p.b || ''}`)) : ''}`;
    case 'story':
      return `${out.moral ? `<p class="concept">${esc(out.moral)}</p>` : ''}${scenes(out.scenes)}`;
    case 'bank':
      return questions(out.questions || out.items);
    case 'levels':
      return `${(out.levels || []).map((l) => `<h2>${esc(l.title || '')}</h2><p>${esc(l.text || '')}</p>`).join('')}`;
    default:
      return `<pre class="raw">${esc(JSON.stringify(out, null, 2)).slice(0, 20000)}</pre>`;
  }
}

export function renderItemPage({ item, author = 'معلم أُفُق', kindAr = '' }) {
  const title = esc(item.title || 'عمل منشور');
  const meta = [item.subject, item.grade, kindAr].filter(Boolean).map(esc).join(' · ');
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} — أُفُق</title>
<style>
  :root { --pink:#d6336c; --ink:#221c1e; --muted:#6b6266; --line:#f0dde4; --bg:#fff8fa; }
  * { box-sizing:border-box; }
  body { margin:0; background:var(--bg); color:var(--ink); font-family: "Segoe UI", Tahoma, Arial, sans-serif; line-height:1.9; }
  .wrap { max-width: 820px; margin: 0 auto; padding: 28px 20px 60px; }
  header { border-bottom: 2px solid var(--line); padding-bottom: 14px; margin-bottom: 22px; }
  .brand { color: var(--pink); font-weight: 800; font-size: 14px; letter-spacing: .5px; }
  h1 { font-size: 26px; margin: 6px 0 4px; }
  .meta { color: var(--muted); font-size: 13px; }
  h2 { font-size: 17px; margin: 22px 0 8px; color: var(--pink); }
  .concept { background:#fff; border:1px solid var(--line); border-radius:12px; padding:12px 14px; }
  ul, ol { padding-inline-start: 22px; }
  li { margin: 6px 0; }
  .steps li, .qs li { background:#fff; border:1px solid var(--line); border-radius:12px; padding:10px 12px; list-style-position: inside; }
  .tag { background:var(--bg); color:var(--muted); border-radius:8px; padding:1px 8px; font-size:12px; }
  .lbl { color:var(--muted); font-weight:700; font-size:13px; }
  .ans { color:#0b7a4b; font-size:13px; margin-top:4px; }
  .opts span { display:inline-block; background:var(--bg); border:1px solid var(--line); border-radius:8px; padding:2px 10px; margin:2px 4px 2px 0; font-size:13px; }
  footer { margin-top:34px; border-top:1px solid var(--line); padding-top:12px; color:var(--muted); font-size:12px; }
  .game { background:#fff; border:1px solid var(--line); border-radius:12px; padding:12px; }
  .raw { white-space:pre-wrap; font-size:12px; background:#fff; border:1px solid var(--line); border-radius:12px; padding:12px; direction:ltr; text-align:left; }
  @media print { body { background:#fff; } .steps li, .qs li { break-inside: avoid; } }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div class="brand">أُفُق — مكتبة المعلمين</div>
    <h1>${title}</h1>
    <div class="meta">${meta}${item.description ? ` — ${esc(item.description)}` : ''}</div>
    <div class="meta">نشرها: ${esc(author)}</div>
  </header>
  ${bodyHtml(item.kind, item.payload, item.html)}
  <footer>عمل منشور على أُفُق. تقدر تنسخه لأعمالك من جوه المنصة بعد تسجيل الدخول.</footer>
</div>
</body>
</html>`;
}
