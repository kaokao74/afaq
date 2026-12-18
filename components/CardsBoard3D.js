'use client';
import { useEffect, useRef } from 'react';

// ===========================================================
// لوحة كروت ثلاثية الأبعاد (Three.js): إضاءة، عمق، ميل بسيط مع
// حركة الموبايل/الماوس، والكرت بيتقلب لما يتفتح.
// الأداء: مفيش ظلال ولا post-processing، dpr محدود، ٣٠ كرت أقصى.
// لو WebGL مش متاح أو المستخدم طالب حركة أقل: onFail → اللوحة 2D.
// ===========================================================

const CARD_W = 1;
const CARD_H = 1.36;
const AR = (s) => String(s).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);

function drawCard(canvas, card, state) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  const r = 26;
  ctx.clearRect(0, 0, w, h);
  const grad = ctx.createLinearGradient(0, 0, w, h);
  if (state === 'ok') { grad.addColorStop(0, '#B93263'); grad.addColorStop(1, '#8C2149'); }
  else if (state === 'bad') { grad.addColorStop(0, '#F2EFF1'); grad.addColorStop(1, '#E4DDE1'); }
  else {
    const deep = card.level >= 22 ? ['#FFE3EF', '#F7B7D0'] : card.level >= 13 ? ['#FFFFFF', '#FBD9E6'] : ['#FFFFFF', '#FDEBF2'];
    grad.addColorStop(0, deep[0]); grad.addColorStop(1, deep[1]);
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(r, 0); ctx.lineTo(w - r, 0); ctx.quadraticCurveTo(w, 0, w, r);
  ctx.lineTo(w, h - r); ctx.quadraticCurveTo(w, h, w - r, h);
  ctx.lineTo(r, h); ctx.quadraticCurveTo(0, h, 0, h - r);
  ctx.lineTo(0, r); ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.closePath(); ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = state === 'ok' ? 'rgba(255,255,255,.5)' : state === 'bad' ? '#DED2D8' : '#E9A8C2';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = state === 'ok' ? '#FFFFFF' : state === 'bad' ? '#9E9198' : '#8C2149';
  ctx.font = 'bold 124px system-ui, "Segoe UI", Tahoma, sans-serif';
  ctx.fillText(AR(card.level), w / 2, h / 2 + 26);
  ctx.font = 'bold 28px system-ui, "Segoe UI", Tahoma, sans-serif';
  ctx.fillStyle = state === 'ok' ? 'rgba(255,255,255,.85)' : '#6E4A5C';
  ctx.fillText(`${AR(card.points)} نقطة`, w / 2, h / 2 + 76);
  ctx.font = 'bold 22px system-ui, "Segoe UI", Tahoma, sans-serif';
  ctx.fillStyle = state === 'ok' ? 'rgba(255,255,255,.55)' : 'rgba(185,50,99,.35)';
  ctx.fillText('أُفُق', w / 2, h - 24);
  if (state) {
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillStyle = state === 'ok' ? 'rgba(255,255,255,.92)' : '#B3A6AD';
    ctx.fillText(state === 'ok' ? '✓' : '×', w - 42, 58);
  }
}

function shadowTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,.55)');
  g.addColorStop(0.55, 'rgba(0,0,0,.28)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}


function drawQuestion(canvas, card) {
  const w = canvas.width; const h = canvas.height;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#FDEBF2');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#E9A8C2'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, w - 6, h - 6);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#B93263';
  ctx.font = 'bold 30px system-ui, "Segoe UI", Tahoma, sans-serif';
  ctx.fillText(`${AR(card.level)} نقطة`, w - 18, 46);
  ctx.fillStyle = '#241018';
  ctx.font = 'bold 34px system-ui, "Segoe UI", Tahoma, sans-serif';
  const words = String(card.prompt).split(/\s+/);
  const lines = [];
  let line = '';
  words.forEach((word) => {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > w - 44 && line) { lines.push(line); line = word; }
    else line = test;
  });
  if (line) lines.push(line);
  const shown = lines.slice(0, 7);
  let y = 120;
  shown.forEach((l) => { ctx.fillText(l, w - 20, y); y += 46; });
  if (lines.length > 7) { ctx.fillText('…', w - 20, y); }
}

export default function CardsBoard3D({ cards, done, cols = 2, onPick, onFail, liftId, frame = null, frameCard = 3 }) {
  const host = useRef(null);
  const api = useRef(null);
  const doneRef = useRef(done);
  const pickRef = useRef(onPick);
  const failRef = useRef(onFail);
  pickRef.current = onPick;
  failRef.current = onFail;

  useEffect(() => {
    doneRef.current = done;
    const s = api.current;
    if (!s) return;
    s.items.forEach((it) => {
      const st = done[it.card.id];
      if (it.state === st) return;
      it.state = st;
      drawCard(it.canvas, it.card, st);
      it.texture.needsUpdate = true;
    });
  }, [done]);

  useEffect(() => {
    const s = api.current;
    if (!s) return;
    s.items.forEach((it) => {
      it.targetZ = it.card.id === liftId ? 0.85 : 0;
      it.targetScale = it.card.id === liftId ? 1.16 : 1;
    });
  }, [liftId]);

  useEffect(() => {
    let alive = true;
    let cleanup = () => {};

    (async () => {
      try {
        const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
        const probe = document.createElement('canvas');
        const hasWebGL = Boolean(probe.getContext('webgl2') || probe.getContext('webgl'));
        if (reduce || !hasWebGL) { failRef.current?.(); return; }

        const THREE = await import('three');
        if (!alive || !host.current) return;

        const el = host.current;
        const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        renderer.setSize(el.clientWidth, Math.max(1, el.clientHeight), false);
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
        renderer.domElement.style.display = 'block';
        el.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(42, el.clientWidth / Math.max(1, el.clientHeight), 0.1, 60);
        const group = new THREE.Group();
        scene.add(group);

        scene.add(new THREE.AmbientLight(0xffffff, 1.25));
        const key = new THREE.DirectionalLight(0xffffff, 1.15);
        key.position.set(2.5, 5, 7);
        scene.add(key);
        const rim = new THREE.DirectionalLight(0xffd9e6, 0.5);
        rim.position.set(-5, -3, 4);
        scene.add(rim);

        const n = cards.length;
        const cols3d = n <= 10 ? 2 : n <= 18 ? 3 : 4;
        cols = cols3d;
        const rows = Math.ceil(n / cols);
        const gapX = 0.24;
        const gapY = 0.28;
        const totalW = cols * CARD_W + (cols - 1) * gapX;
        const totalH = rows * CARD_H + (rows - 1) * gapY;
        const items = [];
        const shadowTex = shadowTexture(THREE);

        cards.forEach((card, i) => {
          const col = i % cols;
          const row = Math.floor(i / cols);
          const x = (col - (cols - 1) / 2) * (CARD_W + gapX);
          const y = ((rows - 1) / 2 - row) * (CARD_H + gapY);
          const canvas = document.createElement('canvas');
          canvas.width = 320; canvas.height = 436;
          const st = doneRef.current[card.id];
          drawCard(canvas, card, st);
          const texture = new THREE.CanvasTexture(canvas);
          const faceMat = new THREE.MeshLambertMaterial({ map: texture });
          const backCanvas = document.createElement('canvas');
          backCanvas.width = 320; backCanvas.height = 436;
          drawQuestion(backCanvas, card);
          const backTexture = new THREE.CanvasTexture(backCanvas);
          const backMat = new THREE.MeshLambertMaterial({ map: backTexture });
          const edgeMat = new THREE.MeshLambertMaterial({ color: 0xC2497A });
          const geo = new THREE.BoxGeometry(CARD_W, CARD_H, 0.07);
          const mesh = new THREE.Mesh(geo, [edgeMat, edgeMat, edgeMat, edgeMat, faceMat, backMat]);
          mesh.position.set(x, y, -row * 0.03);
          const shadow = new THREE.Mesh(
            new THREE.PlaneGeometry(CARD_W * 1.25, CARD_H * 1.2),
            new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.75 }),
          );
          shadow.position.set(x, y - 0.06, -row * 0.03 - 0.09);
          group.add(shadow);
          mesh.userData.index = i;
          group.add(mesh);
          items.push({ card, mesh, shadow, canvas, texture, backTexture, state: st, targetZ: 0, targetScale: 1, flip: 0 });
        });

        const fov = (camera.fov * Math.PI) / 180;
        const fit = () => {
          const dH = (totalH * 1.18) / (2 * Math.tan(fov / 2));
          const dW = (totalW * 1.0) / (2 * Math.tan(fov / 2) * camera.aspect);
          camera.position.set(0, 0, Math.max(dH, dW));
          camera.lookAt(0, 0, 0);
        };
        fit();

        const s = { items, renderer, pointer: { x: 0, y: 0 }, target: { x: 0, y: 0 }, raf: 0 };
        api.current = s;

        const ray = new THREE.Raycaster();
        const ndc = new THREE.Vector2();
        function pick(clientX, clientY) {
          const rect = renderer.domElement.getBoundingClientRect();
          ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
          ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
          ray.setFromCamera(ndc, camera);
          const hit = ray.intersectObjects(items.map((it) => it.mesh), false)[0];
          if (!hit) return;
          const idx = hit.object.userData.index;
          const card = cards[idx];
          if (!card || doneRef.current[card.id]) return;
          const it = items[idx];
          if (it) it.flip = (it.flip || 0) + Math.PI;
          pickRef.current?.(idx, card);
        }

        const down = (e) => { const t = e.touches?.[0] || e; pick(t.clientX, t.clientY); };
        renderer.domElement.addEventListener('pointerdown', down);

        const move = (e) => {
          const rect = renderer.domElement.getBoundingClientRect();
          s.target.x = ((e.clientX - rect.left) / rect.width - 0.5) * 0.18;
          s.target.y = ((e.clientY - rect.top) / rect.height - 0.5) * 0.14;
        };
        window.addEventListener('pointermove', move);

        const onOrient = (ev) => {
          if (ev.gamma == null) return;
          s.target.x = Math.max(-0.12, Math.min(0.12, (ev.gamma || 0) / 320));
          s.target.y = Math.max(-0.1, Math.min(0.1, ((ev.beta || 0) - 40) / 500));
        };
        window.addEventListener('deviceorientation', onOrient);

        const resize = () => {
          if (!host.current) return;
          const w = host.current.clientWidth;
          const h = Math.max(1, host.current.clientHeight);
          renderer.setSize(w, h, false);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          fit();
        };
        window.addEventListener('resize', resize);
        const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
        if (ro) ro.observe(el);

        const clock = new THREE.Clock();
        const tick = () => {
          const dt = Math.min(0.05, clock.getDelta());
          s.pointer.x += (s.target.x - s.pointer.x) * 0.08;
          s.pointer.y += (s.target.y - s.pointer.y) * 0.08;
          group.rotation.y = s.pointer.x;
          group.rotation.x = -0.085 + s.pointer.y;
          items.forEach((it, i) => {
            const wave = Math.sin(performance.now() / 1400 + i * 0.35) * 0.012;
            it.mesh.position.z += ((it.targetZ + wave) - it.mesh.position.z) * 0.18;
            if (it.shadow) { it.shadow.position.z = it.mesh.position.z - 0.09; it.shadow.material.opacity = 0.75 - it.mesh.position.z * 0.5; }
            const sc = it.mesh.scale.x + (it.targetScale - it.mesh.scale.x) * 0.18;
            it.mesh.scale.setScalar(sc);
            if (it.flip) it.mesh.rotation.y += (it.flip - it.mesh.rotation.y) * Math.min(1, dt * 9);
          });
          renderer.render(scene, camera);
          s.raf = requestAnimationFrame(tick);
        };
        // إطار ثابت للتصوير/الفيديو: بدون حلقة حركة، إطار واحد محسوب
        if (typeof frame === 'number') {
          const it = items[Math.min(items.length - 1, Math.max(0, frameCard))];
          const t = Math.max(0, Math.min(1, frame));
          const flip = Math.PI * Math.min(1, Math.max(0, (t - 0.12) / 0.4));
          const lift = Math.sin(Math.PI * Math.min(1, t / 0.9)) * 0.9;
          if (it) {
            it.mesh.rotation.y = flip;
            it.mesh.position.z = lift;
            it.mesh.scale.setScalar(1 + lift * 0.16);
            it.shadow.material.opacity = Math.max(0.15, 0.75 - lift * 0.45);
          }
          group.rotation.y = -0.05 + t * 0.1;
          group.rotation.x = -0.12 + t * 0.04;
          renderer.render(scene, camera);
        } else {
          tick();
        }

        cleanup = () => {
          cancelAnimationFrame(s.raf);
          renderer.domElement.removeEventListener('pointerdown', down);
          window.removeEventListener('pointermove', move);
          window.removeEventListener('deviceorientation', onOrient);
          window.removeEventListener('resize', resize);
          if (ro) ro.disconnect();
          items.forEach((it) => { it.mesh.geometry.dispose(); it.texture.dispose(); it.backTexture?.dispose(); it.mesh.material.forEach((m) => m.dispose()); });
          renderer.dispose();
          if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
          api.current = null;
        };
      } catch {
        failRef.current?.();
      }
    })();

    return () => { alive = false; cleanup(); };
  }, [cards, cols]);

  return <div className="lc3d" ref={host} />;
}
