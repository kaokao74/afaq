// ===========================================================
// غرفة الهروب — «افتح الأقفال» (Afaq Escape)
// باني لعبة HTML مستقلة تمامًا: CSS و JS جواها، مفيش أي طلب إنترنت، بلا 3D.
// نفس نمط عائلة الكروت: البيانات في window.__ESCAPE__ + esc للنصوص.
// التكامل: انسخ الملف كما هو إلى lib/games/escape-html.js ثم نادِ buildEscapeHtml(spec, meta).
// ===========================================================

export const ESCAPE_MIN_STAGES = 3;
export const ESCAPE_MAX_STAGES = 6;

export const ESCAPE_DEFAULTS = {
  timeLimitSec: 360,     // ٦ دقائق
  wrongPenaltySec: 15,   // كل إجابة خاطئة تخصم ١٥ ثانية
  hintsTotal: 3,         // ٣ تلميحات، كل تلميح يحذف اختيارًا خاطئًا
  hintPenaltySec: 5,     // وكل تلميح يخصم ٥ ثوانٍ
  theme: 'night',
  resultMode: 'parent',  // 'parent' = postMessage للأب | 'local' = الشاشة فقط
  sound: false,
};

function ar(n) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);
}
function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const toLatin = (v) => String(v).replace(/[\u0660-\u0669]/g, (d) => String('\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669'.indexOf(d)));

// يطبّع المواصفة: ٣–٦ مراحل، كل مرحلة سؤال + اختيارات (واحد صحيح) + رقم للقفل + تلميح
export function normalizeEscape(spec = {}) {
  const raw = Array.isArray(spec.stages) ? spec.stages : Array.isArray(spec.items) ? spec.items : [];
  const stages = raw.slice(0, ESCAPE_MAX_STAGES).map((st, i) => {
    const choices = (Array.isArray(st.choices) ? st.choices : [])
      .map((c) => (typeof c === 'string' ? { text: c, correct: false } : { text: String(c.text ?? c.label ?? ''), correct: Boolean(c.correct ?? c.ok) }))
      .filter((c) => c.text.trim())
      .slice(0, 4);
    if (choices.length < 2) {
      choices.push({ text: String(st.answer ?? '—'), correct: true }, { text: '—', correct: false });
    }
    let okIdx = choices.findIndex((c) => c.correct);
    if (okIdx < 0) { okIdx = 0; choices[0].correct = true; }
    choices.forEach((c, k) => { c.correct = k === okIdx; });
    const digit = toLatin(String(st.digit ?? (okIdx + 1))).replace(/[^0-9]/g, '');
    return {
      question: String(st.question ?? st.prompt ?? '').trim() || `السؤال ${ar(i + 1)}`,
      choices,
      okIdx,
      hint: String(st.hint ?? '').trim(),
      digit: (digit || String(okIdx + 1)).slice(-1),
    };
  });
  if (stages.length < ESCAPE_MIN_STAGES) {
    // لا نكسر الصفحة أبدًا: نكرّر آخر سؤال حتى ٣ مراحل بحد أقصى للتكرار
    const seed = stages[0] || { question: 'سؤال', choices: [{ text: 'صح', correct: true }, { text: 'خطأ', correct: false }], okIdx: 0, hint: '', digit: '1' };
    while (stages.length < ESCAPE_MIN_STAGES) stages.push({ ...seed, choices: seed.choices.map((c) => ({ ...c })) });
  }
  return stages;
}

export function escapeCode(stages = []) {
  return stages.map((s) => s.digit).join('');
}

export function buildEscapeHtml(spec = {}, meta = {}) {
  const s = { ...ESCAPE_DEFAULTS, ...(spec.settings || {}) };
  const stages = normalizeEscape(spec);
  const data = {
    title: String(spec.title || 'غرفة الهروب'),
    timeLimitSec: clamp(Number(s.timeLimitSec) || ESCAPE_DEFAULTS.timeLimitSec, 60, 3600),
    wrongPenaltySec: clamp(Number(s.wrongPenaltySec) || 0, 0, 120),
    hintsTotal: clamp(Number(s.hintsTotal ?? ESCAPE_DEFAULTS.hintsTotal), 0, 9),
    hintPenaltySec: clamp(Number(s.hintPenaltySec) || 0, 0, 60),
    resultMode: s.resultMode === 'local' ? 'local' : 'parent',
    stages,
    teams: (Array.isArray(s.teams) ? s.teams : []).map(String).filter(Boolean).slice(0, 6),
    points: clamp(Number(s.points) || 100, 10, 1000),
    code: escapeCode(stages),
    student: spec.student && (spec.student.id || spec.student.name)
      ? { id: String(spec.student.id || ''), name: String(spec.student.name || '') }
      : null,
    lesson: { subject: String(meta.subject || spec.subject || ''), grade: String(meta.grade || spec.grade || ''), lesson: String(meta.lesson || spec.lesson || '') },
  };
  const json = JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
  const subtitle = [data.lesson.subject, data.lesson.grade, data.lesson.lesson].filter(Boolean).join(' · ');

  return `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(data.title)}</title><style>${STYLE}</style></head>
<body>
<div class="app">
  <header class="hdr">
    <div class="brand">${esc(data.title)}${subtitle ? `<small>${esc(subtitle)}</small>` : ''}</div>
    <div class="chips">
      <span class="chip time" id="cTime" dir="ltr">٦:٠٠</span>
      <span class="chip ghosty" id="cLocks">الأقفال: ٠ من ${ar(stages.length)}</span>
      <span class="chip ghosty" id="cHints">${ar(data.hintsTotal)} تلميحات</span>
    </div>
  </header>

  <div class="bar"><i id="barFill"></i></div>

  <section class="teams" id="teams" hidden></section>

  <main class="room">
    <section class="door" id="door">
      <div class="locks" id="locks"></div>
      <div class="doorplate"><span id="doorTitle">الباب مغلق</span></div>
    </section>

    <section class="panel" id="panel">
      <!-- شاشة البداية -->
      <div class="view" id="vStart">
        <h2>غرفة الهروب</h2>
        <ul class="rules">
          <li>${ar(stages.length)} أقفال على الباب، وكل قفل يفتحه سؤال.</li>
          <li>كل إجابة صحيحة تكشف <b>رقمًا</b> من كود الخروج.</li>
          <li>الإجابة الخاطئة تخصم <b>${ar(data.wrongPenaltySec)} ثانية</b> من الوقت.</li>
          <li>معك <b>${ar(data.hintsTotal)} تلميحات</b>، كل تلميح يحذف اختيارًا خاطئًا.</li>
          <li>افتح الأقفال كلها ثم اكتب الكود على باب الخروج.</li>
        </ul>
        <button class="btn primary big" id="bStart">ابدأ اللعب</button>
      </div>

      <!-- سؤال قفل -->
      <div class="view" id="vStage" hidden>
        <div class="lockhead"><span class="lockno" id="sNo">القفل ١</span><span class="lockstate" id="sState">مغلق</span></div>
        <h3 class="q" id="sQ"></h3>
        <div class="choices" id="sChoices"></div>
        <div class="row">
          <button class="btn ghost" id="bHint">تلميح</button>
          <span class="hintbox" id="sHint" hidden></span>
        </div>
      </div>

      <!-- كود الخروج -->
      <div class="view" id="vCode" hidden>
        <h3>كل الأقفال مفتوحة — اكتب كود الخروج</h3>
        <div class="slots" id="slots"></div>
        <div class="keypad" id="keypad"></div>
        <div class="row">
          <button class="btn ghost" id="bClear">مسح</button>
          <button class="btn primary" id="bOpen">افتح الباب</button>
        </div>
        <p class="warn" id="codeWarn" hidden>الكود غير صحيح — جرّب مرة أخرى.</p>
      </div>

      <!-- النهاية -->
      <div class="view" id="vEnd" hidden>
        <div class="stars" id="eStars">★★★</div>
        <h2 id="eTitle">خرجت!</h2>
        <p class="sub" id="eSub"></p>
        <ul class="report" id="eReport"></ul>
        <div class="row"><button class="btn primary" id="bAgain">العب من جديد</button></div>
      </div>
    </section>
  </main>
  <footer class="hint">اضغط <b>١</b>–<b>٤</b> لاختيار إجابة · <b>H</b> للتلميح · <b>Enter</b> لفتح الباب</footer>
</div>
<script>window.__ESCAPE__ = ${json};${SCRIPT}</script>
</body></html>`;
}

const STYLE = `
:root{--bg:#0d1220;--bg2:#151d33;--ink:#f4f7ff;--dim:#a9b6d4;--gold:#f6c453;--red:#ff6b6b;--green:#37d99a;--blue:#5aa2ff}
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:radial-gradient(1200px 700px at 50% -10%,#22305a 0%,var(--bg) 60%);color:var(--ink);
font-family:"Segoe UI",Tahoma,"Noto Naskh Arabic",system-ui,sans-serif;-webkit-tap-highlight-color:transparent}
.app{max-width:1100px;margin:0 auto;padding:14px 14px 18px;min-height:100vh;display:flex;flex-direction:column;gap:10px}
.hdr{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
.brand{font-weight:800;font-size:20px;line-height:1.25}
.brand small{display:block;font-weight:500;color:var(--dim);font-size:12px;margin-top:2px}
.chips{display:flex;gap:8px;flex-wrap:wrap}
.chip{background:#1c2744;border:1px solid #2c3a63;color:var(--ink);padding:6px 12px;border-radius:999px;font-size:14px;font-variant-numeric:tabular-nums}
.chip.ghosty{background:transparent;color:var(--dim)}
.chip.time{background:#2a2036;border-color:#4a3a5e;color:var(--gold);font-weight:700;min-width:82px;text-align:center}
.bar{height:6px;background:#1a2340;border-radius:99px;overflow:hidden}
.bar i{display:block;height:100%;width:100%;background:linear-gradient(90deg,var(--green),var(--gold));transition:width .25s linear}
.room{display:grid;grid-template-columns:300px 1fr;gap:14px;align-items:stretch;flex:1}
.door{position:relative;background:linear-gradient(180deg,#243055,#161f39 70%);border:2px solid #33406b;border-radius:18px;padding:16px;min-height:320px;
display:flex;flex-direction:column;justify-content:center;gap:12px;box-shadow:inset 0 0 60px #0a0f1e}
.teams{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin:10px 0 4px}
.team{display:flex;align-items:center;gap:8px;background:#141d33;border:2px solid #2a3557;border-radius:12px;padding:8px 14px;transition:.18s}
.team .tdot{width:11px;height:11px;border-radius:50%;background:var(--tc,#f7c948)}
.team .tnm{font-size:15px;font-weight:700}
.team .tsc{font-size:20px;font-weight:800;font-variant-numeric:tabular-nums;color:var(--gold)}
.team.on{border-color:var(--gold);box-shadow:0 0 0 2px rgba(247,201,72,.25)}
.team.win{border-color:var(--ok);box-shadow:0 0 0 3px rgba(53,211,154,.2)}
.locks{display:flex;flex-direction:column;gap:10px;align-items:center}
.lock{width:100%;display:flex;align-items:center;gap:10px;background:#121a2f;border:1px solid #2b3760;border-radius:12px;padding:8px 10px;transition:.25s}
.lock .ic{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:#2a1f2f;border:1px solid #4b3550;font-size:16px}
.lock .nm{font-size:13px;color:var(--dim)}
.lock .dg{margin-inline-start:auto;font-weight:800;font-size:20px;color:#3b4667;font-variant-numeric:tabular-nums}
.lock.open{background:#12301f;border-color:#1f6b45}
.lock.open .ic{background:#1c4b33;border-color:#2a7d51}
.lock.open .dg{color:var(--green)}
.doorplate{text-align:center;color:var(--dim);font-size:13px;margin-top:12px;letter-spacing:.3px}
.panel{background:linear-gradient(180deg,#1a2340,#141b31);border:1px solid #2c3a63;border-radius:18px;padding:20px;min-height:320px;display:flex;flex-direction:column;justify-content:center}
.view{width:100%}
.view h2{margin:0 0 8px;font-size:24px}
.view h3.q{margin:0 0 14px;font-size:22px;line-height:1.5}
.rules{margin:0 0 16px;padding-inline-start:20px;color:var(--dim);line-height:1.9;font-size:15px}
.rules b{color:var(--ink)}
.choices{display:grid;gap:10px}
.choice{text-align:start;background:#1e2846;border:1px solid #31406b;color:var(--ink);padding:14px 16px;border-radius:14px;font-size:17px;cursor:pointer;transition:.15s;line-height:1.5}
.choice:hover{background:#26325a;border-color:#41548b}
.choice.dead{opacity:.35;text-decoration:line-through;pointer-events:none}
.choice.right{background:#12351f;border-color:#2a7d51}
.choice.wrong{background:#3a1720;border-color:#7d2a35}
.choice:disabled{cursor:default}
.lockhead{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font-size:13px;color:var(--dim)}
.lockno{background:#223055;padding:4px 10px;border-radius:99px;color:var(--ink)}
.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:14px}
.btn{border-radius:12px;border:1px solid #33406b;background:#1e2846;color:var(--ink);padding:11px 18px;font-size:16px;cursor:pointer;font-family:inherit}
.btn:hover{background:#26325a}
.btn.primary{background:linear-gradient(180deg,#f6c453,#e0a52f);border-color:#c98f1f;color:#241a05;font-weight:800}
.btn.primary:hover{filter:brightness(1.06)}
.btn.ghost{background:transparent;color:var(--dim)}
.btn.big{padding:14px 26px;font-size:18px}
.btn:disabled{opacity:.45;cursor:not-allowed}
.hintbox{color:var(--gold);font-size:15px}
.slots{display:flex;gap:10px;justify-content:center;margin:16px 0}
.slot{width:56px;height:66px;border-radius:12px;border:2px dashed #3a4a78;display:grid;place-items:center;font-size:30px;font-weight:800;color:var(--gold);background:#101728}
.slot.filled{border-style:solid;border-color:var(--gold)}
.keypad{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;max-width:420px;margin:0 auto}
.key{aspect-ratio:1.4;border-radius:12px;border:1px solid #33406b;background:#1b2440;color:var(--ink);font-size:20px;font-weight:700;cursor:pointer}
.key:hover{background:#26325a}
.warn{color:var(--red);text-align:center;margin:10px 0 0}
.stars{font-size:38px;color:var(--gold);text-align:center;letter-spacing:6px}
.view h2,.view .sub{text-align:center}
.sub{color:var(--dim);margin:4px 0 12px}
.report{list-style:none;padding:0;margin:0 auto 6px;max-width:520px;display:grid;gap:6px}
.report li{display:flex;justify-content:space-between;align-items:center;background:#161f38;border:1px solid #26325a;border-radius:10px;padding:9px 14px;font-size:15px;color:var(--dim);direction:rtl}
.report li b{font-variant-numeric:tabular-nums}
.report li b{color:var(--ink)}
.hint{color:#5f6d90;font-size:12px;text-align:center}
.shake{animation:sh .3s}
@keyframes sh{0%,100%{transform:translateX(0)}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}
.flash{animation:fl .5s}
@keyframes fl{0%{background:#3a1720}100%{background:transparent}}
@media (max-width:820px){
 .room{grid-template-columns:1fr}
 .door{min-height:auto;flex-direction:row;align-items:center;gap:10px;padding:10px}
 .locks{flex-direction:row;flex:1;gap:6px}
 .lock{flex-direction:column;gap:2px;padding:6px 4px;text-align:center}
 .lock .nm{display:none}
 .lock .dg{margin:0;font-size:16px}
 .doorplate{display:none}
 .view h3.q{font-size:19px}
 .choice{font-size:16px;padding:12px 14px}
 .slot{width:44px;height:54px;font-size:24px}
}
`;

const SCRIPT = `
(function(){
var D = window.__ESCAPE__;
var ST = D.stages;
var TEAM_COLORS=['#e0475f','#3f7bd9','#f0a92b','#2fb37a','#8b5cf6','#0ea5b7'];
var S = { idx:0, opened:ST.map(function(){return false;}), wrong:0, hints:0, used:0, started:0, left:D.timeLimitSec, running:false, done:false, perStage:ST.map(function(){return {correct:false,tries:0,hint:false}}), codeInput:'',
          teams:(D.teams||[]).map(function(n,i){return {name:n,color:TEAM_COLORS[i%TEAM_COLORS.length],score:0,correct:0}}), turn:0 };

// شريط الفرق: اسم ولون ونقاط، والفريق اللي عليه الدور متحدد
function paintTeams(){
  var box=$('teams'); if(!box) return;
  if(!S.teams.length){ box.hidden=true; return; }
  box.hidden=false; box.innerHTML='';
  S.teams.forEach(function(t,i){
    var d=document.createElement('div');
    d.className='team'+(i===S.turn?' on':'');
    d.style.setProperty('--tc',t.color);
    d.innerHTML='<span class="tdot"></span><span class="tnm"></span><b class="tsc"></b>';
    d.querySelector('.tnm').textContent=t.name;
    d.querySelector('.tsc').textContent=ar(t.score);
    box.appendChild(d);
  });
}
var $ = function(id){return document.getElementById(id)};
var ar = function(n){return String(n).replace(/[0-9]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'[+d]})};
var mmss = function(sec){sec=Math.max(0,Math.round(sec));return ar(Math.floor(sec/60))+':'+ar(String(sec%60).padStart(2,'0'))};

function paint(){
  paintTeams();
  $('cTime').textContent = mmss(S.left);
  var openCount = S.opened.filter(Boolean).length;
  $('cLocks').textContent = 'الأقفال: '+ar(openCount)+' من '+ar(ST.length);
  $('cHints').textContent = ar(Math.max(0,D.hintsTotal-S.used))+' تلميحات';
  $('barFill').style.width = Math.max(0,Math.min(100,(S.left/D.timeLimitSec)*100))+'%';
  var box = $('locks'); box.innerHTML='';
  ST.forEach(function(st,i){
    var el=document.createElement('div');
    el.className='lock'+(S.opened[i]?' open':'');
    el.innerHTML='<span class="ic">'+(S.opened[i]?'🔓':'🔒')+'</span><span class="nm">القفل '+ar(i+1)+'</span><span class="dg">'+(S.opened[i]?ar(st.digit):'•')+'</span>';
    box.appendChild(el);
  });
  $('doorTitle').textContent = openCount===ST.length ? 'كل الأقفال مفتوحة' : 'الباب مغلق — '+ar(openCount)+' من '+ar(ST.length);
}

function view(id){['vStart','vStage','vCode','vEnd'].forEach(function(v){$(v).hidden = v!==id})}

function tick(){
  if(!S.running) return;
  S.left -= 0.25;
  if(S.left<=0){ S.left=0; paint(); finish(false); return; }
  paint();
}

function start(){
  if(S.started) return;
  S.started=Date.now(); S.running=true; view('vStage'); renderStage(0); paint();
  S.timer=setInterval(tick,250);
}

function renderStage(i){
  S.idx=i; var st=ST[i];
  $('sNo').textContent='القفل '+ar(i+1);
  $('sState').textContent = S.opened[i] ? 'مفتوح' : 'مغلق';
  $('sQ').textContent = st.question;
  $('sHint').hidden=true; $('sHint').textContent='';
  var box=$('sChoices'); box.innerHTML='';
  st.choices.forEach(function(c,k){
    var b=document.createElement('button');
    b.className='choice'; b.type='button'; b.textContent=c.text; b.dataset.k=String(k);
    b.onclick=function(){ choose(k) };
    box.appendChild(b);
  });
  var hb=$('bHint');
  hb.disabled = S.used>=D.hintsTotal || !st.hint;
  hb.textContent = st.hint ? ('تلميح (−'+ar(D.hintPenaltySec)+'ث)') : 'لا تلميح لهذا القفل';
}

function choose(k){
  if(S.done) return;
  var st=ST[S.idx];
  if(S.opened[S.idx]) return;
  var btns=[].slice.call(document.querySelectorAll('#sChoices .choice'));
  S.perStage[S.idx].tries++;
  if(k===st.okIdx){
    btns.forEach(function(b){b.disabled=true});
    if(btns[k]) btns[k].classList.add('right');
    S.opened[S.idx]=true; S.perStage[S.idx].correct=true;
    $('sState').textContent='مفتوح';
    if(S.teams.length){
      S.teams[S.turn].score += (D.points||100);
      S.teams[S.turn].correct++;
      S.turn = (S.turn+1) % S.teams.length;
      paintTeams();
    }
    paint();
    setTimeout(function(){
      var next=S.opened.indexOf(false);
      if(next<0){ showCode(); } else { renderStage(next); }
    },600);
  } else {
    S.wrong++;
    if(btns[k]) btns[k].classList.add('wrong');
    if(btns[k]) btns[k].disabled=true;
    S.left = Math.max(0.2, S.left - D.wrongPenaltySec);
    var panel=$('panel'); panel.classList.remove('shake'); void panel.offsetWidth; panel.classList.add('shake');
    paint();
    if(S.left<=0.2){ finish(false); }
  }
}

function useHint(){
  if(S.done || S.used>=D.hintsTotal) return;
  var st=ST[S.idx]; if(!st.hint) return;
  var btns=[].slice.call(document.querySelectorAll('#sChoices .choice'));
  var dead=null;
  for(var i=0;i<btns.length;i++){
    var k=+btns[i].dataset.k;
    if(k!==st.okIdx && !btns[i].disabled){ dead=btns[i]; break; }
  }
  if(!dead) return;
  dead.classList.add('dead'); dead.disabled=true;
  S.used++; S.perStage[S.idx].hint=true;
  S.left=Math.max(0.2,S.left-D.hintPenaltySec);
  $('sHint').hidden=false; $('sHint').textContent='تلميح: '+st.hint;
  $('bHint').disabled = S.used>=D.hintsTotal;
  paint();
}

function showCode(){
  S.running=false; clearInterval(S.timer);
  view('vCode'); S.codeInput=''; paintSlots();
  var kp=$('keypad'); kp.innerHTML='';
  for(var d=1;d<=9;d++){ (function(dd){ var b=document.createElement('button'); b.className='key'; b.type='button'; b.textContent=ar(dd); b.onclick=function(){ push(String(dd)) }; kp.appendChild(b); })(d); }
  var zero=document.createElement('button'); zero.className='key'; zero.type='button'; zero.textContent=ar(0); zero.onclick=function(){push('0')}; kp.appendChild(zero);
}

function paintSlots(){
  var box=$('slots'); box.innerHTML='';
  for(var i=0;i<ST.length;i++){
    var el=document.createElement('div');
    el.className='slot'+(S.codeInput[i]?' filled':'');
    el.textContent = S.codeInput[i] ? ar(S.codeInput[i]) : '';
    box.appendChild(el);
  }
  $('codeWarn').hidden = true;
}
function push(d){ if(S.codeInput.length<ST.length){ S.codeInput+=d; paintSlots(); } }

function openDoor(){
  if(S.opened.indexOf(false)>=0) return;               // لا يُفتح الباب قبل كل الأقفال
  if(S.codeInput.length<ST.length){ $('codeWarn').hidden=false; return; }
  if(S.codeInput===D.code){ finish(true); }
  else { S.left=Math.max(0.1,S.left-D.wrongPenaltySec); S.codeInput=''; paintSlots(); $('codeWarn').hidden=false; paint(); if(S.left<=0.1) finish(false); }
}

function stars(ratio, wrong, hintsUsed){ if(ratio>=1 && wrong<=1 && hintsUsed<=1) return 3; if(ratio>=1) return 2; if(ratio>=0.6) return 1; return 0; }

function finish(won){
  if(S.done) return; S.done=true; S.running=false; clearInterval(S.timer);
  var opened=S.opened.filter(Boolean).length, total=ST.length;
  var ratio = opened/total;
  var st = won ? stars(ratio,S.wrong,S.used) : Math.max(0,Math.min(2,stars(ratio,S.wrong,S.used)));
  var score = Math.max(0, opened*100 + Math.round(S.left*1.5) - S.wrong*10 - S.used*5);
  var durationMs = S.started ? (Date.now()-S.started) : 0;
  var result = {
    type:'afaq-game-result', game:'escape', gameTitle:D.title,
    student: D.student, score:score, correct:opened, total:total, durationMs:durationMs,
    won:Boolean(won), stars:st, openedLocks:opened, hintsUsed:S.used, wrongTries:S.wrong,
    timeLeftSec:Math.max(0,Math.round(S.left)), perStage:S.perStage.map(function(p,i){return {lock:i+1,opened:S.opened[i],tries:p.tries,hint:p.hint}}),
    perTeam: S.teams.map(function(t){return {name:t.name,score:t.score,correct:t.correct}}),
    teamWinner: S.teams.length ? S.teams.slice().sort(function(a,b){return b.score-a.score})[0].name : null
  };
  window.__AFAQ_RESULT__ = result;
  if(D.resultMode==='parent'){
    try{ if(window.parent && window.parent!==window) window.parent.postMessage(result,'*'); }catch(e){}
  }
  try{ if(window.AfaqGame && typeof window.AfaqGame.onResult==='function') window.AfaqGame.onResult(result); }catch(e){}
  view('vEnd');
  $('eStars').textContent = '★★★'.slice(0,Math.max(0,st)) + '☆☆☆'.slice(0,3-Math.max(0,st));
  var best = S.teams.length ? S.teams.slice().sort(function(a,b){return b.score-a.score})[0] : null;
  $('eTitle').textContent = best ? ('الفريق الفائز: '+best.name) : (won ? 'خرجت من الغرفة!' : 'انتهى الوقت');
  paintTeams();
  $('eSub').textContent = (won?'فتحت كل الأقفال: ':'فتحت ')+ar(opened)+' من '+ar(total)+' · '+ar(score)+' نقطة';
  var rep=$('eReport'); rep.innerHTML='';
  var rows=[['الأقفال المفتوحة', ar(opened)+' من '+ar(total)],['الإجابات الخاطئة', ar(S.wrong)],['التلميحات المستخدمة', ar(S.used)],['الوقت المتبقي', mmss(S.left)]];
  rows.forEach(function(r){ var li=document.createElement('li'); li.innerHTML='<span>'+r[0]+'</span><b>'+r[1]+'</b>'; rep.appendChild(li); });
  paint();
}

document.addEventListener('keydown',function(e){
  if($('vStage').hidden===false){
    var n=parseInt(e.key,10);
    if(n>=1 && n<=4) choose(n-1);
    if(e.key==='h'||e.key==='H') useHint();
  } else if($('vCode').hidden===false){
    if(/^[0-9]$/.test(e.key)) push(e.key);
    if(e.key==='Enter') openDoor();
    if(e.key==='Backspace'){ S.codeInput=S.codeInput.slice(0,-1); paintSlots(); }
  } else if($('vStart').hidden===false){
    if(e.key==='Enter'||e.key===' ') start();
  }
});

$('bStart').onclick=start;
$('bHint').onclick=useHint;
$('bClear').onclick=function(){ S.codeInput=''; paintSlots(); };
$('bOpen').onclick=openDoor;
$('bAgain').onclick=function(){ location.reload(); };

window.AfaqEscape = {
  start:start,
  choose:choose,
  useHint:useHint,
  submitCode:function(c){ S.codeInput=String(c); paintSlots(); openDoor(); },
  state:function(){ return {idx:S.idx, opened:S.opened.slice(), wrong:S.wrong, hints:S.used, left:S.left, done:S.done}; },
  result:function(){ return window.__AFAQ_RESULT__ || null; }
};

paint(); view('vStart');
})();
`;
