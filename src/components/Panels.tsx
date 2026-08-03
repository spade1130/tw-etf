import Link from "next/link";
import {
  actionLabel,
  formatLots,
  formatPct,
  formatPrice,
  formatShares,
  formatYi,
  sharesToLots,
} from "@/lib/format";
import type {
  CommonHolding,
  EtfSummary,
  HoldingChange,
  MarketTopMove,
  StockQuote,
} from "@/lib/types";

function Delta({ value, lots }: { value: number; lots?: boolean }) {
  const positive = value > 0;
  const negative = value < 0;
  const text = lots
    ? formatLots(sharesToLots(value), true)
    : formatShares(value, true);
  return (
    <span
      className={
        positive ? "delta up" : negative ? "delta down" : "delta flat"
      }
    >
      {text}
    </span>
  );
}

export function Hero({
  holdingsDate,
  marketStats,
}: {
  holdingsDate: string | null;
  marketStats: string | null;
}) {
  return (
    <section className="hero">
      <div className="hero-glow" aria-hidden />
      <div className="shell hero-grid">
        <div className="hero-copy">
          <p className="eyebrow">台灣主動式 ETF · 每日持倉透視</p>
          <h1 className="brand-hero">主動透視</h1>
          <p className="lede">
            用各檔主動式 ETF 公開持股的增減張數，直接看出經理人昨天買了誰、賣了誰。
          </p>
          <div className="hero-meta">
            <span>持倉日 {holdingsDate ?? "—"}</span>
            {marketStats ? <span>{marketStats}</span> : null}
          </div>
        </div>
        <div className="hero-panel" aria-hidden>
          <div className="radar-ring r1" />
          <div className="radar-ring r2" />
          <div className="radar-ring r3" />
          <div className="radar-core">BUY / SELL</div>
        </div>
      </div>
    </section>
  );
}

export function MoveTable({
  title,
  subtitle,
  rows,
  tone,
}: {
  title: string;
  subtitle: string;
  rows: MarketTopMove[];
  tone: "buy" | "sell";
}) {
  return (
    <section className={`panel ${tone}`}>
      <div className="panel-head">
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>個股</th>
              <th>ETF 數</th>
              <th>增減張數</th>
              <th>最大異動者</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="empty">
                  暫無資料
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={`${tone}-${row.stockCode}`}>
                  <td>{row.rank || "—"}</td>
                  <td>
                    <Link href={`/stock/${row.stockCode}`} className="code-link">
                      <span className="code">{row.stockCode}</span>
                      <span className="name">{row.stockName}</span>
                    </Link>
                  </td>
                  <td>{row.etfCount}</td>
                  <td>
                    <Delta value={row.sharesDelta} lots />
                  </td>
                  <td className="muted">{row.topEtf}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function EtfList({ etfs }: { etfs: EtfSummary[] }) {
  return (
    <section className="panel" id="etfs">
      <div className="panel-head">
        <h2>主動式 ETF 規模</h2>
        <p>點進單檔可看最近兩筆持倉比對後的加減碼明細。</p>
      </div>
      <div className="etf-grid">
        {etfs.map((etf) => (
          <Link key={etf.code} href={`/etf/${etf.code}`} className="etf-card">
            <div className="etf-card-top">
              <span className="code">{etf.code}</span>
              <span className="aum">{formatYi(etf.aumYi)}</span>
            </div>
            <div className="etf-name">{etf.name}</div>
            <div className="etf-card-bottom">
              <span>{etf.issuer}</span>
              <span>{formatPrice(etf.closePrice)}</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function CommonHoldings({ rows }: { rows: CommonHolding[] }) {
  return (
    <section className="panel" id="common">
      <div className="panel-head">
        <h2>共同持股 Top</h2>
        <p>最多主動式 ETF 同時持有的標的，觀察資金共識密度。</p>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>個股</th>
              <th>ETF 家數</th>
              <th>合計股數</th>
              <th>約當張數</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.stockCode}>
                <td>{row.rank}</td>
                <td>
                  <Link href={`/stock/${row.stockCode}`} className="code-link">
                    <span className="code">{row.stockCode}</span>
                    <span className="name">{row.stockName}</span>
                  </Link>
                </td>
                <td>{row.etfCount}</td>
                <td>{formatShares(row.totalShares)}</td>
                <td>{formatLots(sharesToLots(row.totalShares))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function HoldingsTabs({
  buys,
  sells,
  holdings,
  quotes,
  holdingsDate,
  quoteAsOf,
}: {
  buys: HoldingChange[];
  sells: HoldingChange[];
  holdings: HoldingChange[];
  quotes: Record<string, StockQuote>;
  holdingsDate?: string | null;
  quoteAsOf?: string | null;
}) {
  const holdingsHint = holdingsDate ? `持倉日 ${holdingsDate}` : null;
  const quoteHint = quoteAsOf ? `個股報價日 ${quoteAsOf}` : null;
  const dateSuffix = [holdingsHint, quoteHint].filter(Boolean).join(" · ");

  return (
    <div className="holdings-stack">
      <section className="panel buy">
        <div className="panel-head">
          <h2>經理人加碼／新建倉</h2>
          <p>
            股數增加的標的，依增減張數排序。
            {dateSuffix ? ` ${dateSuffix}` : ""}
          </p>
        </div>
        <HoldingsTable rows={buys} quotes={quotes} />
      </section>
      <section className="panel sell">
        <div className="panel-head">
          <h2>經理人減碼／出清</h2>
          <p>
            股數減少的標的，依減碼張數排序。
            {dateSuffix ? ` ${dateSuffix}` : ""}
          </p>
        </div>
        <HoldingsTable rows={sells} quotes={quotes} />
      </section>
      <section className="panel">
        <div className="panel-head">
          <h2>完整持倉比對</h2>
          <p>
            含持平部位，方便核對最新與前次股數。
            {dateSuffix ? ` ${dateSuffix}` : ""}
          </p>
        </div>
        <HoldingsTable rows={holdings} quotes={quotes} showAll />
      </section>
    </div>
  );
}

function HoldingsTable({
  rows,
  quotes,
  showAll = false,
}: {
  rows: HoldingChange[];
  quotes: Record<string, StockQuote>;
  showAll?: boolean;
}) {
  const list = showAll ? rows : rows;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>個股</th>
            <th>動作</th>
            <th>最新股數</th>
            <th>前次股數</th>
            <th>增減張數</th>
            <th>權重</th>
            <th>收盤</th>
            <th>成交量</th>
          </tr>
        </thead>
        <tbody>
          {list.length === 0 ? (
            <tr>
              <td colSpan={8} className="empty">
                此區間無異動
              </td>
            </tr>
          ) : (
            list.map((row) => {
              const q = quotes[row.stockCode];
              return (
                <tr key={`${row.stockCode}-${row.action}-${row.shares}`}>
                  <td>
                    <Link
                      href={`/stock/${row.stockCode}`}
                      className="code-link"
                    >
                      <span className="code">{row.stockCode}</span>
                      <span className="name">{row.stockName}</span>
                    </Link>
                  </td>
                  <td>
                    <span className={`tag ${row.action}`}>
                      {actionLabel(row.action)}
                    </span>
                  </td>
                  <td>{formatShares(row.shares)}</td>
                  <td>{formatShares(row.prevShares)}</td>
                  <td>
                    <Delta value={row.sharesDelta} lots />
                  </td>
                  <td>
                    {row.weightPct != null ? `${row.weightPct.toFixed(2)}%` : "—"}
                  </td>
                  <td>
                    <div className="quote-cell">
                      <span>{formatPrice(q?.close)}</span>
                      <span
                        className={
                          (q?.change ?? 0) > 0
                            ? "delta up"
                            : (q?.change ?? 0) < 0
                              ? "delta down"
                              : "delta flat"
                        }
                      >
                        {q?.change != null
                          ? `${q.change > 0 ? "+" : ""}${q.change.toFixed(2)}`
                          : ""}
                      </span>
                    </div>
                  </td>
                  <td>
                    {q?.volumeLots != null
                      ? formatLots(q.volumeLots)
                      : "—"}
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

export function StatStrip({
  items,
}: {
  items: Array<{
    label: string;
    value: string;
    hint?: string | null;
    tone?: "up" | "down" | "neutral";
  }>;
}) {
  return (
    <div className="stat-strip">
      {items.map((item) => (
        <div key={item.label} className={`stat ${item.tone ?? "neutral"}`}>
          <span className="stat-label">{item.label}</span>
          <span className="stat-value">{item.value}</span>
          {item.hint ? <span className="stat-hint">{item.hint}</span> : null}
        </div>
      ))}
    </div>
  );
}

export function MoneyDjPanel({
  date,
  holdings,
}: {
  date: string | null;
  holdings: Array<{
    stockCode: string;
    stockName: string;
    weightPct: number | null;
    shares: number | null;
  }>;
}) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>MoneyDJ 最新持股</h2>
        <p>投信每日公告轉載 · 資料日期 {date ?? "—"}</p>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>個股</th>
              <th>權重</th>
              <th>持有股數</th>
            </tr>
          </thead>
          <tbody>
            {holdings.slice(0, 20).map((h, i) => (
              <tr key={h.stockCode}>
                <td>{i + 1}</td>
                <td>
                  <Link href={`/stock/${h.stockCode}`} className="code-link">
                    <span className="code">{h.stockCode}</span>
                    <span className="name">{h.stockName}</span>
                  </Link>
                </td>
                <td>
                  {h.weightPct != null ? `${h.weightPct.toFixed(2)}%` : "—"}
                </td>
                <td>{h.shares != null ? formatShares(h.shares) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export { formatPct, formatYi, formatPrice, formatLots, formatShares };
