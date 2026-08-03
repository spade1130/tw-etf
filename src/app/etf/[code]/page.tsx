import Link from "next/link";
import { notFound } from "next/navigation";
import {
  HoldingsTabs,
  MoneyDjPanel,
  StatStrip,
  formatPrice,
  formatYi,
} from "@/components/Panels";
import { getEtfDetail } from "@/lib/data";

export const revalidate = 1800;

type Props = { params: Promise<{ code: string }> };

export default async function EtfPage({ params }: Props) {
  const { code } = await params;
  if (!/^[0-9]{4,5}[ADad]$/.test(code)) notFound();

  let data;
  try {
    data = await getEtfDetail(code);
  } catch {
    notFound();
  }

  const fallbackNote = "依該 ETF 最近兩筆持倉日比對增減張數";
  const compareNote =
    data.compareNote &&
    data.compareNote.length <= 60 &&
    data.compareNote.includes("比對") &&
    !/function\s*\(|adsbygoogle|document\.|jquery/i.test(data.compareNote)
      ? data.compareNote
      : fallbackNote;

  const scaleHint = data.scaleDate ? `規模日 ${data.scaleDate}` : null;
  const quoteHint = data.quoteAsOf ? `資料日 ${data.quoteAsOf}` : null;
  const holdingsHint = data.holdingsDate ? `持倉日 ${data.holdingsDate}` : null;
  const dateNote = [
    holdingsHint ? `${holdingsHint}（加減碼／持倉比對）` : null,
    data.quoteAsOf ? `報價日 ${data.quoteAsOf}（收盤）` : null,
    scaleHint ? `${scaleHint}（規模）` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="shell page-stack page-top">
      <div className="breadcrumb">
        <Link href="/">主動透視</Link>
        <span>/</span>
        <span>{data.code}</span>
      </div>

      <section className="detail-hero">
        <div>
          <p className="eyebrow">ETF 持倉日報</p>
          <h1>
            <span className="code-lg">{data.code}</span>
            {data.name}
          </h1>
          <p className="lede tight date-note">{compareNote}</p>
          {dateNote ? (
            <p className="lede tight date-note">{dateNote}。</p>
          ) : null}
        </div>
        <StatStrip
          items={[
            {
              label: "規模",
              value: data.aumYi != null ? formatYi(data.aumYi) : "—",
              hint: scaleHint,
            },
            {
              label: "收盤",
              value: formatPrice(data.closePrice),
              hint: quoteHint,
            },
            {
              label: "加碼檔數",
              value: String(data.buys.length),
              tone: "up",
              hint: holdingsHint,
            },
            {
              label: "減碼檔數",
              value: String(data.sells.length),
              tone: "down",
              hint: holdingsHint,
            },
          ]}
        />
      </section>

      <HoldingsTabs
        buys={data.buys}
        sells={data.sells}
        holdings={data.holdings}
        quotes={data.quotes}
        holdingsDate={data.holdingsDate}
        quoteAsOf={
          Object.values(data.quotes).find((q) => q.asOf)?.asOf ??
          data.quoteAsOf
        }
      />

      <MoneyDjPanel date={data.moneyDjDate} holdings={data.moneyDjHoldings} />

      <p className="source-line">
        更新於 {new Date(data.fetchedAt).toLocaleString("zh-TW")}
        {data.holdingsDate ? ` · 持倉日 ${data.holdingsDate}` : ""}
        {data.quoteAsOf ? ` · 報價日 ${data.quoteAsOf}` : ""}
        {data.scaleDate ? ` · 規模日 ${data.scaleDate}` : ""}
        {data.moneyDjDate ? ` · MoneyDJ ${data.moneyDjDate}` : ""}
        {" · "}
        {data.sources.join("、")}
      </p>
    </div>
  );
}
