'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { mapSettings, buildMapQuestions, buildMap, markerChoices, mapSummary } from '@/lib/games/map';
import { ar } from '@/lib/format';

// ===========================================================
// مستكشف الخرائط 3D — لوح خريطة مائل، علامات أسئلة، والمنطقة
// بتتلوّن لما الإجابة تبقى صح. الموبايل أولًا: دوس على العلامة.
// ===========================================================

const STAGE = '#1A0E16';
const BRAND = '#D6336C';

const css = {
  wrap: { position: 'relative', width: '100%', height: '100%', minHeight: 520, background: STAGE, overflow: 'hidden', borderRadius: 18, display: 'flex', flexDirection: 'column', fontFamily: 'inherit' },
  canvasHost: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  top: { position: 'absolute', top: 10, insetInline: 10, display: 'flex', gap: 6, justifyContent: 'space-between', pointerEvents: 'none' },
  chip: { background: 'rgba(214,51,108,.20)', border: '1px solid rgba(214,51,108,.5)', color: '#FFF', borderRadius: 999, padding: '6px 10px', fontSize: 12, fontWeight: 700, backdropFilter: 'blur(6px)' },
  sheet: { position: 'relative', flex: '0 0 auto', background: '#FFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: '11px 12px 12px', zIndex: 3 },
  head: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  lvl: { background: BRAND, color: '#FFF', borderRadius: 999, padding: '4px 10px', fontSize: 12, fontWeight: 800 },
  pts: { color: '#7A6672', fontSize: 12, fontWeight: 700 },
  q: { fontSize: 15.5, fontWeight: 800, lineHeight: 1.45, color: '#191316', margin: '2px 0 9px' },
  opt: { display: 'flex', alignItems: 'center', gap: 10, width: '100%', textAlign: 'right', background: '#FFF', border: '1.5px solid #F0CBD9', borderRadius: 12, padding: '10px 11px', marginBottom: 7, fontSize: 14, fontWeight: 600, color: '#191316' },
  key: { width: 24, height: 24, flex: '0 0 24px', display: 'grid', placeItems: 'center', background: '#FCEBF1', color: BRAND, borderRadius: 8, fontSize: 12, fontWeight: 800 },
  card: { position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', padding: 18, background: 'rgba(12,6,10,.32)', zIndex: 4 },
  inner: { width: '100%', maxWidth: 340, background: '#FFF', borderRadius: 20, padding: 18, textAlign: 'center' },
  title: { fontSize: 20, fontWeight: 900, color: '#191316', margin: '4px 0 10px' },
  row: { display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap', margin: '10px 0 14px' },
  small: { background: '#FCEBF1', color: '#8A2B4C', borderRadius: 999, padding: '6px 10px', fontSize: 12, fontWeight: 700 },
  cta: { width: '100%', border: 0, borderRadius: 14, padding: '14px 16px', background: BRAND, color: '#FFF', fontSize: 16, fontWeight: 800 },
  stats: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, margin: '12px 0' },
  stat: { background: '#FCEBF1', borderRadius: 12, padding: '10px 6px' },
  statN: { fontSize: 18, fontWeight: 900, color: BRAND },
  statL: { fontSize: 11, color: '#7A6672', fontWeight: 700 },
  hint: { position: 'absolute', bottom: 10, insetInline: 0, textAlign: 'center', color: 'rgba(255,255,255,.72)', fontSize: 12, pointerEvents: 'none' },
};

// رسم لوح الخريطة على كانفس: بحر، دلتا، نهر، صحرا، جبال — كفاية للشكل
function drawMapTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#EAD9B8';
  x.fillRect(0, 0, 512, 512);
  // بحر (شمال)
  const sea = x.createLinearGradient(0, 0, 0, 150);
  sea.addColorStop(0, '#2E6E8E');
  sea.addColorStop(1, '#3F8AA8');
  x.fillStyle = sea;
  x.beginPath();
  x.moveTo(0, 0);
  x.lineTo(512, 0);
  x.lineTo(512, 96);
  x.bezierCurveTo(360, 140, 200, 84, 0, 128);
  x.closePath();
  x.fill();
  // دلتا خضرا
  x.fillStyle = '#9CB86A';
  x.beginPath();
  x.moveTo(232, 108);
  x.bezierCurveTo(190, 150, 150, 190, 120, 250);
  x.bezierCurveTo(200, 232, 268, 190, 300, 128);
  x.closePath();
  x.fill();
  // صحرا
  x.fillStyle = '#E3C48D';
  x.beginPath();
  x.moveTo(330, 150);
  x.bezierCurveTo(430, 120, 500, 190, 500, 300);
  x.bezierCurveTo(460, 420, 350, 430, 320, 350);
  x.closePath();
  x.fill();
  // نهر
  x.strokeStyle = '#3F8AA8';
  x.lineWidth = 9;
  x.lineCap = 'round';
  x.beginPath();
  x.moveTo(268, 122);
  x.bezierCurveTo(240, 220, 262, 320, 236, 470);
  x.stroke();
  // جبال (مثلثات)
  x.fillStyle = '#B08A5A';
  for (let i = 0; i < 7; i += 1) {
    const bx = 90 + i * 26;
    const by = 330 + (i % 3) * 34;
    x.beginPath();
    x.moveTo(bx, by);
    x.lineTo(bx + 14, by - 26);
    x.lineTo(bx + 28, by);
    x.closePath();
    x.fill();
  }
  // شبكة خفيفة
  x.strokeStyle = 'rgba(120,90,60,.18)';
  x.lineWidth = 1;
  for (let i = 1; i < 8; i += 1) {
    x.beginPath();
    x.moveTo((512 / 8) * i, 0);
    x.lineTo((512 / 8) * i, 512);
    x.stroke();
    x.beginPath();
    x.moveTo(0, (512 / 8) * i);
    x.lineTo(512, (512 / 8) * i);
    x.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 2;
  return tex;
}

export default function MapGame3D({ spec, onAnswer, onFinish, autoStart = false, preview = null }) {
  const st = useMemo(() => mapSettings(spec), [spec]);
  const questions = useMemo(() => buildMapQuestions(spec), [spec]);
  const marks = useMemo(() => buildMap(questions.length), [questions.length]);
  const choices = useMemo(() => questions.map((q, i) => markerChoices(q, questions, i)), [questions]);

  const [phase, setPhase] = useState(preview || autoStart ? 'play' : 'intro');
  const [qi, setQi] = useState(preview && preview.ask ? 0 : -1);
  const [pick, setPick] = useState(null);
  const [pickedLabel, setPickedLabel] = useState(null);
  const [hud, setHud] = useState({ found: 0, score: 0, mistakes: 0 });
  const [result, setResult] = useState(null);
  const [noGL, setNoGL] = useState(false);
  const mountRef = useRef(null);
  const stateRef = useRef({ found: [], score: 0, correct: 0, mistakes: 0, done: false });
  const openRef = useRef(qi >= 0);
  useEffect(() => { openRef.current = qi >= 0; }, [qi]);

  useEffect(() => {
    if (!mountRef.current) return undefined;
    let alive = true;
    let raf = 0;
    let cleanup = () => {};

    (async () => {
      let THREE;
      try { THREE = await import('three'); } catch { if (alive) setNoGL(true); return; }
      const host = mountRef.current;
      if (!host || !alive) return;
      let renderer;
      try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch { if (alive) setNoGL(true); return; }
      renderer.setPixelRatio(Math.min(1.75, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1));
      renderer.setSize(host.clientWidth || 390, host.clientHeight || 460, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      host.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.fog = new THREE.Fog(0x24142A, 30, 70);
      const camera = new THREE.PerspectiveCamera(46, (host.clientWidth || 390) / (host.clientHeight || 460), 0.1, 200);
      camera.position.set(0, 10.4, 11.6);
      camera.lookAt(0, -1.5, 0);

      // سماء متدرجة
      const skyC = document.createElement('canvas');
      skyC.width = 8;
      skyC.height = 128;
      const sc = skyC.getContext('2d');
      const g = sc.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, '#2A0F26');
      g.addColorStop(0.6, '#6B2450');
      g.addColorStop(1, '#C46A6A');
      sc.fillStyle = g;
      sc.fillRect(0, 0, 8, 128);
      scene.add(new THREE.Mesh(new THREE.SphereGeometry(80, 18, 12), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(skyC), side: THREE.BackSide, fog: false })));

      scene.add(new THREE.AmbientLight(0xffffff, 0.95));
      scene.add(new THREE.HemisphereLight(0xffe6f0, 0x33202E, 1.15));
      const key = new THREE.DirectionalLight(0xfff0f5, 1.15);
      key.position.set(4, 10, 6);
      scene.add(key);

      // ترابيزة تحت اللوح عشان مفيش فراغ تحت الإطار
      const table = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0x2A1524, roughness: 1 }));
      table.rotation.x = -Math.PI / 2;
      table.position.set(0, -0.55, 0);
      scene.add(table);
      // اللوح
      const board = new THREE.Mesh(new THREE.BoxGeometry(9, 0.3, 9), [
        new THREE.MeshStandardMaterial({ color: 0x8A6A4A }),
        new THREE.MeshStandardMaterial({ color: 0x8A6A4A }),
        new THREE.MeshStandardMaterial({ map: drawMapTexture(THREE), roughness: 0.9 }),
        new THREE.MeshStandardMaterial({ color: 0x6B4A34 }),
        new THREE.MeshStandardMaterial({ color: 0x6B4A34 }),
        new THREE.MeshStandardMaterial({ color: 0x6B4A34 }),
      ]);
      board.position.y = -0.15;
      scene.add(board);
      // إطار
      const frame = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.16, 9.5), new THREE.MeshStandardMaterial({ color: BRAND, emissive: 0x5A0F28, emissiveIntensity: 0.35 }));
      frame.position.y = -0.36;
      scene.add(frame);

      // العلامات: دبوس + كرة مرقّمة
      const pins = marks.map((m, i) => {
        const grp = new THREE.Group();
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.5, 8), new THREE.MeshStandardMaterial({ color: 0xFFF3F7 }));
        stem.position.y = 0.25;
        grp.add(stem);
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12), new THREE.MeshStandardMaterial({ color: BRAND, emissive: 0x4A0C22, emissiveIntensity: 0.5 }));
        ball.position.y = 0.62;
        grp.add(ball);
        const wx = (m.x - 0.5) * 8.6;
        const wz = (m.y - 0.5) * 8.6;
        grp.position.set(wx, 0.02, wz);
        grp.userData = { i, wx, wz };
        scene.add(grp);
        // دايرة على الأرض بتوضّح المنطقة
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.44, 20), new THREE.MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.5 }));
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(wx, 0.02, wz);
        scene.add(ring);
        return { grp, ball, ring };
      });

      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let t = 0;

      function onPointer(e) {
        if (openRef.current || stateRef.current.done) return;
        const r = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
        pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(pins.map((p) => p.ball), false);
        if (!hits.length) return;
        const idx = pins.findIndex((p) => p.ball === hits[0].object);
        if (idx >= 0 && !stateRef.current.found.includes(idx)) setQi(idx);
      }
      renderer.domElement.addEventListener('pointerdown', onPointer);

      function tick(now) {
        if (!alive) return;
        const dt = Math.min(0.05, (now - t) / 1000 || 0.016);
        t = now;
        // دوران لطيف للوحة عشان الإحساس بالمجسم
        const sway = Math.sin(now / 2600) * 0.05;
        scene.rotation.y = sway;
        pins.forEach((p, i) => {
          p.ball.position.y = 0.62 + Math.sin(now / 520 + i) * 0.05;
          const found = stateRef.current.found.includes(i);
          p.ball.material.color.setHex(found ? 0x2E9E6B : 0xD6336C);
          p.ring.material.color.setHex(found ? 0x2E9E6B : 0xFFFFFF);
        });
        renderer.render(scene, camera);
        raf = requestAnimationFrame(tick);
      }
      raf = requestAnimationFrame(tick);

      const ro = new ResizeObserver(() => {
        const w = host.clientWidth || 390;
        const h = host.clientHeight || 460;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      });
      ro.observe(host);

      cleanup = () => {
        ro.disconnect();
        cancelAnimationFrame(raf);
        renderer.domElement.removeEventListener('pointerdown', onPointer);
        renderer.dispose();
        if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
      };
    })();

    return () => { alive = false; cleanup(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, marks, questions.length]);

  function answer(choice) {
    const q = questions[qi];
    if (!q || pick) return;
    const ok = String(choice || '').trim() === String(q.answer || '').trim();
    setPick(ok ? 'correct' : 'wrong');
    setPickedLabel(String(choice || ''));
    const sim = stateRef.current;
    if (ok) { sim.score += q.points; sim.correct += 1; sim.found.push(qi); }
    else sim.mistakes += 1;
    setHud({ found: sim.found.length, score: sim.score, mistakes: sim.mistakes });
    if (onAnswer) { try { onAnswer({ ok, given: choice, index: qi, item: q }); } catch { /* */ } }
    setTimeout(() => {
      setPick(null);
      setPickedLabel(null);
      setQi(-1);
      if (sim.mistakes >= st.mistakes || sim.found.length >= questions.length) {
        if (!sim.done) {
          sim.done = true;
          const sum = mapSummary({ score: sim.score, correct: sim.correct, total: questions.length, mistakes: sim.mistakes, mistakesMax: st.mistakes });
          setResult(sum);
          if (onFinish) { try { onFinish(sum); } catch { /* */ } }
        }
      }
    }, 800);
  }

  const num = (v) => ar(v);
  const q = qi >= 0 ? questions[qi] : null;

  return (
    <div style={css.wrap}>
      <div ref={mountRef} style={css.canvasHost} />
      {phase === 'play' && (
        <div style={css.top}>
          <span style={css.chip}>مناطق {num(hud.found)} من {num(questions.length)}</span>
          <span style={css.chip}>{num(hud.score)} نقطة</span>
          <span style={css.chip}>أخطاء {num(hud.mistakes)} من {num(st.mistakes)}</span>
        </div>
      )}
      {phase === 'play' && !q && !result && <div style={css.hint}>دوس على أي علامة على الخريطة</div>}
      {noGL && phase === 'play' && (
        <div style={{ position: 'absolute', top: 52, insetInline: 12, color: '#FFD9E6', fontSize: 12, textAlign: 'center' }}>
          المتصفح مش مشغّل الرسومات ثلاثية الأبعاد — الأسئلة شغالة من اللستة تحت.
        </div>
      )}
      {noGL && phase === 'play' && !q && !result && (
        <div style={{ position: 'absolute', bottom: 8, insetInline: 8, display: 'flex', gap: 6 }}>
          {marks.map((m, i) => (
            <button key={i} type="button" onClick={() => setQi(i)} style={{ flex: 1, border: '1px solid rgba(214,51,108,.45)', background: 'rgba(214,51,108,.12)', color: '#FFF', borderRadius: 9, padding: '6px 4px', fontSize: 11, fontWeight: 700 }}>
              {num(i + 1)}
            </button>
          ))}
        </div>
      )}

      {q && (
        <div style={css.sheet}>
          <div style={css.head}>
            <span style={css.lvl}>مستوى {num(q.level)}</span>
            <span style={css.pts}>{num(q.points)} نقطة</span>
          </div>
          <p style={css.q}>{q.prompt}</p>
          {choices[qi].map((c, i) => {
            const isRight = String(c).trim() === String(q.answer).trim();
            const isPicked = pickedLabel != null && String(c).trim() === pickedLabel;
            const bg = pick && isRight ? '#E8F7EF' : pick === 'wrong' && isPicked ? '#FDECEC' : '#FFF';
            const bd = pick && isRight ? '#1F7A5C' : pick === 'wrong' && isPicked ? '#C0392B' : '#F0CBD9';
            return (
              <button key={c + i} type="button" disabled={Boolean(pick)} onClick={() => answer(c)} style={{ ...css.opt, background: bg, borderColor: bd }}>
                <span style={css.key}>{num(i + 1)}</span>
                <span style={{ flex: 1 }}>{c}</span>
              </button>
            );
          })}
        </div>
      )}

      {phase === 'intro' && (
        <div style={css.card}>
          <div style={css.inner}>
            <svg width="46" height="46" viewBox="0 0 24 24" aria-hidden="true" style={{ display: 'block', margin: '0 auto' }}>
              <path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z" fill="#D6336C" />
              <path d="M9 4v13.5M15 6.5V20" stroke="#FFF" strokeWidth="1.3" />
            </svg>
            <h2 style={css.title}>مستكشف الخرائط</h2>
            <p style={{ margin: '0 0 6px', color: '#7A6672', fontSize: 13.5, lineHeight: 1.6 }}>
              دوس على العلامة، جاوب السؤال، والمنطقة بتتلوّن لما تجاوب صح.
            </p>
            <div style={css.row}>
              <span style={css.small}>{num(questions.length)} منطقة</span>
              <span style={css.small}>{num(st.mistakes)} أخطاء مسموحة</span>
              <span style={css.small}>مستوى {num(st.range.min)}–{num(st.range.max)}</span>
            </div>
            <button type="button" style={css.cta} onClick={() => setPhase('play')}>يلا نستكشف</button>
          </div>
        </div>
      )}

      {result && (
        <div style={css.card}>
          <div style={css.inner}>
            <h2 style={css.title}>{result.correct === result.total ? 'استكشفت الخريطة كلها!' : 'خلصت الجولة'}</h2>
            <div style={css.stats}>
              <div style={css.stat}><div style={css.statN}>{num(result.score)}</div><div style={css.statL}>نقطة</div></div>
              <div style={css.stat}><div style={css.statN}>{num(result.correct)} من {num(result.total)}</div><div style={css.statL}>مناطق</div></div>
              <div style={css.stat}><div style={css.statN}>{'★'.repeat(result.stars) || '—'}</div><div style={css.statL}>تقييم</div></div>
            </div>
            <button type="button" style={css.cta} onClick={() => window.location.reload()}>العب تاني</button>
          </div>
        </div>
      )}
    </div>
  );
}
