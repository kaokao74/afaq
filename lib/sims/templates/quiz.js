// ===========================================================
// قالب «سؤال مبني على المعنى»: بطاقة كبيرة فيها العدد أو التعبير،
// وسؤال اختيار من متعدد، وسبب لكل إجابة.
// بيخدم الدروس المفاهيمية اللي مالهاش حركة (الصيغ، التعبيرات،
// خصائص العمليات) — بأسئلة من أرقام الدرس نفسه.
// ===========================================================
import { esc, ar, shell, WHATIF_RUNTIME } from './kit.js';

export function render(spec) {
  const questions = spec.questions || [];

  const controls = `
    <p class="hint">${esc(spec.hint || 'اقرا البطاقة، وبعدين اختار الإجابة الصح.')}</p>
    <div class="meters" style="margin-top:9px">
      <div class="meter"><div class="k">السؤال</div><div class="v" id="m-q2">—</div></div>
      <div class="meter"><div class="k">الباقي</div><div class="v" id="m-left2">—</div></div>
    </div>
    <p class="hint" id="qHint" style="margin-top:10px"></p>
  `;

  const scene = `<div style="padding:16px 12px 8px">
    <div class="bigword" id="qStem" dir="auto" style="font-size:clamp(19px,2.3vw,27px)">—</div>
    <p class="qtext" id="qText" style="text-align:center;margin:14px 0 0"></p>
    <div class="qopts" id="qOpts" style="margin-top:12px"></div>
    <p class="qwhy" id="qWhy" hidden style="margin-top:12px"></p>
  </div>`;

  const meters = [
    { key: 'right', label: 'إجابات صح', value: ar(0) },
    { key: 'tries', label: 'محاولات', value: ar(0) },
    { key: 'done', label: 'خلصت', value: 'لسه', wide: true },
  ];

  const data = { questions, intro: spec.intro || '' };

  const runtime = `
  var st = { i: 0, right: 0, tries: 0, locked: false };

  function draw(){
    var q = SIM.questions[st.i];
    if (!q){
      $('qStem').textContent = 'خلصت!';
      $('qText').textContent = '';
      $('qOpts').innerHTML = '';
      $('qWhy').hidden = false;
      $('qWhy').textContent = 'نتيجتك: ' + ar(st.right) + ' صح من ' + ar(SIM.questions.length) + '.';
      setMeter('done', 'خلصت', ar(st.right) + ' صح');
      setNow('خلصت الأسئلة', '', 'تقدر ترجع للأعلى وتجرّب تاني.');
      setProg(100);
      var again = document.createElement('button');
      again.type = 'button'; again.className = 'btn btn-ghost'; again.textContent = 'من الأول';
      again.addEventListener('click', function(){ st.i = 0; st.right = 0; st.tries = 0; setMeter('right', ar(0)); setMeter('tries', ar(0)); setMeter('done', 'لسه'); draw(); });
      $('qOpts').appendChild(again);
      return;
    }
    st.locked = false;
    $('qStem').innerHTML = q.stem || '';
    $('qText').textContent = q.q || '';
    $('qWhy').hidden = true;
    $('m-q2').textContent = ar(st.i + 1) + ' من ' + ar(SIM.questions.length);
    $('m-left2').textContent = ar(Math.max(0, SIM.questions.length - st.i - 1));
    $('qOpts').innerHTML = q.options.map(function(o, i){
      return '<button class="btn btn-ghost" dir="auto" data-o="' + i + '" type="button">' + o + '</button>';
    }).join('');
    Array.prototype.forEach.call($('qOpts').querySelectorAll('.btn'), function(b){
      b.addEventListener('click', function(){
        if (st.locked) return;
        st.locked = true;
        var i = Number(b.getAttribute('data-o'));
        var ok = i === q.a;
        st.tries++;
        setMeter('tries', ar(st.tries));
        Array.prototype.forEach.call($('qOpts').querySelectorAll('.btn'), function(x){
          x.disabled = true;
          var xi = Number(x.getAttribute('data-o'));
          if (xi === q.a) x.classList.add('ok');
          if (xi === i && !ok) x.classList.add('bad');
        });
        if (ok) st.right++;
        setMeter('right', ar(st.right));
        var why = $('qWhy');
        why.hidden = false;
        why.textContent = (ok ? 'صح. ' : 'مش ده. ') + (q.why || '');
        setNow(ok ? 'صح' : 'مش ده', ar(st.i + 1) + ' من ' + ar(SIM.questions.length), q.why || '');
        setProg((st.i + 1) / SIM.questions.length * 100);
        setTimeout(function(){ st.i++; draw(); }, ok ? 1500 : 2800);
      });
    });
  }

  draw();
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
    controlsTitle: spec.controlsTitle || 'الأسئلة',
    controls,
    meters,
    whatif: spec.whatif,
    teach: spec.teach,
    footer: spec.footer || 'محاكاة تعليمية مبسّطة — كل سؤال معاه السبب.',
    source: spec.source,
    data: { ...data, about: spec.about || '', title: spec.title },
    runtime,
  });
}
