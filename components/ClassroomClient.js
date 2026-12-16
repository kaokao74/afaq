'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ar } from '@/lib/format';
import SpeakButton from '@/components/SpeakButton';
import {
  NAMES_KEY, PICKED_KEY, TIMER_PRESETS, MAX_GROUPS,
  parseNames, pickStudent, splitGroups, clampGroups, formatClock, decTimer,
  minutesLabel, studentsLine,
} from '@/lib/classroom';

// صوت بسيط من المتصفح نفسه — مفيش أي ملف صوت ولا خدمة مدفوعة
function beep() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = 880;
    o.connect(g);
    g.connect(ctx.destination);
    const t0 = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.7);
    o.start(t0);
    o.stop(t0 + 0.75);
    o.onended = () => { try { ctx.close(); } catch { /* خلاص */ } };
  } catch { /* لو المتصفح رفض الصوت، المؤقّت بيكمّل عادي */ }
}

function read(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
}

function write(key, value) {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* مساحة ممتلئة */ }
}

export default function ClassroomClient() {
  // ---------- الطلاب ----------
  const [namesText, setNamesText] = useState('');
  const [names, setNames] = useState([]);
  const [picked, setPicked] = useState([]);
  const [who, setWho] = useState('');
  const [roundDone, setRoundDone] = useState(false);
  const [groups, setGroups] = useState([]);
  const [groupCount, setGroupCount] = useState(2);
  const [ready, setReady] = useState(false);

  // ---------- المؤقّت ----------
  const [total, setTotal] = useState(300);
  const [left, setLeft] = useState(300);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const tick = useRef(null);

  useEffect(() => {
    const saved = read(NAMES_KEY, []);
    const list = Array.isArray(saved) ? saved.filter(Boolean) : [];
    setNames(list);
    setNamesText(list.join('\n'));
    const prev = read(PICKED_KEY, []);
    setPicked(Array.isArray(prev) ? prev.filter((n) => list.includes(n)) : []);
    const savedTotal = Number(read('afaq.classroom.total', 300)) || 300;
    setTotal(savedTotal);
    setLeft(savedTotal);
    setReady(true);
  }, []);

  useEffect(() => { if (ready) write(NAMES_KEY, names); }, [names, ready]);
  useEffect(() => { if (ready) write(PICKED_KEY, picked); }, [picked, ready]);

  // المؤقّت: ثانية كل مرة، وبيقف لوحده عند الصفر
  useEffect(() => {
    if (!running) return undefined;
    tick.current = setInterval(() => {
      setLeft((v) => {
        const step = decTimer(v);
        if (step.finished) {
          setRunning(false);
          setFinished(true);
          beep();
        }
        return step.left;
      });
    }, 1000);
    return () => clearInterval(tick.current);
  }, [running]);

  function saveNames() {
    const list = parseNames(namesText);
    setNames(list);
    setPicked((prev) => prev.filter((n) => list.includes(n)));
    setWho('');
    setRoundDone(false);
    setGroups([]);
    setGroupCount(clampGroups(groupCount, list.length));
  }

  const draw = useCallback(() => {
    const r = pickStudent(names, picked);
    if (r.roundDone) { setWho(''); setPicked([]); setRoundDone(true); return; }
    setWho(r.name);
    setPicked(r.picked);
    setRoundDone(false);
  }, [names, picked]);

  function newRound() {
    setPicked([]);
    setWho('');
    setRoundDone(false);
  }

  function makeGroups() {
    setGroups(splitGroups(names, groupCount));
  }

  function setTimer(seconds) {
    setRunning(false);
    setFinished(false);
    setTotal(seconds);
    setLeft(seconds);
    write('afaq.classroom.total', seconds);
  }

  const pct = total > 0 ? Math.max(0, Math.min(100, (left / total) * 100)) : 0;
  const leftNames = names.filter((n) => !picked.includes(n)).length;

  return (
    <>
      <div className="head">
        <Link href="/home" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">وضع الفصل</span>
        <Link href="/games" className="chip">الألعاب</Link>
      </div>

      <div className="body">
        <p className="help" style={{ marginTop: 0 }}>
          أدوات الحصة اللي بتستخدمها وانت واقف قدام الفصل. كلها شغالة من غير إنترنت ومن غير ما تستهلك أي توليد.
        </p>

        <div className="cls-grid">
          {/* ================= المؤقّت ================= */}
          <section className="card cls-card">
            <div className="between" style={{ marginBottom: 6 }}>
              <h2 className="h" style={{ fontSize: 15 }}>مؤقّت الحصة</h2>
              <span className="muted fs12">{minutesLabel(total)}</span>
            </div>

            <div className={'cls-clock' + (finished ? ' done' : '') + (left <= 10 && !finished && running ? ' warn' : '')}>
              {ar(formatClock(left))}
            </div>
            <div className="cls-bar"><i style={{ width: `${pct}%` }} /></div>
            <div className="cls-note" role="status">
              {finished ? 'خلص الوقت' : running ? 'شغّال' : left === total ? 'جاهز' : 'واقف'}
            </div>

            <div className="chips" style={{ marginTop: 12 }}>
              {TIMER_PRESETS.map((s) => (
                <button key={s} type="button" className={'chip' + (total === s ? ' on' : '')} onClick={() => setTimer(s)}>
                  {minutesLabel(s)}
                </button>
              ))}
            </div>

            <div className="cls-row">
              <button type="button" className="btn" onClick={() => { if (left === 0) setLeft(total); setFinished(false); setRunning(!running); }}>
                {running ? 'وقّف' : left === 0 ? 'ابدأ من الأول' : 'ابدأ'}
              </button>
              <button type="button" className="btn ghost" onClick={() => setTimer(total)}>صفّر</button>
              <button type="button" className="btn ghost" onClick={() => setLeft((v) => v + 60)}>+ دقيقة</button>
            </div>
          </section>

          {/* ================= اختيار طالب ================= */}
          <section className="card cls-card">
            <div className="between" style={{ marginBottom: 6 }}>
              <h2 className="h" style={{ fontSize: 15 }}>اختار طالب</h2>
              <span className="muted fs12">{studentsLine(names.length)}</span>
            </div>

            <div className="cls-pick" aria-live="polite">
              {roundDone ? 'خلصت كل الطلاب في الفصل' : who || 'اضغط الزرار واختار'}
            </div>
            {who && <div className="cls-pick-sub">فاضل {ar(leftNames)} من {ar(names.length)}</div>}
            {who && (
              <div style={{ marginTop: 8 }}>
                <SpeakButton text={who} label="اسمع الاسم" pill />
              </div>
            )}

            <div className="cls-row">
              <button type="button" className="btn" onClick={draw} disabled={!names.length}>اختار</button>
              <button type="button" className="btn ghost" onClick={newRound} disabled={!picked.length && !roundDone}>جولة جديدة</button>
            </div>
            <p className="help" style={{ marginBottom: 0 }}>
              كل طالب بيتاخد مرة واحدة في الجولة، ومفيش حد بيتكرر قبل ما الكل ياخد دوره.
            </p>
          </section>

          {/* ================= تقسيم مجموعات ================= */}
          <section className="card cls-card">
            <div className="between" style={{ marginBottom: 6 }}>
              <h2 className="h" style={{ fontSize: 15 }}>تقسيم مجموعات</h2>
              <span className="muted fs12">{ar(groups.length) || '—'} {groups.length === 1 ? 'مجموعة' : 'مجموعات'}</span>
            </div>

            <div className="chips">
              {[2, 3, 4, 5, 6].map((n) => (
                <button key={n} type="button" className={'chip' + (groupCount === n ? ' on' : '')}
                  onClick={() => setGroupCount(n)} disabled={n > Math.max(names.length, 1)}>
                  {ar(n)}
                </button>
              ))}
            </div>

            <div className="cls-row">
              <button type="button" className="btn" onClick={makeGroups} disabled={names.length < 2}>قسّم</button>
              {groups.length > 0 && (
                <button type="button" className="btn ghost" onClick={() => setGroups([])}>امسح</button>
              )}
            </div>

            {groups.length > 0 && (
              <div className="cls-groups">
                {groups.map((g, i) => (
                  <div key={i} className="cls-group">
                    <div className="cls-group-h">مجموعة {ar(i + 1)} · {ar(g.length)}</div>
                    <div className="cls-group-names">{g.join(' · ')}</div>
                  </div>
                ))}
              </div>
            )}
            {!groups.length && (
              <p className="help" style={{ marginBottom: 0 }}>
                التقسيم عشوائي ومتوازن، ومش بيحفظ حاجة غير لما تدوس «قسّم».
              </p>
            )}
          </section>

          {/* ================= الأسماء ================= */}
          <section className="card cls-card cls-wide">
            <div className="between" style={{ marginBottom: 6 }}>
              <h2 className="h" style={{ fontSize: 15 }}>أسماء الفصل</h2>
              <span className="muted fs12">{studentsLine(names.length)}</span>
            </div>
            <textarea
              className="input cls-names"
              value={namesText}
              onChange={(e) => setNamesText(e.target.value)}
              placeholder={'اسم في كل سطر، مثال:\nأحمد محمود\nمنى سيد\nكريم علي'}
              rows={6}
              spellCheck={false}
            />
            <div className="cls-row">
              <button type="button" className="btn" onClick={saveNames}>احفظ الأسماء</button>
              <span className="help" style={{ marginBottom: 0 }}>بتتحفظ على الجهاز نفسه، ومحدش بيشوفها غيرك.</span>
            </div>
            <p className="help" style={{ marginBottom: 0 }}>
              الحد الأقصى {ar(MAX_GROUPS)} مجموعات في المرة.
            </p>
          </section>
        </div>

        <p className="help">
          وعشان تعرض اللعبة أو الأسئلة على الشاشة الكبيرة: افتح أي لعبة ودوس «وضع العرض» جوه اللعبة، الخط بيكبر والسؤال بيتقرا بصوت عالي.
        </p>
      </div>
    </>
  );
}
