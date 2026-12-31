// 影片頁「星靈放映室」（`/videos`）CMS collection 建置閘與頁面斷言測試
// （由 scripts/test-content-safety.mjs 統一啟動）。
// 規則見 docs/specs/home-videos-cms-plan.md 第六、八節與 videos-plan.md。

import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { VIDEO_URL_PATTERN } from '../src/lib/videos/helpers.ts';

/** 正式遷移的 6 支短影音（依發布日期新到舊） */
const OFFICIAL_SHORTS = [
  { id: 'ebSagculC14', title: '不同流派的占星，會有差別嗎👀' },
  { id: 'oNwTSOM2HIU', title: '當命理師看到你的盤說是小三⋯' },
  { id: 'vSXSJDs4l8I', title: '阿卡西日常練習~跟可愛的毛毛助教一起用阿卡西讀已知問題~' },
  { id: 'BBqdXe440wY', title: '占星預測回顧-蔣萬安🆚沈伯洋' },
  { id: 'OJCN9YghyXQ', title: '占星解惑：上升星座🆚太陽星座' },
  { id: 'Ct0UGFrbAfk', title: '你的長相星盤都決定好了！？' },
];

/** 應讓建置失敗的影片案例：[名稱, frontmatter, 錯誤訊息須包含的字] */
const videoMustFail = [
  ['影片缺標題', "url: 'https://www.youtube.com/shorts/ebSagculC14'\npublishedAt: '2026-12-06'\n", '標題必填'],
  ['影片標題為純空白', "title: '   '\nurl: 'https://www.youtube.com/shorts/ebSagculC14'\npublishedAt: '2026-12-06'\n", '標題不可為空'],
  ['影片缺網址', "title: '測試影片'\npublishedAt: '2026-12-06'\n", 'YouTube 網址必填'],
  ['影片網址為 http://', "title: '測試影片'\nurl: 'http://www.youtube.com/watch?v=AbCdEfGhIjK'\npublishedAt: '2026-12-06'\n", '只接受 YouTube 完整影片網址'],
  ['影片網址為 /embed/', "title: '測試影片'\nurl: 'https://www.youtube.com/embed/AbCdEfGhIjK'\npublishedAt: '2026-12-06'\n", '只接受 YouTube 完整影片網址'],
  ['影片網址為 /live/', "title: '測試影片'\nurl: 'https://www.youtube.com/live/AbCdEfGhIjK'\npublishedAt: '2026-12-06'\n", '只接受 YouTube 完整影片網址'],
  ['影片網址為 youtu.be/<id>/extra', "title: '測試影片'\nurl: 'https://youtu.be/AbCdEfGhIjK/extra'\npublishedAt: '2026-12-06'\n", '只接受 YouTube 完整影片網址'],
  ['影片網址為 javascript:', "title: '測試影片'\nurl: 'javascript:alert(1)'\npublishedAt: '2026-12-06'\n", '只接受 YouTube 完整影片網址'],
  ['影片網址為大寫 /WATCH', "title: '測試影片'\nurl: 'https://www.youtube.com/WATCH?v=AbCdEfGhIjK'\npublishedAt: '2026-12-06'\n", '只接受 YouTube 完整影片網址'],
  ['影片網址為非 YouTube', "title: '測試影片'\nurl: 'https://vimeo.com/123456789'\npublishedAt: '2026-12-06'\n", '只接受 YouTube 完整影片網址'],
  ['影片缺發布日期', "title: '測試影片'\nurl: 'https://www.youtube.com/shorts/ebSagculC14'\n", '發布日期格式不正確'],
  ['影片發布日期為空白', "title: '測試影片'\nurl: 'https://www.youtube.com/shorts/ebSagculC14'\npublishedAt: ''\n", '發布日期格式不正確'],
  ['影片發布日期不存在（2026-02-30）', "title: '測試影片'\nurl: 'https://www.youtube.com/shorts/ebSagculC14'\npublishedAt: '2026-02-30'\n", '發布日期格式不正確'],
  ['影片發布日期為布林值', "title: '測試影片'\nurl: 'https://www.youtube.com/shorts/ebSagculC14'\npublishedAt: false\n", '發布日期格式不正確'],
];

/** 擷取頁面上所有 data-video-trigger 按鈕的 embed 與 title 屬性 */
function extractTriggers(html) {
  const matches = [
    ...html.matchAll(/<button\b[^>]*\bdata-video-trigger\b[^>]*>/g),
  ];
  return matches.map((m) => {
    const tag = m[0];
    return {
      embed: tag.match(/data-video-embed="([^"]+)"/)?.[1] ?? '',
      title: tag.match(/data-video-title="([^"]+)"/)?.[1] ?? '',
    };
  });
}

/** 檢查桌機與手機選單中的「星靈放映室」位於「星靈專欄」之後 */
function checkNavbarVideosLink(html) {
  const problems = [];
  const desktopNav = html.match(/<nav\b[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? '';
  const mobileMenu = html.match(/<div[^>]*id="mobile-menu"[^>]*>([\s\S]*?)<\/div>\s*<\/header>/)?.[1] ?? '';

  for (const [label, block] of [['桌機導覽列', desktopNav], ['手機選單', mobileMenu]]) {
    if (!block) {
      problems.push(`找不到${label}`);
      continue;
    }
    const iBlog = block.indexOf('href="/blog"');
    const iVideos = block.indexOf('href="/videos"');
    const iAstro = block.indexOf('href="/astro-cards"');
    if (iVideos < 0 || !block.includes('星靈放映室')) {
      problems.push(`${label}缺少「星靈放映室」(/videos)`);
    } else if (!(iBlog >= 0 && iBlog < iVideos && (iAstro < 0 || iVideos < iAstro))) {
      problems.push(`${label}的「星靈放映室」未排在「星靈專欄」之後`);
    }
  }
  return problems;
}

/** 檢查正式內容建置出的 /videos 頁面 */
export function checkOfficialVideos(html, { report }) {
  const problems = [];
  if (!html) {
    report(false, '正式內容：/videos 頁面存在', '找不到 dist/client/videos/index.html');
    return;
  }

  if (/name="robots"[^>]*noindex/i.test(html)) {
    problems.push('/videos 仍含 robots noindex');
  }
  if (!html.includes('星靈放映室：完整影片與短影音，依發布時間由新到舊排列，點下封面即可直接播放。')) {
    problems.push('meta description 遭到改動');
  }
  if (!html.includes('這裡可看完整影片與短影音，依發布時間由新到舊排列；點下封面就能直接播放。')) {
    problems.push('頁首簡介遭到改動');
  }
  if (html.includes('videos-long-heading')) {
    problems.push('正式內容不應輸出「完整影片」區');
  }
  if (!html.includes('videos-short-heading')) {
    problems.push('缺少「短影音」區');
  }
  if (html.includes('精彩影片籌備中，敬請期待')) {
    problems.push('有影片時不應顯示全空籌備提示');
  }
  if (html.includes('<iframe')) {
    problems.push('初始 HTML 不應預先載入 YouTube <iframe>');
  }

  const triggers = extractTriggers(html);
  if (triggers.length !== OFFICIAL_SHORTS.length) {
    problems.push(`影片張數為 ${triggers.length}（預期 ${OFFICIAL_SHORTS.length}）`);
  } else {
    OFFICIAL_SHORTS.forEach((expected, i) => {
      const actual = triggers[i];
      const expectedEmbed = `https://www.youtube-nocookie.com/embed/${expected.id}?autoplay=1`;
      if (actual.title !== expected.title) {
        problems.push(`第 ${i + 1} 支標題不符：${actual.title}`);
      }
      if (actual.embed !== expectedEmbed) {
        problems.push(`第 ${i + 1} 支 embed 不符：${actual.embed}`);
      }
      if (!html.includes(`https://i.ytimg.com/vi/${expected.id}/oardefault.jpg`)) {
        problems.push(`第 ${i + 1} 支缺 oardefault.jpg 主封面`);
      }
      if (!html.includes(`data-fallback-src="https://i.ytimg.com/vi/${expected.id}/hqdefault.jpg"`)) {
        problems.push(`第 ${i + 1} 支缺 hqdefault.jpg 降級封面`);
      }
    });
  }

  problems.push(...checkNavbarVideosLink(html));

  report(
    problems.length === 0,
    '正式內容：/videos 無 noindex、導覽列正確、僅顯示 6 支短影音且封面與播放器規則保留',
    problems.join('、'),
  );
}

/** 執行影片頁 CMS 設定檢查與建置案例 */
export function runVideoTests({
  root,
  videosDir,
  sveltiaGetRegex,
  writeEntry,
  resetDir,
  cleanupFixtures,
  build,
  videosPage,
  report,
}) {
  const writeVideo = (slug, frontmatter) => writeEntry(videosDir, slug, frontmatter);

  // ---- 後台設定檢查（記憶體內） ----
  {
    const configText = readFileSync(join(root, 'public/admin/config.yml'), 'utf8');
    const videosStart = configText.indexOf('- name: videos');
    const videosSection = videosStart >= 0 ? configText.slice(videosStart) : '';
    const patternLine = videosSection
      .split(/\r?\n/)
      .find((line) => line.includes('/^https://') && line.includes('youtu\\.be'));
    const literal = patternLine ? patternLine.trim().match(/^-\s*'(.*)'\s*$/) : null;
    const compiled = literal ? sveltiaGetRegex(literal[1]) : null;
    const patternOk =
      compiled !== null &&
      compiled.source === VIDEO_URL_PATTERN.source &&
      compiled.flags === VIDEO_URL_PATTERN.flags &&
      compiled.flags === '';
    const noReorder = videosSection.length > 0 && !/^\s*reorder\s*:/m.test(videosSection);
    const noDefault = videosSection.length > 0 && !/\bdefault\s*:/m.test(videosSection);
    report(
      patternOk && noReorder && noDefault,
      '後台 videos 設定：三格式 pattern 無 i 旗標、無 reorder、選填欄位無 default',
      patternOk && noReorder && noDefault
        ? ''
        : `patternOk=${patternOk}、noReorder=${noReorder}、noDefault=${noDefault}`,
    );
  }

  // ---- 缺目錄：0 筆合法，保留頁首並顯示「精彩影片籌備中，敬請期待」 ----
  cleanupFixtures();
  resetDir(videosDir);
  {
    const { code, out } = build();
    const html = code === 0 ? videosPage() : '';
    const problems = [];
    if (!html.includes('星靈放映室')) problems.push('缺少頁首標題');
    if (!html.includes('精彩影片籌備中，敬請期待')) problems.push('缺少全空籌備提示');
    if (html.includes('videos-long-heading') || html.includes('videos-short-heading')) {
      problems.push('0 筆時不應輸出任何分區');
    }
    const ok = code === 0 && problems.length === 0;
    report(
      ok,
      '應通過：沒有 videos/ 目錄（保留頁首並顯示籌備提示、不輸出分區）',
      ok ? '' : `exit=${code}；${problems.join('、')}\n${out.slice(-800)}`,
    );
  }

  // ---- 空目錄（無 .md） ----
  resetDir(videosDir);
  mkdirSync(videosDir, { recursive: true });
  {
    const { code, out } = build();
    const html = code === 0 ? videosPage() : '';
    const ok =
      code === 0 &&
      html.includes('星靈放映室') &&
      html.includes('精彩影片籌備中，敬請期待') &&
      !html.includes('videos-long-heading') &&
      !html.includes('videos-short-heading');
    report(
      ok,
      '應通過：videos/ 存在但沒有 .md（保留頁首並顯示籌備提示）',
      ok ? '' : `exit=${code}\n${out.slice(-800)}`,
    );
  }

  // ---- 應失敗案例 ----
  for (const [name, frontmatter, expected] of videoMustFail) {
    cleanupFixtures();
    writeVideo('zz-video-fail', frontmatter);
    const { code, out } = build();
    const ok = code !== 0 && out.includes(expected);
    report(ok, `應失敗：${name}`, ok ? '' : `exit=${code}，輸出未含「${expected}」\n${out.slice(-800)}`);
  }

  // ---- 只有長片（同時驗證帶引號與不帶引號 publishedAt、t= 忽略、選填欄位留空與標籤正規化） ----
  {
    cleanupFixtures();
    writeVideo(
      'long-older',
      "title: '較舊長片'\nurl: 'https://youtu.be/LmNoPqRsTuV?t=99'\npublishedAt: 2026-11-01\ndescription: ''\ntags: ''\n",
    );
    writeVideo(
      'long-newer',
      "title: '較新長片'\nurl: 'https://www.youtube.com/watch?list=PL1&v=AbCdEfGhIjK&t=43s'\npublishedAt: '2026-12-10'\ndescription: '測試長片簡介'\ntags:\n  - '  占星 '\n  - '占星'\n  - ''\n  - '星盤'\n  - '塔羅'\n  - '第四個不顯示'\n",
    );
    const { code, out } = build();
    const html = code === 0 ? videosPage() : '';
    const triggers = extractTriggers(html);
    const problems = [];
    if (!html.includes('videos-long-heading')) problems.push('缺少「完整影片」區');
    if (html.includes('videos-short-heading')) problems.push('只有長片時不應輸出「短影音」區');
    if (html.includes('精彩影片籌備中，敬請期待')) problems.push('有影片時不應顯示全空提示');
    if (triggers.map((t) => t.title).join(',') !== '較新長片,較舊長片') {
      problems.push(`長片排序不符：${triggers.map((t) => t.title).join(',')}`);
    }
    if (triggers[0]?.embed !== 'https://www.youtube-nocookie.com/embed/AbCdEfGhIjK?autoplay=1') {
      problems.push(`長片 embed 應忽略 t=：${triggers[0]?.embed}`);
    }
    if (!html.includes('2026/12/10') || !html.includes('2026/11/01')) {
      problems.push('發布日期顯示不符');
    }
    if (!html.includes('測試長片簡介')) problems.push('缺少長片簡介');
    if (!html.includes('#占星') || !html.includes('#星盤') || !html.includes('#塔羅')) {
      problems.push('缺少前 3 個正規化標籤');
    }
    if (html.includes('#第四個不顯示')) problems.push('長片不應顯示第 4 個標籤');
    const ok = code === 0 && problems.length === 0;
    report(
      ok,
      '應通過：只有長片（單引號與無引號日期、新到舊排序、忽略 t=、選填留空與標籤上限）',
      ok ? '' : `exit=${code}；${problems.join('、')}\n${out.slice(-800)}`,
    );
  }

  // ---- 只有短片（新到舊排序、不顯示簡介、只顯示第 1 個標籤） ----
  {
    cleanupFixtures();
    writeVideo(
      'short-older',
      "title: '較舊短片'\nurl: 'https://www.youtube.com/shorts/oNwTSOM2HIU'\npublishedAt: 2026-12-01\ndescription: '短片不該顯示這段簡介'\ntags:\n  - '第一標籤'\n  - '第二標籤不顯示'\n",
    );
    writeVideo(
      'short-newer',
      "title: '較新短片'\nurl: 'https://www.youtube.com/shorts/ebSagculC14'\npublishedAt: '2026-12-08'\n",
    );
    const { code, out } = build();
    const html = code === 0 ? videosPage() : '';
    const triggers = extractTriggers(html);
    const problems = [];
    if (html.includes('videos-long-heading')) problems.push('只有短片時不應輸出「完整影片」區');
    if (!html.includes('videos-short-heading')) problems.push('缺少「短影音」區');
    if (triggers.map((t) => t.title).join(',') !== '較新短片,較舊短片') {
      problems.push(`短片排序不符：${triggers.map((t) => t.title).join(',')}`);
    }
    if (html.includes('短片不該顯示這段簡介')) problems.push('短影音區不應顯示簡介');
    if (!html.includes('#第一標籤')) problems.push('短影音缺第 1 個標籤');
    if (html.includes('#第二標籤不顯示')) problems.push('短影音不應顯示第 2 個標籤');
    const ok = code === 0 && problems.length === 0;
    report(
      ok,
      '應通過：只有短片（新到舊排序、不輸出長片區、不顯示簡介、只顯示第 1 個標籤）',
      ok ? '' : `exit=${code}；${problems.join('、')}\n${out.slice(-800)}`,
    );
  }
}
