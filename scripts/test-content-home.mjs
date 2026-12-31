// 首頁 CMS collection 建置閘、共用 helper 與頁面斷言測試（由 scripts/test-content-safety.mjs 統一啟動）。
// 規則見 docs/specs/home-videos-cms-plan.md 第二、三節。

import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sortByOrder } from '../src/lib/content/sort.ts';
import {
  EXTERNAL_URL_HINT,
  EXTERNAL_URL_PATTERN,
  isValidExternalUrl,
} from '../src/lib/content/external-url.ts';

/** 海報測試用的圖片檔名 */
const SLIDE_IMAGE = 'home-slide-test.webp';

/** 正式遷移的 4 張海報預期順序與屬性 */
const OFFICIAL_LINE_URL = 'https://line.me/R/ti/p/@347fucvj?ts=07031038&oat_content=url';
const OFFICIAL_SLIDES = [
  {
    alt: '偉特塔羅 78 張完整系統課・用塔羅，讀懂自己的故事（2027/2/19 起每週五下午 3:00-6:00，10 堂共 30 小時，高雄前金小班實體課）',
    link: OFFICIAL_LINE_URL,
  },
  {
    alt: '年度流年塔羅・13 張牌的專屬年度指引（個人專屬文字報告）',
    link: OFFICIAL_LINE_URL,
  },
  {
    alt: '招募星靈夥伴・一起學習、一起成長、傳遞光的力量（可學占星、偉特塔羅、托特塔羅、紫微斗數、生命靈數、臼井靈氣、天使靈氣、阿卡西紀錄、光的課程）',
    link: OFFICIAL_LINE_URL,
  },
  {
    alt: '光之編織・星靈織語 (The Star Weaver)',
    link: null,
  },
];

/** 應讓建置失敗的海報案例：[名稱, frontmatter, 錯誤訊息須包含的字] */
const slideMustFail = [
  ['海報缺圖片欄位', 'alt: 測試海報\n', 'image'],
  ['海報圖片檔不存在', 'image: images/not-exist.webp\nalt: 測試海報\n', 'not-exist.webp'],
  ['海報缺替代文字', `image: images/${SLIDE_IMAGE}\n`, '替代文字必填'],
  ['海報替代文字為純空白', `image: images/${SLIDE_IMAGE}\nalt: '   '\n`, '替代文字不可為空'],
  [
    '海報連結為 javascript:',
    `image: images/${SLIDE_IMAGE}\nalt: 測試海報\nlink: javascript:alert(1)\n`,
    EXTERNAL_URL_HINT,
  ],
  [
    '海報連結缺協定（www.example.com）',
    `image: images/${SLIDE_IMAGE}\nalt: 測試海報\nlink: www.example.com\n`,
    EXTERNAL_URL_HINT,
  ],
  [
    '海報排序為布林值',
    `image: images/${SLIDE_IMAGE}\nalt: 測試海報\norder: false\n`,
    '排序必須是數字',
  ],
];

/** 擷取 #hero-carousel 到下一個 section 之前的輪播區域（含外部圓點） */
function extractHeroCarousel(html) {
  const start = html.indexOf('id="hero-carousel"');
  if (start < 0) return '';
  const end = html.indexOf('</section>', start);
  return end < 0 ? html.slice(start) : html.slice(start, end);
}

/** 擷取所有 .hero-slide 元素開始標籤與內含 img */
function extractSlideBlocks(carouselHtml) {
  const matches = [...carouselHtml.matchAll(/<(a|div)\b([^>]*\bhero-slide\b[^>]*)>([\s\S]*?)<\/\1>/g)];
  return matches.map((m) => ({
    tag: m[1],
    attrs: m[2],
    inner: m[3],
  }));
}

/** 檢查單張海報 <img> 是否為 astro:assets 響應式圖 */
function checkSlideImage(innerHtml) {
  const problems = [];
  const img = innerHtml.match(/<img[^>]*>/)?.[0] ?? '';
  if (!img) return ['缺少 <img>'];
  const srcset = img.match(/srcset="([^"]+)"/)?.[1] ?? '';
  const sizes = img.match(/sizes="([^"]+)"/)?.[1] ?? '';
  const src = img.match(/src="([^"]+)"/)?.[1] ?? '';
  const originalWidth = Number.parseInt(img.match(/width="(\d+)"/)?.[1] ?? '0', 10);
  const entries = srcset
    .split(',')
    .map((part) => {
      const [url, descriptor] = part.trim().split(/\s+/);
      return { url, w: Number.parseInt(descriptor, 10) };
    })
    .filter((entry) => entry.url);
  const widest = [...entries].sort((a, b) => b.w - a.w)[0];

  if (!srcset) problems.push('<img> 沒有 srcset');
  if (originalWidth >= 480 && !entries.some((e) => e.w === 480)) problems.push('srcset 缺少 480w');
  if (originalWidth >= 960 && !entries.some((e) => e.w === 960)) problems.push('srcset 缺少 960w');
  if (originalWidth && entries.some((e) => e.w > originalWidth)) problems.push('srcset 有超過原圖寬度的寬度');
  if (widest && originalWidth && widest.w !== Math.min(originalWidth, 1440)) {
    problems.push(`srcset 最寬為 ${widest.w}w，原圖寬度 ${originalWidth}`);
  }
  if (sizes !== '(min-width: 640px) 460px, 100vw') problems.push(`sizes 不符：${sizes || '（無）'}`);
  if (src.startsWith('/assets/home-')) problems.push(`仍引用網站 repo 舊圖：${src}`);
  return problems;
}

/** 檢查正式內容建置出的首頁 4 張輪播海報 */
export function checkOfficialHome(html, { report }) {
  const carousel = extractHeroCarousel(html);
  const slides = extractSlideBlocks(carousel);
  const problems = [];

  if (slides.length !== OFFICIAL_SLIDES.length) {
    problems.push(`海報張數為 ${slides.length}（預期 ${OFFICIAL_SLIDES.length}）`);
  } else {
    OFFICIAL_SLIDES.forEach((expected, i) => {
      const block = slides[i];
      const alt = block.inner.match(/alt="([^"]+)"/)?.[1] ?? '';
      if (alt !== expected.alt) {
        problems.push(`第 ${i + 1} 張 alt 不符`);
      }
      if (expected.link) {
        const expectedHref = expected.link.replace(/&/g, '&amp;');
        if (block.tag !== 'a') problems.push(`第 ${i + 1} 張應為 <a>`);
        if (!block.attrs.includes(`href="${expectedHref}"`)) problems.push(`第 ${i + 1} 張 href 不符`);
        if (!block.attrs.includes('target="_blank"')) problems.push(`第 ${i + 1} 張缺 target="_blank"`);
        if (!block.attrs.includes('rel="noopener noreferrer"')) problems.push(`第 ${i + 1} 張缺 rel="noopener noreferrer"`);
      } else {
        if (block.tag !== 'div') problems.push(`第 ${i + 1} 張（無連結）應為 <div>`);
        if (block.attrs.includes('href=')) problems.push(`第 ${i + 1} 張不應有 href`);
      }
      for (const p of checkSlideImage(block.inner)) {
        problems.push(`第 ${i + 1} 張：${p}`);
      }
    });
  }

  if (!carousel.includes('id="hero-carousel-prev"') || !carousel.includes('id="hero-carousel-next"')) {
    problems.push('4 張海報時缺少左右切換箭頭');
  }
  const dots = carousel.match(/class="[^"]*\bhero-carousel-dot\b/g) ?? [];
  if (dots.length !== OFFICIAL_SLIDES.length) {
    problems.push(`圓點數為 ${dots.length}（預期 ${OFFICIAL_SLIDES.length}）`);
  }

  report(
    problems.length === 0,
    '正式內容：首頁 4 張輪播海報順序、連結、無連結狀態與響應式圖片正確',
    problems.join('、'),
  );
}

/** 執行首頁共用 helper、設定同步與海報 collection 測試 */
export function runHomeTests({
  root,
  homeSlidesDir,
  sveltiaGetRegex,
  writeEntry,
  resetDir,
  seedImage,
  cleanupFixtures,
  build,
  homePage,
  report,
}) {
  const writeSlide = (slug, frontmatter) => writeEntry(homeSlidesDir, slug, frontmatter);

  // ---- 記憶體內檢查（不需建置） ----
  {
    const input = [
      { id: 'd-none', data: {} },
      { id: 'b-two', data: { order: 2 } },
      { id: 'a-none', data: {} },
      { id: 'a-two', data: { order: 2 } },
      { id: 'z-one', data: { order: 1 } },
    ];
    const snapshot = input.map((item) => item.id);
    const sortedIds = sortByOrder(input).map((item) => item.id);
    const expected = ['z-one', 'a-two', 'b-two', 'a-none', 'd-none'];
    const sameOrder = sortedIds.join(',') === expected.join(',');
    const untouched = input.map((item) => item.id).join(',') === snapshot.join(',');
    report(
      sameOrder && untouched,
      'sortByOrder：order 遞增、缺值最後、同值與雙缺值依 id 排序且不修改原陣列',
      sameOrder && untouched ? '' : `結果=${sortedIds.join(',')}，原陣列未改=${untouched}`,
    );
  }

  {
    const configText = readFileSync(join(root, 'public/admin/config.yml'), 'utf8');
    const sectionStart = configText.indexOf('- name: home-slides');
    const section = sectionStart >= 0 ? configText.slice(sectionStart) : '';
    const linkStart = section.indexOf('- name: link');
    const linkBlock = linkStart >= 0 ? section.slice(linkStart) : '';
    const patternLine = linkBlock
      .split(/\r?\n/)
      .find((line) => line.includes('/^https?://'));
    const literal = patternLine ? patternLine.trim().match(/^-\s*'(.*)'\s*$/) : null;
    const compiled = literal ? sveltiaGetRegex(literal[1]) : null;
    const patternOk =
      compiled !== null &&
      compiled.source === EXTERNAL_URL_PATTERN.source &&
      compiled.flags === EXTERNAL_URL_PATTERN.flags;
    const noDefault = !/^\s*default\s*:/m.test(linkBlock);
    report(
      patternOk && noDefault,
      '後台 home-slides 連結 pattern 與 external-url.ts 一致且不設 default',
      patternOk && noDefault ? '' : `patternOk=${patternOk}、noDefault=${noDefault}`,
    );
  }

  {
    const accept = [
      OFFICIAL_LINE_URL,
      'https://example.com',
      'https://example.com/path?a=1&b=2#top',
      'http://example.com/event',
      'HTTPS://EXAMPLE.COM/Page',
    ];
    const reject = [
      'javascript:alert(1)',
      'JAVASCRIPT:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'mailto:test@example.com',
      'www.example.com',
      '//example.com',
      '/courses',
      'https://',
      'http://',
      'https://example.com/with space',
    ];
    const wrongAccept = accept.filter((u) => !EXTERNAL_URL_PATTERN.test(u) || !isValidExternalUrl(u));
    const wrongReject = reject.filter((u) => EXTERNAL_URL_PATTERN.test(u) || isValidExternalUrl(u));
    const ok = wrongAccept.length === 0 && wrongReject.length === 0;
    report(
      ok,
      '外部連結驗證：http(s) 正例全收、非 http(s) 反例全拒',
      ok ? '' : `應收卻拒：${wrongAccept.join('、')}；應拒卻收：${wrongReject.join('、')}`,
    );
  }

  // ---- 首頁輪播海報：建置案例 ----
  // 缺目錄：0 張是合法狀態，保留外框並顯示籌備句，無箭頭與圓點
  cleanupFixtures();
  resetDir(homeSlidesDir);
  {
    const { code, out } = build();
    const carousel = code === 0 ? extractHeroCarousel(homePage()) : '';
    const problems = [];
    if (!carousel) problems.push('缺少 #hero-carousel 外框');
    if (!carousel.includes('最新活動籌備中，敬請期待')) problems.push('缺少「最新活動籌備中，敬請期待」');
    if (carousel.includes('id="hero-carousel-prev"') || carousel.includes('id="hero-carousel-next"')) {
      problems.push('0 張不應輸出箭頭');
    }
    if (carousel.includes('id="hero-carousel-dots"')) problems.push('0 張不應輸出圓點');
    const ok = code === 0 && problems.length === 0;
    report(
      ok,
      '應通過：沒有 home-slides/ 目錄（保留外框與籌備提示、無控制鈕）',
      ok ? '' : `exit=${code}；${problems.join('、')}\n${out.slice(-800)}`,
    );
  }

  // 空目錄（無 .md）
  resetDir(homeSlidesDir);
  mkdirSync(homeSlidesDir, { recursive: true });
  {
    const { code, out } = build();
    const carousel = code === 0 ? extractHeroCarousel(homePage()) : '';
    const problems = [];
    if (!carousel.includes('最新活動籌備中，敬請期待')) problems.push('缺少「最新活動籌備中，敬請期待」');
    if (carousel.includes('id="hero-carousel-prev"') || carousel.includes('id="hero-carousel-dots"')) {
      problems.push('0 張不應輸出控制鈕');
    }
    const ok = code === 0 && problems.length === 0;
    report(
      ok,
      '應通過：home-slides/ 存在但沒有 .md（保留外框與籌備提示）',
      ok ? '' : `exit=${code}；${problems.join('、')}\n${out.slice(-800)}`,
    );
  }

  seedImage(homeSlidesDir, SLIDE_IMAGE);

  for (const [name, frontmatter, expected] of slideMustFail) {
    cleanupFixtures();
    writeSlide('zz-slide-fail', frontmatter);
    const { code, out } = build();
    const ok = code !== 0 && out.includes(expected);
    report(ok, `應失敗：${name}`, ok ? '' : `exit=${code}，輸出未含「${expected}」\n${out.slice(-800)}`);
  }

  // 1 張海報（無連結／空白連結）：無箭頭、無圓點、不可點擊、有 srcset
  {
    cleanupFixtures();
    writeSlide('only-one', `image: images/${SLIDE_IMAGE}\nalt: 單張海報測試\nlink: ''\norder: 1\n`);
    const { code, out } = build();
    const carousel = code === 0 ? extractHeroCarousel(homePage()) : '';
    const slides = extractSlideBlocks(carousel);
    const problems = [];
    if (slides.length !== 1) problems.push(`張數為 ${slides.length}（預期 1）`);
    if (slides[0] && slides[0].tag !== 'div') problems.push('無連結海報應為 <div>');
    if (carousel.includes('id="hero-carousel-prev"') || carousel.includes('id="hero-carousel-next"')) {
      problems.push('1 張不應輸出箭頭');
    }
    if (carousel.includes('id="hero-carousel-dots"')) problems.push('1 張不應輸出圓點');
    if (carousel.includes('最新活動籌備中，敬請期待')) problems.push('有海報時不應顯示籌備提示');
    if (slides[0]) problems.push(...checkSlideImage(slides[0].inner));
    const ok = code === 0 && problems.length === 0;
    report(
      ok,
      '應通過：只有 1 張海報（無箭頭與圓點、空白連結不可點、有響應式圖片）',
      ok ? '' : `exit=${code}；${problems.join('、')}\n${out.slice(-800)}`,
    );
  }

  // http:// 與 https:// 連結與排序（order + 缺值最後 + 同值依 id）
  {
    cleanupFixtures();
    writeSlide('b-unordered', `image: images/${SLIDE_IMAGE}\nalt: 排序四\n`);
    writeSlide('a-unordered', `image: images/${SLIDE_IMAGE}\nalt: 排序三\n`);
    writeSlide('z-http', `image: images/${SLIDE_IMAGE}\nalt: 排序一\nlink: http://example.com/event\norder: 1\n`);
    writeSlide('m-https', `image: images/${SLIDE_IMAGE}\nalt: 排序二\nlink: https://example.com/event\norder: 2\n`);
    const { code, out } = build();
    const carousel = code === 0 ? extractHeroCarousel(homePage()) : '';
    const slides = extractSlideBlocks(carousel);
    const problems = [];
    const alts = slides.map((s) => s.inner.match(/alt="([^"]+)"/)?.[1] ?? '');
    if (alts.join(',') !== '排序一,排序二,排序三,排序四') {
      problems.push(`順序不符：${alts.join(',')}`);
    }
    if (slides[0]?.tag !== 'a' || !slides[0].attrs.includes('href="http://example.com/event"') || !slides[0].attrs.includes('rel="noopener noreferrer"')) {
      problems.push('http:// 連結輸出不符');
    }
    if (slides[1]?.tag !== 'a' || !slides[1].attrs.includes('href="https://example.com/event"') || !slides[1].attrs.includes('target="_blank"')) {
      problems.push('https:// 連結輸出不符');
    }
    if (slides[2]?.tag !== 'div' || slides[3]?.tag !== 'div') {
      problems.push('無連結項目應為 <div>');
    }
    const ok = code === 0 && problems.length === 0;
    report(
      ok,
      '應通過：海報 http(s) 連結、外連屬性與 order／id 排序正確',
      ok ? '' : `exit=${code}；${problems.join('、')}\n${out.slice(-800)}`,
    );
  }
}
