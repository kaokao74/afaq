'use client';
import { useState } from 'react';

// فورم إجابة الطالب — من غير حساب، بيبعت الاسم والإجابات بس
export default function ShareAnswer({ token, questions, mode }) {
  const [name, setName] = useState('');
  const [answers, setAnswers] = useState(() => questions.map(() => ''));
  const [state, setState] = useState('idle'); // idle | sending | done
  const [error, setError] = useState('');

  function setAnswer(i, v) {
    setAnswers((prev) => prev.map((a, j) => (j === i ? v : a)));
  }

  const filled = answers.filter((a) => String(a).trim() !== '').length;

  async function submit(e) {
    e.preventDefault();
    if (state === 'sending') return;
    setError('');
    if (name.trim().length < 2) { setError('اكتب اسمك الأول'); return; }
    if (filled === 0) { setError('جاوب سؤال واحد على الأقل'); return; }
    setState('sending');
    try {
      const res = await fetch('/api/share/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, name: name.trim(), answers }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'ماحصلش التسليم، جرب تاني');
        setState('idle');
        return;
      }
      setState('done');
    } catch {
      setError('الشبكة مش مظبوطة، جرب تاني');
      setState('idle');
    }
  }

  if (state === 'done') {
    return (
      <div className="pub-done">
        <div className="pub-done-icon">✓</div>
        <h3>وصلت إجاباتك</h3>
        <p>شكرًا يا {name.trim()}، المعلم هيشوف إجاباتك.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="pub-form">
      <label className="pub-label">اسمك</label>
      <input
        className="input"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="اكتب اسمك بالكامل"
        maxLength={80}
        autoComplete="name"
      />

      <div className="pub-qs">
        {questions.map((q, i) => (
          <div key={i} className="pub-q">
            <p className="pub-q-text"><b>{i + 1}.</b> {q.text}</p>
            {q.options?.length ? (
              <div className="pub-opts">
                {q.options.map((op, j) => (
                  <label key={j} className={'pub-opt' + (answers[i] === op ? ' on' : '')}>
                    <input
                      type="radio"
                      name={`q${i}`}
                      checked={answers[i] === op}
                      onChange={() => setAnswer(i, op)}
                    />
                    <span>{op}</span>
                  </label>
                ))}
              </div>
            ) : (
              <textarea
                className="input"
                rows={3}
                value={answers[i]}
                onChange={(e) => setAnswer(i, e.target.value)}
                placeholder={mode === 'game' ? 'اكتب إجابتك' : 'اكتب إجابتك هنا'}
              />
            )}
          </div>
        ))}
      </div>

      {error && <p className="pub-err">{error}</p>}

      <div className="pub-foot">
        <span className="help">جاوبت {filled} من {questions.length}</span>
        <button className="btn" type="submit" disabled={state === 'sending'}>
          {state === 'sending' ? 'بيتبعت…' : 'سلّم الإجابات'}
        </button>
      </div>
    </form>
  );
}
