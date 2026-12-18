'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { towerSettings, buildTowerQuestions, PATH, TOWER_SLOTS, pathLength, pointAt, towerChoices, towerSummary } from '@/lib/games/tower';
import { ar } from '@/lib/format';

// ===========================================================
// دفاع البرج 3D — طريق متعرّج، أعداء بيمشوا ناحية القاعدة،
// وكل عدو شايل سؤال. صح = البرج بيوقّعه، غلط = القاعدة بتخسر.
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

export default function TowerGame3D({ spec, onAnswer, onFinish, autoStart = false, preview = null }) {
  const st = useMemo(() => towerSettings(spec), [spec]);
  const questions = useMemo(() => buildTowerQuestions(spec), [spec]);
  const choices = useMemo(() => questions.map((q, i) => towerChoices(q, questions, i)), [questions]);
  const total = useMemo(() => pathLength(PATH), []);

  const [phase, setPhase] = useState(preview || autoStart ? 'play' : 'intro');
  const [qi, setQi] = useState(preview && preview.ask ? 0 : -1);
  const [pick, setPick] = useState(null);
  const [pickedLabel, setPickedLabel] = useState(null);
  const [hud, setHud] = useState({ down: 0, score: 0, lives: st.lives });
  const [result, setResult] = useState(null);
  const [noGL, setNoGL] = useState(false);
  const mountRef = useRef(null);
  const stateRef = useRef({ down: [], score: 0, correct: 0, lives: st.lives, done: false, frozen: Boolean(preview) });
  const openRef = useRef(qi >= 0);
  const previewRef = useRef(Boolean(preview));
  previewRef.current = Boolean(preview);
  useEffect(() => { openRef.current = qi >= 0; }, [qi]);
  useEffect(() => { stateRef.current.frozen = Boolean(preview); }, [preview]);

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
      scene.fog = new THREE.Fog(0x2A1526, 34, 70);
      const camera = new THREE.PerspectiveCamera(50, (host.clientWidth || 390) / (host.clientHeight || 460), 0.1, 120);
      camera.position.set(0.2, 12.5, 12.5);
      camera.lookAt(0.2, 0.3, -0.3);

      // سماء متدرجة
      const skyC = document.createElement('canvas');
      skyC.width = 8;
      skyC.height = 128;
      const sc = skyC.getContext('2d');
      const g = sc.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, '#2A0F26');
      g.addColorStop(0.55, '#6B2450');
      g.addColorStop(1, '#C46A6A');
      sc.fillStyle = g;
      sc.fillRect(0, 0, 8, 128);
      scene.add(new THREE.Mesh(new THREE.SphereGeometry(70, 18, 12), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(skyC), side: THREE.BackSide, fog: false })));

      scene.add(new THREE.AmbientLight(0xffffff, 0.9));
      scene.add(new THREE.HemisphereLight(0xffe3ef, 0x33202E, 1.2));
      const key = new THREE.DirectionalLight(0xfff0f5, 1.2);
      key.position.set(5, 12, 7);
      scene.add(key);

      // الأرض + الطريق
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x5F3A4E, roughness: 1 }));
      ground.rotation.x = -Math.PI / 2;
      scene.add(ground);
      const roadMat = new THREE.MeshStandardMaterial({ color: 0xA98C9C, roughness: 0.95 });
      for (let i = 1; i < PATH.length; i += 1) {
        const a = PATH[i - 1];
        const b = PATH[i];
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        const seg = new THREE.Mesh(new THREE.BoxGeometry(len + 0.9, 0.1, 1.05), roadMat);
        seg.position.set((a.x + b.x) / 2, 0.05, (a.z + b.z) / 2);
        seg.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
        scene.add(seg);
      }

      // القاعدة
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.85, 1.2, 12), new THREE.MeshStandardMaterial({ color: 0xFFE0EC, emissive: 0x6A1436, emissiveIntensity: 0.35 }));
      base.position.set(PATH[PATH.length - 1].x + 0.85, 0.6, PATH[PATH.length - 1].z);
      scene.add(base);

      // الأبراج
      const towers = TOWER_SLOTS.map((sl) => {
        const grp = new THREE.Group();
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 1.3, 10), new THREE.MeshStandardMaterial({ color: 0xFFF3F7 }));
        stem.position.y = 0.65;
        grp.add(stem);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.62), new THREE.MeshStandardMaterial({ color: BRAND, emissive: 0x5A0F28, emissiveIntensity: 0.4 }));
        head.position.y = 1.45;
        grp.add(head);
        grp.position.set(sl.x, 0, sl.z);
        scene.add(grp);
        return { grp, head };
      });

      // الأعداء: كورة على الطريق، كل واحد شايل سؤال
      const enemyMat = () => new THREE.MeshStandardMaterial({ color: 0x9A5BFF, emissive: 0x3A1A6A, emissiveIntensity: 0.5 });
      const enemies = questions.map((q, i) => {
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 0), enemyMat());
        const p = pointAt(i * 1.6 - 1.2, PATH);
        m.position.set(p.x, 0.62, p.z);
        scene.add(m);
        return { mesh: m, i, s: i * 1.6 - 1.2, dead: false };
      });

      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let last = 0;

      function onPointer(e) {
        if (openRef.current || stateRef.current.done) return;
        const r = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
        pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(enemies.filter((x) => !x.dead).map((x) => x.mesh), false);
        if (!hits.length) return;
        const idx = enemies.findIndex((x) => x.mesh === hits[0].object);
        if (idx >= 0 && !stateRef.current.down.includes(idx)) setQi(idx);
      }
      renderer.domElement.addEventListener('pointerdown', onPointer);

      function tick(now) {
        if (!alive) return;
        const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
        last = now;
        if (!stateRef.current.done && !openRef.current && !stateRef.current.frozen && !previewRef.current) {
          enemies.forEach((en) => {
            if (en.dead) return;
            en.s += st.speed * dt;
            const p = pointAt(en.s, PATH);
            en.mesh.position.set(p.x, 0.62 + Math.sin(now / 300 + en.i) * 0.06, p.z);
            if (en.s >= total) {
              en.dead = true;
              en.mesh.visible = false;
              const sim = stateRef.current;
              sim.lives = Math.max(0, sim.lives - 1);
              setHud({ down: sim.down.length, score: sim.score, lives: sim.lives });
              if (sim.lives <= 0 && !sim.done) {
                sim.done = true;
                const sum = towerSummary({ score: sim.score, correct: sim.correct, total: questions.length, lives: 0, livesMax: st.lives });
                setResult(sum);
                if (onFinish) { try { onFinish(sum); } catch { /* */ } }
              }
            }
          });
        }
        towers.forEach((t, i) => { t.head.rotation.y = Math.sin(now / 900 + i) * 0.5; });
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
  }, [phase, questions.length, st.speed, total]);

  function answer(choice) {
    const q = questions[qi];
    if (!q || pick) return;
    const ok = String(choice || '').trim() === String(q.answer || '').trim();
    setPick(ok ? 'correct' : 'wrong');
    setPickedLabel(String(choice || ''));
    const sim = stateRef.current;
    if (ok) { sim.down.push(qi); sim.score += q.points; sim.correct += 1; }
    else { sim.lives = Math.max(0, sim.lives - 1); }
    setHud({ down: sim.down.length, score: sim.score, lives: sim.lives });
    if (onAnswer) { try { onAnswer({ ok, given: choice, index: qi, item: q }); } catch { /* */ } }
    setTimeout(() => {
      setPick(null);
      setPickedLabel(null);
      setQi(-1);
      if (!sim.done && (sim.lives <= 0 || sim.down.length >= questions.length)) {
        sim.done = true;
        const sum = towerSummary({ score: sim.score, correct: sim.correct, total: questions.length, lives: sim.lives, livesMax: st.lives });
        setResult(sum);
        if (onFinish) { try { onFinish(sum); } catch { /* */ } }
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
          <span style={css.chip}>أعداء {num(hud.down)} من {num(questions.length)}</span>
          <span style={css.chip}>{num(hud.score)} نقطة</span>
          <span style={css.chip}>قاعدة {'♥'.repeat(Math.max(0, hud.lives))}{'♡'.repeat(Math.max(0, st.lives - hud.lives))}</span>
        </div>
      )}
      {phase === 'play' && !q && !result && <div style={css.hint}>دوس على العدو اللي على الطريق</div>}
      {noGL && phase === 'play' && !q && !result && (
        <div style={{ position: 'absolute', bottom: 8, insetInline: 8, display: 'flex', gap: 6 }}>
          {questions.map((_, i) => (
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
              <path d="M6 21V6l4-2v17" fill="#D6336C" />
              <path d="M10 4l7 2.5L10 9z" fill="#D6336C" />
              <path d="M3 21h18" stroke="#D6336C" strokeWidth="2" />
            </svg>
            <h2 style={css.title}>دفاع البرج</h2>
            <p style={{ margin: '0 0 6px', color: '#7A6672', fontSize: 13.5, lineHeight: 1.6 }}>
              الأعداء بيمشوا ناحية القاعدة. دوس على العدو وجاوب صح قبل ما يوصل.
            </p>
            <div style={css.row}>
              <span style={css.small}>{num(questions.length)} أعداء</span>
              <span style={css.small}>قاعدة {num(st.lives)} قلوب</span>
              <span style={css.small}>مستوى {num(st.range.min)}–{num(st.range.max)}</span>
            </div>
            <button type="button" style={css.cta} onClick={() => setPhase('play')}>يلا ندافع</button>
          </div>
        </div>
      )}

      {result && (
        <div style={css.card}>
          <div style={css.inner}>
            <h2 style={css.title}>{result.survived ? 'صمدت القاعدة!' : 'القاعدة وقعت'}</h2>
            <div style={css.stats}>
              <div style={css.stat}><div style={css.statN}>{num(result.score)}</div><div style={css.statL}>نقطة</div></div>
              <div style={css.stat}><div style={css.statN}>{num(result.correct)} من {num(result.total)}</div><div style={css.statL}>أعداء</div></div>
              <div style={css.stat}><div style={css.statN}>{'★'.repeat(result.stars) || '—'}</div><div style={css.statL}>تقييم</div></div>
            </div>
            <button type="button" style={css.cta} onClick={() => window.location.reload()}>العب تاني</button>
          </div>
        </div>
      )}
    </div>
  );
}
