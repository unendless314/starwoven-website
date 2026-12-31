import { existsSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';
import { YOUTUBE_SHORTS_HINT, YOUTUBE_SHORTS_PATTERN } from './lib/courses/youtube-id';
import { EXTERNAL_URL_HINT, isValidExternalUrl } from './lib/content/external-url';
import { VIDEO_URL_HINT, VIDEO_URL_PATTERN, parseVideoUrl } from './lib/videos/helpers';

const WEBSITE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT_DIR = resolve(WEBSITE_ROOT, process.env.CONTENT_DIR ?? '../starwoven-content');
const BLOG_DIR = resolve(CONTENT_DIR, 'blog');
const WORKSHOPS_DIR = resolve(CONTENT_DIR, 'workshops');
const MEETUPS_DIR = resolve(CONTENT_DIR, 'meetups');
const HOME_SLIDES_DIR = resolve(CONTENT_DIR, 'home-slides');
const REVIEWS_DIR = resolve(CONTENT_DIR, 'reviews');
const BOOTHS_DIR = resolve(CONTENT_DIR, 'booths');
const VIDEOS_DIR = resolve(CONTENT_DIR, 'videos');

// 防呆：目錄不存在或非目錄時，glob 只會警告並產出零篇文章，必須改為建置失敗
if (!existsSync(BLOG_DIR) || !statSync(BLOG_DIR).isDirectory()) {
  throw new Error(`找不到內容目錄：${BLOG_DIR}（請確認 CONTENT_DIR 或內容 repo 位置）`);
}

export const BLOG_CATEGORIES = [
  '光與阿卡西',
  '靈氣與脈輪',
  '命理與占卜',
  '心靈隨筆',
] as const;

export type BlogCategory = (typeof BLOG_CATEGORIES)[number];

/**
 * 選填欄位留空視同未填（CMS 規格書第十三節第 1 點）：
 * Sveltia 對空白欄位寫入 ''，YAML 的空值為 null，只有空白字元的字串（誤按空白鍵）亦同，
 * 一律改成 undefined，交給 .optional() 或 .default() 處理，不讓編輯者照表單操作卻建置失敗。
 * 所有選填或有預設值的欄位都要包這一層。
 */
const blank = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === null || (typeof v === 'string' && v.trim() === '') ? undefined : v), schema);

/**
 * 必填字串：trim 後不可為空（不用裸 z.string()，它接受 ''）。
 * 所有必填短文字欄位共用同一個 helper，錯誤訊息帶欄位名。
 */
const requiredText = (label: string) =>
  z.preprocess(
    (v) => (typeof v === 'string' ? v.trim() : v),
    z.string({ error: `${label}必填` }).min(1, `${label}不可為空`),
  );

/**
 * 排序（order）：接受數字或數字字串；布林值等誤寫直接建置失敗。
 * 不用 z.coerce.number()，否則 order: false 會被轉成 0 而誤排到最前面。
 */
const orderNumber = z
  .custom<number>(
    (value) =>
      (typeof value === 'number' && Number.isFinite(value)) ||
      (typeof value === 'string' && /^\d+$/.test(value.trim())),
    { error: '排序必須是數字' },
  )
  .transform((value) => Number(value));

/**
 * 外部連結（海報、出攤共用）：只接受 https:// 或 http:// 完整網址，先 trim 再驗證。
 */
const externalUrl = z.preprocess(
  (v) => (typeof v === 'string' ? v.trim() : v),
  z.string().refine(isValidExternalUrl, { error: EXTERNAL_URL_HINT }),
);

/**
 * 評價星等：只接受 1～5 的整數（不轉型字串或布林；空白／缺值交由外層 blank + default(5) 處理）。
 */
const reviewRating = z
  .number({ error: '星等必須是 1 到 5 的整數' })
  .int('星等必須是 1 到 5 的整數')
  .min(1, '星等必須是 1 到 5 的整數')
  .max(5, '星等必須是 1 到 5 的整數');

/**
 * 影片頁 YouTube 網址：只接受 `/shorts/`、`watch?v=`、`youtu.be/`（與後台 pattern 同一條無旗標正規式）。
 */
const videoUrl = z.preprocess(
  (v) => (typeof v === 'string' ? v.trim() : v),
  z
    .string({ error: 'YouTube 網址必填' })
    .min(1, 'YouTube 網址不可為空')
    .refine((u) => VIDEO_URL_PATTERN.test(u) && parseVideoUrl(u) !== null, {
      error: VIDEO_URL_HINT,
    }),
);

/**
 * 影片發布日期（UTC date-only）：同時接受 YAML 未加引號解析出的 Date 與單引號字串（output.yaml.quote: single）。
 * 拒絕空值、布林值、數字或不存在的日期（如 2026-02-30）。
 */
const publishedDate = z.preprocess((value) => {
  if (value instanceof Date) {
    return value;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (dateOnly) {
      const [, y, m, d] = dateOnly.map(Number);
      const parsed = new Date(Date.UTC(y, m - 1, d));
      if (
        parsed.getUTCFullYear() === y &&
        parsed.getUTCMonth() === m - 1 &&
        parsed.getUTCDate() === d
      ) {
        return parsed;
      }
      return null;
    }
    if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
      const parsed = new Date(trimmed);
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    }
  }
  return value;
}, z.date({ error: '發布日期格式不正確（請使用 YYYY-MM-DD）' }));

const blog = defineCollection({
  // 只收 .md：.mdx 可在建置時執行程式（CMS 規格書第六節第 1 點）
  loader: glob({ pattern: '**/*.md', base: pathToFileURL(BLOG_DIR) }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string(),
      pubDate: z.coerce.date(),
      updatedDate: blank(z.coerce.date().optional()),
      author: blank(z.string().default('星靈織語')),
      authorRole: blank(z.string().optional()),
      category: blank(z.enum(BLOG_CATEGORIES).default('心靈隨筆')),
      tags: blank(z.array(z.string()).default([])),
      coverImage: blank(image().optional()),
      readTime: blank(z.string().default('5 分鐘')),
      featured: blank(z.boolean().default(false)),
    }),
});

/**
 * 主題工作坊（CMS 規格書第五節第 2 小節、courses-cms-plan 第三節）。
 * 媒體（YouTube Shorts 網址／宣傳圖片）二選一；欄位留空視同未填；
 * 沒有任何一筆是合法狀態（整區籌備中），故目錄不存在或沒有 .md 都不視為錯誤。
 */
const workshops = defineCollection({
  // 只收 .md（CMS 規格書第六節第 1 點）
  loader: glob({ pattern: '**/*.md', base: pathToFileURL(WORKSHOPS_DIR) }),
  schema: ({ image }) => {
    const media = z
      .object({
        type: z.enum(['youtube', 'image'], { error: '宣傳媒體必須選 YouTube 網址或宣傳圖片' }),
        url: blank(z.string().optional()),
        src: blank(image().optional()),
      })
      .superRefine((value, ctx) => {
        const url = value.url?.trim() ?? '';
        const hasUrl = url.length > 0;
        const hasSrc = value.src !== undefined;
        // 路徑相對於 media 物件本身（外層 z.object 會再接上 media 前綴）
        const conflict = () =>
          ctx.addIssue({ code: 'custom', path: [], message: '宣傳媒體只能二選一（YouTube 網址或宣傳圖片）' });
        const mismatch = () =>
          ctx.addIssue({
            code: 'custom',
            path: [],
            message: '宣傳媒體的 type 與填寫的欄位不符（YouTube 對應 url、圖片對應 src）',
          });
        // 兩者都有：互斥被破壞
        if (hasUrl && hasSrc) return conflict();
        // type 與實際填的欄位不一致：同樣是互斥被破壞
        if (value.type === 'youtube' && hasSrc) return mismatch();
        if (value.type === 'image' && hasUrl) return mismatch();
        // type 宣告了，對應的值就不能缺（youtube 要網址、image 要圖片）
        if (value.type === 'youtube') {
          if (!hasUrl) {
            ctx.addIssue({ code: 'custom', path: ['url'], message: '宣傳媒體選了 YouTube 就必須填 Shorts 網址' });
          } else if (!YOUTUBE_SHORTS_PATTERN.test(url)) {
            // YouTube 只收 Shorts：schema 與後台 pattern 用同一條正規式（先 trim 再測）
            ctx.addIssue({ code: 'custom', path: ['url'], message: YOUTUBE_SHORTS_HINT });
          }
        }
        if (value.type === 'image' && !hasSrc) {
          ctx.addIssue({ code: 'custom', path: ['src'], message: '宣傳媒體選了圖片就必須上傳圖片' });
        }
      });

    return z.object({
      title: requiredText('標題'),
      subtitle: blank(z.string().optional()),
      badge: blank(z.string().optional()),
      teacher: requiredText('講師'),
      duration: requiredText('時間'),
      fee: requiredText('費用'),
      feeNote: blank(z.string().optional()),
      description: requiredText('簡介'),
      highlights: blank(z.array(z.string()).max(3, '學習重點最多 3 條').optional()),
      suitableFor: blank(z.string().optional()),
      schedule: blank(
        z
          .array(
            z.object({
              day: requiredText('課綱日期'),
              topic: requiredText('課綱主題'),
            }),
          )
          .optional(),
      ),
      media: blank(media.optional()),
      order: blank(orderNumber.optional()),
    });
  },
});

/**
 * 實體交流會（CMS 規格書第五節第 3 小節、courses-cms-plan 第三節）。
 * 場次（日期、時間皆自由文字）、照片、主題與費用附註皆選填；
 * 沒有任何一筆是合法狀態（整區籌備中），故目錄不存在或沒有 .md 都不視為錯誤。
 */
const meetups = defineCollection({
  // 只收 .md（CMS 規格書第六節第 1 點）
  loader: glob({ pattern: '**/*.md', base: pathToFileURL(MEETUPS_DIR) }),
  schema: ({ image }) =>
    z.object({
      title: requiredText('標題'),
      fee: requiredText('費用'),
      note: blank(z.string().optional()),
      topics: blank(z.array(z.string()).optional()),
      sessions: blank(
        z
          .array(
            z.object({
              date: requiredText('場次日期'),
              time: requiredText('場次時間'),
            }),
          )
          .optional(),
      ),
      description: requiredText('說明'),
      image: blank(image().optional()),
      order: blank(orderNumber.optional()),
    }),
});

/**
 * 首頁輪播海報（home-videos-cms-plan 第三節）。
 * 圖片與替代文字必填，連結選填且只接受 http(s) 網址；
 * 沒有任何一筆是合法狀態（保留外框顯示籌備提示），故目錄不存在或沒有 .md 都不視為錯誤。
 */
const homeSlides = defineCollection({
  // 只收 .md（CMS 規格書第六節第 1 點）
  loader: glob({ pattern: '**/*.md', base: pathToFileURL(HOME_SLIDES_DIR) }),
  schema: ({ image }) =>
    z.object({
      image: image(),
      alt: requiredText('替代文字'),
      link: blank(externalUrl.optional()),
      order: blank(orderNumber.optional()),
    }),
});

/**
 * 學員評價（home-videos-cms-plan 第四節）。
 * 姓名與評論內容必填；星等留空視為 5，不設頭像欄位；
 * 沒有任何一筆是合法狀態（整區不輸出，許願池入口保留），故目錄不存在或沒有 .md 都不視為錯誤。
 */
const reviews = defineCollection({
  // 只收 .md（CMS 規格書第六節第 1 點）
  loader: glob({ pattern: '**/*.md', base: pathToFileURL(REVIEWS_DIR) }),
  schema: z.object({
    name: requiredText('姓名'),
    comment: requiredText('評論內容'),
    tag: blank(z.string().trim().optional()),
    source: blank(z.string().trim().optional()),
    rating: blank(reviewRating.default(5)),
    order: blank(orderNumber.optional()),
  }),
});

/**
 * 星靈出攤（home-videos-cms-plan 第五節）。
 * 主題必填；日期、時間、地點為自由文字選填；連結選填且只接受 http(s) 網址；
 * 沒有任何一筆是合法狀態（顯示提示卡），故目錄不存在或沒有 .md 都不視為錯誤。
 */
const booths = defineCollection({
  // 只收 .md（CMS 規格書第六節第 1 點）
  loader: glob({ pattern: '**/*.md', base: pathToFileURL(BOOTHS_DIR) }),
  schema: z.object({
    title: requiredText('主題'),
    date: blank(z.string().trim().optional()),
    time: blank(z.string().trim().optional()),
    location: blank(z.string().trim().optional()),
    link: blank(externalUrl.optional()),
    order: blank(orderNumber.optional()),
  }),
});

/**
 * 星靈放映室影片（home-videos-cms-plan 第六節）。
 * 標題、YouTube 網址、發布日期必填；簡介與自由標籤選填；無排序與直／橫式欄位（依網址自動分區、依發布日期由新到舊排序）；
 * 沒有任何一筆是合法狀態（保留頁首並顯示籌備提示），故目錄不存在或沒有 .md 都不視為錯誤。
 */
const videos = defineCollection({
  // 只收 .md（CMS 規格書第六節第 1 點）
  loader: glob({ pattern: '**/*.md', base: pathToFileURL(VIDEOS_DIR) }),
  schema: z.object({
    title: requiredText('標題'),
    url: videoUrl,
    publishedAt: publishedDate,
    description: blank(z.string().trim().optional()),
    tags: blank(z.array(z.string()).optional()),
  }),
});

export const collections = { blog, workshops, meetups, 'home-slides': homeSlides, reviews, booths, videos };
