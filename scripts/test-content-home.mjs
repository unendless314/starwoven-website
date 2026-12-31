// 首頁 CMS collection 建置閘、共用 helper 與頁面斷言測試（由 scripts/test-content-safety.mjs 統一啟動）。
// 規則見 docs/specs/home-videos-cms-plan.md 第二、三節。

import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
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

/** 正式遷移的 6 則學員評價預期順序與內容 */
const OFFICIAL_REVIEWS = [
  {
    name: '林熙玲',
    initial: '林',
    gradient: 'from-[#11998E] to-[#38EF7D]',
    source: 'Google 商家好評',
    comment: '很溫馨的命理身心靈教室！！課程很喜歡~大家也都很溫暖~空間很舒適！有一種讓人不想回家的吸引力~每次上完課還能聊個好幾小時捨不得回家🤣🤣',
  },
  {
    name: 'ZhongKai',
    initial: 'Z',
    gradient: 'from-[#4A90E2] to-[#144A75]',
    source: 'Google 商家好評',
    comment: '非常棒的命理身心靈空間，授課設備完善、店家溝通無礙，不論是交流或者開班授課，都是高雄地區的好選擇。',
  },
  {
    name: '夏瞳（嶽燁嵐）',
    initial: '夏',
    gradient: 'from-[#8A2387] to-[#E94057]',
    tag: '塔羅團練',
    source: 'Google 商家好評',
    comment: '有特別的塔羅團練！很活的學習與互相成長方式，很讚，很喜歡~',
  },
  {
    name: 'Yuyu Chen',
    initial: 'Y',
    gradient: 'from-[#E94E77] to-[#C02942]',
    source: 'Google 商家好評',
    comment: '總類豐富，想要東西方命理都有，環境優良，成員好相處💯❤️',
  },
  {
    name: '洣白',
    initial: '洣',
    gradient: 'from-[#00B4DB] to-[#0083B0]',
    source: 'Google 商家好評',
    comment: '很舒適的空間，內部人員相處也很不錯👍🏻',
  },
  {
    name: '黃憶雯',
    initial: '黃',
    gradient: 'from-[#F7971E] to-[#FFD200]',
    source: 'Google 商家好評',
    comment: '身心靈聚會的好地方！✨',
  },
];

/** 應讓建置失敗的評價案例：[名稱, frontmatter, 錯誤訊息須包含的字] */
const reviewMustFail = [
  ['評價缺姓名', 'comment: 很棒的體驗\n', '姓名必填'],
  ['評價姓名為純空白', "name: '   '\ncomment: 很棒的體驗\n", '姓名不可為空'],
  ['評價缺評論內容', 'name: 測試學員\n', '評論內容必填'],
  ['評價評論內容為純空白', "name: 測試學員\ncomment: '   '\n", '評論內容不可為空'],
  ['評價星等為 0', 'name: 測試學員\ncomment: 很棒的體驗\nrating: 0\n', '星等必須是 1 到 5 的整數'],
  ['評價星等為 6', 'name: 測試學員\ncomment: 很棒的體驗\nrating: 6\n', '星等必須是 1 到 5 的整數'],
  ['評價星等為小數 1.5', 'name: 測試學員\ncomment: 很棒的體驗\nrating: 1.5\n', '星等必須是 1 到 5 的整數'],
  ['評價星等為數字字串', "name: 測試學員\ncomment: 很棒的體驗\nrating: '5'\n", '星等必須是 1 到 5 的整數'],
  ['評價星等為非數字字串', "name: 測試學員\ncomment: 很棒的體驗\nrating: abc\n", '星等必須是 1 到 5 的整數'],
  ['評價排序為布林值', 'name: 測試學員\ncomment: 很棒的體驗\norder: false\n', '排序必須是數字'],
];

/** 應讓建置失敗的出攤案例：[名稱, frontmatter, 錯誤訊息須包含的字] */
const boothMustFail = [
  ['出攤缺主題', 'date: 2026/12/25\n', '主題必填'],
  ['出攤主題為純空白', "title: '   '\ndate: 2026/12/25\n", '主題不可為空'],
  ['出攤連結為 javascript:', 'title: 測試市集\nlink: javascript:alert(1)\n', EXTERNAL_URL_HINT],
  ['出攤連結缺協定（www.example.com）', 'title: 測試市集\nlink: www.example.com\n', EXTERNAL_URL_HINT],
  ['出攤排序為布林值', 'title: 測試市集\norder: false\n', '排序必須是數字'],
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

/** 擷取學員評價區塊（#testimonials-section）與兩條軌道 */
function extractTestimonials(html) {
  const start = html.indexOf('id="testimonials-section"');
  if (start < 0) return '';
  const end = html.indexOf('</section>', start);
  return end < 0 ? html.slice(start) : html.slice(start, end);
}

/** 擷取軌道 1（第一條 .testimonial-track）內的卡片 HTML 片段 */
function extractTrack1Cards(sectionHtml) {
  const tracks = sectionHtml.split(/<div class="testimonial-track\b/);
  if (tracks.length < 3) return { trackCount: tracks.length - 1, cards: [] };
  const track1 = tracks[1];
  const cards = track1.split(/<div class="testimonial-card\b/).slice(1);
  return { trackCount: tracks.length - 1, cards };
}

/** 擷取星靈出攤區塊（#booth-section） */
function extractBoothSection(html) {
  const start = html.indexOf('id="booth-section"');
  if (start < 0) return '';
  const end = html.indexOf('id="hero-carousel"', start);
  return end < 0 ? html.slice(start) : html.slice(start, end);
}

/** 擷取所有 data-booth-card 元素 */
function extractBoothCards(boothHtml) {
  const matches = [...boothHtml.matchAll(/<(a|div)\b([^>]*\bdata-booth-card\b[^>]*)>([\s\S]*?)<\/\1>/g)];
  return matches.map((m) => ({ tag: m[1], attrs: m[2], inner: m[3] }));
}

/** 檢查正式內容建置出的首頁 4 張輪播海報、6 則學員評價與星靈出攤（無舊 Apps Script 殘留） */
export function checkOfficialHome(html, { root, report }) {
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

  // 正式內容：6 則學員評價順序、原文、首字、6 色漸層與星等
  const section = extractTestimonials(html);
  const { trackCount, cards } = extractTrack1Cards(section);
  const reviewProblems = [];
  if (!section) reviewProblems.push('缺少 #testimonials-section');
  if (trackCount !== 2) reviewProblems.push(`軌道數為 ${trackCount}（預期 2）`);
  if (cards.length !== OFFICIAL_REVIEWS.length) {
    reviewProblems.push(`軌道 1 卡片數為 ${cards.length}（預期 ${OFFICIAL_REVIEWS.length}）`);
  } else {
    OFFICIAL_REVIEWS.forEach((expected, i) => {
      const card = cards[i];
      if (!card.includes(expected.name)) reviewProblems.push(`第 ${i + 1} 則缺姓名「${expected.name}」`);
      if (!card.includes(`「${expected.comment}」`)) reviewProblems.push(`第 ${i + 1} 則評論原文不符`);
      if (!card.includes(expected.gradient)) reviewProblems.push(`第 ${i + 1} 則漸層色不符`);
      if (!card.includes(`>${expected.initial}<`) && !card.includes(`>${expected.initial}\n`) && !new RegExp(`>\\s*${expected.initial}\\s*</div>`).test(card)) {
        reviewProblems.push(`第 ${i + 1} 則頭像首字不符`);
      }
      if (!card.includes('★★★★★')) reviewProblems.push(`第 ${i + 1} 則缺 5 星`);
      if (expected.tag && !card.includes(expected.tag)) reviewProblems.push(`第 ${i + 1} 則缺標籤「${expected.tag}」`);
      if (expected.source && !card.includes(expected.source)) reviewProblems.push(`第 ${i + 1} 則缺來源「${expected.source}」`);
    });
  }
  report(
    reviewProblems.length === 0,
    '正式內容：首頁 6 則學員評價順序、原文、首字、6 色漸層與星等正確',
    reviewProblems.join('、'),
  );

  // 正式內容：星靈出攤已改建置時 HTML，產物不含舊 JSONP／skeleton／booth_load_error
  const boothHtml = extractBoothSection(html);
  const boothProblems = [];
  if (!boothHtml) boothProblems.push('缺少 #booth-section');
  for (const forbidden of ['__boothJsonp_', 'booth_load_error', 'data-booth-skeleton', 'booth-card-template']) {
    if (html.includes(forbidden)) boothProblems.push(`首頁 HTML 殘留「${forbidden}」`);
  }
  const astroDir = join(root, 'dist/client/_astro');
  const boothGaPattern =
    /a\[data-booth-card\]\[data-booth-host\][\s\S]*?booth_link_click[\s\S]*?destination_host[\s\S]*?stopPropagation/;
  let hasBoothGaHandler = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].some((m) =>
    boothGaPattern.test(m[1]),
  );
  if (existsSync(astroDir)) {
    for (const file of readdirSync(astroDir)) {
      if (!file.endsWith('.js') && !file.endsWith('.mjs')) continue;
      const js = readFileSync(join(astroDir, file), 'utf8');
      for (const forbidden of ['__boothJsonp_', 'booth_load_error']) {
        if (js.includes(forbidden)) boothProblems.push(`bundle ${file} 殘留「${forbidden}」`);
      }
      if (boothGaPattern.test(js)) {
        hasBoothGaHandler = true;
      }
    }
  }
  if (!hasBoothGaHandler) {
    boothProblems.push('出攤點擊處理器缺少 booth_link_click／destination_host／stopPropagation');
  }
  report(
    boothProblems.length === 0,
    '正式內容：星靈出攤為建置時 HTML，產物無舊 JSONP／skeleton／booth_load_error 且保留 GA 防冒泡處理',
    boothProblems.join('、'),
  );
}

/** 執行首頁共用 helper、設定同步與海報 collection 測試 */
export function runHomeTests({
  root,
  homeSlidesDir,
  reviewsDir,
  boothsDir,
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
  const writeReview = (slug, frontmatter) => writeEntry(reviewsDir, slug, frontmatter);
  const writeBooth = (slug, frontmatter) => writeEntry(boothsDir, slug, frontmatter);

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
    // 全站 output.yaml.quote: single，避免 YYYY-MM-DD 等自由文字被 YAML 解析為 Date 物件
    const outputBlock = configText.match(/^output:\r?\n((?:[ \t]+.*\r?\n?)*)/m)?.[1] ?? '';
    const hasYamlSingleQuote = /^[ \t]+yaml:\r?\n[ \t]+quote:[ \t]*single[ \t]*$/m.test(outputBlock);
    report(
      hasYamlSingleQuote,
      '後台 output.yaml.quote 設為 single（避免 YYYY-MM-DD 等自由文字被 YAML 轉成 Date）',
      hasYamlSingleQuote ? '' : 'config.yml 的 output 區塊缺少 yaml.quote: single',
    );
    const sectionStart = configText.indexOf('- name: home-slides');
    const nextSection = configText.indexOf('- name: reviews', sectionStart + 1);
    const section = sectionStart >= 0 ? configText.slice(sectionStart, nextSection >= 0 ? nextSection : undefined) : '';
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

    // 後台 reviews：任何選填欄位都不設 default，也不設頭像欄位
    const boothsStart = configText.indexOf('- name: booths', nextSection + 1);
    const reviewsSection = nextSection >= 0 ? configText.slice(nextSection, boothsStart >= 0 ? boothsStart : undefined) : '';
    const reviewsNoDefault = reviewsSection.length > 0 && !/\bdefault\s*:/m.test(reviewsSection);
    const reviewsNoAvatar = !/\bname:\s*avatar/i.test(reviewsSection);
    report(
      reviewsNoDefault && reviewsNoAvatar,
      '後台 reviews 不設任何選填欄位 default 且不設頭像欄位',
      reviewsNoDefault && reviewsNoAvatar ? '' : `noDefault=${reviewsNoDefault}、noAvatar=${reviewsNoAvatar}`,
    );

    // 後台 booths：連結 pattern 與 external-url.ts 一致、不設 default、含「只顯示排在最前面的 3 場」提示
    const boothsSection = boothsStart >= 0 ? configText.slice(boothsStart) : '';
    const boothPatternLine = boothsSection
      .split(/\r?\n/)
      .find((line) => line.includes('/^https?://'));
    const boothLiteral = boothPatternLine ? boothPatternLine.trim().match(/^-\s*'(.*)'\s*$/) : null;
    const boothCompiled = boothLiteral ? sveltiaGetRegex(boothLiteral[1]) : null;
    const boothPatternOk =
      boothCompiled !== null &&
      boothCompiled.source === EXTERNAL_URL_PATTERN.source &&
      boothCompiled.flags === EXTERNAL_URL_PATTERN.flags;
    const boothNoDefault = boothsSection.length > 0 && !/\bdefault\s*:/m.test(boothsSection);
    const boothHasLimitHint = boothsSection.includes('只顯示排在最前面的 3 場');
    report(
      boothPatternOk && boothNoDefault && boothHasLimitHint,
      '後台 booths 連結 pattern 一致、不設 default 且含前 3 場提示',
      boothPatternOk && boothNoDefault && boothHasLimitHint
        ? ''
        : `patternOk=${boothPatternOk}、noDefault=${boothNoDefault}、limitHint=${boothHasLimitHint}`,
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

  // ---- 學員評價：建置案例 ----
  // 缺目錄：整區消失，許願池入口仍在
  cleanupFixtures();
  resetDir(reviewsDir);
  {
    const { code, out } = build();
    const html = code === 0 ? homePage() : '';
    const problems = [];
    if (html.includes('id="testimonials-section"') || html.includes('學員真實回饋')) {
      problems.push('0 則時不應輸出評價區塊');
    }
    if (!html.includes('href="/wishlist"')) problems.push('0 則時許願池入口不見了');
    const ok = code === 0 && problems.length === 0;
    report(
      ok,
      '應通過：沒有 reviews/ 目錄（整區不輸出，許願池入口保留）',
      ok ? '' : `exit=${code}；${problems.join('、')}\n${out.slice(-800)}`,
    );
  }

  // 空目錄（無 .md）
  resetDir(reviewsDir);
  mkdirSync(reviewsDir, { recursive: true });
  {
    const { code, out } = build();
    const html = code === 0 ? homePage() : '';
    const problems = [];
    if (html.includes('id="testimonials-section"') || html.includes('學員真實回饋')) {
      problems.push('0 則時不應輸出評價區塊');
    }
    if (!html.includes('href="/wishlist"')) problems.push('0 則時許願池入口不見了');
    const ok = code === 0 && problems.length === 0;
    report(
      ok,
      '應通過：reviews/ 存在但沒有 .md（整區不輸出，許願池入口保留）',
      ok ? '' : `exit=${code}；${problems.join('、')}\n${out.slice(-800)}`,
    );
  }

  for (const [name, frontmatter, expected] of reviewMustFail) {
    cleanupFixtures();
    writeReview('zz-review-fail', frontmatter);
    const { code, out } = build();
    const ok = code !== 0 && out.includes(expected);
    report(ok, `應失敗：${name}`, ok ? '' : `exit=${code}，輸出未含「${expected}」\n${out.slice(-800)}`);
  }

  // 1 則評價（rating 留空 → 預設 5 星；每軌重複至 6 張，第 2～6 張 aria-hidden）
  {
    cleanupFixtures();
    writeReview('one-review', "name: 單則學員\ncomment: 很棒的課程\nrating: ''\n");
    const { code, out } = build();
    const section = code === 0 ? extractTestimonials(homePage()) : '';
    const { trackCount, cards } = extractTrack1Cards(section);
    const problems = [];
    if (trackCount !== 2) problems.push(`軌道數為 ${trackCount}（預期 2）`);
    if (cards.length !== 6) problems.push(`1 則時單軌卡片數為 ${cards.length}（預期 6）`);
    const cardOpenTag = (c) => c.slice(0, c.indexOf('>'));
    if (cards[0] && /aria-hidden="true"/.test(cardOpenTag(cards[0]))) {
      problems.push('第一張正本不應為 aria-hidden');
    }
    const hiddenCopies = cards.slice(1).filter((c) => /aria-hidden="true"/.test(cardOpenTag(c))).length;
    if (hiddenCopies !== 5) problems.push(`額外複製卡 aria-hidden 數為 ${hiddenCopies}（預期 5）`);
    if (cards[0] && !cards[0].includes('★★★★★')) problems.push('留空 rating 應顯示 5 星');
    if (cards[0] && !cards[0].includes('from-[#11998E] to-[#38EF7D]')) problems.push('第 1 張漸層色不符');
    if (!section.includes('--marquee-duration: 38s')) problems.push('6 張單軌動畫秒數應為 38s');
    const ok = code === 0 && problems.length === 0;
    report(
      ok,
      '應通過：只有 1 則評價（留空星等為 5、每軌補滿 6 張、複製品 aria-hidden）',
      ok ? '' : `exit=${code}；${problems.join('、')}\n${out.slice(-800)}`,
    );
  }

  // 2 則評價（order 與缺值排序、4 星與 5 星、每軌補滿 6 張、前 2 張可見其餘 4 張 aria-hidden）
  {
    cleanupFixtures();
    writeReview('b-second', 'name: 乙學員\ncomment: 第二則評論\nrating: 4\n');
    writeReview('a-first', 'name: 甲學員\ncomment: 第一則評論\norder: 1\n');
    const { code, out } = build();
    const section = code === 0 ? extractTestimonials(homePage()) : '';
    const { cards } = extractTrack1Cards(section);
    const problems = [];
    if (cards.length !== 6) problems.push(`2 則時單軌卡片數為 ${cards.length}（預期 6）`);
    if (!cards[0]?.includes('甲學員') || !cards[1]?.includes('乙學員')) {
      problems.push('排序不符（有 order 者應在前）');
    }
    if (!cards[0]?.includes('★★★★★')) problems.push('第 1 則缺 5 星');
    if (!cards[1]?.includes('★★★★') || cards[1]?.includes('★★★★★')) problems.push('第 2 則應為 4 星');
    if (!cards[0]?.includes('from-[#11998E] to-[#38EF7D]') || !cards[1]?.includes('from-[#4A90E2] to-[#144A75]')) {
      problems.push('前兩張漸層色循環不符');
    }
    const visibleCount = cards.filter((c) => !/aria-hidden="true"/.test(c.slice(0, c.indexOf('>')))).length;
    if (visibleCount !== 2) problems.push(`螢幕報讀可見卡片數為 ${visibleCount}（預期 2）`);
    const ok = code === 0 && problems.length === 0;
    report(
      ok,
      '應通過：2 則評價（排序、4／5 星、漸層循環、每軌 6 張且僅前 2 張對螢幕報讀可見）',
      ok ? '' : `exit=${code}；${problems.join('、')}\n${out.slice(-800)}`,
    );
  }

  // ---- 星靈出攤：建置案例 ----
  // 缺目錄：0 場顯示提示卡
  cleanupFixtures();
  resetDir(boothsDir);
  {
    const { code, out } = build();
    const section = code === 0 ? extractBoothSection(homePage()) : '';
    const problems = [];
    if (!section.includes('✦ 最新出攤資訊將於官方 LINE 公告')) problems.push('缺少 0 場提示卡');
    if (section.includes('data-booth-grid')) problems.push('0 場不應輸出活動網格');
    if (section.includes('data-booth-skeleton')) problems.push('不應有 loading skeleton');
    const ok = code === 0 && problems.length === 0;
    report(
      ok,
      '應通過：沒有 booths/ 目錄（顯示 0 場提示卡、無 skeleton）',
      ok ? '' : `exit=${code}；${problems.join('、')}\n${out.slice(-800)}`,
    );
  }

  // 空目錄（無 .md）
  resetDir(boothsDir);
  mkdirSync(boothsDir, { recursive: true });
  {
    const { code, out } = build();
    const section = code === 0 ? extractBoothSection(homePage()) : '';
    const ok = code === 0 && section.includes('✦ 最新出攤資訊將於官方 LINE 公告') && !section.includes('data-booth-grid');
    report(
      ok,
      '應通過：booths/ 存在但沒有 .md（顯示 0 場提示卡）',
      ok ? '' : `exit=${code}\n${out.slice(-800)}`,
    );
  }

  for (const [name, frontmatter, expected] of boothMustFail) {
    cleanupFixtures();
    writeBooth('zz-booth-fail', frontmatter);
    const { code, out } = build();
    const ok = code !== 0 && out.includes(expected);
    report(ok, `應失敗：${name}`, ok ? '' : `exit=${code}，輸出未含「${expected}」\n${out.slice(-800)}`);
  }

  // 1 場（只填主題，無資訊行、無連結）：grid-cols-1、<div>、無 data-booth-info、無活動詳情
  {
    cleanupFixtures();
    writeBooth('one-minimal', 'title: 純主題市集\norder: 1\n');
    const { code, out } = build();
    const section = code === 0 ? extractBoothSection(homePage()) : '';
    const cards = extractBoothCards(section);
    const problems = [];
    if (cards.length !== 1) problems.push(`卡片數為 ${cards.length}（預期 1）`);
    if (!section.includes('grid-cols-1')) problems.push('1 場應為 grid-cols-1');
    if (cards[0]?.tag !== 'div') problems.push('無連結卡片應為 <div>');
    if (cards[0]?.inner.includes('data-booth-info')) problems.push('無日期／時間／地點時不應輸出資訊容器');
    if (cards[0]?.inner.includes('活動詳情')) problems.push('無連結不應顯示活動詳情');
    const ok = code === 0 && problems.length === 0;
    report(
      ok,
      '應通過：1 場純主題出攤（無資訊容器、<div> 不可點擊、無活動詳情）',
      ok ? '' : `exit=${code}；${problems.join('、')}\n${out.slice(-800)}`,
    );
  }

  // 1 場（完整欄位＋http:// 連結）：橫排資訊、<a>、外連屬性與 GA data 屬性
  {
    cleanupFixtures();
    writeBooth(
      'one-linked',
      'title: 連結測試市集\ndate: 2027/1/10\ntime: "13:00-19:00"\nlocation: 高雄駁二\nlink: http://example.com/market?id=1\norder: 1\n',
    );
    const { code, out } = build();
    const section = code === 0 ? extractBoothSection(homePage()) : '';
    const cards = extractBoothCards(section);
    const problems = [];
    if (cards.length !== 1) problems.push(`卡片數為 ${cards.length}（預期 1）`);
    if (!section.includes('flex-row flex-wrap')) problems.push('1 場寬卡應為橫排資訊列');
    if (cards[0]?.tag !== 'a') problems.push('有連結卡片應為 <a>');
    if (!cards[0]?.attrs.includes('target="_blank"') || !cards[0]?.attrs.includes('rel="noopener noreferrer"')) {
      problems.push('缺少外連安全屬性');
    }
    if (!cards[0]?.attrs.includes('data-booth-host="example.com"') || !cards[0]?.attrs.includes('data-booth-title="連結測試市集"')) {
      problems.push('缺少 GA 所需 data-booth-title／data-booth-host');
    }
    if (!cards[0]?.inner.includes('活動詳情 ↗') || !cards[0]?.inner.includes('（另開新分頁）')) {
      problems.push('缺少「活動詳情 ↗」或無障礙提示');
    }
    const ok = code === 0 && problems.length === 0;
    report(
      ok,
      '應通過：1 場有連結出攤（寬卡橫排、http:// 外連屬性與 GA host 資料正確）',
      ok ? '' : `exit=${code}；${problems.join('、')}\n${out.slice(-800)}`,
    );
  }

  // 2 場（選填列留空不輸出）：sm:grid-cols-2
  {
    cleanupFixtures();
    writeBooth('b1', 'title: 第一場\ndate: 2027/2/1\norder: 1\n');
    writeBooth('b2', 'title: 第二場\nlocation: 台南藍晒圖\norder: 2\n');
    const { code, out } = build();
    const section = code === 0 ? extractBoothSection(homePage()) : '';
    const cards = extractBoothCards(section);
    const problems = [];
    if (cards.length !== 2) problems.push(`卡片數為 ${cards.length}（預期 2）`);
    if (!section.includes('sm:grid-cols-2')) problems.push('2 場應為 sm:grid-cols-2');
    if (cards[0]?.inner.includes('data-booth-row="time"') || cards[0]?.inner.includes('data-booth-row="location"')) {
      problems.push('第一場不應輸出空的時間／地點列');
    }
    if (cards[1]?.inner.includes('data-booth-row="date"') || cards[1]?.inner.includes('data-booth-row="time"')) {
      problems.push('第二場不應輸出空的日期／時間列');
    }
    const ok = code === 0 && problems.length === 0;
    report(
      ok,
      '應通過：2 場出攤（sm:grid-cols-2、留空資訊列不輸出）',
      ok ? '' : `exit=${code}；${problems.join('、')}\n${out.slice(-800)}`,
    );
  }

  // 4 場（只顯示前 3 場，依 order／id 排序）：sm:grid-cols-3
  {
    cleanupFixtures();
    writeBooth('d-fourth', 'title: 第四場不顯示\n');
    writeBooth('a-third', 'title: 第三場\n');
    writeBooth('z-first', 'title: 第一場\norder: 1\n');
    writeBooth('m-second', 'title: 第二場\nlink: https://example.org/b2\norder: 2\n');
    const { code, out } = build();
    const section = code === 0 ? extractBoothSection(homePage()) : '';
    const cards = extractBoothCards(section);
    const problems = [];
    if (cards.length !== 3) problems.push(`4 場時卡片數為 ${cards.length}（預期只顯示 3 場）`);
    if (!section.includes('sm:grid-cols-3')) problems.push('3 場以上應為 sm:grid-cols-3');
    if (section.includes('第四場不顯示')) problems.push('第 4 場不應顯示在首頁');
    if (!cards[0]?.inner.includes('第一場') || !cards[1]?.inner.includes('第二場') || !cards[2]?.inner.includes('第三場')) {
      problems.push('前 3 場順序不符');
    }
    const ok = code === 0 && problems.length === 0;
    report(
      ok,
      '應通過：4 場出攤（只顯示前 3 場、sm:grid-cols-3、order／id 排序正確）',
      ok ? '' : `exit=${code}；${problems.join('、')}\n${out.slice(-800)}`,
    );
  }

  // YAML 單引號字串（對應 output.yaml.quote: single）：日期樣式、純數字、純 true／false 與特殊字元皆原樣建置顯示
  {
    cleanupFixtures();
    writeBooth(
      'yaml-quoted-scalars',
      "title: 'true: #市集 @高雄'\ndate: '2026-01-10'\ntime: 'true'\nlocation: 'false'\norder: 1\n",
    );
    writeReview(
      'yaml-quoted-multiline',
      "name: '學員甲'\ncomment: |\n  第一行真實心得\n  第二行延續心得\ntag: 'true'\nsource: 'false'\norder: 1\n",
    );
    const { code, out } = build();
    const html = code === 0 ? homePage() : '';
    const boothSection = extractBoothSection(html);
    const reviewSection = extractTestimonials(html);
    const problems = [];
    for (const expected of ['true: #市集 @高雄', '2026-01-10', '>true<', '>false<']) {
      if (!boothSection.includes(expected)) problems.push(`出攤未原樣顯示「${expected}」`);
    }
    if (!reviewSection.includes('第一行真實心得\n第二行延續心得')) {
      problems.push('評價多行評論未原樣保留');
    }
    if (!reviewSection.includes('true') || !reviewSection.includes('false')) {
      problems.push('評價單引號純 true／false 未原樣顯示');
    }
    const ok = code === 0 && problems.length === 0;
    report(
      ok,
      '應通過：文字欄位單引號純 true／false、日期樣式與多行評論皆原樣建置顯示',
      ok ? '' : `exit=${code}；${problems.join('、')}\n${out.slice(-800)}`,
    );
  }
}
