import * as cheerio from "cheerio";
import {
  classifyAction,
  FETCH_HEADERS,
  parseNumber,
  sharesToLots,
} from "./format";
import type {
  CommonHolding,
  EtfSummary,
  HoldingChange,
  MarketTopMove,
  OverviewPayload,
} from "./types";

const HISTOCK_URL = "https://histock.tw/stock/active-etf.aspx";
const REVALIDATE = 1800;

async function loadHtml(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: FETCH_HEADERS,
    next: { revalidate: REVALIDATE },
  });
  if (!res.ok) {
    throw new Error(`HiStock HTTP ${res.status} for ${url}`);
  }
  return res.text();
}

function textOf($: cheerio.CheerioAPI, el: unknown): string {
  return $(el as never)
    .text()
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractMeta(html: string): {
  scaleDate: string | null;
  holdingsDate: string | null;
  marketStats: string | null;
} {
  const scaleDate = html.match(/規模日期\s*([0-9/]+)/)?.[1] ?? null;
  const holdingsDate = html.match(/持倉日期\s*([0-9/]+)/)?.[1] ?? null;
  const marketStats =
    html.match(/全市場\s*([^<\n|]+)/)?.[1]?.replace(/\s+/g, " ").trim() ?? null;
  return { scaleDate, holdingsDate, marketStats };
}

function cleanEtfName(name: string): string {
  return name.replace(/（規模[^）]*）/g, "").replace(/\s+/g, " ").trim();
}

function findTableAfterHeading(
  $: cheerio.CheerioAPI,
  predicate: (title: string) => boolean,
) {
  const headings = $("h3").toArray();
  for (const h3 of headings) {
    const title = textOf($, h3);
    if (!predicate(title)) continue;
    let node = $(h3).next();
    while (node.length && !node.is("h3")) {
      const table = node.is("table.tb-stock")
        ? node
        : node.find("table.tb-stock").first();
      if (table.length) return table;
      node = node.next();
    }
  }
  return null;
}

function parseEtfTable($: cheerio.CheerioAPI): EtfSummary[] {
  const etfs: EtfSummary[] = [];
  const table =
    findTableAfterHeading($, (t) => t.includes("規模排行")) ??
    $("table.tb-stock")
      .filter((_, el) => {
        const headers = $(el)
          .find("tr")
          .first()
          .find("th")
          .map((__, th) => textOf($, th))
          .get()
          .join("|");
        return headers.includes("規模") && headers.includes("代號");
      })
      .first();

  if (!table || !table.length) return etfs;

  table.find("tr").slice(1).each((_, row) => {
    const cells = $(row)
      .find("td")
      .map((__, td) => textOf($, td))
      .get();
    if (cells.length < 6) return;
    const code = cells[1];
    if (!/^[0-9]{4,5}[AD]$/i.test(code)) return;
    const aumYi = parseNumber(cells[4]) ?? 0;
    const rawClose = parseNumber(cells[5]);
    // Newly listed ETFs often show 0.00 before HiStock has real figures.
    const closePrice = rawClose != null && rawClose > 0 ? rawClose : null;
    etfs.push({
      rank: parseNumber(cells[0]) ?? etfs.length + 1,
      code,
      name: cleanEtfName(cells[2]),
      issuer: cells[3]
        .replace(/證券投資信託股份有限公司/g, "")
        .replace(/國際證券投資信託股份有限公司/g, "")
        .trim(),
      aumYi,
      closePrice,
      listingDate: (cells[6] ?? "").replace(/（新）/g, "").trim(),
    });
  });
  return etfs;
}

function parseBuyTops($: cheerio.CheerioAPI): MarketTopMove[] {
  const moves: MarketTopMove[] = [];
  const table = findTableAfterHeading(
    $,
    (t) => t.includes("加碼") && t.includes("Top"),
  );
  if (!table) return moves;

  table.find("tr").slice(1).each((_, row) => {
    const cells = $(row)
      .find("td")
      .map((__, td) => textOf($, td))
      .get();
    if (cells.length < 6) return;
    moves.push({
      rank: parseNumber(cells[0]) ?? moves.length + 1,
      stockCode: cells[1],
      stockName: cells[2],
      etfCount: parseNumber(cells[3]) ?? 0,
      sharesDelta: parseNumber(cells[4]) ?? 0,
      topEtf: cells[5],
    });
  });
  return moves;
}

function parseCommonHoldings($: cheerio.CheerioAPI): CommonHolding[] {
  const list: CommonHolding[] = [];
  const table = findTableAfterHeading($, (t) => t.includes("共同持股"));
  if (!table) return list;

  table.find("tr").slice(1).each((_, row) => {
    const cells = $(row)
      .find("td")
      .map((__, td) => textOf($, td))
      .get();
    if (cells.length < 5) return;
    list.push({
      rank: parseNumber(cells[0]) ?? list.length + 1,
      stockCode: cells[1],
      stockName: cells[2],
      etfCount: parseNumber(cells[3]) ?? 0,
      totalShares: parseNumber(cells[4]) ?? 0,
    });
  });
  return list;
}

export async function fetchHistockOverview(): Promise<OverviewPayload> {
  const html = await loadHtml(HISTOCK_URL);
  const $ = cheerio.load(html);
  const meta = extractMeta(html);

  return {
    ...meta,
    etfs: parseEtfTable($),
    buyTops: parseBuyTops($),
    commonHoldings: parseCommonHoldings($),
    sources: ["HiStock 主動式 ETF 觀測站"],
    fetchedAt: new Date().toISOString(),
  };
}

export async function fetchHistockEtfDiff(code: string): Promise<{
  code: string;
  name: string;
  holdingsDate: string | null;
  compareNote: string | null;
  holdings: HoldingChange[];
}> {
  const url = `${HISTOCK_URL}?etf=${encodeURIComponent(code)}`;
  const html = await loadHtml(url);
  const $ = cheerio.load(html);
  const meta = extractMeta(html);

  const selected =
    $("#ddlEtf option[selected]").text().trim() ||
    $(`#ddlEtf option[value='${code}']`).text().trim() ||
    code;
  const name = selected.replace(code, "").trim() || code;

  // Prefer a shallow node whose own text is the short note — avoid parent
  // containers that also contain scripts / nav and dump the whole page.
  let compareNote: string | null = null;
  $("div").each((_, el) => {
    if (compareNote) return;
    const own = $(el)
      .clone()
      .children()
      .remove()
      .end()
      .text()
      .replace(/\s+/g, " ")
      .trim();
    if (own.includes("比對日期") && own.length <= 60) {
      compareNote = own;
    }
  });
  if (!compareNote) {
    const m = html.match(/比對日期[：:][^<\n]{0,40}/);
    compareNote = m?.[0]?.replace(/\s+/g, " ").trim() ?? null;
  }

  const holdings: HoldingChange[] = [];
  $("#gvBlockB tr").slice(1).each((_, row) => {
    const cells = $(row)
      .find("td")
      .map((__, td) => textOf($, td))
      .get();
    if (cells.length < 5) return;
    const stockCode = cells[0];
    const stockName = cells[1];
    const shares = parseNumber(cells[2]) ?? 0;
    const prevShares = parseNumber(cells[3]) ?? 0;
    const sharesDelta = parseNumber(cells[4]) ?? shares - prevShares;
    const weightPct = cells[5] ? parseNumber(cells[5]) : null;
    const action = classifyAction(shares, prevShares, sharesDelta);
    holdings.push({
      stockCode,
      stockName,
      shares,
      prevShares,
      sharesDelta,
      weightPct,
      action,
      lotsDelta: sharesToLots(sharesDelta),
    });
  });

  holdings.sort((a, b) => Math.abs(b.sharesDelta) - Math.abs(a.sharesDelta));

  return {
    code,
    name,
    holdingsDate: meta.holdingsDate,
    compareNote,
    holdings,
  };
}
