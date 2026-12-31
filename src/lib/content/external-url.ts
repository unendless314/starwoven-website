/**
 * CMS 一般外部連結驗證（首頁輪播海報與星靈出攤共用；home-videos-cms-plan 第二節第 4 點）。
 *
 * 只接受以 https:// 或 http:// 開頭的完整網址；拒絕 javascript:、data:、無協定或相對路徑。
 * 本檔的正規式本體必須與 public/admin/config.yml 的 pattern 字串一致，
 * scripts/test-content-home.mjs 會比對兩者的 source 與 flags。
 */

/** 正規式本體（不含斜線與旗標），供 public/admin/config.yml 的 pattern 字串逐字比對 */
export const EXTERNAL_URL_SOURCE = String.raw`^https?://[^\s/?#]+(?:[/?#][^\s]*)?$`;

/** 與後台 pattern 同一條本體；旗標 i 允許協定與網域大小寫 */
export const EXTERNAL_URL_PATTERN = new RegExp(EXTERNAL_URL_SOURCE, 'i');

/** 後台與建置共用同一句錯誤訊息 */
export const EXTERNAL_URL_HINT = '只接受以 https:// 或 http:// 開頭的完整網址';

/** 驗證字串是否為合法的 http(s) 外部網址 */
export function isValidExternalUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!EXTERNAL_URL_PATTERN.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}
