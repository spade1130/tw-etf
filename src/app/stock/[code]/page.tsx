import Link from "next/link";
import { notFound } from "next/navigation";
import { StatStrip, formatLots, formatPrice } from "@/components/Panels";
import { getStockRadar } from "@/lib/data";
import { actionLabel, formatShares } from "@/lib/format";

export const revalidate = 1800;

type Props = { params: Promise<{ code: string }> };

export default async function StockPage({ params }: Props) {
  const { code } = await params;
  if (!/^[0-9]{4}$/.test(code)) notFound();

  let data;
  try {
    data = await getStockRadar(code);
  } catch {
    notFound();
  }

  const q = data.quote;
  const quoteHint = data.quoteAsOf ? `資料日 ${data.quoteAsOf}` : null;
  const holdingsHint = data.holdingsDate ? `持倉日 ${data.holdingsDate}` : null;
  const holdingsSubtitle = [
    `加碼 ${data.buyEtfCount} 檔 · 減碼 ${data.sellEtfCount} 檔（掃描規模前段台股主動 ETF）`,
    holdingsHint,
    data.compareNote,
  ]
    .filter(Boolean)
    .join(" · ");

  const dateNote = [
    holdingsHint ? `${holdingsHint}（淨增減／進出明細）` : null,
    data.quoteAsOf ? `報價日 ${data.quoteAsOf}（收盤／漲跌／成交量）` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="shell page-stack page-top">
      <div className="breadcrumb">
        <Link href="/">主動透視</Link>
        <span>/</span>
        <span>
          {data.stockCode} {data.stockName}
        </span>
      </div>

      <section className="detail-hero">
        <div>
          <p className="eyebrow">個股雷達 · 跨 ETF 異動</p>
          <h1>
            <span className="code-lg">{data.stockCode}</span>
            {data.stockName}
          </h1>
          <p className="lede tight">
            彙整規模前列台股主動式 ETF 對此標的的最近兩筆持倉差，掌握誰在買、誰在賣。
          </p>
          <p className="lede tight">
            {dateNote ? ` ${dateNote}。` : ""}
          </p>
        </div>
        <StatStrip
          items={[
            {
              label: "收盤",
              value: formatPrice(q?.close),
              hint: quoteHint,
            },
            {
              label: "漲跌",
              value:
                q?.change != null
                  ? `${q.change > 0 ? "+" : ""}${q.change.toFixed(2)}`
                  : "—",
              tone:
                (q?.change ?? 0) > 0
                  ? "up"
                  : (q?.change ?? 0) < 0
                    ? "down"
                    : "neutral",
              hint: quoteHint,
            },
            {
              label: "成交量",
              value: q?.volumeLots != null ? formatLots(q.volumeLots) : "—",
              hint: quoteHint,
            },
            {
              label: "淨增減",
              value: formatLots(data.netLots, true),
              tone:
                data.netLots > 0 ? "up" : data.netLots < 0 ? "down" : "neutral",
              hint: holdingsHint,
            },
          ]}
        />
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>主動式 ETF 進出明細</h2>
          <p>{holdingsSubtitle}</p>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ETF</th>
                <th>動作</th>
                <th>最新股數</th>
                <th>前次股數</th>
                <th>增減張數</th>
                <th>權重</th>
              </tr>
            </thead>
            <tbody>
              {data.moves.length === 0 ? (
                <tr>
                  <td colSpan={6} className="empty">
                    掃描範圍內尚無持倉或異動
                  </td>
                </tr>
              ) : (
                data.moves.map((m) => (
                  <tr key={m.etfCode}>
                    <td>
                      <Link href={`/etf/${m.etfCode}`} className="code-link">
                        <span className="code">{m.etfCode}</span>
                        <span className="name">{m.etfName}</span>
                      </Link>
                    </td>
                    <td>
                      <span className={`tag ${m.action}`}>
                        {actionLabel(m.action)}
                      </span>
                    </td>
                    <td>{formatShares(m.shares)}</td>
                    <td>{formatShares(m.prevShares)}</td>
                    <td>
                      <span
                        className={
                          m.sharesDelta > 0
                            ? "delta up"
                            : m.sharesDelta < 0
                              ? "delta down"
                              : "delta flat"
                        }
                      >
                        {formatLots(m.lotsDelta, true)}
                      </span>
                    </td>
                    <td>
                      {m.weightPct != null
                        ? `${m.weightPct.toFixed(2)}%`
                        : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <p className="source-line">
        更新於 {new Date(data.fetchedAt).toLocaleString("zh-TW")}
        {data.quoteAsOf ? ` · 報價日 ${data.quoteAsOf}` : ""}
        {data.holdingsDate ? ` · 持倉日 ${data.holdingsDate}` : ""}
        {" · "}
        HiStock 持倉比對 · 證交所／櫃買盤後報價
      </p>
    </div>
  );
}
