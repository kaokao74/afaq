// ===========================================================
// قالب «قواعد»: الطالب بيدوس على الكلمة المطلوبة في الجملة،
// وبعدين يختار علامة الإعراب. الجمل نفسها من درس النحو في الكتاب
// (كلمات الدرس ومفرداته)، وكل جملة معاها سبب الإجابة.
// ===========================================================
import { esc, ar, shell, WHATIF_RUNTIME } from './kit.js';

export function render(spec) {
  const sentences = spec.sentences || [];
  const task = spec.task || 'دوس على الكلمة المطلوبة في الجملة';

  const controls = `
    <p class="hint">${esc(spec.hint || '')}</p>
    <div class="meters" style="margin-top:9px">
      <div class="meter"><div class="k">الجملة</div><div class="v" id="m-idx">—</div></div>
      <div class="meter"><div class="k">الباقي</div><div class="v" id="m-left">—</div></div>
    </div>
    <p class="hint" id="ruleHint" style="margin-top:10px">${esc(spec.rule || '')}</p>
  `;

  const scene = `<div style="padding:14px 12px 6px">
    <p class="hint" id="gTask" style="text-align:center;font-size:13.5px;margin:0 0 8px">${esc(task)}</p>
    <div class="tokens" id="gTokens"></div>
    <p class="hint" id="gHint" style="text-align:center;margin:10px 0 0;min-height:22px"></p>
    <div class="qopts" id="gMarks" style="margin-top:10px"></div>
    <p class="qwhy" id="gWhy" hidden style="margin-bottom:6px"></p>
  </div>`;

  const actions = `<button class="btn btn-primary" id="nextSent" type="button" disabled>الجملة اللي بعدها ›</button>`;

  const meters = [
    { key: 'ok', label: 'جمل صح من أول مرة', value: ar(0) },
    { key: 'bad', label: 'محاولات غلط', value: ar(0) },
    { key: 'done', label: 'خلصت', value: 'لسه', wide: true },
  ];

  const data = { sentences, task, rule: spec.rule || '', target: spec.target || 'المفعول به' };

  const runtime = `
  var st = { i: 0, ok: 0, bad: 0, firstTry: true, answered: false, marksShown: false };

  function cur(){ return SIM.sentences[st.i]; }

  function drawSentence(){
    var s = cur();
    if (!s){ finish(); return; }
    st.answered = false; st.marksShown = false; st.firstTry = true;
    $('gMarks').innerHTML = '';
    var why = $('gWhy'); why.hidden = true; why.textContent = '';
    $('gHint').textContent = '';
    $('nextSent').disabled = true;
    $('gTokens').innerHTML = s.words.map(function(w, i){
      return '<button type="button" class="token" data-i="' + i + '">' + w.t + '</button>';
    }).join('');
    Array.prototype.forEach.call($('gTokens').querySelectorAll('.token'), function(b){
      b.addEventListener('click', function(){ tap(Number(b.getAttribute('data-i')), b); });
    });
    setNow(s.title || ('جملة ' + ar(st.i + 1)), ar(st.i + 1) + ' من ' + ar(SIM.sentences.length), SIM.rule || SIM.task);
    $('m-idx').textContent = ar(st.i + 1) + ' من ' + ar(SIM.sentences.length);
    $('m-left').textContent = ar(Math.max(0, SIM.sentences.length - st.i - 1));
    setProg(st.i / Math.max(1, SIM.sentences.length) * 100);
  }

  function tap(i, btn){
    if (st.answered) return;
    var s = cur(), w = s.words[i];
    if (w.role === s.target){
      btn.classList.add('ok');
      Array.prototype.forEach.call($('gTokens').querySelectorAll('.token'), function(b){ b.disabled = true; });
      $('gHint').textContent = 'صح، «' + w.t + '» هو ' + s.target + '. دلوقتي اختار علامة الإعراب.';
      showMarks();
    } else {
      btn.classList.add('bad');
      shake(btn);
      setTimeout(function(){ btn.classList.remove('bad'); }, 900);
      if (st.firstTry){ st.bad++; st.firstTry = false; setMeter('bad', ar(st.bad)); }
      $('gHint').textContent = '«' + w.t + '» ده ' + (w.role || 'مش المطلوب') + ' — مش ' + s.target + '. جرّب تاني.';
    }
  }

  function showMarks(){
    st.marksShown = true;
    var s = cur();
    $('gMarks').innerHTML = s.marks.map(function(m, i){
      return '<button class="btn btn-ghost" data-k="' + i + '" type="button">' + m.t + '</button>';
    }).join('');
    Array.prototype.forEach.call($('gMarks').querySelectorAll('.btn'), function(b){
      b.addEventListener('click', function(){
        var k = Number(b.getAttribute('data-k'));
        var m = s.marks[k];
        Array.prototype.forEach.call($('gMarks').querySelectorAll('.btn'), function(x){
          x.disabled = true;
          var xk = Number(x.getAttribute('data-k'));
          if (s.marks[xk].ok) x.classList.add('ok');
          if (xk === k && !m.ok) x.classList.add('bad');
        });
        var why = $('gWhy');
        why.hidden = false;
        if (m.ok){
          if (st.firstTry){ st.ok++; setMeter('ok', ar(st.ok)); }
          why.textContent = 'تمام. ' + (s.why || '');
          st.answered = true;
          $('nextSent').disabled = false;
          setNow('صح: ' + m.t, ar(st.i + 1) + ' من ' + ar(SIM.sentences.length), 'دوس «الجملة اللي بعدها» عشان نكمّل.');
          setProg((st.i + 1) / Math.max(1, SIM.sentences.length) * 100);
        } else {
          if (st.firstTry){ st.bad++; st.firstTry = false; setMeter('bad', ar(st.bad)); }
          why.textContent = 'مش ' + m.t + '. ' + (s.why || '');
          setTimeout(function(){
            Array.prototype.forEach.call($('gMarks').querySelectorAll('.btn'), function(x){ x.disabled = false; x.classList.remove('bad', 'ok'); });
            why.hidden = true;
          }, 2600);
        }
      });
    });
  }

  function finish(){
    setNow('خلصت كل الجمل', '', 'لو عايز تعيد من الأول، اضغط «رجّع من الأول» تحت.');
    $('gTokens').innerHTML = '';
    $('gMarks').innerHTML = '';
    $('gHint').textContent = '';
    $('m-left').textContent = ar(0);
    setMeter('done', 'خلصت', ar(st.ok) + ' صح من ' + ar(SIM.sentences.length));
    setProg(100);
    $('nextSent').disabled = true;
    var b = document.createElement('button');
    b.className = 'btn btn-ghost';
    b.type = 'button';
    b.textContent = 'رجّع من الأول';
    b.addEventListener('click', function(){ st.i = 0; st.ok = 0; st.bad = 0; setMeter('ok', ar(0)); setMeter('bad', ar(0)); setMeter('done', 'لسه'); drawSentence(); });
    $('gMarks').appendChild(b);
  }

  $('nextSent').addEventListener('click', function(){ st.i++; drawSentence(); });
  drawSentence();
  setMeter('ok', ar(0));
  setMeter('bad', ar(0));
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
    controlsTitle: spec.controlsTitle || 'الخطوات',
    controls,
    meters,
    whatif: spec.whatif,
    teach: spec.teach,
    footer: spec.footer || 'محاكاة تعليمية مبسّطة — الجمل من مفردات درس الكتاب.',
    source: spec.source,
    data: { ...data, quiz: spec.quiz || [], title: spec.title },
    runtime,
  });
}
