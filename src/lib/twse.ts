import { FETCH_HEADERS, formatTradeDate, parseNumber } from "./format";
import type { StockQuote } from "./types";

const TWSE_DAY_ALL =
  "https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL";
const TPEx_DAY_ALL =
  "https://www.tpex.org.tw/openapi/v1/tpex_mainboard_daily_close_quotes";
const MIS_STOCK_INFO =
  "https://mis.twse.com.tw/stock/api/getStockInfo.jsp";

const REVALIDATE = 1800;

type TwseRow = {
  Date?: string;
  Code?: string;
  Name?: string;
  ClosingPrice?: string;
  Change?: string;
  TradeVolume?: string;
  TradeValue?: string;
};

type TpexRow = {
  Date?: string;
  SecuritiesCompanyCode?: string;
  CompanyName?: string;
  Close?: string;
  Change?: string;
  TradingShares?: string;
  TransactionAmount?: string;
};

type MisRow = {
  c?: string;
  n?: string;
  z?: string;
  y?: string;
  o?: string;
  h?: string;
  l?: string;
  v?: string;
  a?: string;
  b?: string;
  d?: string;
};

let cache:
  | {
      at: number;
      map: Map<string, StockQuote>;
    }
  | null = null;

function toQuoteFromTwse(row: TwseRow): StockQuote | null {
  const code = row.Code?.trim();
  if (!code) return null;
  const volumeShares = parseNumber(row.TradeVolume ?? null);
  return {
    code,
    name: row.Name?.trim() ?? code,
    close: parseNumber(row.ClosingPrice ?? null),
    change: parseNumber(row.Change ?? null),
    volumeShares,
    volumeLots: volumeShares != null ? volumeShares / 1000 : null,
    turnover: parseNumber(row.TradeValue ?? null),
    asOf: formatTradeDate(row.Date),
  };
}

function toQuoteFromTpex(row: TpexRow): StockQuote | null {
  const code = row.SecuritiesCompanyCode?.trim();
  if (!code) return null;
  const volumeShares = parseNumber(row.TradingShares ?? null);
  return {
    code,
    name: row.CompanyName?.trim() ?? code,
    close: parseNumber(row.Close ?? null),
    change: parseNumber(row.Change ?? null),
    volumeShares,
    volumeLots: volumeShares != null ? volumeShares / 1000 : null,
    turnover: parseNumber(row.TransactionAmount ?? null),
    asOf: formatTradeDate(row.Date),
  };
}

function misPrice(row: MisRow): number | null {
  const last = parseNumber(row.z ?? null);
  if (last != null && last > 0) return last;
  const ask = parseNumber(row.a?.split("_")[0] ?? null);
  const bid = parseNumber(row.b?.split("_")[0] ?? null);
  if (ask != null && bid != null && ask > 0 && bid > 0) {
    return Math.round(((ask + bid) / 2) * 100) / 100;
  }
  if (ask != null && ask > 0) return ask;
  if (bid != null && bid > 0) return bid;
  const open = parseNumber(row.o ?? null);
  if (open != null && open > 0) return open;
  const ref = parseNumber(row.y ?? null);
  if (ref != null && ref > 0) return ref;
  return null;
}

function toQuoteFromMis(row: MisRow): StockQuote | null {
  const code = row.c?.trim();
  if (!code) return null;
  const close = misPrice(row);
  if (close == null) return null;
  const ref = parseNumber(row.y ?? null);
  const volumeShares = parseNumber(row.v ?? null);
  return {
    code,
    name: row.n?.trim() ?? code,
    close,
    change: ref != null ? Math.round((close - ref) * 100) / 100 : null,
    volumeShares,
    volumeLots: volumeShares != null ? volumeShares / 1000 : null,
    turnover: null,
    asOf: formatTradeDate(row.d),
  };
}

async function fetchMisQuotes(
  codes: string[],
): Promise<Map<string, StockQuote>> {
  const map = new Map<string, StockQuote>();
  if (!codes.length) return map;

  // MIS accepts both tse_ / otc_ channels; try listed first then OTC.
  const channels = codes.flatMap((code) => [
    `tse_${code}.tw`,
    `otc_${code}.tw`,
  ]);

  for (let i = 0; i < channels.length; i += 20) {
    const chunk = channels.slice(i, i + 20);
    try {
      const url = `${MIS_STOCK_INFO}?ex_ch=${chunk.join("|")}&json=1&delay=0`;
      const res = await fetch(url, {
        headers: { ...FETCH_HEADERS, Accept: "application/json" },
        cache: "no-store",
      });
      if (!res.ok) continue;
      const data = (await res.json()) as { msgArray?: MisRow[] };
      for (const row of data.msgArray ?? []) {
        const q = toQuoteFromMis(row);
        if (q && !map.has(q.code)) map.set(q.code, q);
      }
    } catch {
      // optional fallback
    }
  }
  return map;
}

async function loadAllQuotes(): Promise<Map<string, StockQuote>> {
  const now = Date.now();
  if (cache && now - cache.at < REVALIDATE * 1000) {
    return cache.map;
  }

  const map = new Map<string, StockQuote>();

  try {
    const res = await fetch(TWSE_DAY_ALL, {
      headers: { ...FETCH_HEADERS, Accept: "application/json" },
      next: { revalidate: REVALIDATE },
    });
    if (res.ok) {
      const rows = (await res.json()) as TwseRow[];
      for (const row of rows) {
        const q = toQuoteFromTwse(row);
        if (q) map.set(q.code, q);
      }
    }
  } catch {
    // keep going with TPEx
  }

  try {
    const res = await fetch(TPEx_DAY_ALL, {
      headers: { ...FETCH_HEADERS, Accept: "application/json" },
      cache: "no-store",
    });
    if (res.ok) {
      const rows = (await res.json()) as TpexRow[];
      for (const row of rows) {
        const q = toQuoteFromTpex(row);
        if (q && !map.has(q.code)) map.set(q.code, q);
      }
    }
  } catch {
    // optional
  }

  cache = { at: now, map };
  return map;
}

export async function fetchQuotes(
  codes: string[],
): Promise<Record<string, StockQuote>> {
  const map = await loadAllQuotes();
  const out: Record<string, StockQuote> = {};
  const missing: string[] = [];
  for (const code of codes) {
    const q = map.get(code);
    if (q && q.close != null && q.close > 0) {
      out[code] = q;
    } else {
      missing.push(code);
    }
  }

  if (missing.length) {
    const mis = await fetchMisQuotes(missing);
    for (const code of missing) {
      const q = mis.get(code);
      if (q) {
        out[code] = q;
        map.set(code, q);
      }
    }
  }

  return out;
}

export async function fetchQuote(code: string): Promise<StockQuote | null> {
  const all = await fetchQuotes([code]);
  return all[code] ?? null;
}
