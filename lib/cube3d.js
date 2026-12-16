// ===========================================================
// لعبة المكعّب ثلاثي الأبعاد — منطق خالص (هندسة الدوران + التصحيح)
// الرسم كله CSS 3D، فمفيش أي مكتبة جديدة ومفيش WebGL.
// السؤال على الوش العلوي، الاختيارات على الأوش الجانبية الأربعة،
// والنقاط على الوش السفلي.
// ===========================================================
import { ar } from './format.js';

// الأوش الجانبية الأربعة بزوايا الدوران بتاعتها
export const SIDE_FACES = [
  { id: 'front', yaw: 0, pitch: 0 },
  { id: 'right', yaw: -90, pitch: 0 },
  { id: 'back', yaw: 180, pitch: 0 },
  { id: 'left', yaw: 90, pitch: 0 },
];

export const MAX_OPTIONS = SIDE_FACES.length;

// سطر لكل سؤال: السؤال | الإجابة الصح | اختيار غلط | اختيار غلط | ...
export function parseCube(text) {
  const out = [];
  for (const raw of String(text || '').split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const parts = line.split('|').map((p) => p.trim()).filter(Boolean);
    if (parts.length < 3) continue;
    const [prompt, ...rest] = parts;
    const options = rest.slice(0, MAX_OPTIONS).map((label, i) => ({ label, correct: i === 0 }));
    out.push({ prompt, options });
  }
  return out;
}

export function cubeScore(questions, picks = []) {
  let right = 0;
  (questions || []).forEach((q, i) => {
    const pick = picks[i];
    const chosen = q.options?.[pick];
    if (chosen && chosen.correct) right += 1;
  });
  return { right, total: (questions || []).length };
}

export function scoreLine(score) {
  const total = score?.total || 0;
  if (!total) return 'مفيش أسئلة لسه';
  const pct = Math.round((score.right / total) * 100);
  return `${ar(score.right)} من ${ar(total)} · ${ar(pct)}%`;
}

// الزاوية اللي تودّي الاختيار رقم i في وش الكاميرا
export function yawFor(index) {
  const face = SIDE_FACES[index % SIDE_FACES.length] || SIDE_FACES[0];
  return face.yaw;
}

export function nextIndex(index, total) {
  if (!total) return 0;
  return (index + 1) % total;
}

// لون ثابت لكل وش عشان الطالب يفرّق بسهولة
export const FACE_TONES = ['rose', 'sand', 'mint', 'sky'];

export function faceTone(index) {
  return FACE_TONES[index % FACE_TONES.length];
}
