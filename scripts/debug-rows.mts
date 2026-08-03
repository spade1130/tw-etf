import * as cheerio from "cheerio";
import { readFileSync } from "fs";

const html = readFileSync("debug-histock.html", "utf8");
const $ = cheerio.load(html);
const table = $("table.tb-stock").first();
table
  .find("tr")
  .slice(1, 20)
  .each((_, row) => {
    const cells = $(row)
      .find("td")
      .map((__, td) => $(td).text().replace(/\s+/g, " ").trim())
      .get();
    console.log(cells.join(" | "));
  });

console.log("--- buy parser ---");
$("h3").each((_, h3) => {
  const title = $(h3).text().replace(/\s+/g, " ").trim();
  if (!title.includes("加碼") || !title.includes("Top")) return;
  console.log("found", title);
  const t = $(h3).nextAll("table.tb-stock").first();
  console.log("next table rows", t.find("tr").length);
  t.find("tr")
    .slice(1, 4)
    .each((__, row) => {
      console.log(
        $(row)
          .find("td")
          .map((___, td) => $(td).text().replace(/\s+/g, " ").trim())
          .get()
          .join(" | "),
      );
    });
});

// Check siblings between h3 and table
$("h3").each((_, h3) => {
  const title = $(h3).text().replace(/\s+/g, " ").trim();
  if (!title.includes("規模排行")) return;
  console.log("--- after 規模排行 ---");
  let el = h3.nextSibling;
  let i = 0;
  while (el && i < 8) {
    if (el.type === "tag") {
      console.log(
        "tag",
        (el as { name?: string }).name,
        $(el).text().slice(0, 60).replace(/\s+/g, " "),
      );
    }
    el = el.nextSibling;
    i++;
  }
});
