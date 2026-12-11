export default function Loading() {
  return (
    <>
      <div className="head"><span className="dot">أ</span><span className="brand">المناهج</span></div>
      <div className="body">
        <div className="sk sk-line" style={{ width: 240, marginBottom: 20 }} />
        <div className="grid-2">
          {[0, 1, 2, 3].map((i) => <div key={i} className="sk sk-card" />)}
        </div>
      </div>
    </>
  );
}
