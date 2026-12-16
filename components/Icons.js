// أيقونات خطية بسيطة (SVG) — مفيش اعتماد على خط إيموجي في الجهاز
const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' };

export default function Icon({ name, size = 20, className = '' }) {
  const p = PATHS[name] || PATHS.dot;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true" {...S}>
      {p}
    </svg>
  );
}

const PATHS = {
  home: <><path d="M4 10.5 12 4l8 6.5" /><path d="M6 10v9h12v-9" /><path d="M10 19v-5h4v5" /></>,
  chat: <><path d="M20 12a7 7 0 0 1-7 7H8l-4 3v-4.5A7 7 0 0 1 11 5h2a7 7 0 0 1 7 7Z" /><path d="M9 11h6M9 14h4" /></>,
  works: <><path d="M4 7h6l2 2h8v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7Z" /><path d="M4 7V6a1 1 0 0 1 1-1h4l2 2" /></>,
  book: <><path d="M5 5.5A1.5 1.5 0 0 1 6.5 4H19v14H6.5A1.5 1.5 0 0 0 5 19.5v-14Z" /><path d="M5 19.5A1.5 1.5 0 0 1 6.5 18H19v2H6.5A1.5 1.5 0 0 1 5 18.5" /></>,
  user: <><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20a7 7 0 0 1 14 0" /></>,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1A1.6 1.6 0 0 0 7.5 19l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 3.6 13H3a2 2 0 1 1 0-4h.1A1.6 1.6 0 0 0 5 7.5l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.6 1.6 0 0 0 11 3.6V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0 1.1 2.7H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1.3Z" /></>,
  lesson: <><path d="M12 6.5C10.5 5.2 8.5 4.5 5 4.5v13c3.5 0 5.5.7 7 2 1.5-1.3 3.5-2 7-2v-13c-3.5 0-5.5.7-7 2Z" /><path d="M12 6.5v13" /></>,
  game: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3.5" /><path d="M12 4v2M12 18v2M4 12h2M18 12h2" /></>,
  exam: <><path d="M8 4h8a1 1 0 0 1 1 1v15l-5-3-5 3V5a1 1 0 0 1 1-1Z" /><path d="M9.5 9h5M9.5 12.5h3" /></>,
  worksheet: <><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v4h4" /><path d="M9.5 12h6M9.5 15.5h4" /></>,
  bulb: <><path d="M9 17h6" /><path d="M10 20h4" /><path d="M12 3a6 6 0 0 0-3.5 10.9c.4.3.5.7.5 1.1h6c0-.4.1-.8.5-1.1A6 6 0 0 0 12 3Z" /></>,
  slides: <><rect x="3" y="4.5" width="18" height="12" rx="2" /><path d="M8 20h8" /><path d="M12 16.5V20" /><path d="M7.5 8.5h9M7.5 12h5.5" /></>,
  video: <><rect x="3" y="6" width="12" height="12" rx="2" /><path d="m15 11 6-3v8l-6-3" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  send: <><path d="M20 12H5" /><path d="m11 6-6 6 6 6" /></>,
  spark: <><path d="M12 4l1.8 4.7L18.5 10l-4.7 1.8L12 16.5l-1.8-4.7L5.5 10l4.7-1.3Z" /></>,
  dot: <circle cx="12" cy="12" r="4" />,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  users: <><circle cx="9" cy="9" r="3" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0" /><path d="M16 6.5a3 3 0 0 1 0 6" /><path d="M17.5 19a5.5 5.5 0 0 0-2-4.2" /></>,
};
