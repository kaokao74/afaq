'use client';
import { ar } from '@/lib/format';
import { figureSvg } from '@/lib/figures/svg';
import { titleSizeClass } from '@/lib/figures/model';

// ===========================================================
// سلايد واحد في المعاينة — نفس شكل السلايد اللي في ملف .pptx
// (نفس الترتيب، نفس الترقيم، نفس الأشكال، ونفس الرسمة)
// الرسمة بتتولّد من محتوى السلايد في lib/figures/model.js
// ===========================================================
function Figure({ figure, className = '' }) {
  if (!figure) return null;
  return (
    <div
      className={`dk-fig ${className}`}
      // الـSVG بيتولّد عندنا بالكود، وكل نص جواه متهرّب قبل ما يتحط
      dangerouslySetInnerHTML={{ __html: figureSvg(figure) }}
    />
  );
}


export default function DeckSlide({ slide, deck = {} }) {
  const band = [deck.subject, deck.grade].filter(Boolean).join(' · ');
  const who = [deck.teacher, deck.school].filter(Boolean).join(' — ');
  const num = slide.total ? `سلايد ${ar(slide.index)} من ${ar(slide.total)}` : '';
  const layout = slide.layout || 'bullets';

  if (layout === 'cover') {
    return (
      <div className="dk dk-cover">
        <span className="dk-cover-bar" aria-hidden="true" />
        <Figure figure={slide.figure} className="dk-fig-cover" />
        <div className="dk-cover-body">
          <h3 className="dk-cover-title">{slide.title}</h3>
          {band && <div className="dk-cover-sub">{band}</div>}
          {who && <div className="dk-cover-who">{who}</div>}
          {deck.date && <div className="dk-cover-date">{deck.date}</div>}
        </div>
      </div>
    );
  }

  if (layout === 'end') {
    return (
      <div className="dk dk-end">
        <Figure figure={slide.figure} className="dk-fig-end" />
        <div className="dk-end-title">{slide.title}</div>
        <div className="dk-end-line">{slide.line}</div>
      </div>
    );
  }

  const twoColItems = false; // عمود واحد مرتب زي الملف
  const half = Math.ceil(((layout === 'agenda' ? slide.items : slide.bullets) || []).length / 2);

  const heading = slide.continued ? `${slide.title} (تكملة)` : slide.title;
  return (
    <div className={`dk dk-${layout}`}>
      <div className="dk-band">{band}</div>
      <h3 className={`dk-title${titleSizeClass(heading)}`}>{heading}</h3>

      <div className={`dk-body${slide.figure ? ' has-fig' : ''}`}>
        <div className="dk-text">
          {layout === 'agenda' && (
            <div className={`dk-agendalist ${twoColItems ? 'two' : ''}`}>
              {(slide.items || []).map((it, i) => (
                <div className="dk-agenda-row" key={i}>
                  <span className="dk-num">{ar(i + 1)}</span>
                  <span className="dk-agenda-text">{it}</span>
                </div>
              ))}
            </div>
          )}

          {layout === 'bullets' && (
            <div className={"dk-card" + (layout === 'agenda' ? " dk-card-agenda" : "")}>
              <ul className="dk-bulletslist" style={{ fontSize: slide.bullets.length <= 2 ? '2.5cqw' : slide.bullets.length <= 4 ? '2cqw' : '1.65cqw' }}>
                {(slide.bullets || []).map((b, i) => <li key={i}>{b}</li>)}
              </ul>
            </div>
          )}

          {layout === 'twoCol' && (
            <div className="dk-cols">
              {(slide.bullets || []).slice(0, half).length > 0 && (
                <ul className="dk-col">{(slide.bullets || []).slice(0, half).map((b, i) => <li key={i}>{b}</li>)}</ul>
              )}
              {(slide.bullets || []).slice(half).length > 0 && (
                <ul className="dk-col">{(slide.bullets || []).slice(half).map((b, i) => <li key={i}>{b}</li>)}</ul>
              )}
            </div>
          )}

          {layout === 'term' && (
            <>
              <div className="dk-termcard">{slide.term}</div>
              <p className="dk-def">{slide.definition}</p>
            </>
          )}

          {layout === 'example' && (
            <div className="dk-examplebox">
              {(slide.bullets || []).map((b, i) => <p key={i}>{b}</p>)}
            </div>
          )}

          {layout === 'activity' && (
            <div className="dk-rows">
              {(slide.bullets || []).map((b, i) => (
                <div key={i} className={'dk-row' + (i % 2 ? ' alt' : '')}>{b}</div>
              ))}
            </div>
          )}

          {layout === 'check' && (
            <div className="dk-rows">
              {(slide.bullets || []).slice(0, 4).map((b, i) => (
                <div key={i} className="dk-row check"><span className="dk-num">{ar(i + 1)}</span><span>{b}</span></div>
              ))}
            </div>
          )}

          {(layout === 'summary' || layout === 'homework') && (
            <div className="dk-rows">
              {(slide.bullets || []).map((b, i) => (
                <div key={i} className="dk-row sum">{b}</div>
              ))}
            </div>
          )}
        </div>

        <Figure figure={slide.figure} />
      </div>

      <div className="dk-foot">
        <span>{num}</span>
        <span>{who}</span>
      </div>
    </div>
  );
}
