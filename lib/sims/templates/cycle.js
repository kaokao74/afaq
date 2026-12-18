// ===========================================================
// قالب «دورة»: مراحل بتلف في دايرة (دورة الماء، دورة حياة نبات،
// الفصول، الهضم، السلسلة الغذائية…).
// الطالب بيتوقّع المرحلة اللي بعدها قبل ما يشوفها، والمراحل
// نفسها من مواصفة الدرس: أسماؤها وشرحها.
// ===========================================================
import { esc, ar, shell, WHATIF_RUNTIME } from './kit.js';

const CX = 360;
const CY = 212;
const R = 146;

export function render(spec) {
  const stages = spec.stages || [];
  const n = stages.length;

  const controls = `
    <p class="hint">${esc(spec.hint || 'كل مرحلة بتوصل للي بعدها، وآخر مرحلة بترجّعنا لأول واحدة.')}</p>
    <div class="meters" style="margin-top:9px">
      <div class="meter"><div class="k">المرحلة</div><div class="v" id="m-step">—</div></div>
      <div class="meter"><div class="k">دورات كاملة</div><div class="v" id="m-loops">٠</div></div>
    </div>
    <p class="hint" id="stagesList" style="margin-top:10px;line-height:2">${stages
      .map((s, i) => `<b>${ar(i + 1)}.</b> ${esc(s.t)}`)
      .join(' · ')}</p>
  `;

  const actions = `
    <button class="btn btn-primary" id="nextBtn" type="button">المرحلة اللي بعدها ›</button>
    <button class="btn btn-ghost" id="showBtn" type="button">ورّيني على طول</button>
    <button class="btn btn-ghost" id="resetBtn" type="button">من الأول</button>
  `;

  const scene = `<svg viewBox="0 0 720 424" role="img" aria-label="دايرة مراحل، وفي وسطها رقم المرحلة الحالية">
    <defs>
      <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M0 0 L10 5 L0 10 z" fill="#F2C9DB"/>
      </marker>
    </defs>
    <circle cx="${CX}" cy="${CY}" r="${R}" fill="none" stroke="#FDEFF5" stroke-width="20"/>
    <circle id="arc" cx="${CX}" cy="${CY}" r="${R}" fill="none" stroke="#F4A9C4" stroke-width="20"
      stroke-linecap="round" stroke-dasharray="0 9999" transform="rotate(-90 ${CX} ${CY})"/>
    <g id="nodes"></g>
    <circle id="token" cx="${CX}" cy="${CY - R}" r="15" fill="#D6336C" stroke="#fff" stroke-width="4"
      style="transition:transform .35s ease"/>
    <text id="centerNum" x="${CX}" y="${CY + 6}" text-anchor="middle" font-family="system-ui,Tahoma,sans-serif"
      font-size="66" font-weight="800" fill="#A61E4D">١</text>
    <text id="centerSub" x="${CX}" y="${CY + 40}" text-anchor="middle" font-family="system-ui,Tahoma,sans-serif"
      font-size="19" font-weight="700" fill="#8e7f89">من ${ar(n)}</text>
  </svg>`;

  const meters = [
    { key: 'step', label: 'المرحلة الحالية', value: '—' },
    { key: 'loops', label: 'دورات كاملة', value: ar(0) },
    { key: 'score', label: 'توقعاتك صح', value: ar(0), wide: true },
  ];

  const data = { stages, n };

  const runtime = `
  function pt(i){
    var a = (-90 + i * (360 / SIM.n)) * Math.PI / 180;
    return { x: ${CX} + Math.cos(a) * ${R}, y: ${CY} + Math.sin(a) * ${R} };
  }
  function drawNodes(){
    var h = '';
    for (var i = 0; i < SIM.n; i++){
      var p = pt(i);
      h += '<g data-i="' + i + '" style="cursor:pointer">' +
        '<circle cx="' + p.x + '" cy="' + p.y + '" r="27" fill="#fff" stroke="#F2C9DB" stroke-width="3" class="node"/>' +
        '<text x="' + p.x + '" y="' + (p.y + 8) + '" text-anchor="middle" font-family="system-ui,Tahoma,sans-serif" font-size="22" font-weight="800" fill="#A61E4D">' + ar(i + 1) + '</text>' +
        '</g>';
    }
    $('nodes').innerHTML = h;
    Array.prototype.forEach.call($('nodes').querySelectorAll('g'), function(g){
      g.addEventListener('click', function(){ show(Number(g.getAttribute('data-i')), true); });
    });
  }
  function paint(){
    var p = pt(st.i);
    $('token').setAttribute('transform', 'translate(' + (p.x - ${CX}) + ',' + (p.y - ${CY}) + ')');
    $('centerNum').textContent = ar(st.i + 1);
    Array.prototype.forEach.call($('nodes').querySelectorAll('g'), function(g, i){
      var c = g.querySelector('circle');
      c.setAttribute('fill', i === st.i ? '#D6336C' : '#fff');
      c.setAttribute('stroke', i === st.i ? '#D6336C' : '#F2C9DB');
      g.querySelector('text').setAttribute('fill', i === st.i ? '#fff' : '#A61E4D');
    });
    var circ = 2 * Math.PI * ${R};
    $('arc').setAttribute('stroke-dasharray', (circ * ((st.i + 1) / SIM.n)) + ' ' + circ);
    setProg((st.i + 1) / SIM.n * 100);
    setMeter('step', ar(st.i + 1) + ' من ' + ar(SIM.n));
    setMeter('loops', ar(st.loops));
    setMeter('score', ar(st.score), 'من ' + ar(st.askedCount || 0) + ' سؤال');
  }
  var st = { i: 0, loops: 0, score: 0, askedCount: 0 };

  function show(i, byUser){
    var prev = st.i;
    st.i = ((i % SIM.n) + SIM.n) % SIM.n;
    if (st.i === 0 && prev === SIM.n - 1) st.loops++;
    paint();
    var s = SIM.stages[st.i];
    setNow(s.t, 'المرحلة ' + ar(st.i + 1) + ' من ' + ar(SIM.n), s.d || '');
    if (byUser) $('quizSlot').innerHTML = '';
  }
  function ask(){
    var cur = SIM.stages[st.i];
    var nextI = (st.i + 1) % SIM.n;
    var right = SIM.stages[nextI].t;
    var pool = [];
    for (var k = 0; k < SIM.n; k++){ if (k !== nextI) pool.push(SIM.stages[k].t); }
    pool = shuffle(pool, st.i + 3).slice(0, Math.min(2, pool.length));
    var options = shuffle([right].concat(pool), st.i + 11);
    var h = '<div class="q"><p class="qtext">بعد «' + cur.t + '» إيه اللي بيحصل؟</p><div class="qopts">';
    options.forEach(function(o, idx){ h += '<button class="btn btn-ghost" data-o="' + idx + '" type="button">' + o + '</button>'; });
    h += '</div><p class="qwhy" hidden></p></div>';
    var slot = $('quizSlot');
    slot.innerHTML = h;
    Array.prototype.forEach.call(slot.querySelectorAll('.qopts .btn'), function(b){
      b.addEventListener('click', function(){
        var said = b.textContent;
        var ok = said === right;
        Array.prototype.forEach.call(slot.querySelectorAll('.qopts .btn'), function(x){
          x.disabled = true;
          if (x.textContent === right) x.classList.add('ok');
          if (x === b && !ok) x.classList.add('bad');
        });
        st.askedCount++;
        if (ok) st.score++;
        var why = slot.querySelector('.qwhy');
        why.hidden = false;
        why.textContent = (ok ? 'صح. ' : 'لأ، اللي بعدها «' + right + '». ') + (SIM.stages[nextI].d || '');
        paint();
        setTimeout(function(){ show(nextI); slot.innerHTML = ''; }, ok ? 1500 : 2600);
      });
    });
  }

  $('nextBtn').addEventListener('click', function(){ ask(); });
  $('showBtn').addEventListener('click', function(){ show(st.i + 1); });
  $('resetBtn').addEventListener('click', function(){
    st.i = 0; st.loops = 0; st.score = 0; st.askedCount = 0;
    $('quizSlot').innerHTML = '';
    paint();
    setNow(SIM.stages[0].t, 'المرحلة ١ من ' + ar(SIM.n), SIM.stages[0].d || '');
  });

  drawNodes();
  paint();
  var first = SIM.stages[0];
  setNow(first.t, 'المرحلة ١ من ' + ar(SIM.n), first.d || '');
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
    actions,
    controlsTitle: spec.controlsTitle || 'المراحل',
    controls,
    meters,
    whatif: spec.whatif,
    teach: spec.teach,
    footer: spec.footer || 'محاكاة تعليمية مبسّطة — اضغط على أي مرحلة عشان تروحلها على طول.',
    source: spec.source,
    data: { ...data, about: spec.about || '', title: spec.title },
    runtime,
  });
}
