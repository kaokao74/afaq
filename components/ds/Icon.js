'use client';

/* ===========================================================
   أيقونات أُفُق — مجموعة واحدة، سماكة واحدة (١.٨)، شبكة ٢٤.
   أي أيقونة جديدة تتضاف هنا بس، عشان الشكل يفضل متسق.
   الاستخدام: <Icon name="home" size={18} />
   =========================================================== */

const P = {
  home: 'M3 10.5 12 3l9 7.5M5 9.5V21h5v-6h4v6h5V9.5',
  chat: 'M21 12a8 8 0 0 1-8 8H7l-4 3v-6a8 8 0 0 1 8-8h2a8 8 0 0 1 8 3Z',
  book: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5ZM4 20.5V5.5M8 7h8M8 11h6',
  lesson: 'M4 5h16v11H4zM2 19h20M9 9.5l4 2.5-4 2.5z',
  game: 'M7 8h10a4 4 0 0 1 4 4v3a3 3 0 0 1-5.2 2L14 15h-4l-1.8 2A3 3 0 0 1 3 15v-3a4 4 0 0 1 4-4ZM8 11v2M7 12h2M16 11.5h.01M18 13.5h.01',
  exam: 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h5',
  worksheet: 'M6 3h8l5 5v13H6zM14 3v5h5M9 13h6M9 17h4',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.9v.2h5v-.2c0-.8.4-1.5 1-1.9A6 6 0 0 0 12 3Z',
  slides: 'M3 4h18v11H3zM12 15v4M8 21h8',
  video: 'M3 6h12v12H3zM15 10l6-3v10l-6-3z',
  spark: 'M12 3v4M12 17v4M4.5 12h-1.5M21 12h-1.5M6.3 6.3 5.2 5.2M18.8 18.8l-1.1-1.1M17.7 6.3l1.1-1.1M5.2 18.8l1.1-1.1M12 8.5 13.2 11l2.8.4-2 2 .5 2.8-2.5-1.3-2.5 1.3.5-2.8-2-2 2.8-.4Z',
  works: 'M4 7h6l2 2h8v10H4zM4 7V5h6l2 2',
  users: 'M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20M9.5 10.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM21 20v-1.5a4 4 0 0 0-3-3.9M16.5 3.6a3.5 3.5 0 0 1 0 6.8',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7.5V12l3 2',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM21 21l-4.3-4.3',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM12 2v2M12 20v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2 12h2M20 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  plus: 'M12 5v14M5 12h14',
  check: 'M20 6 9 17l-5-5',
  x: 'M18 6 6 18M6 6l12 12',
  chevron: 'm9 6 6 6-6 6',
  arrow: 'M19 12H5M12 19l-7-7 7-7',
  copy: 'M9 9h10v12H9zM5 15V3h10',
  share: 'M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M12 15V3M8 7l4-4 4 4',
  menu: 'M4 7h16M4 12h16M4 17h16',
  alert: 'M12 8v5M12 16.5h.01M10.3 3.9 2.6 17a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5M12 8h.01',
  library: 'M4 4h5v16H4zM10.5 4h4v16h-4zM16.5 5.5 21 6.8 18.8 20 15 19',
  map: 'M9 4 3 6.5v14L9 18l6 2.5 6-2.5v-14L15 6.5ZM9 4v14M15 6.5v14',
  chart: 'M4 20h16M7 20v-6M12 20V8M17 20v-9',
  star: 'm12 4 2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4L4.2 9.7l5.4-.8Z',
  print: 'M7 8V3h10v5M7 18H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v7H7z',
  download: 'M12 3v12M7 11l5 5 5-5M4 21h16',
  play: 'M8 5.5v13l11-6.5z',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z',
};

export default function Icon({ name, size = 18, strokeWidth = 1.8, className, ...rest }) {
  const d = P[name] || P.spark;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
      {...rest}
    >
      <path d={d} />
    </svg>
  );
}

export const iconNames = Object.keys(P);
