'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ar } from '@/lib/format';
import { parseCube, cubeScore, scoreLine, faceTone, SIDE_FACES } from '@/lib/cube3d';

const SAMPLE = `٢ + ٢ = كام؟ | ٤ | ٣ | ٥ | ٦
أي كسر يساوي نصف؟ | ٢/٤ | ٣/٤ | ١/٣ | ٢/٥
عدد أضلاع المثلث؟ | ٣ | ٤ | ٥ | ٦`;

// لعبة المكعّب: السؤال على الوش العلوي، الاختيارات على الأوش الجانبية
export default function CubeGame() {
  const [text, setText] = useState('');
  const [questions, setQuestions] = useState([]);
  const [at, setAt] = useState(0);
  const [yaw, setYaw] = useState(-24);
  const [picks, setPicks] = useState([]);
  const [feedback, setFeedback] = useState('');

  const q = questions[at];
  const score = useMemo(() => cubeScore(questions, picks), [questions, picks]);
  const answered = picks[at] !== undefined;

  function start() {
    const parsed = parseCube(text || SAMPLE);
    setQuestions(parsed);
    setAt(0);
    setPicks([]);
    setFeedback('');
    setYaw(-24);
  }

  function spin(dir) {
    setYaw((v) => v + (dir === 'right' ? -90 : 90));
  }

  function answer(index) {
    if (!q || answered) return;
    const chosen = q.options[index];
    if (!chosen) return;
    setPicks((prev) => {
      const next = [...prev];
      next[at] = index;
      return next;
    });
    setFeedback(chosen.correct ? 'صح ✓' : 'غلط ✗');
  }

  function next() {
    if (at + 1 >= questions.length) return;
    setAt(at + 1);
    setFeedback('');
    setYaw(-24);
  }

  function again() {
    setPicks([]);
    setAt(0);
    setFeedback('');
    setYaw(-24);
  }

  return (
    <>
      <div className="head">
        <Link href="/home" className="dot" style={{ textDecoration: 'none' }}>أ</Link>
        <span className="brand">لعبة المكعّب</span>
        <Link href="/games" className="chip">الألعاب</Link>
      </div>

      <div className="body">
        {!questions.length && (
          <div className="card" style={{ padding: 14 }}>
            <p className="help" style={{ marginTop: 0 }}>
              سطر لكل سؤال بالشكل ده: السؤال | الإجابة الصح | اختيار غلط | اختيار غلط | اختيار غلط.
              الاختيار الأول هو الصح دايمًا، والترتيب بيتلخبط في اللعب.
            </p>
            <textarea className="input cls-names" rows={7} value={text} onChange={(e) => setText(e.target.value)}
              placeholder={SAMPLE} spellCheck={false} />
            <div className="cls-row">
              <button type="button" className="btn" onClick={start}>ابدأ اللعب</button>
              <button type="button" className="btn ghost" onClick={() => setText(SAMPLE)}>حط مثال</button>
            </div>
            <p className="help" style={{ marginBottom: 0 }}>
              مفيش توليد هنا: المحتوى اللي بتكتبه هو اللي بيلعب، واللعبة بتشتغل من غير إنترنت.
            </p>
          </div>
        )}

        {!!questions.length && (
          <>
            <div className="between" style={{ marginBottom: 8 }}>
              <span className="chip sm on">سؤال {ar(at + 1)} من {ar(questions.length)}</span>
              <span className="chip sm">{scoreLine(score)}</span>
            </div>

            <div className="card cube-question">
              <div className="cube-q-text">{q.prompt}</div>
            </div>

            <div className="cube-stage">
              <div className="cube" style={{ transform: `rotateX(-14deg) rotateY(${yaw}deg)` }}>
                <div className="cube-face cube-top">سؤال</div>
                {q.options.map((o, i) => (
                  <button
                    key={i}
                    type="button"
                    className={`cube-face cube-side face-${SIDE_FACES[i].id} tone-${faceTone(i)}${answered && o.correct ? ' ok' : ''}${answered && picks[at] === i && !o.correct ? ' bad' : ''}`}
                    onClick={() => answer(i)}
                    disabled={answered}
                  >
                    {o.label}
                  </button>
                ))}
                <div className="cube-face cube-bottom">{scoreLine(score)}</div>
              </div>
            </div>

            <div className="cls-row" style={{ justifyContent: 'center' }}>
              <button type="button" className="btn sm ghost" onClick={() => spin('left')}>لفّ شمال</button>
              <button type="button" className="btn sm ghost" onClick={() => spin('right')}>لفّ يمين</button>
            </div>

            {feedback && (
              <div className={feedback.startsWith('صح') ? 'ok-box' : 'err'} style={{ marginTop: 10, textAlign: 'center' }}>
                {feedback}
              </div>
            )}

            <div className="cls-row" style={{ justifyContent: 'center' }}>
              {at + 1 < questions.length
                ? <button type="button" className="btn" onClick={next} disabled={!answered}>السؤال اللي بعده</button>
                : <button type="button" className="btn" onClick={again} disabled={!answered}>العّب تاني</button>}
              <button type="button" className="btn ghost" onClick={() => { setQuestions([]); setPicks([]); }}>محتوى تاني</button>
            </div>

            <div className="chips" style={{ justifyContent: 'center', marginTop: 10 }}>
              {q.options.map((o, i) => (
                <button key={i} type="button" className={'chip' + (picks[at] === i ? ' on' : '')} onClick={() => answer(i)} disabled={answered}>
                  {o.label}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}
