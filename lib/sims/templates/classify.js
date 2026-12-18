// ===========================================================
// قالب «تصنيف»: عنصر بيظهر، والطالب بيحطه في سلة صح.
// بيخدم: أنواع الكلمة (اسم/فعل/حرف)، الهمزة (قطع/وصل)،
// المتجدد وغير المتجدد، الموارد الطبيعية/البشرية،
// أعداد أولية/غير أولية، عوامل/مضاعفات.
// ===========================================================
import { esc, ar, shell, WHATIF_RUNTIME } from './kit.js';

export function render(spec) {
  const buckets = spec.buckets || [];
  const items = spec.items || [];

  const controls = `
    <p class="hint">${esc(spec.hint || 'اقرا الكلمة أو المثال، وبعدين اختار السلة الصح.')}</p>
    <div class="meters" style="margin-top:9px">
      <div class="meter"><div class="k">الباقي</div><div class="v" id="m-left2">—</div></div>
      <div class="meter"><div class="k">السلة</div><div class="v" id="m-cur2">—</div></div>
    </div>
    <p class="hint" style="margin-top:10px">${buckets
      .map((b) => `<b>${esc(b.name)}</b>${b.hint ? ': ' + esc(b.hint) : ''}`)
      .join('<br>')}</p>
  `;

  const scene = `<div style="padding:16px 12px 8px">
    <p class="hint" style="text-align:center;margin:0 0 8px;font-weight:700;color:var(--ink2)">${esc(spec.prompt || '')}</p>
    <div class="bigword${spec.dir === 'ltr' ? ' ltr' : ''}" id="itemWord">—</div>
    <div class="chips" id="bucketRow" style="justify-content:center;margin-top:12px">
      ${buckets.map((b, i) => `<button type="button" class="chip" data-b="${i}" style="min-height:48px;font-size:14px">${esc(b.name)}</button>`).join('')}
    </div>
    <p class="qwhy" id="clWhy" hidden style="margin-top:12px"></p>
  </div>`;

  const meters = [
    { key: 'ok', label: 'صح', value: ar(0) },
    { key: 'bad', label: 'غلط', value: ar(0) },
    { key: 'done', label: 'خلصت', value: 'لسه', wide: true },
  ];

  const data = { buckets, items, prompt: spec.prompt || '', dir: spec.dir || '' };

  const runtime = `
  var st = { order: [], i: 0, ok: 0, bad: 0 };

  function build(){
    st.order = shuffle(SIM.items.map(function(_, k){ return k; }), SIM.items.length + 3);
    st.i = 0; st.ok = 0; st.bad = 0;
    setMeter('ok', ar(0)); setMeter('bad', ar(0)); setMeter('done', 'لسه');
    draw();
  }
  function draw(){
    var left = SIM.items.length - st.i;
    $('m-left2').textContent = ar(Math.max(0, left));
    if (st.i >= SIM.items.length){
      $('itemWord').textContent = 'خلصت!';
      $('bucketRow').innerHTML = '';
      $('clWhy').hidden = false;
      $('clWhy').textContent = 'نتيجتك: ' + ar(st.ok) + ' صح و ' + ar(st.bad) + ' غلط من ' + ar(SIM.items.length) + '.';
      setMeter('done', 'خلصت', ar(st.ok) + ' صح');
      setProg(100);
      setNow('خلصت التصنيف', ar(st.ok) + ' صح من ' + ar(SIM.items.length), 'لو عايز تعيد، اضغط «من الأول».');
      var again = document.createElement('button');
      again.type = 'button'; again.className = 'btn btn-ghost'; again.textContent = 'من الأول';
      again.addEventListener('click', build);
      $('bucketRow').appendChild(again);
      return;
    }
    var it = SIM.items[st.order[st.i]];
    $('itemWord').textContent = it.t;
    $('clWhy').hidden = true;
    $('m-cur2').textContent = ar(st.i + 1) + ' من ' + ar(SIM.items.length);
    setNow(SIM.title, ar(st.i + 1) + ' من ' + ar(SIM.items.length), SIM.prompt || '');
    setProg(st.i / SIM.items.length * 100);
  }
  function choose(b){
    var it = SIM.items[st.order[st.i]];
    if (!it) return;
    var why = $('clWhy');
    if (b === it.b){
      st.ok++;
      setMeter('ok', ar(st.ok));
      why.hidden = false;
      why.textContent = 'صح. ' + (it.why || '');
      st.i++;
      setTimeout(draw, 1100);
    } else {
      st.bad++;
      setMeter('bad', ar(st.bad));
      why.hidden = false;
      why.textContent = 'مش ' + SIM.buckets[b].name + '. ' + (it.why || '');
      shake($('itemWord'));
      setTimeout(function(){ why.hidden = true; }, 2400);
    }
  }
  Array.prototype.forEach.call(document.querySelectorAll('#bucketRow .chip'), function(btn){
    btn.addEventListener('click', function(){ choose(Number(btn.getAttribute('data-b'))); });
  });
  build();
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
    controlsTitle: spec.controlsTitle || 'السلال',
    controls,
    meters,
    whatif: spec.whatif,
    teach: spec.teach,
    footer: spec.footer || 'محاكاة تعليمية مبسّطة — كل إجابة معاها السبب.',
    source: spec.source,
    data: { ...data, about: spec.about || '', title: spec.title },
    runtime,
  });
}
