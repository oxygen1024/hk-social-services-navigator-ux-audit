# 社福懶人包

由生活需要、關鍵字或服務範疇出發，搵香港社福服務，比較申請條件同收費，再聯絡負責單位。

## 網站

網站以 React 及 [Astryx](https://github.com/meta/astryx) 設計系統編寫，原始碼在 [`web/`](web/)，建置後輸出至 [`docs/`](docs/)，由 GitHub Pages 發布。

| 頁面 | 用途 |
|---|---|
| `index.html` | 首頁提供需要問答、關鍵字搜尋、十個服務範疇及地區中心入口 |
| `need.html` | 需要問答：選擇所需協助及資助／自費 |
| `results.html` | 結果：可能相關的服務、門檻、下一步及電話 |
| `services.html` | 所有服務目錄及搜尋 |
| `service.html?id=…` | 每項服務一頁：門檻、適合人士、服務內容、申請步驟、收費、聯絡 |

服務資料分別存放於 [長者資料](web/src/data.js) 及 [其他服務範疇](web/src/fields)。核實日期只在對照官方來源後記錄。

**建置及預覽**

```bash
cd web && npm install && npx vite build
```

```bash
python3 -m http.server 8765 --directory docs
```

**自動檢查**（須先開啟上面的伺服器）

```bash
node tests/site-check.js
node tests/directory-and-previews.js
node tests/design-journey.js
```

**發布**：把建置後的 `docs/` commit 並 push 至 `main`，GitHub Pages 會自動更新。

### 流量統計、Google 搜尋及死連結

- **Cloudflare Web Analytics**：把 token 填入 [`web/site-config.js`](web/site-config.js)，重新建置後全站每頁都會載入統計。留空則不載入。
- **Google Search Console**：建議用「網域」方式，在網域商加 DNS TXT 紀錄驗證，不用改網站；驗證後提交 `https://socialservicelazypack.com/sitemap.xml`。如改用 HTML 標記驗證，把驗證碼填入 `web/site-config.js`。
- **死連結**：GitHub Actions 每星期一自動檢查 `web/src` 內所有外部連結，發現失效連結會開 issue，修好後自動關閉。亦可手動執行：

```bash
cd web && npm run check:links
```

## 介面設計

這次改版使用 [Impeccable 的 Codex 技能](https://github.com/pbakaus/impeccable/tree/d94baf8aebc4a470f0e81cddcb0795d7bf4b76a8/.agents/skills/impeccable) 檢視實際頁面。技能用於設計及測試，訪客瀏覽時毋須載入。首頁沿用原有資料夾圖標，以一個主要行動、獨立搜尋框及可直接開啟的範疇目錄引導訪客。所有頁面保留字級調校、我的清單、急事求助及站內意見。

## 研究資料

| 檔案 | 內容 |
|---|---|
| [Claude 交接報告](社福懶人包_Claude交接報告.md) | 測試範圍、逐站比較、設計優先次序及結果卡示例 |
| [六站 UX 實測報告](社福懶人包_六站UX實測報告.html) | 下載 HTML 後喺瀏覽器打開，內含 12 張截圖 |
| [PRODUCT.md](PRODUCT.md) | 產品定位、用家、原則（impeccable 設計流程用） |

服務資格及安排以社署或服務單位最新資料為準。

### 記錄資料核實日期

對照官方來源後，在 `web` 執行 `npm run review:data -- service:ccsv`。中心可用主要電話指定，例如 `centre:28051250`；核實整份分類名單才用 `directory:長者鄰舍中心`。一次可列出多個項目。即使內容完全正確、沒有改字，也可記錄今次核實。指令採用香港當日日期。指令會自動重建網頁；發佈後，服務或中心及全站頁底會顯示最新紀錄。一般改版和訪客瀏覽不會推前日期。
