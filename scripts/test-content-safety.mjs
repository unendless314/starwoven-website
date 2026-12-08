#!/usr/bin/env node
// 內容安全規則的端到端測試（CMS 規格書第六節第 1、2 點、第十三節第 1、2 點）。
//
// 做法：每輪以 mkdtemp 在 OS 暫時目錄建立暫時 content root，複製正式 ../starwoven-content/blog（含 images/），
// 每個案例暫時放一篇測試文章到暫存副本並以絕對 CONTENT_DIR 跑 `astro build`，
// 檢查「該失敗的失敗、錯誤訊息正確；該通過的通過、輸出正確」，結束後刪除暫存目錄，絕不寫入正式內容 repo。
// 用法：npm run test:content（約 1～2 分鐘；會覆寫 dist/，結束後請重新 build 再部署）
// 不要同時執行多份（或同時另跑 build）：共用 dist/ 會互相干擾——這是 Astro build 本身的限制，
// 本腳本不另加鎖（程式中斷時殘留的鎖檔反而會卡住下次執行）。若日後接 CI，於 CI 設定限制同時只跑一份。

import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { YOUTUBE_SHORTS_PATTERN, parseYoutubeId } from '../src/lib/courses/youtube-id.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sourceContentDir = resolve(root, '../starwoven-content');
const sourceBlogDir = join(sourceContentDir, 'blog');
if (!existsSync(sourceBlogDir)) {
  console.error(`❌ 找不到正式內容目錄：${sourceBlogDir}`);
  process.exit(1);
}

const tempRoot = mkdtempSync(join(tmpdir(), 'starwoven-content-test-'));
const blogDir = join(tempRoot, 'blog');
cpSync(sourceBlogDir, blogDir, { recursive: true });
const workshopsDir = join(tempRoot, 'workshops');
const meetupsDir = join(tempRoot, 'meetups');

const astroBin = join(root, 'node_modules/astro/bin/astro.mjs');
// 每次執行用唯一檔名，且只寫入不存在的檔案、只刪自己建立的檔案：絕不碰到同名的真實文章
const PREFIX = `zz-safety-test-${Date.now()}-${process.pid}`;
/** @type {Set<string>} */
const created = new Set();

// 測試文章的識別標記：寫在 frontmatter 第一行的 YAML 註解。CMS 存檔不會產生這行，
// 殘留清理須「檔名格式相符」且「第一行是此標記」才刪，真實文章即使同名也不會被刪。
const MARKER = '# content-safety-test-fixture（scripts/test-content-safety.mjs 產生，可刪除）';

const fm = (extra = '') =>
  `---\n${MARKER}\ntitle: 測試\ndescription: 測試\npubDate: 2026-11-24\n${extra}---\n\n`;

/** 應讓建置失敗的案例：[名稱, 內文, 錯誤訊息須包含的字] */
const mustFail = [
  ['區塊 script', '<script>alert(1)</script>', '內文不得含 HTML'],
  ['行內 img onerror', '文字 <img src=x onerror=alert(1)> 文字', '內文不得含 HTML'],
  ['<strong> 也不放行', '這是<strong>粗體</strong>', '內文不得含 HTML'],
  ['iframe 嵌入碼', '<iframe src="https://evil.example"></iframe>', '內文不得含 HTML'],
  ['HTML 註解', '<!-- 註解 -->', '內文不得含 HTML'],
  ['Sveltia 圖說輸出', '<figure><a href="https://www.youtube.com/"><img src="/media/a.gif" alt=""></a><figcaption>圖說</figcaption></figure>', '內文不得含 HTML'],
  ['javascript: 連結', '[點我](javascript:alert(1))', '不允許的網址開頭「javascript:」'],
  ['大寫 JAVASCRIPT:', '[點我](JAVASCRIPT:alert(1))', '不允許的網址開頭「javascript:」'],
  ['以字元參照夾 tab', '[點我](jav&#x09;ascript:alert(1))', '不允許的網址開頭「javascript:」'],
  ['尖括號自動連結', '<javascript:alert(1)>', '不允許的網址開頭「javascript:」'],
  ['參照式連結', '[點我][a]\n\n[a]: javascript:alert(1)', '不允許的網址開頭「javascript:」'],
  ['data: 連結', '[點我](data:text/html,<script>alert(1)</script>)', '不允許的網址開頭「data:」'],
  ['明寫 http://', '[舊站](http://example.com)', '不允許的網址開頭「http:」'],
  ['明寫 http:// 且文字與網址相同', '[www.example.com](http://www.example.com)', '不允許的網址開頭「http:」'],
  ['尖括號 http:// 自動連結', '<http://www.example.com>', '不允許的網址開頭「http:」'],
  ['裸寫 http://www.', '請上 http://www.example.com 查看', '不允許的網址開頭「http:」'],
  ['// 開頭', '[點我](//evil.example)', '不允許以 // 開頭'],
  // Markdown 原文 `\\\\evil` 解析後網址為 `\\evil`，瀏覽器視同 `//evil`
  ['反斜線偽裝 //', '[點我](\\\\\\\\evil.example)', '不允許以 // 開頭'],
  ['斜線加反斜線偽裝 //', '[點我](/\\\\evil.example)', '不允許以 // 開頭'],
  ['data: 圖片', '![圖](data:image/png;base64,AAAA)', '圖片不允許的網址開頭「data:」'],
  ['mailto: 圖片', '![圖](mailto:a@b.c)', '圖片不允許的網址開頭「mailto:」'],
  ['相對路徑圖片不存在', '![圖](./images/not-exist.webp)', '找不到圖片檔'],
  ['/media 圖片不存在（Sveltia 舊行為）', '![圖](/media/not-exist.webp)', '找不到圖片檔'],
  ['內文圖片為 GIF（含 query／hash）', '![動圖](./images/a.gif?v=1#top)', '內文圖片不允許 GIF 或 SVG'],
  ['內文圖片為 SVG（大寫副檔名）', '![向量圖](https://example.com/icon.SVG)', '內文圖片不允許 GIF 或 SVG'],
  ['參照式內文圖片為 SVG', '![圖][p]\n\n[p]: ./images/icon.svg', '內文圖片不允許 GIF 或 SVG'],
  ['內文圖片為 GIF（/. 繞過）', '![動圖](images/a.gif/.)', '內文圖片不允許 GIF 或 SVG'],
  ['內文圖片為 GIF（/foo/.. 繞過）', '![動圖](images/a.gif/foo/..)', '內文圖片不允許 GIF 或 SVG'],
  ['內文圖片為 GIF（/%2e 繞過）', '![動圖](images/a.gif/%2e)', '內文圖片不允許 GIF 或 SVG'],
  ['內文圖片為 SVG（/foo/%2e%2e 繞過）', '![向量圖](images/a.svg/foo/%2e%2e)', '內文圖片不允許 GIF 或 SVG'],
  ['參照式內文圖片為 SVG（/. 繞過）', '![圖][p]\n\n[p]: ./images/icon.svg/.', '內文圖片不允許 GIF 或 SVG'],
  ['站內絕對路徑跳出 public/', '![圖](/../package.json)', '圖片路徑超出網站公開資料夾'],
  ['相對路徑跳出文章資料夾', '![圖](../../../package.json)', '圖片路徑超出文章所在資料夾'],
  ['參照式圖片跳出 public/', '![圖][p]\n\n[p]: /../../package.json', '圖片路徑超出網站公開資料夾'],
  // 同一代號定義兩次時 Markdown 採用第一個；第二個安全定義不得掩蓋第一個
  ['重複定義：第一個不安全', '![圖][p]\n\n[p]: mailto:a@b.c\n[p]: https://example.com/a.webp', '圖片不允許的網址開頭「mailto:」'],
  ['站內圖片指向資料夾', '![圖](/assets)', '找不到圖片檔'],
];

/** 欄位只有空白字元時應視同未填：這些值若未被當成空白，會讓建置失敗或渲染空白作者 */
const WHITESPACE_FIELDS =
  "updatedDate: ' '\nauthor: '  '\nauthorRole: ' '\ncategory: ' '\ntags: ' '\ncoverImage: ' '\nreadTime: '\t'\n";

/** 欄位視同未填時，頁面應顯示預設值（作者名在作者欄位、分類、閱讀時間） */
const BLANK_EXPECTS = ['text-heading">星靈織語<', '心靈隨筆', '5 分鐘'];

/** 應通過的案例：[名稱, frontmatter 額外欄位, 內文, 產出頁面須包含的字串（陣列）] */
const mustPass = [
  [
    '允許的連結、站內圖片、中文粗體',
    '',
    [
      '核心在於**「覺察」與「賦能」**：',
      '這是*「斜體」*測試',
      '[課程](/courses#recurring) [本頁](#top) [官網](https://starwoven.xyz) [信箱](mailto:a@example.com) [電話](tel:+886212345678)',
      '請上 www.example.com 查看',
      '大寫 WWW.EXAMPLE.ORG 也是裸連結',
      '![品牌故事](/assets/about-a-brand-story-v1.webp)',
    ].join('\n\n'),
    [
      '<strong>「覺察」與「賦能」</strong>',
      '<em>「斜體」</em>',
      'href="tel:+886212345678"',
      'href="https://www.example.com"',
      'href="https://WWW.EXAMPLE.ORG"',
      'src="/assets/about-a-brand-story-v1.webp"',
    ],
  ],
  [
    '選填欄位留空（Sveltia 的 \'\' 與 YAML 空值）',
    "updatedDate: ''\nauthor: ''\nauthorRole: ''\ncategory: ''\ntags: ''\ncoverImage: ''\nreadTime:\nfeatured:\n",
    '內文',
    BLANK_EXPECTS,
  ],
  ['選填欄位只有空白字元', WHITESPACE_FIELDS, '內文', BLANK_EXPECTS],
  [
    '有效相對封面與外部相對內文插圖',
    "coverImage: './images/blog-a-akashic-light-v1.webp'\n",
    '外部內容插圖：\n\n![相對插圖](./images/blog-b-akashic-intro-v1.webp)',
    ['src="/_astro/blog-a-akashic-light-v1', '480w', '960w', 'alt="相對插圖"', 'blog-b-akashic-intro-v1'],
  ],
];

// ==========================================
// 主題工作坊 collection（CMS 規格書第五節第 2 小節；courses-cms-plan 第三節）
// ==========================================

/** 工作坊測試用的最小合法 frontmatter（不含 title，方便個別案例覆寫） */
const WORKSHOP_MIN =
  'teacher: 測試講師\nduration: 2027/1/16（六）14:00 - 17:00\nfee: NT$3,500元 / 人\ndescription: 測試簡介\n';

/** 工作坊測試用的海報圖檔名（自正式部落格圖片位元組複製，只為讓 image() 有檔案可指） */
const WORKSHOP_POSTER = 'workshop-test-poster.webp';

/** 寫入暫存 collection 內容檔；只寫入不存在的檔案（flag 'wx'） */
function writeEntry(dir, slug, frontmatter) {
  mkdirSync(dir, { recursive: true });
  const f = join(dir, `${slug}.md`);
  writeFileSync(f, `---\n${MARKER}\n${frontmatter}---\n\n`, { flag: 'wx' });
  created.add(f);
}

/** 寫入暫存工作坊內容檔 */
const writeWorkshop = (slug, frontmatter) => writeEntry(workshopsDir, slug, frontmatter);

/** 移除暫存資料夾（模擬「刪光最後一筆後資料夾從內容 repo 消失」） */
const resetDir = (dir) => rmSync(dir, { recursive: true, force: true });

/** 放一張測試圖到暫存 collection 的 images/（自正式部落格圖片位元組複製，不是 fixture，cleanup 不刪它） */
function seedImage(dir, filename) {
  const imagesDir = join(dir, 'images');
  mkdirSync(imagesDir, { recursive: true });
  cpSync(join(sourceBlogDir, 'images', 'blog-a-akashic-light-v1.webp'), join(imagesDir, filename));
}

/**
 * Sveltia CMS 5.6.7 的 getRegex（src/lib/services/utils/regex.js）：
 * 只有以 / 包裹的樣式才解析旗標，沒有斜線包裹時旗標無效。
 */
function sveltiaGetRegex(pattern) {
  const matched = /^\/(.*)\/([a-z]*)$/.exec(pattern);
  return matched ? new RegExp(matched[1], matched[2]) : new RegExp(pattern);
}

/** 應讓建置失敗的工作坊案例：[名稱, frontmatter, 錯誤訊息須包含的字] */
const workshopMustFail = [
  [
    '宣傳媒體同時有 YouTube 網址與圖片',
    `${WORKSHOP_MIN}media:\n  type: youtube\n  url: https://www.youtube.com/shorts/dQw4w9WgXcQ\n  src: images/${WORKSHOP_POSTER}\n`,
    '宣傳媒體只能二選一',
  ],
  [
    '宣傳媒體 type 為圖片卻填了 YouTube 網址',
    `${WORKSHOP_MIN}media:\n  type: image\n  url: https://www.youtube.com/shorts/dQw4w9WgXcQ\n`,
    '宣傳媒體的 type 與填寫的欄位不符',
  ],
  [
    '宣傳媒體選了 YouTube 卻沒填網址',
    `${WORKSHOP_MIN}media:\n  type: youtube\n`,
    '宣傳媒體選了 YouTube 就必須填 Shorts 網址',
  ],
  [
    '宣傳媒體選了圖片卻沒上傳圖片',
    `${WORKSHOP_MIN}media:\n  type: image\n`,
    '宣傳媒體選了圖片就必須上傳圖片',
  ],
  [
    'YouTube 網址不是 YouTube',
    `${WORKSHOP_MIN}media:\n  type: youtube\n  url: https://example.com/not-youtube\n`,
    '只接受 YouTube Shorts 網址',
  ],
  [
    'YouTube 網址是 watch?v=（非 Shorts）',
    `${WORKSHOP_MIN}media:\n  type: youtube\n  url: https://www.youtube.com/watch?v=dQw4w9WgXcQ\n`,
    '只接受 YouTube Shorts 網址',
  ],
  [
    'YouTube 網址是 youtu.be（非 Shorts）',
    `${WORKSHOP_MIN}media:\n  type: youtube\n  url: https://youtu.be/dQw4w9WgXcQ\n`,
    '只接受 YouTube Shorts 網址',
  ],
  [
    '學習重點超過 3 條',
    `${WORKSHOP_MIN}highlights:\n  - 一\n  - 二\n  - 三\n  - 四\n`,
    '學習重點最多 3 條',
  ],
  ['標題為空字串', `title: ''\n${WORKSHOP_MIN}`, '標題不可為空'],
  [
    '費用為純空白',
    "title: 測試工作坊\nteacher: 測試講師\nduration: 時間\nfee: '   '\ndescription: 簡介\n",
    '費用不可為空',
  ],
  [
    '排序是布林值（不可被轉成 0／1）',
    `title: 測試工作坊\n${WORKSHOP_MIN}order: false\n`,
    '排序必須是數字',
  ],
  [
    '課綱有一項但日期為空',
    `${WORKSHOP_MIN}schedule:\n  - day: ''\n    topic: 測試主題\n`,
    '課綱日期不可為空',
  ],
];

/** 應通過的工作坊案例：[名稱, [[檔名, frontmatter], ...]] */
const workshopMustPass = [
  [
    '副標與標籤留空（空字串與純空白）；不填媒體',
    [
      ['subtitle-empty', `title: 測試工作坊\n${WORKSHOP_MIN}subtitle: ''\n`],
      ['badge-whitespace', `title: 測試工作坊\n${WORKSHOP_MIN}badge: '   '\n`],
    ],
  ],
  [
    '完整的一筆工作坊（圖片媒體、課綱、學習重點三條、排序）',
    [
      [
        'complete',
        `title: 測試工作坊\nsubtitle: 副標\nbadge: 標籤\n${WORKSHOP_MIN}feeNote: 費用附註\nhighlights:\n  - 一\n  - 二\n  - 三\nsuitableFor: 適合對象\nschedule:\n  - day: 1/16（六）\n    topic: 主題\nmedia:\n  type: image\n  src: images/${WORKSHOP_POSTER}\norder: 1\n`,
      ],
    ],
  ],
  [
    'YouTube Shorts 網址（合法）',
    [
      [
        'shorts',
        `title: 測試工作坊\n${WORKSHOP_MIN}media:\n  type: youtube\n  url: https://www.youtube.com/shorts/dQw4w9WgXcQ?feature=share\n`,
      ],
    ],
  ],
];

// ==========================================
// 實體交流會 collection（CMS 規格書第五節第 3 小節；courses-cms-plan 第三節）
// ==========================================

/** 交流會測試用的照片檔名 */
const MEETUP_PHOTO = 'meetup-test-photo.webp';

/** 交流會測試用的最小合法 frontmatter */
const MEETUP_MIN = 'title: 測試交流會\nfee: 300元 / 人\ndescription: 測試說明\n';

/** 寫入暫存交流會內容檔 */
const writeMeetup = (slug, frontmatter) => writeEntry(meetupsDir, slug, frontmatter);

/** 應讓建置失敗的交流會案例：[名稱, frontmatter, 錯誤訊息須包含的字] */
const meetupMustFail = [
  [
    '交流會場次物件缺時間',
    `${MEETUP_MIN}sessions:\n  - date: 1/2（六）\n`,
    '場次時間必填',
  ],
  [
    '交流會缺說明',
    'title: 測試交流會\nfee: 300元 / 人\n',
    '說明必填',
  ],
  [
    '交流會費用為純空白',
    "title: 測試交流會\nfee: '   '\ndescription: 測試說明\n",
    '費用不可為空',
  ],
];

/** 應通過的交流會案例：[名稱, [[檔名, frontmatter], ...]] */
const meetupMustPass = [
  [
    '交流會只填必填欄位（無場次、無照片、無主題、無附註）',
    [['minimal', MEETUP_MIN]],
  ],
  [
    '交流會費用附註留空（空字串與純空白）',
    [
      ['note-empty', `${MEETUP_MIN}note: ''\n`],
      ['note-whitespace', `${MEETUP_MIN}note: '   '\n`],
    ],
  ],
  [
    '完整的一筆交流會（費用附註、主題、場次、照片、排序）',
    [
      [
        'complete',
        `${MEETUP_MIN}note: 學員免費參加\ntopics:\n  - 占星\n  - 八字\nsessions:\n  - date: 1/2（六）\n    time: 時段待公布\nimage: images/${MEETUP_PHOTO}\norder: 1\n`,
      ],
    ],
  ],
];

/** 讀取建置後的 /courses 頁面 HTML */
function coursesPage() {
  const page = join(root, 'dist/client/courses/index.html');
  return existsSync(page) ? readFileSync(page, 'utf8') : '';
}

/** 取出 /courses 頁面中指定區塊（<section id="...">）的 HTML；其他區塊也有相同字樣時要靠它區隔 */
function extractSection(html, id) {
  const start = html.indexOf(`<section id="${id}"`);
  if (start < 0) return '';
  const end = html.indexOf('</section>', start);
  return end < 0 ? '' : html.slice(start, end);
}

const workshopSection = (html) => extractSection(html, 'workshops');
const meetupSection = (html) => extractSection(html, 'meetup');

/** 交流會舊版寫死的個別照片提示（S2-T3 後頁面不得再出現） */
const MEETUP_OLD_HINTS = [
  '現場學員互動交流・實體聚會合影',
  '占卜交流會照片待補',
  '靈氣交流會照片待補',
];

/**
 * 檢查交流會區塊內照片 <img> 的 srcset／sizes 與無 Lightbox；
 * 回傳問題清單（空陣列代表通過）。
 */
function checkMeetupPhotos(sectionHtml) {
  const problems = [];
  const imgs = sectionHtml.match(/<img[^>]*>/g) ?? [];
  if (imgs.length === 0) {
    problems.push('交流會區塊沒有 <img>');
    return problems;
  }
  for (const img of imgs) {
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

    if (!srcset) problems.push('交流會照片 <img> 沒有 srcset');
    if (originalWidth >= 480 && !entries.some((e) => e.w === 480)) problems.push('srcset 沒有 480w');
    if (originalWidth >= 960 && !entries.some((e) => e.w === 960)) problems.push('srcset 沒有 960w');
    if (originalWidth && entries.some((e) => e.w > originalWidth)) problems.push('srcset 有超過原圖寬度的寬度');
    if (widest && originalWidth && widest.w !== Math.min(originalWidth, 1440)) {
      problems.push(`srcset 最寬為 ${widest.w}w，原圖寬度 ${originalWidth}`);
    }
    if (sizes !== '(min-width: 1024px) 480px, 100vw') {
      problems.push(`sizes 不符：${sizes || '（無）'}`);
    }
    if (src.includes('/assets/courses-g-meetup-v1.webp') || src.includes('/assets/courses-l-meetup-divination-v1.webp')) {
      problems.push(`仍引用網站 repo 舊圖：${src}`);
    }
  }
  if (sectionHtml.includes('data-poster-src') || sectionHtml.includes('workshop-poster-trigger')) {
    problems.push('交流會不應有 Lightbox');
  }
  return problems;
}

/**
 * 檢查海報 <img> 的 srcset／sizes 與 Lightbox 的 data-poster-src；
 * 回傳問題清單（空陣列代表通過）。
 */
function checkPoster(html) {
  const problems = [];
  const img = html.match(/<img[^>]*srcset="[^"]+"[^>]*>/)?.[0] ?? '';
  const srcset = img.match(/srcset="([^"]+)"/)?.[1] ?? '';
  const sizes = img.match(/sizes="([^"]+)"/)?.[1] ?? '';
  const originalWidth = Number.parseInt(img.match(/width="(\d+)"/)?.[1] ?? '0', 10);
  const entries = srcset
    .split(',')
    .map((part) => {
      const [url, descriptor] = part.trim().split(/\s+/);
      return { url, w: Number.parseInt(descriptor, 10) };
    })
    .filter((entry) => entry.url);
  const widest = [...entries].sort((a, b) => b.w - a.w)[0];
  const posterSrc = html.match(/data-poster-src="([^"]+)"/)?.[1] ?? '';

  if (!srcset) problems.push('海報 <img> 沒有 srcset');
  if (!entries.some((e) => e.w === 480)) problems.push('srcset 沒有 480w');
  if (!entries.some((e) => e.w === 960)) problems.push('srcset 沒有 960w');
  if (originalWidth && entries.some((e) => e.w > originalWidth)) problems.push('srcset 有超過原圖寬度的寬度');
  if (widest && originalWidth && widest.w !== Math.min(originalWidth, 1440)) {
    problems.push(`srcset 最寬為 ${widest.w}w，原圖寬度 ${originalWidth}`);
  }
  if (sizes !== '(min-width: 1024px) 270px, (min-width: 768px) 220px, 360px') {
    problems.push(`sizes 不符：${sizes || '（無）'}`);
  }
  if (!widest || posterSrc !== widest.url) problems.push('data-poster-src 不是 srcset 最寬的那張');
  if (posterSrc.includes('images/')) problems.push('data-poster-src 寫到內容 repo 路徑');
  return problems;
}

function build(contentDir = tempRoot) {
  const r = spawnSync(process.execPath, [astroBin, 'build'], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, CONTENT_DIR: contentDir },
  });
  return { code: r.status, out: `${r.stdout}\n${r.stderr}` };
}

function cleanupFixtures() {
  for (const f of created) rmSync(f, { force: true });
  created.clear();
}

function cleanupAll() {
  cleanupFixtures();
  rmSync(tempRoot, { recursive: true, force: true });
  // 測試期間的 build 會把 Astro content data store 與 .astro/ 產物指向 tempRoot；
  // 刪除 tempRoot 後必須一併清掉，避免下一次預設 build 沿用過期 filePath 觸發 ImageNotFound。
  rmSync(join(root, 'node_modules/.astro/data-store.json'), { force: true });
  rmSync(join(root, '.astro'), { recursive: true, force: true });
}

/** 寫入測試文章；檔案已存在即拋錯中止（flag 'wx'），不覆寫任何既有檔案 */
function writeFixture(ext, content) {
  cleanupFixtures();
  const f = join(blogDir, `${PREFIX}.${ext}`);
  writeFileSync(f, content, { flag: 'wx' });
  created.add(f);
}

let failed = 0;
const report = (ok, name, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? '✅' : '❌'} ${name}${detail ? `\n   ${detail}` : ''}`);
};

// 測試文章只寫入 OS 暫存目錄，即使強制中斷殘留也不會成為網站來源；清理分兩道：
// 1. 開始前掃描複製進暫存區的 blogDir，若意外存在檔名相符且帶 MARKER 的殘留測試檔則先清除，
//    檔名相符但無標記的視為真實文章，保留並警告。
const STALE = /^zz-safety-test-\d+-\d+\.mdx?$/;
for (const name of readdirSync(blogDir)) {
  if (!STALE.test(name)) continue;
  const f = join(blogDir, name);
  const [first, second] = readFileSync(f, 'utf8').split(/\r?\n/, 2);
  if (first === '---' && second === MARKER) {
    rmSync(f);
    console.log(`（已清除上次殘留的測試文章：${name}）`);
  } else {
    console.log(`⚠️ ${name} 檔名像測試文章但沒有測試標記，視為真實文章，不刪除`);
  }
}

// 2. Ctrl+C（SIGINT）或被外部終止、逾時（SIGTERM）時盡量清理
for (const [signal, code] of [['SIGINT', 130], ['SIGTERM', 143]]) {
  process.on(signal, () => {
    cleanupAll();
    process.exit(code);
  });
}

try {
  // ---- 工作坊：記憶體內檢查（不需建置） ----
  {
    // 後台 pattern 與 src/lib/courses/youtube-id.ts 必須是同一條正規式（source 與 flags 都相同）
    const configText = readFileSync(join(root, 'public/admin/config.yml'), 'utf8');
    const patternLines = configText
      .split(/\r?\n/)
      .filter((line) => line.includes('/^https://') && line.includes('youtube\\.com/shorts'));
    const literal = patternLines.length === 1 ? patternLines[0].trim().match(/^-\s*'(.*)'\s*$/) : null;
    const compiled = literal ? sveltiaGetRegex(literal[1]) : null;
    const ok =
      compiled !== null &&
      compiled.source === YOUTUBE_SHORTS_PATTERN.source &&
      compiled.flags === YOUTUBE_SHORTS_PATTERN.flags;
    report(
      ok,
      '後台 pattern 與 src/lib/courses/youtube-id.ts 是同一條正規式',
      ok ? '' : `config.yml 取到 ${patternLines.length} 條 pattern，flags=${compiled?.flags}`,
    );
  }
  {
    // Shorts 正規式的正反例（cms-plan 第五節第 2 小節）
    const accept = [
      'https://www.youtube.com/shorts/dQw4w9WgXcQ',
      'https://youtube.com/shorts/dQw4w9WgXcQ',
      'https://m.youtube.com/shorts/dQw4w9WgXcQ',
      'https://WWW.YOUTUBE.COM/shorts/dQw4w9WgXcQ',
      'https://www.youtube.com/shorts/dQw4w9WgXcQ/',
      'https://www.youtube.com/shorts/dQw4w9WgXcQ?feature=share',
      'https://www.youtube.com/shorts/dQw4w9WgXcQ/?t=43',
      'https://www.youtube.com/shorts/dQw4w9WgXcQ#top',
      'https://www.youtube.com/shorts/a-b_C123456',
    ];
    const reject = [
      'http://www.youtube.com/shorts/dQw4w9WgXcQ',
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtu.be/dQw4w9WgXcQ',
      'https://www.youtube.com/embed/dQw4w9WgXcQ',
      'https://www.youtube.com/live/dQw4w9WgXcQ',
      'https://www.youtube.com/shorts/dQw4w9WgXc',
      'https://www.youtube.com/shorts/dQw4w9WgXcQQ',
      'https://music.youtube.com/shorts/dQw4w9WgXcQ',
      'https://youtube.com.evil.com/shorts/dQw4w9WgXcQ',
      'https://www.youtube-nocookie.com/shorts/dQw4w9WgXcQ',
      'https://www.m.youtube.com/shorts/dQw4w9WgXcQ',
      'https://www.youtube.com/shorts/dQw4w9WgXcQ//',
      'https://www.youtube.com/shorts/dQw4w9WgXcQ/extra',
      'https://example.com/not-youtube',
    ];
    const wrongAccept = accept.filter((url) => !YOUTUBE_SHORTS_PATTERN.test(url));
    const wrongReject = reject.filter((url) => YOUTUBE_SHORTS_PATTERN.test(url));
    const ok = wrongAccept.length === 0 && wrongReject.length === 0;
    report(
      ok,
      'Shorts 正規式：正例全收、反例全拒',
      ok ? '' : `應收卻拒：${wrongAccept.join('、')}；應拒卻收：${wrongReject.join('、')}`,
    );
    const id = parseYoutubeId('https://www.youtube.com/shorts/dQw4w9WgXcQ?t=43');
    const idOk = id === 'dQw4w9WgXcQ' && parseYoutubeId('https://youtu.be/dQw4w9WgXcQ') === null;
    report(idOk, 'parseYoutubeId 只取出 Shorts 編號', idOk ? '' : `id=${id}`);
  }

  // ---- 工作坊：建置案例 ----
  // 沒有 workshops/ 目錄：整區零筆是合法狀態，建置必須成功，頁面顯示籌備句
  resetDir(workshopsDir);
  {
    const { code, out } = build();
    const html = code === 0 ? coursesPage() : '';
    const missing = ['近期工作坊籌備中，敬請期待', '主題工作坊', '實體交流會'].filter((s) => !html.includes(s));
    const ok = code === 0 && missing.length === 0;
    report(
      ok,
      '應通過：沒有 workshops/ 目錄（整區零筆，頁面顯示籌備句）',
      ok ? '' : `exit=${code}；頁面缺少：${missing.join('、') || '（無）'}\n${out.slice(-800)}`,
    );
  }
  // 有空的 workshops/（裡面沒有 .md）：建置必須成功，頁面顯示籌備句
  resetDir(workshopsDir);
  mkdirSync(workshopsDir, { recursive: true });
  {
    const { code, out } = build();
    const html = code === 0 ? coursesPage() : '';
    const missing = ['近期工作坊籌備中，敬請期待', '主題工作坊', '實體交流會'].filter((s) => !html.includes(s));
    const ok = code === 0 && missing.length === 0;
    report(
      ok,
      '應通過：workshops/ 存在但沒有 .md（頁面顯示籌備句）',
      ok ? '' : `exit=${code}；頁面缺少：${missing.join('、') || '（無）'}\n${out.slice(-800)}`,
    );
  }

  seedImage(workshopsDir, WORKSHOP_POSTER);

  for (const [name, frontmatter, expected] of workshopMustFail) {
    cleanupFixtures();
    writeWorkshop('zz-workshop-test', frontmatter);
    const { code, out } = build();
    const ok = code !== 0 && out.includes(expected);
    report(ok, `應失敗：${name}`, ok ? '' : `exit=${code}，輸出未含「${expected}」\n${out.slice(-800)}`);
  }

  for (const [name, files] of workshopMustPass) {
    cleanupFixtures();
    for (const [slug, frontmatter] of files) writeWorkshop(slug, frontmatter);
    const { code, out } = build();
    report(code === 0, `應通過：${name}`, code === 0 ? '' : `exit=${code}\n${out.slice(-800)}`);
  }

  // ---- 工作坊：頁面斷言（/courses） ----
  {
    // 沒有媒體：卡片顯示「宣傳素材籌備中」，且不是整區籌備句
    cleanupFixtures();
    writeWorkshop('no-media', `title: 無媒體工作坊\n${WORKSHOP_MIN}subtitle: 副標\nbadge: 標籤\n`);
    const { code, out } = build();
    const html = code === 0 ? coursesPage() : '';
    const ok = code === 0 && html.includes('宣傳素材籌備中') && !html.includes('近期工作坊籌備中，敬請期待');
    report(ok, '應通過：工作坊沒有媒體（顯示宣傳素材籌備中）', ok ? '' : `exit=${code}\n${out.slice(-800)}`);
  }
  {
    // 不填副標與標籤：不輸出副標那一列、沒有分隔的「•」、沒有空的標籤元素
    cleanupFixtures();
    writeWorkshop('no-subtitle-badge', `title: 無副標無標籤工作坊\n${WORKSHOP_MIN}`);
    const { code, out } = build();
    const html = code === 0 ? coursesPage() : '';
    const problems = [];
    if (html.includes('•')) problems.push('仍有分隔用的「•」');
    if (html.includes('gap-1.5 sm:gap-2 mb-1')) problems.push('仍有副標那一列');
    if (html.includes('rounded-full bg-white/20 backdrop-blur-md text-white border border-white/20 tracking-wider')) {
      problems.push('仍有標籤元素');
    }
    const ok = code === 0 && problems.length === 0;
    report(ok, '應通過：工作坊不填副標與標籤（不留空白列與空標籤）', ok ? '' : `exit=${code}；${problems.join('、')}\n${out.slice(-800)}`);
  }
  {
    // YouTube 網址含 t=43s：播放器從頭播放（embed 網址不帶 t=／start=）
    cleanupFixtures();
    writeWorkshop(
      'shorts-t',
      `title: 短影音工作坊\n${WORKSHOP_MIN}media:\n  type: youtube\n  url: https://www.youtube.com/shorts/dQw4w9WgXcQ?t=43s\n`,
    );
    const { code, out } = build();
    const html = code === 0 ? coursesPage() : '';
    const iframe = html.match(/<iframe[^>]*src="([^"]+)"/)?.[1] ?? '';
    const ok =
      code === 0 &&
      iframe === 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ' &&
      !iframe.includes('t=') &&
      !iframe.includes('start=');
    report(ok, '應通過：Shorts 網址含 t=43s（播放器從頭播放）', ok ? '' : `exit=${code}；iframe src=${iframe}\n${out.slice(-800)}`);
  }
  {
    // 排序：有 order 的在前，沒有 order 的排最後
    // （標題與 id 都刻意讓有 order 的排在後面，order 邏輯失效時兩種後備排序都會翻轉，才測得出來）
    cleanupFixtures();
    writeWorkshop('a-unordered', `title: 乙工作坊\n${WORKSHOP_MIN}`);
    writeWorkshop('z-ordered', `title: 甲工作坊\n${WORKSHOP_MIN}order: 1\n`);
    const { code, out } = build();
    const html = code === 0 ? coursesPage() : '';
    const iOrdered = html.indexOf('甲工作坊');
    const iUnordered = html.indexOf('乙工作坊');
    const ok = code === 0 && iOrdered >= 0 && iUnordered >= 0 && iOrdered < iUnordered;
    report(ok, '應通過：order 有值者排在沒有 order 者之前', ok ? '' : `exit=${code}；甲=${iOrdered} 乙=${iUnordered}\n${out.slice(-800)}`);
  }
  {
    // 空的學習重點／課綱清單：不輸出空的區塊標題
    cleanupFixtures();
    writeWorkshop('empty-lists', `title: 空清單工作坊\n${WORKSHOP_MIN}highlights: []\nschedule: []\n`);
    const { code, out } = build();
    const section = code === 0 ? workshopSection(coursesPage()) : '';
    const problems = [];
    if (section.includes('✦ 學習重點 Highlights')) problems.push('仍有空的學習重點區塊');
    if (section.includes('✦ 課綱主題規劃 Schedule')) problems.push('仍有空的課綱區塊');
    const ok = code === 0 && problems.length === 0;
    report(ok, '應通過：學習重點與課綱為空清單（不輸出區塊標題）', ok ? '' : `exit=${code}；${problems.join('、')}\n${out.slice(-800)}`);
  }
  {
    // 學習重點有空白項目：頁面不出現沒有文字的項目
    cleanupFixtures();
    writeWorkshop('blank-highlight', `title: 空白項目工作坊\n${WORKSHOP_MIN}highlights:\n  - 第一點\n  - '   '\n  - 第三點\n`);
    const { code, out } = build();
    const section = code === 0 ? workshopSection(coursesPage()) : '';
    const problems = [];
    // 學習重點的項目圓點（工作坊區塊內），三條應只渲染兩條有文字的
    const bullets = section.match(/rounded-full bg-accent-blue dark:bg-moon-blue shrink-0/g) ?? [];
    if (bullets.length !== 2) problems.push(`學習重點項目數為 ${bullets.length}（應為 2，空白項目不渲染）`);
    if (!section.includes('第一點') || !section.includes('第三點')) problems.push('有內容的學習重點沒渲染');
    const ok = code === 0 && problems.length === 0;
    report(ok, '應通過：學習重點有空白項目（不渲染空項目）', ok ? '' : `exit=${code}；${problems.join('、')}\n${out.slice(-800)}`);
  }
  {
    // 海報：srcset（480w／960w／原寸）、sizes 與 data-poster-src（srcset 最寬的那張）
    cleanupFixtures();
    writeWorkshop('poster', `title: 海報工作坊\n${WORKSHOP_MIN}media:\n  type: image\n  src: images/${WORKSHOP_POSTER}\n`);
    const { code, out } = build();
    const section = code === 0 ? workshopSection(coursesPage()) : '';
    const problems = code === 0 ? checkPoster(section) : ['建置失敗'];
    report(
      code === 0 && problems.length === 0,
      '應通過：海報有 srcset（480w／960w／原寸）與 sizes，data-poster-src 為最寬那張',
      problems.length === 0 ? '' : `exit=${code}；${problems.join('、')}\n${out.slice(-800)}`,
    );
  }
  {
    // 正式內容那次 build（預設 CONTENT_DIR）：工作坊海報、交流會三卡與照片 srcset／sizes、A1 回歸
    const { code, out } = build(sourceContentDir);
    if (code !== 0) {
      report(false, '正式內容建置（預設 CONTENT_DIR）', `exit=${code}\n${out.slice(-800)}`);
    } else {
      const html = coursesPage();
      const wsSection = workshopSection(html);
      if (!wsSection.includes('data-poster-src')) {
        console.log('⏭ 正式內容目前沒有工作坊海報，略過海報 srcset 檢查');
      } else {
        const problems = checkPoster(wsSection);
        report(problems.length === 0, '正式內容：海報 srcset／sizes／data-poster-src 正確', problems.join('、'));
      }
      const mtSection = meetupSection(html);
      if (mtSection.includes('近期交流會籌備中，敬請期待')) {
        console.log('⏭ 正式內容目前沒有交流會，略過交流會照片 srcset 檢查');
      } else {
        const problems = checkMeetupPhotos(mtSection);
        const iMeta = mtSection.indexOf('命理交流會');
        const iDiv = mtSection.indexOf('占卜交流會');
        const iReiki = mtSection.indexOf('靈氣交流會');
        if (iMeta < 0 || iDiv < 0 || iReiki < 0 || !(iMeta < iDiv && iDiv < iReiki)) {
          problems.push(`交流會順序或標題異常（命理=${iMeta} 占卜=${iDiv} 靈氣=${iReiki}）`);
        }
        if (!mtSection.includes('照片籌備中')) problems.push('靈氣交流會缺少「照片籌備中」');
        if (!mtSection.includes('敬請期待')) problems.push('空場次交流會缺少「敬請期待」');
        if (!mtSection.includes('1/2（六）') || !mtSection.includes('時段待公布')) {
          problems.push('靈氣交流會缺少場次原文');
        }
        for (const hint of MEETUP_OLD_HINTS) {
          if (mtSection.includes(hint)) problems.push(`仍有舊照片提示「${hint}」`);
        }
        if (mtSection.includes('活動照')) problems.push('仍有舊佔位字樣「活動照」');
        if (html.includes('課程-')) problems.push('頁面仍有卡片代碼「課程-」（A1 回歸）');
        report(problems.length === 0, '正式內容：交流會三卡、照片 srcset／sizes、無舊提示與無卡片代碼', problems.join('、'));
      }
    }
  }

  // ---- 實體交流會：建置案例 ----
  // 沒有 meetups/ 目錄：整區零筆是合法狀態，建置必須成功，頁面顯示籌備句且不含舊提示
  cleanupFixtures();
  resetDir(meetupsDir);
  {
    const { code, out } = build();
    const html = code === 0 ? coursesPage() : '';
    const section = meetupSection(html);
    const problems = [];
    if (!section.includes('近期交流會籌備中，敬請期待')) problems.push('缺少「近期交流會籌備中，敬請期待」');
    if (!section.includes('實體交流會')) problems.push('缺少「實體交流會」標題');
    for (const hint of MEETUP_OLD_HINTS) {
      if (html.includes(hint)) problems.push(`仍有舊提示「${hint}」`);
    }
    const ok = code === 0 && problems.length === 0;
    report(
      ok,
      '應通過：沒有 meetups/ 目錄（整區零筆，頁面顯示籌備句且不含舊提示）',
      ok ? '' : `exit=${code}；${problems.join('、')}\n${out.slice(-800)}`,
    );
  }
  // 有空的 meetups/（裡面沒有 .md）：建置必須成功，頁面顯示籌備句且不含舊提示
  resetDir(meetupsDir);
  mkdirSync(meetupsDir, { recursive: true });
  {
    const { code, out } = build();
    const html = code === 0 ? coursesPage() : '';
    const section = meetupSection(html);
    const problems = [];
    if (!section.includes('近期交流會籌備中，敬請期待')) problems.push('缺少「近期交流會籌備中，敬請期待」');
    if (!section.includes('實體交流會')) problems.push('缺少「實體交流會」標題');
    for (const hint of MEETUP_OLD_HINTS) {
      if (html.includes(hint)) problems.push(`仍有舊提示「${hint}」`);
    }
    const ok = code === 0 && problems.length === 0;
    report(
      ok,
      '應通過：meetups/ 存在但沒有 .md（頁面顯示籌備句且不含舊提示）',
      ok ? '' : `exit=${code}；${problems.join('、')}\n${out.slice(-800)}`,
    );
  }

  seedImage(meetupsDir, MEETUP_PHOTO);

  for (const [name, frontmatter, expected] of meetupMustFail) {
    cleanupFixtures();
    writeMeetup('zz-meetup-test', frontmatter);
    const { code, out } = build();
    const ok = code !== 0 && out.includes(expected);
    report(ok, `應失敗：${name}`, ok ? '' : `exit=${code}，輸出未含「${expected}」\n${out.slice(-800)}`);
  }

  for (const [name, files] of meetupMustPass) {
    cleanupFixtures();
    for (const [slug, frontmatter] of files) writeMeetup(slug, frontmatter);
    const { code, out } = build();
    report(code === 0, `應通過：${name}`, code === 0 ? '' : `exit=${code}\n${out.slice(-800)}`);
  }

  // ---- 實體交流會：頁面斷言（/courses） ----
  {
    // 無照片、不寫 topics／note：只顯示「照片籌備中」、不含舊提示、沒有空主題標籤與空備註、空場次顯示「敬請期待」
    cleanupFixtures();
    writeMeetup('no-image-minimal', MEETUP_MIN);
    const { code, out } = build();
    const section = code === 0 ? meetupSection(coursesPage()) : '';
    const problems = [];
    if (!section.includes('照片籌備中')) problems.push('缺少「照片籌備中」');
    if (section.includes('近期交流會籌備中，敬請期待')) problems.push('不應顯示整區籌備句');
    if (!section.includes('敬請期待')) problems.push('空場次缺少「敬請期待」');
    if (section.includes('活動照')) problems.push('仍有舊佔位字樣「活動照」');
    for (const hint of MEETUP_OLD_HINTS) {
      if (section.includes(hint)) problems.push(`仍有舊提示「${hint}」`);
    }
    if (section.includes('✦')) problems.push('不填 note 與 topics 時不應輸出「✦」標籤或備註列');
    const ok = code === 0 && problems.length === 0;
    report(
      ok,
      '應通過：交流會無照片、無主題、無附註（顯示照片籌備中、無舊提示、無空標籤）',
      ok ? '' : `exit=${code}；${problems.join('、')}\n${out.slice(-800)}`,
    );
  }
  {
    // 主題含空白項目：不渲染空白標籤
    cleanupFixtures();
    writeMeetup('blank-topic', `${MEETUP_MIN}topics:\n  - 占星\n  - '   '\n  - 八字\n`);
    const { code, out } = build();
    const section = code === 0 ? meetupSection(coursesPage()) : '';
    const problems = [];
    const tags = section.match(/✦ [^<]+/g) ?? [];
    if (tags.length !== 2) problems.push(`主題標籤數為 ${tags.length}（應為 2，空白項目不渲染）`);
    if (!section.includes('✦ 占星') || !section.includes('✦ 八字')) problems.push('有內容的主題沒渲染');
    const ok = code === 0 && problems.length === 0;
    report(
      ok,
      '應通過：交流會主題有空白項目（不渲染空標籤）',
      ok ? '' : `exit=${code}；${problems.join('、')}\n${out.slice(-800)}`,
    );
  }
  {
    // 排序：有 order 的在前，沒有 order 的排最後
    cleanupFixtures();
    writeMeetup('a-unordered', 'title: 乙交流會\nfee: 300元 / 人\ndescription: 測試說明\n');
    writeMeetup('z-ordered', 'title: 甲交流會\nfee: 300元 / 人\ndescription: 測試說明\norder: 1\n');
    const { code, out } = build();
    const section = code === 0 ? meetupSection(coursesPage()) : '';
    const iOrdered = section.indexOf('甲交流會');
    const iUnordered = section.indexOf('乙交流會');
    const ok = code === 0 && iOrdered >= 0 && iUnordered >= 0 && iOrdered < iUnordered;
    report(
      ok,
      '應通過：交流會 order 有值者排在沒有 order 者之前',
      ok ? '' : `exit=${code}；甲=${iOrdered} 乙=${iUnordered}\n${out.slice(-800)}`,
    );
  }

  for (const [name, body, expected] of mustFail) {
    writeFixture('md', fm() + body + '\n');
    const { code, out } = build();
    const ok = code !== 0 && out.includes(expected);
    report(ok, `應失敗：${name}`, ok ? '' : `exit=${code}，輸出未含「${expected}」`);
  }

  for (const [name, extra, body, expects] of mustPass) {
    writeFixture('md', fm(extra) + body + '\n');
    const { code, out } = build();
    const page = join(root, 'dist/client/blog', PREFIX, 'index.html');
    const html = existsSync(page) ? readFileSync(page, 'utf8') : '';
    const missing = expects.filter((s) => !html.includes(s));
    const ok = code === 0 && missing.length === 0;
    report(ok, `應通過：${name}`, ok ? '' : `exit=${code}；頁面缺少：${missing.join('、') || '（無）'}\n${out.slice(-800)}`);
  }

  // .mdx 不被讀取：放一篇 .mdx，建置應通過且不產生該頁
  writeFixture('mdx', fm() + 'export const x = 1\n\n內文\n');
  {
    const { code } = build();
    const page = join(root, 'dist/client/blog', PREFIX, 'index.html');
    const ok = code === 0 && !existsSync(page);
    report(ok, '.mdx 檔被忽略、不產生頁面', ok ? '' : `exit=${code}`);
  }

  // CONTENT_DIR 指向不存在目錄時 build 必須非零失敗
  cleanupFixtures();
  {
    const missingDir = join(tempRoot, '__missing__');
    const { code, out } = build(missingDir);
    const ok = code !== 0 && out.includes('找不到內容目錄') && out.includes(join(missingDir, 'blog'));
    report(ok, '應失敗：CONTENT_DIR 指向不存在目錄', ok ? '' : `exit=${code}，輸出：\n${out.slice(-800)}`);
  }
} finally {
  cleanupAll();
}

console.log(failed === 0 ? '\n全部通過' : `\n${failed} 項未通過`);
process.exit(failed === 0 ? 0 : 1);
