# 主動透視｜台灣主動式 ETF 持股異動追蹤

以 Next.js 追蹤台灣主動式 ETF 每日公開持股，透過最近兩筆持倉的增減張數，透視經理人買賣動向。

## 功能

- **市場脈動**：跨 ETF 當日加碼／減碼排行、共同持股
- **ETF 日報**：單檔最近兩筆持倉比對（加碼、減碼、出清、新建倉）
- **個股雷達**：掃描規模前列台股主動 ETF，看誰在買／賣該股
- **盤後報價**：證交所／櫃買收盤價與成交量（流動性參考）

## 資料來源

| 來源 | 用途 |
|------|------|
| [HiStock 主動式 ETF 觀測站](https://histock.tw/stock/active-etf.aspx) | 規模、共同持股、加碼排行、最近兩筆持倉比對 |
| [MoneyDJ ETF 持股](https://www.moneydj.com/) | 最新持股明細（投信公告轉載） |
| [證交所 OpenAPI](https://openapi.twse.com.tw/)／櫃買 | 盤後股價與成交量 |

> 增減張數由公開持倉快照差異推估，不代表實際成交價格或時間。

## 啟動

```bash
npm install
npm run dev
```

開啟 [http://localhost:3000](http://localhost:3000)。

資料快取約 30 分鐘（`revalidate = 1800`）。
