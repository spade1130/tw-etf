import { getOverview } from "../src/lib/data";
import { fetchHistockOverview } from "../src/lib/histock";

const raw = await fetchHistockOverview();
console.log(
  JSON.stringify(
    {
      buyTops: raw.buyTops.slice(0, 3),
      common: raw.commonHoldings.slice(0, 3),
      etfSample: raw.etfs.slice(0, 3),
    },
    null,
    2,
  ),
);

console.log("enriching overview (may take a bit)...");
const overview = await getOverview();
console.log(
  JSON.stringify(
    {
      topEtfs: overview.etfs.slice(0, 5).map((e) => ({
        code: e.code,
        name: e.name,
        aumYi: e.aumYi,
        close: e.closePrice,
      })),
      buyTop: overview.buyTops[0],
      sources: overview.sources,
    },
    null,
    2,
  ),
);
