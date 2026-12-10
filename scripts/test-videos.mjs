#!/usr/bin/env node
// 影片頁「星靈放映室」（`/videos`）純函式模組的離線單元測試。
// 對應規格書 `docs/specs/videos-plan.md` 第二節第 3、6 小節與第六節 C 組
// （自動分區、由新到舊排序、標籤正規化、忽略 `t=`、封面網址對應）。
// 純記憶體內測試：不建置、不碰 `../starwoven-content`，數秒內完成。
// 用法：npm run test:videos

import {
  buildCoverUrls,
  normalizeTags,
  parseVideoUrl,
  prepareVideoSections,
  UnsupportedVideoUrlError,
} from '../src/lib/videos/helpers.ts';

let failed = 0;
const report = (ok, name, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? '✅' : '❌'} ${name}${detail ? `\n   ${detail}` : ''}`);
};

/** 以 JSON 比對（陣列／物件） */
const same = (actual, expected) => JSON.stringify(actual) === JSON.stringify(expected);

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
    ['https://www.youtube.com/watch?v=rWZ130lKQdM', 'rWZ130lKQdM'],
    ['https://youtube.com/watch?v=rWZ130lKQdM', 'rWZ130lKQdM'],
    ['https://m.youtube.com/watch?v=rWZ130lKQdM', 'rWZ130lKQdM'],
    ['https://www.youtube.com/watch?v=rWZ130lKQdM&list=PL123', 'rWZ130lKQdM'],
    ['https://youtu.be/rWZ130lKQdM', 'rWZ130lKQdM'],
    ['https://www.youtu.be/rWZ130lKQdM', 'rWZ130lKQdM'],
    ['https://youtu.be/rWZ130lKQdM/', 'rWZ130lKQdM'],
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
    'http://www.youtube.com/watch?v=rWZ130lKQdM',
    'https://www.youtube.com/embed/rWZ130lKQdM',
    'https://www.youtube.com/live/rWZ130lKQdM',
    'https://www.youtube.com/shorts/rWZ130lK',
    'https://www.youtube.com/shorts/rWZ130lKQdMm',
    'https://www.youtube.com/watch?v=rWZ130lK',
    'https://www.youtube.com/watch?v=rWZ130lKQdMm',
    'https://www.youtube.com/watch?v=rWZ130lKQdM!',
    'https://www.youtube.com/watch?v=rWZ130lK%2FQdM',
    'https://youtu.be/rWZ130lK',
    'https://youtu.be/',
    'https://vimeo.com/123456789',
    'https://example.com/watch?v=rWZ130lKQdM',
    'https://youtube.com.evil.com/watch?v=rWZ130lKQdM',
    'https://www.youtube-nocookie.com/embed/rWZ130lKQdM',
    '不是網址',
    '',
  ];
  const wrong = reject.filter((url) => parseVideoUrl(url) !== null);
  report(
    wrong.length === 0,
    '不支援的網址一律回傳 null',
    wrong.length === 0 ? '' : `竟被接受：${wrong.join('、')}`,
  );
}

// ---- 含 t= 與多參數的網址：一律只取純 11 碼編號，起始時間不保留 ----
{
  const urls = [
    ['https://www.youtube.com/watch?v=rWZ130lKQdM&t=43s', 'rWZ130lKQdM'],
    ['https://www.youtube.com/watch?list=PL123&v=rWZ130lKQdM&t=1h2m3s&index=2', 'rWZ130lKQdM'],
    ['https://youtu.be/rWZ130lKQdM?t=43', 'rWZ130lKQdM'],
    ['https://www.youtube.com/shorts/ebSagculC14?t=43', 'ebSagculC14'],
  ];
  // 逐一比對期望編號（不可用「兩支示範片之一」放行，否則兩支對調仍會過）
  const wrong = urls.filter(([url, id]) => parseVideoUrl(url)?.id !== id);
  const embedHasStart = prepareVideoSections([
    { title: '含起始時間的影片', url: 'https://www.youtube.com/watch?v=rWZ130lKQdM&t=43s', publishedAt: '2022-02-04' },
  ]).longVideos[0].embedUrl;
  const ok = wrong.length === 0 && embedHasStart === 'https://www.youtube-nocookie.com/embed/rWZ130lKQdM?autoplay=1';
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
    { title: '長片舊', url: 'https://www.youtube.com/watch?v=HDKd5tWw3TI', publishedAt: '2021-11-29' },
    { title: '短影音新', url: 'https://www.youtube.com/shorts/ebSagculC14', publishedAt: '2026-12-06' },
    { title: '長片新', url: 'https://www.youtube.com/watch?v=rWZ130lKQdM', publishedAt: '2022-02-04' },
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
    { title: '只有長片', url: 'https://www.youtube.com/watch?v=rWZ130lKQdM', publishedAt: '2022-02-04' },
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
  const long = buildCoverUrls('rWZ130lKQdM', 'long');
  const ok =
    short.primaryCoverUrl === 'https://i.ytimg.com/vi/ebSagculC14/oardefault.jpg' &&
    short.fallbackCoverUrl === 'https://i.ytimg.com/vi/ebSagculC14/hqdefault.jpg' &&
    long.primaryCoverUrl === 'https://i.ytimg.com/vi/rWZ130lKQdM/maxresdefault.jpg' &&
    long.fallbackCoverUrl === 'https://i.ytimg.com/vi/rWZ130lKQdM/hqdefault.jpg';
  report(ok, '封面網址：短影音 oardefault→hqdefault；完整影片 maxresdefault→hqdefault', ok ? '' : JSON.stringify({ short, long }));
}

// ---- 解析後的欄位（編號、播放器網址、正規化標籤） ----
{
  const { longVideos } = prepareVideoSections([
    {
      title: '示範影片',
      url: 'https://www.youtube.com/watch?v=rWZ130lKQdM&t=43s',
      publishedAt: '2022-02-04',
      description: '示範用簡介',
      tags: ['  療癒音樂 ', '療癒音樂', '', '放鬆'],
    },
  ]);
  const video = longVideos[0];
  const ok =
    video.id === 'rWZ130lKQdM' &&
    video.embedUrl === 'https://www.youtube-nocookie.com/embed/rWZ130lKQdM?autoplay=1' &&
    same(video.normalizedTags, ['療癒音樂', '放鬆']) &&
    video.title === '示範影片' &&
    video.description === '示範用簡介';
  report(ok, '解析後欄位正確（編號、播放器網址、正規化標籤、原欄位保留）', ok ? '' : JSON.stringify(video));
}

// ---- 不支援的網址於建置期拋錯，訊息指出是哪一筆資料 ----
{
  const items = [
    { title: '正常影片', url: 'https://www.youtube.com/watch?v=rWZ130lKQdM', publishedAt: '2022-02-04' },
    { title: '壞掉的影片', url: 'https://example.com/watch?v=rWZ130lKQdM', publishedAt: '2022-02-05' },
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
    caught.message.includes('https://example.com/watch?v=rWZ130lKQdM') &&
    caught.title === '壞掉的影片' &&
    caught.url === 'https://example.com/watch?v=rWZ130lKQdM';
  report(
    ok,
    '不支援的網址直接拋錯，錯誤訊息含標題與網址',
    ok ? '' : `錯誤訊息：${caught instanceof Error ? caught.message : String(caught)}`,
  );
}

console.log(failed === 0 ? '\n全部通過' : `\n${failed} 項未通過`);
process.exit(failed === 0 ? 0 : 1);
