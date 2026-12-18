'use client';
import Icon from './Icon';

/* ===========================================================
   شاشة العرض — كارت السؤال بيملا الشاشة، والفرق فوق، والمفاتيح تحت.
   بتتستخدم جوه GamePlayer بدل .gp-proj:
       {projector && <ProjectorStage {...spec} />}
   =========================================================== */

export default function ProjectorStage({
  title = 'لعبة الدرس',
  kicker = '',
  teams = [],
  timer = null,
  question = '',
  options = [],
  index = 0,
  total = 0,
  footer = 'مسافة تكشف الإجابة · Enter صح · Backspace غلط · P عرض · F إنهاء',
}) {
  return (
    <div data-surface="projector" role="region" aria-label="شاشة العرض">
      <div className="pj-top">
        <div>
          <div className="pj-kicker">{kicker}</div>
          <div className="pj-title">{title}</div>
        </div>

        {teams.length > 0 && (
          <div className="pj-teams">
            {teams.map((t, i) => (
              <div key={i} className={'pj-team' + (t.turn ? ' is-turn' : '')}>
                <span className="pj-team__dot" style={t.color ? { background: t.color } : undefined} />
                <span>{t.name}</span>
                <span className="pj-team__score">{t.score}</span>
              </div>
            ))}
          </div>
        )}

        {timer !== null && (
          <div className={'pj-timer' + (timer <= 5 ? ' is-low' : '')}>{timer}</div>
        )}
      </div>

      <div className="pj-main">
        <div className="pj-card">
          <div className="pj-kicker">
            {total > 0 ? `سؤال ${index + 1} من ${total}` : 'سؤال'}
          </div>
          <div className="pj-q">{question}</div>
          <div className="pj-options">
            {options.map((o, i) => (
              <div key={i} className={'pj-option' + (o.state ? ' is-' + o.state : '')}>
                <span className="pj-option__key">{i + 1}</span>
                <span>{o.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="pj-foot">
        <div className="pj-keys">{footer}</div>
        {total > 0 && (
          <div className="pj-progress">
            <span>{index + 1}/{total}</span>
            <span className="pj-progress__track">
              <span className="pj-progress__fill" style={{ width: `${((index + 1) / total) * 100}%` }} />
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
