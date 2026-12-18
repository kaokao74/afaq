'use client';
import { useRef, useState } from 'react';
import DeckSlide from '@/components/DeckSlide';

// ===========================================================
// طباعة العرض / حفظه PDF — سلايد ورا سلايد على ورق أفقي
//
// بنبني صفحة طباعة لوحدها (نفس السلايد اللي في المعاينة بالحرف، بنفس
// المكوّن ونفس الرسمة) ونطبعها في إطار مخفي. كده الصفحة اللي بتطبع
// فيها العرض بس — من غير الشل ولا الأزرار — والطباعة بتحصل في المتصفح
// نفسه، فمفيش مكتبة PDF ولا أي تكلفة.
// ===========================================================

export function DeckPrintPages({ deck }) {
  const slides = deck?.slides || [];
  return (
    <div className="dkp-pages">
      {slides.map((s, i) => (
        <div className="dkp-page" key={s.index ?? i}>
          <div className="deck-stage">
            <DeckSlide slide={s} deck={deck} />
          </div>
        </div>
      ))}
    </div>
  );
}

// نفس الورقة اللي بتتطبع: مقاس A4 أفقي وسلايد في كل صفحة
// مقاس الصفحة بنسبة السلايد نفسها (١٦:٩)، والسلايد بمقاس ثابت بالبكسل
// عشان الـcqw اللي السلايد بتقيس بيه تطلع مظبوطة على الورق
export const PRINT_CSS = `
@page { size: 297mm 167mm; margin: 0; }
html, body { margin: 0; padding: 0; background: #fff; width: 1122px; }
.dkp-pages { display: block; }
.dkp-page { width: 1122px; height: 631px; max-width: none; margin: 0; break-after: page; page-break-after: always; }
.dkp-page:last-child { break-after: auto; page-break-after: auto; }
.deck-stage { width: 1122px; max-width: none; padding: 0; background: #fff; border-radius: 0; container-type: inline-size; }
.dk { width: 1122px; height: 631px; border-radius: 0; }
`;

export function printDocumentHtml(pagesHtml, stylesHtml = '') {
  return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">'
    + `<title>أُفُق — العرض</title>${stylesHtml}<style>${PRINT_CSS}</style></head>`
    + `<body>${pagesHtml}</body></html>`;
}

function stylesOf() {
  try {
    return Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
      .map((n) => n.outerHTML)
      .join('\n');
  } catch {
    return '';
  }
}

export default function DeckPrintButton({ deck }) {
  const pagesRef = useRef(null);
  const [error, setError] = useState('');

  function print() {
    setError('');
    const pages = pagesRef.current;
    if (!pages) return;
    const html = printDocumentHtml(pages.innerHTML, stylesOf());
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;left:0;bottom:0;width:0;height:0;border:0;';
    document.body.appendChild(frame);
    const doc = frame.contentDocument;
    if (!doc) {
      frame.remove();
      setError('المتصفح منع نافذة الطباعة. جرّب تحديث الصفحة.');
      return;
    }
    doc.open();
    doc.write(html);
    doc.close();
    // بنستنى الخط والرسمة يخلصوا تحميل قبل ما نفتح نافذة الطباعة
    setTimeout(() => {
      try {
        frame.contentWindow.focus();
        frame.contentWindow.print();
      } catch {
        setError('ماحصلش فتح نافذة الطباعة. جرّب تاني.');
      }
      setTimeout(() => frame.remove(), 60000);
    }, 500);
  }

  return (
    <>
      <button className="btn ghost" onClick={print}>PDF / طباعة العرض</button>
      {error && <span className="fs11" style={{ color: '#B93263' }}>{error}</span>}
      <div ref={pagesRef} aria-hidden="true" style={{ display: 'none' }}>
        <DeckPrintPages deck={deck} />
      </div>
    </>
  );
}
