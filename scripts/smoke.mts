import { fetchHistockOverview, fetchHistockEtfDiff } from "../src/lib/histock";
import { fetchMoneyDjHoldings } from "../src/lib/moneydj";
import { fetchQuotes } from "../src/lib/twse";

async function main() {
  const overview = await fetchHistockOverview();
  console.log(
    JSON.stringify(
      {
        scaleDate: overview.scaleDate,
        holdingsDate: overview.holdingsDate,
        etfCount: overview.etfs.length,
        topEtf: overview.etfs[0],
        buyTop: overview.buyTops[0],
        common: overview.commonHoldings[0],
      },
      null,
      2,
    ),
  );

  const diff = await fetchHistockEtfDiff("00981A");
  console.log(
    JSON.stringify(
      {
        name: diff.name,
        holdings: diff.holdings.length,
        topMoves: diff.holdings.filter((h) => h.sharesDelta !== 0).slice(0, 3),
      },
      null,
      2,
    ),
  );

  const md = await fetchMoneyDjHoldings("00981A");
  console.log(
    JSON.stringify(
      { date: md.date, top: md.holdings.slice(0, 3) },
      null,
      2,
    ),
  );

  const quotes = await fetchQuotes(["2330", "2303", "3037"]);
  console.log(JSON.stringify(quotes, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
