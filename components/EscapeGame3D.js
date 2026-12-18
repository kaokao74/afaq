'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { escapeSettings, buildEscapeQuestions, buildLocks, lockChoices, applyEscapeAnswer, escapeSummary } from '@/lib/games/escape';
import { ar } from '@/lib/format';

// ===========================================================
// غرفة الهروب 3D — أوضة بأقفال على الحيطة، كل قفل سؤال،
// وكل ما قفل يفتح الباب بيقرب يفتح. الموبايل أولًا: دوس على القفل.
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

export default function EscapeGame3D({ spec, onAnswer, onFinish, autoStart = false, preview = null }) {
  const st = useMemo(() => escapeSettings(spec), [spec]);
  const questions = useMemo(() => buildEscapeQuestions(spec), [spec]);
  const locks = useMemo(() => buildLocks(questions.length), [questions.length]);
  const choices = useMemo(() => questions.map((q, i) => lockChoices(q, questions, i)), [questions]);

  const [phase, setPhase] = useState(preview || autoStart ? 'play' : 'intro');
  const [qi, setQi] = useState(preview && preview.ask ? 0 : -1);
  const [pick, setPick] = useState(null);
  const [pickedLabel, setPickedLabel] = useState(null);
  const [hud, setHud] = useState({ open: 0, score: 0, attempts: st.attempts });
  const [result, setResult] = useState(null);
  const [noGL, setNoGL] = useState(false);
  const mountRef = useRef(null);
  const stateRef = useRef({ open: [], attemptsLeft: st.attempts, score: 0, correct: 0, wrong: 0, done: false, escaped: false, totalLocks: questions.length });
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
      scene.background = new THREE.Color(0x2A1526);
      scene.fog = new THREE.Fog(0x2A1526, 12, 34);
      const camera = new THREE.PerspectiveCamera(58, (host.clientWidth || 390) / (host.clientHeight || 460), 0.1, 100);
      camera.position.set(0, 2.7, 9.4);
      camera.lookAt(0, 2.0, -2.4);

      scene.add(new THREE.AmbientLight(0xffe9f1, 1.0));
      scene.add(new THREE.HemisphereLight(0xffd7e6, 0x3A2032, 1.0));
      const lamp = new THREE.PointLight(0xffd0e0, 1.5, 22);
      lamp.position.set(0, 4.2, 2.4);
      scene.add(lamp);
      const lamp2 = new THREE.PointLight(0x9A5BFF, 1.1, 18);
      lamp2.position.set(-3.2, 2.4, -1);
      scene.add(lamp2);

      // الأوضة: أرضية + حيطة خلفية + حيطتين جانبيتين + سقف
      const wallMat = new THREE.MeshStandardMaterial({ color: 0x8F6577, roughness: 0.95 });
      const floorMat = new THREE.MeshStandardMaterial({ color: 0x5A3547, roughness: 1 });
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), floorMat);
      floor.rotation.x = -Math.PI / 2;
      scene.add(floor);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), wallMat);
      back.position.set(0, 3, -3.2);
      scene.add(back);
      [-1, 1].forEach((sx) => {
        const side = new THREE.Mesh(new THREE.PlaneGeometry(9, 8), wallMat);
        side.position.set(sx * 5.2, 3, 1.4);
        side.rotation.y = -sx * Math.PI / 2;
        scene.add(side);
      });
      const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({ color: 0x3A2032, roughness: 1 }));
      ceiling.rotation.x = Math.PI / 2;
      ceiling.position.y = 6;
      scene.add(ceiling);

      // الباب
      const doorGrp = new THREE.Group();
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.7, 3, 0.16), new THREE.MeshStandardMaterial({ color: 0x2F5D7A, roughness: 0.75 }));
      door.position.set(0, 1.5, 0);
      doorGrp.add(door);
      // إطار خشبي حوالين الباب
      const frameMat = new THREE.MeshStandardMaterial({ color: 0xD9C7A0, roughness: 0.7 });
      const fTop = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 0.24), frameMat);
      fTop.position.set(0, 3.05, 0.02);
      doorGrp.add(fTop);
      [-1, 1].forEach((sx) => {
        const fSide = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.1, 0.24), frameMat);
        fSide.position.set(sx * 0.94, 1.55, 0.02);
        doorGrp.add(fSide);
      });
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), new THREE.MeshStandardMaterial({ color: 0xF2C14E, metalness: 0.75, roughness: 0.25 }));
      knob.position.set(0.62, 1.45, 0.16);
      doorGrp.add(knob);
      const knobPlate = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.06), new THREE.MeshStandardMaterial({ color: 0xF2C14E, metalness: 0.7, roughness: 0.3 }));
      knobPlate.position.set(0.62, 1.45, 0.1);
      doorGrp.add(knobPlate);
      doorGrp.position.set(0, 0, -3.05);
      scene.add(doorGrp);
      // نور بيبان من تحت الباب
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.16), new THREE.MeshBasicMaterial({ color: 0xFFE3A8, transparent: true, opacity: 0.8 }));
      glow.rotation.x = -Math.PI / 2;
      glow.position.set(0, 0.02, -2.95);
      scene.add(glow);

      // سجادة + ترابيزة: مقياس للعمق
      const rug = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.2), new THREE.MeshStandardMaterial({ color: 0x8E2B47, roughness: 1 }));
      rug.rotation.x = -Math.PI / 2;
      rug.position.set(0, 0.012, 0.6);
      scene.add(rug);
      const rugBorder = new THREE.Mesh(new THREE.RingGeometry(1.0, 2.6, 4), new THREE.MeshBasicMaterial({ color: 0xE8C56A, transparent: true, opacity: 0.35 }));
      rugBorder.rotation.x = -Math.PI / 2;
      rugBorder.position.set(0, 0.016, 0.6);
      scene.add(rugBorder);
      const tableTop = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.14, 1.1), new THREE.MeshStandardMaterial({ color: 0x8A5A34, roughness: 0.8 }));
      tableTop.position.set(-3.2, 1.0, 1.4);
      scene.add(tableTop);
      [[-0.85, -0.4], [0.85, -0.4], [-0.85, 0.4], [0.85, 0.4]].forEach(([dx, dz]) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 0.12), new THREE.MeshStandardMaterial({ color: 0x6A4326, roughness: 0.85 }));
        leg.position.set(-3.2 + dx, 0.5, 1.4 + dz);
        scene.add(leg);
      });
      // لوحة على الحيطة للتباين
      const pic = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 0.08), new THREE.MeshStandardMaterial({ color: 0xE8C56A, roughness: 0.7 }));
      pic.position.set(0, 4.4, -3.1);
      scene.add(pic);

      // الأقفال: صناديق صغيرة على الحيطة، كل واحد عليه دايرة نور
      const lockObjs = locks.map((l, i) => {
        const grp = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.6, 0.26), new THREE.MeshStandardMaterial({ color: 0xE0B354, metalness: 0.7, roughness: 0.3 }));
        grp.add(body);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.055, 10, 20), new THREE.MeshStandardMaterial({ color: 0xE8ECF4, metalness: 0.85, roughness: 0.2 }));
        ring.position.y = 0.42;
        grp.add(ring);
        const hole = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.04), new THREE.MeshStandardMaterial({ color: 0x2A1A12, roughness: 0.9 }));
        hole.position.set(0, -0.02, 0.15);
        grp.add(hole);
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.08, 0.28), new THREE.MeshStandardMaterial({ color: 0xB98B33, metalness: 0.6, roughness: 0.4 }));
        band.position.y = 0.22;
        grp.add(band);
        const halo = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 24), new THREE.MeshBasicMaterial({ color: BRAND, transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
        halo.position.z = 0.18;
        grp.add(halo);
        // شبكة ثابتة: عمود شمال وعمود يمين، صفوف متساوية — مفيش تراكب
        const col = i % 2;
        const row = Math.floor(i / 2);
        const wx = col === 0 ? -1.7 : 1.7;
        const wy = 1.55 + row * 1.3;
        grp.position.set(wx, wy, -3.05);
        grp.userData = { i };
        scene.add(grp);
        return { grp, halo, body };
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
        const hits = raycaster.intersectObjects(lockObjs.map((o) => o.body), false);
        if (!hits.length) return;
        const idx = lockObjs.findIndex((o) => o.body === hits[0].object);
        if (idx >= 0 && !stateRef.current.open.includes(idx)) setQi(idx);
      }
      renderer.domElement.addEventListener('pointerdown', onPointer);

      function tick(now) {
        if (!alive) return;
        const dt = Math.min(0.05, (now - t) / 1000 || 0.016);
        t = now;
        camera.position.x = Math.sin(now / 3400) * 0.35;
        camera.lookAt(0, 2.0, -2.4);
        lockObjs.forEach((o, i) => {
          const isOpen = stateRef.current.open.includes(i);
          o.halo.material.color.setHex(isOpen ? 0x2E9E6B : 0xD6336C);
          o.halo.material.opacity = isOpen ? 0.35 : 0.55 + Math.sin(now / 420 + i) * 0.2;
          o.body.material.color.setHex(isOpen ? 0x2E9E6B : 0xE0B354);
        });
        // الباب بيفتح بنسبة الأقفال المفتوحة
        const ratio = stateRef.current.totalLocks ? stateRef.current.open.length / stateRef.current.totalLocks : 0;
        door.rotation.y = -ratio * 1.15;
        glow.material.opacity = 0.35 + ratio * 0.5;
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
  }, [phase, locks, questions.length]);

  function answer(choice) {
    const q = questions[qi];
    if (!q || pick) return;
    const ok = String(choice || '').trim() === String(q.answer || '').trim();
    setPick(ok ? 'correct' : 'wrong');
    setPickedLabel(String(choice || ''));
    const sim = stateRef.current;
    const next = applyEscapeAnswer(sim, { lockIndex: qi, correct: ok, points: q.points });
    Object.assign(sim, next);
    setHud({ open: sim.open.length, score: sim.score, attempts: sim.attemptsLeft });
    if (onAnswer) { try { onAnswer({ ok, given: choice, index: qi, item: q }); } catch { /* */ } }
    setTimeout(() => {
      setPick(null);
      setPickedLabel(null);
      setQi(-1);
      if (sim.done && !result) {
        const sum = escapeSummary({ score: sim.score, correct: sim.correct, total: questions.length, attemptsLeft: sim.attemptsLeft, escaped: sim.escaped });
        setResult(sum);
        if (onFinish) { try { onFinish(sum); } catch { /* */ } }
      }
    }, 850);
  }

  const num = (v) => ar(v);
  const q = qi >= 0 ? questions[qi] : null;

  return (
    <div style={css.wrap}>
      <div ref={mountRef} style={css.canvasHost} />
      {phase === 'play' && (
        <div style={css.top}>
          <span style={css.chip}>أقفال {num(hud.open)} من {num(questions.length)}</span>
          <span style={css.chip}>{num(hud.score)} نقطة</span>
          <span style={css.chip}>محاولات {num(hud.attempts)} من {num(st.attempts)}</span>
        </div>
      )}
      {phase === 'play' && !q && !result && <div style={css.hint}>دوس على أي قفل على الحيطة</div>}
      {noGL && phase === 'play' && !q && !result && (
        <div style={{ position: 'absolute', bottom: 8, insetInline: 8, display: 'flex', gap: 6 }}>
          {locks.map((l, i) => (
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
              <rect x="5" y="10" width="14" height="10" rx="2.4" fill="#D6336C" />
              <path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10" stroke="#D6336C" strokeWidth="2" fill="none" />
              <path d="M12 14v2" stroke="#FFF" strokeWidth="1.6" />
            </svg>
            <h2 style={css.title}>غرفة الهروب</h2>
            <p style={{ margin: '0 0 6px', color: '#7A6672', fontSize: 13.5, lineHeight: 1.6 }}>
              كل قفل على الحيطة وراه سؤال. افتح الأقفال كلها والباب هيفتح.
            </p>
            <div style={css.row}>
              <span style={css.small}>{num(questions.length)} أقفال</span>
              <span style={css.small}>{num(st.attempts)} محاولات</span>
              <span style={css.small}>مستوى {num(st.range.min)}–{num(st.range.max)}</span>
            </div>
            <button type="button" style={css.cta} onClick={() => setPhase('play')}>يلا ندخل</button>
          </div>
        </div>
      )}

      {result && (
        <div style={css.card}>
          <div style={css.inner}>
            <h2 style={css.title}>{result.escaped ? 'خرجت من الغرفة!' : 'الأقفال قفلت'}</h2>
            <div style={css.stats}>
              <div style={css.stat}><div style={css.statN}>{num(result.score)}</div><div style={css.statL}>نقطة</div></div>
              <div style={css.stat}><div style={css.statN}>{num(result.correct)} من {num(result.total)}</div><div style={css.statL}>أقفال</div></div>
              <div style={css.stat}><div style={css.statN}>{'★'.repeat(result.stars) || '—'}</div><div style={css.statL}>تقييم</div></div>
            </div>
            <button type="button" style={css.cta} onClick={() => window.location.reload()}>العب تاني</button>
          </div>
        </div>
      )}
    </div>
  );
}
