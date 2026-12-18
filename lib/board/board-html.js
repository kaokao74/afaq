// ===========================================================
// سبورة المعلم: ملف HTML مستقل تمامًا (مفيش أي طلب إنترنت)،
// بتشتغل باللمس والماوس، وبتتحفظ محليًا في المتصفح على طول.
// البيانات في window.__BOARD__ والدوال معروضة على window.AfaqBoard.
// ===========================================================

export const BOARD_COLORS = ['#1B1B1F', '#B93263', '#0E7C7B', '#1F5FBF', '#C97A00', '#0B6B3A'];
export const BOARD_SIZES = [3, 6, 12];
export const BOARD_TOOLS = [
  { key: 'pen', label: 'قلم' },
  { key: 'eraser', label: 'ممحاة' },
  { key: 'line', label: 'خط' },
  { key: 'arrow', label: 'سهم' },
  { key: 'rect', label: 'مستطيل' },
  { key: 'circle', label: 'دايرة' },
  { key: 'text', label: 'كتابة' },
];
export const BOARD_W = 1600;
export const BOARD_H = 1000;

export function boardKey(lesson) {
  const raw = String(lesson || '').trim();
  if (!raw) return 'afaq-board:default';
  const slug = raw.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  return `afaq-board:${slug || 'default'}`;
}

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function buildBoardHtml(spec = {}, meta = {}) {
  const title = String(spec.title || meta.lesson || 'سبورة الدرس').trim();
  const key = boardKey(spec.lesson || meta.lesson || title);
  const subtitle = [meta.subject, meta.grade, meta.lesson].filter(Boolean).join(' · ');
  const data = {
    title,
    key,
    lesson: String(spec.lesson || meta.lesson || ''),
    colors: BOARD_COLORS,
    sizes: BOARD_SIZES,
    tools: BOARD_TOOLS,
    w: BOARD_W,
    h: BOARD_H,
  };
  const json = JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');

  return `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
:root{--bg:#FDF5F8;--ink:#1B1B1F;--accent:#D6336C;--line:#F7C6D9;--muted:#8A6070}
html,body{height:100%;background:var(--bg);color:var(--ink);font-family:'Noto Sans Arabic','Segoe UI',Tahoma,sans-serif;overflow:hidden}
.wrap{height:100dvh;display:flex;flex-direction:column;gap:6px;padding:8px}
.top{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.brand{font-weight:800;color:var(--accent);font-size:clamp(14px,2vmin,22px);min-width:0}
.brand small{display:block;font-weight:600;color:var(--muted);font-size:clamp(9px,1.2vmin,13px)}
.bar{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.bar--actions{margin-inline-start:auto}
.btn{border:1px solid var(--line);background:#fff;border-radius:10px;padding:9px 13px;font:inherit;font-size:14px;font-weight:700;cursor:pointer;color:#5A3A48;min-height:44px;line-height:1.2}
.btn:hover{background:#FFF6FA}
.btn.on{background:var(--accent);border-color:var(--accent);color:#fff}
.btn--more{color:var(--accent);border-style:dashed}
.shapes{display:none}
.shapes.on{display:flex}
.dot{width:32px;height:32px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px var(--line);cursor:pointer}
.dot.on{box-shadow:0 0 0 3px var(--accent)}
.size{min-width:42px}
.stage{position:relative;flex:1;min-height:0;background:#fff;border:1px solid var(--line);border-radius:14px;overflow:hidden;touch-action:none}
canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:crosshair}
#txt{position:absolute;display:none;border:2px dashed var(--accent);border-radius:6px;padding:4px 6px;font:inherit;font-size:20px;background:#fff;color:var(--ink);min-width:120px}
.hint{color:var(--muted);font-size:11px;text-align:center}
.badge{font-size:11px;color:var(--muted)}
</style></head>
<body>
<div class="wrap">
  <div class="top">
    <div class="brand">${esc(title)}${subtitle ? `<small>${esc(subtitle)}</small>` : ''}</div>
  </div>
  <div class="bar">
    <div class="bar" id="tools"></div>
    <div class="bar shapes" id="shapes"></div>
    <button class="btn btn--more" id="bMore" type="button" aria-expanded="false">أشكال ▾</button>
    <div class="bar" id="colors"></div>
    <div class="bar" id="sizes"></div>
    <div class="bar bar--actions">
      <button class="btn" id="bUndo" type="button">تراجع</button>
      <button class="btn" id="bRedo" type="button">إعادة</button>
      <button class="btn" id="bClear" type="button">مسح</button>
      <button class="btn" id="bPng" type="button">صورة</button>
      <span class="badge" id="stat">—</span>
    </div>
  </div>
  <div class="stage" id="stage">
    <canvas id="cv"></canvas>
    <input id="txt" type="text" dir="rtl" autocomplete="off">
  </div>
  <div class="hint">بترسم باللمس أو الماوس · الحفظ تلقائي · زرار «كبّر السبورة» فوق بيخليها بطول الشاشة</div>
</div>
<script>window.__BOARD__ = ${json};</script>
<script>
(function(){
  var D = window.__BOARD__;
  var cv = document.getElementById('cv');
  var stage = document.getElementById('stage');
  var ctx = cv.getContext('2d');
  var txt = document.getElementById('txt');
  var stat = document.getElementById('stat');

  var state = { tool: 'pen', color: D.colors[0], size: D.sizes[1], strokes: [], redo: [], drawing: null };

  function setCanvasSize(){
    var r = stage.getBoundingClientRect();
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.max(1, Math.round(r.width * dpr));
    cv.height = Math.max(1, Math.round(r.height * dpr));
    var sx = cv.width / D.w, sy = cv.height / D.h;
    ctx.setTransform(sx, 0, 0, sy, 0, 0);
    redraw();
  }

  function pos(e){
    var r = cv.getBoundingClientRect();
    return [Math.round((e.clientX - r.left) / r.width * D.w), Math.round((e.clientY - r.top) / r.height * D.h)];
  }

  function drawStroke(s){
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.lineWidth = s.size;
    ctx.strokeStyle = s.tool === 'eraser' ? '#FFFFFF' : s.color;
    ctx.fillStyle = s.tool === 'eraser' ? '#FFFFFF' : s.color;
    if (s.tool === 'text'){
      ctx.font = 'bold ' + Math.round(s.size * 5 + 10) + 'px "Noto Sans Arabic","Segoe UI",Tahoma,sans-serif';
      ctx.textBaseline = 'top'; ctx.direction = 'rtl';
      // الكتابة بتتمدد ناحية المساحة الفاضية: يمين النص لو دوست في الشمال
      ctx.textAlign = s.points[0][0] > D.w * 0.45 ? 'right' : 'left';
      ctx.fillText(s.text || '', s.points[0][0], s.points[0][1]);
    } else if (s.tool === 'rect' || s.tool === 'circle' || s.tool === 'line' || s.tool === 'arrow'){
      var a = s.points[0], b = s.points[s.points.length - 1];
      if (s.tool === 'rect'){ ctx.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); }
      else if (s.tool === 'circle'){
        var rx = Math.abs(b[0] - a[0]) / 2, ry = Math.abs(b[1] - a[1]) / 2;
        ctx.beginPath(); ctx.ellipse(a[0] + (b[0] - a[0]) / 2, a[1] + (b[1] - a[1]) / 2, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
        if (s.tool === 'arrow'){
          var ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
          var head = Math.max(10, s.size * 3);
          ctx.beginPath();
          ctx.moveTo(b[0], b[1]); ctx.lineTo(b[0] - head * Math.cos(ang - 0.4), b[1] - head * Math.sin(ang - 0.4));
          ctx.moveTo(b[0], b[1]); ctx.lineTo(b[0] - head * Math.cos(ang + 0.4), b[1] - head * Math.sin(ang + 0.4));
          ctx.stroke();
        }
      }
    } else {
      var pts = s.points;
      if (!pts.length) return;
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      if (pts.length === 1) ctx.lineTo(pts[0][0] + 1, pts[0][1] + 1);
      ctx.stroke();
    }
    ctx.restore();
  }

  function redraw(){
    ctx.clearRect(0, 0, D.w, D.h);
    for (var i = 0; i < state.strokes.length; i++) drawStroke(state.strokes[i]);
    stat.textContent = state.strokes.length ? (state.strokes.length + ' عنصر') : 'السبورة فاضية';
  }

  function save(){
    try { localStorage.setItem(D.key, JSON.stringify({ v: 1, at: Date.now(), w: D.w, h: D.h, strokes: state.strokes })); return true; }
    catch (e) { return false; }
  }

  function load(){
    try {
      var raw = localStorage.getItem(D.key);
      if (!raw) return 0;
      var obj = JSON.parse(raw);
      state.strokes = Array.isArray(obj.strokes) ? obj.strokes : [];
      return state.strokes.length;
    } catch (e) { state.strokes = []; return 0; }
  }

  function addStroke(s){
    if (!s || !s.points || !s.points.length) return false;
    state.strokes.push(s); state.redo = [];
    redraw(); save();
    return true;
  }

  function down(e){
    if (e.button && e.button !== 0) return;
    if (cv.setPointerCapture) { try { cv.setPointerCapture(e.pointerId); } catch (err) {} }
    var p = pos(e);
    if (state.tool === 'text'){ openText(p); return; }
    state.drawing = { tool: state.tool, color: state.color, size: state.size, points: [p] };
    redraw(); drawStroke(state.drawing);
  }
  function move(e){
    if (!state.drawing) return;
    var p = pos(e);
    if (state.drawing.tool === 'pen' || state.drawing.tool === 'eraser') state.drawing.points.push(p);
    else state.drawing.points[1] = p;
    redraw(); drawStroke(state.drawing);
  }
  function up(){
    if (!state.drawing) return;
    var s = state.drawing;
    state.drawing = null;
    if (s.points.length === 1) s.points.push([s.points[0][0] + 1, s.points[0][1] + 1]);
    addStroke(s);
  }

  cv.addEventListener('pointerdown', down);
  cv.addEventListener('pointermove', move);
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', function(){ if (state.drawing) up(); });

  function openText(p){
    txt.style.display = 'block';
    var r = cv.getBoundingClientRect();
    txt.style.left = Math.max(4, p[0] / D.w * r.width) + 'px';
    txt.style.top = Math.max(4, p[1] / D.h * r.height) + 'px';
    txt.dataset.x = p[0]; txt.dataset.y = p[1];
    txt.value = ''; txt.focus();
  }
  txt.addEventListener('keydown', function(e){
    if (e.key === 'Enter'){
      var v = txt.value.trim();
      var x = Number(txt.dataset.x) || 0, y = Number(txt.dataset.y) || 0;
      txt.style.display = 'none';
      if (v) addStroke({ tool: 'text', color: state.color, size: state.size, points: [[x, y]], text: v });
      txt.value = '';
    } else if (e.key === 'Escape'){ txt.style.display = 'none'; txt.value = ''; }
  });

  var PRIMARY_TOOLS = ['pen', 'eraser', 'text'];

  function pickTool(key, label){
    state.tool = key;
    var all = document.querySelectorAll('[data-tool]');
    Array.prototype.forEach.call(all, function(c){ c.classList.toggle('on', c.dataset.tool === key); });
    cv.style.cursor = key === 'text' ? 'text' : 'crosshair';
    var more = document.getElementById('bMore');
    if (more) more.textContent = PRIMARY_TOOLS.indexOf(key) >= 0 ? 'أشكال ▾' : (label || 'أشكال') + ' ▾';
  }

  function toolButton(t, box){
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'btn' + (state.tool === t.key ? ' on' : '');
    b.textContent = t.label; b.dataset.tool = t.key;
    b.onclick = function(){
      pickTool(t.key, t.label);
      if (PRIMARY_TOOLS.indexOf(t.key) < 0) {
        var shapes = document.getElementById('shapes');
        var more = document.getElementById('bMore');
        if (shapes) shapes.classList.remove('on');
        if (more) more.setAttribute('aria-expanded', 'false');
      }
    };
    box.appendChild(b);
  }

  function buildBar(){
    var tools = document.getElementById('tools');
    var shapes = document.getElementById('shapes');
    D.tools.forEach(function(t){
      if (PRIMARY_TOOLS.indexOf(t.key) >= 0) toolButton(t, tools);
      else toolButton(t, shapes);
    });
    var more = document.getElementById('bMore');
    more.onclick = function(){
      var open = shapes.classList.toggle('on');
      more.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    var colors = document.getElementById('colors');
    D.colors.forEach(function(c){
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'dot' + (c === state.color ? ' on' : '');
      b.style.background = c; b.dataset.color = c;
      b.onclick = function(){
        state.color = c;
        Array.prototype.forEach.call(colors.children, function(x){ x.classList.toggle('on', x.dataset.color === c); });
      };
      colors.appendChild(b);
    });
    var sizes = document.getElementById('sizes');
    D.sizes.forEach(function(s, i){
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'btn size' + (s === state.size ? ' on' : '');
      b.textContent = ['رفيع', 'وسط', 'عريض'][i] || String(s);
      b.dataset.size = String(s);
      b.onclick = function(){
        state.size = s;
        Array.prototype.forEach.call(sizes.children, function(x){ x.classList.toggle('on', Number(x.dataset.size) === s); });
      };
      sizes.appendChild(b);
    });
  }

  document.getElementById('bUndo').onclick = function(){
    if (!state.strokes.length) return;
    state.redo.push(state.strokes.pop()); redraw(); save();
  };
  document.getElementById('bRedo').onclick = function(){
    if (!state.redo.length) return;
    state.strokes.push(state.redo.pop()); redraw(); save();
  };
  document.getElementById('bClear').onclick = function(){
    if (!state.strokes.length) return;
    if (!window.confirm('تمسح السبورة كلها؟')) return;
    state.redo = state.strokes.slice(); state.strokes = [];
    redraw(); save();
  };
  document.getElementById('bPng').onclick = function(){
    var a = document.createElement('a');
    a.download = (D.title || 'board') + '.png';
    a.href = cv.toDataURL('image/png');
    a.click();
  };

  window.addEventListener('resize', setCanvasSize);
  buildBar();
  var had = load();
  setCanvasSize();
  if (had) stat.textContent = had + ' عنصر محفوظ';

  window.AfaqBoard = {
    addStroke: addStroke, save: save, load: load,
    strokes: function(){ return state.strokes.slice(); },
    clear: function(){ state.strokes = []; state.redo = []; redraw(); save(); },
    setTool: function(t){ state.tool = t; },
    setColor: function(c){ state.color = c; },
    setSize: function(s){ state.size = s; },
    png: function(){ return cv.toDataURL('image/png'); },
    key: D.key
  };
})();
</script>
</body></html>`;
}
