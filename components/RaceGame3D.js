'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  raceSettings, buildRaceQuestions, raceChoices, questionStops, positionOf,
  raceSummary, RACE_SPEED, RIVAL_PACE,
} from '@/lib/games/race';
import { ar } from '@/lib/format';

// ===========================================================
// سباق المعرفة 3D — متسابق على مسار مغلق، إجابة صح = نيترو، غلط = فرملة.
// نفس عقد الكروت: onAnswer لكل سؤال و onFinish في الآخر.
// الموبايل أولًا: مفيش تحكّم في الاتجاه، الإجابة هي اللي بتحرّك السباق،
// فالأزرار كلها لمس كبيرة والكاميرا ورا المتسابق على طول.
// ===========================================================

const STAGE = '#140D12';
const ROAD = '#5B4A68';
const EDGE = '#B93263';
const RIVAL_COLORS = ['#6E5FA6', '#D9A13B', '#3F8A6B', '#B8485E'];

const css = {
  wrap: { position: 'relative', width: '100%', height: '100%', minHeight: 520, background: STAGE, overflow: 'hidden', borderRadius: 18, fontFamily: 'inherit', display: 'flex', flexDirection: 'column' },
  canvasHost: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  hud: { position: 'absolute', top: 10, insetInline: 10, display: 'flex', gap: 6, justifyContent: 'space-between', pointerEvents: 'none' },
  chip: { background: 'rgba(255,255,255,.10)', border: '1px solid rgba(255,255,255,.16)', color: '#FFF', borderRadius: 999, padding: '6px 10px', fontSize: 12, fontWeight: 700, backdropFilter: 'blur(6px)' },
  nitro: { position: 'absolute', inset: 0, pointerEvents: 'none', boxShadow: 'inset 0 0 90px rgba(226,78,127,.55)', opacity: 0, transition: 'opacity .18s' },
  sheet: { position: 'relative', flex: '0 0 auto', background: '#FFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: '11px 12px 12px', boxShadow: '0 -8px 30px rgba(0,0,0,.35)', zIndex: 2 },
  sheetHead: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  lvl: { background: '#B93263', color: '#FFF', borderRadius: 999, padding: '4px 10px', fontSize: 12, fontWeight: 800 },
  pts: { color: '#7A6672', fontSize: 12, fontWeight: 700 },
  q: { fontSize: 15.5, fontWeight: 800, lineHeight: 1.45, color: '#191316', margin: '2px 0 9px' },
  opt: { display: 'flex', alignItems: 'center', gap: 10, width: '100%', textAlign: 'right', background: '#FFF', border: '1.5px solid #F0CBD9', borderRadius: 12, padding: '10px 11px', marginBottom: 7, fontSize: 14, fontWeight: 600, color: '#191316' },
  key: { width: 24, height: 24, flex: '0 0 24px', display: 'grid', placeItems: 'center', background: '#FCEBF1', color: '#B93263', borderRadius: 8, fontSize: 12, fontWeight: 800 },
  card: { position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', padding: 18, background: 'rgba(10,6,9,.3)', backdropFilter: 'blur(3px)' },
  inner: { width: '100%', maxWidth: 340, background: '#FFF', borderRadius: 20, padding: 18, textAlign: 'center' },
  title: { fontSize: 20, fontWeight: 900, color: '#191316', margin: '4px 0 10px' },
  row: { display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap', margin: '10px 0 14px' },
  small: { background: '#FCEBF1', color: '#8A2B4C', borderRadius: 999, padding: '6px 10px', fontSize: 12, fontWeight: 700 },
  cta: { width: '100%', border: 0, borderRadius: 14, padding: '14px 16px', background: '#B93263', color: '#FFF', fontSize: 16, fontWeight: 800 },
  ghost: { width: '100%', border: '1.5px solid #F0CBD9', borderRadius: 14, padding: '12px 16px', background: '#FFF', color: '#B93263', fontSize: 15, fontWeight: 800, marginTop: 8 },
  stats: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, margin: '12px 0' },
  stat: { background: '#FCEBF1', borderRadius: 12, padding: '10px 6px' },
  statN: { fontSize: 18, fontWeight: 900, color: '#B93263' },
  statL: { fontSize: 11, color: '#7A6672', fontWeight: 700 },
};

export default function RaceGame3D({ spec, onAnswer, onFinish, autoStart = false, preview = null }) {
  const st = useMemo(() => raceSettings(spec), [spec]);
  const questions = useMemo(() => buildRaceQuestions(spec), [spec]);
  const choices = useMemo(() => questions.map((q, i) => raceChoices(q, questions, i + 1)), [questions]);
  const stops = useMemo(() => questionStops(st.laps, questions.length), [st.laps, questions.length]);

  const [phase, setPhase] = useState(preview ? 'race' : autoStart ? 'race' : 'intro');
  const [qi, setQi] = useState(preview && preview.ask ? 0 : -1);
  const [pick, setPick] = useState(preview && preview.pick ? preview.pick : null);
  const [hud, setHud] = useState({ lap: 1, pos: 1, score: 0, nitro: false });
  const [result, setResult] = useState(() => (preview && preview.done
    ? raceSummary({ score: 120, correct: Math.max(1, questions.length - 1), total: questions.length, position: 1, laps: st.laps })
    : null));
  const [noGL, setNoGL] = useState(false);
  const mountRef = useRef(null);
  const [pickedLabel, setPickedLabel] = useState(() => {
    if (!preview || !preview.pick || !questions[0]) return null;
    if (preview.pick === 'correct') return questions[0].answer;
    return (choices[0] || []).find((c) => c !== questions[0].answer) || null;
  });
  const simRef = useRef(null);
  const nextRef = useRef(0);
  const openRef = useRef(qi >= 0);
  const doneRef = useRef(false);

  useEffect(() => { openRef.current = qi >= 0; }, [qi]);

  // ===== المشهد ثلاثي الأبعاد =====
  useEffect(() => {
    if (!mountRef.current) return undefined;
    let alive = true;
    let raf = 0;
    let cleanup = () => {};

    (async () => {
      let THREE;
      try {
        THREE = await import('three');
      } catch {
        if (alive) setNoGL(true);
        return;
      }
      const host = mountRef.current;
      if (!host || !alive) return;
      let renderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
      } catch {
        if (alive) setNoGL(true);
        return;
      }
      const dpr = Math.min(1.75, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
      renderer.setPixelRatio(dpr);
      renderer.setSize(host.clientWidth || 390, host.clientHeight || 520, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      host.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(STAGE);
      scene.fog = new THREE.Fog(0x3A2044, 60, 170);
      const camera = new THREE.PerspectiveCamera(58, (host.clientWidth || 390) / (host.clientHeight || 520), 0.1, 400);

      // سماء متدرجة (غروب) بدل أسود صافي
      const skyCanvas = document.createElement('canvas');
      skyCanvas.width = 8;
      skyCanvas.height = 256;
      const skyCtx = skyCanvas.getContext('2d');
      const skyGrad = skyCtx.createLinearGradient(0, 0, 0, 256);
      skyGrad.addColorStop(0, '#2B1440');
      skyGrad.addColorStop(0.62, '#6A2F52');
      skyGrad.addColorStop(1, '#C4653F');
      skyCtx.fillStyle = skyGrad;
      skyCtx.fillRect(0, 0, 8, 256);
      const skyTex = new THREE.CanvasTexture(skyCanvas);
      const sky = new THREE.Mesh(
        new THREE.SphereGeometry(95, 24, 16),
        new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }),
      );
      scene.add(sky);

      scene.add(new THREE.AmbientLight(0xffffff, 0.95));
      scene.add(new THREE.HemisphereLight(0xffe6f0, 0x33203c, 1.35));
      const key = new THREE.DirectionalLight(0xffd7e6, 1.35);
      key.position.set(12, 22, 8);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0x9a6bff, 0.7);
      rim.position.set(-14, 8, -12);
      scene.add(rim);
      // أضواء على المسار نفسه
      [[0, -14, '#ff5fa2'], [13, 6, '#ffa36b'], [-12, -4, '#8f7bff']].forEach(([x, z, col]) => {
        const pl = new THREE.PointLight(col, 30, 34, 2);
        pl.position.set(x, 5.5, z);
        scene.add(pl);
      });

      // مسار مغلق
      const pts = [
        [0, -16], [10, -12.5], [16, -3], [14.5, 7], [6.5, 14], [-4, 15.5],
        [-13, 10.5], [-17.5, 1], [-14.5, -9], [-8, -14.5],
      ].map(([x, z]) => new THREE.Vector3(x, 0, z));
      const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
      const LEN = curve.getLength();
      const HALF = 2.9;

      // سطح الأرض
      const ground = new THREE.Mesh(
        new THREE.CircleGeometry(46, 40),
        new THREE.MeshStandardMaterial({ color: 0x3D2C46, roughness: 1 }),
      );
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -0.02;
      scene.add(ground);

      // أسفلت المسار: شريط من المثلثات على طول المنحنى
      const SEG = 150;
      const pos = [];
      const idx = [];
      for (let i = 0; i <= SEG; i += 1) {
        const t = i / SEG;
        const p = curve.getPointAt(t);
        const tan = curve.getTangentAt(t);
        const nx = tan.z;
        const nz = -tan.x;
        pos.push(p.x + nx * HALF, 0.01, p.z + nz * HALF);
        pos.push(p.x - nx * HALF, 0.01, p.z - nz * HALF);
      }
      for (let i = 0; i < SEG; i += 1) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      const roadGeo = new THREE.BufferGeometry();
      roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      roadGeo.setIndex(idx);
      roadGeo.computeVertexNormals();
      scene.add(new THREE.Mesh(roadGeo, new THREE.MeshStandardMaterial({ color: ROAD, roughness: 0.95 })));

      // حافّتين ورديّتين + خط بداية
      const edgeMat = new THREE.MeshStandardMaterial({ color: 0xFFE3EC, emissive: 0xB93263, emissiveIntensity: 0.75, roughness: 0.45 });
      [-1, 1].forEach((side) => {
        const ep = [];
        const ei = [];
        for (let i = 0; i <= SEG; i += 1) {
          const t = i / SEG;
          const p = curve.getPointAt(t);
          const tan = curve.getTangentAt(t);
          const nx = tan.z * side;
          const nz = -tan.x * side;
          ep.push(p.x + nx * HALF, 0.03, p.z + nz * HALF);
          ep.push(p.x + nx * (HALF - 0.22), 0.03, p.z + nz * (HALF - 0.22));
        }
        for (let i = 0; i < SEG; i += 1) {
          const a = i * 2;
          ei.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(ep, 3));
        g.setIndex(ei);
        g.computeVertexNormals();
        scene.add(new THREE.Mesh(g, edgeMat));
      });

      // خط منتصف باهت
      const cpos = [];
      const cidx = [];
      for (let i = 0; i <= SEG; i += 1) {
        const t = i / SEG;
        const p = curve.getPointAt(t);
        const tan = curve.getTangentAt(t);
        const nx = tan.z;
        const nz = -tan.x;
        cpos.push(p.x + nx * 0.1, 0.035, p.z + nz * 0.1);
        cpos.push(p.x - nx * 0.1, 0.035, p.z - nz * 0.1);
      }
      for (let i = 0; i < SEG; i += 1) {
        const a = i * 2;
        cidx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      const cg = new THREE.BufferGeometry();
      cg.setAttribute('position', new THREE.Float32BufferAttribute(cpos, 3));
      cg.setIndex(cidx);
      cg.computeVertexNormals();
      scene.add(new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.34, roughness: 1 })));

      const startP = curve.getPointAt(0);
      const startT = curve.getTangentAt(0);
      const line = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2, 0.04, 0.5), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x332033 }));
      line.position.set(startP.x, 0.04, startP.z);
      line.rotation.y = Math.atan2(startT.x, startT.z);
      scene.add(line);

      // ديكور بسيط: ١٤ شجرة برّه المسار (عدد ثابت — ميزانية موبايل)
      const treeMat = new THREE.MeshStandardMaterial({ color: 0x412f57, roughness: 1 });
      for (let i = 0; i < 22; i += 1) {
        const t = (i + 0.5) / 22;
        const p = curve.getPointAt(t);
        const tan = curve.getTangentAt(t);
        const side = i % 2 === 0 ? 1 : -1;
        const off = 5.4 + (i % 4) * 1.5;
        const tree = new THREE.Mesh(new THREE.ConeGeometry(0.9 + (i % 3) * 0.25, 3.4, 6), treeMat);
        tree.position.set(p.x + tan.z * off * side, 1.7, p.z - tan.x * off * side);
        scene.add(tree);
      }

      // متسابق: جسم + راكب + عجلتين + ظل
      const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.34 });
      function makeBike(color) {
        const g = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.3, 1.25), new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.25 }));
        body.position.y = 0.42;
        g.add(body);
        const rider = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.52, 0.4), new THREE.MeshStandardMaterial({ color: 0xf4e7ee, roughness: 0.8 }));
        rider.position.set(0, 0.8, 0.08);
        g.add(rider);
        const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.14, 12);
        const wheelMat = new THREE.MeshStandardMaterial({ color: 0x15101a, roughness: 0.9 });
        [-0.62, 0.62].forEach((z) => {
          const w = new THREE.Mesh(wheelGeo, wheelMat);
          w.rotation.z = Math.PI / 2;
          w.position.set(0, 0.28, z);
          g.add(w);
        });
        const sh = new THREE.Mesh(new THREE.CircleGeometry(0.6, 18), shadowMat);
        sh.rotation.x = -Math.PI / 2;
        sh.position.y = 0.05;
        g.add(sh);
        return g;
      }

      const player = makeBike('#E24E7F');
      scene.add(player);
      const rivals = [];
      for (let i = 0; i < st.rivals; i += 1) {
        const b = makeBike(RIVAL_COLORS[i % RIVAL_COLORS.length]);
        scene.add(b);
        rivals.push({ mesh: b, progress: -0.02 * (i + 1), pace: RIVAL_PACE[i % RIVAL_PACE.length] });
      }

      const sim = {
        progress: 0, speed: RACE_SPEED.base, boostT: 0, slowT: 0, spin: 0,
        score: 0, correct: 0, answered: 0, laps: st.laps, frozen: Boolean(preview),
      };
      simRef.current = sim;

      if (preview) {
        sim.progress = Number(preview.frame) || 0.8;
        rivals.forEach((r, i) => { r.progress = sim.progress + 0.035 * (i + 1); });
      }

      function place(mesh, progress) {
        const t = ((progress % 1) + 1) % 1;
        const p = curve.getPointAt(t);
        const tan = curve.getTangentAt(t);
        mesh.position.set(p.x, 0, p.z);
        mesh.rotation.y = Math.atan2(tan.x, tan.z);
        return { p, tan };
      }

      function draw() {
        const p = place(player, sim.progress);
        player.rotation.z = sim.spin ? Math.sin(sim.spin * 9) * 0.35 : 0;
        rivals.forEach((r) => place(r.mesh, r.progress));

        // كاميرا مطاردة: ٧ وحدات ورا المتسابق، ٣.٤ فوق، وبتبصّ بعيد قدامه
        const goal = new THREE.Vector3(p.p.x - p.tan.x * 6.4, 4.7, p.p.z - p.tan.z * 6.4);
        camera.position.lerp(goal, preview ? 1 : 0.16);
        camera.lookAt(p.p.x + p.tan.x * 6, -0.15, p.p.z + p.tan.z * 6);
        renderer.render(scene, camera);
      }

      let last = 0;
      let hudTick = 0;
      function tick(now) {
        if (!alive) return;
        // شاشة البداية: الكاميرا بتلفّ حوالين المسار ببطء — المشهد بيبان ورا الكارت
        if (phase === 'intro') {
          const a = now * 0.00016;
          camera.position.set(Math.cos(a) * 46, 21, Math.sin(a) * 46);
          camera.lookAt(0, 0, 0);
          renderer.render(scene, camera);
          raf = requestAnimationFrame(tick);
          return;
        }
        const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
        last = now;

        if (!sim.frozen && !doneRef.current) {
          if (sim.boostT > 0) { sim.boostT -= dt; sim.speed = RACE_SPEED.boost; }
          else if (sim.slowT > 0) { sim.slowT -= dt; sim.speed = RACE_SPEED.slow; sim.spin = Math.max(0, sim.spin - dt); }
          else { sim.speed = RACE_SPEED.base; sim.spin = 0; }
          sim.progress += (sim.speed * dt) / LEN;
          rivals.forEach((r) => { r.progress += (RACE_SPEED.base * r.pace * dt) / LEN; });

          // فتح السؤال اللي بعده عند علامته على المسار
          const nextQ = nextRef.current;
          if (!openRef.current && nextQ < stops.length && sim.progress >= stops[nextQ] && sim.boostT <= 0 && sim.slowT <= 0) {
            setQi(nextQ);
          }

          hudTick += dt;
          if (hudTick > 0.18) {
            hudTick = 0;
            setHud({
              lap: Math.min(st.laps, Math.floor(sim.progress) + 1),
              pos: positionOf(sim.progress, rivals),
              score: sim.score,
              nitro: sim.boostT > 0,
            });
          }

          if (sim.progress >= st.laps) {
            doneRef.current = true;
            const pos = positionOf(sim.progress, rivals);
            const sum = raceSummary({ score: sim.score, correct: sim.correct, total: questions.length, position: pos, laps: st.laps });
            setResult(sum);
            setQi(-1);
            if (onFinish) { try { onFinish(sum); } catch { /* */ } }
          }
        }
        draw();
        raf = requestAnimationFrame(tick);
      }
      raf = requestAnimationFrame(tick);

      const ro = new ResizeObserver(() => {
        const w = host.clientWidth || 390;
        const h = host.clientHeight || 520;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        draw();
      });
      ro.observe(host);

      cleanup = () => {
        ro.disconnect();
        cancelAnimationFrame(raf);
        renderer.dispose();
        if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
      };
    })();

    return () => { alive = false; cleanup(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, st.laps, st.rivals, questions.length]);

  function startRace() {
    setPhase('race');
  }

  function answer(choice) {
    const q = questions[qi];
    if (!q || pick) return;
    const ok = String(choice || '').trim() === String(q.answer || '').trim();
    setPick(ok ? 'correct' : 'wrong');
    setPickedLabel(String(choice || ''));
    const sim = simRef.current;
    if (sim) {
      if (ok) { sim.boostT = 2.2; sim.score += q.points; sim.correct += 1; }
      else { sim.slowT = 1.7; sim.spin = 1; }
      sim.answered += 1;
    }
    if (onAnswer) {
      try { onAnswer({ ok, given: choice, index: qi, item: q }); } catch { /* */ }
    }
    setTimeout(() => {
      setPick(null);
      setPickedLabel(null);
      nextRef.current += 1;
      setQi(-1);
    }, 900);
  }

  const num = (v) => ar(v);
  const q = qi >= 0 ? questions[qi] : null;

  return (
    <div style={css.wrap}>
      <div ref={mountRef} style={css.canvasHost} />
      <div style={{ ...css.nitro, opacity: hud.nitro ? 1 : 0 }} />

      {phase === 'race' && (
        <div style={css.hud}>
          <span style={css.chip}>لفة {num(hud.lap)} من {num(st.laps)}</span>
          <span style={css.chip}>المركز {num(hud.pos)} من {num(st.rivals + 1)}</span>
          <span style={css.chip}>{num(hud.score)} نقطة</span>
        </div>
      )}

      {noGL && phase === 'race' && (
        <div style={{ position: 'absolute', top: 52, insetInline: 12, color: '#FFD9E6', fontSize: 12, textAlign: 'center' }}>
          المتصفح مش مشغّل الرسومات ثلاثية الأبعاد — السباق شغال، بس من غير المشهد.
        </div>
      )}

      {phase === 'intro' && (
        <div style={{ ...css.card, alignItems: 'end', paddingBottom: 16 }}>
          <div style={css.inner}>
            <svg width="46" height="46" viewBox="0 0 24 24" aria-hidden="true" style={{ display: 'block', margin: '0 auto' }}>
              <path d="M6 21V3" stroke="#B93263" strokeWidth="2" strokeLinecap="round" />
              <path d="M6 4h12l-2.5 4L18 12H6z" fill="#B93263" />
              <path d="M9.6 4v8M13.2 4v8M6 6.7h12M6 9.3h12" stroke="#FFF" strokeWidth="1" opacity=".85" />
            </svg>
            <h2 style={css.title}>سباق المعرفة</h2>
            <p style={{ margin: '0 0 6px', color: '#7A6672', fontSize: 13.5, lineHeight: 1.6 }}>
              أجب صح تاخد دفعة نيترو وتسبق، والغلط بيفرملّك.
            </p>
            <div style={css.row}>
              <span style={css.small}>{num(st.laps)} لفّات</span>
              <span style={css.small}>{num(questions.length)} سؤال</span>
              <span style={css.small}>مستوى {num(st.range.min)}–{num(st.range.max)}</span>
            </div>
            <button type="button" style={css.cta} onClick={startRace}>يلا نبدأ</button>
          </div>
        </div>
      )}

      {q && phase === 'race' && (
        <div style={css.sheet}>
          <div style={css.sheetHead}>
            <span style={css.lvl}>مستوى {num(q.level)}</span>
            <span style={css.pts}>{num(q.points)} نقطة</span>
          </div>
          <p style={css.q}>{q.prompt}</p>
          {choices[qi].map((c, i) => {
            const isRight = String(c).trim() === String(q.answer).trim();
            const isPicked = pickedLabel != null && String(c).trim() === pickedLabel;
            const chosen = pick && isRight;
            const wrongPick = pick === 'wrong' && isPicked;
            const bg = chosen ? '#E8F7EF' : wrongPick ? '#FDECEC' : '#FFF';
            const bd = chosen ? '#1F7A5C' : wrongPick ? '#C0392B' : '#F0CBD9';
            return (
              <button
                key={c + i}
                type="button"
                disabled={Boolean(pick)}
                onClick={() => answer(c)}
                style={{ ...css.opt, background: bg, borderColor: bd }}
              >
                <span style={css.key}>{num(i + 1)}</span>
                <span style={{ flex: 1 }}>{c}</span>
              </button>
            );
          })}
        </div>
      )}

      {result && (
        <div style={css.card}>
          <div style={css.inner}>
            <div style={{ width: 54, height: 54, margin: '0 auto', borderRadius: 999, background: result.position === 1 ? '#B93263' : '#FCEBF1', color: result.position === 1 ? '#FFF' : '#B93263', display: 'grid', placeItems: 'center', fontSize: 22, fontWeight: 900 }}>
              {ar(result.position)}
            </div>
            <h2 style={css.title}>{result.position === 1 ? 'كسبت السباق!' : `خلصت في المركز ${num(result.position)}`}</h2>
            <div style={css.stats}>
              <div style={css.stat}><div style={css.statN}>{num(result.score)}</div><div style={css.statL}>نقطة</div></div>
              <div style={css.stat}><div style={css.statN}>{num(result.correct)}/{num(result.total)}</div><div style={css.statL}>إجابات صح</div></div>
              <div style={css.stat}><div style={css.statN}>{'★'.repeat(result.stars) || '—'}</div><div style={css.statL}>تقييم</div></div>
            </div>
            <button type="button" style={css.cta} onClick={() => { doneRef.current = false; nextRef.current = 0; setResult(null); setPickedLabel(null); setPick(null); setHud({ lap: 1, pos: 1, score: 0, nitro: false }); setQi(-1); setPhase('intro'); }}>
              العب تاني
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
