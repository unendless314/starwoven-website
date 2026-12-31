/**
 * 影片頁「星靈放映室」（`/videos`）的純函式模組
 * （規格書 `docs/specs/videos-plan.md`、`docs/specs/home-videos-cms-plan.md` 第六節）。
 *
 * 職責：提供後台與建置共用的三格式 YouTube 網址 pattern、解析網址並自動分區
 * （`/shorts/` → 短影音；`watch?v=`、`youtu.be/` → 完整影片）、
 * 依發布日期由新到舊排序、正規化自由標籤、組裝封面與播放器網址。
 * 本模組不碰頁面與樣式；不設直式／橫式、排序、固定分類欄位。
 *
 * Shorts 辨識直接重用 `src/lib/courses/youtube-id.ts` 的 `parseYoutubeId`
 * （該檔不修改，維持與後台 pattern 同一條規則）；長片網址解析在此另寫。
 */
// 匯入路徑刻意寫出 `.ts` 副檔名：`scripts/test-videos.mjs` 以 Node 原生型別剝離直接載入本檔，
// Node 的 ESM 解析不會自動補副檔名（寫成無副檔名會讓離線測試載入失敗）。
import { parseYoutubeId } from '../courses/youtube-id.ts';

/** 影片種類：`long` = 完整影片（16:9）、`short` = 短影音（9:16） */
export type VideoKind = 'long' | 'short';

/** 頁面資料陣列的單筆影片欄位（對齊日後 CMS collection，不含直式／橫式、排序與固定分類） */
export interface VideoItem {
  /** 影片標題 */
  title: string;
  /** YouTube 完整網址；用來取影片編號並自動分區 */
  url: string;
  /** 發布日期（`YYYY-MM-DD`）；兩區皆依此由新到舊排序 */
  publishedAt: string;
  /** 簡介（選填；只顯示於完整影片區） */
  description?: string;
  /** 自由標籤（選填；顯示前須正規化） */
  tags?: readonly string[];
}

/** 解析後的影片資料：原始欄位＋影片編號、種類、封面與播放器網址、正規化標籤 */
export interface ResolvedVideo extends VideoItem {
  /** 11 碼影片編號 */
  id: string;
  /** 依網址自動判定的種類 */
  kind: VideoKind;
  /** 點擊後載入的播放器網址（隱私增強網域；一律從頭播放，不帶起始時間） */
  embedUrl: string;
  /** 封面主圖網址 */
  primaryCoverUrl: string;
  /** 封面載入失敗時的降級網址 */
  fallbackCoverUrl: string;
  /** 正規化後的標籤（去前後空白、丟空字串、去重保序） */
  normalizedTags: string[];
}

/** 解析後的網址結果 */
export interface ParsedVideoUrl {
  /** 11 碼影片編號 */
  id: string;
  /** 影片種類 */
  kind: VideoKind;
}

/** 兩區資料（皆依發布日期由新到舊排序） */
export interface VideoSections {
  /** 完整影片區（16:9） */
  longVideos: ResolvedVideo[];
  /** 短影音區（9:16） */
  shortVideos: ResolvedVideo[];
}

/** 影片編號規則：與 `src/lib/courses/youtube-id.ts` 同（11 碼英數、底線、連字號） */
const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

/**
 * 後台與建置共用的 YouTube 三格式網址正規式本體（不含斜線與旗標）：
 * 接受 `/shorts/`、`watch?v=`、`youtu.be/`；不加 `i` 旗標（與 `parseVideoUrl` 對 `/watch` 與參數 `v` 區分大小寫一致）。
 * `scripts/test-videos.mjs` 與 `scripts/test-content-videos.mjs` 會與 `public/admin/config.yml` 逐字比對。
 */
export const VIDEO_URL_SOURCE = String.raw`^https://(?:(?:www\.|m\.)?youtube\.com/(?:shorts/[A-Za-z0-9_-]{11}/?(?:[?#][^\s]*)?|watch\?(?:(?!v=)[^#&=%]*=[^#&]*&)*v=[A-Za-z0-9_-]{11}(?:&[^#]*)?(?:#[^\s]*)?)|(?:www\.)?youtu\.be/[A-Za-z0-9_-]{11}/?(?:[?#][^\s]*)?)$`;

/** 與後台 pattern 同一條正規式（無旗標，flags 為空字串） */
export const VIDEO_URL_PATTERN = new RegExp(VIDEO_URL_SOURCE);

/** 後台與建置共用同一句錯誤訊息 */
export const VIDEO_URL_HINT =
  '只接受 YouTube 完整影片網址（https://www.youtube.com/watch?v=… 或 https://youtu.be/…）與 Shorts 網址（https://www.youtube.com/shorts/…）';

/** 接受完整影片網址的 YouTube 主機 */
const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com']);

/** 接受完整影片網址的 youtu.be 主機 */
const YOUTU_BE_HOSTS = new Set(['youtu.be', 'www.youtu.be']);

/** 封面圖主機（YouTube 縮圖） */
const THUMBNAIL_BASE = 'https://i.ytimg.com/vi';

/** 播放器主機（隱私增強網域） */
const EMBED_BASE = 'https://www.youtube-nocookie.com/embed';

/** 網址不支援時拋出的錯誤：訊息須指出是哪一筆資料（標題與網址），避免影片靜默消失 */
export class UnsupportedVideoUrlError extends Error {
  /** 該筆資料的標題 */
  readonly title: string;
  /** 該筆資料的網址 */
  readonly url: string;

  constructor(title: string, url: string) {
    super(
      `影片網址不支援：「${title}」（${url}）。只接受 YouTube 完整影片網址（https://www.youtube.com/watch?v=<11碼> 或 https://youtu.be/<11碼>）與 Shorts 網址（https://www.youtube.com/shorts/<11碼>）。`,
    );
    this.name = 'UnsupportedVideoUrlError';
    this.title = title;
    this.url = url;
  }
}

/**
 * 解析 YouTube 網址並判定種類：
 * - `/shorts/<11碼>` → 短影音（重用 `parseYoutubeId`，含 `www.`／`m.` 主機與大小寫變體）
 * - `watch?v=<11碼>`、`youtu.be/<11碼>` → 完整影片
 * - 其餘（`http:`、`/embed/`、`/live/`、長度或字元不符、其他主機）→ `null`
 *
 * 所有 query 與 hash 一律忽略（`t=` 起始時間不保留，一律從頭播放）。
 */
export function parseVideoUrl(url: string): ParsedVideoUrl | null {
  const trimmed = url.trim();

  const shortsId = parseYoutubeId(trimmed);
  if (shortsId) return { id: shortsId, kind: 'short' };

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') return null;

  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname.replace(/\/+$/, '');

  if (YOUTUBE_HOSTS.has(host)) {
    if (path !== '/watch') return null;
    const id = parsed.searchParams.get('v') ?? '';
    return VIDEO_ID_PATTERN.test(id) ? { id, kind: 'long' } : null;
  }

  if (YOUTU_BE_HOSTS.has(host)) {
    const segments = path.split('/').filter(Boolean);
    if (segments.length !== 1) return null;
    const id = segments[0];
    return VIDEO_ID_PATTERN.test(id) ? { id, kind: 'long' } : null;
  }

  return null;
}

/**
 * 正規化自由標籤：去除每個標籤前後空白、丟棄空白標籤、合併完全相同的重複標籤（維持首次出現順序）。
 * 不做同義詞合併（日後統計高頻標籤再決定固定分類）。
 */
export function normalizeTags(tags?: readonly string[]): string[] {
  if (!tags) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of tags) {
    const tag = raw.trim();
    if (!tag) continue;
    if (seen.has(tag)) continue;
    seen.add(tag);
    result.push(tag);
  }
  return result;
}

/** 組裝封面主圖與降級圖網址（短影音優先直式 `oardefault.jpg`；完整影片優先 `maxresdefault.jpg`，皆退回 `hqdefault.jpg`） */
export function buildCoverUrls(id: string, kind: VideoKind): { primaryCoverUrl: string; fallbackCoverUrl: string } {
  const primary = kind === 'short' ? `${THUMBNAIL_BASE}/${id}/oardefault.jpg` : `${THUMBNAIL_BASE}/${id}/maxresdefault.jpg`;
  return { primaryCoverUrl: primary, fallbackCoverUrl: `${THUMBNAIL_BASE}/${id}/hqdefault.jpg` };
}

/** 播放器網址（隱私增強網域＋自動播放；不帶 `t=`／`start=`，一律從頭播放） */
export function buildEmbedUrl(id: string): string {
  return `${EMBED_BASE}/${id}?autoplay=1`;
}

/** 發布日期轉為可比較的時間值（格式不合時視為最舊） */
function toTimestamp(publishedAt: string): number {
  const parsed = Date.parse(publishedAt);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * 解析全部影片資料並分成兩區：
 * - 網址不支援者於建置期直接拋錯（`UnsupportedVideoUrlError`，訊息含標題與網址），不靜默略過；
 * - 依網址自動分入完整影片／短影音，兩區各依發布日期由新到舊排序；
 * - 附帶封面主圖／降級圖、播放器網址與正規化後的標籤。
 */
export function prepareVideoSections(items: readonly VideoItem[]): VideoSections {
  const longVideos: ResolvedVideo[] = [];
  const shortVideos: ResolvedVideo[] = [];

  for (const item of items) {
    const parsed = parseVideoUrl(item.url);
    if (!parsed) throw new UnsupportedVideoUrlError(item.title, item.url);

    const resolved: ResolvedVideo = {
      ...item,
      id: parsed.id,
      kind: parsed.kind,
      embedUrl: buildEmbedUrl(parsed.id),
      ...buildCoverUrls(parsed.id, parsed.kind),
      normalizedTags: normalizeTags(item.tags),
    };

    if (parsed.kind === 'short') shortVideos.push(resolved);
    else longVideos.push(resolved);
  }

  const byNewestFirst = (a: ResolvedVideo, b: ResolvedVideo) => toTimestamp(b.publishedAt) - toTimestamp(a.publishedAt);
  longVideos.sort(byNewestFirst);
  shortVideos.sort(byNewestFirst);

  return { longVideos, shortVideos };
}
