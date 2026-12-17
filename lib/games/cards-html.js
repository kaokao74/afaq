// ===========================================================
// عائلة الكروت — «كروت الدرس»
// باني لعبة HTML مستقلة تمامًا (CSS و JS جواها، مفيش أي طلب إنترنت)
// نفس نمط lib/game-html.js في أُفُق: data في window.__CARDS__ + esc للنصوص
//
// التكامل المقترح: انسخ الملف كما هو إلى lib/games/cards-html.js
// ثم من app/api/games/route.js أو lib/game-html.js نادِ buildCardsHtml(spec)
// لما mechanic = 'cards'.
// ===========================================================

export const CARDS_COUNTS = [5, 10, 15, 20, 25, 30];
export const CARDS_COLUMNS = [2, 3, 4];
export const CARDS_LEVEL_MIN = 5;
export const CARDS_LEVEL_MAX = 30;

export const CARDS_DEFAULTS = {
  count: 15,          // 5 | 10 | 15 | 20 | 25 | 30
  cols: 3,            // 2 | 3 | 4
  pointsMode: 'level', // 'level' = نقطة لكل مستوى (٥←٥، ٣٠←٣٠) | 'count' = كل كرت بنقط عدد الكروت | 'flat' = ١٠ لكل كرت
  flatPoints: 10,
  teams: ['الفريق الأول', 'الفريق الثاني'],
  timer: 0,           // ثانية لكل كرت، 0 = بدون مؤقّت
  swapTurns: true,    // تبديل الدور تلقائيًا بعد كل حكم
  theme: 'pink',
  revealAnswer: true, // يظهر زر «اكشف الإجابة» (المعلم يقرأ السؤال بصوته أولًا)
  bet: 'off',         // 'off' | 'choice' = الطالب يختار نصف القيمة أو كاملها قبل القلب | 'full' = الرهان كامل القيمة
  mediaGate: true,    // كرت الوسائط: السؤال يظهر بعد «شوفت، اسألني» (أو انتهاء الفيديو)
};

function ar(n) {
  return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);
}

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// مستوى كل كرت: لو الكرت جاي بمستواه نحترمه، وإلا نوزّع ٥..٣٠ بالتساوي على عدد الكروت
export function assignLevels(items = [], count = CARDS_DEFAULTS.count) {
  const n = Math.max(2, Math.min(Number(count) || CARDS_DEFAULTS.count, items.length || CARDS_DEFAULTS.count));
  const distinct = CARDS_LEVEL_MAX - CARDS_LEVEL_MIN + 1; // ٢٦ مستوى
  const hasExplicit = items.slice(0, n).some((it) => Number(it && it.level));
  if (n > distinct && !hasExplicit) {
    // أكتر من ٢٦ كرت: نوزّع التكرار بالتساوي بدل ما يتكدّس في الآخر
    const dup = new Set();
    const extras = n - distinct;
    for (let k = 0; k < extras; k += 1) {
      dup.add(CARDS_LEVEL_MIN + Math.round(((k + 0.5) * distinct) / extras));
    }
    const out = [];
    for (let l = CARDS_LEVEL_MIN; l <= CARDS_LEVEL_MAX; l += 1) {
      out.push(l);
      if (dup.has(l)) out.push(l);
    }
    return out.slice(0, n);
  }
  const used = new Set();
  const out = [];
  for (let i = 0; i < n; i += 1) {
    const raw = Number(items[i] && items[i].level);
    const spread = CARDS_LEVEL_MIN + Math.round((i * (CARDS_LEVEL_MAX - CARDS_LEVEL_MIN)) / Math.max(1, n - 1));
    if (Number.isFinite(raw) && raw >= CARDS_LEVEL_MIN && raw <= CARDS_LEVEL_MAX) {
      out.push(Math.round(raw));
      used.add(Math.round(raw));
      continue;
    }
    // أقرب مستوى فاضي — عشان ما يتكررش مستوى إلا لو عدد الكروت أكبر من ٢٦
    let lvl = spread;
    for (let d = 0; d <= CARDS_LEVEL_MAX - CARDS_LEVEL_MIN; d += 1) {
      if (!used.has(spread - d) && spread - d >= CARDS_LEVEL_MIN) { lvl = spread - d; break; }
      if (!used.has(spread + d) && spread + d <= CARDS_LEVEL_MAX) { lvl = spread + d; break; }
    }
    used.add(lvl);
    out.push(lvl);
  }
  // من غير ترتيب: الترتيب كان بيخلط المستويات الصريحة مع الكروت التانية
  return out;
}

export function pointsFor(level, mode = 'level', count = 15, flat = 10) {
  if (mode === 'count') return Number(count) || 15;
  if (mode === 'flat') return Number(flat) || 10;
  return Number(level) || 5;
}

// بنحوّل أي مصدر (خطة درس / Excel / موديل / لصق) لشكل كرت واحد
export function normalizeCards(raw = [], settings = {}) {
  const s = { ...CARDS_DEFAULTS, ...settings };
  const items = (raw || [])
    .map((r, i) => {
      if (!r) return null;
      const prompt = String(r.prompt || r.q || r.question || r.text || r.concept || r.word || '').trim();
      if (!prompt) return null;
      return {
        id: r.id || `c${i + 1}`,
        kind: r.image ? 'image' : (r.kind || (r.word ? 'word' : 'question')),
        prompt,
        answer: String(r.answer || r.correct || r.definition || '').trim(),
        hint: String(r.hint || '').trim(),
        image: r.image || null,
        media: (function(){
          var m = r.media;
          if (!m && r.video) m = { type: 'video', src: r.video };
          if (!m && r.link) m = { type: 'link', src: r.link };
          if (!m) return null;
          if (typeof m === 'string') m = { type: /(youtube|youtu\.be|vimeo)/.test(m) ? 'video' : /(mp4|webm|ogg)$/i.test(m) ? 'video' : 'link', src: m };
          return { type: ['image','video','link'].includes(m.type) ? m.type : 'link', src: String(m.src || m.url || ''), caption: String(m.caption || '') };
        })(),
        level: Number(r.level) || null,
        explicitPoints: Number(r.points) || null,
      };
    })
    .filter(Boolean);

  const count = Math.max(2, Math.min(Number(s.count) || CARDS_DEFAULTS.count, items.length || 0));
  const levels = assignLevels(items, count);

  return items.slice(0, count).map((it, i) => ({
    id: it.id,
    kind: it.kind,
    prompt: it.prompt,
    answer: it.answer,
    hint: it.hint,
    image: it.image,
    media: it.media,
    level: levels[i],
    points: it.explicitPoints || pointsFor(levels[i], s.pointsMode, count, s.flatPoints),
  }));
}

const STYLE = `
*{margin:0;padding:0;box-sizing:border-box}
:root{
  --bg:#FDF2F6; --card:#FFFFFF; --accent:#B93263; --accent2:#E24E7F; --ink:#191316; --muted:#8A6B77;
  --teamA:#B93263; --teamB:#0E7C7B; --teamC:#9A5B13; --teamD:#2B3A8F;
  --gap:clamp(5px,1.1vmin,14px); --radius:clamp(8px,1.4vmin,18px);
  --lvl:clamp(15px,2.6vmin,40px); --pts:clamp(9px,1.35vmin,18px);
}
html,body{height:100%}
html{direction:rtl}
body{font-family:'Segoe UI',Tahoma,'Noto Naskh Arabic','Arial',sans-serif;background:var(--bg);color:var(--ink);overflow:hidden}
.app{height:100dvh;display:flex;flex-direction:column;padding:clamp(8px,1.6vmin,20px);gap:clamp(6px,1.2vmin,14px)}
.hdr{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.brand{font-weight:800;color:var(--accent);font-size:clamp(15px,2vmin,26px);letter-spacing:-.2px}
.brand small{display:block;font-weight:600;color:var(--muted);font-size:clamp(9px,1.15vmin,14px);letter-spacing:0}
.chips{display:flex;gap:6px;flex-wrap:wrap;margin-inline-start:auto}
.chip{background:#FCE3EC;color:var(--accent);border-radius:999px;padding:clamp(3px,.7vmin,8px) clamp(7px,1.1vmin,14px);font-size:clamp(9px,1.2vmin,15px);font-weight:700;white-space:nowrap}
.chip.ghosty{background:#fff;color:var(--muted);border:1px solid #F3DCE5}
.score{display:flex;gap:var(--gap);flex-wrap:wrap}
.team{flex:0 1 auto;min-width:132px;background:#fff;border-radius:var(--radius);padding:clamp(4px,.8vmin,9px) clamp(9px,1.4vmin,18px);display:flex;align-items:center;gap:clamp(6px,1vmin,12px);border:2px solid transparent;box-shadow:0 4px 14px rgba(190,60,105,.07)}
.team .dot{width:clamp(7px,1.1vmin,12px);height:clamp(7px,1.1vmin,12px);border-radius:50%;background:var(--accent);flex:none}
.team .nm{font-weight:800;font-size:clamp(10px,1.3vmin,17px);outline:none;min-width:22px;max-width:9ch;overflow:hidden;white-space:nowrap}
.team .sc{font-weight:800;font-size:clamp(15px,2.1vmin,30px);color:var(--accent);line-height:1;margin-inline-start:2px}
.team .cn{font-size:clamp(8px,1.02vmin,12px);color:var(--muted);white-space:nowrap;opacity:.85}
.team[data-i="0"]{border-color:var(--teamA)} .team[data-i="0"] .sc{color:var(--teamA)} .team[data-i="0"] .dot{background:var(--teamA)}
.team[data-i="1"]{border-color:var(--teamB)} .team[data-i="1"] .sc{color:var(--teamB)} .team[data-i="1"] .dot{background:var(--teamB)}
.team[data-i="2"]{border-color:var(--teamC)} .team[data-i="2"] .sc{color:var(--teamC)} .team[data-i="2"] .dot{background:var(--teamC)}
.team[data-i="3"]{border-color:var(--teamD)} .team[data-i="3"] .sc{color:var(--teamD)} .team[data-i="3"] .dot{background:var(--teamD)}
.team.turn{box-shadow:0 0 0 4px rgba(226,78,127,.18),0 4px 14px rgba(190,60,105,.12)}
.board{flex:1;min-height:0;display:grid;gap:var(--gap);grid-auto-rows:minmax(clamp(48px,7vmin,90px),1fr);overflow-y:auto;overscroll-behavior:contain;padding:2px}
.tile{position:relative;border:none;border-radius:var(--radius);cursor:pointer;font-family:inherit;
  background:linear-gradient(160deg,#fff 0%,#FFF6FA 60%,#FDE7EF 100%);
  box-shadow:0 6px 18px rgba(190,60,105,.12),inset 0 0 0 1.5px #F3DCE5;
  display:flex;flex-direction:row;align-items:center;justify-content:center;gap:clamp(5px,1.1vmin,14px);
  transition:transform .12s ease,box-shadow .12s ease;overflow:hidden;padding:2px}
.tile:before{content:"";position:absolute;inset:6px;border-radius:calc(var(--radius) - 4px);border:1px dashed rgba(185,50,99,.18);pointer-events:none}
.tile:hover{transform:translateY(-2px);box-shadow:0 10px 24px rgba(190,60,105,.2),inset 0 0 0 1.5px var(--accent2)}
.tile:focus-visible{outline:3px solid var(--accent2);outline-offset:2px}
.tile .lvl{font-size:var(--lvl);font-weight:800;color:var(--accent);line-height:1}
.tile .pts{font-size:calc(var(--pts) * 1.05);font-weight:700;color:var(--muted);white-space:nowrap}
.tile .knd{position:absolute;top:clamp(3px,.6vmin,7px);right:clamp(5px,1vmin,10px);font-size:calc(var(--pts) * 1.05);font-weight:800;color:var(--accent2);opacity:.55;line-height:1}
.tile .orn{position:absolute;bottom:clamp(2px,.5vmin,6px);left:clamp(5px,1vmin,10px);font-size:calc(var(--pts) * .9);color:#E9C6D5;font-weight:800}
.tile.taken{pointer-events:none;color:#fff;background:var(--accent);box-shadow:none}
.tile.missed{background:#EDE6EA;color:#8A6B77;box-shadow:inset 0 0 0 1.5px #DED2D8}
.tile.missed .lvl,.tile.missed .pts{color:#8A6B77;text-decoration:line-through;opacity:.8}
.tile.taken:before{border-color:rgba(255,255,255,.35)}
.tile.taken .lvl,.tile.taken .pts{color:#fff}
.tile.taken .pts{opacity:.85}
.tile[data-team="1"].taken{background:var(--teamB)}
.tile[data-team="2"].taken{background:var(--teamC)}
.tile[data-team="3"].taken{background:var(--teamD)}
.hint{font-size:clamp(8px,1.05vmin,13px);color:var(--muted);text-align:center}
.hint b{color:var(--accent);font-weight:700}
.modal{position:fixed;inset:0;background:rgba(25,19,22,.55);display:flex;align-items:center;justify-content:center;padding:clamp(8px,2vmin,28px);z-index:20;backdrop-filter:blur(2px)}
.modal[hidden]{display:none}
.flip{width:min(900px,96vw);max-height:92dvh;perspective:1400px}
.inner{position:relative;width:100%;height:100%;transform-style:preserve-3d;transition:transform .5s cubic-bezier(.2,.7,.2,1)}
.inner.flipped{transform:rotateY(180deg)}
.face{backface-visibility:hidden;-webkit-backface-visibility:hidden;border-radius:calc(var(--radius) + 6px);background:#fff;box-shadow:0 24px 60px rgba(0,0,0,.3);padding:clamp(14px,2.4vmin,34px);display:flex;flex-direction:column;gap:clamp(8px,1.6vmin,18px);overflow:auto}
.face.back{position:absolute;inset:0;transform:rotateY(180deg);align-items:center;justify-content:center;background:linear-gradient(160deg,#fff,#FDE7EF)}
.face.back .big{font-size:clamp(48px,13vmin,150px);font-weight:800;color:var(--accent);line-height:1}
.face.back .sub{color:var(--muted);font-weight:700;font-size:clamp(12px,1.7vmin,20px)}
.face.front{transform:none}
.meta{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.meta .chip{font-size:clamp(10px,1.25vmin,15px)}
.prompt{font-size:clamp(19px,3.4vmin,42px);font-weight:800;line-height:1.6;color:var(--ink)}
.prompt.small{font-size:clamp(16px,2.6vmin,32px)}
.cardimg{max-height:34dvh;max-width:100%;border-radius:14px;align-self:center;object-fit:contain}
.answer{background:#ECFDF3;border:2px solid #12B76A;color:#054F31;border-radius:14px;padding:clamp(8px,1.4vmin,18px);font-size:clamp(15px,2.3vmin,30px);font-weight:700;line-height:1.6}
.answer .lbl{display:block;font-size:clamp(9px,1.2vmin,14px);font-weight:700;color:#0A7B4F;margin-bottom:4px}
.answer[hidden]{display:none}
.hintbox{background:#FFF8E7;border:1px solid #F2D79B;color:#6B4A12;border-radius:12px;padding:8px 12px;font-size:clamp(11px,1.5vmin,18px)}
.betbox{display:flex;flex-direction:column;gap:8px;align-items:center;margin-top:6px}
.betlbl{font-weight:800;color:var(--muted);font-size:clamp(11px,1.5vmin,18px)}
.betopts{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}
.betopt{border-radius:14px;padding:clamp(8px,1.3vmin,15px) clamp(12px,2vmin,26px);font-size:clamp(12px,1.7vmin,21px);font-weight:800;
  background:#FCE3EC;color:var(--accent);border:2px solid transparent;font-family:inherit;cursor:pointer}
.betopt:hover{border-color:var(--accent2)}
.betopt.sel{border-color:var(--accent);background:#fff}
.betopt small{display:block;font-size:.72em;font-weight:700;color:var(--muted)}
.mediawrap{display:flex;flex-direction:column;align-items:center;gap:10px}
.mediawrap img,.mediawrap video{max-height:46dvh;max-width:100%;border-radius:14px;background:#000}
.mediawrap.compact img,.mediawrap.compact video{max-height:22dvh}
.mediawrap a{color:var(--accent);font-weight:800;word-break:break-all}
.mediawrap .cap{color:var(--muted);font-size:clamp(10px,1.3vmin,15px);text-align:center}
.acts{display:flex;gap:10px;flex-wrap:wrap;margin-top:auto;direction:rtl;justify-content:flex-start}
button{font-family:inherit;cursor:pointer;border:none;font-weight:800;border-radius:14px;padding:clamp(9px,1.5vmin,18px) clamp(14px,2.2vmin,30px);font-size:clamp(13px,1.8vmin,22px);transition:.12s}
button:active{transform:translateY(1px)}
.b1{background:var(--accent2);color:#fff}
.b1:hover{background:var(--accent)}
.b2{background:#12B76A;color:#fff}
.b3{background:#FDECEC;color:#B42318}
.b4{background:#FCE3EC;color:var(--accent)}
.b5{background:#fff;color:var(--muted);border:1px solid #EEDCE4}
.end{position:fixed;inset:0;background:var(--bg);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:clamp(10px,2vmin,24px);z-index:30;padding:24px;text-align:center}
.end[hidden]{display:none}
.end h2{font-size:clamp(22px,4vmin,48px);color:var(--accent)}
.rank{display:flex;flex-direction:column;gap:10px;width:min(560px,92vw)}
.row{display:flex;align-items:center;gap:12px;background:#fff;border-radius:14px;padding:clamp(8px,1.4vmin,16px) clamp(12px,2vmin,22px);box-shadow:0 6px 18px rgba(190,60,105,.1)}
.row .nm{font-weight:800;font-size:clamp(14px,2vmin,24px);flex:1;text-align:start}
.row .sc{font-weight:800;font-size:clamp(16px,2.4vmin,30px);color:var(--accent)}
.row .cn{color:var(--muted);font-size:clamp(10px,1.3vmin,16px)}
.row.win{box-shadow:0 0 0 3px rgba(226,78,127,.35),0 6px 18px rgba(190,60,105,.14)}
.timer{position:absolute;top:10px;left:12px;font-weight:800;color:var(--accent2);font-size:clamp(14px,2vmin,26px)}
@media(max-width:640px){.hint{display:none}.team .cn{display:none}}
@media print{body{background:#fff}.hint{display:none}}
`;

const SCRIPT = `
function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function ar(n){return String(n).replace(/[0-9]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'[+d];});}
var D = window.__CARDS__;
var state = { cards: D.cards.slice(), teams: D.teams.map(function(t){return {name:t,score:0,won:0,correct:0,answered:0};}), turn:0, open:null, revealed:false, timer:null, left:0, started:0, mediaDone:false, perCard:[] };

// ?count=5&cols=2 — للمعاينة والتصوير وللمعلم اللي عايز يغيّر بسرعة
var qp = new URLSearchParams(location.search);
if(qp.get('count')){
  var want = Math.max(2, Math.min(30, parseInt(qp.get('count'),10)||D.cards.length));
  state.cards = D.cards.slice(0, want);
  var lo = 5, hi = 30, n = state.cards.length;
  state.cards.forEach(function(c,i){
    if(!c.fixedLevel){ c.level = lo + Math.round(i*(hi-lo)/Math.max(1,n-1)); if(D.pointsMode==='level') c.points = c.level; }
  });
}
var COLS = parseInt(qp.get('cols'),10) || D.cols;
var board = document.getElementById('board');
function layout(){
  var maxW = Math.min(560, Math.max(190, window.innerHeight * 0.44));
  var gap = parseFloat(getComputedStyle(board).gap) || 8;
  var avail = (board.clientWidth - gap * (COLS - 1)) / COLS;
  var colw = Math.min(avail, maxW);
  board.style.gridTemplateColumns = 'repeat(' + COLS + ',minmax(0,' + colw + 'px))';
  board.style.justifyContent = 'center';
  var rows = Math.ceil(state.cards.length / COLS) || 1;
  var rowh = (board.clientHeight - gap * (rows - 1)) / rows;
  board.style.setProperty('--lvl', Math.round(Math.max(14, Math.min(colw * 0.26, rowh * 0.52))) + 'px');
  board.style.setProperty('--pts', Math.round(Math.max(9, Math.min(colw * 0.085, rowh * 0.17))) + 'px');
}
layout();
window.addEventListener('resize', layout);

function renderScore(){
  var box = document.getElementById('score');
  box.innerHTML = '';
  state.teams.forEach(function(t,i){
    var d = document.createElement('div');
    d.className = 'team' + (i===state.turn && state.teams.length>1 ? ' turn':'');
    d.setAttribute('data-i', i);
    d.innerHTML = '<span class="dot"></span>'
      + '<span class="nm" contenteditable="true" spellcheck="false">'+esc(t.name)+'</span>'
      + '<span class="sc">'+ar(t.score)+'</span>'
      + '<span class="cn">'+ar(t.won)+' كرت</span>';
    d.querySelector('.nm').addEventListener('blur', function(e){ state.teams[i].name = e.target.textContent.trim() || ('فريق '+(i+1)); });
    box.appendChild(d);
  });
}

function renderBoard(){
  board.innerHTML = '';
  state.cards.forEach(function(c){
    var b = document.createElement('button');
    b.className = 'tile' + (c.taken?' taken':'') + (c.missed?' missed':'');
    b.setAttribute('data-id', c.id);
    if(c.taken) b.setAttribute('data-team', c.team);
    var kl = c.kind==='image'?'ص':c.kind==='word'?'ك':c.kind==='concept'?'م':'س';
    b.innerHTML = '<span class="knd" title="'+esc(kl==='ص'?'كرت صورة':kl==='ك'?'كرت كلمة':kl==='م'?'كرت مفهوم':'كرت سؤال')+'">'+kl+'</span>'
      + '<span class="orn">أُفُق</span>'
      + '<span class="lvl">'+ar(c.level)+'</span>'
      + '<span class="pts">'+ar(c.points)+' نقطة</span>';
    b.addEventListener('click', function(){ openCard(c); });
    board.appendChild(b);
  });
}

function openCard(c){
  if(c.taken) return;
  state.open = c; state.revealed = false;
  var m = document.getElementById('modal');
  m.hidden = false;
  var inner = document.getElementById('flipInner');
  // الرهان بيتاخد قبل ما الفريق يشوف السؤال: الكرت يفتح على وش الرهان
  if(D.bet !== 'off') inner.classList.add('flipped'); else inner.classList.remove('flipped');
  document.getElementById('mLevel').textContent = 'مستوى ' + ar(c.level);
  document.getElementById('mPts').textContent = ar(c.points) + ' نقطة';
  document.getElementById('mKind').textContent = c.kind==='image'?'كرت صورة':c.kind==='word'?'كرت كلمة':c.kind==='concept'?'كرت مفهوم':'كرت سؤال';
  document.getElementById('mPrompt').textContent = c.prompt;
  document.getElementById('mPrompt').className = 'prompt' + (c.prompt.length>90?' small':'');
  var img = document.getElementById('mImg');
  if(c.image){ img.src = c.image; img.hidden = false; } else { img.hidden = true; img.removeAttribute('src'); }
  document.getElementById('mHint').textContent = c.hint || '';
  document.getElementById('mHint').hidden = !c.hint;
  document.getElementById('mAnswer').hidden = true;
  document.getElementById('mAnswerTxt').textContent = c.answer || '—';
  var rev = document.getElementById('revealBtn');
  rev.hidden = !D.revealAnswer;
  document.getElementById('mBackLvl').textContent = ar(c.level);
  document.getElementById('mBackPts').textContent = ar(c.points) + ' نقطة';
  c.wager = null; c.wagerKind = null; state.mediaDone = false;
  renderBet(c);
  var mw = document.getElementById('mMedia'); mw.hidden = true; mw.className = 'mediawrap'; mw.innerHTML = '';
  document.getElementById('mPrompt').hidden = false;
  if(!state.started) state.started = Date.now();
  startTimer();
}

function startTimer(){
  stopTimer();
  var t = document.getElementById('timer');
  if(!D.timer){ t.hidden = true; return; }
  t.hidden = false; state.left = D.timer; t.textContent = ar(state.left);
  state.timer = setInterval(function(){
    state.left -= 1; t.textContent = ar(Math.max(0,state.left));
    if(state.left<=0){ stopTimer(); }
  }, 1000);
}
function stopTimer(){ if(state.timer){ clearInterval(state.timer); state.timer = null; } }

function renderBet(c){
  var box = document.getElementById('mBet'), opts = document.getElementById('mBetOpts');
  var hint = document.getElementById('mFlipHint');
  opts.innerHTML = '';
  if(D.bet === 'off'){ box.hidden = true; if(hint) hint.hidden = false; return; }
  box.hidden = false;
  if(hint) hint.hidden = true;
  var half = Math.max(1, Math.round(c.points / 2));
  [['half', half, 'نصف القيمة'], ['full', c.points, 'القيمة كاملة']].forEach(function(o){
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'betopt';
    b.innerHTML = esc(o[2]) + '<small>' + ar(o[1]) + ' نقطة</small>';
    b.addEventListener('click', function(){
      c.wager = o[1]; c.wagerKind = o[0];
      Array.prototype.forEach.call(opts.children, function(x){ x.classList.remove('sel'); });
      b.classList.add('sel');
      // بعد الرهان: السؤال يظهر، والإجابة لسه مخفية لحد «اكشف الإجابة»
      document.getElementById('flipInner').classList.remove('flipped');
      document.getElementById('mBet').hidden = true;
    });
    opts.appendChild(b);
  });
}

function renderMedia(c, compact){
  var mw = document.getElementById('mMedia');
  mw.innerHTML = ''; mw.hidden = false;
  mw.className = 'mediawrap' + (compact ? ' compact' : '');
  if(c.media.type === 'image'){
    var im = document.createElement('img'); im.src = c.media.src; im.alt = ''; mw.appendChild(im);
  } else if(c.media.type === 'video'){
    var vd = document.createElement('video');
    vd.src = c.media.src; vd.controls = true; vd.playsInline = true;
    vd.addEventListener('ended', function(){ state.mediaDone = true; showQuestion(); });
    mw.appendChild(vd);
  } else {
    var a = document.createElement('a');
    a.href = c.media.src; a.target = '_blank'; a.rel = 'noopener';
    a.textContent = c.media.caption || c.media.src;
    mw.appendChild(a);
  }
  if(c.media.caption && c.media.type !== 'link'){
    var cap = document.createElement('div'); cap.className = 'cap'; cap.textContent = c.media.caption; mw.appendChild(cap);
  }
  if(!compact){
    var go = document.createElement('button');
    go.className = 'b1'; go.type = 'button'; go.textContent = 'شوفت، اسألني';
    go.addEventListener('click', function(){ state.mediaDone = true; showQuestion(); });
    mw.appendChild(go);
  }
}

function showQuestion(){
  var c = state.open; if(!c) return;
  if(c.media && D.mediaGate) renderMedia(c, true);
  if(state.revealed) document.getElementById('mAnswer').hidden = false;
  document.getElementById('mPrompt').hidden = false;
  document.getElementById('mHint').hidden = !c.hint;
  document.getElementById('revealBtn').hidden = !D.revealAnswer || state.revealed;
  document.getElementById('okBtn').hidden = false;
  document.getElementById('noBtn').hidden = false;
}

function revealAnswer(){
  var c = state.open; if(!c) return;
  state.revealed = true;
  if(D.bet !== 'off' && !c.wager){
    c.wager = D.bet === 'full' ? c.points : Math.max(1, Math.round(c.points / 2));
    c.wagerKind = D.bet === 'full' ? 'full' : 'half';
  }
  // الكشف بيوري الإجابة على وش السؤال (مايفضلش الكرت مقلوب)
  document.getElementById('flipInner').classList.remove('flipped');
  if(c.media && D.mediaGate && !state.mediaDone){
    document.getElementById('mPrompt').hidden = true;
    document.getElementById('mHint').hidden = true;
    document.getElementById('mAnswer').hidden = true;
    document.getElementById('revealBtn').hidden = true;
    document.getElementById('okBtn').hidden = true;
    document.getElementById('noBtn').hidden = true;
    renderMedia(c, false);
    return;
  }
  document.getElementById('mAnswer').hidden = false;
  showQuestion();
}

function judge(ok){
  var c = state.open; if(!c) return;
  var team = state.teams[state.turn];
  var wager = (D.bet !== 'off' && c.wager) ? c.wager : c.points;
  team.answered += 1;
  if(ok){ c.taken = true; c.team = state.turn; team.score += wager; team.won += 1; team.correct += 1; }
  else { c.taken = true; c.team = state.turn; c.missed = true; if(D.bet !== 'off' && c.wager) team.score = Math.max(0, team.score - c.wager); }
  state.perCard.push({ level: c.level, points: c.points, wager: (D.bet !== 'off' ? (c.wager || null) : null),
                       wagerKind: (D.bet !== 'off' ? (c.wagerKind || null) : null),
                       team: team.name, correct: !!ok, kind: c.kind }); // الكرت يُستهلك ولا نقطة (معلّم: الكرت ما يرجعش)
  closeModal();
  if(D.swapTurns && state.teams.length>1) state.turn = (state.turn+1) % state.teams.length;
  renderScore(); renderBoard();
  if(state.cards.every(function(x){return x.taken;})) showEnd();
}

function closeModal(){
  stopTimer();
  document.getElementById('modal').hidden = true;
  state.open = null;
}

function showEnd(){
  var box = document.getElementById('rank');
  box.innerHTML = '';
  var sorted = state.teams.slice().sort(function(a,b){return b.score-a.score;});
  sorted.forEach(function(t,i){
    var r = document.createElement('div');
    r.className = 'row' + (i===0 && t.score>0 ? ' win':'');
    r.innerHTML = '<span class="nm">'+esc(t.name)+'</span><span class="cn">'+ar(t.won)+' كرت</span><span class="sc">'+ar(t.score)+' نقطة</span>';
    box.appendChild(r);
  });
  document.getElementById('end').hidden = false;
  postResult(sorted);
}

function postResult(sorted){
  var stu = D.student;
  var mine = stu && stu.name ? state.teams.filter(function(t){return t.name===stu.name;})[0] : null;
  var best = sorted[0];
  var ref = mine || best;
  var ratio = ref.answered ? ref.correct/ref.answered : 0;
  var stars = ratio>=0.8 ? 3 : ratio>=0.6 ? 2 : ratio>0 ? 1 : 0;
  var result = {
    type:'afaq-game-result', game:'cards', gameTitle:D.title, student: stu,
    score: ref.score, correct: ref.correct, total: ref.answered,
    durationMs: state.started ? (Date.now()-state.started) : 0,
    won: mine ? (best.name===mine.name) : true, stars: stars,
    bet: D.bet, cardsTotal: state.cards.length,
    perTeam: sorted.map(function(t){return {name:t.name,score:t.score,correct:t.correct,answered:t.answered};}),
    perCard: state.perCard
  };
  window.__AFAQ_RESULT__ = result;
  if(D.resultMode !== 'local'){
    try{ if(window.parent && window.parent !== window) window.parent.postMessage(result,'*'); }catch(e){}
  }
  try{ if(window.AfaqGame && typeof window.AfaqGame.onResult === 'function') window.AfaqGame.onResult(result); }catch(e){}
}

document.getElementById('revealBtn').addEventListener('click', revealAnswer);
document.getElementById('okBtn').addEventListener('click', function(){ judge(true); });
document.getElementById('noBtn').addEventListener('click', function(){ judge(false); });
document.getElementById('closeBtn').addEventListener('click', closeModal);
document.getElementById('againBtn').addEventListener('click', function(){ location.reload(); });
document.addEventListener('keydown', function(e){
  var m = document.getElementById('modal');
  if(e.key==='Escape'){ if(!m.hidden) closeModal(); return; }
  if(m.hidden) return;
  if(e.key===' '){ e.preventDefault(); revealAnswer(); }
  else if(e.key==='Enter'){ e.preventDefault(); judge(true); }
  else if(e.key==='Backspace'){ e.preventDefault(); judge(false); }
});

function renderChips(){
  var lv = state.cards.map(function(c){return c.level;});
  var a = document.getElementById('cCount'), b = document.getElementById('cRange'), d = document.getElementById('cCols');
  if(a) a.textContent = ar(state.cards.length) + ' كرت';
  if(b) b.textContent = 'الرينج ' + ar(Math.min.apply(null,lv)) + '–' + ar(Math.max.apply(null,lv));
  if(d) d.textContent = ar(COLS) + ' أعمدة';
}
window.AfaqCards = {
  open: function(i){ var c = state.cards[i]; if(c) openCard(c); },
  bet: function(kind){ var opts = document.getElementById('mBetOpts'); var idx = kind==='full' ? 1 : 0; if(opts.children[idx]) opts.children[idx].click(); },
  reveal: revealAnswer,
  judge: judge,
  end: showEnd,
  state: function(){ return {turn:state.turn, teams:state.teams.map(function(t){return {name:t.name,score:t.score,correct:t.correct,answered:t.answered};}), perCard:state.perCard, bet:D.bet}; },
  result: function(){ return window.__AFAQ_RESULT__ || null; }
};
renderScore(); renderBoard(); renderChips();
if(qp.get('open')!==null && qp.get('open')!==''){
  var oi = Math.max(0, Math.min(state.cards.length-1, parseInt(qp.get('open'),10)||0));
  openCard(state.cards[oi]);
  if(qp.get('reveal')==='1') revealAnswer();
}
`;

export function buildCardsHtml(spec = {}, meta = {}) {
  const s = { ...CARDS_DEFAULTS, ...(spec.settings || {}) };
  const cards = normalizeCards(spec.items || [], s).map((c, i) => ({
    ...c,
    fixedLevel: Boolean(spec.items && spec.items[i] && Number(spec.items[i].level)),
  }));
  const data = {
    title: String(spec.title || 'كروت الدرس'),
    cols: CARDS_COLUMNS.includes(Number(s.cols)) ? Number(s.cols) : 3,
    pointsMode: s.pointsMode,
    teams: (Array.isArray(s.teams) && s.teams.length ? s.teams : CARDS_DEFAULTS.teams).slice(0, 4).map(String),
    timer: Number(s.timer) || 0,
    swapTurns: Boolean(s.swapTurns),
    revealAnswer: Boolean(s.revealAnswer),
    cards,
    bet: ['off','choice','full'].includes(s.bet) ? s.bet : 'off',
    mediaGate: Boolean(s.mediaGate),
    student: spec.student && (spec.student.id || spec.student.name)
      ? { id: String(spec.student.id || ''), name: String(spec.student.name || '') } : null,
  };
  const json = JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
  const subtitle = [meta.subject, meta.grade, meta.lesson].filter(Boolean).join(' · ');

  return `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(data.title)}</title><style>${STYLE}</style></head>
<body>
<div class="app">
  <header class="hdr">
    <div class="brand">${esc(data.title)}${subtitle ? `<small>${esc(subtitle)}</small>` : ''}</div>
    <div class="chips">
      <span class="chip" id="cCount">${ar(data.cards.length)} كرت</span>
      <span class="chip ghosty" id="cRange">الرينج ${ar(Math.min(...data.cards.map((c) => c.level)))}–${ar(Math.max(...data.cards.map((c) => c.level)))}</span>
      <span class="chip ghosty" id="cCols">${ar(data.cols)} أعمدة</span>
    </div>
  </header>
  <section class="score" id="score"></section>
  <main class="board" id="board"></main>
  <footer class="hint">اضغط كرتًا ليُفتح · <b>مسافة</b> تكشف الإجابة · <b>Enter</b> صح · <b>Backspace</b> غلط · <b>Esc</b> إغلاق</footer>
</div>

<div class="modal" id="modal" hidden>
  <div class="flip">
    <div class="inner" id="flipInner">
      <div class="face back">
        <div class="big" id="mBackLvl">٥</div>
        <div class="sub" id="mBackPts">٥ نقطة</div>
        <div class="betbox" id="mBet" hidden>
          <div class="betlbl">رهانك قبل القلب؟</div>
          <div class="betopts" id="mBetOpts"></div>
        </div>
        <div class="sub" id="mFlipHint" style="font-size:clamp(10px,1.3vmin,15px);opacity:.75">اضغط <b>مسافة</b> لقلب الكرت</div>
      </div>
      <div class="face front">
        <div class="meta">
          <span class="chip" id="mLevel">مستوى ٥</span>
          <span class="chip ghosty" id="mPts">٥ نقطة</span>
          <span class="chip ghosty" id="mKind">كرت سؤال</span>
          <span class="timer" id="timer" hidden>٠</span>
        </div>
        <div class="mediawrap" id="mMedia" hidden></div>
        <div class="prompt" id="mPrompt"></div>
        <img class="cardimg" id="mImg" alt="" hidden>
        <div class="hintbox" id="mHint" hidden></div>
        <div class="answer" id="mAnswer" hidden><span class="lbl">الإجابة</span><span id="mAnswerTxt"></span></div>
        <div class="acts">
          <button class="b1" id="revealBtn">اكشف الإجابة</button>
          <button class="b2" id="okBtn">صح</button>
          <button class="b3" id="noBtn">غلط</button>
          <button class="b5" id="closeBtn">إغلاق</button>
        </div>
      </div>
    </div>
  </div>
</div>

<div class="end" id="end" hidden>
  <h2>انتهت الكروت</h2>
  <div class="rank" id="rank"></div>
  <button class="b1" id="againBtn">العب تاني</button>
</div>

<script>window.__CARDS__ = ${json};${SCRIPT}</script>
</body></html>`;
}
