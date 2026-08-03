export function parseNumber(raw: string | null | undefined): number | null {
  if (raw == null) return null;
  const cleaned = raw.replace(/[,，\s%％元股]/g, "").replace(/\+/g, "");
  if (!cleaned || cleaned === "-" || cleaned === "—" || cleaned === "N/A") {
    return null;
  }
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function sharesToLots(shares: number): number {
  return shares / 1000;
}

export function formatLots(lots: number, withSign = false): string {
  const abs = Math.abs(lots);
  const body =
    abs >= 10000
      ? `${(abs / 10000).toFixed(2)} 萬張`
      : abs >= 100
        ? `${abs.toLocaleString("zh-TW", { maximumFractionDigits: 1 })} 張`
        : `${abs.toLocaleString("zh-TW", { maximumFractionDigits: 2 })} 張`;
  if (!withSign) return body;
  if (lots > 0) return `+${body}`;
  if (lots < 0) return `-${body}`;
  return body;
}

export function formatShares(shares: number, withSign = false): string {
  const abs = Math.abs(shares);
  const body = abs.toLocaleString("zh-TW");
  if (!withSign) return body;
  if (shares > 0) return `+${body}`;
  if (shares < 0) return `-${body}`;
  return body;
}

export function formatYi(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value) || value <= 0) return "—";
  return `${value.toLocaleString("zh-TW", { maximumFractionDigits: 2 })} 億`;
}

export function formatPrice(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value) || value <= 0) return "—";
  return value.toLocaleString("zh-TW", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatPct(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

export function classifyAction(
  shares: number,
  prevShares: number,
  sharesDelta: number,
): "buy" | "sell" | "new" | "exit" | "hold" {
  if (prevShares <= 0 && shares > 0) return "new";
  if (shares <= 0 && prevShares > 0) return "exit";
  if (sharesDelta > 0) return "buy";
  if (sharesDelta < 0) return "sell";
  return "hold";
}

export function actionLabel(action: string): string {
  switch (action) {
    case "new":
      return "新建倉";
    case "exit":
      return "出清";
    case "buy":
      return "加碼";
    case "sell":
      return "減碼";
    default:
      return "持平";
  }
}

export function isTaiwanEquityActiveEtf(code: string): boolean {
  return /^[0-9]{4,5}A$/i.test(code);
}

export const FETCH_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "zh-TW,zh;q=0.9,en;q=0.8",
};
