'use client';
// مشاهد متحركة بسيطة بـSVG — مفيش أي خدمة صور مدفوعة
export default function StoryScene({ scene = 'sun', playing = true }) {
  const cls = 'ss' + (playing ? ' play' : '');
  const sky = (
    <>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFF3F7" />
          <stop offset="100%" stopColor="#FFE3EE" />
        </linearGradient>
      </defs>
      <rect width="320" height="180" fill="url(#sky)" />
    </>
  );

  const shapes = {
    sun: (
      <>
        <circle cx="230" cy="52" r="26" fill="#FFC24B" className="ss-sun" />
        <path d="M0 150 Q80 130 160 150 T320 148 L320 180 L0 180 Z" fill="#CBE8C0" />
        <path d="M40 150 L70 108 L100 150 Z" fill="#8FCB8A" className="ss-tree" />
      </>
    ),
    tree: (
      <>
        <rect x="150" y="96" width="12" height="56" fill="#A9784F" />
        <circle cx="156" cy="80" r="34" fill="#7FC77B" className="ss-tree" />
        <circle cx="128" cy="94" r="22" fill="#95D48F" />
        <circle cx="184" cy="94" r="22" fill="#95D48F" />
        <path d="M0 152 H320 V180 H0 Z" fill="#CBE8C0" />
      </>
    ),
    river: (
      <>
        <path d="M0 150 Q80 130 160 150 T320 148 L320 180 L0 180 Z" fill="#CBE8C0" />
        <path d="M0 156 Q60 146 120 158 T240 154 T320 160 L320 180 L0 180 Z" fill="#8CC7E8" className="ss-water" />
      </>
    ),
    house: (
      <>
        <rect x="112" y="86" width="96" height="66" fill="#F6D8C8" />
        <path d="M104 88 L160 52 L216 88 Z" fill="#E8889F" />
        <rect x="146" y="112" width="26" height="40" fill="#B37F63" />
        <rect x="120" y="98" width="18" height="18" fill="#BEE3F8" />
        <path d="M0 152 H320 V180 H0 Z" fill="#CBE8C0" />
      </>
    ),
    bird: (
      <>
        <circle cx="240" cy="46" r="18" fill="#FFD66B" />
        <path d="M90 70 q14 -14 28 0 q14 -14 28 0" stroke="#8A6BBF" strokeWidth="4" fill="none" className="ss-bird" />
        <path d="M0 152 H320 V180 H0 Z" fill="#CBE8C0" />
      </>
    ),
    moon: (
      <>
        <rect width="320" height="180" fill="#2B2340" />
        <path d="M230 42 a26 26 0 1 0 0 52 a20 20 0 1 1 0 -52" fill="#FFE9A8" className="ss-sun" />
        {[[60,40],[110,70],[170,36],[280,90],[40,96]].map(([x,y],i)=>(
          <circle key={i} cx={x} cy={y} r="2.5" fill="#FFF6D8" className="ss-star" style={{ animationDelay: `${i*0.4}s` }} />
        ))}
        <path d="M0 150 H320 V180 H0 Z" fill="#3A3050" />
      </>
    ),
    school: (
      <>
        <rect x="96" y="70" width="128" height="82" fill="#FFF0D9" />
        <rect x="120" y="96" width="20" height="20" fill="#BEE3F8" />
        <rect x="152" y="96" width="20" height="20" fill="#BEE3F8" />
        <rect x="184" y="96" width="20" height="20" fill="#BEE3F8" />
        <rect x="146" y="126" width="28" height="26" fill="#B37F63" />
        <rect x="146" y="40" width="4" height="30" fill="#8A6BBF" />
        <path d="M150 42 L180 50 L150 58 Z" fill="#E8889F" className="ss-flag" />
        <path d="M0 152 H320 V180 H0 Z" fill="#CBE8C0" />
      </>
    ),
    market: (
      <>
        {[40, 110, 180, 250].map((x, i) => (
          <g key={x}>
            <rect x={x} y="96" width="56" height="56" fill="#FFF0D9" />
            <path d={`M${x - 4} 96 L${x + 28} 76 L${x + 60} 96 Z`} fill={i % 2 ? '#E8889F' : '#8A6BBF'} />
            <rect x={x + 8} y="112" width="14" height="14" fill="#FFC24B" />
            <rect x={x + 30} y="112" width="14" height="14" fill="#7FC77B" />
          </g>
        ))}
        <path d="M0 152 H320 V180 H0 Z" fill="#CBE8C0" />
      </>
    ),
    mountain: (
      <>
        <path d="M0 152 L80 60 L150 152 Z" fill="#B9C7D6" />
        <path d="M120 152 L200 44 L290 152 Z" fill="#94A6BA" />
        <path d="M200 44 L182 76 L218 76 Z" fill="#FFFFFF" />
        <path d="M0 152 H320 V180 H0 Z" fill="#CBE8C0" />
      </>
    ),
    sea: (
      <>
        <rect width="320" height="110" fill="#DFF1FB" />
        <circle cx="60" cy="40" r="18" fill="#FFD66B" className="ss-sun" />
        <path d="M0 110 Q40 96 80 110 T160 110 T240 110 T320 110 L320 180 L0 180 Z" fill="#8CC7E8" className="ss-water" />
        <path d="M120 96 l30 0 l-6 14 l-18 0 Z" fill="#FFFFFF" className="ss-boat" />
      </>
    ),
    rain: (
      <>
        <ellipse cx="120" cy="52" rx="46" ry="24" fill="#C9D6E3" />
        <ellipse cx="170" cy="46" rx="34" ry="20" fill="#B7C6D6" />
        {[[110,80],[140,88],[170,80],[200,88],[125,110],[160,112]].map(([x, y], i) => (
          <line key={i} x1={x} y1={y} x2={x - 4} y2={y + 14} stroke="#8CC7E8" strokeWidth="3" strokeLinecap="round" className="ss-drop" style={{ animationDelay: `${i * 0.2}s` }} />
        ))}
        <path d="M0 152 H320 V180 H0 Z" fill="#CBE8C0" />
      </>
    ),
    star: (
      <>
        <rect width="320" height="180" fill="#221B33" />
        {[[50,40],[100,64],[150,36],[210,60],[268,42],[80,110],[230,110]].map(([x, y], i) => (
          <path key={i} d={`M${x} ${y - 8} l2.4 5.2 5.6 .6 -4.2 3.8 1.2 5.6 -5 -2.8 -5 2.8 1.2 -5.6 -4.2 -3.8 5.6 -.6 Z`} fill="#FFE9A8" className="ss-star" style={{ animationDelay: `${i * 0.35}s` }} />
        ))}
        <path d="M0 150 H320 V180 H0 Z" fill="#2F2745" />
      </>
    ),
  };

  return (
    <svg className={cls} viewBox="0 0 320 180" role="img" aria-label="مشهد الحكاية">
      {scene === 'moon' || scene === 'star' ? null : sky}
      {shapes[scene] || shapes.sun}
    </svg>
  );
}
