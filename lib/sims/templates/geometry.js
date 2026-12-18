// ===========================================================
// قالب «هندسة وقياس»: شكل بيتغيّر أبعاده، والمحيط/المساحة/الحجم
// بيتحسبوا قدام الطالب. الأرقام والوحدة من درس الكتاب، والشكل
// مرسوم بمقياس ثابت عشان الطالب يشوف المساحة بتكبر فعلًا.
// ===========================================================
import { esc, ar, shell, WHATIF_RUNTIME } from './kit.js';

const W = 720;
const H = 420;
const PAD = 60;

export function render(spec) {
  const shape = spec.shape || 'rect';
  const unit = spec.unit || 'سم';
  const dims = spec.dims || [
    { key: 'w', label: 'الطول', min: 1, max: 12, value: 6 },
    { key: 'h', label: 'العرض', min: 1, max: 12, value: 4 },
  ];

  const controls = `
    <p class="hint">${esc(spec.hint || 'غيّر الأبعاد وشوف المحيط والمساحة بيتغيّروا مع كل حركة.')}</p>
    ${dims
      .map(
        (d) => `<div class="ctrl">
          <div class="ctrl-top"><span class="ctrl-label">${esc(d.label)}</span><span class="ctrl-val" id="v-${esc(d.key)}">—</span></div>
          <input type="range" id="s-${esc(d.key)}" min="${d.min}" max="${d.max}" step="${d.step || 1}" value="${d.value}" aria-label="${esc(d.label)}">
        </div>`
      )
      .join('')}
    <div class="chips" style="margin-top:11px">
      <button type="button" class="chip on" id="gridBtn">شبكة الوحدات</button>
      <button type="button" class="chip" id="doubleBtn">ضاعف ${esc(dims[0] ? dims[0].label : 'الطول')}</button>
    </div>
  `;

  const scene = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="شكل هندسي بأبعاد متغيّرة">
    <g id="shapeG"></g>
    <g id="dimsG"></g>
    <text id="areaLabel" x="${W / 2}" y="${H - 16}" text-anchor="middle" font-family="system-ui,Tahoma,sans-serif"
      font-size="24" font-weight="800" fill="#A61E4D">—</text>
  </svg>
  <div style="padding:2px 10px 12px"><p class="src" id="formula" style="font-size:12.5px"></p></div>`;

  const meters = [
    { key: 'p', label: 'المحيط', value: '—' },
    { key: 'a', label: 'المساحة', value: '—' },
  ];

  const data = { shape, unit, dims: dims.map((d) => ({ key: d.key, label: d.label, min: d.min, max: d.max, step: d.step || 1, value: d.value })) };

  const runtime = `
  var st = { v: {}, grid: true };
  SIM.dims.forEach(function(d){ st.v[d.key] = Number(d.value); });

  function unitPx(){
    var maxDim = 1;
    SIM.dims.forEach(function(d){ maxDim = Math.max(maxDim, Number(d.max)); });
    if (SIM.shape === 'circle') maxDim = Math.max(maxDim, Number(SIM.dims[0].max) * 2);
    return Math.min((W - PAD * 2) / maxDim, (H - PAD * 2 - 40) / maxDim);
  }
  function fmt(n){
    var r = Math.round(n * 100) / 100;
    return ar(r);
  }

  function draw(){
    var u = unitPx();
    var g = $('shapeG'), d = $('dimsG');
    var html = '', dimHtml = '';
    var area = 0, per = 0, formula = '';

    if (SIM.shape === 'rect' || SIM.shape === 'square'){
      var w = st.v.w, h = SIM.shape === 'square' ? st.v.w : st.v.h;
      var pw = w * u, ph = h * u;
      var x = (W - pw) / 2, y = (H - ph) / 2 - 10;
      html += '<rect x="' + x + '" y="' + y + '" width="' + pw + '" height="' + ph + '" rx="6" fill="#6c4bd1" fill-opacity="0.16" stroke="#6c4bd1" stroke-width="4"/>';
      if (st.grid){
        for (var i = 1; i < w; i++) html += '<line x1="' + (x + i * u) + '" y1="' + y + '" x2="' + (x + i * u) + '" y2="' + (y + ph) + '" stroke="#E9A8C2" stroke-width="1.4" stroke-dasharray="4 4"/>';
        for (var j = 1; j < h; j++) html += '<line x1="' + x + '" y1="' + (y + j * u) + '" x2="' + (x + pw) + '" y2="' + (y + j * u) + '" stroke="#E9A8C2" stroke-width="1.4" stroke-dasharray="4 4"/>';
      }
      dimHtml += '<text x="' + (x + pw / 2) + '" y="' + (y - 14) + '" text-anchor="middle" font-family="system-ui,Tahoma,sans-serif" font-size="22" font-weight="800" fill="#A61E4D">' + ar(w) + ' ' + SIM.unit + '</text>';
      dimHtml += '<text x="' + (x - 14) + '" y="' + (y + ph / 2) + '" text-anchor="end" font-family="system-ui,Tahoma,sans-serif" font-size="22" font-weight="800" fill="#A61E4D">' + ar(h) + ' ' + SIM.unit + '</text>';
      area = w * h;
      per = 2 * (w + h);
      formula = 'قانون المساحة: الطول × العرض   ·   قانون المحيط: ٢ × (الطول + العرض)';
    } else if (SIM.shape === 'triangle'){
      var b = st.v.b, hh = st.v.h;
      var bw = b * u, bh = hh * u;
      var cx = W / 2, top = (H - bh) / 2 - 10, baseY = top + bh;
      html += '<polygon points="' + (cx - bw / 2) + ',' + baseY + ' ' + (cx + bw / 2) + ',' + baseY + ' ' + cx + ',' + top + '" fill="#6c4bd1" fill-opacity="0.16" stroke="#6c4bd1" stroke-width="4"/>';
      html += '<line x1="' + cx + '" y1="' + top + '" x2="' + cx + '" y2="' + baseY + '" stroke="#e2699f" stroke-width="3" stroke-dasharray="8 6"/>';
      dimHtml += '<text x="' + cx + '" y="' + (baseY + 28) + '" text-anchor="middle" font-family="system-ui,Tahoma,sans-serif" font-size="22" font-weight="800" fill="#A61E4D">القاعدة ' + ar(b) + ' ' + SIM.unit + '</text>';
      dimHtml += '<text x="' + (cx + 10) + '" y="' + (top + bh / 2) + '" font-family="system-ui,Tahoma,sans-serif" font-size="22" font-weight="800" fill="#A61E4D">الارتفاع ' + ar(hh) + ' ' + SIM.unit + '</text>';
      area = b * hh / 2;
      per = 0;
      formula = 'قانون المساحة: (القاعدة × الارتفاع) ÷ ٢';
    } else if (SIM.shape === 'circle'){
      var r = st.v.r;
      var rr = r * u;
      html += '<circle cx="' + (W / 2) + '" cy="' + (H / 2 - 10) + '" r="' + rr + '" fill="#6c4bd1" fill-opacity="0.16" stroke="#6c4bd1" stroke-width="4"/>';
      html += '<line x1="' + (W / 2) + '" y1="' + (H / 2 - 10) + '" x2="' + (W / 2 + rr) + '" y2="' + (H / 2 - 10) + '" stroke="#e2699f" stroke-width="3"/>';
      dimHtml += '<text x="' + (W / 2 + rr / 2) + '" y="' + (H / 2 - 20) + '" text-anchor="middle" font-family="system-ui,Tahoma,sans-serif" font-size="22" font-weight="800" fill="#A61E4D">نق = ' + ar(r) + ' ' + SIM.unit + '</text>';
      area = Math.PI * r * r;
      per = 2 * Math.PI * r;
      formula = 'قانون المساحة: π × نق²   ·   قانون المحيط: ٢ × π × نق';
    }

    g.innerHTML = html;
    d.innerHTML = dimHtml;
    $('areaLabel').textContent = fmt(area) + ' ' + SIM.unit + '²';

    setMeter('p', per ? fmt(per) + ' ' + SIM.unit : '—');
    setMeter('a', fmt(area) + ' ' + SIM.unit + '²');
    $('formula').textContent = formula;
    SIM.dims.forEach(function(dim){ var el = $('v-' + dim.key); if (el) el.textContent = ar(st.v[dim.key]) + ' ' + SIM.unit; });
    setNow(SIM.title, '', SIM.about || '');
  }

  SIM.dims.forEach(function(dim){
    var el = $('s-' + dim.key);
    if (!el) return;
    el.addEventListener('input', function(e){ st.v[dim.key] = Number(e.target.value); draw(); });
  });
  if ($('gridBtn')) $('gridBtn').addEventListener('click', function(){
    st.grid = !st.grid;
    $('gridBtn').classList.toggle('on', st.grid);
    draw();
  });
  if ($('doubleBtn')) $('doubleBtn').addEventListener('click', function(){
    var k = SIM.dims[0].key, dim = SIM.dims[0];
    st.v[k] = Math.min(Number(dim.max), st.v[k] * 2);
    $('s-' + k).value = st.v[k];
    draw();
    setNow('ضاعفنا ' + dim.label, '', 'لاحظ: المساحة بتكبر أكتر من الضعف لما بعد واحد بس يتضاعف.');
  });

  draw();
  if (SIM.quiz && SIM.quiz.length) Quiz($('quizSlot'), SIM.quiz);
  ${WHATIF_RUNTIME}
  `;

  return shell({
    title: spec.title,
    subtitle: spec.subtitle || '',
    subject: spec.subject,
    grades: spec.gradesText,
    lesson: spec.lesson,
    page: spec.page,
    about: spec.about,
    scene,
    actions: '',
    controlsTitle: spec.controlsTitle || 'الأبعاد',
    controls,
    meters,
    whatif: spec.whatif,
    teach: spec.teach,
    footer: spec.footer || 'محاكاة تعليمية مبسّطة — كل مربع صغير في الشبكة = وحدة مربعة واحدة.',
    source: spec.source,
    data: { ...data, about: spec.about || '', title: spec.title },
    runtime,
  });
}
