import * as cheerio from "cheerio";
import { writeFileSync } from "fs";

const html = await fetch("https://histock.tw/stock/active-etf.aspx", {
  headers: {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
  },
}).then((r) => r.text());

writeFileSync("debug-histock.html", html, "utf8");
const $ = cheerio.load(html);

console.log("h3s:");
$("h3").each((_, el) => console.log("-", $(el).text().replace(/\s+/g, " ").trim()));

console.log("\ntables:");
$("table.tb-stock").each((i, table) => {
  const headers = $(table)
    .find("tr")
    .first()
    .find("th")
    .map((__, th) => $(th).text().replace(/\s+/g, " ").trim())
    .get();
  const firstRow = $(table)
    .find("tr")
    .eq(1)
    .find("td")
    .map((__, td) => $(td).text().replace(/\s+/g, " ").trim())
    .get();
  console.log(i, "headers:", headers.join(" | "));
  console.log("   row1:", firstRow.join(" | "));
});
