/**
 * YouTube Shorts 網址解析（`/courses` 主題工作坊；CMS 規格書第五節第 2 小節）。
 *
 * 只接受 Shorts 直式網址：`https://`（可含 `www.` 或 `m.`）＋ `youtube.com/shorts/`＋11 碼影片編號。
 * `watch?v=`、`youtu.be`、`/embed/`、`/live/` 一律拒絕；編號大小寫照原樣（不先轉小寫）。
 *
 * 本檔的正規式本體必須與 `public/admin/config.yml` 的 `media.url` pattern 字串完全相同
 * （後台用同一條規則擋存檔，本檔用同一條規則在建置時擋壞資料）；
 * `scripts/test-content-safety.mjs` 會比對兩者的 source 與 flags，對不上即測試失敗。
 */

/** 正規式本體（不含斜線與旗標），供 `public/admin/config.yml` 的 pattern 字串逐字比對 */
export const YOUTUBE_SHORTS_SOURCE = String.raw`^https://(?:www\.|m\.)?youtube\.com/shorts/([A-Za-z0-9_-]{11})/?(?:[?#][^\s]*)?$`;

/** 與後台 pattern 同一條本體；旗標 `i` 只影響主機與路徑大小寫 */
export const YOUTUBE_SHORTS_PATTERN = new RegExp(YOUTUBE_SHORTS_SOURCE, 'i');

/** 後台與建置共用同一句錯誤訊息 */
export const YOUTUBE_SHORTS_HINT =
  '只接受 YouTube Shorts 網址（https、youtube.com/shorts/、11 碼）。watch 與 youtu.be 不接受';

/** 取出 Shorts 影片編號（11 碼）；不是 Shorts 網址回傳 null */
export function parseYoutubeId(url: string): string | null {
  const matched = YOUTUBE_SHORTS_PATTERN.exec(url.trim());
  return matched?.[1] ?? null;
}
