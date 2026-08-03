import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="shell header-inner">
        <Link href="/" className="brand">
          <span className="brand-mark" aria-hidden />
          <span className="brand-text">
            <span className="brand-name">主動透視</span>
            <span className="brand-sub">Active ETF Lens</span>
          </span>
        </Link>
        <nav className="nav-links" aria-label="主要導覽">
          <Link href="/#pulse">市場脈動</Link>
          <Link href="/#etfs">ETF 清單</Link>
          <Link href="/#common">共同持股</Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="shell footer-inner">
        <p>
          資料來源：HiStock 主動式 ETF 觀測站（持倉比對／規模）、MoneyDJ（最新持股）、
          證交所／櫃買盤後報價。增減張數由最近兩筆公開持倉快照推估，非實際成交明細。
        </p>
        <p className="footer-note">僅供研究參考，不構成投資建議。</p>
      </div>
    </footer>
  );
}
