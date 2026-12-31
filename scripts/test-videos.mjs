#!/usr/bin/env node
// 影片頁「星靈放映室」（`/videos`）純函式模組與後台 pattern 的離線單元測試。
// 對應規格書 `docs/specs/videos-plan.md`、`docs/specs/home-videos-cms-plan.md` 第六節
// （自動分區、由新到舊排序、標籤正規化、忽略 `t=`、封面網址對應、後台三格式 pattern 與 parser 對齊）。
// 純記憶體內測試：不建置、不碰 `../starwoven-content`，數秒內完成。
// 用法：npm run test:videos

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildCoverUrls,
  normalizeTags,
  parseVideoUrl,
  prepareVideoSections,
  UnsupportedVideoUrlError,
  VIDEO_URL_PATTERN,
} from '../src/lib/videos/helpers.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

let failed = 0;
const report = (ok, name, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? '✅' : '❌'} ${name}${detail ? `\n   ${detail}` : ''}`);
};

/** 以 JSON 比對（陣列／物件） */
const same = (actual, expected) => JSON.stringify(actual) === JSON.stringify(expected);

/** Sveltia CMS 5.6.7 的 getRegex：只有 /.../ 包裹時才解析旗標 */
function sveltiaGetRegex(pattern) {
  const matched = /^\/(.*)\/([a-z]*)$/.exec(pattern);
  return matched ? new RegExp(matched[1], matched[2]) : new RegExp(pattern);
}

// ---- 後台 pattern 與 helpers.ts 同步且不加 i 旗標 ----
{
  const configText = readFileSync(join(root, 'public/admin/config.yml'), 'utf8');
  const videosStart = configText.indexOf('- name: videos');
  const videosSection = videosStart >= 0 ? configText.slice(videosStart) : '';
  const patternLines = videosSection
    .split(/\r?\n/)
    .filter((line) => line.includes('/^https://') && line.includes('youtu\\.be'));
  const literal = patternLines.length === 1 ? patternLines[0].trim().match(/^-\s*'(.*)'\s*$/) : null;
  const compiled = literal ? sveltiaGetRegex(literal[1]) : null;
  const ok =
    compiled !== null &&
    compiled.source === VIDEO_URL_PATTERN.source &&
    compiled.flags === VIDEO_URL_PATTERN.flags &&
    compiled.flags === '';
  report(
    ok,
    '後台 videos pattern 與 helpers.ts 的 VIDEO_URL_PATTERN 一致且 flags 為空（無 i 旗標）',
    ok ? '' : `取到 ${patternLines.length} 條 pattern，flags=${JSON.stringify(compiled?.flags)}`,
  );
}

// ---- 網址解析：Shorts（/shorts/ → 短影音） ----
{
  const accept = [
    ['https://www.youtube.com/shorts/ebSagculC14', 'ebSagculC14'],
    ['https://youtube.com/shorts/ebSagculC14', 'ebSagculC14'],
    ['https://m.youtube.com/shorts/ebSagculC14', 'ebSagculC14'],
    ['https://www.youtube.com/shorts/ebSagculC14/', 'ebSagculC14'],
    ['https://www.youtube.com/shorts/ebSagculC14?t=30', 'ebSagculC14'],
    ['https://www.youtube.com/shorts/ebSagculC14#top', 'ebSagculC14'],
    ['https://www.youtube.com/shorts/a-b_C123456', 'a-b_C123456'],
  ];
  const wrong = accept.filter(([url, id]) => {
    const parsed = parseVideoUrl(url);
    return !parsed || parsed.kind !== 'short' || parsed.id !== id;
  });
  report(
    wrong.length === 0,
    'Shorts 網址解析為 short 並取出 11 碼編號',
    wrong.length === 0 ? '' : `解析錯誤：${wrong.map(([url]) => url).join('、')}`,
  );
}

// ---- 網址解析：完整影片（watch?v= 與 youtu.be/） ----
{
  const accept = [
    ['https://www.youtube.com/watch?v=AbCdEfGhIjK', 'AbCdEfGhIjK'],
    ['https://youtube.com/watch?v=AbCdEfGhIjK', 'AbCdEfGhIjK'],
    ['https://m.youtube.com/watch?v=AbCdEfGhIjK', 'AbCdEfGhIjK'],
    ['https://www.youtube.com/watch?v=AbCdEfGhIjK&list=PL123', 'AbCdEfGhIjK'],
    ['https://youtu.be/AbCdEfGhIjK', 'AbCdEfGhIjK'],
    ['https://www.youtu.be/AbCdEfGhIjK', 'AbCdEfGhIjK'],
    ['https://youtu.be/AbCdEfGhIjK/', 'AbCdEfGhIjK'],
    ['https://www.youtube.com/watch?v=a-b_C123456', 'a-b_C123456'],
  ];
  const wrong = accept.filter(([url, id]) => {
    const parsed = parseVideoUrl(url);
    return !parsed || parsed.kind !== 'long' || parsed.id !== id;
  });
  report(
    wrong.length === 0,
    '完整影片網址（watch?v=、youtu.be/）解析為 long 並取出 11 碼編號',
    wrong.length === 0 ? '' : `解析錯誤：${wrong.map(([url]) => url).join('、')}`,
  );
}

// ---- 網址解析：不支援的網址回傳 null ----
{
  const reject = [
    'http://www.youtube.com/watch?v=AbCdEfGhIjK',
    'https://www.youtube.com/embed/AbCdEfGhIjK',
    'https://www.youtube.com/live/AbCdEfGhIjK',
    'https://www.youtube.com/shorts/AbCdEfGh',
    'https://www.youtube.com/shorts/AbCdEfGhIjKm',
    'https://www.youtube.com/watch?v=AbCdEfGh',
    'https://www.youtube.com/watch?v=AbCdEfGhIjKm',
    'https://www.youtube.com/watch?v=AbCdEfGhIjK!',
    'https://www.youtube.com/watch?v=AbCdEfGh%2FIjK',
    'https://youtu.be/AbCdEfGh',
    'https://youtu.be/AbCdEfGhIjK/extra',
    'https://youtu.be/',
    'https://vimeo.com/123456789',
    'https://example.com/watch?v=AbCdEfGhIjK',
    'https://youtube.com.evil.com/watch?v=AbCdEfGhIjK',
    'https://www.youtube-nocookie.com/embed/AbCdEfGhIjK',
    'javascript:alert(1)',
    '不是網址',
    '',
  ];
  const wrong = reject.filter((url) => parseVideoUrl(url) !== null);
  report(
    wrong.length === 0,
    '不支援的網址（含 youtu.be/<id>/extra、javascript:）一律回傳 null',
    wrong.length === 0 ? '' : `竟被接受：${wrong.join('、')}`,
  );
}

// ---- 後台 pattern 與 parseVideoUrl 對照：三格式正例皆過，且凡 pattern 接受者 parser 必接受 ----
{
  const validBoth = [
    'https://www.youtube.com/shorts/ebSagculC14',
    'https://youtube.com/shorts/ebSagculC14',
    'https://m.youtube.com/shorts/ebSagculC14/',
    'https://www.youtube.com/shorts/ebSagculC14?t=30',
    'https://www.youtube.com/shorts/ebSagculC14#top',
    'https://www.youtube.com/watch?v=AbCdEfGhIjK',
    'https://youtube.com/watch?v=AbCdEfGhIjK',
    'https://m.youtube.com/watch?v=AbCdEfGhIjK&t=43s',
    'https://www.youtube.com/watch?list=PL123&v=AbCdEfGhIjK&t=1h2m3s&index=2',
    'https://youtu.be/AbCdEfGhIjK',
    'https://www.youtu.be/AbCdEfGhIjK/?t=43',
    'https://youtu.be/AbCdEfGhIjK#top',
  ];
  const patternReject = [
    'http://www.youtube.com/watch?v=AbCdEfGhIjK',
    'http://www.youtube.com/shorts/ebSagculC14',
    'http://youtu.be/AbCdEfGhIjK',
    'https://www.youtube.com/embed/AbCdEfGhIjK',
    'https://www.youtube.com/live/AbCdEfGhIjK',
    'https://www.youtube.com/WATCH?v=AbCdEfGhIjK',
    'https://www.youtube.com/watch?V=AbCdEfGhIjK',
    'https://WWW.YOUTUBE.COM/watch?v=AbCdEfGhIjK',
    'https://WWW.YOUTUBE.COM/shorts/ebSagculC14',
    'https://youtu.be/AbCdEfGhIjK/extra',
    'https://youtu.be/AbCdEfGhIjK//',
    'https://www.youtube.com/shorts/ebSagculC14/extra',
    'https://www.youtube.com/shorts/shortid',
    'https://www.youtube.com/watch?v=AbCdEfGhIjKm',
    'https://vimeo.com/123456789',
    'https://example.com/watch?v=AbCdEfGhIjK',
    'https://youtube.com.evil.com/watch?v=AbCdEfGhIjK',
    'https://www.youtube-nocookie.com/embed/AbCdEfGhIjK',
    'javascript:alert(1)',
    'www.youtube.com/watch?v=AbCdEfGhIjK',
    '',
  ];
  const wrongAccept = validBoth.filter((u) => !VIDEO_URL_PATTERN.test(u) || parseVideoUrl(u) === null);
  const wrongReject = patternReject.filter((u) => VIDEO_URL_PATTERN.test(u));
  // 關鍵不變量：凡後台 pattern 放行的網址，parser 絕對不可回傳 null
  const allCases = [...validBoth, ...patternReject];
  const patternOnly = allCases.filter((u) => VIDEO_URL_PATTERN.test(u) && parseVideoUrl(u) === null);
  const ok = wrongAccept.length === 0 && wrongReject.length === 0 && patternOnly.length === 0;
  report(
    ok,
    '後台三格式 pattern 與 parser 對照：正例全收、反例全拒、凡 pattern 接受者 parser 必接受',
    ok
      ? ''
      : `正例漏收=${wrongAccept.join('、')}；反例誤收=${wrongReject.join('、')}；pattern收但parser拒=${patternOnly.join('、')}`,
  );
}

// ---- 含 t= 與多參數的網址：一律只取純 11 碼編號，起始時間不保留 ----
{
  const urls = [
    ['https://www.youtube.com/watch?v=AbCdEfGhIjK&t=43s', 'AbCdEfGhIjK'],
    ['https://www.youtube.com/watch?list=PL123&v=AbCdEfGhIjK&t=1h2m3s&index=2', 'AbCdEfGhIjK'],
    ['https://youtu.be/AbCdEfGhIjK?t=43', 'AbCdEfGhIjK'],
    ['https://www.youtube.com/shorts/ebSagculC14?t=43', 'ebSagculC14'],
  ];
  const wrong = urls.filter(([url, id]) => parseVideoUrl(url)?.id !== id);
  const embedHasStart = prepareVideoSections([
    { title: '含起始時間的影片', url: 'https://www.youtube.com/watch?v=AbCdEfGhIjK&t=43s', publishedAt: '2022-02-04' },
  ]).longVideos[0].embedUrl;
  const ok = wrong.length === 0 && embedHasStart === 'https://www.youtube-nocookie.com/embed/AbCdEfGhIjK?autoplay=1';
  report(
    ok,
    '含 t= 與多參數的網址只取 11 碼編號，播放器網址不帶起始時間',
    ok ? '' : `解析錯誤：${wrong.map(([url]) => url).join('、')}；embedUrl=${embedHasStart}`,
  );
}

// ---- 標籤正規化 ----
{
  const cases = [
    [['  占星 ', '占星', '', '   ', '星盤', '占星'], ['占星', '星盤']],
    [[], []],
    [undefined, []],
    [['放鬆', '放鬆音樂'], ['放鬆', '放鬆音樂']],
    [['Tag', 'tag'], ['Tag', 'tag']],
    [[' 占星 ', '  星盤  '], ['占星', '星盤']],
  ];
  const wrong = cases.filter(([input, expected]) => !same(normalizeTags(input), expected));
  report(
    wrong.length === 0,
    '標籤正規化：去前後空白、丟空字串、去重保序、不合併同義詞',
    wrong.length === 0 ? '' : `錯誤結果：${wrong.map(([input, expected]) => `${JSON.stringify(input)} → ${JSON.stringify(normalizeTags(input))}（應為 ${JSON.stringify(expected)}）`).join('；')}`,
  );
}

// ---- 自動分區與由新到舊排序 ----
{
  const items = [
    { title: '長片舊', url: 'https://www.youtube.com/watch?v=LmNoPqRsTuV', publishedAt: '2021-11-29' },
    { title: '短影音新', url: 'https://www.youtube.com/shorts/ebSagculC14', publishedAt: '2026-12-06' },
    { title: '長片新', url: 'https://www.youtube.com/watch?v=AbCdEfGhIjK', publishedAt: '2022-02-04' },
    { title: '短影音舊', url: 'https://www.youtube.com/shorts/oNwTSOM2HIU', publishedAt: '2026-12-05' },
  ];
  const { longVideos, shortVideos } = prepareVideoSections(items);
  const ok =
    same(longVideos.map((v) => v.title), ['長片新', '長片舊']) &&
    same(shortVideos.map((v) => v.title), ['短影音新', '短影音舊']) &&
    longVideos[0].kind === 'long' &&
    shortVideos[0].kind === 'short';
  report(ok, '依網址自動分區，兩區各依發布日期由新到舊排序', ok ? '' : `長片=${longVideos.map((v) => v.title).join('、')}；短影音=${shortVideos.map((v) => v.title).join('、')}`);
}

// ---- 空區回傳空陣列 ----
{
  const { longVideos, shortVideos } = prepareVideoSections([]);
  const onlyLong = prepareVideoSections([
    { title: '只有長片', url: 'https://www.youtube.com/watch?v=AbCdEfGhIjK', publishedAt: '2022-02-04' },
  ]);
  const ok =
    longVideos.length === 0 &&
    shortVideos.length === 0 &&
    onlyLong.longVideos.length === 1 &&
    onlyLong.shortVideos.length === 0;
  report(ok, '沒有資料時兩區皆回傳空陣列', ok ? '' : '空區判斷錯誤');
}

// ---- 封面網址對應 ----
{
  const short = buildCoverUrls('ebSagculC14', 'short');
  const long = buildCoverUrls('AbCdEfGhIjK', 'long');
  const ok =
    short.primaryCoverUrl === 'https://i.ytimg.com/vi/ebSagculC14/oardefault.jpg' &&
    short.fallbackCoverUrl === 'https://i.ytimg.com/vi/ebSagculC14/hqdefault.jpg' &&
    long.primaryCoverUrl === 'https://i.ytimg.com/vi/AbCdEfGhIjK/maxresdefault.jpg' &&
    long.fallbackCoverUrl === 'https://i.ytimg.com/vi/AbCdEfGhIjK/hqdefault.jpg';
  report(ok, '封面網址：短影音 oardefault→hqdefault；完整影片 maxresdefault→hqdefault', ok ? '' : JSON.stringify({ short, long }));
}

// ---- 解析後的欄位（編號、播放器網址、正規化標籤） ----
{
  const { longVideos } = prepareVideoSections([
    {
      title: '示範影片',
      url: 'https://www.youtube.com/watch?v=AbCdEfGhIjK&t=43s',
      publishedAt: '2022-02-04',
      description: '示範用簡介',
      tags: ['  療癒音樂 ', '療癒音樂', '', '放鬆'],
    },
  ]);
  const video = longVideos[0];
  const ok =
    video.id === 'AbCdEfGhIjK' &&
    video.embedUrl === 'https://www.youtube-nocookie.com/embed/AbCdEfGhIjK?autoplay=1' &&
    same(video.normalizedTags, ['療癒音樂', '放鬆']) &&
    video.title === '示範影片' &&
    video.description === '示範用簡介';
  report(ok, '解析後欄位正確（編號、播放器網址、正規化標籤、原欄位保留）', ok ? '' : JSON.stringify(video));
}

// ---- 不支援的網址於建置期拋錯，訊息指出是哪一筆資料 ----
{
  const items = [
    { title: '正常影片', url: 'https://www.youtube.com/watch?v=AbCdEfGhIjK', publishedAt: '2022-02-04' },
    { title: '壞掉的影片', url: 'https://example.com/watch?v=AbCdEfGhIjK', publishedAt: '2022-02-05' },
  ];
  let caught = null;
  try {
    prepareVideoSections(items);
  } catch (error) {
    caught = error;
  }
  const ok =
    caught instanceof UnsupportedVideoUrlError &&
    caught.message.includes('壞掉的影片') &&
    caught.message.includes('https://example.com/watch?v=AbCdEfGhIjK') &&
    caught.title === '壞掉的影片' &&
    caught.url === 'https://example.com/watch?v=AbCdEfGhIjK';
  report(
    ok,
    '不支援的網址直接拋錯，錯誤訊息含標題與網址',
    ok ? '' : `錯誤訊息：${caught instanceof Error ? caught.message : String(caught)}`,
  );
}

console.log(failed === 0 ? '\n全部通過' : `\n${failed} 項未通過`);
process.exit(failed === 0 ? 0 : 1);
