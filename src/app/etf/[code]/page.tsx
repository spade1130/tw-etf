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
          <p className="lede tight">
            {compareNote}
            {data.holdingsDate ? ` · 持倉日 ${data.holdingsDate}` : ""}
          </p>
        </div>
        <StatStrip
          items={[
            {
              label: "規模",
              value: data.aumYi != null ? formatYi(data.aumYi) : "—",
            },
            {
              label: "收盤",
              value: formatPrice(data.closePrice),
            },
            {
              label: "加碼檔數",
              value: String(data.buys.length),
              tone: "up",
            },
            {
              label: "減碼檔數",
              value: String(data.sells.length),
              tone: "down",
            },
          ]}
        />
      </section>

      <HoldingsTabs
        buys={data.buys}
        sells={data.sells}
        holdings={data.holdings}
        quotes={data.quotes}
      />

      <MoneyDjPanel date={data.moneyDjDate} holdings={data.moneyDjHoldings} />

      <p className="source-line">
        更新於 {new Date(data.fetchedAt).toLocaleString("zh-TW")} ·{" "}
        {data.sources.join("、")}
      </p>
    </div>
  );
}
