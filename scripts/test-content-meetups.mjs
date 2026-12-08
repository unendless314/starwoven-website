// 實體交流會 collection 建置閘與頁面斷言測試（由 scripts/test-content-safety.mjs 統一啟動）。
// 規則見 CMS 規格書第五節第 3 小節與 docs/specs/courses-cms-plan.md 第三節。

import { mkdirSync } from 'node:fs';

/** 交流會測試用的照片檔名 */
const MEETUP_PHOTO = 'meetup-test-photo.webp';

/** 交流會測試用的最小合法 frontmatter */
const MEETUP_MIN = 'title: 測試交流會\nfee: 300元 / 人\ndescription: 測試說明\n';

/** 交流會舊版寫死的個別照片提示（S2-T3 後頁面不得再出現） */
const MEETUP_OLD_HINTS = [
  '現場學員互動交流・實體聚會合影',
  '占卜交流會照片待補',
  '靈氣交流會照片待補',
];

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

/** 檢查正式內容建置出的 /courses 交流會區塊與 A1 卡片代碼回歸 */
export function checkOfficialMeetups(html, { extractSection, report }) {
  const mtSection = extractSection(html, 'meetup');
  if (mtSection.includes('近期交流會籌備中，敬請期待')) {
    console.log('⏭ 正式內容目前沒有交流會，略過交流會照片 srcset 檢查');
    return;
  }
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

/** 執行實體交流會的暫存建置閘與頁面斷言案例 */
export function runMeetupTests({
  meetupsDir,
  writeEntry,
  resetDir,
  seedImage,
  cleanupFixtures,
  build,
  coursesPage,
  extractSection,
  report,
}) {
  const writeMeetup = (slug, frontmatter) => writeEntry(meetupsDir, slug, frontmatter);
  const meetupSection = (html) => extractSection(html, 'meetup');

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
}
