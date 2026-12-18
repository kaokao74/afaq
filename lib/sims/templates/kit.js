// ===========================================================
// صندوق أدوات مصنع المحاكيات.
// كل قالب بيرجّع صفحة HTML كاملة: أوفلاين، مفيش أي طلب شبكة،
// وموبايل أولاً (عمود واحد تحت ٩٦٠px، أزرار ٤٤px على الأقل).
// القالب بياخد «مواصفة» JSON فيها محتوى الدرس نفسه: مصطلحاته،
// أرقامه، وصفحته — مش قالب فاضي.
// ===========================================================

export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// الأرقام العربية الهندية للعرض
export function ar(value) {
  return String(value ?? '').replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
}

// JSON آمن جوه <script>
export function jsonForScript(value) {
  return JSON.stringify(value ?? null)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

const CSS = `
  /* بالِت أُفُق: بينك #D6336C. ألوان البيانات (الخريطة، الأعمدة،
     خط الأعداد) بتتحدد في القوالب نفسها ومش بتتغيّر من هنا. */
  :root{
    --brand:#D6336C; --brand-d:#A61E4D; --brand-2:#E8598B;
    --brand-soft:#FCE4EE; --brand-line:#F2C9DB;
    --ink:#241a20; --ink2:#5a4a55; --muted:#8e7f89;
    --green:#1f9d6b; --red:#c8395f; --amber:#b7791f;
    --line:#F2D3E0; --card:#ffffff; --bg:#FFF6FA;
    --radius:18px;
    --shadow:0 10px 28px rgba(214,51,108,.10), 0 2px 6px rgba(214,51,108,.06);
  }
  *{box-sizing:border-box}
  html,body{margin:0;padding:0}
  body{
    font-family:system-ui,-apple-system,"Segoe UI",Tahoma,"Noto Sans Arabic","Noto Kufi Arabic",Arial,sans-serif;
    color:var(--ink);
    background:
      radial-gradient(900px 420px at 92% -14%, #FCE4EE 0%, rgba(252,228,238,0) 62%),
      radial-gradient(760px 400px at 0% -8%, #FDEFF5 0%, rgba(253,239,245,0) 58%),
      var(--bg);
    min-height:100vh; line-height:1.6; -webkit-text-size-adjust:100%;
  }
  .wrap{max-width:1320px;margin:0 auto;padding:14px 14px 26px}
  @media (min-width:1100px){ .wrap{padding:22px 20px 34px} }
  header.top{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:7px 10px;align-items:center;margin-bottom:12px}
  .logo{width:44px;height:44px;border-radius:14px;grid-column:1;grid-row:1;display:grid;place-items:center;
    background:linear-gradient(145deg,var(--brand) 0%, #E8598B 48%, #F06595 100%);
    box-shadow:0 8px 18px rgba(214,51,108,.24)}
  .titles .subtitle{margin:3px 0 0;font-size:clamp(12.5px,1.15vw,14px);font-weight:700;color:var(--brand-d);direction:ltr;text-align:start}
  .titles{grid-column:2;grid-row:1;min-width:0}
  header.top .badge{grid-column:1 / -1;grid-row:3;justify-self:start;font-size:11.5px;padding:5px 11px}
  header.top .sub{grid-column:1 / -1;grid-row:2;margin:0;padding-inline-start:2px}
  @media (min-width:760px){
    header.top{grid-template-columns:auto minmax(0,1fr) auto;grid-template-rows:auto auto}
    header.top .logo{grid-row:1 / span 2}
    header.top .sub{grid-column:2;grid-row:2;padding-inline-start:0}
    header.top .badge{grid-column:3;grid-row:1 / span 2;align-self:center}
  }
  h1{margin:0;font-size:clamp(18px,2.1vw,29px);font-weight:800;letter-spacing:-.2px;line-height:1.3}
  .sub{margin:2px 0 0;color:var(--ink2);font-size:clamp(12px,1.15vw,15px);line-height:1.6}
  .badge{background:#fff;border:1px solid var(--line);color:var(--brand-d);border-radius:999px;
    padding:6px 13px;font-size:12.5px;font-weight:700;white-space:nowrap;
    box-shadow:0 2px 8px rgba(214,51,108,.06)}
  .grid{display:grid;grid-template-columns:minmax(0,1fr) 358px;gap:16px;align-items:start}
  @media (max-width:960px){ .grid{grid-template-columns:minmax(0,1fr)} }
  .card{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);box-shadow:var(--shadow)}
  .scene-card{padding:9px;overflow:hidden}
  .stage{width:100%;overflow:hidden;border-radius:12px;background:linear-gradient(180deg,#FFF9FC,#FFF6FA)}
  .stage svg{display:block;width:100%;height:auto}
  .now{margin-top:9px;padding:12px 13px;border-radius:14px;
    background:linear-gradient(180deg,#FFF5F9 0%,#FFF9FB 100%);border:1px solid var(--line)}
  .now-head{display:flex;align-items:baseline;gap:9px;flex-wrap:wrap}
  .now-title{margin:0;font-size:clamp(16px,1.7vw,22px);font-weight:800;color:var(--brand-d);line-height:1.35}
  .now-step{font-size:12px;color:var(--muted);font-weight:700}
  .now-desc{margin:5px 0 0;font-size:clamp(13.5px,1.25vw,16px);color:var(--ink2)}
  .prog{height:7px;border-radius:99px;background:#FBE3EC;margin-top:10px;overflow:hidden;display:flex}
  .prog i{display:block;height:100%;width:100%;border-radius:99px;transform:scaleX(0);transform-origin:right center;
    background:linear-gradient(270deg,var(--brand-2),var(--brand));transition:transform .18s linear}
  .actions{display:flex;gap:9px;margin-top:11px;flex-wrap:wrap}
  .actions .btn{flex:1 1 45%}
  @media (min-width:700px){ .actions .btn{flex:0 0 auto} }
  button{font-family:inherit}
  .btn{border:0;border-radius:14px;padding:13px 20px;font-size:clamp(14.5px,1.25vw,17px);font-weight:800;
    cursor:pointer;min-height:46px;display:inline-flex;align-items:center;justify-content:center;gap:8px;
    transition:transform .12s ease, box-shadow .2s ease, background .2s ease;line-height:1.35}
  .btn:active{transform:translateY(1px)}
  .btn:focus-visible{outline:3px solid #F4A9C4;outline-offset:2px}
  .btn[disabled]{opacity:.55;cursor:default}
  .btn-primary{color:#fff;background:linear-gradient(135deg,var(--brand) 0%, #E0517F 55%, #F06595 100%);
    box-shadow:0 10px 22px rgba(214,51,108,.24)}
  .btn-ghost{background:#fff;color:var(--brand-d);border:1.5px solid var(--brand-line)}
  .btn-ghost:hover{background:#FFF2F7}
  .btn-soft{background:#FFF0F6;color:#A61E4D;border:1.5px solid var(--brand-line)}
  .side{display:flex;flex-direction:column;gap:12px}
  .pad{padding:13px 14px}
  .side h2{margin:0 0 6px;font-size:14.5px;font-weight:800;color:var(--brand-d);display:flex;align-items:center;gap:7px}
  .side h2 .dot{width:9px;height:9px;border-radius:50%;background:linear-gradient(135deg,var(--brand),var(--brand-2));flex:0 0 auto}
  .hint{margin:0;color:var(--muted);font-size:12.5px;line-height:1.6}
  .ctrl{margin-top:9px}
  .ctrl-top{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:2px}
  .ctrl-label{font-size:13px;font-weight:800;color:var(--ink)}
  .ctrl-val{font-size:12px;font-weight:800;color:#fff;padding:2px 10px;border-radius:999px;
    background:linear-gradient(135deg,var(--brand),var(--brand-2));white-space:nowrap;min-width:30px;text-align:center}
  input[type=range]{-webkit-appearance:none;appearance:none;width:100%;height:30px;background:transparent;cursor:pointer;margin:0}
  input[type=range]::-webkit-slider-runnable-track{height:8px;border-radius:99px;background:#FBE3EC}
  input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:24px;height:24px;border-radius:50%;
    background:#fff;border:4px solid var(--brand);margin-top:-8px;box-shadow:0 2px 6px rgba(214,51,108,.25)}
  input[type=range]::-moz-range-track{height:8px;border-radius:99px;background:#FBE3EC}
  input[type=range]::-moz-range-thumb{width:20px;height:20px;border-radius:50%;background:#fff;border:4px solid var(--brand)}
  .meters{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .meter{background:#FFF8FB;border:1px solid var(--line);border-radius:13px;padding:9px 10px;min-width:0}
  .meter .k{font-size:11.5px;color:var(--muted);font-weight:700;line-height:1.35}
  .meter .v{font-size:clamp(17px,1.8vw,22px);font-weight:800;color:var(--brand-d);line-height:1.25;font-variant-numeric:tabular-nums;word-break:break-word}
  .meter .msub{font-size:11.5px;font-weight:700;color:var(--muted);margin-top:2px}
  .meter.wide{grid-column:1 / -1}
  .chips{display:flex;gap:7px;flex-wrap:wrap}
  .chip{background:#fff;border:1px solid var(--line);color:var(--ink2);border-radius:999px;
    padding:9px 14px;font-size:13px;font-weight:700;cursor:pointer;min-height:40px;display:inline-flex;align-items:center}
  .chip.on{background:var(--brand-soft);border-color:var(--brand-line);color:var(--brand-d)}
  .chip.need-on{background:#e9f9f1;border-color:#9fdcc0;color:#127a51}
  .chip.need-off{background:#f4f4f7;border-color:#dcdce4;color:#8a81a2}
  .q{margin-top:11px}
  .qtext{margin:0 0 9px;font-size:clamp(14.5px,1.35vw,17px);font-weight:800;color:var(--ink);line-height:1.6}
  .qopts{display:flex;flex-direction:column;gap:8px}
  .qopts .btn{justify-content:flex-start;text-align:start;font-weight:700;padding:12px 15px}
  .qopts .btn.ok{background:#e9f9f1;border-color:#8fd3b3;color:#127a51}
  .qopts .btn.bad{background:#fdeef2;border-color:#f2b8c8;color:#a3243f}
  .qwhy{margin:9px 0 0;padding:10px 12px;border-radius:12px;background:#FFF4F8;border:1px solid var(--brand-line);
    font-size:13.5px;color:var(--ink2);line-height:1.7}
  .qdone{margin-top:11px;padding:12px 14px;border-radius:13px;background:#E7F6EE;border:1px solid #9fdcc0;
    color:#127a51;font-weight:800;font-size:14px}
  .whatif{border:1.5px solid var(--brand-line);background:linear-gradient(180deg,#FFF6FA,#fff)}
  .whatif .q{margin:8px 0 0;font-size:clamp(14.5px,1.35vw,16.5px);font-weight:800;color:var(--brand-d);line-height:1.6}
  .whatif .a{margin:9px 0 0;padding:10px 12px;border-radius:12px;background:#FFF4F8;border:1px solid var(--brand-line);
    font-size:13.5px;color:var(--ink2);line-height:1.75;display:none}
  .whatif .a.show{display:block}
  .whatif .row{display:flex;gap:8px;flex-wrap:wrap;margin-top:9px}
  .whatif .btn{padding:10px 15px;font-size:13.5px;border-radius:11px;min-height:42px}
  .teach ul{margin:6px 0 0;padding-inline-start:18px}
  .teach li{font-size:13px;color:var(--ink2);line-height:1.7;margin-bottom:5px}
  .src{margin:0;font-size:12px;color:var(--muted);line-height:1.7}
  footer.note{margin-top:14px;text-align:center;color:var(--muted);font-size:12px;line-height:1.8}
  /* جدول القيمة المكانية */
  .pv{display:grid;gap:5px;padding:9px 9px 11px;margin-top:8px;direction:rtl}
  .pv .row{display:grid;gap:5px;align-items:stretch}
  .pv .hd{font-size:11.5px;font-weight:800;color:var(--muted);text-align:center;padding:3px 2px;line-height:1.35}
  .pv .cell{background:#FFF8FB;border:1px solid var(--line);border-radius:9px;text-align:center;
    font-size:clamp(15px,1.6vw,20px);font-weight:800;color:var(--brand-d);padding:6px 2px;font-variant-numeric:tabular-nums}
  .pv .cell.diff{background:#FCE4EE;border-color:var(--brand-line);color:var(--brand-d)}
  .pv .lbl{font-size:12px;font-weight:800;color:var(--ink2);padding:6px 6px;white-space:nowrap}
  /* توكنز الجملة والمطابقة */
  .tokens{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;padding:4px 0}
  .token{background:#fff;border:1.5px solid var(--brand-line);color:var(--ink);border-radius:12px;padding:11px 14px;
    font-size:clamp(15px,1.5vw,19px);font-weight:800;cursor:pointer;min-height:46px;display:inline-flex;align-items:center;line-height:1.5}
  .token:hover{background:#FFF2F7}
  .token.ok{background:#e9f9f1;border-color:#8fd3b3;color:#127a51}
  .token.bad{background:#fdeef2;border-color:#f2b8c8;color:#a3243f}
  .token.given{background:var(--brand-soft);border-color:var(--brand-line);color:var(--brand-d);cursor:default}
  /* شريط الترتيب */
  .strip{min-height:56px;display:flex;gap:7px;flex-wrap:wrap;padding:8px;border:1.5px dashed var(--brand-line);border-radius:13px;background:#FFF8FB}
  .strip .token{background:var(--brand-soft);border-color:var(--brand-line);color:var(--brand-d);cursor:default;font-size:14px;padding:8px 11px;min-height:40px}
  .pool{display:flex;gap:8px;flex-wrap:wrap;margin-top:9px}
  /* خط زمني */
  .tl{margin-top:10px;padding-inline-start:16px;border-inline-start:3px solid var(--brand-line)}
  .tl .ev{position:relative;margin-bottom:9px;background:#fff;border:1.5px solid var(--brand-line);border-radius:12px;padding:10px 12px;cursor:pointer}
  .tl .ev:before{content:'';position:absolute;inset-inline-start:-23px;top:18px;width:11px;height:11px;border-radius:50%;background:#fff;border:3px solid var(--brand)}
  .tl .ev .y{font-size:12px;font-weight:800;color:var(--brand-2);display:block}
  .tl .ev.done{background:var(--brand-soft);border-color:var(--brand-line);cursor:default}
  .tl .ev.done:before{background:var(--brand)}
  /* كلمة كبيرة للتصنيف */
  .bigword{background:linear-gradient(180deg,#FFF5F9,#FFF9FB);border:1.5px solid var(--line);border-radius:16px;
    padding:22px 14px;text-align:center;font-size:clamp(20px,2.6vw,30px);font-weight:800;color:var(--brand-d);line-height:1.6}
  .ltr{direction:ltr;text-align:left}
  .num{direction:ltr;unicode-bidi:bidi-override;display:inline-block}
  .shake{animation:shake .32s ease}
  @keyframes shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}
  .pop{animation:pop .3s ease}
  @keyframes pop{from{opacity:.55;transform:translateY(4px)}to{opacity:1;transform:none}}
  @media (prefers-reduced-motion:reduce){ *{animation-duration:.001s !important;transition-duration:.001s !important} }
`;

const HELPERS = `
function $(id){ return document.getElementById(id); }
function ar(n){ return String(n).replace(/[0-9]/g, function(d){ return '٠١٢٣٤٥٦٧٨٩'[Number(d)]; }); }
function setNow(title, step, desc){
  if (title != null) $('nowTitle').textContent = title;
  if (step != null) $('nowStep').textContent = step;
  if (desc != null) $('nowDesc').textContent = desc;
}
function setProg(pct){
  var p = Math.max(0, Math.min(100, pct)) / 100;
  var bar = $('progBar');
  bar.style.transform = 'scaleX(' + p + ')';
  bar.style.opacity = p > 0 ? '1' : '0';
}
function setMeter(key, value, sub){
  var v = $('m-' + key); if (!v) return;
  v.textContent = value;
  var s = $('ms-' + key); if (s && sub != null) s.textContent = sub;
}
function shake(node){ if(!node) return; node.classList.remove('shake'); void node.offsetWidth; node.classList.add('shake'); }
function shuffle(list, seed){
  var a = list.slice(), s = seed || 7;
  for (var i = a.length - 1; i > 0; i--){
    s = (s * 1103515245 + 12345) % 2147483648;
    var j = s % (i + 1), t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}
// أسئلة سريعة مشتركة بين كل القوالب
function Quiz(host, questions){
  var i = 0, right = 0, wrong = 0;
  function stats(){ return { right: right, wrong: wrong, total: questions.length }; }
  function draw(){
    if (!questions.length){ host.innerHTML = ''; return; }
    if (i >= questions.length){
      host.innerHTML = '<div class="qdone">خلصت الأسئلة: ' + ar(right) + ' صح من ' + ar(questions.length) + '. ارجع للفوق وجرّب تاني براحتك.</div>';
      return;
    }
    var q = questions[i];
    var h = '<div class="q"><p class="qtext">' + q.q + '</p><div class="qopts">';
    q.options.forEach(function(o, idx){ h += '<button class="btn btn-ghost" data-i="' + idx + '" type="button">' + o + '</button>'; });
    h += '</div><p class="qwhy" hidden></p></div>';
    host.innerHTML = h;
    Array.prototype.forEach.call(host.querySelectorAll('.qopts .btn'), function(btn){
      btn.addEventListener('click', function(){
        var idx = Number(btn.getAttribute('data-i'));
        var ok = idx === q.a;
        Array.prototype.forEach.call(host.querySelectorAll('.qopts .btn'), function(b){
          b.disabled = true;
          var bi = Number(b.getAttribute('data-i'));
          if (bi === q.a) b.classList.add('ok');
          if (bi === idx && !ok) b.classList.add('bad');
        });
        if (ok) right++; else wrong++;
        var why = host.querySelector('.qwhy');
        why.hidden = false;
        why.textContent = (ok ? 'صح. ' : 'مش ده. ') + (q.why || '');
        setTimeout(function(){ i++; draw(); }, ok ? 1300 : 2400);
      });
    });
  }
  draw();
  return { stats: stats };
}
`;

// الهيكل الموحّد لكل محاكاة
export function shell(opts) {
  const {
    title = '',
    subtitle = '',
    subject = '',
    grades = '',
    lesson = '',
    page = '',
    about = '',
    scene = '',
    actions = '',
    controlsTitle = 'المتغيّرات',
    controls = '',
    meters = [],
    whatif = [],
    teach = [],
    footer = '',
    source = '',
    data = {},
    runtime = '',
    quiz = [],
  } = opts;

  const meterHtml = meters
    .map(
      (m) => `<div class="meter${m.wide ? ' wide' : ''}">
        <div class="k">${esc(m.label)}</div>
        <div class="v" id="m-${esc(m.key)}">${esc(m.value ?? '—')}</div>
        <div class="msub" id="ms-${esc(m.key)}">${esc(m.sub ?? '')}</div>
      </div>`
    )
    .join('');

  const teachHtml = teach.length
    ? `<div class="card pad teach"><h2><span class="dot"></span> إزاي تستخدمها في الحصة</h2><ul>${teach
        .map((t) => `<li>${esc(t)}</li>`)
        .join('')}</ul></div>`
    : '';

  const sub = [subject, grades ? `الصف ${grades}` : '', lesson ? `درس «${lesson}»` : '', page ? `صفحة ${ar(page)}` : '']
    .filter(Boolean)
    .join(' · ');

  const payload = {
    ...data,
    title,
    whatif: whatif && whatif.length ? whatif : (data.whatif || []),
    quiz: quiz && quiz.length ? quiz : (data.quiz || []),
  };

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${esc(title)} — محاكاة تفاعلية</title>
<style>${CSS}</style>
</head>
<body>
<div class="wrap">
  <header class="top">
    <div class="logo" aria-hidden="true">
      <svg width="26" height="26" viewBox="0 0 32 32" fill="none">
        <path d="M5 23c4-1 5-3 6-6s3-8 6-8 4 3 4 6 1 6 6 8" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>
        <circle cx="16" cy="26" r="2" fill="#fff"/>
      </svg>
    </div>
    <div class="titles">
      <h1>${esc(title)}</h1>
      ${subtitle ? `<p class="subtitle" dir="auto">${esc(subtitle)}</p>` : ''}
    </div>
    <span class="badge">تعمل بدون إنترنت</span>
    <p class="sub">${esc(sub)}</p>
  </header>

  <div class="grid">
    <section>
      <div class="card scene-card">
        <div class="stage" id="stage">${scene}</div>
        <div class="now">
          <div class="now-head">
            <h2 class="now-title" id="nowTitle">${esc(about || title)}</h2>
            <span class="now-step" id="nowStep"></span>
          </div>
          <p class="now-desc" id="nowDesc"></p>
          <div class="prog"><i id="progBar"></i></div>
        </div>
      </div>

      <div class="actions" id="actions">${actions}</div>
      <div id="quizSlot"></div>
    </section>

    <aside class="side">
      <div class="card pad" id="controlsCard">
        <h2><span class="dot"></span> ${esc(controlsTitle)}</h2>
        ${controls}
      </div>

      <div class="card pad">
        <h2><span class="dot"></span> القياس</h2>
        <div class="meters" id="meters">${meterHtml}</div>
      </div>

      <div class="card pad whatif" id="whatif">
        <h2><span class="dot"></span> سؤال «ماذا لو؟»</h2>
        <p class="q" id="wq"></p>
        <div class="row">
          <button class="btn btn-ghost" id="wReveal" type="button">اكشف الإجابة</button>
          <button class="btn btn-soft" id="wNext" type="button" style="display:none">سؤال آخر ›</button>
        </div>
        <p class="a" id="wa"></p>
      </div>

      ${teachHtml}

      ${source ? `<div class="card pad"><h2><span class="dot"></span> المصدر</h2><p class="src">${esc(source)}</p></div>` : ''}
    </aside>
  </div>

  <footer class="note">${esc(footer)}</footer>
</div>

<script>
(function(){
"use strict";
var SIM = ${jsonForScript(payload)};
${HELPERS}
${runtime}
})();
</script>
</body>
</html>
`;
}

// لوحة «ماذا لو»: مشتركة بين كل القوالب
export const WHATIF_RUNTIME = `
(function(){
  var list = SIM.whatif || [], i = 0;
  if (!list.length) return;
  var q = $('wq'), a = $('wa'), reveal = $('wReveal'), next = $('wNext');
  function draw(){
    q.textContent = list[i].q;
    a.textContent = list[i].a;
    a.classList.remove('show');
    reveal.style.display = '';
    next.style.display = 'none';
    next.textContent = i < list.length - 1 ? 'سؤال آخر ›' : 'من الأول ›';
  }
  reveal.addEventListener('click', function(){
    a.classList.add('show');
    reveal.style.display = 'none';
    next.style.display = '';
  });
  next.addEventListener('click', function(){
    i = (i + 1) % list.length;
    draw();
  });
  draw();
})();
`;
