import { readFileSync, existsSync } from "fs";
import * as cheerio from "cheerio";

if (!existsSync("etfortune.html")) {
  const html = await fetch("https://www.twse.com.tw/zh/ETFortune/etfInfo/00981A", {
    headers: { "User-Agent": "Mozilla/5.0" },
  }).then((r) => r.text());
  await import("fs").then((fs) =>
    fs.writeFileSync("etfortune.html", html, "utf8"),
  );
}

const html = readFileSync("etfortune.html", "utf8");
console.log("size", html.length);
console.log("has 資產規模", html.includes("資產規模"));
const m = html.match(/資產規模[\s\S]{0,120}?([\d,.]+)\s*億/);
console.log("match", m?.[0]?.replace(/\s+/g, " "));

const urls = [...html.matchAll(/https?:\/\/[^"'\\\s]+/g)].map((x) => x[0]);
console.log(
  "interesting urls",
  [...new Set(urls.filter((u) => /api|json|etf|fortune|tdcc|mis/i.test(u)))].slice(
    0,
    30,
  ),
);

// also look for __NEXT_DATA__ or embedded json
const next = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
console.log("next data", Boolean(next));
if (next) {
  const j = JSON.parse(next[1]);
  console.log(JSON.stringify(j, null, 2).slice(0, 1500));
}
