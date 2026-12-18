// ===========================================================
// قالب «خط الأعداد»: مقارنة أعداد (كسور عشرية، أعداد كبيرة، نسبية).
// العددين من المواصفة، والطالب بيحرّكهم على خط الأعداد ويشوف
// المقارنة وجدول القيمة المكانية بيتغيّروا مع الحركة.
// ===========================================================
import { esc, ar, shell, WHATIF_RUNTIME } from './kit.js';

export function render(spec) {
  if (spec.mode === 'equation') return renderEquation(spec);
  if (spec.mode === 'round') return renderRound(spec);
  const min = Number(spec.min ?? 0);
  const max = Number(spec.max ?? 1);
  const decimals = Number(spec.decimals ?? 2);
  const step = Number(spec.step ?? 0.01);
  const A = spec.a || { label: 'العدد الأول', value: min };
  const B = spec.b || { label: 'العدد الثاني', value: max };
  const places = spec.places || ['الآحاد', 'الأعشار', 'الأجزاء من مائة', 'الأجزاء من ألف'];

  const controls = `
    <p class="hint">${esc(spec.hint || 'حرّك العددين على خط الأعداد، وشوف المقارنة وجدول القيمة المكانية.')}</p>
    <div class="ctrl">
      <div class="ctrl-top"><span class="ctrl-label">${esc(A.label)}</span><span class="ctrl-val num" id="vA">—</span></div>
      <input type="range" id="sA" min="${min}" max="${max}" step="${step}" value="${Number(A.value)}" aria-label="${esc(A.label)}">
    </div>
    <div class="ctrl">
      <div class="ctrl-top"><span class="ctrl-label">${esc(B.label)}</span><span class="ctrl-val num" id="vB">—</span></div>
      <input type="range" id="sB" min="${min}" max="${max}" step="${step}" value="${Number(B.value)}" aria-label="${esc(B.label)}">
    </div>
    <div class="chips" style="margin-top:11px">
      <button type="button" class="chip" id="padBtn">طابق عدد الأرقام</button>
      <button type="button" class="chip" id="sameBtn">خلّيهم متساويين</button>
    </div>
  `;

  const scene = `<svg viewBox="0 0 720 400" role="img" aria-label="خط أعداد عليه العددين ومقارنتهما">
    <g id="pill">
      <rect x="40" y="18" width="640" height="74" rx="18" fill="#FCE4EE" stroke="#F2C9DB" stroke-width="3"/>
      <text id="pillA" x="570" y="66" text-anchor="middle" direction="ltr" font-family="system-ui,Tahoma,sans-serif"
        font-size="29" font-weight="800" fill="#5334b6">—</text>
      <text id="pillRel" x="360" y="65" text-anchor="middle" font-family="system-ui,Tahoma,sans-serif"
        font-size="25" font-weight="800" fill="#A61E4D">—</text>
      <text id="pillB" x="150" y="66" text-anchor="middle" direction="ltr" font-family="system-ui,Tahoma,sans-serif"
        font-size="29" font-weight="800" fill="#a83a70">—</text>
    </g>

    <line id="axis" x1="40" y1="215" x2="680" y2="215" stroke="#F0C3D6" stroke-width="5" stroke-linecap="round"/>
    <g id="ticks"></g>

    <g id="mkA">
      <line id="cnA" x1="0" y1="215" x2="0" y2="164" stroke="#E9A8C2" stroke-width="3" stroke-dasharray="6 6"/>
      <rect x="-70" y="110" width="140" height="54" rx="15" fill="#6c4bd1"/>
      <text id="txA" direction="ltr" x="0" y="147" text-anchor="middle" font-family="system-ui,Tahoma,sans-serif"
        font-size="27" font-weight="800" fill="#fff">—</text>
    </g>

    <g id="mkB">
      <line id="cnB" x1="0" y1="215" x2="0" y2="280" stroke="#e69bc0" stroke-width="3" stroke-dasharray="6 6"/>
      <rect x="-70" y="280" width="140" height="54" rx="15" fill="#e2699f"/>
      <text id="txB" direction="ltr" x="0" y="317" text-anchor="middle" font-family="system-ui,Tahoma,sans-serif"
        font-size="27" font-weight="800" fill="#fff">—</text>
    </g>
  </svg>
  <div class="pv" id="pv"></div>`;

  const meters = [
    { key: 'a', label: A.label, value: '—' },
    { key: 'b', label: B.label, value: '—' },
    { key: 'cmp', label: 'المقارنة', value: '—', wide: true },
    { key: 'diff', label: 'الفرق بينهم', value: '—', wide: true },
  ];

  const data = { min, max, decimals, step, places, aLabel: A.label, bLabel: B.label, noTable: !!spec.noTable, tableNote: spec.tableNote || '' };

  const runtime = `
  var st = { a: Number(SIM.a), b: Number(SIM.b), pad: false };

  function fmt(v){
    var s = Number(v).toFixed(SIM.decimals);
    var neg = s.charAt(0) === '-';
    if (neg) s = s.slice(1);
    var parts = s.split('.');
    var int = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '٬');
    var out = int + (parts[1] ? '٫' + parts[1] : '');
    return (neg ? '−' : '') + ar(out);
  }
  function xOf(v){
    var t = (Number(v) - SIM.min) / (SIM.max - SIM.min);
    return 40 + Math.max(0, Math.min(1, t)) * 640;
  }
  // أرقام العدد من اليمين: الآحاد ثم الأعشار… (بتشتغل للأعداد الكبيرة والعشرية)
  function digitsOf(v){
    var s = Number(v).toFixed(SIM.decimals);
    if (s.charAt(0) === '-') s = s.slice(1);
    var parts = s.split('.');
    var int = parts[0], frac = parts[1] || '';
    var rev = int.split('').reverse().concat(frac.split(''));
    var out = [];
    for (var i = 0; i < SIM.places.length; i++) out.push(rev[i] || '0');
    return out;
  }
  function fmtTick(v){
    var d = SIM.decimals >= 1 ? 1 : 0;
    return ar(Number(v).toFixed(d).replace('.', '٫'));
  }
  function drawTicks(){
    var g = $('ticks'), h = '';
    var count = SIM.ticks || 10;
    for (var i = 0; i <= count; i++){
      var v = SIM.min + (SIM.max - SIM.min) * (i / count);
      var x = xOf(v);
      h += '<line x1="' + x + '" y1="215" x2="' + x + '" y2="235" stroke="#E9A8C2" stroke-width="3"/>';
      if (i % 2 === 0){
        h += '<text x="' + x + '" y="262" text-anchor="middle" font-family="system-ui,Tahoma,sans-serif" font-size="26" font-weight="700" fill="#8e7f89">' + fmtTick(v) + '</text>';
      }
    }
    g.innerHTML = h;
  }
  function drawTable(){
    if (SIM.noTable){ $('pv').innerHTML = '<p class="hint" style="margin:4px 2px 0">' + (SIM.tableNote || '') + '</p>'; return; }
    var da = digitsOf(st.a), db = digitsOf(st.b);
    var diffAt = -1;
    for (var i = 0; i < SIM.places.length; i++){ if (da[i] !== db[i]){ diffAt = i; break; } }
    var cols = 'grid-template-columns:74px repeat(' + SIM.places.length + ',minmax(0,1fr))';
    var h = '<div class="row" style="' + cols + '"><div class="lbl"></div>';
    SIM.places.forEach(function(p){ h += '<div class="hd">' + p + '</div>'; });
    h += '</div><div class="row" style="' + cols + '"><div class="lbl">' + SIM.aLabel + '</div>';
    da.forEach(function(d, i){ h += '<div class="cell' + (i === diffAt ? ' diff' : '') + '">' + ar(d) + '</div>'; });
    h += '</div><div class="row" style="' + cols + '"><div class="lbl">' + SIM.bLabel + '</div>';
    db.forEach(function(d, i){ h += '<div class="cell' + (i === diffAt ? ' diff' : '') + '">' + ar(d) + '</div>'; });
    h += '</div>';
    if (diffAt >= 0){
      h += '<p class="hint" style="margin:7px 2px 0">أول خانة مختلفين فيها: <b>' + SIM.places[diffAt] + '</b> — هي اللي بتحكم في المقارنة.</p>';
    } else {
      h += '<p class="hint" style="margin:7px 2px 0">كل الخانات متساوية، يعني العددين <b>متساويين</b>.</p>';
    }
    $('pv').innerHTML = h;
  }
  function update(){
    var xa = xOf(st.a), xb = xOf(st.b);
    $('mkA').setAttribute('transform', 'translate(' + xa + ',0)');
    $('mkB').setAttribute('transform', 'translate(' + xb + ',0)');
    $('cnA').setAttribute('x1', 0); $('cnA').setAttribute('x2', 0);
    $('cnB').setAttribute('x1', 0); $('cnB').setAttribute('x2', 0);
    $('txA').textContent = fmt(st.a);
    $('txB').textContent = fmt(st.b);
    $('vA').textContent = fmt(st.a);
    $('vB').textContent = fmt(st.b);

    var rel = st.a > st.b ? 'أكبر من' : (st.a < st.b ? 'أصغر من' : 'يساوي');
    var sentence = fmt(st.a) + ' ' + rel + ' ' + fmt(st.b);
    $('pillA').textContent = fmt(st.a);
    $('pillB').textContent = fmt(st.b);
    $('pillRel').textContent = rel;
    setMeter('a', fmt(st.a));
    setMeter('b', fmt(st.b));
    setMeter('cmp', rel, st.a === st.b ? 'العددين متساويين' : (st.a > st.b ? SIM.aLabel + ' أكبر' : SIM.bLabel + ' أكبر'));
    setMeter('diff', fmt(Math.abs(st.b - st.a)));
    drawTable();

    var msg = st.a === st.b
      ? 'العددين متساويين. لو الأرقام مختلفة والقيمة واحدة، يبقى فيه أصفار زيادة على اليمين.'
      : (st.a > st.b ? SIM.aLabel + ' أكبر من ' + SIM.bLabel : SIM.bLabel + ' أكبر من ' + SIM.aLabel);
    setNow(SIM.title, '', msg);
    setProg(Math.abs(st.a - st.b) / Math.max(0.0001, SIM.max - SIM.min) * 100);
  }

  $('sA').addEventListener('input', function(e){ st.a = Number(e.target.value); update(); });
  $('sB').addEventListener('input', function(e){ st.b = Number(e.target.value); update(); });
  $('padBtn').addEventListener('click', function(){
    st.a = Number(st.a.toFixed(SIM.decimals));
    st.b = Number(st.b.toFixed(SIM.decimals));
    update();
    setNow('طابقنا عدد الأرقام', '', 'الصفر على يمين العلامة العشرية مش بيغيّر القيمة: ٣٫٥ = ٣٫٥٠٠. عشان كده بنكمّل أصفار لحد ما الخانات تتساوى، وبعدها نقارن.');
  });
  $('sameBtn').addEventListener('click', function(){
    st.b = st.a;
    $('sB').value = st.a;
    update();
    setNow('بقوا متساويين', '', 'لما العددين يتساووا، علامة المقارنة تبقى = .');
  });

  drawTicks();
  update();
  if (SIM.quiz && SIM.quiz.length) Quiz($('quizSlot'), SIM.quiz);
  ${WHATIF_RUNTIME}
  `;

  return shell({
    title: spec.title,
    subtitle: spec.subtitle || '',
    subtitle: spec.subtitle || '',
    subject: spec.subject,
    grades: spec.gradesText,
    lesson: spec.lesson,
    page: spec.page,
    about: spec.about,
    scene,
    actions: '',
    controlsTitle: spec.controlsTitle || 'العددين',
    controls,
    meters,
    whatif: spec.whatif,
    teach: spec.teach,
    footer: spec.footer || 'محاكاة تعليمية مبسّطة — قارن من أول خانة على الشمال: أول خانة مختلفة هي اللي بتحكم.',
    source: spec.source,
    data: { ...data, a: Number(A.value), b: Number(B.value), ticks: spec.ticks || 10, quiz: spec.quiz || [], title: spec.title },
    runtime,
  });
}

// ===========================================================
// وضع «التقريب»: القيمة على خط الأعداد بين مضاعفين، والطالب
// بيشوف الأقرب وليه.
// ===========================================================
function renderRound(spec) {
  const min = Number(spec.min ?? 0);
  const max = Number(spec.max ?? 100);
  const to = Number(spec.to ?? 10);
  const step = Number(spec.step ?? 1);
  const value = Number(spec.value ?? 0);
  const unit = spec.unit || '';

  const controls = `
    <p class="hint">${esc(spec.hint || 'حرّك القيمة وشوف بين أنهي مضاعفين بتقع، والأقرب فين.')}</p>
    <div class="ctrl">
      <div class="ctrl-top"><span class="ctrl-label">${esc(spec.label || 'القيمة')}</span><span class="ctrl-val" id="v-r">—</span></div>
      <input type="range" id="s-r" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="القيمة">
    </div>
    <p class="hint" id="roundHint" style="margin-top:10px"></p>
  `;

  const scene = `<svg viewBox="0 0 720 400" role="img" aria-label="خط أعداد عليه القيمة وأقرب مضاعفين">
    <g id="pill">
      <rect x="70" y="18" width="580" height="74" rx="18" fill="#FCE4EE" stroke="#F2C9DB" stroke-width="3"/>
      <text id="pillText" x="360" y="66" text-anchor="middle" font-family="system-ui,Tahoma,sans-serif"
        font-size="28" font-weight="800" fill="#A61E4D">—</text>
    </g>
    <line x1="40" y1="215" x2="680" y2="215" stroke="#F0C3D6" stroke-width="5" stroke-linecap="round"/>
    <g id="ticks"></g>
    <g id="mkR">
      <line x1="0" y1="215" x2="0" y2="164" stroke="#E9A8C2" stroke-width="3" stroke-dasharray="6 6"/>
      <rect x="-64" y="110" width="128" height="54" rx="15" fill="#6c4bd1"/>
      <text id="txR" x="0" y="147" text-anchor="middle" font-family="system-ui,Tahoma,sans-serif"
        font-size="25" font-weight="800" fill="#fff">—</text>
    </g>
    <g id="nearG"></g>
  </svg>`;

  const meters = [
    { key: 'val', label: 'القيمة', value: '—' },
    { key: 'near', label: 'أقرب مضاعف', value: '—' },
    { key: 'between', label: 'بين', value: '—', wide: true },
    { key: 'dist', label: 'بُعده عن الأقرب', value: '—', wide: true },
  ];

  const data = { min, max, to, step, value, unit, label: spec.label || 'القيمة' };

  const runtime = `
  var st = { v: Number(SIM.value) };
  function xOf(v){ return 40 + (Number(v) - SIM.min) / (SIM.max - SIM.min) * 640; }
  function fmt(n){ return ar(Math.round(n * 100) / 100); }

  function drawTicks(){
    var h = '';
    for (var m = Math.ceil(SIM.min / SIM.to) * SIM.to; m <= SIM.max; m += SIM.to){
      var x = xOf(m);
      h += '<line x1="' + x + '" y1="215" x2="' + x + '" y2="240" stroke="#E9A8C2" stroke-width="3"/>';
      h += '<text x="' + x + '" y="266" text-anchor="middle" font-family="system-ui,Tahoma,sans-serif" font-size="20" font-weight="700" fill="#8e7f89">' + ar(m) + '</text>';
    }
    $('ticks').innerHTML = h;
  }

  function update(){
    var v = st.v;
    var lo = Math.floor(v / SIM.to) * SIM.to;
    var hi = Math.ceil(v / SIM.to) * SIM.to;
    if (lo === hi){ lo = hi - SIM.to; }
    var near = (v - lo < hi - v) ? lo : hi;
    var x = xOf(v);
    $('mkR').setAttribute('transform', 'translate(' + x + ',0)');
    $('txR').textContent = fmt(v);
    $('v-r').textContent = fmt(v);

    var g = '<rect x="' + xOf(lo) + '" y="200" width="' + (xOf(hi) - xOf(lo)) + '" height="16" rx="8" fill="#f6d9e7" opacity="0.85"/>';
    g += '<circle cx="' + xOf(near) + '" cy="215" r="9" fill="#e2699f" stroke="#fff" stroke-width="3"/>';
    $('nearG').innerHTML = g;

    var text = fmt(v) + ' بين ' + ar(lo) + ' و ' + ar(hi) + ' → الأقرب ' + ar(near);
    $('pillText').textContent = text;
    setMeter('val', fmt(v));
    setMeter('near', ar(near));
    setMeter('between', ar(lo) + ' و ' + ar(hi));
    setMeter('dist', fmt(Math.abs(v - near)) + (SIM.unit ? ' ' + SIM.unit : ''));
    $('roundHint').textContent = 'بُعد ' + fmt(v) + ' عن ' + ar(lo) + ' = ' + fmt(v - lo) + '، وعن ' + ar(hi) + ' = ' + fmt(hi - v) + '. الأقرب ' + ar(near) + '.';
    setNow(SIM.title, fmt(v), 'بنقرّب لأقرب ' + ar(SIM.to) + ': بنبص على الخانة اللي على يمينها، ولو ٥ أو أكثر نطلع لفوق.');
    setProg(100 - Math.abs(v - near) / Math.max(1, SIM.to / 2) * 100);
  }

  $('s-r').addEventListener('input', function(e){ st.v = Number(e.target.value); update(); });
  drawTicks(); update();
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
    controlsTitle: spec.controlsTitle || 'القيمة',
    controls,
    meters,
    whatif: spec.whatif,
    teach: spec.teach,
    footer: spec.footer || 'محاكاة تعليمية مبسّطة — القيمة اللي في النص بالظبط بتقرّب لفوق.',
    source: spec.source,
    data: { ...data, about: spec.about || '', title: spec.title },
    runtime,
  });
}

// ===========================================================
// وضع «المعادلة»: طرف فيه مجهول، والطالب بيجرّب قيم لحد ما
// المعادلة تتحقق، وبعدها بيشوف خطوات الحل.
// ===========================================================
function renderEquation(spec) {
  const a = Number(spec.a ?? 3);
  const b = Number(spec.b ?? 10);
  const op = spec.op || '+';
  const max = Number(spec.max ?? 20);
  const step = Number(spec.step ?? 1);
  const x0 = Number(spec.x0 ?? 0);
  const left = (x) => (op === '-' ? x - a : op === '×' ? x * a : x + a);
  const arN = (n) => String(n).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
  const eqText = `س ${op === '×' ? '×' : op} ${arN(a)} = ${arN(b)}`;

  const controls = `
    <p class="hint">${esc(spec.hint || 'جرّب قيم للمجهول x لحد ما الطرفين يتساووا.')}</p>
    <div class="ctrl">
      <div class="ctrl-top"><span class="ctrl-label">قيمة س</span><span class="ctrl-val" id="v-x">—</span></div>
      <input type="range" id="s-x" min="0" max="${max}" step="${step}" value="${x0}" aria-label="قيمة س">
    </div>
    <p class="hint" id="eqHint" style="margin-top:10px"></p>
  `;

  const scene = `<div style="padding:22px 14px 10px">
    <div class="bigword" id="eqBox" dir="ltr" style="font-family:system-ui,Tahoma,sans-serif">${esc(eqText)}</div>
    <p class="hint" id="eqState" style="text-align:center;margin:14px 0 0;font-size:14px;font-weight:700"></p>
    <div class="pv" id="eqWork" style="margin-top:14px"></div>
  </div>`;

  const meters = [
    { key: 'left', label: 'قيمة الطرف الأول', value: '—' },
    { key: 'target', label: 'المطلوب', value: ar(b) },
    { key: 'state', label: 'الحالة', value: 'لسه', wide: true },
  ];

  const data = { a, b, op, max, step, x0 };

  const runtime = `
  var st = { x: Number(SIM.x0), solved: false };

  function fmt(n){ return ar(Math.round(n * 100) / 100); }
  function leftOf(x){ return SIM.op === '-' ? x - SIM.a : SIM.op === '×' ? x * SIM.a : x + SIM.a; }

  function update(){
    var l = leftOf(st.x);
    var ok = l === SIM.b;
    $('v-x').textContent = fmt(st.x);
    $('eqBox').textContent = ar(st.x) + ' ' + (SIM.op === '×' ? '×' : SIM.op) + ' ' + ar(SIM.a) + ' = ' + ar(SIM.b);
    setMeter('left', fmt(l));
    var state = $('eqState');
    if (ok){
      setMeter('state', 'اتحلّت', 'x = ' + fmt(st.x));
      state.textContent = 'صح! الطرفين متساويين. الحل: س = ' + fmt(st.x);
      state.style.color = '#127a51';
      if (!st.solved){
        st.solved = true;
        setNow('المعادلة اتحلّت', 'س = ' + fmt(st.x), SIM.why || '');
        $('eqWork').innerHTML = '<p class="src">الخطوة: نطرح ' + ar(SIM.a) + ' من الطرفين، فيبقى س = ' + ar(SIM.b - SIM.a) + ' (لو العملية جمع).</p>';
        setProg(100);
      }
    } else {
      setMeter('state', 'لسه', 'الطرف الأول ' + fmt(l) + ' مش ' + fmt(SIM.b));
      $('eqWork').innerHTML = '';
      state.textContent = 'الطرف الأول بيساوي ' + fmt(l) + ' — لسه مش ' + fmt(SIM.b) + '.';
      state.style.color = '#a3243f';
      st.solved = false;
      setProg(0);
    }
    $('eqHint').textContent = 'عوّض بقيمة س: ' + fmt(st.x) + ' ' + (SIM.op === '×' ? '×' : SIM.op) + ' ' + ar(SIM.a) + ' = ' + fmt(l) + '.';
  }

  $('s-x').addEventListener('input', function(e){ st.x = Number(e.target.value); update(); });
  update();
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
    controlsTitle: spec.controlsTitle || 'جرّب قيمة',
    controls,
    meters,
    whatif: spec.whatif,
    teach: spec.teach,
    footer: spec.footer || 'محاكاة تعليمية مبسّطة — الحل هو القيمة اللي بتخلي الطرفين متساويين.',
    source: spec.source,
    data: { ...data, why: spec.why || '', about: spec.about || '', title: spec.title },
    runtime,
  });
}
