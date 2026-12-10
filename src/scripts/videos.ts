// ==========================================
// 影片頁「星靈放映室」互動邏輯（規格書 docs/specs/videos-plan.md 第二節第 5 小節）
// - 初始只輸出封面圖，不預先載入 YouTube <iframe>；點擊封面才在原地載入 nocookie 播放器
//   （https://www.youtube-nocookie.com/embed/<id>?autoplay=1；網址的 t= 一律忽略、從頭播放）
// - 封面降級：YouTube 缺圖會回 HTTP 404 但主體是 120×90 的 JPEG，瀏覽器觸發 load 而非 error，
//   故同時處理 load（naturalWidth 1～120 視為佔位圖）與 error，並補查腳本掛載前已載入完成的圖
// - 降級前先標記 data-fallback-applied，避免降級圖也是佔位圖時造成無窮迴圈
// - 點擊另一支影片時不停止或還原先前已載入的播放器（規格書第二節第 5 小節）
// ==========================================

/** 佔位圖的寬度上限：YouTube 缺圖回傳的 120×90 JPEG */
const PLACEHOLDER_MAX_WIDTH = 120;

/** 播放器 iframe 的權限與來源政策（比照 src/components/courses/workshop-section.astro） */
const IFRAME_ALLOW =
  'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
const IFRAME_REFERRER_POLICY = 'strict-origin-when-cross-origin';

/** 封面圖：載入完成且寬度不超過 120px → 視為 YouTube 的缺圖佔位圖 */
function isPlaceholderImage(img: HTMLImageElement): boolean {
  return img.naturalWidth > 0 && img.naturalWidth <= PLACEHOLDER_MAX_WIDTH;
}

/** 套用降級封面（先標記再換 src，避免降級圖也是佔位圖時無限迴圈） */
function applyFallbackCover(img: HTMLImageElement): void {
  if (img.dataset.fallbackApplied === '1') return;
  const fallback = img.dataset.fallbackSrc;
  if (!fallback) return;
  img.dataset.fallbackApplied = '1';
  img.src = fallback;
}

document.querySelectorAll<HTMLImageElement>('[data-video-cover]').forEach((img) => {
  img.addEventListener('load', () => {
    if (isPlaceholderImage(img)) applyFallbackCover(img);
  });
  img.addEventListener('error', () => applyFallbackCover(img));
  // 腳本掛載前圖片可能已載入完成（或已失敗）：初始化時補查一次
  if (img.complete && (img.naturalWidth === 0 || img.naturalWidth <= PLACEHOLDER_MAX_WIDTH)) {
    applyFallbackCover(img);
  }
});

document.querySelectorAll<HTMLElement>('[data-video-trigger]').forEach((trigger) => {
  trigger.addEventListener('click', () => {
    const src = trigger.dataset.videoEmbed;
    if (!src) return;

    const iframe = document.createElement('iframe');
    iframe.src = src;
    iframe.title = trigger.dataset.videoTitle || '影片播放器';
    iframe.className = 'absolute inset-0 w-full h-full border-0';
    iframe.allow = IFRAME_ALLOW;
    iframe.referrerPolicy = IFRAME_REFERRER_POLICY;
    iframe.allowFullscreen = true;

    // 原地替換封面按鈕；不動頁面上其他已載入的播放器
    trigger.replaceWith(iframe);
  });
});
