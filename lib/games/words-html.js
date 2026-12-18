// ===========================================================
// ألعاب الكلمات — (١) بحث عن الكلمة (٢) خمّن الكلمة
// باني لعبة HTML مستقلة: CSS و JS جواها، بلا إنترنت، بلا 3D، عربي RTL.
// البيانات في window.__WORDS__ — نفس نمط بقية ألعاب أفق.
// التكامل: انسخ الملف إلى lib/games/words-html.js ثم نادِ buildWordsHtml(spec, meta).
// ===========================================================

export const WORDS_MODES = ['search', 'guess', 'crossword', 'both', 'all'];
export const WORDS_DEFAULTS = {
  mode: 'both',
  gridSize: 11,      // ٩–١٤
  lives: 5,          // في نمط «خمّن الكلمة»
  timerSec: 0,       // ٠ = بلا مؤقّت
  resultMode: 'parent',
};

function ar(n) { return String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]); }
function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

// تطبيع الحروف العربية للمقارنة: همزات وألف مقصورة وتاء مربوطة وتشكيل وتطويل
export function normLetter(ch) {
  return String(ch || '')
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/[ىی]/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
}
export function normWord(w) {
  return Array.from(String(w || '')).map(normLetter).filter((c) => c.trim()).join('');
}

export function normalizeWords(spec = {}) {
  const raw = Array.isArray(spec.words) ? spec.words : [];
  const out = raw.slice(0, 12).map((w) => {
    const word = typeof w === 'string' ? w : String(w.word ?? w.answer ?? '');
    const clue = typeof w === 'string' ? '' : String(w.clue ?? w.hint ?? w.question ?? '');
    return { word: String(word).trim(), clue: clue.trim() };
  }).filter((w) => normWord(w.word).length >= 2);
  while (out.length < 3) out.push({ word: ['علم', 'درس', 'فهم'][out.length], clue: '' });
  return out;
}

// مولّد شبكة بحث الكلمة: يضع الكلمات أفقيًا (من اليمين لليسار) ورأسيًا (من أعلى لأسفل)
export function buildGrid(words, size) {
  const n = clamp(size, 9, 14);
  const grid = Array.from({ length: n }, () => Array(n).fill(''));
  const placed = [];
  const letters = 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي';
  const put = (word, r, c, dir) => {
    const L = Array.from(word);
    for (let i = 0; i < L.length; i += 1) {
      const rr = dir === 'v' ? r + i : r;
      const cc = dir === 'h' ? c - i : c;   // أفقيًا: نتقدّم لليسار (اتجاه القراءة العربية)
      if (rr < 0 || cc < 0 || rr >= n || cc >= n) return false;
      const cell = grid[rr][cc];
      if (cell && cell !== L[i]) return false;
    }
    for (let i = 0; i < L.length; i += 1) {
      const rr = dir === 'v' ? r + i : r;
      const cc = dir === 'h' ? c - i : c;
      grid[rr][cc] = L[i];
    }
    placed.push({ word, r, c, dir });
    return true;
  };
  words.forEach((w) => {
    const L = Array.from(normWord(w.word)).length ? Array.from(w.word) : Array.from(w.word);
    const len = L.length;
    if (len > n) return;
    let ok = false;
    for (let attempt = 0; attempt < 200 && !ok; attempt += 1) {
      const dir = Math.random() < 0.5 ? 'h' : 'v';
      const r = dir === 'v' ? Math.floor(Math.random() * (n - len + 1)) : Math.floor(Math.random() * n);
      const c = dir === 'h' ? len - 1 + Math.floor(Math.random() * (n - len + 1)) : Math.floor(Math.random() * n);
      ok = put(w.word, r, c, dir);
    }
  });
  for (let r = 0; r < n; r += 1) for (let c = 0; c < n; c += 1) {
    if (!grid[r][c]) grid[r][c] = letters[Math.floor(Math.random() * letters.length)];
  }
  return { size: n, grid, placed };
}


// مولّد الكلمات المتقاطعة: يضع الكلمات متقاطعة على حروف مشتركة
// rand قابل للحقن عشان الشبكة تبقى قابلة للتست (Math.random افتراضيًا)
export function buildCrossword(words, size = 15, rand = Math.random) {
  const n = clamp(size, 11, 19);
  const grid = Array.from({ length: n }, () => Array(n).fill(null));
  const placed = [];
  const ok = (word, r, c, dir) => {
    const L = Array.from(word);
    if (dir === 'h' && (c - L.length + 1 < 0)) return false;
    if (dir === 'v' && (r + L.length > n)) return false;
    if (r < 0 || c < 0 || r >= n || c >= n) return false;
    for (let i = 0; i < L.length; i += 1) {
      const rr = dir === 'v' ? r + i : r;
      const cc = dir === 'h' ? c - i : c;
      const cur = grid[rr][cc];
      if (cur && normLetter(cur) !== normLetter(L[i])) return false;
    }
    // منع الالتصاق الجانبي غير المتقاطع
    const before = dir === 'h' ? [r, c + 1] : [r - 1, c];
    const after = dir === 'h' ? [r, c - L.length] : [r + L.length, c];
    if (before[0] >= 0 && before[0] < n && before[1] >= 0 && before[1] < n && grid[before[0]][before[1]]) return false;
    if (after[0] >= 0 && after[0] < n && after[1] >= 0 && after[1] < n && grid[after[0]][after[1]]) return false;
    return true;
  };
  const put = (w, r, c, dir) => {
    const L = Array.from(w);
    for (let i = 0; i < L.length; i += 1) {
      const rr = dir === 'v' ? r + i : r;
      const cc = dir === 'h' ? c - i : c;
      grid[rr][cc] = L[i];
    }
    placed.push({ word: w, r, c, dir, len: L.length });
  };
  const sorted = words.slice().sort((a, b) => Array.from(b.word).length - Array.from(a.word).length);
  let first = true;
  sorted.forEach((w) => {
    const L = Array.from(w.word);
    if (L.length > n - 1) return;
    if (first) {
      const r = Math.floor(n / 2);
      const c = Math.min(n - 1, L.length + Math.floor((n - L.length) / 2));
      put(w.word, r, c, 'h'); first = false; return;
    }
    for (let tries = 0; tries < 400; tries += 1) {
      const p = placed[Math.floor(Math.random() * placed.length)];
      const pi = Math.floor(Math.random() * p.len);
      const pr = p.dir === 'v' ? p.r + pi : p.r;
      const pc = p.dir === 'h' ? p.c - pi : p.c;
      const target = normLetter(grid[pr][pc]);
      const inWord = [];
      L.forEach((ch, i) => { if (normLetter(ch) === target) inWord.push(i) });
      if (!inWord.length) continue;
      const li = inWord[Math.floor(Math.random() * inWord.length)];
      const dir = p.dir === 'h' ? 'v' : 'h';
      const r = dir === 'v' ? pr - li : pr;
      const c = dir === 'h' ? pc + li : pc;
      if (ok(w.word, r, c, dir)) { put(w.word, r, c, dir); return; }
    }
  });
  // محاولة ثانية: أي مكان حر للكلمات اللي مالقتش تقاطع
  const placedWords = placed.map((p) => p.word);
  sorted.forEach((w) => {
    if (placedWords.indexOf(w.word) >= 0) return;
    for (let t = 0; t < 800; t += 1) {
      const dir = rand() < 0.5 ? 'h' : 'v';
      const r = Math.floor(rand() * n);
      const c = Math.floor(rand() * n);
      if (ok(w.word, r, c, dir)) { put(w.word, r, c, dir); return; }
    }
  });
  // قصّ الشبكة إلى حدود الكلمات
  let minR = n, maxR = -1, minC = n, maxC = -1;
  for (let r = 0; r < n; r += 1) for (let c = 0; c < n; c += 1) if (grid[r][c]) {
    if (r < minR) minR = r; if (r > maxR) maxR = r;
    if (c < minC) minC = c; if (c > maxC) maxC = c;
  }
  if (maxR < 0) return { rows: 0, cols: 0, cells: [], placed: [] };
  const cells = [];
  for (let r = minR; r <= maxR; r += 1) for (let c = minC; c <= maxC; c += 1) {
    if (grid[r][c]) cells.push({ r: r - minR, c: c - minC, ch: grid[r][c] });
  }
  return {
    rows: maxR - minR + 1, cols: maxC - minC + 1, cells,
    placed: placed.map((p) => ({ word: p.word, dir: p.dir, r: p.dir === 'v' ? p.r - minR : p.r - minR, c: p.dir === 'h' ? p.c - minC : p.c - minC, len: p.len })),
  };
}

export function buildWordsHtml(spec = {}, meta = {}) {
  const s = { ...WORDS_DEFAULTS, ...(spec.settings || {}) };
  const words = normalizeWords(spec);
  const mode = WORDS_MODES.includes(s.mode) ? s.mode : 'both';
  const grid = buildGrid(words, Number(s.gridSize) || WORDS_DEFAULTS.gridSize);
  const cross = buildCrossword(words, 15);
  const data = {
    title: String(spec.title || 'ألعاب الكلمات'),
    mode,
    lives: clamp(Number(s.lives) || WORDS_DEFAULTS.lives, 1, 9),
    timerSec: clamp(Number(s.timerSec) || 0, 0, 1800),
    resultMode: s.resultMode === 'local' ? 'local' : 'parent',
    words,
    grid,
    cross,
    student: spec.student && (spec.student.id || spec.student.name)
      ? { id: String(spec.student.id || ''), name: String(spec.student.name || '') } : null,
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
      <span class="chip ghosty" id="cFound">٠ من ${ar(words.length)}</span>
      <span class="chip ghosty" id="cMode">—</span>
    </div>
  </header>

  <section class="view" id="vStart">
    <h2>${esc(data.title)}</h2>
    <p class="lead">${ar(words.length)} كلمة من الدرس. اختر طريقة اللعب:</p>
    <div class="row">
      <button class="btn primary big" id="bSearch">بحث عن الكلمة</button>
      <button class="btn primary big" id="bGuess">خمّن الكلمة</button>
      <button class="btn primary big" id="bCross">كلمات متقاطعة</button>
    </div>
    <ul class="rules">
      <li><b>بحث عن الكلمة:</b> اضغط أول حرف وآخر حرف في الكلمة داخل الشبكة.</li>
      <li><b>خمّن الكلمة:</b> اقرأ التعريف واختر الحروف. لك ${ar(data.lives)} محاولات خاطئة.</li>
      <li><b>كلمات متقاطعة:</b> اضغط المربع ثم الحرف من اللوحة؛ الكلمات متقاطعة على حروف مشتركة.</li>
    </ul>
  </section>

  <section class="view" id="vSearch" hidden>
    <div class="grid" id="grid"></div>
    <div class="clues" id="clues"></div>
  </section>

  <section class="view" id="vGuess" hidden>
    <div class="cluebox"><span class="lbl">التعريف</span><p id="gClue"></p></div>
    <div class="blanks" id="gBlanks"></div>
    <div class="lives" id="gLives"></div>
    <div class="keyboard" id="gKeys"></div>
    <div class="row"><button class="btn ghost" id="bSkip">تخطّي الكلمة</button></div>
  </section>

  <section class="view" id="vCross" hidden>
    <div class="cgrid" id="cgrid"></div>
    <div class="cside">
      <div class="clues" id="cclues"></div>
      <div class="keyboard" id="ckeys"></div>
    </div>
  </section>

  <section class="view" id="vEnd" hidden>
    <div class="stars" id="eStars">★★★</div>
    <h2 id="eTitle">انتهى النشاط</h2>
    <p class="sub" id="eSub"></p>
    <ul class="report" id="eReport"></ul>
    <div class="row"><button class="btn primary" id="bAgain">من جديد</button></div>
  </section>
  <footer class="hint">بحث: اضغط الحرفين الطرفيين · خمّن: اختر الحروف · <b>Esc</b> للخروج من الكلمة الحالية</footer>
</div>
<script>window.__WORDS__ = ${json};${SCRIPT}</script>
</body></html>`;
}

const STYLE = `
:root{--bg:#0b1220;--card:#141d33;--line:#2a3557;--ink:#f4f8ff;--dim:#a3b0d0;--gold:#f7c948;--ok:#35d39a;--bad:#ff6b6b;--blue:#5aa2ff}
*{box-sizing:border-box}
[hidden]{display:none!important}
html,body{margin:0;width:100%;max-width:100vw;overflow-x:hidden;background:radial-gradient(1100px 620px at 50% -8%,#1e2a4c 0%,var(--bg) 62%);color:var(--ink);
font-family:"Segoe UI",Tahoma,"Noto Naskh Arabic",system-ui,sans-serif}
.app{width:100%;max-width:min(1150px,100vw);margin:0 auto;padding:14px;min-height:100vh;display:flex;flex-direction:column;gap:12px;min-width:0;overflow-x:hidden}
.hdr{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
.brand{font-weight:800;font-size:21px}
.brand small{display:block;font-weight:500;color:var(--dim);font-size:12px;margin-top:2px}
.chips{display:flex;gap:8px}
.chip{background:#1b2440;border:1px solid var(--line);padding:6px 12px;border-radius:999px;font-size:14px}
.chip.ghosty{background:transparent;color:var(--dim)}
.view{background:linear-gradient(180deg,#18213c,#121a2e);border:1px solid var(--line);border-radius:18px;padding:18px;flex:1;display:flex;flex-direction:column;gap:12px;justify-content:center;min-width:0;max-width:100%;overflow-x:hidden}
.view h2{margin:0;font-size:26px;text-align:center}
.lead{color:var(--dim);text-align:center;margin:0}
.rules{margin:6px auto 0;padding-inline-start:20px;color:var(--dim);line-height:1.9;font-size:15px;max-width:640px}
.rules b{color:var(--ink)}
.row{display:flex;gap:10px;flex-wrap:wrap;justify-content:center;align-items:center}
.btn{border-radius:12px;border:1px solid #33406b;background:#1e2846;color:var(--ink);padding:11px 18px;font-size:16px;cursor:pointer;font-family:inherit}
.btn:hover{background:#26325a}
.btn.primary{background:linear-gradient(180deg,#f7c948,#dfa62a);border-color:#c08f1d;color:#241a05;font-weight:800}
.btn.ghost{background:transparent;color:var(--dim)}
.btn.big{padding:14px 26px;font-size:18px}
.grid{display:grid;gap:4px;justify-content:center;margin:0 auto}
.cell{width:44px;height:44px;display:grid;place-items:center;background:#1b2440;border:1px solid #2f3b62;border-radius:8px;
font-size:20px;font-weight:700;cursor:pointer;user-select:none;transition:.12s}
.cell:hover{background:#26325a}
.cell.sel{background:#3a4f8f;border-color:#6b86d6}
.cell.found{background:#12402c;border-color:#1f7a52;color:#d6ffe9}
.clues{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
.clue{background:#161f38;border:1px solid #26325a;border-radius:999px;padding:6px 12px;font-size:14px;color:var(--dim)}
.clue.done{background:#123024;border-color:#1f7a52;color:var(--ok);text-decoration:line-through}
.cluebox{background:#0f1a2e;border:1px dashed #3a4a78;border-radius:14px;padding:14px 18px;max-width:720px;margin:0 auto;width:100%}
.cluebox .lbl{color:var(--dim);font-size:12px}
.cluebox p{margin:6px 0 0;font-size:21px;line-height:1.6}
.blanks{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;direction:rtl}
.blank{width:44px;height:56px;border-bottom:3px solid #3a4a78;display:grid;place-items:center;font-size:26px;font-weight:800;color:var(--gold)}
.blank.on{border-color:var(--ok);color:var(--ok)}
.lives{display:flex;gap:6px;justify-content:center;font-size:20px;color:var(--bad)}
.keyboard{display:grid;grid-template-columns:repeat(auto-fit,minmax(44px,1fr));gap:6px;max-width:760px;margin:0 auto;width:100%}
.key{aspect-ratio:1;border-radius:10px;border:1px solid #33406b;background:#1b2440;color:var(--ink);font-size:19px;font-weight:700;cursor:pointer}
.key:hover{background:#26325a}
.key.hit{background:#12402c;border-color:#1f7a52;color:#d6ffe9}
.key.miss{background:#3a1720;border-color:#7d2a35;color:#ffd9de}
.stars{font-size:40px;color:var(--gold);text-align:center;letter-spacing:6px}
.sub{color:var(--dim);text-align:center;margin:0}
.report{list-style:none;padding:0;margin:0 auto;max-width:620px;width:100%;display:grid;gap:6px}
.report li{display:flex;justify-content:space-between;background:#161f38;border:1px solid #26325a;border-radius:10px;padding:9px 14px;font-size:15px;color:var(--dim)}
.report li b{color:var(--ink)}
.hint{color:#5f6d90;font-size:12px;text-align:center}
.cgrid{display:grid;gap:3px;justify-content:start;margin:0 auto;width:100%;max-width:100%;overflow-x:auto;overflow-y:hidden;box-sizing:border-box}
.ccell{width:100%;height:100%;aspect-ratio:1;min-width:0;display:grid;place-items:center;background:#1b2440;border:1px solid #2f3b62;border-radius:6px;font-size:clamp(12px,1.4vw,26px);font-weight:700;cursor:pointer;box-sizing:border-box;overflow:hidden}
#cgrid{display:grid;gap:3px;justify-content:center;margin:0 auto}
.ccell.blank{background:transparent;border:none;cursor:default}
.ccell.sel{outline:2px solid var(--gold)}
.ccell.ok{background:#12402c;border-color:#1f7a52;color:#d6ffe9}
.cside{display:flex;flex-direction:column;gap:10px;max-width:820px;margin:0 auto;width:100%;min-width:0}
@media (min-width:1100px){.cell{width:52px;height:52px;font-size:23px}.ccell{font-size:21px}}
@media (max-width:760px){
 .cell{width:30px;height:30px;font-size:15px;border-radius:6px}
 .view{padding:12px}
 .cluebox p{font-size:18px}
 .blank{width:34px;height:46px;font-size:21px}
 .key{font-size:17px}
}
`;

const SCRIPT = `
(function(){
var D=window.__WORDS__;
var $=function(id){return document.getElementById(id)};
var ar=function(n){return String(n).replace(/[0-9]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'[+d]})};
var norm=function(ch){return String(ch||'').replace(/[\\u064B-\\u0652\\u0670\\u0640]/g,'').replace(/[\\u0623\\u0625\\u0622\\u0671]/g,'\\u0627').replace(/\\u0629/g,'\\u0647').replace(/[\\u0649\\u06CC]/g,'\\u064A').replace(/\\u0624/g,'\\u0648').replace(/\\u0626/g,'\\u064A')};
var nw=function(w){return Array.from(String(w||'')).map(norm).filter(function(c){return c.trim()}).join('')};
var S={mode:null, found:[], solved:[], lives:D.lives, wrong:0, started:0, idx:0, sel:null, typed:{}, done:false};

function paintChips(){
  var done = S.mode==='guess' ? S.solved.length : S.found.length;
  $('cFound').textContent = ar(done)+' من '+ar(D.words.length);
  $('cMode').textContent = S.mode==='guess' ? 'خمّن الكلمة' : S.mode==='search' ? 'بحث عن الكلمة' : S.mode==='crossword' ? 'كلمات متقاطعة' : '—';
}

/* ---------- بحث عن الكلمة ---------- */
function renderGrid(){
  var g=$('grid'); g.innerHTML='';
  g.style.gridTemplateColumns='repeat('+D.grid.size+',max-content)';
  for(var r=0;r<D.grid.size;r++) for(var c=0;c<D.grid.size;c++){
    var b=document.createElement('button');
    b.type='button'; b.className='cell'; b.dataset.r=String(r); b.dataset.c=String(c);
    b.textContent=D.grid.grid[r][c];
    b.onclick=function(){ cellClick(this) };
    g.appendChild(b);
  }
  renderClues();
}
function renderClues(){
  var box=$('clues'); box.innerHTML='';
  D.words.forEach(function(w,i){
    var el=document.createElement('span');
    el.className='clue'+(S.found.indexOf(i)>=0?' done':'');
    el.textContent = w.clue ? w.clue : 'كلمة '+ar(i+1);
    box.appendChild(el);
  });
  paintChips();
}
function cellAt(r,c){ return document.querySelector('.cell[data-r="'+r+'"][data-c="'+c+'"]') }
function cellClick(el){
  var r=+el.dataset.r, c=+el.dataset.c;
  if(!S.sel){ S.sel={r:r,c:c}; el.classList.add('sel'); return; }
  var a=S.sel; S.sel=null;
  var aEl=cellAt(a.r,a.c); if(aEl) aEl.classList.remove('sel');
  if(a.r===r&&a.c===c) return;
  var path=[];
  if(a.r===r){ var lo=Math.min(a.c,c), hi=Math.max(a.c,c); for(var cc=lo;cc<=hi;cc++) path.push(D.grid.grid[r][cc]); }
  else if(a.c===c){ var lo2=Math.min(a.r,r), hi2=Math.max(a.r,r); for(var rr=lo2;rr<=hi2;rr++) path.push(D.grid.grid[rr][c]); }
  else return;
  var seg=nw(path.join(''));
  var rev=nw(path.slice().reverse().join(''));
  for(var i=0;i<D.words.length;i++){
    if(S.found.indexOf(i)>=0) continue;
    var w=nw(D.words[i].word);
    if(seg===w||rev===w){
      S.found.push(i);
      var rr2=Math.min(a.r,r), rr3=Math.max(a.r,r), cc2=Math.min(a.c,c), cc3=Math.max(a.c,c);
      for(var y=rr2;y<=rr3;y++) for(var x=cc2;x<=cc3;x++){ var e2=cellAt(y,x); if(e2) e2.classList.add('found'); }
      renderClues();
      if(S.found.length===D.words.length) finish(true);
      return;
    }
  }
  el.classList.add('found'); setTimeout(function(){ el.classList.remove('found') }, 350);
}

/* ---------- خمّن الكلمة ---------- */
function startGuess(){
  S.idx=0; S.lives=D.lives; S.wrong=0; S.typed={};
  $('vGuess').hidden=false;
  renderGuess();
}
function curWord(){ return D.words[S.idx] }
function renderGuess(){
  var w=curWord(); if(!w){ finish(true); return; }
  $('gClue').textContent = w.clue || 'خمّن الكلمة من الحروف';
  var letters=Array.from(w.word);
  var bl=$('gBlanks'); bl.innerHTML='';
  letters.forEach(function(ch){
    var d=document.createElement('div');
    var known = norm(ch)===' ' || S.typed[norm(ch)];
    d.className='blank'+(known?' on':'');
    d.textContent = norm(ch)===' ' ? ' ' : (S.typed[norm(ch)] ? ch : '');
    bl.appendChild(d);
  });
  var lv=$('gLives'); lv.innerHTML='';
  for(var i=0;i<D.lives;i++){ var s=document.createElement('span'); s.textContent = i<S.lives-S.wrong ? '♥' : '♡'; s.style.color = i<S.lives-S.wrong ? '#ff6b6b' : '#3b4667'; lv.appendChild(s); }
  var kb=$('gKeys'); kb.innerHTML='';
  var pool={};
  D.words.forEach(function(x){ Array.from(x.word).forEach(function(ch){ var n=norm(ch); if(n.trim()) pool[n]=1 }) });
  var chars=Object.keys(pool).sort(function(){return Math.random()-0.5}).slice(0,14);
  var all=Array.from(w.word).map(norm).filter(function(c){return c.trim()});
  all.forEach(function(c){ if(chars.indexOf(c)<0) chars.push(c) });
  chars.forEach(function(c){
    var b=document.createElement('button');
    b.type='button'; b.className='key'; b.textContent=c;
    if(S.typed[c]) b.classList.add(all.indexOf(c)>=0?'hit':'miss');
    b.onclick=function(){ pickLetter(c, this) };
    kb.appendChild(b);
  });
  paintChips();
}
function pickLetter(c, btn){
  if(S.done) return;
  var w=curWord(); var letters=Array.from(w.word).map(norm);
  S.typed[c]=true;
  if(letters.indexOf(c)>=0){
    btn.classList.add('hit');
    var solved = letters.every(function(l){ return !l.trim() || S.typed[l] });
    renderGuess();
    if(solved){
      S.solved.push(S.idx);
      setTimeout(function(){
        S.idx+=1;
        if(S.idx>=D.words.length) finish(true); else { S.typed={}; renderGuess(); }
      },500);
    }
  } else {
    S.wrong++; btn.classList.add('miss'); btn.disabled=true;
    if(S.lives-S.wrong<=0){ finish(false); return; }
    renderGuess();
  }
}


/* ---------- كلمات متقاطعة ---------- */
var CMAP={};
function crossInit(){
  CMAP={};
  (D.cross.cells||[]).forEach(function(c){ CMAP[c.r+','+c.c]={ch:c.ch,ok:false} });
  S.csel=null; S.cwrong=0;
}
function renderCross(){
  var g=$('cgrid'); g.innerHTML='';
  // خطوة الخلية بتتحسب من عرض الشاشة: مفيش max-content ولا عرض ثابت
  var cols=Math.max(1, D.cross.cols|0);
  // أعمدة نسبية: الشبكة بتتقسم على عرض الحاوية، فمفيش تمرير أفقي مهما كان عدد الأعمدة
  // حد أدنى ٢٨ بكسل للخلية: لو الشبكة أوسع من الكارت، الكارت هو اللي يتزح مش الصفحة
  var box=document.getElementById('vCross') || g.parentElement || g;
  var availW=Math.max(120, (box.clientWidth || window.innerWidth || 360) - 40);
  var availH=Math.max(160, (window.innerHeight || 800) - 300);
  var byW=Math.floor((availW - (cols-1)*3) / cols);
  var byH=Math.floor((availH - ((D.cross.rows||1)-1)*3) / Math.max(1, D.cross.rows||1));
  var cell=Math.max(26, Math.min(byW, byH, 64));
  g.style.gridTemplateColumns='repeat('+cols+', '+cell+'px)';
  g.style.gridAutoRows=cell+'px';
  for(var r=0;r<D.cross.rows;r++) for(var c=0;c<D.cross.cols;c++){
    var d=document.createElement('div');
    var cell=CMAP[r+','+c];
    if(!cell){ d.className='ccell blank'; g.appendChild(d); continue; }
    d.className='ccell'+(cell.ok?' ok':'')+(S.csel&&S.csel.r===r&&S.csel.c===c?' sel':'');
    d.textContent=cell.ok?cell.ch:'';
    d.dataset.r=String(r); d.dataset.c=String(c);
    (function(rr,cc){ d.onclick=function(){ S.csel={r:rr,c:cc}; renderCross() } })(r,c);
    g.appendChild(d);
  }
  var box=$('cclues'); box.innerHTML='';
  D.words.forEach(function(w,i){
    var done = S.solved.indexOf(i)>=0;
    var el=document.createElement('span');
    el.className='clue'+(done?' done':'');
    var pl=(D.cross.placed||[]).find(function(x){return x.word===w.word});
    var dirLabel = pl ? (pl.dir==='v' ? 'رأسي' : 'أفقي') : '';
    el.textContent = (dirLabel ? dirLabel+' · ' : '') + (w.clue||('كلمة '+ar(i+1)));
    el.onclick=function(){
      var p=(D.cross.placed||[]).find(function(x){return x.word===w.word});
      if(p){ S.csel={r:p.r,c:p.c}; renderCross() }
    };
    box.appendChild(el);
  });
  var kb=$('ckeys'); kb.innerHTML='';
  var pool={};
  D.words.forEach(function(x){ Array.from(x.word).forEach(function(ch){ var nn=norm(ch); if(nn.trim()) pool[nn]=1 }) });
  Object.keys(pool).sort().forEach(function(ch){
    var b=document.createElement('button');
    b.type='button'; b.className='key'; b.textContent=ch;
    b.onclick=function(){ crossPick(ch) };
    kb.appendChild(b);
  });
  paintChips();
}
function crossPick(ch){
  if(S.done||!S.csel) return;
  var cell=CMAP[S.csel.r+','+S.csel.c];
  if(!cell||cell.ok) return;
  if(norm(ch)===norm(cell.ch)){
    cell.ok=true;
    var next=null;
    Object.keys(CMAP).forEach(function(k){ var v=CMAP[k]; if(!v.ok&&!next){ var p=k.split(','); next={r:+p[0],c:+p[1]} } });
    S.csel=next;
    checkCrossDone();
  } else {
    S.cwrong++;
    var el=document.querySelector('.ccell.sel');
    if(el){ el.style.background='#3a1720'; setTimeout(function(){ el.style.background='' },300) }
  }
  renderCross();
}
function checkCrossDone(){
  var all=Object.keys(CMAP).every(function(k){ return CMAP[k].ok });
  if(!all) return;
  S.solved = D.words.map(function(w,i){return i});
  finish(true);
}

/* ---------- النهاية ---------- */
function stars(ratio, wrong){ if(ratio>=0.9&&wrong<=1) return 3; if(ratio>=0.7) return 2; if(ratio>0) return 1; return 0; }
function finish(won){
  if(S.done) return; S.done=true;
  var solvedN = S.mode==='search' ? S.found.length : S.solved.length;
  var wrongCount = S.mode==='crossword' ? S.cwrong : S.wrong;
  var total = S.mode==='crossword' ? ((D.cross.placed||[]).length || D.words.length) : D.words.length;
  var ratio=solvedN/total;
  var st=stars(ratio,wrongCount);
  var score=Math.max(0, solvedN*100 - wrongCount*20);
  var result={
    type:'afaq-game-result', game:'words', gameTitle:D.title, mode:S.mode,
    student:D.student, score:score, correct:solvedN, total:total,
    durationMs:S.started?Date.now()-S.started:0, won:Boolean(won||solvedN===total), stars:st,
    wrongTries:wrongCount, perWord:D.words.map(function(w,i){
      return {word:w.word, clue:w.clue, ok: S.mode==='search' ? S.found.indexOf(i)>=0 : S.solved.indexOf(i)>=0,
              placed: S.mode==='crossword' ? (D.cross.placed||[]).some(function(p){return p.word===w.word}) : true};
    })
  };
  window.__AFAQ_RESULT__=result;
  if(D.resultMode==='parent'){ try{ if(window.parent&&window.parent!==window) window.parent.postMessage(result,'*') }catch(e){} }
  try{ if(window.AfaqGame&&typeof window.AfaqGame.onResult==='function') window.AfaqGame.onResult(result) }catch(e){}
  $('vSearch').hidden=true; $('vGuess').hidden=true; $('vCross').hidden=true; $('vEnd').hidden=false;
  $('eStars').textContent='★★★'.slice(0,st)+'☆☆☆'.slice(0,3-st);
  $('eTitle').textContent = won ? 'أحسنت!' : 'انتهت المحاولات';
  $('eSub').textContent = ar(solvedN)+' من '+ar(total)+' كلمات · '+ar(score)+' نقطة';
  var rep=$('eReport'); rep.innerHTML='';
  result.perWord.forEach(function(p){
    var li=document.createElement('li');
    li.innerHTML='<span></span><b></b>';
    li.querySelector('span').textContent=p.word;
    li.querySelector('b').textContent=p.ok?'✓':'✗';
    li.querySelector('b').style.color=p.ok?'#35d39a':'#ff6b6b';
    rep.appendChild(li);
  });
  paintChips();
}

function startMode(m){
  S.mode=m; S.started=Date.now(); S.done=false; S.found=[]; S.solved=[]; S.wrong=0; S.lives=D.lives;
  $('vStart').hidden=true; $('vEnd').hidden=true;
  $('vSearch').hidden=true; $('vGuess').hidden=true; $('vCross').hidden=true;
  if(m==='search'){ $('vSearch').hidden=false; renderGrid(); }
  else if(m==='crossword'){ $('vCross').hidden=false; crossInit(); renderCross(); }
  else { $('vGuess').hidden=false; startGuess(); }
  paintChips();
}

$('bSearch').onclick=function(){ startMode('search') };
$('bGuess').onclick=function(){ startMode('guess') };
$('bCross').onclick=function(){ startMode('crossword') };
$('bSkip').onclick=function(){ S.idx+=1; S.typed={}; if(S.idx>=D.words.length) finish(true); else renderGuess(); };
$('bAgain').onclick=function(){ location.reload() };

window.AfaqWords={
  start:startMode,
  pickCrossLetter:function(ch){ crossPick(ch) },
  selectCrossCell:function(r,c){ S.csel={r:r,c:c}; renderCross() },
  clickCell:function(r,c){ var e=cellAt(r,c); if(e) cellClick(e) },
  pickLetter:function(c){ var w=curWord(); if(!w) return; var letters=Array.from(w.word).map(norm); S.typed[c]=true; if(letters.indexOf(c)>=0){ var solved=letters.every(function(l){return !l.trim()||S.typed[l]}); if(solved){ S.solved.push(S.idx); S.idx+=1; S.typed={}; if(S.idx>=D.words.length) finish(true); else renderGuess(); } } else { S.wrong++; if(S.lives-S.wrong<=0) finish(false); else renderGuess(); } },
  skip:function(){ S.idx+=1; S.typed={}; if(S.idx>=D.words.length) finish(true); else renderGuess(); },
  finish:function(){ finish(true) },
  state:function(){ return {mode:S.mode, found:S.found.slice(), solved:S.solved.slice(), wrong:S.wrong, lives:S.lives, idx:S.idx, done:S.done}; },
  result:function(){ return window.__AFAQ_RESULT__||null }
};

$('vStart').hidden=false; $('vSearch').hidden=true; $('vGuess').hidden=true; $('vCross').hidden=true; $('vEnd').hidden=true;
// لو اللعبة اتبنت لوضع واحد، بندخل عليه على طول من غير شاشة اختيار
if(D.mode==='crossword'){ startMode('crossword'); }
else if(D.mode==='search'){ startMode('search'); }
else if(D.mode==='guess'){ startMode('guess'); }
paintChips();
})();
`;
