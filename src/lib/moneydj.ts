import * as cheerio from "cheerio";
import { FETCH_HEADERS, parseNumber } from "./format";

const REVALIDATE = 1800;

export type MoneyDjHolding = {
  stockCode: string;
  stockName: string;
  weightPct: number | null;
  shares: number | null;
};

export async function fetchMoneyDjHoldings(code: string): Promise<{
  date: string | null;
  holdings: MoneyDjHolding[];
}> {
  const url = `https://www.moneydj.com/ETF/X/Basic/Basic0007.xdjhtm?etfid=${code.toLowerCase()}.tw`;
  const res = await fetch(url, {
    headers: FETCH_HEADERS,
    next: { revalidate: REVALIDATE },
  });
  if (!res.ok) {
    throw new Error(`MoneyDJ HTTP ${res.status}`);
  }
  const html = await res.text();
  const $ = cheerio.load(html);

  let date: string | null = null;
  const holdingsIdx = html.indexOf("持股明細");
  if (holdingsIdx >= 0) {
    const slice = html.slice(holdingsIdx, holdingsIdx + 400);
    date = slice.match(/資料日期[:：]\s*([0-9/]+)/)?.[1] ?? null;
  }
  if (!date) {
    const matches = [...html.matchAll(/資料日期[:：]\s*([0-9/]+)/g)].map(
      (m) => m[1],
    );
    date = matches.at(-1) ?? null;
  }

  const holdings: MoneyDjHolding[] = [];
  $("table").each((_, table) => {
    const header = $(table)
      .find("tr")
      .first()
      .text()
      .replace(/\s+/g, "");
    if (!header.includes("個股名稱") || !header.includes("投資比例")) return;

    $(table)
      .find("tr")
      .slice(1)
      .each((__, row) => {
        const cells = $(row)
          .find("td")
          .map((___, td) =>
            $(td)
              .text()
              .replace(/\u00a0/g, " ")
              .replace(/\s+/g, " ")
              .trim(),
          )
          .get();
        if (cells.length < 2) return;
        const label = cells[0];
        const m = label.match(/^(.+?)\(([0-9A-Za-z.]+)\)/);
        const stockName = m ? m[1].trim() : label;
        const stockCode = m ? m[2].replace(/\.TW$/i, "").replace(/\.TWO$/i, "") : "";
        if (!stockCode) return;
        holdings.push({
          stockCode,
          stockName,
          weightPct: parseNumber(cells[1]),
          shares: cells[2] ? parseNumber(cells[2]) : null,
        });
      });
  });

  return { date, holdings };
}
