export type EtfSummary = {
  rank: number;
  code: string;
  name: string;
  issuer: string;
  aumYi: number;
  closePrice: number | null;
  listingDate: string;
};

export type MarketTopMove = {
  rank: number;
  stockCode: string;
  stockName: string;
  etfCount: number;
  sharesDelta: number;
  topEtf: string;
};

export type CommonHolding = {
  rank: number;
  stockCode: string;
  stockName: string;
  etfCount: number;
  totalShares: number;
};

export type HoldingChange = {
  stockCode: string;
  stockName: string;
  shares: number;
  prevShares: number;
  sharesDelta: number;
  weightPct: number | null;
  action: "buy" | "sell" | "new" | "exit" | "hold";
  lotsDelta: number;
};

export type StockQuote = {
  code: string;
  name: string;
  close: number | null;
  change: number | null;
  volumeShares: number | null;
  volumeLots: number | null;
  turnover: number | null;
};

export type OverviewPayload = {
  scaleDate: string | null;
  holdingsDate: string | null;
  marketStats: string | null;
  etfs: EtfSummary[];
  buyTops: MarketTopMove[];
  commonHoldings: CommonHolding[];
  sources: string[];
  fetchedAt: string;
};

export type EtfDetailPayload = {
  code: string;
  name: string;
  holdingsDate: string | null;
  compareNote: string | null;
  holdings: HoldingChange[];
  buys: HoldingChange[];
  sells: HoldingChange[];
  moneyDjDate: string | null;
  moneyDjHoldings: Array<{
    stockCode: string;
    stockName: string;
    weightPct: number | null;
    shares: number | null;
  }>;
  aumYi: number | null;
  closePrice: number | null;
  quotes: Record<string, StockQuote>;
  sources: string[];
  fetchedAt: string;
};

export type StockRadarPayload = {
  stockCode: string;
  stockName: string;
  quote: StockQuote | null;
  moves: Array<{
    etfCode: string;
    etfName: string;
    shares: number;
    prevShares: number;
    sharesDelta: number;
    lotsDelta: number;
    weightPct: number | null;
    action: HoldingChange["action"];
  }>;
  netLots: number;
  buyEtfCount: number;
  sellEtfCount: number;
  fetchedAt: string;
};
