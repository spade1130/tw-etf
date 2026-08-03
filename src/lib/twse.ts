import { FETCH_HEADERS, parseNumber } from "./format";
import type { StockQuote } from "./types";

const TWSE_DAY_ALL =
  "https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL";
const TPEx_DAY_ALL =
  "https://www.tpex.org.tw/openapi/v1/tpex_mainboard_daily_close_quotes";

const REVALIDATE = 1800;

type TwseRow = {
  Code?: string;
  Name?: string;
  ClosingPrice?: string;
  Change?: string;
  TradeVolume?: string;
  TradeValue?: string;
};

type TpexRow = {
  SecuritiesCompanyCode?: string;
  CompanyName?: string;
  Close?: string;
  Change?: string;
  TradingShares?: string;
  TransactionAmount?: string;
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
  };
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
  for (const code of codes) {
    const q = map.get(code);
    if (q) out[code] = q;
  }
  return out;
}

export async function fetchQuote(code: string): Promise<StockQuote | null> {
  const map = await loadAllQuotes();
  return map.get(code) ?? null;
}
