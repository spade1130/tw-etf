import { readFileSync } from "fs";
import * as cheerio from "cheerio";

const html = readFileSync("etfortune.html", "utf8");
const $ = cheerio.load(html);

// print sections mentioning 規模 or script src
$("script").each((_, el) => {
  const src = $(el).attr("src");
  const txt = $(el).html() || "";
  if (src) console.log("script src", src);
  if (/asset|規模|aum|stockNo|fetch|axios|api/i.test(txt)) {
    console.log("inline script snippet:", txt.slice(0, 500).replace(/\s+/g, " "));
  }
});

console.log("--- text around 資產規模 ---");
const idx = html.indexOf("資產規模");
console.log(html.slice(idx, idx + 400));

console.log("--- data attrs ---");
$("[data-stock],[data-code],#assetSize,.asset").each((_, el) => {
  console.log(el.tagName, el.attribs);
});
