'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { spaceSettings, buildSpaceQuestions, asteroidChoices, ASTEROID_SLOTS, shieldAfter, spaceSummary } from '@/lib/games/space';
import { ar } from '@/lib/format';

// ===========================================================
// إجابات الفضاء 3D — كويكبات شايلة الاختيارات، والطالب بيضرب
// الكويكب اللي عليه الإجابة الصح. الصح = انفجار ونقط، الغلط = درع.
// الموبايل أولًا: اللمس على الكويكب نفسه، مفيش كيبورد ولا تحكّم اتجاه.
// ===========================================================

const STAGE = '#070A18';
const SHIP = '#D6336C';
const BRAND = '#D6336C';

const css = {
  wrap: { position: 'relative', width: '100%', height: '100%', minHeight: 520, background: STAGE, overflow: 'hidden', borderRadius: 18, display: 'flex', flexDirection: 'column', fontFamily: 'inherit' },
  canvasHost: { position: 'relative', flex: '1 1 auto', minHeight: 0, touchAction: 'manipulation' },
  top: { position: 'absolute', top: 10, insetInline: 10, display: 'flex', gap: 6, justifyContent: 'space-between', pointerEvents: 'none' },
  chip: { background: 'rgba(214,51,108,.18)', border: '1px solid rgba(214,51,108,.45)', color: '#FFF', borderRadius: 999, padding: '6px 10px', fontSize: 12, fontWeight: 700, backdropFilter: 'blur(6px)' },
  panel: { position: 'relative', flex: '0 0 auto', background: '#1B0F16', borderTop: '1px solid rgba(214,51,108,.35)', padding: '12px 14px 14px', zIndex: 2 },
  head: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  lvl: { background: '#D6336C', color: '#FFF', borderRadius: 999, padding: '4px 10px', fontSize: 12, fontWeight: 800 },
  pts: { color: '#F3B8CE', fontSize: 12, fontWeight: 700 },
  q: { fontSize: 15.5, fontWeight: 800, lineHeight: 1.5, color: '#FFF', margin: '2px 0 0' },
  hint: { fontSize: 11.5, color: '#C79AB0', marginTop: 6 },
  card: { position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', padding: 18, background: 'rgba(5,7,20,.55)', zIndex: 3 },
  inner: { width: '100%', maxWidth: 340, background: '#FFF', borderRadius: 20, padding: 18, textAlign: 'center' },
  title: { fontSize: 20, fontWeight: 900, color: '#191316', margin: '4px 0 10px' },
  row: { display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap', margin: '10px 0 14px' },
  small: { background: '#FCEBF1', color: '#8A2B4C', borderRadius: 999, padding: '6px 10px', fontSize: 12, fontWeight: 700 },
  cta: { width: '100%', border: 0, borderRadius: 14, padding: '14px 16px', background: '#D6336C', color: '#FFF', fontSize: 16, fontWeight: 800 },
  stats: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, margin: '12px 0' },
  stat: { background: '#FCEBF1', borderRadius: 12, padding: '10px 6px' },
  statN: { fontSize: 18, fontWeight: 900, color: '#B93263' },
  statL: { fontSize: 11, color: '#6B6A86', fontWeight: 700 },
};

export default function SpaceGame3D({ spec, onAnswer, onFinish, autoStart = false, preview = null }) {
  const st = useMemo(() => spaceSettings(spec), [spec]);
  const questions = useMemo(() => buildSpaceQuestions(spec), [spec]);
  const choices = useMemo(() => questions.map((q, i) => asteroidChoices(q, questions, i + 1)), [questions]);

  const [phase, setPhase] = useState(preview ? 'play' : autoStart ? 'play' : 'intro');
  const [qi, setQi] = useState(0);
  const [shields, setShields] = useState(st.shields);
  const [score, setScore] = useState(0);
  const [result, setResult] = useState(null);
  const [noGL, setNoGL] = useState(false);
  const [flash, setFlash] = useState(null); // 'ok' | 'bad'
  const mountRef = useRef(null);
  const stateRef = useRef({ qi: 0, shields: st.shields, score: 0, correct: 0, done: false });

  useEffect(() => {
    if (phase !== 'play' || !mountRef.current) return undefined;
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
      renderer.setSize(host.clientWidth || 390, host.clientHeight || 420, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      host.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(STAGE);
      scene.fog = new THREE.Fog(0x1A1038, 34, 78);
      const camera = new THREE.PerspectiveCamera(52, (host.clientWidth || 390) / (host.clientHeight || 420), 0.1, 200);
      camera.position.set(0, 0.4, 6.4);
      camera.lookAt(0, 0.6, -3);

      // سماء متدرجة: كحلي فوق، بنفسجي تحت
      const skyCanvas = document.createElement('canvas');
      skyCanvas.width = 8;
      skyCanvas.height = 256;
      const skyCtx = skyCanvas.getContext('2d');
      const skyGrad = skyCtx.createLinearGradient(0, 0, 0, 256);
      skyGrad.addColorStop(0, '#0A1030');
      skyGrad.addColorStop(0.6, '#241448');
      skyGrad.addColorStop(1, '#4A2060');
      skyCtx.fillStyle = skyGrad;
      skyCtx.fillRect(0, 0, 8, 256);
      const sky = new THREE.Mesh(
        new THREE.SphereGeometry(80, 24, 16),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(skyCanvas), side: THREE.BackSide, fog: false }),
      );
      scene.add(sky);
      scene.add(new THREE.AmbientLight(0xffffff, 0.7));
      scene.add(new THREE.HemisphereLight(0xaab8ff, 0x2a1840, 1.25));
      const lamp = new THREE.PointLight(0xff7fae, 24, 26, 2);
      lamp.position.set(-2.5, 3.2, 2);
      scene.add(lamp);
      const lamp2 = new THREE.PointLight(0x7fd8ff, 20, 26, 2);
      lamp2.position.set(3, 0.5, 1.5);
      scene.add(lamp2);
      const sun = new THREE.DirectionalLight(0xffd9e6, 1.5);
      sun.position.set(4, 8, 6);
      scene.add(sun);
      const rim = new THREE.DirectionalLight(0x6f5bff, 1.1);
      rim.position.set(-6, -2, -4);
      scene.add(rim);

      // نجوم
      const starPos = new Float32Array(520 * 3);
      for (let i = 0; i < 520; i += 1) {
        starPos[i * 3] = (Math.random() - 0.5) * 60;
        starPos[i * 3 + 1] = (Math.random() - 0.5) * 40;
        starPos[i * 3 + 2] = -8 - Math.random() * 45;
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xcfd6ff, size: 0.14, sizeAttenuation: true })));

      // المركبة
      const ship = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.25, 4), new THREE.MeshStandardMaterial({ color: SHIP, roughness: 0.35, metalness: 0.3 }));
      hull.rotation.x = -Math.PI / 2;
      hull.position.y = 0.1;
      ship.add(hull);
      [-1, 1].forEach((side) => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.08, 0.42), new THREE.MeshStandardMaterial({ color: 0xf6e7ef, roughness: 0.6 }));
        wing.position.set(side * 0.5, 0, 0.18);
        wing.rotation.z = side * 0.22;
        ship.add(wing);
      });
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), new THREE.MeshBasicMaterial({ color: 0x7fe6ff }));
      glow.position.set(0, -0.05, 0.62);
      ship.add(glow);
      ship.position.set(0, -1.7, 0);
      scene.add(ship);

      // الكويكبات بلافتات نصّية
      function labelTexture(text) {
        const pad = 24;
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 128;
        const ctx = c.getContext('2d');
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.fillStyle = 'rgba(12,16,40,.88)';
        const r = 26;
        ctx.beginPath();
        ctx.moveTo(r, 4);
        ctx.arcTo(c.width - 4, 4, c.width - 4, c.height - 4, r);
        ctx.arcTo(c.width - 4, c.height - 4, 4, c.height - 4, r);
        ctx.arcTo(4, c.height - 4, 4, 4, r);
        ctx.arcTo(4, 4, c.width - 4, 4, r);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.35)';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 54px Cairo, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.direction = 'rtl';
        let label = String(text || '');
        while (ctx.measureText(label).width > c.width - pad * 2 && label.length > 3) label = `${label.slice(0, -2)}…`;
        ctx.fillText(label, c.width / 2, c.height / 2 + 2);
        const tex = new THREE.CanvasTexture(c);
        tex.anisotropy = 2;
        return tex;
      }

      const rocks = [];
      const opts = choices[0] || [];
      ASTEROID_SLOTS.forEach((slot, i) => {
        const g = new THREE.Group();
        const rock = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.92, 1),
          new THREE.MeshStandardMaterial({ color: 0x6A5F9C, roughness: 0.9, flatShading: true }),
        );
        rock.userData.index = i;
        g.add(rock);
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture(opts[i]), transparent: true }));
        sprite.scale.set(2.2, 0.55, 1);
        sprite.position.set(0, -1.02, 0.25);
        sprite.userData.index = i;
        g.add(sprite);
        g.position.set(slot.x, slot.y, slot.z);
        g.scale.setScalar(slot.s);
        scene.add(g);
        rocks.push({ group: g, rock, sprite, slot, dead: false, born: 0 });
      });

      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();

      function pick(clientX, clientY) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(rocks.filter((r) => !r.dead).map((r) => r.rock));
        if (hits.length) return hits[0].object.userData.index;
        const spriteHits = raycaster.intersectObjects(rocks.filter((r) => !r.dead).map((r) => r.sprite));
        if (spriteHits.length) return spriteHits[0].object.userData.index;
        return null;
      }

      // اللمس: بنضرب الكويكب، والصحة بتتحسب بره في React
      function onPointerDown(e) {
        if (stateRef.current.done) return;
        const idx = pick(e.clientX, e.clientY);
        if (idx == null) return;
        const target = rocks[idx];
        if (!target || target.dead) return;
        if (typeof window !== 'undefined' && window.__spacePick) window.__spacePick(idx);
      }
      renderer.domElement.addEventListener('pointerdown', onPointerDown);

      let last = 0;
      function tick(now) {
        if (!alive) return;
        const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
        last = now;
        // الكويكبات بتبوظ ببطء ناحية المركبة + دوران خفيف
        rocks.forEach((r, i) => {
          if (r.dead) {
            r.group.scale.multiplyScalar(0.86);
            return;
          }
          r.rock.rotation.y += dt * (0.25 + i * 0.05);
          r.rock.rotation.x += dt * 0.12;
          r.group.position.z = Math.min(r.slot.z + 0.6, r.group.position.z + dt * 0.22);
          r.group.position.y = r.slot.y + Math.sin(now * 0.001 + i) * 0.09;
        });
        // المركبة بتتحرك ناحية الكويكب المختار
        if (ship.userData.tx != null) {
          ship.position.x += (ship.userData.tx - ship.position.x) * Math.min(1, dt * 6);
        }
        ship.rotation.z = Math.sin(now * 0.0015) * 0.05;
        glow.scale.setScalar(0.9 + Math.sin(now * 0.01) * 0.15);
        renderer.render(scene, camera);
        raf = requestAnimationFrame(tick);
      }
      raf = requestAnimationFrame(tick);

      const ro = new ResizeObserver(() => {
        const w = host.clientWidth || 390;
        const h = host.clientHeight || 420;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      });
      ro.observe(host);

      // واجهة التحكّم من React: تمويت كويكب / إعادة ترتيب اللافتات
      const api = {
        setChoices(list) {
          list.forEach((label, i) => {
            const r = rocks[i];
            if (!r) return;
            r.sprite.material.map.dispose();
            r.sprite.material.map = labelTexture(label);
            r.sprite.material.needsUpdate = true;
            r.dead = false;
            r.group.visible = true;
            r.group.scale.setScalar(r.slot.s);
            r.group.position.set(r.slot.x, r.slot.y, r.slot.z);
          });
        },
        kill(i) {
          const r = rocks[i];
          if (!r) return;
          r.dead = true;
          setTimeout(() => { r.group.visible = false; }, 260);
        },
        moveTo(i) {
          const r = rocks[i];
          if (r) ship.userData.tx = r.slot.x * 0.6;
        },
      };
      if (typeof window !== 'undefined') window.__space = api;
      if (preview) api.setChoices(choices[0] || []);

      cleanup = () => {
        ro.disconnect();
        cancelAnimationFrame(raf);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        if (typeof window !== 'undefined' && window.__space === api) window.__space = null;
        renderer.dispose();
        if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
      };
    })();

    return () => { alive = false; cleanup(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // اختيار من React (زر بديل / لمس برّه الكانفس): بيمرّ على نفس المسار
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    window.__spacePick = (idx) => shoot(idx);
    return () => { window.__spacePick = null; };
  });

  function shoot(idx) {
    const q = questions[stateRef.current.qi];
    if (!q || stateRef.current.done) return;
    const label = (choices[stateRef.current.qi] || [])[idx];
    if (label == null) return;
    const ok = String(label).trim() === String(q.answer).trim();
    const api = typeof window !== 'undefined' ? window.__space : null;
    if (api) {
      if (ok) api.kill(idx);
      api.moveTo(idx);
    }
    setFlash(ok ? 'ok' : 'bad');
    if (ok) {
      stateRef.current.score += q.points;
      stateRef.current.correct += 1;
      setScore(stateRef.current.score);
    } else {
      stateRef.current.shields = shieldAfter(stateRef.current.shields, false);
      setShields(stateRef.current.shields);
    }
    if (onAnswer) { try { onAnswer({ ok, given: label, index: stateRef.current.qi, item: q }); } catch { /* */ } }

    setTimeout(() => {
      setFlash(null);
      const next = stateRef.current.qi + 1;
      const dead = stateRef.current.shields <= 0 || next >= questions.length;
      if (dead) {
        stateRef.current.done = true;
        const sum = spaceSummary({
          score: stateRef.current.score,
          correct: stateRef.current.correct,
          total: questions.length,
          shields: stateRef.current.shields,
          shieldsMax: st.shields,
        });
        setResult(sum);
        if (onFinish) { try { onFinish(sum); } catch { /* */ } }
        return;
      }
      stateRef.current.qi = next;
      setQi(next);
      const api2 = typeof window !== 'undefined' ? window.__space : null;
      if (api2) api2.setChoices(choices[next] || []);
    }, ok ? 620 : 900);
  }

  const num = (v) => ar(v);
  const q = questions[qi] && !result ? questions[qi] : null;

  return (
    <div style={css.wrap}>
      <div ref={mountRef} style={css.canvasHost} />
      {phase === 'play' && (
        <div style={css.top}>
          <span style={css.chip}>سؤال {num(Math.min(qi + 1, questions.length))} من {num(questions.length)}</span>
          <span style={css.chip}>درع {'●'.repeat(shields)}{'○'.repeat(Math.max(0, st.shields - shields))}</span>
          <span style={css.chip}>{num(score)} نقطة</span>
        </div>
      )}
      {flash && (
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', boxShadow: flash === 'ok' ? 'inset 0 0 80px rgba(80,220,160,.55)' : 'inset 0 0 80px rgba(226,60,80,.55)' }} />
      )}
      {noGL && phase === 'play' && (
        <div style={{ position: 'absolute', top: 52, insetInline: 12, color: '#FFD9E6', fontSize: 12, textAlign: 'center' }}>
          المتصفح مش مشغّل الرسومات ثلاثية الأبعاد — اللعبة شغالة بالأزرار تحت.
        </div>
      )}

      {q && phase === 'play' && (
        <div style={css.panel}>
          <div style={css.head}>
            <span style={css.lvl}>مستوى {num(q.level)}</span>
            <span style={css.pts}>{num(q.points)} نقطة</span>
          </div>
          <p style={css.q}>{q.prompt}</p>
          <div style={{ ...css.hint, marginTop: 8 }}>اضرب الكويكب اللي شايل الإجابة الصح</div>
          <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
            {(choices[qi] || []).map((c, i) => (
              <button
                key={c + i}
                type="button"
                onClick={() => shoot(i)}
                title={c}
                style={{ flex: 1, minWidth: 0, border: '1px solid rgba(214,51,108,.45)', background: 'rgba(214,51,108,.12)', color: '#FFF', borderRadius: 9, padding: '6px 4px', fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      )}

      {phase === 'intro' && (
        <div style={css.card}>
          <div style={css.inner}>
            <div style={{ fontSize: 34, lineHeight: 1 }}>🚀</div>
            <h2 style={css.title}>إجابات الفضاء</h2>
            <p style={{ margin: '0 0 6px', color: '#6B6A86', fontSize: 13.5, lineHeight: 1.6 }}>
              كل كويكب شايل إجابة. اضرب الصح، وكل غلطة بتكسر درع.
            </p>
            <div style={css.row}>
              <span style={css.small}>{num(questions.length)} سؤال</span>
              <span style={css.small}>{num(st.shields)} دروع</span>
              <span style={css.small}>مستوى {num(st.range.min)}–{num(st.range.max)}</span>
            </div>
            <button type="button" style={css.cta} onClick={() => setPhase('play')}>يلا نطير</button>
          </div>
        </div>
      )}

      {result && (
        <div style={css.card}>
          <div style={css.inner}>
            <h2 style={css.title}>{result.correct === result.total ? 'أوضة فضاء كاملة!' : 'خلصت الرحلة'}</h2>
            <div style={css.stats}>
              <div style={css.stat}><div style={css.statN}>{num(result.score)}</div><div style={css.statL}>نقطة</div></div>
              <div style={css.stat}><div style={css.statN}>{num(result.correct)}/{num(result.total)}</div><div style={css.statL}>إجابات صح</div></div>
              <div style={css.stat}><div style={css.statN}>{'★'.repeat(result.stars) || '—'}</div><div style={css.statL}>تقييم</div></div>
            </div>
            <button type="button" style={css.cta} onClick={() => { setResult(null); setPhase('intro'); }}>العب تاني</button>
          </div>
        </div>
      )}
    </div>
  );
}
