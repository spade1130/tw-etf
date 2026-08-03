import {
  CommonHoldings,
  EtfList,
  Hero,
  MoveTable,
} from "@/components/Panels";
import { getAggregatedSells, getOverview } from "@/lib/data";
import { isTaiwanEquityActiveEtf } from "@/lib/format";

export const revalidate = 1800;

export default async function HomePage() {
  const [overview, sells] = await Promise.all([
    getOverview(),
    getAggregatedSells().catch(() => []),
  ]);

  const equityEtfs = overview.etfs.filter((e) =>
    isTaiwanEquityActiveEtf(e.code),
  );
  const sellRows = sells.map((s, i) => ({
    rank: i + 1,
    stockCode: s.stockCode,
    stockName: s.stockName,
    etfCount: s.etfCount,
    sharesDelta: s.sharesDelta,
    topEtf: s.topEtf,
  }));

  return (
    <>
      <Hero
        holdingsDate={overview.holdingsDate}
        marketStats={overview.marketStats}
      />

      <div className="shell page-stack" id="pulse">
        <div className="split-2">
          <MoveTable
            title="當日加碼 Top"
            subtitle="跨檔主動式 ETF 合計增持股數最多的標的"
            rows={overview.buyTops}
            tone="buy"
          />
          <MoveTable
            title="當日減碼 Top"
            subtitle="依規模前列台股主動 ETF 持倉比對彙總"
            rows={sellRows}
            tone="sell"
          />
        </div>

        <EtfList etfs={equityEtfs.length ? equityEtfs : overview.etfs} />
        <CommonHoldings rows={overview.commonHoldings} />

        <p className="source-line">
          更新於 {new Date(overview.fetchedAt).toLocaleString("zh-TW")} ·{" "}
          {overview.sources.join("、")}
          {overview.scaleDate ? ` · 規模日 ${overview.scaleDate}` : ""}
        </p>
      </div>
    </>
  );
}
