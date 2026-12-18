import { buildCardsHtml } from './games/cards-html.js';
import { buildEscapeHtml } from './games/escape-html.js';
import { gameToEscape } from './games/escape-adapter.js';
import { buildShowHtml } from './games/gameshow-html.js';
import { gameToShow } from './games/gameshow-adapter.js';
import { buildWordsHtml } from './games/words-html.js';
import { wordsFromGame } from './games/words-adapter.js';
// ===========================================================
// بناة لعبة HTML مستقلة تمامًا: CSS و JS جواها، مفيش أي طلب إنترنت
// عشان تشتغل على بروجيكتور الفصل من غير نت
// ===========================================================

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

const STYLE = `
*{margin:0;padding:0;box-sizing:border-box}
html{direction:rtl}
body{font-family:'Segoe UI',Tahoma,'Arial',sans-serif;background:#FFF6F9;color:#2A1B22;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px}
.wrap{width:100%;max-width:900px}
.top{display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;gap:12px;flex-wrap:wrap}
.title{font-size:22px;font-weight:800;color:#B93263}
.chip{background:#FCE3EC;color:#B93263;font-size:14px;padding:8px 14px;border-radius:999px}
.score{font-weight:800;color:#B93263;font-size:18px}
.bar{height:10px;background:#F3DCE5;border-radius:99px;overflow:hidden;margin-bottom:26px}
.bar>i{display:block;height:100%;background:#E24E7F;width:0;transition:width .3s}
.q{font-size:30px;line-height:1.7;font-weight:700;margin-bottom:26px;color:#2A1B22}
.opts{display:flex;flex-direction:column;gap:14px}
.opt{background:#fff;color:#2A1B22;border:2px solid transparent;border-radius:18px;padding:20px 22px;font-size:22px;text-align:right;box-shadow:0 8px 24px rgba(190,60,105,.08);transition:.15s}
.opt:hover{border-color:#E24E7F}
.opt.right{border-color:#12B76A;background:#ECFDF3}
.opt.wrong{border-color:#F04438;background:#FDECEC}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.mitem{background:#fff;color:#2A1B22;border-radius:16px;padding:18px;font-size:19px;box-shadow:0 8px 24px rgba(190,60,105,.08);border:2px solid transparent}
.mitem.sel{border-color:#E24E7F;background:#FFF0F5}
.mitem.done{opacity:.45;pointer-events:none}
.end{background:#fff;border-radius:24px;padding:40px;text-align:center;box-shadow:0 8px 24px rgba(190,60,105,.08)}
.end h2{font-size:28px;color:#B93263;margin-bottom:10px}
.end p{font-size:20px;margin-bottom:22px;color:#2A1B22}
button{font-family:inherit;cursor:pointer;border:none;background:#E24E7F;color:#fff;font-size:20px;font-weight:700;padding:16px 30px;border-radius:16px}
button.ghost{background:#FCE3EC;color:#B93263}
.hint{font-size:15px;color:#8A6B77;margin-top:14px}
@media(max-width:640px){.q{font-size:22px}.opt{font-size:17px;padding:16px}.grid{grid-template-columns:1fr}.mitem{font-size:16px}}
`;

const SCRIPT = `
// كل نص جاي من الموديل بيتعرض كنص، مش HTML
function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
const data = window.__GAME__;
let i = 0, score = 0, answered = false;
const wrap = document.getElementById('app');
function render() {
  if (data.type === 'match') return renderMatch();
  if (i >= data.questions.length) return renderEnd();
  const q = data.questions[i];
  answered = false;
  wrap.innerHTML = '<div class="top"><span class="chip">سؤال ' + (i+1) + ' من ' + data.questions.length + '</span>'
    + '<span class="score">النقاط: ' + score + '</span></div>'
    + '<div class="bar"><i style="width:' + ((i)/data.questions.length*100) + '%"></i></div>'
    + '<div class="q">' + esc(q.text || q.q) + '</div>'
    + '<div class="opts" id="opts"></div>'
    + '<div class="hint" id="hint"></div>';
  const box = document.getElementById('opts');
  q.options.forEach(function (opt, idx) {
    const b = document.createElement('button');
    b.className = 'opt';
    b.textContent = opt;
    b.onclick = function () {
      if (answered) return;
      answered = true;
      const right = idx === q.answer;
      const pts = Number(q.points) > 0 ? Number(q.points) : 10;
      if (right) { score += pts; b.classList.add('right'); }
      else {
        b.classList.add('wrong');
        box.children[q.answer].classList.add('right');
      }
      document.getElementById('hint').textContent = (right ? 'صح كده' : 'الإجابة الصح مضوّية بالأخضر')
        + (q.why ? ' — ' + q.why : '');
      const next = document.createElement('button');
      next.textContent = i === data.questions.length - 1 ? 'النتيجة' : 'السؤال اللي بعده';
      next.style.marginTop = '18px';
      next.onclick = function () { i++; render(); };
      wrap.appendChild(next);
    };
    box.appendChild(b);
  });
}
function renderEnd() {
  const total = data.questions.reduce(function (s, q) { return s + (Number(q.points) > 0 ? Number(q.points) : 10); }, 0);
  wrap.innerHTML = '<div class="end"><h2>خلصت اللعبة</h2><p>نتيجتك: ' + score + ' من ' + total + '</p>'
    + '<button onclick="location.reload()">العب تاني</button></div>';
}
function renderMatch() {
  const pairs = data.pairs;
  const left = pairs.map(function (p, idx) { return { t: p.left, k: idx }; });
  const right = pairs.map(function (p, idx) { return { t: p.right, k: idx }; });
  for (let j = right.length - 1; j > 0; j--) { const r = Math.floor(Math.random()*(j+1)); const tmp = right[j]; right[j] = right[r]; right[r] = tmp; }
  let sel = null, matched = 0;
  wrap.innerHTML = '<div class="top"><span class="chip">وصّل كل مصطلح بتعريفه</span><span class="score">النقاط: ' + score + '</span></div>'
    + '<div class="grid"><div id="colL"></div><div id="colR"></div></div><div class="hint" id="hint"></div>';
  const cl = document.getElementById('colL'), cr = document.getElementById('colR');
  function make(item, side) {
    const d = document.createElement('div');
    d.className = 'mitem'; d.textContent = item.t; d.dataset.k = item.k;
    d.onclick = function () {
      if (d.classList.contains('done')) return;
      if (!sel) { sel = { el: d, k: item.k, side: side }; d.classList.add('sel'); return; }
      if (sel.side === side) { sel.el.classList.remove('sel'); sel = { el: d, k: item.k, side: side }; d.classList.add('sel'); return; }
      if (sel.k === item.k) {
        score += 10; matched++;
        sel.el.classList.add('done'); d.classList.add('done');
        sel = null;
        if (matched === pairs.length) {
          const b = document.createElement('button');
          b.textContent = 'خلصت — شوف النتيجة';
          b.style.marginTop = '20px';
          b.onclick = function () {
            wrap.innerHTML = '<div class="end"><h2>تمام! وصلت كل حاجة</h2><p>نتيجتك: ' + score + ' نقطة</p><button onclick="location.reload()">العب تاني</button></div>';
          };
          wrap.appendChild(b);
        }
      } else {
        sel.el.classList.remove('sel');
        d.classList.add('wrong');
        setTimeout(function () { d.classList.remove('wrong'); }, 500);
        sel = null;
      }
    };
    return d;
  }
  left.forEach(function (x) { cl.appendChild(make(x, 'L')); });
  right.forEach(function (x) { cr.appendChild(make(x, 'R')); });
}
render();
`;

// بناية الـHTML: بنحط بيانات اللعبة في JSON آمن
export function buildGameHtml(game, meta = {}) {
  // عائلة الكروت ليها بانيها المستقل (لوحة بمستويات ونقط وفرق)
  if (game && game.mechanic === 'cards') return buildCardsHtml(game, meta);
  if (game && game.mechanic === 'words') {
    const { spec } = wordsFromGame(game, meta, game.settings || {});
    return buildWordsHtml(spec, meta);
  }
  if (game && game.mechanic === 'quiz') {
    const { spec } = gameToShow(game, meta, game.settings || {});
    return buildShowHtml(spec, meta);
  }
  if (game && game.mechanic === 'escape') {
    const { spec } = gameToEscape(game, meta, game.settings || {});
    return buildEscapeHtml(spec, meta);
  }
  const safe = {
    title: String(game.title || 'لعبة'),
    type: game.type === 'match' ? 'match' : 'mcq',
    questions: (game.questions || []).map((q) => {
      const opts = (q.options || []).map(String);
      // الإجابة ممكن تيجي نص أو رقم — بنحوّلها لرقم الاختيار الصح
      const byText = opts.findIndex((o) => o === String(q.answer ?? '').trim());
      const n = Number(q.answer);
      return {
        q: String(q.text || q.q || ''),
        options: opts,
        answer: byText >= 0 ? byText : (Number.isFinite(n) ? n : 0),
      };
    }),
    pairs: (game.pairs || []).map((p) => ({ left: String(p.left || ''), right: String(p.right || '') })),
  };
  const json = JSON.stringify(safe).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
  return `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(safe.title)}</title><style>${STYLE}</style></head>
<body><div class="wrap"><div class="title" style="margin-bottom:16px">${esc(safe.title)}</div>
<div id="app"></div>
${meta.subject ? `<div class="hint">${esc(meta.subject)} — ${esc(meta.grade || '')}</div>` : ''}
</div>
<script>window.__GAME__ = ${json};${SCRIPT}</script></body></html>`;
}
