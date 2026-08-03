export default function Loading() {
  return (
    <div className="shell page-stack page-top">
      <div className="panel">
        <div className="panel-head">
          <h2>載入市場資料中…</h2>
          <p>正在彙整 HiStock 持倉比對、MoneyDJ 持股與證交所盤後報價。</p>
        </div>
        <div style={{ padding: "2rem 1.25rem", color: "var(--muted)" }}>
          首次載入可能需要數秒，之後會快取約 30 分鐘。
        </div>
      </div>
    </div>
  );
}
