// ===========================================================
// قالب «نمط عددي»: متسلسلة أعداد فيها خانة ناقصة، والطالب يكمّل.
// بيخدم دروس الأنماط والعلاقات (٢، ٤، ٦، ٨…) وبيعرض القاعدة
// بعد الإجابة — والقاعدة من مواصفة الدرس.
// ===========================================================
import { esc, ar, shell, WHATIF_RUNTIME } from './kit.js';

export function render(spec) {
  const items = spec.items || [];
  const options = spec.options || [];
  const answer = Number(spec.answer ?? 0);

  const controls = `
    <p class="hint">${esc(spec.hint || 'بص على الفرق بين كل عدد واللي بعده، وبعدها اختار الرقم الناقص.')}</p>
    <div class="chips" style="margin-top:9px">
      <button type="button" class="chip" id="hintBtn">لمّح لي</button>
      <button type="button" class="chip" id="againBtn">جرّب نمط تاني</button>
    </div>
    <p class="hint" id="hintText" style="margin-top:9px"></p>
  `;

  const scene = `<div style="padding:18px 10px 8px">
    <div class="tokens" id="seqRow" style="gap:10px"></div>
    <div class="qopts" id="seqOpts" style="margin-top:16px"></div>
    <p class="qwhy" id="seqWhy" hidden style="margin-top:12px"></p>
  </div>`;

  const meters = [
    { key: 'rule', label: 'القاعدة', value: '؟', wide: true },
    { key: 'right', label: 'إجابات صح', value: ar(0) },
    { key: 'tries', label: 'محاولات', value: ar(0) },
  ];

  const data = { items, options, answer, rule: spec.rule || '', why: spec.why || '' };

  const runtime = `
  var st = { right: 0, tries: 0, done: false };

  function draw(){
    st.done = false;
    $('seqRow').innerHTML = SIM.items.map(function(v){
      return v === null || v === undefined
        ? '<span class="token" id="blank" style="border-style:dashed;min-width:56px;justify-content:center">؟</span>'
        : '<span class="token" style="background:#f1ecff;border-color:#c9b6f5;cursor:default">' + ar(v) + '</span>';
    }).join('');
    $('seqOpts').innerHTML = SIM.options.map(function(o, i){
      return '<button class="btn btn-ghost" data-o="' + i + '" type="button">' + ar(o) + '</button>';
    }).join('');
    $('seqWhy').hidden = true;
    Array.prototype.forEach.call($('seqOpts').querySelectorAll('.btn'), function(b){
      b.addEventListener('click', function(){
        if (st.done) return;
        var i = Number(b.getAttribute('data-o'));
        var ok = i === SIM.answer;
        st.tries++;
        setMeter('tries', ar(st.tries));
        Array.prototype.forEach.call($('seqOpts').querySelectorAll('.btn'), function(x){
          x.disabled = true;
          var xi = Number(x.getAttribute('data-o'));
          if (xi === SIM.answer) x.classList.add('ok');
          if (xi === i && !ok) x.classList.add('bad');
        });
        var why = $('seqWhy');
        why.hidden = false;
        if (ok){
          st.done = true;
          st.right++;
          setMeter('right', ar(st.right));
          setMeter('rule', SIM.rule || '—');
          var blank = $('blank');
          if (blank){ blank.textContent = ar(SIM.options[SIM.answer]); blank.style.background = '#e9f9f1'; blank.style.borderColor = '#8fd3b3'; blank.style.color = '#127a51'; }
          why.textContent = 'صح. ' + (SIM.why || SIM.rule || '');
          setNow('صح', '', SIM.rule || '');
          setProg(100);
        } else {
          why.textContent = 'مش ده. بص على الفرق بين الأعداد: ' + (SIM.why || SIM.rule || '');
          shake($('seqRow'));
          setTimeout(function(){
            Array.prototype.forEach.call($('seqOpts').querySelectorAll('.btn'), function(x){
              x.disabled = false; x.classList.remove('ok', 'bad');
            });
            why.hidden = true;
          }, 2200);
        }
      });
    });
    setProg(0);
    setNow(SIM.title, '', SIM.hint || 'كمّل النمط.');
  }

  $('hintBtn').addEventListener('click', function(){ $('hintText').textContent = 'القاعدة: ' + (SIM.rule || '—'); });
  $('againBtn').addEventListener('click', function(){ draw(); });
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
    controlsTitle: 'مساعدات',
    controls,
    meters,
    whatif: spec.whatif,
    teach: spec.teach,
    footer: spec.footer || 'محاكاة تعليمية مبسّطة — النمط بيتكرر بنفس الخطوة.',
    source: spec.source,
    data: { ...data, hint: spec.hint || '', about: spec.about || '', title: spec.title },
    runtime,
  });
}
