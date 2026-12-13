import './globals.css';

export const metadata = {
  title: 'أُفُق — مساعد المعلم بالذكاء الاصطناعي',
  description: 'تحضير دروس، ألعاب، امتحانات، وردود من منهجك — عربي ومجاني.',
};

export const viewport = {
  themeColor: '#E24E7F',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        {/* خطوط جوجل مجانية، بتحمّل وقت التشغيل مش وقت البناء */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&display=swap"
          rel="stylesheet"
        />
        {/* الوضع الليلي: بنطبّقه قبل أول رسم عشان مفيش وميض أبيض */}
        <script
          dangerouslySetInnerHTML={{
            __html: "(function(){try{var t=localStorage.getItem('afaq.theme');if(!t){t=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}document.documentElement.dataset.theme=t;}catch(e){}})();",
          }}
        />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
