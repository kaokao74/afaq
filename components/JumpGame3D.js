'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { jumpSettings, buildJumpQuestions, buildTrack, stepPlayer, tryJump, gateAt, jumpSummary, JUMP_DEFAULTS } from '@/lib/games/jump';
import { ar } from '@/lib/format';

// ===========================================================
// مغامرة القفز 3D — منصّات جانبية، بوابات أسئلة على الطريق.
// الموبايل أولًا: زرارين حركة + زرار قفز كبيرة، والكاميرا بتتبع اللاعب.
// ===========================================================

const STAGE = '#1A0E16';
const BRAND = '#D6336C';

const css = {
  wrap: { position: 'relative', width: '100%', height: '100%', minHeight: 520, background: STAGE, overflow: 'hidden', borderRadius: 18, display: 'flex', flexDirection: 'column', fontFamily: 'inherit' },
  canvasHost: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  top: { position: 'absolute', top: 10, insetInline: 10, display: 'flex', gap: 6, justifyContent: 'space-between', pointerEvents: 'none' },
  chip: { background: 'rgba(214,51,108,.20)', border: '1px solid rgba(214,51,108,.5)', color: '#FFF', borderRadius: 999, padding: '6px 10px', fontSize: 12, fontWeight: 700, backdropFilter: 'blur(6px)' },
  pad: { position: 'absolute', insetInline: 0, bottom: 10, display: 'flex', gap: 10, justifyContent: 'center', zIndex: 2 },
  btn: { width: 62, height: 62, borderRadius: 18, border: '1.5px solid rgba(255,255,255,.25)', background: 'rgba(214,51,108,.35)', color: '#FFF', fontSize: 22, fontWeight: 900, backdropFilter: 'blur(6px)' },
  jump: { width: 78, height: 62, borderRadius: 18, border: 0, background: BRAND, color: '#FFF', fontSize: 15, fontWeight: 900 },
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
};

export default function JumpGame3D({ spec, onAnswer, onFinish, autoStart = false, preview = null }) {
  const st = useMemo(() => jumpSettings(spec), [spec]);
  const questions = useMemo(() => buildJumpQuestions(spec), [spec]);
  const track = useMemo(() => buildTrack(questions.length), [questions.length]);
  const choices = useMemo(() => questions.map((q, i) => {
    const pool = questions.filter((x) => x.answer !== q.answer).map((x) => x.answer);
    const out = [q.answer];
    pool.forEach((a) => { if (out.length < 4 && !out.includes(a)) out.push(a); });
    const rot = (i + 1) % out.length;
    return [...out.slice(rot), ...out.slice(0, rot)];
  }), [questions]);

  const [phase, setPhase] = useState(preview ? 'play' : autoStart ? 'play' : 'intro');
  const [qi, setQi] = useState(preview && preview.ask ? 0 : -1);
  const [pick, setPick] = useState(null);
  const [pickedLabel, setPickedLabel] = useState(null);
  const [hud, setHud] = useState({ x: 0, score: 0, lives: st.lives, passed: 0 });
  const [result, setResult] = useState(null);
  const [noGL, setNoGL] = useState(false);
  const mountRef = useRef(null);
  const stateRef = useRef({ player: { x: 0.6, y: 0.4, vy: 0, dir: 0, grounded: true }, passed: [], score: 0, correct: 0, lives: st.lives, done: false, frozen: Boolean(preview) });
  const openRef = useRef(qi >= 0);
  const dirRef = useRef(0);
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
      try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false }); } catch { if (alive) setNoGL(true); return; }
      renderer.setPixelRatio(Math.min(1.75, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1));
      renderer.setSize(host.clientWidth || 390, host.clientHeight || 460, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      host.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.fog = new THREE.Fog(0x2A1524, 26, 62);
      const camera = new THREE.PerspectiveCamera(50, (host.clientWidth || 390) / (host.clientHeight || 460), 0.1, 200);

      // سماء متدرجة غروب (وردي/بنفسجي) — المشهد منوّر من الأول
      const skyCanvas = document.createElement('canvas');
      skyCanvas.width = 8;
      skyCanvas.height = 256;
      const skyCtx = skyCanvas.getContext('2d');
      const grad = skyCtx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, '#3A1030');
      grad.addColorStop(0.55, '#8A2C58');
      grad.addColorStop(1, '#E08A6A');
      skyCtx.fillStyle = grad;
      skyCtx.fillRect(0, 0, 8, 256);
      const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 20, 14), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(skyCanvas), side: THREE.BackSide, fog: false }));
      scene.add(sky);

      // أرضية بعيدة + تلال، عشان العمق يبان واللاعب مش معلّق في فراغ
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(220, 90), new THREE.MeshStandardMaterial({ color: 0x472743, roughness: 1 }));
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(30, -3.2, -6);
      scene.add(floor);
      // شبكة خفيفة على الأرض عشان الحركة تبان
      const grid = new THREE.GridHelper(240, 60, 0x8A4A72, 0x6A3A5C);
      grid.position.set(30, -3.18, -6);
      grid.material.opacity = 0.35;
      grid.material.transparent = true;
      scene.add(grid);
      const hillMat = new THREE.MeshStandardMaterial({ color: 0x55305A, roughness: 1 });
      const farMat = new THREE.MeshStandardMaterial({ color: 0x6E3E66, roughness: 1 });
      for (let i = 0; i < 9; i += 1) {
        const r = 1.7 + (i % 3) * 0.5;
        const hgt = 2.1 + (i % 4) * 0.55;
        const h = new THREE.Mesh(new THREE.ConeGeometry(r, hgt, 6), hillMat);
        h.position.set(-8 + i * 9, -3.2 + hgt / 2, -30 - (i % 3) * 5);
        scene.add(h);
        const h2 = new THREE.Mesh(new THREE.ConeGeometry(r * 1.5, hgt * 1.9, 6), farMat);
        h2.position.set(-4 + i * 11, -3.2 + (hgt * 1.9) / 2, -52 - (i % 4) * 7);
        scene.add(h2);
      }
      scene.add(new THREE.AmbientLight(0xffffff, 0.95));
      scene.add(new THREE.HemisphereLight(0xffd9e8, 0x3a2036, 1.25));
      const sun = new THREE.DirectionalLight(0xffe3ef, 1.3);
      sun.position.set(6, 14, 10);
      scene.add(sun);

      // المنصّات
      const platMat = new THREE.MeshStandardMaterial({ color: 0x7A5A8C, roughness: 0.9 });
      const topMat = new THREE.MeshStandardMaterial({ color: 0xFFD9E7, emissive: 0x8A2044, emissiveIntensity: 0.35, roughness: 0.6 });
      track.platforms.forEach((pl) => {
        const body = new THREE.Mesh(new THREE.BoxGeometry(pl.w, pl.h, 2.6), platMat);
        body.position.set(pl.x, pl.y, 0);
        scene.add(body);
        const lip = new THREE.Mesh(new THREE.BoxGeometry(pl.w, 0.12, 2.7), topMat);
        lip.position.set(pl.x, pl.y + pl.h / 2 + 0.06, 0);
        scene.add(lip);
      });

      // اللاعب (ثعلب بسيط: جسم + راس + ودان)
      const player = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.5), new THREE.MeshStandardMaterial({ color: 0xE8722B, roughness: 0.6 }));
      body.position.y = 0.31;
      player.add(body);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.4, 0.42), new THREE.MeshStandardMaterial({ color: 0xF08B3F, roughness: 0.6 }));
      head.position.set(0.06, 0.78, 0);
      player.add(head);
      const earGeo = new THREE.ConeGeometry(0.1, 0.22, 4);
      [-0.12, 0.12].forEach((dx) => {
        const ear = new THREE.Mesh(earGeo, new THREE.MeshStandardMaterial({ color: 0xF6A45E }));
        ear.position.set(0.06 + dx, 1.04, 0);
        player.add(ear);
      });
      // أرجل + ديل + مناخير: حيوان مش صندوق
      const legMat = new THREE.MeshStandardMaterial({ color: 0xC85A1C, roughness: 0.8 });
      [[-0.19, 0.2], [0.19, 0.2], [-0.19, -0.2], [0.19, -0.2]].forEach(([dx, dz]) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.16), legMat);
        leg.position.set(dx, 0.13, dz);
        player.add(leg);
      });
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.5), new THREE.MeshStandardMaterial({ color: 0xF6A45E, roughness: 0.7 }));
      tail.position.set(-0.36, 0.5, 0);
      tail.rotation.z = 0.5;
      player.add(tail);
      const tailTip = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.17, 0.2), new THREE.MeshStandardMaterial({ color: 0xFFF3E8 }));
      tailTip.position.set(-0.52, 0.72, 0);
      player.add(tailTip);
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.2), new THREE.MeshStandardMaterial({ color: 0xFFF3E8 }));
      snout.position.set(0.28, 0.74, 0);
      player.add(snout);
      const sh = new THREE.Mesh(new THREE.CircleGeometry(0.42, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3 }));
      sh.rotation.x = -Math.PI / 2;
      sh.position.y = 0.02;
      player.add(sh);
      scene.add(player);

      // بوابات الأسئلة + عملات
      const gateMat = new THREE.MeshStandardMaterial({ color: 0xFFE0EC, emissive: 0x8A2044, emissiveIntensity: 0.3 });
      const barMat = new THREE.MeshStandardMaterial({ color: BRAND, emissive: 0x5A0F28, emissiveIntensity: 0.5 });
      const gateObjs = track.gates.map((g) => {
        const grp = new THREE.Group();
        [-0.85, 0.85].forEach((dx) => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.9, 0.14), gateMat);
          post.position.set(dx, 0.95, 0);
          grp.add(post);
        });
        const bar = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.22, 0.18), barMat);
        bar.position.set(0, 1.8, 0);
        grp.add(bar);
        grp.position.set(g.x, g.y + 0.3, 0);
        scene.add(grp);
        return { grp, bar, open: false };
      });
      const coinMat = new THREE.MeshStandardMaterial({ color: 0xFFC94A, emissive: 0x6A4A00, emissiveIntensity: 0.5, metalness: 0.4, roughness: 0.4 });
      const coinObjs = track.coins.map((c) => {
        const m = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.07, 8, 14), coinMat);
        m.position.set(c.x, c.y, 0.2);
        scene.add(m);
        return m;
      });
      // خط النهاية
      const flagPole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3, 0.12), gateMat);
      flagPole.position.set(track.finishX, 1.5, 0);
      scene.add(flagPole);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 0.06), new THREE.MeshStandardMaterial({ color: BRAND, emissive: 0x5A0F28, emissiveIntensity: 0.4 }));
      flag.position.set(track.finishX + 0.6, 2.6, 0);
      scene.add(flag);

      const sim = stateRef.current;
      if (preview) {
        sim.player.x = Number(preview.x) || track.gates[0].x - 1.2;
        sim.player.y = 1.6;
      }

      let last = 0;
      let hudTick = 0;
      function tick(now) {
        if (!alive) return;
        const dt = last ? Math.min(0.045, (now - last) / 1000) : 0.016;
        last = now;

        if (!sim.frozen && !sim.done && !openRef.current) {
          sim.player.dir = dirRef.current;
          sim.player = stepPlayer(sim.player, dt, track, JUMP_DEFAULTS);
          // بوابة قريبة؟ افتح السؤال
          const g = gateAt(sim.player.x, track.gates);
          if (g && !sim.passed.includes(g.i)) setQi(g.i);
          // النهاية
          if (sim.player.x >= track.finishX) {
            sim.done = true;
            const sum = jumpSummary({ score: sim.score, correct: sim.correct, total: questions.length, lives: sim.lives });
            setResult(sum);
            if (onFinish) { try { onFinish(sum); } catch { /* */ } }
          }
        }

        player.position.set(sim.player.x, sim.player.y, 0);
        player.rotation.y = sim.player.dir > 0 ? 0.35 : sim.player.dir < 0 ? -0.35 : 0;
        coinObjs.forEach((m, i) => {
          m.rotation.y += dt * 2.2;
          m.visible = !track.coins[i].taken;
        });
        gateObjs.forEach((g, i) => {
          const target = sim.passed.includes(i) ? 2.9 : 1.8;
          g.bar.position.y += (target - g.bar.position.y) * Math.min(1, dt * 5);
        });

        const camX = Math.max(3.2, sim.player.x + 1.2);
        camera.position.set(camX, sim.player.y + 2.5, 16.5);
        camera.lookAt(camX - 0.4, sim.player.y + 1.15, 0);

        hudTick += dt;
        if (hudTick > 0.15) {
          hudTick = 0;
          setHud({ x: sim.player.x, score: sim.score, lives: sim.lives, passed: sim.passed.length });
        }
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
        renderer.dispose();
        if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
      };
    })();

    return () => { alive = false; cleanup(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, track, questions.length]);

  function hold(dir) { dirRef.current = dir; }
  function jumpNow() { stateRef.current.player = tryJump(stateRef.current.player, JUMP_DEFAULTS); }

  function answer(choice) {
    const q = questions[qi];
    if (!q || pick) return;
    const ok = String(choice || '').trim() === String(q.answer || '').trim();
    setPick(ok ? 'correct' : 'wrong');
    setPickedLabel(String(choice || ''));
    const sim = stateRef.current;
    if (ok) { sim.score += q.points; sim.correct += 1; sim.passed.push(qi); }
    else {
      sim.lives = Math.max(0, sim.lives - 1);
      sim.player.x = Math.max(0.4, sim.player.x - 1.6);
      sim.passed.push(qi);
    }
    if (onAnswer) { try { onAnswer({ ok, given: choice, index: qi, item: q }); } catch { /* */ } }
    setTimeout(() => {
      setPick(null);
      setPickedLabel(null);
      setQi(-1);
      if (stateRef.current.lives <= 0 && !stateRef.current.done) {
        stateRef.current.done = true;
        const sum = jumpSummary({ score: stateRef.current.score, correct: stateRef.current.correct, total: questions.length, lives: 0 });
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
          <span style={css.chip}>بوابات {num(hud.passed)} من {num(questions.length)}</span>
          <span style={css.chip}>قلوب {'♥'.repeat(hud.lives)}{'♡'.repeat(Math.max(0, st.lives - hud.lives))}</span>
          <span style={css.chip}>{num(hud.score)} نقطة</span>
        </div>
      )}
      {phase === 'play' && !q && (
        <div style={css.pad}>
          <button type="button" style={css.btn} onPointerDown={() => hold(-1)} onPointerUp={() => hold(0)} onPointerLeave={() => hold(0)} aria-label="شمال">←</button>
          <button type="button" style={css.jump} onPointerDown={jumpNow}>اقفز</button>
          <button type="button" style={css.btn} onPointerDown={() => hold(1)} onPointerUp={() => hold(0)} onPointerLeave={() => hold(0)} aria-label="يمين">→</button>
        </div>
      )}

      {noGL && phase === 'play' && (
        <div style={{ position: 'absolute', top: 52, insetInline: 12, color: '#FFD9E6', fontSize: 12, textAlign: 'center' }}>
          المتصفح مش مشغّل الرسومات ثلاثية الأبعاد — الأسئلة شغالة، بس المشهد لأ.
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
              <path d="M12 3c3 2.4 4.5 5.6 4.5 9l-2.2 3h-4.6l-2.2-3C7.5 8.6 9 5.4 12 3z" fill="#D6336C" />
              <circle cx="12" cy="9.4" r="1.4" fill="#FFF" />
            </svg>
            <h2 style={css.title}>مغامرة القفز</h2>
            <p style={{ margin: '0 0 6px', color: '#7A6672', fontSize: 13.5, lineHeight: 1.6 }}>
              اقفز على المنصّات، وكل بوابة بتفتح بسؤال. الإجابة الصح بتفتح البوابة.
            </p>
            <div style={css.row}>
              <span style={css.small}>{num(questions.length)} بوابة</span>
              <span style={css.small}>{num(st.lives)} قلوب</span>
              <span style={css.small}>مستوى {num(st.range.min)}–{num(st.range.max)}</span>
            </div>
            <button type="button" style={css.cta} onClick={() => setPhase('play')}>يلا نقفز</button>
          </div>
        </div>
      )}

      {result && (
        <div style={css.card}>
          <div style={css.inner}>
            <h2 style={css.title}>{result.lives > 0 ? 'وصلت للنهاية!' : 'خلصت القلوب'}</h2>
            <div style={css.stats}>
              <div style={css.stat}><div style={css.statN}>{num(result.score)}</div><div style={css.statL}>نقطة</div></div>
              <div style={css.stat}><div style={css.statN}>{num(result.correct)} من {num(result.total)}</div><div style={css.statL}>بوابات</div></div>
              <div style={css.stat}><div style={css.statN}>{'★'.repeat(result.stars) || '—'}</div><div style={css.statL}>تقييم</div></div>
            </div>
            <button type="button" style={css.cta} onClick={() => window.location.reload()}>العب تاني</button>
          </div>
        </div>
      )}
    </div>
  );
}
