# `docs/archive/` — 歷史文件歸檔區

> 歸檔日期：2026-12-06。本目錄為**凍結**區：內容不再更新，僅允許修正斷鏈與錯字。
> 需追查「當初為什麼這樣決定、根據什麼數據」時才看；**現行正本一律以
> [`../decisions.md`](../decisions.md)（決策與規則）與
> [`../content-inventory.md`](../content-inventory.md)（文案與現值）為準**。

## 歸檔原則（摘要）

1. 落點：跨文件正本 → `docs/` 根；功能／平台規格 → `docs/specs/`；照著做的手冊 → `docs/ops/`；一次性紀錄 → `docs/archive/`。
2. 歸檔判準（任一成立）：已完成的一次性事件且結論已寫入 `decisions.md` 或現行規格；已被其他文件取代；一次性驗證／選型紀錄。
3. 不再有參考價值的一次性過程（施工步驟、審查往返）直接刪除，靠 git 歷史保存；只有日後仍可能查閱的結論性紀錄才進 `archive/`。
4. 檔名一律沿用原名，不更名、不加日期後綴；節號與項號永不重編。
5. `archive/` 凍結，不再修改（修正斷鏈與錯字除外）；搬移或刪節須在同一 commit 更新所有引用。

## 索引

| 檔案 | 歸檔原因 | 歸檔日期 |
| --- | --- | --- |
| [`spec.md`](spec.md) | 原 Demo 規格書（多節已被 `decisions.md` 取代），僅作歷史基準 | 2026-12-06 |
| [`development-roadmap.md`](development-roadmap.md) | Phase 0～4 規劃（各階段皆已完成，歷史由 git 保存） | 2026-12-06 |
| [`phase0-answers.md`](phase0-answers.md) | Phase 0 問答紀錄（結論已寫入 `decisions.md`） | 2026-12-06 |
| [`cms-validation-2026-11.md`](cms-validation-2026-11.md) | CMS 選型之一次性技術驗證證據（規格以 CMS 規格書為準） | 2026-12-06 |
| [`gacha-plan-rejected-options.md`](gacha-plan-rejected-options.md) | 星靈扭蛋「已評估、暫不採用之方案」（原 `docs/specs/gacha-plan.md` 第九節；供日後有人重提同一方案時查考） | 2026-12-06 |
