import * as cheerio from "cheerio";
import { FETCH_HEADERS, parseNumber } from "./format";

const REVALIDATE = 1800;

export async function fetchTwseEtfAum(
  codes: string[],
): Promise<Record<string, number>> {
  const unique = [...new Set(codes.map((c) => c.toUpperCase()))];
  const out: Record<string, number> = {};

  const chunks: string[][] = [];
  for (let i = 0; i < unique.length; i += 6) {
    chunks.push(unique.slice(i, i + 6));
  }

  for (const chunk of chunks) {
    await Promise.all(
      chunk.map(async (code) => {
        try {
          const url = `https://www.twse.com.tw/zh/ETFortune/etfInfo/${code}`;
          const res = await fetch(url, {
            headers: FETCH_HEADERS,
            next: { revalidate: REVALIDATE },
          });
          if (!res.ok) return;
          const html = await res.text();
          const $ = cheerio.load(html);
          let aum: number | null = null;
          $("p, span, div").each((_, el) => {
            const t = $(el).text().replace(/\s+/g, " ").trim();
            if (!t.includes("資產規模")) return;
            const parent = $(el).parent();
            const span = parent.find("span").first().text().trim();
            const n = parseNumber(span);
            if (n != null) aum = n;
          });
          if (aum == null) {
            const m =
              html.match(
                /資產規模\(億元\)\s*<\/p>\s*<span>([\d,.]+)<\/span>/,
              ) ??
              html.match(/資產規模\(億元\)[^0-9]*([\d,.]+)\s*億元/);
            aum = m ? parseNumber(m[1]) : null;
          }
          if (aum != null) out[code] = aum;
        } catch {
          // ignore single failures
        }
      }),
    );
  }

  return out;
}
