// عنوان صفحة موحّد: عنوان + وصف + أزرار على الشمال
export default function PageHead({ title, sub, children }) {
  return (
    <div className="page-head">
      <div className="titles">
        <h1 className="page-title">{title}</h1>
        {sub && <p className="page-sub">{sub}</p>}
      </div>
      {children ? <div className="page-actions">{children}</div> : null}
    </div>
  );
}
