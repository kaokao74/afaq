// ===========================================================
// قالب «تمثيل بياني»: أعمدة أو نقاط على مستوى.
//   bar  = بيانات بتتغيّر والوسط والوسيط والمنوال والمدى بيتحسبوا
//   line = متغير مستقل ومتغير تابع، والطالب بيغيّر المدخل ويشوف
//          المخرج على الرسم والجدول
// الأرقام كلها من درس الكتاب، والحساب بيتعمل هنا مش مخزّن.
// ===========================================================
import { esc, ar, shell, WHATIF_RUNTIME } from './kit.js';

const W = 720;
const H = 430;
const PAD = { l: 60, r: 26, t: 30, b: 58 };

export function render(spec) {
  const mode = spec.mode || 'bar';
  const unit = spec.unit || '';

  const controls =
    mode === 'line'
      ? `<p class="hint">${esc(spec.hint || 'حرّك المتغير المستقل وشوف المتغير التابع بيتغير معاه.')}</p>
         <div class="ctrl">
           <div class="ctrl-top"><span class="ctrl-label">${esc(spec.xLabel || 'المتغير المستقل')}</span><span class="ctrl-val" id="v-x">—</span></div>
           <input type="range" id="s-x" min="${spec.xMin ?? 0}" max="${spec.xMax ?? 10}" step="${spec.xStep ?? 1}" value="${spec.x0 ?? 0}" aria-label="${esc(spec.xLabel || 'المتغير المستقل')}">
         </div>
         <p class="hint" id="eqHint" style="margin-top:10px"></p>`
      : `<p class="hint">${esc(spec.hint || 'غيّر الأرقام وشوف الوسط والوسيط والمنوال والمدى بيتغيّروا.')}</p>
         ${(spec.data || [])
           .map(
             (d, i) => `<div class="ctrl">
               <div class="ctrl-top"><span class="ctrl-label">${esc(d.label)}</span><span class="ctrl-val" id="v-d${i}">—</span></div>
               <input type="range" id="s-d${i}" min="${d.min ?? 0}" max="${d.max ?? 20}" step="${d.step ?? 1}" value="${d.value ?? 0}" aria-label="${esc(d.label)}">
             </div>`
           )
           .join('')}`;

  const scene = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="رسم بياني للبيانات">
    <g id="axes"></g>
    <g id="bars"></g>
    <g id="extra"></g>
  </svg>`;

  const meters =
    mode === 'line'
      ? [
          { key: 'x', label: spec.xLabel || 'المتغير المستقل', value: '—' },
          { key: 'y', label: spec.yLabel || 'المتغير التابع', value: '—' },
          { key: 'rel', label: 'العلاقة', value: '—', wide: true },
        ]
      : [
          { key: 'mean', label: 'الوسط الحسابي', value: '—' },
          { key: 'median', label: 'الوسيط', value: '—' },
          { key: 'mode', label: 'المنوال', value: '—' },
          { key: 'range', label: 'المدى', value: '—' },
          { key: 'sum', label: 'مجموع القيم', value: '—', wide: true },
        ];

  const data = {
    mode,
    unit,
    data: (spec.data || []).map((d) => ({ label: d.label, value: Number(d.value ?? 0), min: d.min ?? 0, max: d.max ?? 20, step: d.step ?? 1 })),
    points: spec.points || [],
    formula: spec.formula || '',
    xLabel: spec.xLabel || 'المتغير المستقل',
    yLabel: spec.yLabel || 'المتغير التابع',
    xMin: spec.xMin ?? 0,
    xMax: spec.xMax ?? 10,
    xStep: spec.xStep ?? 1,
    x0: spec.x0 ?? 0,
    maxY: spec.maxY || 0,
  };

  const runtime = `
  var st = { v: (SIM.data || []).map(function(d){ return Number(d.value); }), x: Number(SIM.x0) };

  function fmt(n){
    var r = Math.round(n * 100) / 100;
    return ar(r);
  }

  function drawBar(){
    var vals = st.v.slice();
    var maxV = SIM.maxY || Math.max.apply(null, vals.concat([1]));
    var n = vals.length;
    var plotW = ${W} - ${PAD.l} - ${PAD.r};
    var plotH = ${H} - ${PAD.t} - ${PAD.b};
    var bw = Math.min(72, plotW / Math.max(1, n) - 14);
    var axes = '', bars = '', extra = '';

    // المحور الرأسي: ٤ خطوط
    for (var t = 0; t <= 4; t++){
      var y = ${PAD.t} + plotH - (plotH * t / 4);
      var v = Math.round(maxV * t / 4);
      axes += '<line x1="' + ${PAD.l} + '" y1="' + y + '" x2="' + (${W} - ${PAD.r}) + '" y2="' + y + '" stroke="#F7E1EA" stroke-width="2"/>';
      axes += '<text x="' + (${PAD.l} - 8) + '" y="' + (y + 6) + '" text-anchor="end" font-family="system-ui,Tahoma,sans-serif" font-size="18" font-weight="700" fill="#8e7f89">' + ar(v) + '</text>';
    }
    axes += '<line x1="' + ${PAD.l} + '" y1="' + (${PAD.t} + plotH) + '" x2="' + (${W} - ${PAD.r}) + '" y2="' + (${PAD.t} + plotH) + '" stroke="#F0C3D6" stroke-width="3"/>';

    for (var i = 0; i < n; i++){
      var h = plotH * (vals[i] / maxV);
      var x = ${PAD.l} + 14 + i * ((plotW - 20) / n);
      var yTop = ${PAD.t} + plotH - h;
      bars += '<rect x="' + x + '" y="' + yTop + '" width="' + bw + '" height="' + Math.max(2, h) + '" rx="8" fill="#6c4bd1" fill-opacity="0.75"/>';
      bars += '<text x="' + (x + bw / 2) + '" y="' + (yTop - 8) + '" text-anchor="middle" font-family="system-ui,Tahoma,sans-serif" font-size="20" font-weight="800" fill="#5334b6">' + ar(vals[i]) + '</text>';
      bars += '<text x="' + (x + bw / 2) + '" y="' + (${PAD.t} + plotH + 26) + '" text-anchor="middle" font-family="system-ui,Tahoma,sans-serif" font-size="17" font-weight="700" fill="#8e7f89">' + SIM.data[i].label + '</text>';
    }

    var sum = vals.reduce(function(a, b){ return a + b; }, 0);
    var mean = n ? sum / n : 0;
    var sorted = vals.slice().sort(function(a, b){ return a - b; });
    var median = n ? (n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2) : 0;
    var counts = {}, mode = '—', best = 0;
    sorted.forEach(function(v){ counts[v] = (counts[v] || 0) + 1; });
    Object.keys(counts).forEach(function(k){ if (counts[k] > best){ best = counts[k]; mode = Number(k); } });
    if (best <= 1) mode = 'مفيش منوال';
    var range = n ? sorted[n - 1] - sorted[0] : 0;

    var meanY = ${PAD.t} + plotH - plotH * (mean / maxV);
    extra = '<line x1="' + ${PAD.l} + '" y1="' + meanY + '" x2="' + (${W} - ${PAD.r}) + '" y2="' + meanY + '" stroke="#e2699f" stroke-width="3" stroke-dasharray="8 6"/>' +
      '<text x="' + (${W} - ${PAD.r} - 52) + '" y="' + (meanY - 9) + '" text-anchor="middle" font-family="system-ui,Tahoma,sans-serif" font-size="18" font-weight="800" fill="#a83a70" stroke="#FFF9FC" stroke-width="5" paint-order="stroke">الوسط</text>';

    $('axes').innerHTML = axes;
    $('bars').innerHTML = bars;
    $('extra').innerHTML = extra;

    setMeter('mean', fmt(mean), 'المجموع ÷ عدد القيم');
    setMeter('median', fmt(median), 'القيمة اللي في النص بعد الترتيب');
    setMeter('mode', mode === 'مفيش منوال' ? mode : ar(mode), 'القيمة الأكثر تكرارًا');
    setMeter('range', fmt(range), 'أكبر قيمة − أصغر قيمة');
    setMeter('sum', fmt(sum) + (SIM.unit ? ' ' + SIM.unit : ''));
    SIM.data.forEach(function(d, i){ var el = $('v-d' + i); if (el) el.textContent = ar(vals[i]); });
    setNow(SIM.title, '', 'غيّر أي عمود وشوف الأربع مقاييس بيتغيّروا: الوسط والوسيط والمنوال والمدى.');
    setProg(100);
  }

  function drawLine(){
    var pts = SIM.points || [];
    var plotW = ${W} - ${PAD.l} - ${PAD.r};
    var plotH = ${H} - ${PAD.t} - ${PAD.b};
    var maxX = SIM.xMax, maxY = SIM.maxY || Math.max.apply(null, pts.map(function(p){ return p.y; }).concat([1]));
    var axes = '', bars = '', extra = '';

    for (var t = 0; t <= 4; t++){
      var y = ${PAD.t} + plotH - (plotH * t / 4);
      axes += '<line x1="' + ${PAD.l} + '" y1="' + y + '" x2="' + (${W} - ${PAD.r}) + '" y2="' + y + '" stroke="#F7E1EA" stroke-width="2"/>';
      axes += '<text x="' + (${PAD.l} - 8) + '" y="' + (y + 6) + '" text-anchor="end" font-family="system-ui,Tahoma,sans-serif" font-size="18" font-weight="700" fill="#8e7f89">' + ar(Math.round(maxY * t / 4)) + '</text>';
    }
    axes += '<line x1="' + ${PAD.l} + '" y1="' + (${PAD.t} + plotH) + '" x2="' + (${W} - ${PAD.r}) + '" y2="' + (${PAD.t} + plotH) + '" stroke="#F0C3D6" stroke-width="3"/>';
    axes += '<text x="' + (${W} - ${PAD.r}) + '" y="' + (${PAD.t} + plotH + 34) + '" text-anchor="end" font-family="system-ui,Tahoma,sans-serif" font-size="17" font-weight="800" fill="#8e7f89">' + SIM.xLabel + '</text>';

    function px(x){ return ${PAD.l} + plotW * (x / maxX); }
    function py(y){ return ${PAD.t} + plotH - plotH * (y / maxY); }

    var path = pts.map(function(p, i){ return (i ? 'L' : 'M') + px(p.x) + ',' + py(p.y); }).join(' ');
    extra = '<path d="' + path + '" fill="none" stroke="#6c4bd1" stroke-width="4" stroke-linejoin="round"/>';
    pts.forEach(function(p){
      extra += '<circle cx="' + px(p.x) + '" cy="' + py(p.y) + '" r="7" fill="#6c4bd1" stroke="#fff" stroke-width="3"/>';
    });
    var cur = pts.filter(function(p){ return p.x === st.x; })[0];
    if (cur){
      extra += '<line x1="' + px(cur.x) + '" y1="' + ${PAD.t} + '" x2="' + px(cur.x) + '" y2="' + (${PAD.t} + plotH) + '" stroke="#e2699f" stroke-width="2.5" stroke-dasharray="7 6"/>';
      extra += '<circle cx="' + px(cur.x) + '" cy="' + py(cur.y) + '" r="11" fill="#e2699f" stroke="#fff" stroke-width="4"/>';
      setMeter('y', ar(cur.y) + (SIM.unit ? ' ' + SIM.unit : ''));
      setNow(SIM.title, SIM.xLabel + ' = ' + ar(cur.x), SIM.yLabel + ' = ' + ar(cur.y) + (SIM.formula ? ' — ' + SIM.formula : ''));
    }
    $('axes').innerHTML = axes;
    $('extra').innerHTML = extra;
    setMeter('x', ar(st.x));
    var first = pts[0], last = pts[pts.length - 1];
    setMeter('rel', first && last ? (last.y > first.y ? 'بيزيد' : last.y < first.y ? 'بيقل' : 'ثابت') : '—',
      first && last ? 'من ' + ar(first.y) + ' لـ ' + ar(last.y) : '');
    $('v-x').textContent = ar(st.x);
    setProg(100);
  }

  if (SIM.mode === 'line'){
    $('s-x').addEventListener('input', function(e){ st.x = Number(e.target.value); drawLine(); });
    drawLine();
  } else {
    SIM.data.forEach(function(d, i){
      var el = $('s-d' + i);
      if (el) el.addEventListener('input', function(e){ st.v[i] = Number(e.target.value); drawBar(); });
    });
    drawBar();
  }

  if (SIM.quiz && SIM.quiz.length) Quiz($('quizSlot'), SIM.quiz);
  ${WHATIF_RUNTIME}
  `;

  return shell({
    title: spec.title,
    subtitle: spec.subtitle || '',
    subject: spec.subject,
    gradesText: spec.gradesText,
    lesson: spec.lesson,
    page: spec.page,
    about: spec.about,
    scene,
    actions: '',
    controlsTitle: spec.controlsTitle || (mode === 'line' ? 'المتغير المستقل' : 'البيانات'),
    controls,
    meters,
    whatif: spec.whatif,
    teach: spec.teach,
    footer: spec.footer || 'محاكاة تعليمية مبسّطة — كل الحسابات بتتعمل لحظيًا من الأرقام اللي قدامك.',
    source: spec.source,
    data: { ...data, about: spec.about || '', title: spec.title },
    runtime,
  });
}
