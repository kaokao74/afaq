// ===========================================================
// قالب «تجربة»: شروط/متغيرات → نتيجة.
// المحاكاة بتسأل الطالب يتوقع الأول، وبعدين يشغّل التجربة ويشوف
// أثر كل شرط لوحده. المحتوى كله من المواصفة: أسماء الشروط،
// وليه كل شرط مهم، والنتيجة.
// ===========================================================
import { esc, ar, shell, WHATIF_RUNTIME } from './kit.js';

const ICONS = {
  water: '<path d="M8 1.5c2.2 2.6 4 4.7 4 6.7A4 4 0 0 1 4 8.2c0-2 1.8-4.1 4-6.7z" fill="currentColor"/>',
  air: '<path d="M2 5h7a2 2 0 1 0-2-2M2 8h9a2 2 0 1 1-2 2M2 11h5" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round"/>',
  warm: '<path d="M8 1v3M8 12v3M1 8h3M12 8h3M3.1 3.1l2.1 2.1M10.8 10.8l2.1 2.1M12.9 3.1l-2.1 2.1M5.2 10.8l-2.1 2.1" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="8" r="2.2" fill="currentColor"/>',
  light: '<circle cx="8" cy="8" r="3.2" fill="currentColor"/><path d="M8 1v1.6M8 13.4V15M1 8h1.6M13.4 8H15M3.2 3.2l1.1 1.1M11.7 11.7l1.1 1.1M12.8 3.2l-1.1 1.1M4.3 11.7l-1.1 1.1" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>',
  soil: '<path d="M2 11h12M3 11c0-2 1.4-3.4 3-3.4S9 9 9 11" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round"/>',
};

function icon(name) {
  return `<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" style="flex:0 0 auto">${ICONS[name] || ICONS.soil}</svg>`;
}

function scene(spec) {
  return `<svg viewBox="0 0 1000 570" role="img" aria-label="كوب فيه قطن وبذرة، وحواليها شروط الإنبات">
    <defs>
      <linearGradient id="potG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#FCE4EE"/><stop offset="1" stop-color="#F7CBDD"/>
      </linearGradient>
      <linearGradient id="stemG" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stop-color="#2f9e6b"/><stop offset="1" stop-color="#63c98f"/>
      </linearGradient>
    </defs>

    <g id="sun" opacity="0.9">
      <circle cx="820" cy="120" r="54" fill="#ffd88a"/>
      <circle cx="820" cy="120" r="54" fill="none" stroke="#f5b94d" stroke-width="6"/>
      <g stroke="#f5b94d" stroke-width="9" stroke-linecap="round">
        <path d="M820 34v-22M820 228v22M734 120h-22M928 120h22M760 60l-16-16M880 180l16 16M880 60l16-16M760 180l-16 16"/>
      </g>
    </g>

    <g id="air" opacity="0.85" stroke="#7fb6e8" stroke-width="7" fill="none" stroke-linecap="round">
      <path d="M120 150h120a26 26 0 1 0-26-26"/>
      <path d="M120 196h150a26 26 0 1 1-26 26"/>
      <path d="M120 242h100"/>
    </g>

    <g id="drops" opacity="0.95" fill="#6fb4ee">
      <path d="M640 74c14 18 26 30 26 43a26 26 0 1 1-52 0c0-13 12-25 26-43z"/>
      <path d="M700 132c10 13 19 22 19 31a19 19 0 1 1-38 0c0-9 9-18 19-31z" opacity=".8"/>
      <path d="M604 146c9 12 17 20 17 28a17 17 0 1 1-34 0c0-8 8-16 17-28z" opacity=".7"/>
    </g>

    <g id="lightRays" opacity="0">
      <path d="M60 40 L300 470 L120 470 Z" fill="#ffe9a8" opacity=".45"/>
    </g>

    <ellipse cx="500" cy="466" rx="250" ry="26" fill="#FBE3EC"/>

    <g id="cup">
      <path d="M330 250h340l-34 216a26 26 0 0 1-26 22H390a26 26 0 0 1-26-22z" fill="url(#potG)" stroke="#F0B8CE" stroke-width="5"/>
      <path d="M352 300h296l-8 52H360z" fill="#F4BCD3" opacity=".55"/>
    </g>

    <g id="sprout" opacity="0">
      <path d="M500 430 C500 380 500 340 500 300" stroke="url(#stemG)" stroke-width="16" fill="none" stroke-linecap="round"/>
      <path d="M500 350 C452 344 424 316 420 282 C466 282 494 306 500 340Z" fill="#4bb87d"/>
      <path d="M500 316 C548 310 576 282 580 248 C534 248 506 272 500 306Z" fill="#63c98f"/>
    </g>

    <g id="seed">
      <ellipse cx="500" cy="404" rx="46" ry="34" fill="#b98a52" stroke="#8f6636" stroke-width="4" transform="rotate(-8 500 404)"/>
      <path d="M478 392c14-8 34-8 46 2" stroke="#8f6636" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    </g>

    <text id="sceneLabel" x="500" y="540" text-anchor="middle" font-family="system-ui,Tahoma,sans-serif"
      font-size="40" font-weight="800" fill="#A61E4D">اضغط «شغّل التجربة»</text>
  </svg>`;
}

export function render(spec) {
  const conditions = spec.conditions || [];
  const predict = spec.predict || null;

  const controls = `
    <p class="hint">اضغط على أي شرط تشيله أو ترجّعه، وبعدين شغّل التجربة.</p>
    <div class="chips" id="condChips" style="margin-top:9px">
      ${conditions
        .map(
          (c) => `<button type="button" class="chip${c.on ? ' need-on' : ''}" data-k="${esc(c.key)}" aria-pressed="${c.on ? 'true' : 'false'}">
            ${icon(c.icon || c.key)} ${esc(c.name)}
          </button>`
        )
        .join('')}
    </div>
    <p class="hint" id="condHint" style="margin-top:9px">${esc(spec.tip || 'جرّب تشيل شرط واحد في المرة عشان تشوف أثره لوحده.')}</p>
  `;

  const actions = `
    ${predict ? `<button class="btn btn-ghost" id="predictBtn" type="button">توقّع الأول</button>` : ''}
    <button class="btn btn-primary" id="runBtn" type="button">شغّل التجربة</button>
    <button class="btn btn-ghost" id="resetBtn" type="button">رجّع الشروط</button>
  `;

  const meters = [
    { key: 'res', label: 'نتيجة التجربة', value: 'لسه ما اشتغلتش', wide: true },
    { key: 'runs', label: 'عدد التجارب', value: ar(0) },
    { key: 'right', label: 'توقعاتك صح', value: ar(0) },
  ];

  const data = {
    conditions,
    setup: spec.setup || '',
    predict,
    okTitle: spec.okTitle || 'البذرة نبتت',
    okDesc: spec.okDesc || '',
    failTitle: spec.failTitle || 'البذرة ما نبتتش',
    noPredict: spec.noPredict || 'اختار توقعك الأول، وبعدين شغّل التجربة.',
  };

  const runtime = `
  var st = { on: {}, runs: 0, right: 0, prediction: null, ranOnce: false };
  (SIM.conditions || []).forEach(function(c){ st.on[c.key] = !!c.on; });

  var chips = Array.prototype.slice.call(document.querySelectorAll('#condChips .chip'));

  function paintScene(){
    var on = st.on;
    $('sun').setAttribute('opacity', on.warm ? '1' : '0.18');
    $('air').setAttribute('opacity', on.air ? '0.85' : '0.12');
    $('drops').setAttribute('opacity', on.water ? '0.95' : '0.08');
    $('lightRays').setAttribute('opacity', on.light ? '1' : '0');
  }
  function paintChips(){
    chips.forEach(function(b){
      var k = b.getAttribute('data-k');
      b.classList.toggle('need-on', !!st.on[k]);
      b.setAttribute('aria-pressed', st.on[k] ? 'true' : 'false');
    });
  }
  function missing(){
    return (SIM.conditions || []).filter(function(c){ return c.need && !st.on[c.key]; });
  }
  function toggle(key){
    st.on[key] = !st.on[key];
    paintChips(); paintScene();
    var c = (SIM.conditions || []).filter(function(x){ return x.key === key; })[0];
    if (c){
      var on = st.on[key];
      if (!c.need && on) setNow(c.name + ' مش شرط', '', c.note || 'الشرط ده مش لازم للإنبات.');
      else if (!c.need && !on) setNow(c.name + ' مش شرط', '', c.note || 'الشرط ده مش لازم للإنبات.');
      else if (on) setNow(c.name + ' موجود', '', c.note || 'الشرط ده متوفر دلوقتي.');
      else setNow(c.name + ' ناقص', '', c.missing || 'من غير الشرط ده العملية مش هتتم.');
    }
  }
  chips.forEach(function(b){ b.addEventListener('click', function(){ toggle(b.getAttribute('data-k')); }); });

  function run(){
    if (SIM.predict && st.prediction === null){
      setNow('اختار توقعك الأول', '', SIM.noPredict);
      $('predictBtn').classList.add('shake');
      setTimeout(function(){ $('predictBtn').classList.remove('shake'); }, 400);
      return;
    }
    st.runs++;
    var miss = missing();
    var ok = miss.length === 0;
    $('sprout').setAttribute('opacity', ok ? '1' : '0');
    $('seed').setAttribute('opacity', ok ? '0.35' : '1');
    var label = $('sceneLabel');
    label.textContent = ok ? 'نبتت' : 'ما نبتتش';
    label.setAttribute('fill', ok ? '#127a51' : '#a3243f');

    if (ok){
      setNow(SIM.okTitle, 'التجربة ' + ar(st.runs), SIM.okDesc);
      setMeter('res', 'نبتت', 'كل الشروط موجودة');
      setProg(100);
    } else {
      setNow(SIM.failTitle, 'التجربة ' + ar(st.runs), miss[0].missing || '');
      setMeter('res', 'ما نبتتش', 'ناقص: ' + miss.map(function(c){ return c.name; }).join('، '));
      setProg(Math.round((1 - miss.length / Math.max(1, (SIM.conditions || []).filter(function(c){ return c.need; }).length)) * 100));
    }
    setMeter('runs', ar(st.runs));

    if (SIM.predict && st.prediction !== null){
      var said = st.prediction;
      var truth = ok ? 0 : 1;
      if (said === truth){ st.right++; setMeter('right', ar(st.right), 'توقعك كان صح'); }
      else setMeter('right', ar(st.right), 'توقعك كان غلط — التجربة هي اللي بتحكم');
    }
    if (!st.ranOnce){
      st.ranOnce = true;
      if (SIM.quiz && SIM.quiz.length) Quiz($('quizSlot'), SIM.quiz);
    }
  }

  $('runBtn').addEventListener('click', run);
  $('resetBtn').addEventListener('click', function(){
    (SIM.conditions || []).forEach(function(c){ st.on[c.key] = !!c.on; });
    st.prediction = null;
    $('sprout').setAttribute('opacity', '0');
    $('seed').setAttribute('opacity', '1');
    $('sceneLabel').textContent = 'اضغط «شغّل التجربة»';
    $('sceneLabel').setAttribute('fill', '#A61E4D');
    paintChips(); paintScene(); setProg(0);
    setMeter('res', 'لسه ما اشتغلتش', '');
    setNow('رجّعنا الشروط زي الأول', '', 'جرّب تشيل شرط واحد بس وشوف الفرق.');
  });

  if (SIM.predict){
    $('predictBtn').addEventListener('click', function(){
      var slot = $('quizSlot');
      var h = '<div class="q"><p class="qtext">' + SIM.predict.q + '</p><div class="qopts">';
      SIM.predict.options.forEach(function(o, i){ h += '<button class="btn btn-ghost" data-p="' + i + '" type="button">' + o + '</button>'; });
      h += '</div></div>';
      slot.innerHTML = h;
      Array.prototype.forEach.call(slot.querySelectorAll('.qopts .btn'), function(b){
        b.addEventListener('click', function(){
          st.prediction = Number(b.getAttribute('data-p'));
          $('predictBtn').textContent = 'توقعك: ' + b.textContent;
          Array.prototype.forEach.call(slot.querySelectorAll('.qopts .btn'), function(x){ x.disabled = true; });
          b.classList.add('ok');
          setNow('توقعك اتسجل', '', 'دلوقتي شغّل التجربة وشوف كلامك صح ولا لأ.');
          slot.innerHTML = '';
        });
      });
    });
  }

  paintChips(); paintScene();
  setNow('ابدأ التجربة', '', SIM.setup || '');
  setProg(0);
  ${WHATIF_RUNTIME}
  `;

  return shell({
    title: spec.title,
    subtitle: spec.subtitle || '',
    subject: spec.subject,
    grades: spec.gradesText,
    lesson: spec.lesson,
    page: spec.page,
    about: spec.setup,
    scene: scene(spec),
    actions,
    controlsTitle: spec.controlsTitle || 'شروط التجربة',
    controls,
    meters,
    whatif: spec.whatif,
    teach: spec.teach,
    footer: spec.footer || 'محاكاة تعليمية مبسّطة — جرّب شرط واحد في المرة عشان تشوف أثره لوحده.',
    source: spec.source,
    data,
    runtime,
  });
}
