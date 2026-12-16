// ===========================================================
// أدوات الفصل — منطق خالص، مفيش متصفح ولا قاعدة بيانات هنا
// مؤقّت، اختيار طالب، تقسيم مجموعات: كلها عمليات مجانية
// ===========================================================
import { ar } from './format.js';

export const NAMES_KEY = 'afaq.classroom.names';
export const PICKED_KEY = 'afaq.classroom.picked';
export const TIMER_PRESETS = [60, 180, 300, 600, 900];
export const MAX_GROUPS = 8;

// الأسماء: سطر لكل طالب، أو بينهم فاصلة. بنشيل التكرار ونظبّط المسافات
export function parseNames(text) {
  const seen = new Set();
  const out = [];
  const parts = String(text || '').split(/[\n,،;؛]+/);
  for (const raw of parts) {
    const name = raw.replace(/\s+/g, ' ').trim();
    if (!name) continue;
    const key = name.replace(/\s/g, '');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}

export function shuffle(list, rand = Math.random) {
  const a = Array.isArray(list) ? list.slice() : [];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const t = a[i];
    a[i] = a[j];
    a[j] = t;
  }
  return a;
}

// جولة عادلة: مفيش طالب بيتاخد مرتين قبل ما الكل ياخد دوره
export function pickStudent(names, picked = [], rand = Math.random) {
  const all = Array.isArray(names) ? names.filter(Boolean) : [];
  if (!all.length) return { name: '', picked: [], left: 0, roundDone: false };
  const done = new Set(Array.isArray(picked) ? picked : []);
  const left = all.filter((n) => !done.has(n));
  if (!left.length) return { name: '', picked: [], left: 0, roundDone: true };
  const at = Math.min(left.length - 1, Math.floor(rand() * left.length));
  const name = left[at];
  const next = all.filter((n) => done.has(n) || n === name);
  return { name, picked: next, left: all.length - next.length, roundDone: all.length - next.length === 0 };
}

export function clampGroups(count, total) {
  const want = Math.floor(Number(count) || 0);
  const max = Math.max(1, Math.min(MAX_GROUPS, Number(total) || 0));
  if (max < 2) return 1;
  if (want < 2) return 2;
  return Math.min(want, max);
}

// تقسيم عشوائي متوازن: الفرق بين أي مجموعتين مش أكتر من طالب
export function splitGroups(names, count = 2, rand = Math.random) {
  const all = shuffle(Array.isArray(names) ? names.filter(Boolean) : [], rand);
  if (!all.length) return [];
  const n = clampGroups(count, all.length);
  const groups = Array.from({ length: n }, () => []);
  all.forEach((name, i) => groups[i % n].push(name));
  return groups;
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function decTimer(left, by = 1) {
  const next = Math.max(0, (Number(left) || 0) - (Number(by) || 0));
  return { left: next, finished: next === 0 };
}

export function minutesLabel(seconds) {
  const m = Math.max(1, Math.round((Number(seconds) || 0) / 60));
  if (m === 1) return 'دقيقة';
  if (m === 2) return 'دقيقتين';
  if (m <= 10) return `${ar(m)} دقايق`;
  return `${ar(m)} دقيقة`;
}

export function studentsLine(count) {
  const n = Number(count) || 0;
  if (n === 0) return 'مفيش أسماء محفوظة';
  if (n === 1) return 'طالب واحد';
  if (n === 2) return 'طالبين';
  if (n <= 10) return `${ar(n)} طلاب`;
  return `${ar(n)} طالب`;
}
