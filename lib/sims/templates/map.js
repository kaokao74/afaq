// ===========================================================
// قالب «خريطة الإحداثيات»: خطوط الطول ودوائر العرض.
// المستوى ده مستوى إحداثيات حقيقي (مش رسم جغرافي) — عشان كده
// أي نقطة بتتحط على إحداثياتها الحقيقية من غير تقريب.
// الطالب بيدوس على مكان ويشوف خط العرض وخط الطول بتوعه.
// ===========================================================
import { esc, ar, shell, WHATIF_RUNTIME } from './kit.js';
import { GOVERNORATES, REGIONS, regionColor, EGYPT_MAP } from '../../egypt-map.js';

const W = 720;
const PLOT = { x: 54, y: 40, w: 606, h: 430 };

function egyptShapes() {
  return GOVERNORATES.map((g) => ({
    name: g.ar,
    cap: g.cap,
    reg: g.reg,
    d: g.d,
    cx: g.cx,
    cy: g.cy,
    color: regionColor(g.reg),
  }));
}

export function render(spec) {
  if (spec.mapSource === 'egypt') return renderEgypt(spec);
  const latMin = Number(spec.latMin ?? 15);
  const latMax = Number(spec.latMax ?? 40);
  const lonMin = Number(spec.lonMin ?? 15);
  const lonMax = Number(spec.lonMax ?? 45);
  const gridStep = Number(spec.gridStep ?? 5);
  const box = spec.box || null;
  const markers = spec.markers || [];
  const lines = spec.lines || [];

  const controls = `
    <p class="hint">${esc(spec.hint || 'دوس على أي مكان على الشبكة، وشوف خط العرض وخط الطول بتوعه.')}</p>
    <div class="chips" style="margin-top:9px">
      ${markers
        .map(
          (m, i) =>
            `<button type="button" class="chip" data-m="${i}">${esc(m.name)}</button>`
        )
        .join('')}
    </div>
    <div class="chips" style="margin-top:9px">
      <button type="button" class="chip on" id="gridBtn">خطوط الشبكة</button>
      <button type="button" class="chip" id="boxBtn">حدود ${esc(box ? box.label : 'المكان')}</button>
    </div>
  `;

  const scene = `<svg viewBox="0 0 ${W} 500" role="img" aria-label="مستوى إحداثيات عليه خطوط الطول ودوائر العرض">
    <rect x="${PLOT.x}" y="${PLOT.y}" width="${PLOT.w}" height="${PLOT.h}" rx="10" fill="#FFF9FC" stroke="#F5DCE6" stroke-width="2"/>
    <g id="grid"></g>
    <g id="boxG" opacity="0"></g>
    <g id="linesG"></g>
    <g id="marks"></g>
    <text x="${PLOT.x + 4}" y="${PLOT.y - 12}" direction="ltr" text-anchor="start" font-family="system-ui,Tahoma,sans-serif" font-size="18" font-weight="800" fill="#8e7f89">شمال</text>
    <text x="${PLOT.x + PLOT.w - 4}" y="${PLOT.y + PLOT.h + 30}" direction="rtl" text-anchor="end" font-family="system-ui,Tahoma,sans-serif" font-size="18" font-weight="800" fill="#8e7f89">شرق</text>
  </svg>`;

  const meters = [
    { key: 'pick', label: 'المكان المختار', value: 'لسه مفيش', wide: true },
    { key: 'lat', label: 'خط العرض', value: '—' },
    { key: 'lon', label: 'خط الطول', value: '—' },
  ];

  const data = {
    latMin, latMax, lonMin, lonMax, gridStep,
    plot: PLOT,
    box,
    markers,
    lines,
    boxLabel: box ? box.label : '',
  };

  const runtime = `
  var st = { pick: -1, grid: true, box: !!SIM.box };

  function xOf(lon){ return SIM.plot.x + (lon - SIM.lonMin) / (SIM.lonMax - SIM.lonMin) * SIM.plot.w; }
  function yOf(lat){ return SIM.plot.y + (SIM.latMax - lat) / (SIM.latMax - SIM.latMin) * SIM.plot.h; }
  function deg(v){ return ar(Math.abs(v)) + '°'; }

  function drawGrid(){
    var h = '';
    for (var lon = SIM.lonMin; lon <= SIM.lonMax + 0.001; lon += SIM.gridStep){
      var x = xOf(lon);
      h += '<line x1="' + x + '" y1="' + SIM.plot.y + '" x2="' + x + '" y2="' + (SIM.plot.y + SIM.plot.h) + '" stroke="#F5DCE6" stroke-width="2"/>';
      h += '<text x="' + x + '" y="' + (SIM.plot.y + SIM.plot.h + 22) + '" text-anchor="middle" font-family="system-ui,Tahoma,sans-serif" font-size="19" font-weight="700" fill="#8e7f89">' + ar(lon) + '°</text>';
    }
    for (var lat = SIM.latMin; lat <= SIM.latMax + 0.001; lat += SIM.gridStep){
      var y = yOf(lat);
      h += '<line x1="' + SIM.plot.x + '" y1="' + y + '" x2="' + (SIM.plot.x + SIM.plot.w) + '" y2="' + y + '" stroke="#F5DCE6" stroke-width="2"/>';
      h += '<text x="' + (SIM.plot.x - 8) + '" y="' + (y + 6) + '" text-anchor="end" font-family="system-ui,Tahoma,sans-serif" font-size="19" font-weight="700" fill="#8e7f89">' + ar(lat) + '°</text>';
    }
    $('grid').innerHTML = h;
    $('grid').setAttribute('opacity', st.grid ? '1' : '0');
  }
  function drawBox(){
    var g = $('boxG');
    if (!SIM.box){ g.innerHTML = ''; return; }
    var x1 = xOf(SIM.box.lonMin), x2 = xOf(SIM.box.lonMax);
    var y1 = yOf(SIM.box.latMax), y2 = yOf(SIM.box.latMin);
    g.innerHTML = '<rect x="' + x1 + '" y="' + y1 + '" width="' + (x2 - x1) + '" height="' + (y2 - y1) +
      '" rx="12" fill="#D6336C" fill-opacity="0.08" stroke="#D6336C" stroke-width="3.5" stroke-dasharray="10 7"/>' +
      '<text x="' + (x1 + 26) + '" y="' + (y2 - 44) + '" text-anchor="start" font-family="system-ui,Tahoma,sans-serif" font-size="26" font-weight="800" fill="#A61E4D" stroke="#FFF9FC" stroke-width="6" paint-order="stroke">' + SIM.box.label + '</text>';
    g.setAttribute('opacity', st.box ? '1' : '0');
  }
  function drawLines(){
    var h = '';
    (SIM.lines || []).forEach(function(l){
      if (l.lat != null){
        var y = yOf(l.lat);
        h += '<line x1="' + SIM.plot.x + '" y1="' + y + '" x2="' + (SIM.plot.x + SIM.plot.w) + '" y2="' + y + '" stroke="' + (l.color || '#e2699f') + '" stroke-width="3" stroke-dasharray="9 6"/>';
        h += '<text x="' + (SIM.plot.x + SIM.plot.w - 14) + '" y="' + (y + 26) + '" text-anchor="end" font-family="system-ui,Tahoma,sans-serif" font-size="19" font-weight="800" fill="' + (l.color || '#e2699f') + '" stroke="#FFF9FC" stroke-width="5" paint-order="stroke">' + l.label + ' · ' + ar(l.lat) + '°</text>';
      }
      if (l.lon != null){
        var x = xOf(l.lon);
        h += '<line x1="' + x + '" y1="' + SIM.plot.y + '" x2="' + x + '" y2="' + (SIM.plot.y + SIM.plot.h) + '" stroke="' + (l.color || '#7fb6e8') + '" stroke-width="3" stroke-dasharray="9 6"/>';
        h += '<text x="' + x + '" y="' + (SIM.plot.y + 20) + '" text-anchor="middle" font-family="system-ui,Tahoma,sans-serif" font-size="18" font-weight="800" fill="' + (l.color || '#7fb6e8') + '">' + l.label + '</text>';
      }
    });
    $('linesG').innerHTML = h;
  }
  function drawMarks(){
    var h = '';
    (SIM.markers || []).forEach(function(m, i){
      var x = xOf(m.lon), y = yOf(m.lat);
      var on = st.pick === i;
      var lx = x + (m.dx || 0), ly = y + (m.dy != null ? m.dy : -18);
      h += '<g data-m="' + i + '" style="cursor:pointer">' +
        '<circle cx="' + x + '" cy="' + y + '" r="24" fill="transparent"/>' +
        '<circle cx="' + x + '" cy="' + y + '" r="' + (on ? 12 : 9) + '" fill="' + (on ? '#D6336C' : '#E8598B') + '" stroke="#fff" stroke-width="3"/>' +
        '<text x="' + lx + '" y="' + ly + '" text-anchor="middle" font-family="system-ui,Tahoma,sans-serif" font-size="20" font-weight="800" fill="' + (on ? '#A61E4D' : '#5a4a55') + '" stroke="#FFF9FC" stroke-width="6" paint-order="stroke">' + m.name + '</text>' +
        '</g>';
    });
    $('marks').innerHTML = h;
    Array.prototype.forEach.call($('marks').querySelectorAll('g'), function(g){
      g.addEventListener('click', function(){ pick(Number(g.getAttribute('data-m'))); });
    });
  }
  function pick(i){
    var m = SIM.markers[i];
    if (!m) return;
    st.pick = i;
    drawMarks();
    setNow(m.name, deg(m.lat) + ' شمالاً · ' + deg(m.lon) + ' شرقاً', m.note || '');
    setMeter('pick', m.name);
    setMeter('lat', deg(m.lat) + ' ش');
    setMeter('lon', deg(m.lon) + ' ق');
    setProg(((i + 1) / Math.max(1, SIM.markers.length)) * 100);
  }

  Array.prototype.forEach.call(document.querySelectorAll('[data-m]'), function(b){
    if (b.tagName === 'BUTTON') b.addEventListener('click', function(){ pick(Number(b.getAttribute('data-m'))); });
  });
  if ($('gridBtn')) $('gridBtn').addEventListener('click', function(){
    st.grid = !st.grid;
    $('gridBtn').classList.toggle('on', st.grid);
    drawGrid();
  });
  if ($('boxBtn')) $('boxBtn').addEventListener('click', function(){
    st.box = !st.box;
    $('boxBtn').classList.toggle('on', st.box);
    drawBox();
  });

  drawGrid(); drawBox(); drawLines(); drawMarks();
  setNow(SIM.title, '', SIM.about || '');
  if (SIM.markers.length) pick(0);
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
    controlsTitle: spec.controlsTitle || 'الأماكن',
    controls,
    meters,
    whatif: spec.whatif,
    teach: spec.teach,
    footer: spec.footer || 'محاكاة تعليمية مبسّطة — المستوى ده مستوى إحداثيات: كل نقطة على إحداثياتها الحقيقية، مش رسم جغرافي.',
    source: spec.source,
    data: { ...data, about: spec.about || '', title: spec.title },
    runtime,
  });
}

// ===========================================================
// خريطة مصر الحقيقية: حدود المحافظات الـ٢٧ مرسومة SVG جوه الصفحة
// (مصدرها geoBoundaries، ورخصة ODbL — نفس الخريطة اللي في /map-egypt).
// الطالب بيدوس على محافظة فيشوف اسمها وعاصمتها وإقليمها.
// ===========================================================
function renderEgypt(spec) {
  const shapes = egyptShapes();
  const w = EGYPT_MAP.w;
  const h = EGYPT_MAP.h;

  const controls = `
    <p class="hint">${esc(spec.hint || 'دوس على أي محافظة تشوف اسمها وعاصمتها وإقليمها.')}</p>
    <div class="chips" style="margin-top:9px">
      ${REGIONS.map((r) => `<span class="chip" style="border-color:${r.color};color:${r.color};cursor:default">${esc(r.key)}</span>`).join('')}
    </div>
    <p class="hint" style="margin-top:9px">${esc(spec.regionsNote || 'الأقاليم: حضر، الوجه البحري، الصعيد، محافظات حدودية.')}</p>
  `;

  const paths = shapes
    .map(
      (g) =>
        `<path class="gov" data-name="${esc(g.name)}" data-cap="${esc(g.cap)}" data-reg="${esc(g.reg)}" d="${g.d}" fill="${g.color}22" stroke="${g.color}" stroke-width="2" stroke-linejoin="round" style="cursor:pointer"></path>`
    )
    .join('');

  const scene = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="خريطة محافظات مصر">
    <g id="govG">${paths}</g>
  </svg>`;

  const meters = [
    { key: 'gov', label: 'المحافظة', value: 'دوس على الخريطة', wide: true },
    { key: 'cap', label: 'العاصمة', value: '—' },
    { key: 'reg', label: 'الإقليم', value: '—' },
  ];

  const data = { mapSource: 'egypt', w, h, regionsNote: spec.regionsNote || '' };

  const runtime = `
  var st = { pick: '' };
  var paths = Array.prototype.slice.call(document.querySelectorAll('#govG .gov'));
  paths.forEach(function(p){
    p.addEventListener('click', function(){
      var name = p.getAttribute('data-name'), cap = p.getAttribute('data-cap'), reg = p.getAttribute('data-reg');
      st.pick = name;
      paths.forEach(function(x){ x.setAttribute('fill-opacity', x === p ? '0.85' : '1'); x.style.filter = x === p ? 'brightness(1.05)' : 'none'; });
      setMeter('gov', name);
      setMeter('cap', cap);
      setMeter('reg', reg);
      setNow(name, 'عاصمتها ' + cap, 'الإقليم: ' + reg + '. ' + (SIM.notes && SIM.notes[name] ? SIM.notes[name] : ''));
      setProg(100);
    });
  });
  setNow(SIM.title, '', SIM.about || '');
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
    controlsTitle: spec.controlsTitle || 'الأقاليم',
    controls,
    meters,
    whatif: spec.whatif,
    teach: spec.teach,
    footer: spec.footer || 'حدود المحافظات من geoBoundaries (رخصة ODbL) — الخريطة بتشتغل أوفلاين.',
    source: spec.source,
    data: { ...data, notes: spec.notes || {}, about: spec.about || '', title: spec.title },
    runtime,
  });
}
