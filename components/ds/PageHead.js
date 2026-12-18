'use client';

/* رأس الصفحة الموحّد: سطر صغير فوق، عنوان، وصف، وأزرار على الشمال.
   نفس الـAPI القديم (title, sub) + زودنا eyebrow و actions. */
export default function PageHead({ title, sub, eyebrow, actions, children }) {
  return (
    <header className="page-head">
      <div className="page-head__titles">
        {eyebrow && <span className="page-head__eyebrow">{eyebrow}</span>}
        <h1 className="page-head__title">{title}</h1>
        {sub && <p className="page-head__sub">{sub}</p>}
      </div>
      {actions && <div className="page-head__actions">{actions}</div>}
      {children}
    </header>
  );
}
