import { FETCH_HEADERS, formatTradeDate, parseNumber } from "./format";
import type { StockQuote } from "./types";

const TWSE_DAY_ALL =
  "https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL";
const TPEx_DAY_ALL =
  "https://www.tpex.org.tw/openapi/v1/tpex_mainboard_daily_close_quotes";
const MIS_STOCK_INFO =
  "https://mis.twse.com.tw/stock/api/getStockInfo.jsp";

const REVALIDATE = 1800;
/** Fri close on Mon is 3 days; Fri on Tue (after Mon session) is 4 and must refresh. */
const MAX_QUOTE_AGE_DAYS = 3;
/** Regular cash session ends 13:30; after this, prefer MIS if day-all still lags. */
const CASH_CLOSE_REFRESH_HOUR = 14;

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

function taiwanDateParts(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value;
  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    weekday: get("weekday") ?? "",
    hour: Number(get("hour")),
    minute: Number(get("minute")),
  };
}

function taiwanTodayUtcMs(now = new Date()): number {
  const { year, month, day } = taiwanDateParts(now);
  return Date.UTC(year, month - 1, day);
}

/** Weekday at/after the post-close refresh window (Taipei). */
function isAfterTaiwanCashClose(now = new Date()): boolean {
  const { weekday, hour } = taiwanDateParts(now);
  if (weekday === "Sat" || weekday === "Sun") return false;
  return hour >= CASH_CLOSE_REFRESH_HOUR;
}

/**
 * True when day-all is too old to trust:
 * - beyond a normal weekend gap, or
 * - still on a prior calendar day after cash close (API often lags HiStock).
 */
function isQuoteAsOfStale(
  asOf: string | null | undefined,
  now = new Date(),
): boolean {
  if (!asOf) return true;
  const m = asOf.match(/^(\d{4})\/(\d{2})\/(\d{2})$/);
  if (!m) return true;
  const quoteDay = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const ageDays = (taiwanTodayUtcMs(now) - quoteDay) / 86_400_000;
  if (ageDays > MAX_QUOTE_AGE_DAYS) return true;
  // Same evening bug: holdings already on today, STOCK_DAY_ALL still yesterday.
  if (ageDays >= 1 && isAfterTaiwanCashClose(now)) return true;
  return false;
}

function sampleAsOf(map: Map<string, StockQuote>): string | null {
  for (const q of map.values()) {
    if (q.asOf) return q.asOf;
  }
  return null;
}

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
  if (
    cache &&
    now - cache.at < REVALIDATE * 1000 &&
    !isQuoteAsOfStale(sampleAsOf(cache.map))
  ) {
    return cache.map;
  }

  const map = new Map<string, StockQuote>();

  try {
    // Avoid Next Data Cache: day-all must not stick on an old session for days.
    const res = await fetch(TWSE_DAY_ALL, {
      headers: { ...FETCH_HEADERS, Accept: "application/json" },
      cache: "no-store",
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

  // If the network body is still stale, do not pin it in memory for 30 minutes.
  if (map.size && !isQuoteAsOfStale(sampleAsOf(map))) {
    cache = { at: now, map };
  } else {
    cache = null;
  }
  return map;
}

export async function fetchQuotes(
  codes: string[],
): Promise<Record<string, StockQuote>> {
  const map = await loadAllQuotes();
  const out: Record<string, StockQuote> = {};
  const needMis: string[] = [];
  for (const code of codes) {
    const q = map.get(code);
    if (q && q.close != null && q.close > 0 && !isQuoteAsOfStale(q.asOf)) {
      out[code] = q;
    } else {
      needMis.push(code);
    }
  }

  if (needMis.length) {
    const mis = await fetchMisQuotes(needMis);
    for (const code of needMis) {
      const q = mis.get(code);
      const fallback = map.get(code);
      // Prefer MIS when it carries a newer session date (fixes day-all lag after close).
      if (
        q &&
        (!fallback?.asOf || (q.asOf != null && q.asOf > fallback.asOf))
      ) {
        out[code] = q;
        map.set(code, q);
      } else if (fallback && fallback.close != null && fallback.close > 0) {
        out[code] = fallback;
      } else if (q) {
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
