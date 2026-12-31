# 公告與活動海報封存庫 (Announcements Archive)

> **已封存，不再新增（2026-12-31）**：首頁輪播海報已遷入 CMS 內容 repo（`../starwoven-content/home-slides/`），海報改由業主在後台直接上傳、原檔只留業主的 Canva（DEC-086）。既有原檔保留作歷史紀錄，本資料夾不再放入新檔。規劃見 `docs/specs/home-videos-cms-plan.md`。

此目錄用於封存從 Canva 或設計軟體匯出之**原始高解析圖檔**（PNG / JPG / PDF），以「年月份（`YYYY-MM`）」為子目錄進行歸檔。

---

## 一、目錄結構

```text
design-assets/announcements/
├── 2026-10/
│   ├── .gitkeep
│   └── (放入 2026 年 10 月當期海報原檔，如 202610-waite-tarot.png)
└── README.md
```

---

## 二、Canva 製作建議與規範

1. **畫布比例**：
   - 首頁 Hero 幻燈片輪播容器比例為 `888/1152`（約 **3:4 直式**）。
   - 建議在 Canva 自訂尺寸設定為 **1080 × 1440 px**（3:4），以確保在各裝置滿版顯示且不變形、不留黑邊。

2. **海報設計原則（方案 A：視覺型輕海報）**：
   - **字少、圖大、標題清楚**：只保留核心活動標題（如「✦ 四月偉特塔羅新班 ✦」）與吸睛主視覺。
   - **避免密集文字**：手機版縮小後，細小的文字（如長篇須知、詳細地址）不易閱讀；詳細資訊建議引導點擊至課程頁面或官方 LINE。

---

## 三、上架與 WebP 最佳化流程

1. **原檔存檔**：將 Canva 匯出之原圖存入對應年月份目錄（例如 `design-assets/announcements/2026-10/`）。
2. **轉為 WebP**：
   - 透過專案腳本壓縮轉換為 WebP（品質 Q85，檔案控制在 80~150 KB 內）。
   - 產出檔案放置於 `public/assets/`（例如 `public/assets/hero-announce-202610-waite-v1.webp`）。
3. **首頁掛載**：
   - 於 `src/pages/index.astro` 的 `heroSlides` 陣列中新增該海報項目。
