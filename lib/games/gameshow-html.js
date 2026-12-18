// ===========================================================
// برنامج المسابقات — «لوحة الفئات» (Afaq Game Show)
// باني لعبة HTML مستقلة: CSS و JS جواها، بلا إنترنت، بلا 3D، عربي RTL.
// البيانات في window.__SHOW__ — نفس نمط عائلة الكروت وغرفة الهروب.
// التكامل: انسخ الملف إلى lib/games/gameshow-html.js ثم نادِ buildShowHtml(spec, meta).
// ===========================================================

export const SHOW_TEAM_COLORS = ['#e0475f', '#3f7bd9', '#f0a92b', '#2fb37a', '#8b5cf6', '#0ea5b7'];
export const SHOW_MIN_CATS = 3;
export const SHOW_MAX_CATS = 6;
export const SHOW_MAX_ROWS = 5;
export const SHOW_VALUES = [100, 200, 300, 400, 500];

export const SHOW_DEFAULTS = {
  teams: ['الفريق الأول', 'الفريق الثاني'],
  timerSec: 0,        // ٠ = بلا مؤقّت لكل سؤال
  wrongPolicy: 'zero', // zero = بلا نقاط | minus = خصم القيمة | steal = الفريق التالي يأخذها
  doubleTiles: 1,      // عدد الخلايا المضاعفة (×٢)؛ ٠ = بدون
  resultMode: 'parent',
};

function ar(n) { return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]); }
function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

// يطبّع المواصفة: ٣–٦ فئات، كل فئة ١–٥ أسئلة بقيم متصاعدة
export function normalizeShow(spec = {}) {
  const rawCats = Array.isArray(spec.categories) ? spec.categories : [];
  const cats = rawCats.slice(0, SHOW_MAX_CATS).map((c, i) => {
    const qs = (Array.isArray(c.questions) ? c.questions : []).slice(0, SHOW_MAX_ROWS).map((q, k) => ({
      q: String(q.q ?? q.question ?? '').trim() || `سؤال ${ar(k + 1)}`,
      a: String(q.a ?? q.answer ?? '').trim(),
      value: Number(q.value) || SHOW_VALUES[k] || 100 * (k + 1),
    }));
    return { name: String(c.name || `الفئة ${ar(i + 1)}`).trim(), questions: qs };
  });
  while (cats.length < SHOW_MIN_CATS) {
    const seed = cats[0] || { name: 'فئة', questions: [{ q: 'سؤال', a: '', value: 100 }] };
    cats.push({ name: `${seed.name} ${ar(cats.length + 1)}`, questions: seed.questions.map((q) => ({ ...q })) });
  }
  return cats;
}

export function buildShowHtml(spec = {}, meta = {}) {
  const s = { ...SHOW_DEFAULTS, ...(spec.settings || {}) };
  const cats = normalizeShow(spec);
  const teams = (Array.isArray(s.teams) && s.teams.length ? s.teams : SHOW_DEFAULTS.teams).slice(0, 6).map(String);
  const rows = Math.max(...cats.map((c) => c.questions.length));
  const data = {
    title: String(spec.title || 'برنامج المسابقات'),
    teams: teams.map((name, i) => ({ name, color: SHOW_TEAM_COLORS[i % SHOW_TEAM_COLORS.length] })),
    timerSec: clamp(Number(s.timerSec) || 0, 0, 300),
    wrongPolicy: ['zero', 'minus', 'steal'].includes(s.wrongPolicy) ? s.wrongPolicy : 'zero',
    doubleTiles: clamp(Number(s.doubleTiles ?? 1), 0, 6),
    resultMode: s.resultMode === 'local' ? 'local' : 'parent',
    rows,
    categories: cats,
    student: spec.student && (spec.student.id || spec.student.name)
      ? { id: String(spec.student.id || ''), name: String(spec.student.name || ''), team: Number(spec.student.team) || 0 }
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
      <span class="chip ghosty" id="cTiles">${ar(cats.length * rows)} خلية</span>
      <span class="chip ghosty" id="cLeft">متبقي ${ar(cats.length * rows)}</span>
    </div>
  </header>

  <section class="teams" id="teams"></section>

  <main class="board" id="board"></main>

  <div class="view" id="vStart">
    <h2>${esc(data.title)}</h2>
    <ul class="rules">
      <li>${ar(cats.length)} فئات × ${ar(rows)} مستويات. الفريق يختار خلية، والمعلّم يقرأ السؤال.</li>
      <li>الإجابة الصحيحة تضيف قيمة الخلية للفريق، والخطأ ${data.wrongPolicy === 'minus' ? 'يخصمها منه' : data.wrongPolicy === 'steal' ? 'تنتقل للفريق التالي' : 'لا تضيف شيئًا'}.</li>
      <li>${data.doubleTiles ? `فيه ${ar(data.doubleTiles)} خلية ذهبية مضاعفة (×٢).` : 'بلا خلايا مضاعفة.'}</li>
      <li>اللعب بالتناوب بين الفرق: ${data.teams.map((t) => esc(t.name)).join(' · ')}.</li>
    </ul>
    <button class="btn primary big" id="bStart">ابدأ العرض</button>
  </div>

  <div class="modal" id="modal" hidden>
    <div class="card">
      <div class="cardtop"><span class="tag" id="mTag">فئة · ١٠٠</span><span class="tag ghost" id="mTeam"></span></div>
      <h3 id="mQ"></h3>
      <div class="answer" id="mA" hidden></div>
      <div class="row">
        <button class="btn ghost" id="bReveal">اكشف الإجابة (مسافة)</button>
        <button class="btn ok" id="bRight" hidden>صح (Enter)</button>
        <button class="btn bad" id="bWrong" hidden>غلط (Backspace)</button>
        <button class="btn ghost" id="bCancel">إغلاق (Esc)</button>
      </div>
    </div>
  </div>

  <div class="view" id="vEnd" hidden>
    <div class="stars" id="eStars">★★★</div>
    <h2 id="eTitle">انتهى العرض</h2>
    <p class="sub" id="eSub"></p>
    <ul class="report" id="eReport"></ul>
    <div class="row"><button class="btn primary" id="bAgain">عرض جديد</button></div>
  </div>
  <footer class="hint">مسافة تكشف الإجابة · Enter صح · Backspace غلط · Esc إغلاق · <b>F</b> إنهاء العرض</footer>
</div>
<script>window.__SHOW__ = ${json};${SCRIPT}</script>
</body></html>`;
}

const STYLE = `
:root{--bg:#0b0f1c;--card:#151c33;--line:#2a3557;--ink:#f6f8ff;--dim:#9fadd0;--gold:#f7c948;--ok:#35d39a;--bad:#ff6b6b}
*{box-sizing:border-box}
[hidden]{display:none!important}
html,body{margin:0;background:radial-gradient(1100px 620px at 50% -8%,#1d2748 0%,var(--bg) 62%);color:var(--ink);
font-family:"Segoe UI",Tahoma,"Noto Naskh Arabic",system-ui,sans-serif}
.app{max-width:min(1600px,98vw);margin:0 auto;padding:14px;min-height:100vh;display:flex;flex-direction:column;gap:12px}
.hdr{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
.brand{font-weight:800;font-size:clamp(19px,1.5vw,30px)}
.brand small{display:block;font-weight:500;color:var(--dim);font-size:12px;margin-top:2px}
.chips{display:flex;gap:8px}
.chip{background:#1b2440;border:1px solid var(--line);padding:6px 12px;border-radius:999px;font-size:14px}
.chip.ghosty{background:transparent;color:var(--dim)}
.teams{display:flex;gap:10px;flex-wrap:wrap}
.team{flex:1 1 160px;min-width:140px;background:var(--card);border:2px solid var(--line);border-radius:14px;padding:10px 12px;display:flex;align-items:center;gap:10px;transition:.2s}
.team .dot{width:12px;height:12px;border-radius:50%}
.team .nm{font-weight:700;font-size:clamp(14px,1.15vw,22px)}
.team .sc{margin-inline-start:auto;font-size:clamp(22px,2vw,40px);font-weight:800;font-variant-numeric:tabular-nums}
.team.active{box-shadow:0 0 0 2px var(--gold) inset;border-color:var(--gold)}
.board{display:grid;gap:10px;flex:1;align-items:stretch}
.cat{display:flex;flex-direction:column;gap:8px;height:100%}
.catname{background:linear-gradient(180deg,#22305a,#18213c);border:1px solid var(--line);border-radius:12px;padding:12px 8px;text-align:center;font-weight:800;font-size:clamp(15px,1.35vw,26px);line-height:1.3;min-height:clamp(52px,4.4vw,86px);display:grid;place-items:center}
.tile{flex:1;min-height:clamp(58px,5vw,104px);background:linear-gradient(180deg,#1d2a52,#141d38);border:1px solid #33406b;border-radius:12px;color:var(--gold);font-size:clamp(24px,2.4vw,52px);font-weight:800;
padding:14px 6px;cursor:pointer;font-variant-numeric:tabular-nums;transition:transform .16s ease,background .16s ease,opacity .16s ease}
.tile:hover{background:#26355f;transform:translateY(-1px)}
.tile.double{background:linear-gradient(180deg,#4a3a12,#2a2208);border-color:#8a6d1f;color:#ffd970}
.tile.done{background:#0f1526;border-style:dashed;color:#3b4667;cursor:default;pointer-events:none;opacity:.55}
.view{flex:1;background:linear-gradient(180deg,#1a2340,#141b31);border:1px solid var(--line);border-radius:18px;padding:22px;display:flex;flex-direction:column;justify-content:center;gap:8px}
.view h2{margin:0 0 6px;font-size:clamp(24px,2.2vw,44px);text-align:center}
.rules{margin:0 0 14px;padding-inline-start:20px;color:var(--dim);line-height:1.9;font-size:15px}
.btn{border-radius:12px;border:1px solid #33406b;background:#1e2846;color:var(--ink);padding:11px 18px;font-size:16px;cursor:pointer;font-family:inherit}
.btn:hover{background:#26325a}
.btn.primary{background:linear-gradient(180deg,#f7c948,#dfa62a);border-color:#c08f1d;color:#241a05;font-weight:800}
.btn.ok{background:#12402c;border-color:#1f7a52;color:#d6ffe9}
.btn.bad{background:#3a1720;border-color:#7d2a35;color:#ffd9de}
.btn.ghost{background:transparent;color:var(--dim)}
.btn.big{padding:14px 28px;font-size:18px;align-self:center}
.row{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:8px}
.modal{position:fixed;inset:0;background:rgba(6,9,18,.86);display:grid;place-items:center;padding:18px;z-index:20;animation:fade .18s ease}
@keyframes pop{from{transform:scale(.96);opacity:.6}to{transform:scale(1);opacity:1}}
@keyframes fade{from{opacity:0}to{opacity:1}}
.card{width:min(1120px,94vw);background:linear-gradient(180deg,#1b2545,#131a30);border:1px solid #38466f;border-radius:18px;padding:22px}
.cardtop{display:flex;justify-content:space-between;gap:10px;margin-bottom:12px}
.tag{background:#223055;border:1px solid #38466f;border-radius:99px;padding:5px 12px;font-size:13px;color:var(--ink)}
.tag.ghost{background:transparent;color:var(--dim)}
.card h3{margin:0 0 14px;font-size:clamp(26px,2.6vw,52px);line-height:1.5}
.answer{background:#0f1a2e;border:1px dashed #3a4a78;border-radius:12px;padding:14px 16px;font-size:clamp(22px,2.1vw,42px);color:var(--ok);line-height:1.6;animation:pop .22s ease}
.stars{font-size:40px;color:var(--gold);text-align:center;letter-spacing:6px}
.sub{color:var(--dim);text-align:center;margin:4px 0 12px}
.report{list-style:none;padding:0;margin:0 auto;max-width:min(900px,92vw);width:100%;display:grid;gap:8px}
.report li{display:flex;justify-content:space-between;align-items:center;background:#161f38;border:1px solid #26325a;border-radius:10px;padding:10px 16px;font-size:clamp(14px,1.15vw,21px);color:var(--dim)}
.report li b{color:var(--ink);font-variant-numeric:tabular-nums}
.hint{color:#5f6d90;font-size:12px;text-align:center}
@media (max-width:760px){
 .board{gap:6px}
 .catname{font-size:12px;min-height:44px;padding:8px 4px}
 .tile{font-size:15px;padding:12px 4px}
 .team{flex:1 1 46%;min-width:0;padding:8px}
 .team .sc{font-size:18px}
 .card h3{font-size:20px}
}
`;

const SCRIPT = `
(function(){
var D=window.__SHOW__;
var $=function(id){return document.getElementById(id)};
var ar=function(n){return String(n).replace(/[0-9]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'[+d]})};
var S={teams:D.teams.map(function(t){return {name:t.name,color:t.color,score:0,correct:0,answered:0}}), turn:0, open:null, done:false, started:0,
        tiles:[], perTile:[], timer:null, left:0};
var total=D.categories.length*D.rows;
// بناء الخلايا + اختيار الخلايا المضاعفة عشوائيًا بثبات حسب الترتيب
(function(){
  var flat=[]; D.categories.forEach(function(c,ci){ c.questions.forEach(function(q,ri){ flat.push({ci:ci,ri:ri,value:q.value,double:false,used:false}) }) });
  var idx=[]; for(var i=0;i<flat.length;i++) idx.push(i);
  var dcount=Math.min(D.doubleTiles, Math.max(0,flat.length-1));
  // موزّع ثابت (بلا عشوائية) لتجنّب اختلاف الشكل بين التشغيلات
  var step=Math.max(1,Math.floor(flat.length/(dcount||1)));
  for(var k=0;k<dcount;k++){ var pos=(k*step+1)%flat.length; flat[pos].double=true; }
  S.tiles=flat;
})();

function tileAt(ci,ri){ for(var i=0;i<S.tiles.length;i++){ if(S.tiles[i].ci===ci&&S.tiles[i].ri===ri) return S.tiles[i] } return null }

function paintTeams(){
  var box=$('teams'); box.innerHTML='';
  S.teams.forEach(function(t,i){
    var el=document.createElement('div');
    el.className='team'+(i===S.turn&&!S.done?' active':'');
    el.innerHTML='<span class="dot" style="background:'+t.color+'"></span><span class="nm"></span><span class="sc"></span>';
    el.querySelector('.nm').textContent=t.name;
    el.querySelector('.sc').textContent=ar(t.score);
    el.onclick=function(){ if(!S.done){ S.turn=i; paintTeams(); paintBoard(); } };
    box.appendChild(el);
  });
  var left=S.tiles.filter(function(t){return !t.used}).length;
  $('cLeft').textContent='متبقي '+ar(left);
  $('cTiles').textContent=ar(total)+' خلية';
}

function paintBoard(){
  var b=$('board'); b.innerHTML='';
  b.style.gridTemplateColumns='repeat('+D.categories.length+',minmax(0,1fr))';
  D.categories.forEach(function(c,ci){
    var col=document.createElement('div'); col.className='cat';
    var nm=document.createElement('div'); nm.className='catname'; nm.textContent=c.name; col.appendChild(nm);
    for(var ri=0;ri<D.rows;ri++){
      var t=tileAt(ci,ri);
      var btn=document.createElement('button');
      btn.type='button';
      btn.className='tile'+(t&&t.double?' double':'')+(t&&t.used?' done':'');
      btn.textContent = t ? (t.used ? '✓' : ar(t.value)+(t.double?' ×٢':'')) : '—';
      if(t&&!t.used){ (function(tt){ btn.onclick=function(){ openTile(tt) } })(t); }
      col.appendChild(btn);
    }
    b.appendChild(col);
  });
  paintTeams();
}

function openTile(t){
  if(S.done||t.used) return;
  S.open=t; var c=D.categories[t.ci]; var q=c.questions[t.ri];
  $('mTag').textContent=c.name+' · '+ar(t.value)+(t.double?' ×٢':'');
  $('mTeam').textContent='دور: '+S.teams[S.turn].name;
  $('mQ').textContent=q.q;
  $('mA').textContent=q.a||'—';
  $('mA').hidden=true; $('bRight').hidden=true; $('bWrong').hidden=true; $('bReveal').hidden=false;
  $('modal').hidden=false;
  if(D.timerSec>0){ S.left=D.timerSec; startTimer(); }
}

function startTimer(){
  stopTimer();
  S.timer=setInterval(function(){
    S.left-=0.25;
    if(S.left<=0){ stopTimer(); $('bReveal').click(); }
  },250);
}
function stopTimer(){ if(S.timer){ clearInterval(S.timer); S.timer=null; } }

function reveal(){
  $('mA').hidden=false; $('bReveal').hidden=true; $('bRight').hidden=false; $('bWrong').hidden=false;
}

function judge(ok){
  if(!S.open) return;
  stopTimer();
  var t=S.open, team=S.teams[S.turn], val=t.value*(t.double?2:1);
  t.used=true; team.answered++;
  if(ok){ team.score+=val; team.correct++; }
  else if(D.wrongPolicy==='minus'){ team.score-=val; }
  else if(D.wrongPolicy==='steal'){ var nx=(S.turn+1)%S.teams.length; S.teams[nx].score+=val; }
  S.perTile.push({category:D.categories[t.ci].name, value:val, team:team.name, correct:!!ok});
  $('modal').hidden=true; S.open=null;
  S.turn=(S.turn+1)%S.teams.length;
  paintBoard();
  if(S.tiles.every(function(x){return x.used})) finish();
}

function finish(){
  if(S.done) return;
  S.done=true; stopTimer();
  var ranked=S.teams.map(function(t,i){return {i:i,name:t.name,score:t.score,correct:t.correct,answered:t.answered}}).sort(function(a,b){return b.score-a.score});
  var best=ranked[0];
  var ratio=best.answered?best.correct/best.answered:0;
  var stars=ratio>=0.8?3:ratio>=0.6?2:ratio>0?1:0;
  var stu=D.student;
  var mine = stu && stu.team ? S.teams[stu.team-1] : (stu && stu.name ? S.teams.find(function(t){return t.name===stu.name}) : null);
  var result={
    type:'afaq-game-result', game:'gameshow', gameTitle:D.title,
    student: stu, score: mine?mine.score:best.score, correct: mine?mine.correct:best.correct,
    total: mine?mine.answered:best.answered, durationMs: S.started?Date.now()-S.started:0,
    won: mine ? ranked[0].name===mine.name : true, stars: stars,
    perTeam: ranked.map(function(r){return {name:r.name,score:r.score,correct:r.correct,answered:r.answered}}),
    perTile: S.perTile
  };
  window.__AFAQ_RESULT__=result;
  if(D.resultMode==='parent'){ try{ if(window.parent&&window.parent!==window) window.parent.postMessage(result,'*') }catch(e){} }
  try{ if(window.AfaqGame&&typeof window.AfaqGame.onResult==='function') window.AfaqGame.onResult(result) }catch(e){}
  $('vEnd').hidden=false; $('board').hidden=true;
  $('eStars').textContent='★★★'.slice(0,stars)+'☆☆☆'.slice(0,3-stars);
  $('eTitle').textContent='الفريق الفائز: '+best.name;
  $('eSub').textContent=ar(best.score)+' نقطة · '+ar(best.correct)+' إجابة صحيحة من '+ar(best.answered);
  var rep=$('eReport'); rep.innerHTML='';
  ranked.forEach(function(r){
    var li=document.createElement('li');
    li.innerHTML='<span></span><b></b>';
    li.querySelector('span').textContent=r.name+' · '+ar(r.correct)+' من '+ar(r.answered);
    li.querySelector('b').textContent=ar(r.score);
    rep.appendChild(li);
  });
}

function start(){
  if(S.started) return;
  S.started=Date.now(); $('vStart').hidden=true; $('board').hidden=false;
  $('vEnd').hidden=true; paintBoard();
}

document.addEventListener('keydown',function(e){
  if(!$('modal').hidden){
    if(e.key===' '||e.key==='Spacebar'){ e.preventDefault(); if($('mA').hidden) reveal(); }
    else if(e.key==='Enter'){ if(!$('mA').hidden) judge(true); }
    else if(e.key==='Backspace'){ if(!$('mA').hidden) judge(false); }
    else if(e.key==='Escape'){ stopTimer(); $('modal').hidden=true; S.open=null; }
  } else if(e.key==='f'||e.key==='F'){ finish(); }
});

$('bStart').onclick=start;
$('bReveal').onclick=reveal;
$('bRight').onclick=function(){judge(true)};
$('bWrong').onclick=function(){judge(false)};
$('bCancel').onclick=function(){stopTimer(); $('modal').hidden=true; S.open=null;};
$('bAgain').onclick=function(){ location.reload(); };

window.AfaqShow={
  start:start,
  openTile:function(ci,ri){ var t=tileAt(ci,ri); if(t) openTile(t); },
  reveal:reveal,
  judge:judge,
  setTeam:function(i){ S.turn=i; paintTeams(); },
  finish:finish,
  state:function(){ return {turn:S.turn, teams:S.teams.map(function(t){return {name:t.name,score:t.score,correct:t.correct,answered:t.answered}}), used:S.tiles.filter(function(t){return t.used}).length, done:S.done}; },
  result:function(){ return window.__AFAQ_RESULT__||null }
};

$('vStart').hidden=false; $('board').hidden=true; $('vEnd').hidden=true;
paintBoard();
})();
`;
