import { fetchHistockEtfDiff, fetchHistockOverview } from "./histock";
import { isTaiwanEquityActiveEtf } from "./format";
import { fetchMoneyDjHoldings } from "./moneydj";
import { fetchQuote, fetchQuotes } from "./twse";
import { fetchTwseEtfAum } from "./twseEtf";
import type {
  EtfDetailPayload,
  HoldingChange,
  OverviewPayload,
  StockRadarPayload,
} from "./types";

const FOCUS_ETF_LIMIT = 12;

export async function getOverview(): Promise<OverviewPayload> {
  const overview = await fetchHistockOverview();
  // HiStock often shows 0 for newly listed ETFs; always backfill those from TWSE.
  const missingAumCodes = overview.etfs
    .filter((e) => !(e.aumYi > 0) && isTaiwanEquityActiveEtf(e.code))
    .map((e) => e.code);

  const [quotes, aumMap] = await Promise.all([
    fetchQuotes(overview.etfs.map((e) => e.code)),
    missingAumCodes.length
      ? fetchTwseEtfAum(missingAumCodes).catch(
          () => ({} as Record<string, number>),
        )
      : Promise.resolve({} as Record<string, number>),
  ]);

  const usedTwseAum = missingAumCodes.some((c) => aumMap[c] != null);

  const etfs = overview.etfs
    .map((etf) => {
      const histockClose =
        etf.closePrice != null && etf.closePrice > 0 ? etf.closePrice : null;
      return {
        ...etf,
        aumYi: etf.aumYi > 0 ? etf.aumYi : (aumMap[etf.code] ?? 0),
        closePrice: histockClose ?? quotes[etf.code]?.close ?? null,
        name: quotes[etf.code]?.name?.startsWith("主動")
          ? quotes[etf.code].name
          : etf.name,
      };
    })
    .sort((a, b) => b.aumYi - a.aumYi || a.code.localeCompare(b.code))
    .map((etf, i) => ({ ...etf, rank: i + 1 }));

  return {
    ...overview,
    etfs,
    sources: usedTwseAum
      ? [...overview.sources, "證交所 ETF e添富（資產規模）"]
      : overview.sources,
  };
}

export async function getEtfDetail(code: string): Promise<EtfDetailPayload> {
  const upper = code.toUpperCase();
  const [overview, histock, moneyDj, etfQuote, aumMap] = await Promise.all([
    fetchHistockOverview().catch(() => null),
    fetchHistockEtfDiff(upper),
    fetchMoneyDjHoldings(upper).catch(() => ({ date: null, holdings: [] })),
    fetchQuote(upper),
    fetchTwseEtfAum([upper]).catch(() => ({} as Record<string, number>)),
  ]);

  const etfMeta = overview?.etfs.find((e) => e.code === upper);
  const changed = histock.holdings.filter((h) => h.sharesDelta !== 0);
  const buys = changed
    .filter((h) => h.sharesDelta > 0)
    .sort((a, b) => b.sharesDelta - a.sharesDelta);
  const sells = changed
    .filter((h) => h.sharesDelta < 0)
    .sort((a, b) => a.sharesDelta - b.sharesDelta);

  const quoteCodes = [
    ...new Set([
      ...histock.holdings.map((h) => h.stockCode),
      ...moneyDj.holdings.map((h) => h.stockCode),
    ]),
  ].filter((c) => /^[0-9]{4}$/.test(c));

  const quotes = await fetchQuotes(quoteCodes);

  const histockAum = etfMeta?.aumYi != null && etfMeta.aumYi > 0
    ? etfMeta.aumYi
    : null;
  const histockClose =
    etfMeta?.closePrice != null && etfMeta.closePrice > 0
      ? etfMeta.closePrice
      : null;

  const closePrice = histockClose ?? etfQuote?.close ?? null;

  return {
    code: upper,
    name: histock.name || etfMeta?.name || etfQuote?.name || upper,
    holdingsDate: histock.holdingsDate,
    compareNote: histock.compareNote,
    scaleDate: overview?.scaleDate ?? null,
    quoteAsOf: etfQuote?.asOf ?? null,
    holdings: histock.holdings,
    buys,
    sells,
    moneyDjDate: moneyDj.date,
    moneyDjHoldings: moneyDj.holdings,
    aumYi: histockAum ?? aumMap[upper] ?? null,
    closePrice,
    quotes,
    sources: [
      "HiStock（最近兩筆持倉比對）",
      "MoneyDJ（最新持股明細）",
      "證交所／櫃買盤後報價",
      ...(aumMap[upper] != null ? ["證交所 ETF e添富（資產規模）"] : []),
    ],
    fetchedAt: new Date().toISOString(),
  };
}

export async function getStockRadar(stockCode: string): Promise<StockRadarPayload> {
  const code = stockCode.toUpperCase();
  const overview = await fetchHistockOverview();
  const preferred = [
    "00981A",
    "00403A",
    "00991A",
    "00982A",
    "00992A",
    "00407A",
    "00400A",
    "00405A",
    "00980A",
    "00985A",
    "00993A",
    "00994A",
  ];
  const byCode = new Map(overview.etfs.map((e) => [e.code, e]));
  const focus = [
    ...preferred.map((code) => byCode.get(code)).filter(Boolean),
    ...overview.etfs.filter(
      (e) => isTaiwanEquityActiveEtf(e.code) && !preferred.includes(e.code),
    ),
  ]
    .filter((e): e is NonNullable<typeof e> => Boolean(e))
    .slice(0, FOCUS_ETF_LIMIT);

  const diffs = await Promise.all(
    focus.map(async (etf) => {
      try {
        const diff = await fetchHistockEtfDiff(etf.code);
        const hit = diff.holdings.find((h) => h.stockCode === code);
        return {
          etfCode: etf.code,
          etfName: etf.name,
          holdingsDate: diff.holdingsDate,
          compareNote: diff.compareNote,
          holding: hit ?? null,
        };
      } catch {
        return null;
      }
    }),
  );

  const moves = diffs
    .filter((d): d is NonNullable<typeof d> => Boolean(d?.holding))
    .map((d) => ({
      etfCode: d.etfCode,
      etfName: d.etfName,
      shares: d.holding!.shares,
      prevShares: d.holding!.prevShares,
      sharesDelta: d.holding!.sharesDelta,
      lotsDelta: d.holding!.lotsDelta,
      weightPct: d.holding!.weightPct,
      action: d.holding!.action,
    }))
    .sort((a, b) => Math.abs(b.sharesDelta) - Math.abs(a.sharesDelta));

  const quote = await fetchQuote(code);
  const stockName =
    diffs.find((d) => d?.holding)?.holding?.stockName ?? quote?.name ?? code;

  const holdingsDate =
    diffs.find((d) => d?.holdingsDate)?.holdingsDate ??
    overview.holdingsDate ??
    null;
  const compareNote =
    diffs.find((d) => d?.compareNote)?.compareNote ?? null;

  return {
    stockCode: code,
    stockName,
    quote,
    quoteAsOf: quote?.asOf ?? null,
    holdingsDate,
    compareNote,
    moves,
    netLots: moves.reduce((sum, m) => sum + m.lotsDelta, 0),
    buyEtfCount: moves.filter((m) => m.sharesDelta > 0).length,
    sellEtfCount: moves.filter((m) => m.sharesDelta < 0).length,
    fetchedAt: new Date().toISOString(),
  };
}

export async function getAggregatedSells(): Promise<
  Array<{
    stockCode: string;
    stockName: string;
    etfCount: number;
    sharesDelta: number;
    topEtf: string;
  }>
> {
  const overview = await fetchHistockOverview();
  const preferred = [
    "00981A",
    "00403A",
    "00991A",
    "00982A",
    "00992A",
    "00407A",
    "00400A",
    "00405A",
    "00980A",
    "00985A",
    "00993A",
    "00994A",
  ];
  const byCode = new Map(overview.etfs.map((e) => [e.code, e]));
  const focus = preferred
    .map((code) => byCode.get(code))
    .filter((e): e is NonNullable<typeof e> => Boolean(e))
    .slice(0, 8);

  const diffs = await Promise.all(
    focus.map(async (etf) => {
      try {
        return { etf, holdings: (await fetchHistockEtfDiff(etf.code)).holdings };
      } catch {
        return { etf, holdings: [] as HoldingChange[] };
      }
    }),
  );

  const map = new Map<
    string,
    {
      stockCode: string;
      stockName: string;
      etfCount: number;
      sharesDelta: number;
      topEtf: string;
      topDelta: number;
    }
  >();

  for (const { etf, holdings } of diffs) {
    for (const h of holdings) {
      if (h.sharesDelta >= 0) continue;
      const cur = map.get(h.stockCode);
      if (!cur) {
        map.set(h.stockCode, {
          stockCode: h.stockCode,
          stockName: h.stockName,
          etfCount: 1,
          sharesDelta: h.sharesDelta,
          topEtf: `${etf.code} ${etf.name}`,
          topDelta: h.sharesDelta,
        });
      } else {
        cur.etfCount += 1;
        cur.sharesDelta += h.sharesDelta;
        if (h.sharesDelta < cur.topDelta) {
          cur.topDelta = h.sharesDelta;
          cur.topEtf = `${etf.code} ${etf.name}`;
        }
      }
    }
  }

  return [...map.values()]
    .sort((a, b) => a.sharesDelta - b.sharesDelta)
    .slice(0, 10)
    .map(({ topDelta: _t, ...rest }) => rest);
}
