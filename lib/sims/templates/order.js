// ===========================================================
// قالب «ترتيب»: الطالب بيرتّب حاجات بالترتيب الصح.
//   words  = كلمات جملة (عربي/إنجليزي)
//   steps  = خطوات عملية (خوارزمية قسمة، خطوات تجربة)
//   timeline = أحداث بتاريخ (خط زمني)
// العناصر بتيجي من درس الكتاب بترتيبها الصح، والقالب بيخلطها.
// ===========================================================
import { esc, ar, shell, WHATIF_RUNTIME } from './kit.js';

export function render(spec) {
  const items = spec.items || [];
  const style = spec.style || 'words';

  const controls = `
    <p class="hint">${esc(spec.hint || 'دوس على العناصر بالترتيب الصح من الأول للآخر.')}</p>
    <div class="chips" style="margin-top:9px">
      <button type="button" class="chip" id="hintBtn">لمّح لي</button>
      <button type="button" class="chip" id="resetBtn">من الأول</button>
    </div>
    <p class="hint" id="hintText" style="margin-top:9px"></p>
  `;

  const scene = `<div style="padding:12px 12px 6px">
    <p class="hint" style="margin:0 0 8px;font-weight:700;color:var(--ink2)">${esc(spec.prompt || '')}</p>
    <div class="strip${spec.dir === 'ltr' ? ' ltr' : ''}" id="strip" aria-live="polite"></div>
    <div class="${style === 'timeline' ? 'tl' : 'pool'}${spec.dir === 'ltr' ? ' ltr' : ''}" id="pool"></div>
  </div>`;

  const actions = `<button class="btn btn-primary" id="checkBtn" type="button" disabled>اتأكد من الترتيب</button>`;

  const meters = [
    { key: 'placed', label: 'اتحط في مكانه', value: ar(0) },
    { key: 'wrong', label: 'محاولات غلط', value: ar(0) },
    { key: 'state', label: 'الحالة', value: 'لسه', wide: true },
  ];

  const data = { items, style, prompt: spec.prompt || '', okNote: spec.okNote || '', dir: spec.dir || '' };

  const runtime = `
  var st = { placed: [], wrong: 0, order: [], done: false };

  function build(){
    st.placed = [];
    st.wrong = 0;
    st.done = false;
    st.order = shuffle(SIM.items.map(function(_, i){ return i; }), SIM.items.length + 5);
    draw();
  }
  function draw(){
    var strip = $('strip'), pool = $('pool');
    strip.innerHTML = st.placed.map(function(i, k){
      var it = SIM.items[i];
      return '<span class="token">' + (SIM.dir === 'ltr' ? (k + 1) : ar(k + 1)) + '. ' + it.t + '</span>';
    }).join('') || '<span class="hint" style="padding:6px">الترتيب هيتكتب هنا…</span>';
    var left = st.order.filter(function(i){ return st.placed.indexOf(i) < 0; });
    if (SIM.style === 'timeline'){
      pool.innerHTML = left.map(function(i){
        var it = SIM.items[i];
        return '<div class="ev" data-i="' + i + '"><span class="y">' + (it.year || '') + '</span>' + it.t + '</div>';
      }).join('');
    } else {
      pool.innerHTML = left.map(function(i){
        return '<button type="button" class="token" data-i="' + i + '">' + SIM.items[i].t + '</button>';
      }).join('');
    }
    Array.prototype.forEach.call(pool.querySelectorAll('[data-i]'), function(node){
      node.addEventListener('click', function(){ tap(Number(node.getAttribute('data-i')), node); });
    });
    setMeter('placed', ar(st.placed.length) + ' من ' + ar(SIM.items.length));
    setMeter('wrong', ar(st.wrong));
    setProg(SIM.items.length ? st.placed.length / SIM.items.length * 100 : 0);
    $('checkBtn').disabled = st.placed.length < SIM.items.length;
    if (st.placed.length === SIM.items.length){
      setMeter('state', 'خلص', SIM.okNote || 'الترتيب صح');
      setNow('الترتيب صح', '', SIM.okNote || '');
    }
  }
  function tap(i, node){
    if (st.done) return;
    var need = st.placed.length;
    if (i === need){
      st.placed.push(i);
      draw();
    } else {
      st.wrong++;
      shake(node);
      setMeter('wrong', ar(st.wrong));
      $('hintText').textContent = 'مش ده اللي بعده. اللي بعده هو رقم ' + ar(need + 1) + '.';
    }
  }
  $('checkBtn').addEventListener('click', function(){
    st.done = true;
    draw();
    setMeter('state', 'خلص', SIM.okNote || '');
    setNow('تمام، الترتيب كامل', '', SIM.okNote || '');
  });
  $('resetBtn').addEventListener('click', function(){ build(); setNow(SIM.title, '', SIM.prompt || ''); });
  $('hintBtn').addEventListener('click', function(){
    if (st.placed.length >= SIM.items.length){ $('hintText').textContent = 'خلصت كل العناصر.'; return; }
    var nxt = st.placed.length;
    $('hintText').textContent = 'التالي: «' + SIM.items[nxt].t + '»' + (SIM.items[nxt].note ? ' — ' + SIM.items[nxt].note : '');
  });

  build();
  setNow(SIM.title, '', SIM.prompt || '');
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
    actions,
    controlsTitle: spec.controlsTitle || 'مساعدات',
    controls,
    meters,
    whatif: spec.whatif,
    teach: spec.teach,
    footer: spec.footer || 'محاكاة تعليمية مبسّطة — الترتيب هنا هو الترتيب الصح في الكتاب.',
    source: spec.source,
    data: { ...data, about: spec.about || '', title: spec.title },
    runtime,
  });
}
