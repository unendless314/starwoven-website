# AI 生圖提示詞與素材管理手冊

> 狀態：v0.4（2026-12-06 同步現行 WebP 命名規範與現行路由現況；命名規則以 `AGENTS.md` 為準）  
> 用途：統一管理星靈織語專案所有 AI 生成圖片的提示詞、規格要求與產出履歷（符合 `docs/archive/spec.md` 第 8 節授權與人機協作規範）。

---

## 命名與歸檔規範（`[分頁]-[圖片 A-Z]`）

為確保多頁面架構下切版、生圖與記錄能精準對應，全站素材一律採用 **`[分頁代碼]-[圖片代碼]-[素材名稱]-v[版本號].webp`** 命名（**唯一例外：社群分享圖（OG）採 `.jpg`**（DEC-091）；以上規則以 `AGENTS.md` 現行規範為準）：

- **分頁代碼**：`home`（首頁）、`about`（關於我們）、`services`（命理服務）、`courses`（活動課程）、`blog`（星靈專欄）、`footer`（頁尾）、`common`（跨頁共用）。
- **圖片代碼**：`a` ~ `z`（依版面由上至下、由主要至次要編排）。
- **存放路徑**：
  - 挑選採用的原圖／去背圖 → `design-assets/sd-assets/`（例如：`home-a-tarot-world-v1.webp`）
  - 淘汰或測試圖 → `design-assets/sd-assets/rejected/`（保留備查）
  - 最終壓縮上站圖檔 → `public/assets/`
- **生圖模式**：本專案採**人機協作**，由人類操作 ComfyUI（本機 SDXL/Flux）或 OpenAI 雲端生圖，產出後人工檢視、去背定稿。

---

## 全專案通用負面提示詞（Negative Prompt）

```text
低畫質, 模糊, 變形, 多餘肢體, 雜亂線條, 文字, 浮水印, 雜訊, jpeg artifacts, 顏色過曝, 髒污感, 現代科技感, 寫實人臉攝影
low quality, blurry, deformed, extra limbs, messy lines, text, watermark, noise, jpeg artifacts, overexposed, dirty texture, modern tech, realistic human photo
```

---

## 一、【首頁】(Index / Home)

### [首頁]-[圖片 A]：塔羅牌・世界牌（The World）

- **版位用途**：首頁 Hero 區塊右側主視覺（直式卡牌形式）
- **視覺重點**：經典大阿卡納 XXI 世界牌，中央為舞動的少女舞者與月桂花環，四角落為四大神獸（天使、老鷹、公牛、獅子）。線條細膩純淨，靈性手繪風格。
- **色彩規格**：**純白線條（White Line Art）**，去背透明 PNG / SVG。
- **ComfyUI / SDXL 提示詞**：
  ```text
  (white line art:1.3), minimalist tarot illustration, the world tarot card, Major Arcana XXI, graceful dancing maiden inside an oval laurel wreath, holding two wands, ribbons floating, four sacred creatures in four corners (angel, eagle, bull, lion), ethereal, spiritual, delicate strokes, clean contour lines, (isolated on solid black background:1.4), vector style, no text, no watermark, 8k resolution
  ```
- **建議參數**：解析度 896×1152（直式 3:4 或 4:5）/ Steps 30 / CFG 7.0 / 採純黑底方便反轉去背。

---

### [首頁]-[圖片 B]：十二星座透視星盤輪盤（Zodiac Wheel）

- **版位用途**：首頁 Hero 區塊左下方輔助裝飾視覺
- **視覺重點**：3D 透視微俯視角（橢圓形）的十二星座星盤輪盤。中央太陽多芒星，外環同心刻度圈與 12 個古典星座符號。
- **色彩規格**：**純白線條（White Line Art）**，去背透明 PNG / SVG。
- **ComfyUI / SDXL 提示詞**：
  ```text
  (white line art:1.3), 3d perspective tilted celestial zodiac wheel, astrological horoscope chart, ellipse in perspective view, radiant central sunburst star, concentric dashed rings, precise twelve zodiac glyph symbols in outer segments, sacred geometry, minimal astrology diagram, (isolated on solid black background:1.4), vector illustration style, ultra clean lines
  ```
- **建議參數**：解析度 1024×1024（1:1 正方形）/ Steps 8 (Turbo) 或 30 / CFG 1.0~7.0。

---

### [首頁]-[圖片 C]：命理諮詢・行星與星環（Planet & Stars）

- **版位用途**：首頁四大服務卡片 1「命理諮詢」頂部插圖
- **視覺重點**：土星造型行星，帶有傾斜星環，周圍有點綴的小星星與微小四芒星（Doodle 手繪插畫風）。
- **色彩規格**：**深色手繪線條（深靛藍/深灰 `#2E2A4F` 或黑色）**，卡片底色為淺色，因此需去背為深色線條。
- **ComfyUI 提示詞（CLIP Text Encode）**：
  ```text
  minimalist hand-drawn doodle illustration of Saturn planet with rings, surrounded by a few cute small twinkling sparkle stars, delicate thin clean dark outline drawing, cute ink sketch style, spiritual cosmic icon, isolated on plain pure white background, no shading, no gradient fill, vector clipart, flat 2d, high resolution
  ```
- **Negative Prompt**：
  ```text
  low quality, messy, sketchy, colored, gradient, 3d render, realistic, complex background, text, words
  ```
- **建議參數**：解析度 1024×1024 / Steps 25-30 / CFG 6.5-7.5 / 產出後使用 ComfyUI Rembg 節點或線上去背。

---

### [首頁]-[圖片 D]：課程學習・翻開的筆記本與筆（Open Notebook & Pen）

- **版位用途**：首頁四大服務卡片 2「課程學習」頂部插圖
- **視覺重點**：一本翻開平放的手帳筆記本，頁面上有簡約橫線條紋，斜放著一隻筆，象徵書寫、筆記與知識學習。
- **色彩規格**：**深色手繪細線條（深靛藍/深灰）**，去背透明。
- **ComfyUI 提示詞（CLIP Text Encode）**：
  ```text
  minimalist hand-drawn doodle illustration of an open notebook or sketchbook lying flat, with simple horizontal ruled lines on the pages, a sleek pencil or pen resting beside it, delicate clean dark outline drawing, cozy study aesthetic, isolated on plain pure white background, no shading, no gradient, flat 2d vector icon
  ```
- **Negative Prompt**：
  ```text
  low quality, messy lines, filled color, realistic photo, complex background, blurry, text, gibberish letters
  ```
- **建議參數**：解析度 1024×1024 / Steps 25-30 / CFG 6.5-7.5。

---

### [首頁]-[圖片 E]：實體活動・三人社群夥伴剪影（Community Trio Icon）

- **版位用途**：首頁四大服務卡片 3「實體活動」頂部插圖
- **視覺重點**：象徵交流與聚會的三人半身剪影組合（中央一人、兩側各一人稍微在後），溫暖、社群、聚會意象。
- **色彩規格**：**深靛藍/深灰（`#2E2A4F`）扁平剪影（Solid Silhouette）**，簡約現代。
- **ComfyUI 提示詞（CLIP Text Encode）**：
  ```text
  minimalist vector icon of three people silhouettes, group gathering, community team symbol, center person slightly forward with two companions behind, smooth rounded contours, clean solid flat dark silhouette shape, modern minimalist pictogram, isolated on plain solid white background, no gradient, no complex details, high contrast
  ```
- **Negative Prompt**：
  ```text
  low quality, detailed face, photorealistic, colors, gradients, lines, sketchy, 3d, realistic clothes
  ```
- **建議參數**：解析度 1024×1024 / Steps 25 / CFG 7.0 / 純白底便於色彩選取轉透明。

---

### [首頁]-[圖片 F]：靈氣調頻・雙手療癒與能量光芒（Reiki Healing Hands & Chakra Energy）

- **版位用途**：首頁四大服務卡片 4「靈氣調頻」頂部插圖
- **視覺重點**：一對溫柔托起或施作手勢的雙手，掌心散發出柔和的能量光芒、微小光暈與星點，象徵靈氣傳遞、脈輪療癒與身心平靜。
- **色彩規格**：**深色手繪細線條（深靛藍/深灰 `#2E2A4F`）**，去背透明。
- **ComfyUI 提示詞（CLIP Text Encode）**：
  ```text
  minimalist hand-drawn doodle illustration of gentle open cupped hands channeling healing energy, soft glowing energy light rays and tiny twinkling stars radiating from palms, reiki healing hands symbol, clean thin dark outline drawing, peaceful zen celestial aesthetic, isolated on plain solid white background, no fill, no shading, vector line art, flat 2d
  ```
- **Negative Prompt**：
  ```text
  low quality, deformed fingers, extra fingers, realistic photo, dirty texture, heavy shadows, blurry, messy scribble, text
  ```
- **建議參數**：解析度 1024×1024 / Steps 25-30 / CFG 6.5-7.5。


---

### [首頁]-[圖片 G~L]：固定循環課程活動現場照片（該區塊已自首頁移除，本段僅留歷史紀錄）

- **原規劃用途**：原為首頁「固定循環課程」區塊 6 門課程之活動現場照片插槽；該區塊已自首頁移除，此組編號與首頁插槽未再使用。
- **原規格建議**：直式比例（4:5 或 3:4），真實上課/團練/練習現場照片，需清晰、採光溫和自然。
- **原對應編號與檔案**：
  - `[首頁]-[圖片 G]`：每週一 阿卡西紀錄與光的課程 (`home-g-course-akashic.jpg`)
  - `[首頁]-[圖片 H]`：每週二 占星循環班 (`home-h-course-astrology.jpg`)
  - `[首頁]-[圖片 I]`：每週三 偉特塔羅循環班 (`home-i-course-waite.jpg`)
  - `[首頁]-[圖片 J]`：每週四 七脈輪與靈氣團練 (`home-j-course-reiki.jpg`)
  - `[首頁]-[圖片 K]`：每週五 托特塔羅循環班 (`home-k-course-thoth.jpg`)
  - `[首頁]-[圖片 L]`：每週六 生命靈數 (`home-l-course-numerology.jpg`)
- **歷史備註**：早期曾規劃於前端顯示佔位符待補照片，後來首頁移除該區塊，實際現場照改於 `/courses`（`課程-A~E`）使用，本段 `首頁-G~L` 已停用。

---

### [首頁]-[圖片 M~O]：命理師介紹圓框現場照片（3張，待業主提供真實圖檔）

- **版位用途**：首頁「命理師介紹」區塊 3 位老師圓框頭像
- **規格建議**：正方形（1:1）或直式，建議解析度至少 600×600 px，現場工作/解盤專注照片或乾淨個人照。
- **對應編號與檔案**：
  - `[首頁]-[圖片 M]`：若然 現場照片 (`home-m-reader-yien.jpg`)
  - `[首頁]-[圖片 N]`：皮皮 現場照片 (`home-n-reader-pipi.jpg`)
  - `[首頁]-[圖片 O]`：達心 現場照片 (`home-o-reader-daxin.jpg`)
- **備註**：前端採用 CSS `rounded-full` 與 `object-cover`，任何比例之照片丟入後皆會自動等比居中裁切成完美正圓，無須手動預先裁圓。

---

### [首頁]-[圖片 P]（選填）：深靛藍星空背景底圖

- **版位用途**：首頁全幅底圖（目前已由 CSS 漸層與光斑代打，若有高解析實圖可套入替換）
- **ComfyUI 提示詞**：
  ```text
  deep indigo and dark purple night sky background, subtle nebula gradient, scattered soft glowing star dust particles and gentle bokeh light spots, calm, mystical, dreamy spiritual atmosphere, empty center for text overlay, wide angle wallpaper composition, high resolution, smooth gradients, no moon, no horizon, no landscape, no text, no figures
  ```
- **存放檔名**：`home-p-bg-stars-v1.png`

---

## 二、【命理服務】(Services / starwovenwrite)

### [服務]-[圖片 A~K]：11 大服務項目全彩手繪水彩插圖（全部採用上線）

- **版位用途**：命理服務頁面（`/services`）11 大雙欄卡片頂部專屬插圖位置（`w-24 h-24 sm:w-28 sm:h-28` 容器，居中 `object-contain`）
- **視覺重點**：溫暖靈性的全彩水彩插畫（Full Color Watercolor Illustration），完美呼應 Canva 原站視覺調性，去背透明 WebP 支援深淺色雙主題自適應。
- **對應編號與檔案**：
  - `[服務]-[圖片 A]`：塔羅占卜插圖（神秘深紫金邊雙牌、星月與粉晶光芒）(`services-a-tarot-v1.webp`)
  - `[服務]-[圖片 B]`：星盤解析插圖（金色同心星盤輪盤、水彩星雲與星座符號）(`services-b-astrology-v1.webp`)
  - `[服務]-[圖片 C]`：生命靈數插圖（神聖幾何九芒星、金光與水彩靈數圓圈）(`services-c-numerology-v1.webp`)
  - `[服務]-[圖片 D]`：八字命理插圖（東方水墨水彩太極陰陽兩儀、五行流轉氣韻）(`services-d-bazi-v1.webp`)
  - `[服務]-[圖片 E]`：靈氣調頻插圖（雙手溫柔托舉、七脈輪彩虹能量光球升騰）(`services-e-reiki-v1.webp`)
  - `[服務]-[圖片 F]`：阿卡西紀錄插圖（茂盛生命之樹、金葉星塵與靈魂源頭水彩）(`services-f-akashic-v1.webp`)
  - `[服務]-[圖片 G]`：毛孩溝通插圖（貓咪與小狗心靈對話、光之絲線與水彩星塵光芒）(`services-g-pet-v1.webp`)
  - `[服務]-[圖片 H]`：天使靈氣插圖（半身天使合掌閉眼祈禱、背後光圈與金色星塵）(`services-h-angel-reiki-v1.webp`)
  - `[服務]-[圖片 I]`：亢達里尼靈氣插圖（中軸光柱、薄荷翡翠綠蛇形光帶螺旋上升、頂端淡粉蓮花光芒）(`services-i-kundalini-reiki-v1.webp`)
  - `[服務]-[圖片 J]`：靈擺調頻插圖（紫水晶靈擺、銀色細鏈與淡金擺動光弧）(`services-j-pendulum-v1.webp`)
  - `[服務]-[圖片 K]`：脈輪檢測插圖（冥想人形中軸七色脈輪、外圈感知光環）(`services-k-chakra-v1.webp`)
- **備註**：A~K 已全部完成生成、高品質去背（Transparent RGBA）與 WebP 最佳化，正式部署於 `public/assets/` 與 `src/pages/services.astro`。

---

### [服務]-[圖片 G]：毛孩溝通（Pet Communication & Telepathy）

- **版位用途**：命理服務頁面（`/services`）服務-G 卡片頂部專屬插圖位置（`services-g-pet-v1.webp`）
- **視覺重點**：溫柔平靜的貓咪與小狗依偎相伴，心輪散發柔和光芒，光之絲線與金色星塵微光在彼此間流轉，傳遞跨越物種的心靈對話與療癒陪伴。純白底手繪水彩風格，邊緣細膩通透。
- **色彩規格**：月光藍（`#8FB8E8`）、淡紫羅蘭、暖柔金光，去背透明 WebP 支援深淺色雙主題自適應。
- **OpenAI Playground / DALL·E 3 提示詞（採用品）**：
  ```text
  A delicate and spiritual hand-drawn watercolor illustration symbolizing animal telepathic communication. In the center, a gentle cat and dog rest peacefully side by side with relaxed, joyful expressions. Soft, glowing golden threads of light and tiny stardust sparkles flow between them, representing intuitive soul dialogue. Hand-painted watercolor wash aesthetic with soft bleeding edges in pastel sky blue, lavender, and warm glowing gold. Minimalist, healing, and heartwarming mood. Isolated on a pure, clean solid white background with no shadows or ground plane, suitable for transparent background cutout.
  ```
- **ComfyUI / SDXL 標籤式提示詞（備用）**：
  ```text
  masterpiece, best quality, minimalist watercolor illustration of a cute cat and gentle dog resting peacefully together, animal communication and telepathy concept, glowing ethereal golden threads of light connecting from heart to heart, soft glowing aura, delicate pencil contour lines, beautiful watercolor wash texture, gentle bleeding edges, scattered tiny sparkling stardust particles, pastel sky blue, soft lavender and warm gold tones, zen healing aesthetic, isolated on pure solid white background, high contrast, clean edges, flat 2d vector feel, no text, no watermark
  ```
- **通用負面提示詞（Negative Prompt）**：
  ```text
  low quality, blurry, deformed, extra limbs, messy lines, realistic photo, 3d render, dark background, complex background, text, watermark, noise, jpeg artifacts, overexposed, dirty texture, modern tech, sad expression, aggressive animal
  ```
- **後製參數**：解析度 1024×1024 / U2Net 自動去背 / WebP Q85（上線體積 172.1 KB）

---

### [服務]-[圖片 H]：天使靈氣（Angel Reiki — Praying Angel）

- **狀態**：已採用上架（2026-11-13）
- **版位用途**：命理服務頁面（`/services`）服務-H 卡片頂部專屬插圖位置（`services-h-angel-reiki-v1.webp`）；填入 `services.astro` 之 `imgAngelReiki`
- **形象來源**：古古老師原始描述——人形天使、雙手合掌、低頭、微笑、閉眼祈禱，周遭有可見的 aura。
- **開發者擴寫（依版位限制）**：
  1. **半身構圖（腰部以上）**：插圖容器僅約 96~112px，全身構圖會使臉與手過小。
  2. **翅膀明顯**：小尺寸下辨識為「天使」的關鍵特徵，雙翼柔和展開於身後、輪廓完整入鏡。
  3. **光暈收斂**：aura 以身後邊緣清楚之圓形光圈＋周身少量金色星塵表現，避免大範圍擴散的柔光霧（去背時易被切除或殘留髒邊）。
  4. **畫風對齊 A~G**：手繪水彩、細鉛筆輪廓、中性柔和五官；不畫寫實人臉、不採華麗西洋宗教油畫風、不加文字或宗教符號。
- **色彩規格**：月光藍（`#8FB8E8`）、淡紫羅蘭、暖柔金光（光圈與星塵），白／象牙色衣袍，去背透明 WebP 支援深淺色雙主題自適應。
- **OpenAI Playground / DALL·E 3 提示詞**：
  ```text
  A delicate and spiritual hand-drawn watercolor illustration of a gentle angel, shown from the waist up, centered in the frame. The angel bows the head slightly with eyes softly closed and a serene, peaceful smile, both palms pressed together in prayer in front of the chest. A pair of soft feathered wings gently spreads behind the shoulders, fully visible within the frame. Behind the head and upper body glows a clearly defined circular halo of light, with a few tiny golden stardust sparkles floating around the figure. Flowing white and ivory robe, gender-neutral soft facial features, simple and clean details that stay readable at small sizes. Hand-painted watercolor wash aesthetic with soft bleeding edges and delicate pencil contour lines, in pastel moonlight blue, soft lavender, and warm glowing gold. Minimalist, healing, and tender mood. Isolated on a pure, clean solid white background with no shadows or ground plane, suitable for transparent background cutout.
  ```
- **ComfyUI / SDXL 標籤式提示詞**：
  ```text
  masterpiece, best quality, minimalist watercolor illustration, gentle angel, upper body, waist up, centered composition, head slightly bowed, eyes closed, serene soft smile, palms pressed together in prayer, praying hands at chest, soft feathered wings spread behind shoulders, wings fully in frame, clearly defined circular halo of light behind head and shoulders, few tiny golden stardust sparkles, flowing white ivory robe, gender-neutral soft features, delicate pencil contour lines, beautiful watercolor wash texture, gentle bleeding edges, pastel moonlight blue, soft lavender and warm gold tones, zen healing aesthetic, simple readable silhouette, isolated on pure solid white background, clean edges, flat 2d illustration feel, no text, no watermark
  ```
- **負面提示詞（Negative Prompt）**：
  ```text
  low quality, blurry, deformed, extra limbs, extra fingers, fused fingers, extra wings, cropped wings, cropped head, full body, tiny figure, open eyes, sad expression, realistic photo, realistic human face, 3d render, oil painting, baroque, ornate religious icon, cross, crucifix, text, watermark, dark background, complex background, diffuse glow fog, heavy bloom, smoke, noise, jpeg artifacts, overexposed, dirty texture, modern tech
  ```
- **後製參數（預定）**：解析度 1024×1024 / `scripts/process_asset.py` U2Net 自動去背（翅膀羽毛與光圈邊緣需人工檢視）/ WebP Q85；採用後記錄於「六、生成紀錄」，並將 `services.astro` 之 `imgAngelReiki` 填入 `/assets/services-h-angel-reiki-v1.webp`。

---

### [服務]-[圖片 I]：亢達里尼靈氣（Kundalini Reiki — Rising Serpent of Light）

- **狀態**：已採用上架（2026-11-13）
- **版位用途**：命理服務頁面（`/services`）服務-I 卡片頂部專屬插圖位置（`services-i-kundalini-reiki-v1.webp`）；填入 `services.astro` 之 `imgKundaliniReiki`
- **形象來源**：老師原始描述——參考世界衛生組織（WHO）的蛇杖 logo 設計。
- **開發者擴寫與設計注意**：
  1. **只取結構，不仿 WHO 標誌**：「杖＋盤繞之蛇」（阿斯克勒庇俄斯之杖）為古代公共領域符號，可自由繪製；但 WHO 標誌（聯合國地球＋橄欖枝環＋蛇杖之組合）受國際組織標誌保護，不得仿製或暗示關聯——不畫地球、橄欖枝環、徽章外框。
  2. **避開醫療聯想**：蛇杖是通用醫療標誌，用於靈氣服務可能使訪客誤認為醫療行為或療效宣稱（非醫療機構不宜有醫療暗示）。因此木杖改為**由下而上的中軸光柱**（象徵脊椎），頂端收於**蓮花／頂輪光芒**，轉為亢達里尼自身的能量意象。
  3. **蛇柔化為光帶**：以柔和水彩、半透明的蛇形光帶螺旋盤繞上升，不畫寫實鱗片與尖牙（避免部分訪客反感）。
  4. **與相近符號區隔**：不加翅膀、不畫雙蛇（易成商神杖，另一常被誤用之醫療符號）；不用紅十字、醫療藍白配色；不採服務-E 之七色脈輪彩虹光球為主體。
  5. **畫風對齊 A~H**：手繪水彩、細鉛筆輪廓，縱向主體置中、輪廓簡潔，小尺寸（約 96~112px）下仍可辨識。
- **色彩規格**：月光藍（`#8FB8E8`）、淡紫羅蘭、暖柔金光（光柱與蓮花），蛇形光帶可帶淡金至淡紫漸層；去背透明 WebP 支援深淺色雙主題自適應。
- **OpenAI Playground / DALL·E 3 提示詞**：
  ```text
  A delicate and spiritual hand-drawn watercolor illustration symbolizing kundalini energy awakening. In the center stands a slender vertical pillar of soft glowing light rising from bottom to top, representing the spine. A single gentle, translucent serpent formed of flowing light spirals gracefully upward around the pillar, its form soft and stylized like a ribbon of energy, with no realistic scales or fangs and a calm, peaceful expression. At the top of the pillar, a softly blooming lotus flower radiates a gentle crown of golden light. A few tiny golden stardust sparkles float around the composition. Simple, elegant, vertically centered composition that stays readable at small sizes. Hand-painted watercolor wash aesthetic with soft bleeding edges and delicate pencil contour lines, in pastel moonlight blue, soft lavender, and warm glowing gold. Minimalist, sacred, and healing mood, not medical. Isolated on a pure, clean solid white background with no shadows or ground plane, suitable for transparent background cutout.
  ```
- **ComfyUI / SDXL 標籤式提示詞**：
  ```text
  masterpiece, best quality, minimalist watercolor illustration, kundalini energy awakening concept, slender vertical pillar of glowing light rising upward, single translucent serpent made of flowing light spiraling upward around the pillar, stylized ribbon-like serpent, soft calm serpent, no scales, blooming lotus flower at the top, gentle golden crown light radiating from lotus, few tiny golden stardust sparkles, vertically centered composition, simple readable silhouette, delicate pencil contour lines, beautiful watercolor wash texture, gentle bleeding edges, pastel moonlight blue, soft lavender and warm gold tones, sacred healing aesthetic, isolated on pure solid white background, clean edges, flat 2d illustration feel, no text, no watermark
  ```
- **負面提示詞（Negative Prompt）**：
  ```text
  low quality, blurry, deformed, realistic snake, scales, fangs, open mouth, aggressive, scary, menacing, two snakes, wings, caduceus, medical symbol, red cross, hospital, globe, laurel wreath, emblem, badge, logo, wooden staff, rainbow chakra orbs, human figure, realistic photo, 3d render, text, watermark, dark background, complex background, diffuse glow fog, heavy bloom, smoke, noise, jpeg artifacts, overexposed, dirty texture, modern tech
  ```
- **後製參數（預定）**：解析度 1024×1024 / `scripts/process_asset.py` U2Net 自動去背（半透明光帶與光柱邊緣需人工檢視）/ WebP Q85；採用後記錄於「六、生成紀錄」，並將 `services.astro` 之 `imgKundaliniReiki` 填入 `/assets/services-i-kundalini-reiki-v1.webp`。

---

### [服務]-[圖片 J]：靈擺調頻（Pendulum Healing — Crystal Pendulum）

- **狀態**：已採用上架（2026-11-13）
- **版位用途**：命理服務頁面（`/services`）服務-J 卡片頂部專屬插圖位置（`services-j-pendulum-v1.webp`）；填入 `services.astro` 之 `imgPendulum`
- **形象來源**：老師尚未描述，以下為開發者草案。建議向黎夢老師確認慣用靈擺的水晶種類、形狀與顏色，再替換提示詞中的「紫水晶」。
- **開發者設計注意**：
  1. **單一主體、縱向置中**：插圖容器僅約 96~112px，主體須簡單可辨。
  2. **不畫整隻手**：服務-E 為「雙手捧托光球」，畫手易撞圖；頂端只露兩根指尖捏住鏈條。
  3. **避開催眠聯想**：靈擺易被畫成懷錶或催眠道具，負面提示詞排除懷錶與螺旋圖案。
  4. **擺動感以單道淡金弧線表現**：小尺寸下比殘影清楚。
  5. **畫風對齊 A~I**：手繪水彩、細鉛筆輪廓。
- **色彩規格**：月光藍（`#8FB8E8`）、淡紫羅蘭（水晶）、暖柔金光（光弧與星塵），銀色細鏈；去背透明 WebP 支援深淺色雙主題自適應。
- **OpenAI Playground / DALL·E 3 提示詞**：
  ```text
  A delicate and spiritual hand-drawn watercolor illustration of a crystal pendulum used for energy healing, vertically centered in the frame. A faceted, softly translucent lavender amethyst crystal point hangs from a fine delicate silver chain, held at the very top by two gentle fingertips. The pendulum swings gently, its motion suggested by a single soft curved arc of warm golden light beneath it. A subtle glow emanates from the crystal tip, with a few tiny golden stardust sparkles floating nearby. Simple, elegant composition that stays readable at small sizes. Hand-painted watercolor wash aesthetic with soft bleeding edges and delicate pencil contour lines, in pastel moonlight blue, soft lavender, and warm glowing gold. Minimalist, calm, and healing mood. Isolated on a pure, clean solid white background with no shadows or ground plane, suitable for transparent background cutout.
  ```
- **ComfyUI / SDXL 標籤式提示詞**：
  ```text
  masterpiece, best quality, minimalist watercolor illustration, crystal pendulum, energy healing concept, faceted translucent lavender amethyst crystal point, hanging from fine delicate silver chain, two fingertips holding chain at top, gentle swinging motion, single soft curved arc of golden light below, subtle glow from crystal tip, few tiny golden stardust sparkles, vertically centered composition, simple readable silhouette, delicate pencil contour lines, beautiful watercolor wash texture, gentle bleeding edges, pastel moonlight blue, soft lavender and warm gold tones, zen healing aesthetic, isolated on pure solid white background, clean edges, flat 2d illustration feel, no text, no watermark
  ```
- **負面提示詞（Negative Prompt）**：
  ```text
  low quality, blurry, deformed, extra fingers, full hand, two hands, open palms, arm, human figure, face, pocket watch, clock, hypnosis spiral, swirl pattern, multiple pendulums, motion blur trails, rainbow chakra orbs, dark crystal, realistic photo, 3d render, text, watermark, dark background, complex background, diffuse glow fog, heavy bloom, smoke, noise, jpeg artifacts, overexposed, dirty texture, modern tech
  ```
- **後製參數（預定）**：解析度 1024×1024 / `scripts/process_asset.py` U2Net 自動去背（細鏈與光弧邊緣易被切除，需人工檢視）/ WebP Q85；採用後記錄於「六、生成紀錄」，並將 `services.astro` 之 `imgPendulum` 填入 `/assets/services-j-pendulum-v1.webp`。

---

### [服務]-[圖片 K]：脈輪檢測（Chakra Reading — Seven Energy Centers）

- **狀態**：已採用上架（2026-12-04）。
- **版位用途**：命理服務頁面（`/services`）服務-K 卡片頂部專屬插圖位置（`services-k-chakra-v1.webp`）；已填入 `services.astro` 之 `imgChakra`。
- **形象來源**：業主確認插圖可以 AI 生成，未指定畫面；開發者依服務主題與版位限制提出提示詞，業主自候選圖選定 Flux.3 Klein Distilled T2I 生成之 `image_flux3_klein_distilled_t2i_00002_.png`。
- **開發者設計注意**：
  1. **主體為單一冥想人形**：正面盤坐、簡化五官與肢體細節，人形佔滿主要畫面，避免縮至 96~112px 後難以辨識。
  2. **七個脈輪須清楚且數量正確**：沿身體中軸由下至上依序為紅、橙、金黃、綠、天藍、靛藍、紫，七個光點彼此分開，不畫成連續彩虹光柱。
  3. **以感知光環表達「檢測」**：人形外圍以兩至三道細緻同心光環與少量星點象徵覺察、讀取能量場，不使用醫療掃描、放大鏡或科技儀表意象。
  4. **與相近服務區隔**：不採服務-E 的雙手捧托光球、服務-I 的蛇形光帶與中軸光柱、服務-J 的靈擺，避免不同卡片看起來像同一服務。
  5. **深淺色皆可辨識**：人形使用月光藍與淡紫水彩、深靛藍細輪廓；脈輪色彩保持足夠飽和度，外圍光環不擴散成大面積霧光。
- **色彩規格**：七脈輪紅、橙、金黃、綠、天藍、靛藍、紫；人形以月光藍（`#8FB8E8`）、淡紫羅蘭為主，深靛藍輪廓與少量暖金星點；去背透明 WebP 支援深淺色雙主題自適應。
- **採用提示詞（Flux.3 Klein Distilled T2I）**：
  ```text
  A minimalist hand-drawn watercolor illustration symbolizing chakra reading and gentle energy awareness. A single gender-neutral person sits in a simple front-facing meditation pose, with a large, clear silhouette, a calm minimal face, and simple hands resting on the knees. The figure has a soft moon-blue and lavender watercolor body with clearly visible dark-indigo pencil contours.

  Show exactly seven separate circular chakra orbs. All seven orbs must be visible, clearly separated, and aligned vertically along the center of the body. From top to bottom, their exact positions and colors are:
  1. Violet at the crown, on the top of the head.
  2. Indigo on the forehead, between the eyebrows.
  3. Blue at the throat.
  4. Green at the center of the chest.
  5. Golden yellow at the upper abdomen.
  6. Orange at the lower abdomen.
  7. Red at the base of the pelvis.

  The violet crown orb and the indigo forehead orb are both mandatory and must remain separate from the blue throat orb. Do not omit or merge any chakra.

  Surround the figure with two or three thin but clearly visible concentric golden aura rings and a few tiny golden stars, suggesting quiet observation of the energy field. Keep all seven colors saturated and readable at small icon size. Delicate watercolor washes, soft bleeding edges, warm celestial spiritual mood, centered composition. Isolated on a pure white background, with no floor, no cast shadow, and no ground plane, suitable for transparent background cutout.
  ```
- **ComfyUI / SDXL 標籤式提示詞（備用）**：
  ```text
  masterpiece, best quality, minimalist watercolor illustration, chakra reading, gentle energy awareness, single gender-neutral person, seated meditation pose, front view, calm minimal face, soft translucent moon-blue and lavender silhouette, exactly seven clearly separated chakra orbs, straight vertical line along body center, red root chakra, orange sacral chakra, golden yellow solar plexus chakra, green heart chakra, sky blue throat chakra, indigo third eye chakra, violet crown chakra, two or three thin concentric aura rings around figure, few tiny golden stardust sparkles, large simple readable silhouette, delicate dark-indigo pencil contour lines, beautiful watercolor wash texture, gentle bleeding edges, warm celestial aesthetic, centered composition, isolated on pure solid white background, clean edges, flat 2d illustration feel, no text, no watermark
  ```
- **負面提示詞（Negative Prompt）**：
  ```text
  low quality, blurry, deformed, extra limbs, extra fingers, multiple people, duplicate figure, six chakras, only six orbs, more than seven chakras, fewer than seven chakras, missing crown chakra, missing third eye chakra, missing throat chakra, duplicate chakras, merged chakras, scattered chakras, crown orb at throat, continuous rainbow beam, rainbow pillar, cupped hands, hands channeling energy, energy beams from palms, pendulum, serpent, lotus, realistic human face, realistic photo, 3d render, medical scan, medical symbol, doctor, hospital, magnifying glass, sci-fi HUD, target reticle, modern tech, intricate fingers, floor shadow, cast shadow, ground shadow, text, watermark, dark background, complex background, diffuse glow fog, heavy bloom, smoke, noise, jpeg artifacts, overexposed, dirty texture
  ```
- **後製參數**：解析度 1024×1024 / `scripts/process_asset.py` U2Net 自動去背；自動去背會移除淡金光環與星點，故從原圖補回並清理底部陰影 / 透明 RGBA WebP Q85、method=6（153.4 KB）；已記錄於「六、生成紀錄」。

---

## 三、【活動與課程】(Courses / starwovenstudy)

### [課程]-[圖片 A~F]：固定循環課程現場活動照片（現行 5 張上線，原 `課程-F` 不再顯示）

- **版位用途**：活動課程頁面（`/courses`）固定循環課程 5 大卡片（週一至週五）頂部 16:10 照片插槽
- **對應編號與檔案**：
  - `[課程]-[圖片 A]`：週四 光與阿卡西紀錄現場照 (`courses-a-akashic-v1.webp`)
  - `[課程]-[圖片 B]`：週二 占星循環班現場照 (`courses-b-astrology-v1.webp`)
  - `[課程]-[圖片 C]`：週三 偉特塔羅循環班現場照 (`courses-c-waite-v1.webp`)
  - `[課程]-[圖片 D]`：週一 七脈輪與靈氣現場照 (`courses-d-reiki-v1.webp`)
  - `[課程]-[圖片 E]`：週五 托特塔羅循環班現場照 (`courses-e-thoth-v1.webp`)
  - `[課程]-[圖片 F]`：生命靈數循環班現場照 (`courses-f-numerology-v1.webp`) — **已不再顯示**（原週六課程於 2026-11-30 自 `/courses` 移除，素材檔暫保留）
- **備註**：已自 `design-assets/raw-photos/courses/` 實拍原圖完成 16:10 取景裁切與 WebP Q85 壓縮（各圖約 19~86 KB），正式部署於 `public/assets/`。

---

### [課程]-[圖片 G]：命理交流會實體現場活動照（1張，已採用上線）

- **版位用途**：活動課程頁面「實體交流會」專區左側照片插槽 (`courses-g-meetup-v1.webp`)
- **規格建議**：正方形 1:1（600×600 px），學員排盤、切磋研討之溫馨互動照片。已完成裁切與 WebP 轉換上架。

---

### [課程]-[圖片 L]：占卜交流會實體現場活動照（1張，已採用上線）

- **版位用途**：活動課程頁面「實體交流會」專區「占卜交流會」左側照片插槽 (`courses-l-meetup-divination-v1.webp`)
- **規格建議**：正方形 1:1（600×600 px），學員圍坐抽牌、交流占卜心得之現場活動照。已自 `design-assets/raw-photos/courses/占卜交流會.jpg` 裁切（`0, 240, 960, 1200`）並轉為 WebP Q85（59.0 KB）上架。

---

### [課程]-[圖片 H~J]：主題工作坊情境海報（3張）

- **版位用途**：活動課程頁面「主題工作坊」卡片側邊之 **9:16 直式**短影音欄位。該課程有 `youtubeId` 時顯示 YouTube Shorts，圖片不出現；無影片時圖片才作為直式背景（`object-cover` 裁切、60% 不透明度並疊加深色漸層，上方壓有標籤與文字）。素材請以 9:16 直式製作，主體置中、避開上下緣文字區。
- **對應編號與檔案**：
  - `[課程]-[圖片 H]`：塏易學 梅花易數情境海報 (`courses-h-meihua.jpg` / `.png`)（工作坊已於 2026-12-08 下架）
  - `[課程]-[圖片 I]`：八字體驗情境海報 (`courses-i-bazi.jpg` / `.png`)
  - `[課程]-[圖片 J]`：紫微斗數工作坊情境海報 (`courses-j-ziwei.jpg` / `.png`)（工作坊已於 2026-11-17 下架）
  - `[課程]-[圖片 K]`：奧剛塔手作課情境海報 (`courses-k-orgonite.jpg` / `.png`)（尚未製作；以短影音為優先）

---

## 四、【關於我們】(About / starwovenpeople)

### [關於]-[圖片 A]：品牌故事氛圍插圖（1張，已採用上線）

- **版位用途**：關於我們頁面（`/about`）「我們從抱團取暖開始，現在我們想要傳承」區塊右側主視覺
- **規格建議**：直式比例（現行 v2 原圖 1103 × 1426 px；舊版 v1 原圖 1166 × 1349 px）。
- **視覺重點**：星空拱門下星靈織語夥伴與貓狗圍坐光環「抱團取暖・知識傳承」插圖，象徵「在星靈織語，我們不只學習，更彼此支持、共同前行」。
- **對應檔案**：`about-a-brand-story-v2.webp`（2026-12-08 依業主指示更新；由 `design-assets/raw-photos/team/抱團取暖.png` 轉換為 WebP Q85，檔案大小 376.6 KB，保留完整比例；舊版 `about-a-brand-story-v1.webp` 暫保留）。

---

### [關於]-[圖片 B~C]：創辦人圓框形象照（2張，待業主提供真圖）

- **版位用途**：關於我們頁面「星靈織語創辦人」2 欄大名片圓框頭像（Canva 原始規格 269 × 269 px 正圓）
- **規格建議**：正方形（1:1），解析度至少 600×600 px，清晰個人肖像或靈性工作照。
- **對應編號與檔案**：
  - `[關於]-[圖片 B]`：若然 創辦人形象照 (`about-b-founder-yien.jpg`)
  - `[關於]-[圖片 C]`：皮皮 創辦人形象照 (`about-c-founder-pipi.jpg`)
- **備註**：前端封裝 `rounded-full` 與 `object-cover`，任何比例照片置入皆自動居中裁切成正圓。未上傳前自動呈現專屬創辦人靈性符號與代碼標籤。

---

### [關於]-[圖片 D~L]：星靈織語夥伴形象照（9張，待業主提供真圖）

- **版位用途**：關於我們頁面「星靈織語夥伴」9 位成員橫式名片圓框頭像（Canva 原始規格 269 × 269 px）
- **排列順序**：
  - 第 1 排：`[關於]-[圖片 D]` 達達 (`about-d-member-daxin.jpg`) · `[關於]-[圖片 E]` 學長 (`about-e-member-xiaoyu.jpg`)
  - 第 2 排：`[關於]-[圖片 F]` 悠悠 (`about-f-member-youyou.jpg`) · `[關於]-[圖片 G]` 姆姆 (`about-g-member-mumu.jpg`)
  - 第 3 排：`[關於]-[圖片 H]` 月月 (`about-h-member-linyue.jpg`) · `[關於]-[圖片 I]` 白白 (`about-i-member-baibai.jpg`)
  - 第 4 排：`[關於]-[圖片 J]` Migo (`about-j-member-migo.jpg`) · `[關於]-[圖片 K]` 古古 (`about-k-member-gugu.jpg`)
  - 第 5 排：`[關於]-[圖片 L]` 黎夢 (`about-l-member-limeng-v1.webp` / `about-l-member-limeng.jpg`)
- **備註**：取得照片後置於 `public/assets/` 即可立即自動上線。

---

## 五、【共用與內頁預留】

### [共用]-[圖片 A]：內頁淺藍水彩雲朵底圖（Watercolor Wash）

- **版位用途**：全站所有內頁（`/services`、`/courses`、`/about`）之水彩背景。
- **提示詞**：
  ```text
  minimal soft watercolor wash texture background, very pale sky blue, light pastel lavender accents and airy white clouds, gentle hand-painted bleeding edges, clean aesthetic, large blank breathing space, high key lighting, calm and healing feeling, abstract, no hard lines, no text, no objects
  ```

---

### [共用]-[圖片 B]：社群分享圖（Open Graph，已採用上線）

- **版位用途**：全站 `og:image`／`twitter:image`（`Layout.astro` 預設值），LINE、Facebook 等分享預覽縮圖。
- **規格**：1200×630 **JPG**（Q88、progressive；OG 圖為 WebP 規範之例外，見 DEC-091）。以 1824×960 生成後縮圖，不裁切。
- **構圖原則**：圖中不放字，「星靈織語／STARWOVEN／標語」以程式（Pillow＋粉圓體 Huninn）疊於上半部深色夜空；主體集中於中央約 630×630，以容許平台裁成正方形。
- **生圖平台**：ComfyUI Z-Image-Turbo（Steps 8 / CFG 1.0；CFG 1.0 時負面提示詞幾乎無作用，需求須寫進正面提示詞）。
- **正面提示詞（採用版）**：
  ```text
  A full-bleed watercolor illustration filling the entire frame edge to edge, with no borders, no margins and no white space. A calm deep indigo and midnight purple night sky with soft, uneven hand-painted watercolor texture. Soft lavender and moonlight blue watercolor cloud banks rest on the left and right sides at middle height, reaching gently toward the inner third of the image and thinning into faint wisps near the center. Two or three long, thin, flowing golden threads weave in and out of the clouds like loose silk strands, drifting horizontally from both sides toward the middle, their glowing tips fading softly just below the center of the image. The central area stays calm, dark and open, suitable for title text, with only very faint tiny stars. Many small twinkling four-pointed stars and fine star dust are scattered across the upper sky and around the clouds on both sides. The composition is balanced but not mirrored, the left and right sides look naturally different. The sky is flat and open with no swirling shapes. Serene, healing, mystical, elegant mood, high resolution.
  ```
- **經驗紀錄**：提示詞含「banner」會使模型在畫布內再畫一條橫幅（上下白邊）；要求光暈「匯聚於中央」會畫出漩渦星系；雲層寫「middle height」會讓雲帶橫在中央，文字因此改放上半部。
- **存放檔名**：`common-b-og-image-v1.jpg`（`public/assets/` 與 `design-assets/sd-assets/`；生成原圖 `common-b-og-image-v1.png` 留存本機，git-ignored）

---

### [共用]-[圖片 C]：404 頁主視覺・迷途小星與星圖（Lost Little Star）

- **狀態**：已採用上架（2026-11-16，OpenAI Playground 生成，原圖即為透明背景）
- **版位用途**：404 頁（`src/pages/404.astro`）標題上方主視覺，顯示寬度約 224~288px；頁內常數 `imgLostStar`。
- **畫面概念**：呼應標題「這顆星星不在星圖上」——一張攤開、邊角微捲的手繪星圖，星座連線中有一處只剩淡淡虛線圓圈（星星的空位）；一顆有柔和表情的小星星浮在星圖旁，提著一盞小燈籠低頭照著星圖，像在找回自己的位置。氛圍是溫柔、好奇、帶點俏皮，**不是悲傷或迷失的孤單感**。
- **開發者設計注意**：
  1. **圖中不放任何文字與數字**：「404」由網頁文字呈現，AI 畫數字易變形。
  2. **輪廓簡單、主體集中**：顯示尺寸小，星圖與小星星各一，不要加地景、人物或多顆角色星。
  3. **星圖上的星座連線用抽象點線**，不要畫出可辨認的真實星座或黃道符號，避免被解讀成特定星座。
  4. **小星星的臉只要點點眼睛與微笑**，避免畫成卡通吉祥物或寫實五官。
  5. **畫風對齊服務插圖（服務-A~J）**：手繪水彩＋細鉛筆輪廓，去背後於淺色水彩底與深色夜空底都要好看。
- **色彩規格**：星圖紙張用米白帶淡月光藍（`#8FB8E8`）暈染、靛藍細線（`#2E2A4F`）勾勒星座；小星星與燈籠光用暖柔星金（`#FCE794`）；點綴淡紫星塵。純白底、去背透明 WebP，支援深淺色雙主題。
- **OpenAI（GPT Image）／Gemini 提示詞**：
  ```text
  A gentle, whimsical hand-drawn watercolor illustration for a "page not found" screen of a spiritual astrology studio. An open, slightly worn hand-drawn star chart (a sheet of paper with softly curled corners) lies at a gentle angle. On the chart, delicate dotted constellation lines connect small stars, but one spot in the pattern is empty, marked only by a faint dashed circle where a star should be. Beside the chart, a small glowing five-pointed star with a tiny, sweet face (just two dot eyes and a soft smile) floats in the air, holding a little lantern and leaning in curiously to look at the empty spot, as if searching for its place in the sky. The mood is tender, curious and slightly playful, not sad or lonely. A few tiny golden stardust sparkles drift around the star. Simple, clean composition with one star chart and one little star only, readable at small sizes. Hand-painted watercolor wash with soft bleeding edges and delicate pencil contour lines. Color palette: cream paper tinted with pale moonlight blue, fine deep indigo constellation lines, warm soft gold glow for the star and lantern, a hint of pastel lavender. Absolutely no text, no letters, no numbers anywhere in the image. Isolated on a pure, clean solid white background with no shadow and no ground plane, suitable for transparent background cutout. Square 1:1 composition with generous margins around the subject.
  ```
- **負面提示詞（支援時使用；不支援者已寫入正面提示詞）**：
  ```text
  text, letters, numbers, 404, words, watermark, signature, real constellation, zodiac symbols, multiple stars with faces, human figure, hands, landscape, ground, scenery, dark background, night sky background, complex background, sad expression, crying, mascot cartoon, 3d render, realistic photo, heavy bloom, smoke, low quality, blurry, deformed, noise, jpeg artifacts, overexposed, dirty texture, modern tech
  ```
- **後製紀錄**：原圖 1254×1254 透明 PNG，免去背。燈籠外圍半透明白色光暈在深色底上呈白霧，改以程式移除（自燈籠外緣連通之近白像素）並於燈籠後方疊星金 `#FCE794` 徑向漸層光；裁去四周透明邊（留 24px）為 1132×1147 / WebP Q85。
- **經驗紀錄**：GPT Image 會在發光物周圍畫白色光暈，去背後只在淺底看不出來；重抽時可在提示詞補「The lantern's warm light stays inside and right around the lantern as a small golden glow, with no white halo or white haze around it.」
- **存放檔名**：`common-c-lost-star-v1.webp`（`public/assets/` 與 `design-assets/sd-assets/`）

---

### [頁尾]-[圖片 A~D]：聯絡我們 官方社群與賣場 QR Code（4張）

- **版位用途**：全站頁尾「聯絡我們」區塊之官方條碼
- **規格建議**：正方形 PNG，純白底色帶邊界安全距離（Quiet zone），保證手機相機與掃描器秒讀。
- **對應編號與檔案**：
  - `[頁尾]-[圖片 A]`：Line ID `starwoven` QR Code (`footer-qr-line.png`)
  - `[頁尾]-[圖片 B]`：Instagram `starwoven2026` QR Code (`footer-qr-instagram.png`)
  - `[頁尾]-[圖片 C]`：Line 社群 `星靈織語` QR Code (`footer-qr-community.png`)
  - `[頁尾]-[圖片 D]`：iOpen Mall `星靈選物` QR Code (`footer-qr-iopenmall.png`)
- **備註**：已從 Canva 高清實測截圖精準提取裁切，並加上安全空白邊界；前端同時封裝超連結，手機訪客點擊可直達 App 或網頁。

---

### [專欄]-[圖片 A~E]：星靈專欄 5 大深度專文情境水彩插圖（5張，已採用上線）

- **版位用途**：星靈專欄列表頁（`/blog`，16:10 寬幅卡片）與文章詳情內頁（`/blog/[slug]`，16:9 / 21:9 頂部編輯部橫幅）
- **規格規格**：1344 × 768（SDXL 標準寬幅，比例 1.75:1，滿版手繪水彩風格無須去背）
- **對應編號與檔案**：
  - `[專欄]-[圖片 A]`：光與阿卡西紀錄精選專文插圖（生命之書、天國金色光柱與命運星塵）(`blog-a-akashic-light-v1.webp`)
  - `[專欄]-[圖片 B]`：初探阿卡西紀錄專文插圖（靈魂藍圖神聖幾何、星辰之門與以太圖書館）(`blog-b-akashic-intro-v1.webp`)
  - `[專欄]-[圖片 C]`：臼井靈氣與七脈輪專文插圖（冥想人體光影輪廓、七脈輪彩虹能量光球升騰）(`blog-c-reiki-chakras-v1.webp`)
  - `[專欄]-[圖片 D]`：日常能量急救包專文插圖（雙手捧托翡翠綠與粉金能量光、晨光與居家靜心）(`blog-d-reiki-healing-v1.webp`)
  - `[專欄]-[圖片 E]`：塔羅牌心靈之鏡專文插圖（古典靈性鏡面、水彩倒映星盤與星星牌光暈）(`blog-e-tarot-mirror-v1.webp`)
- **備註**：全部採用 ComfyUI Z-Image-Turbo / SDXL 生成，經專案標準流程壓縮為高品質 WebP（品質 85，跳過去背保留滿版水彩 wash），正式部署於 `public/assets/` 與文章 Markdown frontmatter。

---

## 六、生成紀錄（Generation Log）

| 編號 | 素材名稱 | 日期 | 平台 / 模型 | 提示詞（摘要） | 種子碼 (Seed) | 評選結果 | 後製方式 | 存放檔名 |
|---|---|---|---|---|---|---|---|---|
| `首頁-A` | 塔羅牌・世界牌 (v1) | 2026-09-30 | ComfyUI (Z-Image-Turbo) | 舞者花環四大神獸白線 | 756252877462802 | 淘汰 (備查) | 移至 rejected | `home-a-tarot-world-v1.webp` |
| `首頁-A` | 塔羅牌・世界牌 (v2) | 2026-09-30 | ComfyUI (Z-Image-Turbo) | 彩虹漸層舞者花環四大神獸 | 115754867374705 | 淘汰 (備查) | 移至 rejected | `home-a-tarot-world-v2.webp` |
| `首頁-A` | 塔羅牌・世界牌 (v3) | 2026-09-30 | ComfyUI (Z-Image-Turbo) | 飽和彩虹光暈舞者花環神獸 | 1055348331508342 | 採用上架 | 轉 WebP Q85 | `home-a-tarot-world-v3.webp` |
| `首頁-A` | 命運之輪 (v1) | 2026-10-08 | ComfyUI | 圓形天體命運之輪星盤白線 | 464187154494867 | 採用上架 | 轉 WebP Q85 (保留背景) | `home-a-wheel-of-fortune-v1.webp` |
| `首頁-A` | 光之編織・星靈織語 (v1) | 2026-10-08 | ComfyUI | 玫瑰粉晶雙手編織心形星團絲線 | 475590790854527 | 已遷入 CMS（2026-12-31，`public/assets/` 舊檔已刪除；正本在 `starwoven-content/home-slides/images/`） | 轉 WebP Q85 (保留背景) | `home-a-star-weaver-v1.webp` |
| `首頁-B` | 十二星座星盤輪盤 | 2026-09-30 | ComfyUI (Z-Image-Turbo) | 3D透視十二星座星盤彩虹光 | 885617653962545 | 採用上架 | 轉 WebP Q85 (1:1) | `home-b-zodiac-wheel-v1.webp` |
| `首頁-B` | 天體星盤儀與黃金星輪 (v1) | 2026-10-08 | ComfyUI | 天體星盤儀渾天儀日月同心星環金框 | 265829913854434 | 採用上架 | 轉 WebP Q85 (保留背景) | `home-b-celestial-astrolabe-v1.webp` |
| `首頁-C` | 命理諮詢・行星星環 | 2026-09-30 | ComfyUI (Z-Image-Turbo) | 土星造型手繪細線條星芒 | 992106538623070 | 採用上架 | 去背 + 轉 WebP | `home-c-planet-stars-v1.webp` |
| `首頁-D` | 課程學習・筆記本筆 | 2026-09-30 | ComfyUI (Z-Image-Turbo) | 翻開手帳筆記本與筆星芒 | 808022016837652 | 採用上架 | 去背 + 轉 WebP | `home-d-open-book-v1.webp` |
| `首頁-E` | 實體活動・三人社群 | 2026-09-30 | ComfyUI (Z-Image-Turbo) | 靈性夥伴圍坐聚會手繪星芒 | 1004066584927966 | 採用上架 | 去背 + 轉 WebP | `home-e-community-trio-v1.webp` |
| `首頁-F` | 靈氣調頻・雙手能量 | 2026-09-30 | ComfyUI (Z-Image-Turbo) | 雙手托起能量光芒手繪 | 244399405058717 | 採用上架 | 去背 + 轉 WebP | `home-f-reiki-hands-v1.webp` |
| `首頁-G` | 週一 阿卡西課照 | 2026-10-02 | 業主實拍 | 實體活動現場照片 | - | 採用上架 | 16:10 裁切 + 轉 WebP Q85 (共用 `課程-A`；2026-11-30 課表調至週四) | `courses-a-akashic-v1.webp` |
| `首頁-H` | 週二 占星班照 | 2026-10-02 | 業主實拍 | 實體活動現場照片 | - | 採用上架 | 16:10 裁切 + 轉 WebP Q85 (共用 `課程-B`) | `courses-b-astrology-v1.webp` |
| `首頁-I` | 週三 偉特團練照 | 2026-10-02 | 業主實拍 | 實體活動現場照片 | - | 採用上架 | 16:10 裁切 + 轉 WebP Q85 (共用 `課程-C`) | `courses-c-waite-v1.webp` |
| `首頁-J` | 週四 靈氣團練照 | 2026-10-02 | 業主實拍 | 實體活動現場照片 | - | 採用上架 | 16:10 裁切 + 轉 WebP Q85 (共用 `課程-D`；2026-11-30 課表調至週一) | `courses-d-reiki-v1.webp` |
| `首頁-K` | 週五 托特塔羅照 | 2026-10-02 | 業主實拍 | 實體活動現場照片 | - | 採用上架 | 16:10 裁切 + 轉 WebP Q85 (共用 `課程-E`) | `courses-e-thoth-v1.webp` |
| `首頁-L` | 週六 生命靈數照 | 2026-10-02 | 業主實拍 | 實體活動現場照片 | - | 停用（2026-11-30） | 16:10 裁切 + 轉 WebP Q85 (共用 `課程-F`；原週六課程暫時取消，課程卡已自 `/courses` 移除) | `courses-f-numerology-v1.webp` |
| `課程-A` | 週一 阿卡西課照 | 2026-10-02 | 業主實拍 | 實體活動現場照片 | - | 採用上架 | 16:10 裁切 (居中偏下) + WebP Q85（2026-11-30 調至週四） | `courses-a-akashic-v1.webp` |
| `課程-B` | 週二 占星班照 | 2026-10-02 | 業主實拍 | 實體活動現場照片 | - | 採用上架 | 16:10 裁切 (960×600) + WebP Q85 | `courses-b-astrology-v1.webp` |
| `課程-C` | 週三 偉特團練照 | 2026-10-02 | 業主實拍 | 實體活動現場照片 | - | 採用上架 | 16:10 裁切 (960×600) + WebP Q85 | `courses-c-waite-v1.webp` |
| `課程-D` | 週四 靈氣團練照 | 2026-10-02 | 業主實拍 | 實體活動現場照片 | - | 採用上架 | 16:10 裁切 (居中) + WebP Q85（2026-11-30 調至週一） | `courses-d-reiki-v1.webp` |
| `課程-E` | 週五 托特塔羅照 | 2026-10-02 | 業主實拍 | 實體活動現場照片 | - | 採用上架 | 16:10 裁切 (960×600) + WebP Q85 | `courses-e-thoth-v1.webp` |
| `課程-F` | 週六 生命靈數照 | 2026-10-02 | 業主實拍 | 實體活動現場照片 | - | 停用（2026-11-30） | 16:10 裁切 (居中皮皮) + WebP Q85（原週六課程暫時取消，課程卡已自 `/courses` 移除） | `courses-f-numerology-v1.webp` |
| `課程-G` | 命理交流會現場照 | 2026-10-02 | 業主實拍 | 實體活動現場照片 | - | 採用上架 | 正方形 1:1 裁切 (600×600) + WebP Q85 | `courses-g-meetup-v1.webp` |
| `課程-L` | 占卜交流會現場照 | 2026-12-08 | 業主實拍 | 實體活動現場照片 (占卜交流會.jpg) | - | 採用上架 | 正方形 1:1 ROI 裁切 (600×600，59.0 KB) + WebP Q85 | `courses-l-meetup-divination-v1.webp` |
| `首頁-M` | 若然 現場照 | 2026-10-02 | 業主指示 | 首頁命理師區塊已移除 | - | 取消 | 集中於關於我們 | `(併入 關於-B)` |
| `首頁-N` | 皮皮 現場照 | 2026-10-02 | 業主指示 | 首頁命理師區塊已移除 | - | 取消 | 集中於關於我們 | `(併入 關於-C)` |
| `首頁-O` | 達心 現場照 | 2026-10-02 | 業主指示 | 首頁命理師區塊已移除 | - | 取消 | 集中於關於我們 | `(併入 關於-D)` |
| `首頁-P` | 深靛藍星空背景 | 2026-09-22 | ComfyUI | 深靛藍暗紫星塵留白底圖 | | 待生成 | 壓至1MB內 | `home-p-bg-stars-v1.png` |
| `服務-A` | 塔羅占卜 (v1) | 2026-09-30 | ComfyUI (Z-Image-Turbo) | 神秘紫金雙塔羅牌粉晶光芒 | 588777160954832 | 採用上架 | 去背 + 轉 WebP | `services-a-tarot-v1.webp` |
| `服務-B` | 星盤解析 (v1) | 2026-09-30 | ComfyUI (Z-Image-Turbo) | 金色天體同心星盤水彩星雲 | 283886040671793 | 採用上架 | 精密圓形抗鋸齒去背 + WebP Q85 | `services-b-astrology-v1.webp` |
| `服務-C` | 生命靈數 (v1) | 2026-09-30 | ComfyUI (Z-Image-Turbo) | 神聖幾何九芒星靈數水彩光芒 | 229167127995660 | 採用上架 | 去背 + 轉 WebP | `services-c-numerology-v1.webp` |
| `服務-D` | 八字命理 (v1) | 2026-09-30 | ComfyUI (Z-Image-Turbo) | 東方水墨水彩太極陰陽五行流轉 | 753048023136719 | 採用上架 | 去背 + 轉 WebP | `services-d-bazi-v1.webp` |
| `服務-E` | 靈氣調頻 (v1) | 2026-09-30 | ComfyUI (Z-Image-Turbo) | 雙手捧托七脈輪彩虹能量光暈 | 950154034724132 | 採用上架 | 去背 + 轉 WebP | `services-e-reiki-v1.webp` |
| `服務-F` | 阿卡西紀錄 (v1) | 2026-09-30 | ComfyUI (Z-Image-Turbo) | 靈魂生命之樹金葉星塵水彩 | 877470136253271 | 採用上架 | 去背 + 轉 WebP | `services-f-akashic-v1.webp` |
| `服務-H` | 天使靈氣 (v1) | 2026-11-13 | ComfyUI (Z-Image-Turbo) | 暖金髮象牙白袍半身天使合掌祈禱 | 416420314841581 | 採用上架 | 去背（光環內圈清理）+ WebP Q85 | `services-h-angel-reiki-v1.webp` |
| `服務-I` | 亢達里尼靈氣 (v1) | 2026-11-13 | ComfyUI (Z-Image-Turbo) | 薄荷翡翠綠光蛇盤繞金光柱與粉蓮花 | 202100658325472 | 採用上架 | 去背 + WebP Q85 | `services-i-kundalini-reiki-v1.webp` |
| `服務-J` | 靈擺調頻 (v1) | 2026-11-13 | ComfyUI (Z-Image-Turbo) | 雙指銀鏈雙尖紫水晶柱與弧形金光 | 44320477463172 | 採用上架 | 去背（弧形金光與星芒補回）+ WebP Q85 | `services-j-pendulum-v1.webp` |
| `服務-K` | 脈輪檢測 (v1) | 2026-12-04 | ComfyUI (Flux.3 Klein Distilled T2I) | 冥想人形七輪與金色同心光環水彩 | 773207160479962 | 採用上架 | 去背（金色光環與星點補回、陰影清理）+ WebP Q85 | `services-k-chakra-v1.webp` |
| `關於-A` | 品牌故事氛圍插圖 (v1) | 2026-10-09 | 業主提供 (Canva) | 手繪全彩命理師團隊群像與星光織語 | - | 已被 v2 取代 | 轉 WebP Q85 (保留背景) | `about-a-brand-story-v1.webp` |
| `關於-A` | 品牌故事氛圍插圖 (v2) | 2026-12-08 | 業主提供 (AI 繪圖) | 星空拱門下夥伴與貓狗圍坐「抱團取暖・知識傳承」 | - | 採用上架 | 轉 WebP Q85 (1103×1426，376.6 KB，保留原比例) | `about-a-brand-story-v2.webp` |
| `關於-B` | 若然 創辦人形象照 | 2026-10-02 | 業主實拍 | 創辦人個人頭像 | - | 採用上架 | EXIF校正 + 轉 WebP Q85 | `about-b-founder-yien-v1.webp` |
| `關於-C` | 皮皮 創辦人形象照 | 2026-10-02 | 業主實拍 | 創辦人個人頭像 | - | 採用上架 | EXIF校正 + 轉 WebP Q85 | `about-c-founder-pipi-v1.webp` |
| `關於-D` | 達達 夥伴形象照 | 2026-10-02 | 業主實拍 | 夥伴個人頭像 | - | 採用上架 | EXIF校正 + 轉 WebP Q85 | `about-d-member-daxin-v1.webp` |
| `關於-E` | 學長 夥伴形象照 | 2026-10-02 | 業主實拍 | 夥伴個人頭像 | - | 採用上架 | 縮放800px + 轉 WebP Q85 | `about-e-member-xiaoyu-v1.webp` |
| `關於-F` | 悠悠 夥伴形象照 | 2026-10-02 | 業主實拍 | 夥伴個人頭像 | - | 採用上架 | EXIF校正 + 轉 WebP Q85 | `about-f-member-youyou-v1.webp` |
| `關於-G` | 姆姆 夥伴形象照 | 2026-10-04 | 業主實拍 | 夥伴個人頭像 (姆姆.jpg) | - | 採用上架 | EXIF校正 + ROI 正中裁切 + 轉 WebP Q85 | `about-g-member-mumu-v1.webp` |
| `關於-H` | 月月 夥伴形象照 | 2026-10-02 | 業主實拍 | 夥伴個人頭像 (月月.png) | - | 採用上架 | EXIF校正 + 轉 WebP Q85 | `about-h-member-linyue-v1.webp` |
| `關於-I` | 白白 夥伴形象照 | 2026-10-02 | 業主實拍 | 夥伴個人頭像 | - | 採用上架 | EXIF校正 + 轉 WebP Q85 | `about-i-member-baibai-v1.webp` |
| `關於-J` | Migo 夥伴形象照 | 2026-10-02 | 業主實拍 | 夥伴個人頭像 | - | 採用上架 | EXIF校正 + 轉 WebP Q85 | `about-j-member-migo-v1.webp` |
| `關於-K` | 古古 夥伴形象照 | 2026-10-02 | 業主實拍 | 夥伴個人頭像 | - | 採用上架 | EXIF校正 + 轉 WebP Q85 | `about-k-member-gugu-v1.webp` |
| `關於-L` | 黎夢 夥伴形象照 | 2026-10-02 | 業主實拍 | 夥伴個人頭像 | - | 採用上架 | 縮放800px + 轉 WebP Q85 | `about-l-member-limeng-v1.webp` |
| `共用-A` | 內頁淺藍水彩底圖 | 2026-09-22 | ComfyUI | 淡天藍水彩暈染雲朵 | | 待生成 | 裁切調色 | `common-a-watercolor-bg-v1.png` |
| `頁尾-A` | Line ID 條碼 | 2026-09-22 | 實體擷圖 | 官方 LINE 條碼 | - | 採用 | 安全留白 | `footer-qr-line.png` |
| `頁尾-B` | Instagram 條碼 | 2026-09-22 | 實體擷圖 | 官方 IG 條碼 | - | 採用 | 安全留白 | `footer-qr-instagram.png` |
| `頁尾-C` | Line 社群 條碼 | 2026-09-22 | 實體擷圖 | 官方社群條碼 | - | 採用 | 安全留白 | `footer-qr-community.png` |
| `頁尾-D` | iOpen Mall 條碼 | 2026-09-22 | 實體擷圖 | 7-11 賣場條碼 | - | 採用 | 安全留白 | `footer-qr-iopenmall.png` |
| `專欄-A` | 光與阿卡西精選 (v1) | 2026-09-30 | ComfyUI (Z-Image-Turbo) | 生命之書天國光柱命運絲線水彩 | 6131051543551 | 採用上架 | 轉 WebP Q85 (保留背景) | `blog-a-akashic-light-v1.webp` |
| `專欄-B` | 初探阿卡西紀錄 (v1) | 2026-09-30 | ComfyUI (Z-Image-Turbo) | 靈魂藍圖神聖幾何星辰之門水彩 | 266276422365168 | 採用上架 | 轉 WebP Q85 (保留背景) | `blog-b-akashic-intro-v1.webp` |
| `專欄-C` | 靈氣與七脈輪 (v1) | 2026-09-30 | ComfyUI (Z-Image-Turbo) | 冥想人體光影七脈輪彩虹能量 | 423006888875148 | 採用上架 | 轉 WebP Q85 (保留背景) | `blog-c-reiki-chakras-v1.webp` |
| `專欄-D` | 日常能量急救包 (v1) | 2026-09-30 | ComfyUI (Z-Image-Turbo) | 雙手捧托翡翠綠粉金能量光晨光 | 965541644548421 | 採用上架 | 轉 WebP Q85 (保留背景) | `blog-d-reiki-healing-v1.webp` |
| `專欄-E` | 塔羅心靈之鏡 (v1) | 2026-09-30 | ComfyUI (Z-Image-Turbo) | 古典靈性鏡面倒映塔羅牌星盤 | 188810271202554 | 採用上架 | 轉 WebP Q85 (保留背景) | `blog-e-tarot-mirror-v1.webp` |
| `公告-202610-A` | 聖誕節交換禮物週年慶 (v1) | 2026-10-09 | Canva | 聖誕樹禮物塔羅牌週年慶活動海報 | - | 已下架（2026-12-08，實體檔保留） | 轉 WebP Q85 (896×1152) | `home-announcement-202610-christmas-v1.webp` |
| `公告-202610-B` | 星靈實習生招募 (v1) | 2026-10-09 | Canva | 星空月亮以技能換技能培訓招募海報 | - | 已下架（2026-12-08，實體檔保留） | 轉 WebP Q85 (896×1152) | `home-announcement-202610-intern-v1.webp` |
| `公告-202611-A` | 2026 年底市集預告 (v1) | 2026-11-08 | 業主提供 | 夜空水晶塔羅四市集場次與服務項目海報 | - | 已下架（2026-12-08，實體檔保留） | 轉 WebP Q85 (825×1024，原尺寸) | `home-announcement-202611-market-v1.webp` |
| `公告-202611-B` | 年度流年塔羅 (v1) | 2026-11-08 | 業主提供 | 太陽牌粉紫星空年度報告內容與費用海報 | - | 已遷入 CMS（2026-12-31，`public/assets/` 舊檔已刪除；正本在 `starwoven-content/home-slides/images/`） | 轉 WebP Q85 (1024×1536，原尺寸) | `home-announcement-202611-annual-tarot-v1.webp` |
| `公告-202611-C` | 奧剛塔手作課 (v1) | 2026-11-17 | 業主提供 | 星空紫水晶金字塔奧剛塔手作課日期費用名額海報 | - | 已遷入 CMS 並自 `public/assets/` 刪除（2026-12-31；正本在 `starwoven-content/workshops/images/`） | 轉 WebP Q85 (1122×1402，原尺寸，4:5) | `home-announcement-202611-orgonite-v1.webp` |
| `公告-202612-A` | 招募星靈夥伴 (v1) | 2026-12-08 | 業主提供 | 星空黑貓九大主題課程招募星靈夥伴海報 | - | 已遷入 CMS（2026-12-31，`public/assets/` 舊檔已刪除；正本在 `starwoven-content/home-slides/images/`） | 轉 WebP Q85 (896×1152，原尺寸，286.6 KB) | `home-announcement-202612-recruit-v1.webp` |
| `公告-202612-B` | 偉特塔羅 78 張完整系統課 (v1) | 2026-12-29 | 業主提供 | 木桌塔羅牌筆記本與黃金獵犬偉特塔羅 78 張完整系統課海報 | - | 已遷入 CMS（2026-12-31，`public/assets/` 舊檔已刪除；正本在 `starwoven-content/home-slides/images/`） | WebP 原檔 (895×1120，原尺寸，228.0 KB) | `home-announcement-202612-waite-tarot-v1.webp` |
| `共用-B` | 社群分享圖候選 00039 | 2026-11-13 | ComfyUI (Z-Image-Turbo) | 漩渦星系與金色星座連線（初版提示詞） | 974073409220626 | 淘汰：中央漩渦過亮，不利疊字 | 原圖已刪除（使用者指示，未移至 rejected） | `z-image-turbo_00039_.png` |
| `共用-B` | 社群分享圖候選 00040 | 2026-11-13 | ComfyUI (Z-Image-Turbo) | 兩側雲與燙金線、中央留空 | 958450086481488 | 淘汰：左右鏡像、偏套版 | 原圖已刪除（使用者指示，未移至 rejected） | `z-image-turbo_00040_.png` |
| `共用-B` | 社群分享圖候選 00041 | 2026-11-13 | ComfyUI (Z-Image-Turbo) | 同上 | 85263663017668 | 淘汰：上下白邊（提示詞 banner 所致） | 原圖已刪除（使用者指示，未移至 rejected） | `z-image-turbo_00041_.png` |
| `共用-B` | 社群分享圖候選 00042 | 2026-11-13 | ComfyUI (Z-Image-Turbo) | 雲層與上揚金線 | 539808056558190 | 淘汰：亮星壓到標語 | 原圖已刪除（使用者指示，未移至 rejected） | `z-image-turbo_00042_.png` |
| `共用-B` | 社群分享圖候選 00043 | 2026-11-13 | ComfyUI (Z-Image-Turbo) | 金線穿雲、非對稱 | 143405639927255 | 淘汰：第三輪基準，後被取代 | 原圖已刪除（使用者指示，未移至 rejected） | `z-image-turbo_00043_.png` |
| `共用-B` | 社群分享圖候選 00044 | 2026-11-13 | ComfyUI (Z-Image-Turbo) | 雲帶於中央高度＋金線穿雲 | 1072124963798572 | 淘汰：與 00051 相近 | 原圖已刪除（使用者指示，未移至 rejected） | `z-image-turbo_00044_.png` |
| `共用-B` | 社群分享圖候選 00045 | 2026-11-13 | ComfyUI (Z-Image-Turbo) | 同上 | 17859789415335 | 淘汰：雲過亮過大 | 原圖已刪除（使用者指示，未移至 rejected） | `z-image-turbo_00045_.png` |
| `共用-B` | 社群分享圖候選 00046 | 2026-11-13 | ComfyUI (Z-Image-Turbo) | 同上 | 919531332585147 | 淘汰：與 00051 相近 | 原圖已刪除（使用者指示，未移至 rejected） | `z-image-turbo_00046_.png` |
| `共用-B` | 社群分享圖候選 00047 | 2026-11-13 | ComfyUI (Z-Image-Turbo) | 同上 | 298113064375389 | 淘汰：雲過亮過大 | 原圖已刪除（使用者指示，未移至 rejected） | `z-image-turbo_00047_.png` |
| `共用-B` | 社群分享圖候選 00048 | 2026-11-13 | ComfyUI (Z-Image-Turbo) | 同上 | 721564883295122 | 淘汰：雲過亮過大 | 原圖已刪除（使用者指示，未移至 rejected） | `z-image-turbo_00048_.png` |
| `共用-B` | 社群分享圖候選 00049 | 2026-11-13 | ComfyUI (Z-Image-Turbo) | 同上，星點最多 | 422759402323167 | 淘汰：次選 | 原圖已刪除（使用者指示，未移至 rejected） | `z-image-turbo_00049_.png` |
| `共用-B` | 社群分享圖候選 00050 | 2026-11-13 | ComfyUI (Z-Image-Turbo) | 同上 | 148174810181506 | 淘汰：與 00051 相近 | 原圖已刪除（使用者指示，未移至 rejected） | `z-image-turbo_00050_.png` |
| `共用-B` | 社群分享圖 (v1) | 2026-11-13 | ComfyUI (Z-Image-Turbo) | 夜空雲帶金線自兩側交會、上半部疊粉圓體品牌字 | 932090169070292 | 採用上架 | 1824×960 縮至 1200×630＋Pillow 疊字，JPG Q88（DEC-091） | `common-b-og-image-v1.jpg` |
| `共用-C` | 404 頁迷途小星 (v1) | 2026-11-16 | OpenAI Playground（GPT Image） | 攤開星圖缺一顆星、提燈小星星找位置 | - | 採用上架 | 原生透明免去背；燈籠白暈改星金漸層光、裁邊 + WebP Q85 | `common-c-lost-star-v1.webp` |


---

## 七、素材去背與 WebP 轉換標準作業流程（AI / 開發者 SOP）

為確保後續接手的 AI 或開發者不會誤將大容量未去背的 Raw PNG 提交進 Git 或錯誤掛載，請嚴格遵守以下標準處理程序：

### 1. 工具與環境需求

專案使用 Python 與 `rembg`、`onnxruntime` 及 `Pillow` 進行自動化去背與 WebP 壓縮：

```bash
pip install rembg onnxruntime pillow
```

### 2. 專案一鍵自動化腳本 (`scripts/process_asset.py`)

專案提供標準後製工具，自動執行：
1. **去背檢查**：若為純白底 RGB 圖，自動透過 U2Net 模型高精度去背轉為透明 RGBA；若已含透明通道則智慧跳過。
2. **WebP 最佳化**：統一以 `quality=85, method=6` 進行高品質兼小體積壓縮（每張控制在 50~150 KB 內）。
3. **自動雙重歸檔**：
   - 封存存檔 $\rightarrow$ `design-assets/sd-assets/[檔名].webp`
   - 上架存檔 $\rightarrow$ `public/assets/[檔名].webp`
4. **自動解析生成履歷**：自動從 ComfyUI PNG 中讀取 Seed 與 Prompt，並印出可直接複製至「六、生成紀錄」的 Markdown 表格行。

#### 指令範例：

```bash
# 單張素材後製處理
python scripts/process_asset.py --input design-assets/sd-assets/z-image-turbo_00014_.png --output services-a-tarot-v1.webp --code 服務-A --name "塔羅占卜 (v1)"

# 若外部已完成手工去背（跳過去背直接轉 WebP）：
python scripts/process_asset.py --input design-assets/sd-assets/custom-image.png --output home-a-tarot-world-v3.webp --skip-rembg
```

### 3. Git 版控安全守則

- **禁止提交 Raw PNG**：未經壓縮的原始 PNG（通常 > 1MB）禁止進入 Git 版本庫，`.gitignore` 已設定 `design-assets/sd-assets/*.png` 自動排除。
- **僅提交 WebP**：Git 僅追蹤 `*.webp` 檔案，確保 Repository 體積輕巧、頁面載入秒開。
- **前端引用規範**：Astro 頁面統一由 `/assets/[檔名].webp` 引用（對應 `public/assets/` 目錄）。
